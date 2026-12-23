"""Multi-voice casting: inference, deterministic distinct assignment, CLI.

All profiles are mocks injected into the module; nothing here talks to a
real VoiceStudio backend.
"""
import io
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import voice_casting as vc  # noqa: E402


def profile(pid, name, **extra):
    return dict({'id': pid, 'name': name}, **extra)


NARRATOR = profile('narr', 'El Narrador - Ingles', language='English')

CAST_PROFILES = [
    NARRATOR,
    profile('maria', 'María', language='Spanish',
            description='mujer adulta, voz cálida'),
    profile('abuela', 'Abuela Rosa', language='Spanish'),
    profile('juan', 'Juan', language='Spanish',
            description='hombre joven'),
    profile('john', 'John', language='English',
            description='adult man'),
    profile('emma', 'Emma', language='English',
            description='young woman'),
    profile('kid', 'Niño Pedro', language='Spanish'),
    profile('neutral', 'Voz Neutra', language='English',
            description='gender-neutral voice'),
]


def assignments_by_name(result):
    return {a['character_name']: a for a in result['assignments']}


class ClassificationTests(unittest.TestCase):
    def test_metadata_wins_and_carries_confidence_and_evidence(self):
        got = vc.classify_profile(profile(
            '1', 'Clone 7', language='en-US',
            metadata={'gender': 'female', 'age': 72}))
        self.assertEqual(got['gender'], 'mujer')
        self.assertEqual(got['age_group'], 'elderly')
        self.assertEqual(got['language'], 'en')
        self.assertGreaterEqual(got['gender_confidence'], 0.98)
        self.assertTrue(any('metadata.gender' in e
                            for e in got['evidence']['gender']))

    def test_spanish_name_and_description(self):
        got = vc.classify_profile(profile(
            '2', 'Abuela Rosa', description='anciana sabia en español'))
        self.assertEqual(got['gender'], 'mujer')
        self.assertEqual(got['age_group'], 'elderly')
        self.assertEqual(got['language'], 'es')
        self.assertGreater(got['confidence'], 0.8)

    def test_english_name_and_description(self):
        got = vc.classify_profile(profile(
            '3', 'Emma', description='young woman, English voice'))
        self.assertEqual(
            (got['gender'], got['age_group'], got['language']),
            ('mujer', 'young', 'en'))

    def test_known_names_es_and_en(self):
        self.assertEqual(
            vc.classify_profile(profile('4', 'Heriberto'))['gender'],
            'hombre')
        self.assertEqual(
            vc.classify_profile(profile('5', 'Jennifer'))['gender'],
            'mujer')
        self.assertEqual(
            vc.classify_profile(profile('6', 'William'))['gender'],
            'hombre')
        # Compound names / surnames: the first given name decides.
        self.assertEqual(
            vc.classify_profile(profile('6b', 'María José'))['gender'],
            'mujer')
        self.assertEqual(
            vc.classify_profile(profile('6c', 'José María'))['gender'],
            'hombre')
        self.assertEqual(
            vc.classify_profile(profile('6d', 'Mary James'))['gender'],
            'mujer')

    def test_narrator_profile_is_male_english_age_unknown(self):
        got = vc.classify_profile(NARRATOR)
        self.assertEqual(got['gender'], 'hombre')
        self.assertEqual(got['language'], 'en')
        self.assertIsNone(got['age_group'])  # never invented

    def test_unknown_stays_unknown_not_neutral(self):
        got = vc.classify_profile(profile('7', 'Clone 42'))
        self.assertIsNone(got['gender'])
        self.assertIsNone(got['age_group'])
        self.assertIsNone(got['language'])
        self.assertEqual(got['confidence'], 0.0)

    def test_ambiguous_name_and_generic_name_do_not_invent_gender(self):
        self.assertIsNone(
            vc.classify_profile(profile('8', 'Alex'))['gender'])
        # "Estudio" ends in -o but is not a person name.
        self.assertIsNone(
            vc.classify_profile(profile('9', 'Estudio'))['gender'])

    def test_spanish_name_alone_is_not_a_language(self):
        got = vc.classify_profile(profile('10', 'María García'))
        self.assertEqual(got['gender'], 'mujer')
        self.assertIsNone(got['language'])

    def test_explicit_neutral_only(self):
        got = vc.classify_profile(profile(
            '11', 'Voz Neutra', description='neutral tone, calm delivery'))
        self.assertEqual(got['gender'], 'neutro')
        tone_only = vc.classify_profile(profile(
            '12', 'Clone 9', description='neutral tone, calm delivery'))
        self.assertIsNone(tone_only['gender'])

    def test_conflicting_strong_signals_become_unknown(self):
        got = vc.classify_profile(profile(
            '13', 'María', description='adult man, deep male voice'))
        self.assertIsNone(got['gender'])
        self.assertEqual(got['gender_confidence'], 0.0)
        self.assertTrue(any('conflicting' in e
                            for e in got['evidence']['gender']))

    def test_age_labels_and_numbers(self):
        cases = [
            ({'age': 8}, 'child'), ({'age': '17 años'}, 'young'),
            ({'age_group': 'adulto mayor'}, 'elderly'),
            ({'age_group': 'young adult'}, 'young'),
            ({'age': 45}, 'adult'), ({'description': 'niño de 9 años'},
                                      'child'),
        ]
        for extra, expected in cases:
            with self.subTest(extra=extra):
                got = vc.classify_profile(profile('x', 'Clone', **extra))
                self.assertEqual(got['age_group'], expected)

    def test_normalizers_accept_spanish_and_english(self):
        self.assertEqual(vc.normalize_gender('Femenina'), 'mujer')
        self.assertEqual(vc.normalize_gender('male'), 'hombre')
        self.assertEqual(vc.normalize_gender('no binario'), 'neutro')
        self.assertEqual(vc.normalize_language('Inglés'), 'en')
        self.assertEqual(vc.normalize_language('es-419'), 'es')
        self.assertEqual(vc.normalize_age_group('anciana'), 'elderly')
        self.assertIsNone(vc.normalize_gender('robot'))


class CastingTests(unittest.TestCase):
    def test_distinct_gender_age_language_and_narrator_reserved(self):
        result = vc.cast_voices([
            {'name': 'Narrador', 'role': 'narrator', 'language': 'en'},
            {'name': 'Lucía', 'gender': 'mujer', 'age': 'elderly',
             'language': 'es'},
            {'name': 'Marco', 'gender': 'hombre', 'age': 'young',
             'language': 'es'},
            {'name': 'Sofia', 'gender': 'female', 'age': 'young',
             'language': 'en'},
        ], CAST_PROFILES)
        cast = assignments_by_name(result)
        self.assertEqual(cast['Narrador']['profile_name'],
                         'El Narrador - Ingles')
        self.assertEqual(cast['Narrador']['source'], 'narrator')
        self.assertEqual(cast['Lucía']['profile_id'], 'abuela')
        self.assertEqual(cast['Marco']['profile_id'], 'juan')
        self.assertEqual(cast['Sofia']['profile_id'], 'emma')
        ids = [a['profile_id'] for a in result['assignments']]
        self.assertEqual(len(ids), len(set(ids)))

    def test_narrator_never_auto_assigned_to_a_character(self):
        # The narrator voice is the only English hombre; a male English
        # character must not steal it, so casting fails honestly instead.
        with self.assertRaises(vc.CastingError):
            vc.cast_voices(
                [{'name': 'Hero', 'gender': 'hombre', 'language': 'en',
                  'age': 'adult'}],
                [NARRATOR,
                 profile('emma', 'Emma', language='English',
                         description='young woman')])

    def test_deterministic_regardless_of_profile_order(self):
        characters = [
            {'name': 'Ana', 'gender': 'mujer', 'language': 'es'},
            {'name': 'Luis', 'gender': 'hombre', 'language': 'es'},
        ]
        forward = vc.cast_voices(characters, CAST_PROFILES)
        backward = vc.cast_voices(characters, list(reversed(CAST_PROFILES)))
        self.assertEqual(
            [(a['character_name'], a['profile_id'])
             for a in forward['assignments']],
            [(a['character_name'], a['profile_id'])
             for a in backward['assignments']])

    def test_global_optimum_not_greedy(self):
        # Greedy in character order would give the only elderly woman to the
        # adult character (adjacent age) and strand the elderly character.
        profiles = [
            profile('abuela', 'Abuela Rosa', language='Spanish'),
            profile('maria', 'María', language='Spanish',
                    description='mujer adulta'),
        ]
        result = vc.cast_voices([
            {'name': 'Madre', 'gender': 'mujer', 'age': 'adult',
             'language': 'es'},
            {'name': 'Abuela', 'gender': 'mujer', 'age': 'elderly',
             'language': 'es'},
        ], profiles)
        cast = assignments_by_name(result)
        self.assertEqual(cast['Madre']['profile_id'], 'maria')
        self.assertEqual(cast['Abuela']['profile_id'], 'abuela')

    def test_closest_age_when_exact_age_missing(self):
        result = vc.cast_voices(
            [{'name': 'Nene', 'gender': 'hombre', 'age': 'child',
              'language': 'es'}],
            [profile('juan', 'Juan', language='Spanish',
                     description='hombre joven'),
             profile('viejo', 'Don José', language='Spanish',
                     description='anciano')])
        self.assertEqual(result['assignments'][0]['profile_id'], 'juan')

    def test_missing_gender_errors_with_non_opposite_options(self):
        profiles = [
            profile('juan', 'Juan', language='Spanish',
                    description='hombre adulto'),
            profile('neutral', 'Voz Neutra', language='Spanish'),
            profile('mystery', 'Clone 42', language='Spanish'),
        ]
        with self.assertRaises(vc.CastingError) as ctx:
            vc.cast_voices(
                [{'name': 'Lucía', 'gender': 'mujer', 'language': 'es'}],
                profiles)
        options = ctx.exception.details['options']
        option_ids = {o['profile_id'] for o in options}
        # Neutral/unknown are offered for a manual override; the opposite
        # gender is never assigned or offered as the fix.
        self.assertEqual(option_ids, {'neutral', 'mystery'})
        self.assertNotIn('juan', option_ids)

    def test_neutral_character_needs_neutral_profile(self):
        result = vc.cast_voices(
            [{'name': 'Robot', 'gender': 'neutro', 'language': 'en'}],
            CAST_PROFILES)
        self.assertEqual(result['assignments'][0]['profile_id'], 'neutral')
        with self.assertRaises(vc.CastingError):
            vc.cast_voices(
                [{'name': 'Robot', 'gender': 'neutro'}],
                [profile('juan', 'Juan', description='hombre adulto')])

    def test_override_wins_over_gender_and_narrator_reservation(self):
        result = vc.cast_voices(
            [{'name': 'Lucía', 'gender': 'mujer',
              'voice_override': 'El Narrador - Ingles'}],
            CAST_PROFILES)
        assignment = result['assignments'][0]
        self.assertEqual(assignment['profile_id'], 'narr')
        self.assertEqual(assignment['source'], 'override')

    def test_overrides_mapping_by_id_and_missing_override_errors(self):
        result = vc.cast_voices(
            [{'id': 'hero', 'name': 'Hero', 'gender': 'hombre'}],
            CAST_PROFILES, overrides={'hero': 'john'})
        self.assertEqual(result['assignments'][0]['profile_id'], 'john')
        with self.assertRaises(vc.CastingError) as ctx:
            vc.cast_voices(
                [{'name': 'Hero', 'gender': 'hombre',
                  'voice_override': 'No Existe'}],
                CAST_PROFILES)
        self.assertTrue(ctx.exception.details['options'])

    def test_override_profile_removed_from_auto_pool(self):
        result = vc.cast_voices([
            {'name': 'Uno', 'gender': 'mujer', 'language': 'es',
             'voice_override': 'maria'},
            {'name': 'Dos', 'gender': 'mujer', 'language': 'es',
             'age': 'adult'},
        ], CAST_PROFILES)
        cast = assignments_by_name(result)
        self.assertEqual(cast['Uno']['profile_id'], 'maria')
        self.assertNotEqual(cast['Dos']['profile_id'], 'maria')

    def test_female_narrator_does_not_get_reserved_male_narrator(self):
        result = vc.cast_voices(
            [{'name': 'Narradora', 'role': 'narrator', 'gender': 'mujer',
              'language': 'en'}],
            CAST_PROFILES)
        assignment = result['assignments'][0]
        self.assertEqual(assignment['profile_id'], 'emma')
        self.assertEqual(assignment['source'], 'auto')

    def test_missing_narrator_profile_errors_with_options(self):
        with self.assertRaises(vc.CastingError) as ctx:
            vc.cast_voices(
                [{'name': 'Narrador', 'role': 'narrator'}],
                [profile('juan', 'Juan', description='hombre adulto')])
        self.assertIn('El Narrador - Ingles', str(ctx.exception))
        self.assertTrue(ctx.exception.details['options'])

    def test_character_gender_inferred_from_known_name(self):
        result = vc.cast_voices(
            [{'name': 'María', 'language': 'es'}], CAST_PROFILES)
        assignment = result['assignments'][0]
        self.assertEqual(assignment['requested']['gender'], 'mujer')
        self.assertEqual(assignment['profile']['gender'], 'mujer')

    def test_injected_callable_and_payload_shapes(self):
        characters = [{'name': 'Marco', 'gender': 'hombre',
                       'language': 'es'}]
        via_callable = vc.cast_voices(
            characters, profiles_fetcher=lambda: {'profiles': CAST_PROFILES})
        self.assertEqual(via_callable['assignments'][0]['profile_id'],
                         'juan')
        via_dict = vc.cast_voices(characters, {'voices': CAST_PROFILES})
        self.assertEqual(via_dict['assignments'][0]['profile_id'], 'juan')

    def test_duplicate_and_invalid_profiles_warn_not_invent(self):
        result = vc.cast_voices(
            [{'name': 'Marco', 'gender': 'hombre', 'language': 'es'}],
            [profile('juan', 'Juan', language='Spanish',
                     description='hombre joven'),
             profile('juan', 'Juan Copia', language='Spanish'),
             {'name': 'Sin Id'}])
        self.assertEqual(result['assignments'][0]['profile_id'], 'juan')
        self.assertEqual(len(result['warnings']), 2)


class FetchTests(unittest.TestCase):
    def test_fetch_profiles_with_mock_opener(self):
        seen = {}

        class FakeResponse:
            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def read(self):
                return json.dumps(CAST_PROFILES).encode('utf-8')

        def fake_opener(request, timeout=None):
            seen['url'] = request.full_url
            seen['timeout'] = timeout
            return FakeResponse()

        profiles = vc.fetch_profiles('http://127.0.0.1:3900',
                                     opener=fake_opener, timeout=3)
        self.assertEqual(seen, {'url': 'http://127.0.0.1:3900/profiles',
                                'timeout': 3})
        self.assertEqual(profiles[0]['name'], 'El Narrador - Ingles')

    def test_fetch_rejects_non_loopback(self):
        with self.assertRaises(vc.CastingError):
            vc.fetch_profiles('https://example.com',
                              opener=mock.Mock(side_effect=AssertionError))


class CliTests(unittest.TestCase):
    def test_cli_cast_with_profiles_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            characters = Path(tmp) / 'characters.json'
            profiles = Path(tmp) / 'profiles.json'
            characters.write_text(json.dumps([
                {'name': 'Narrador', 'role': 'narrator'},
                {'name': 'Lucía', 'gender': 'mujer', 'age': 'elderly',
                 'language': 'es'},
            ]), encoding='utf-8')
            profiles.write_text(json.dumps(CAST_PROFILES), encoding='utf-8')
            stdout = io.StringIO()
            with redirect_stdout(stdout):
                code = vc.main(['cast', '--characters', str(characters),
                                '--profiles-file', str(profiles)])
            self.assertEqual(code, 0)
            result = json.loads(stdout.getvalue())
            cast = assignments_by_name(result)
            self.assertEqual(cast['Narrador']['profile_id'], 'narr')
            self.assertEqual(cast['Lucía']['profile_id'], 'abuela')

    def test_cli_cast_inline_json_and_error_exit(self):
        stdout = io.StringIO()
        with redirect_stdout(stdout):
            code = vc.main([
                'cast',
                '--characters-json',
                json.dumps([{'name': 'Marco', 'gender': 'hombre',
                             'language': 'es'}]),
                '--profiles-json', json.dumps(CAST_PROFILES),
            ])
        self.assertEqual(code, 0)
        self.assertEqual(
            json.loads(stdout.getvalue())['assignments'][0]['profile_id'],
            'juan')

        stderr = io.StringIO()
        with redirect_stderr(stderr):
            code = vc.main([
                'cast',
                '--characters-json',
                json.dumps([{'name': 'Lucía', 'gender': 'mujer'}]),
                '--profiles-json',
                json.dumps([profile('juan', 'Juan',
                                    description='hombre adulto')]),
            ])
        self.assertEqual(code, 2)
        payload = json.loads(stderr.getvalue())
        self.assertIn('error', payload)
        self.assertIn('details', payload)


if __name__ == '__main__':
    unittest.main()
