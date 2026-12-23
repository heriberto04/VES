"""Spanish content: brief, rhythm, SEO metadata, captions, warnings.

Language is es|en and duration 10-1800 s. English plans at
2.4 words/s; Spanish at 2.2 words/s (band 2.1-2.3) because Spanish
words carry more syllables -- see story_structure's module docstring.
"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import agent_authoring  # noqa: E402
import story_structure  # noqa: E402
from narration_text import split_text  # noqa: E402
from publish_metadata import (clean_title, normalize_publish, slugify,  # noqa: E402
                              title_guidance)
from subtitle_cues import cue_text, read_srt, speaker_label  # noqa: E402
from sync_subtitles import from_alignment, from_manifest, split_words  # noqa: E402


def spanish_script():
    lines = [
        'Tu costa se inunda, se vacía y vuelve a inundarse.',
        '¿Por qué regresa el agua siempre?',
        'La Luna tira del océano más cercano.',
        'Ese tirón levanta una joroba de agua.',
        'El agua lejana queda rezagada tras la Tierra.',
        'Allí se forma otra joroba enorme.',
        'La Tierra gira entre ambas jorobas cada día.',
        'Tu orilla pasa por cada joroba.',
        'Por eso la marea alta siempre regresa.',
        'Ese ritmo constante moldea cada costa que conoces.',
    ]
    sections = [{'id': f'beat-{i}', 'heading': f'Parte {i}',
                 'narration': line, 'objective': line}
                for i, line in enumerate(lines, 1)]
    return {'language': 'es', 'sections': sections,
            'retention': {'promise': 'Dos mareas explicadas',
                          'hook': lines[0], 'firstValue': lines[2],
                          'payoff': lines[8]}}


class RhythmTests(unittest.TestCase):
    def test_spanish_rhythm_slower_than_english(self):
        self.assertEqual(story_structure.WORDS_PER_SECOND['en'], 2.4)
        self.assertEqual(story_structure.WORDS_PER_SECOND['es'], 2.2)
        self.assertTrue(2.1 <= story_structure.WORDS_PER_SECOND['es']
                        <= 2.3)
        # Same seconds, fewer Spanish words (~8% fewer).
        self.assertEqual(story_structure.target_words(60, 'en'), 144)
        self.assertEqual(story_structure.target_words(60, 'es'), 132)
        self.assertEqual(story_structure.word_range('short-form', 'en'),
                         (95, 130))
        self.assertEqual(story_structure.word_range('short-form', 'es'),
                         (87, 119))
        self.assertEqual(story_structure.word_range('long-form', 'en'),
                         (900, 1100))
        self.assertEqual(story_structure.word_range('long-form', 'es'),
                         (825, 1008))
        self.assertAlmostEqual(
            story_structure.estimated_duration_sec(132, 'es'), 60)

    def test_duration_bounds_10_to_1800(self):
        self.assertEqual(story_structure.target_words(10, 'es'), 22)
        self.assertEqual(story_structure.target_words(1800, 'es'), 3960)
        for bad in (9, 1801, 0, 'abc', None):
            with self.assertRaises(ValueError):
                story_structure.validate_duration(bad)
        lo, hi = story_structure.word_range(language='es',
                                            duration_sec=60)
        self.assertLess(lo, 132)
        self.assertGreater(hi, 132)

    def test_language_normalization(self):
        for value in ('es', 'ES', 'es-419', 'Spanish', 'español',
                      'castellano'):
            self.assertEqual(story_structure.normalize_language(value),
                             'es')
        for value in ('en', 'en-US', 'English', 'inglés', None, ''):
            self.assertEqual(story_structure.normalize_language(value),
                             'en')
        with self.assertRaises(ValueError):
            story_structure.normalize_language('fr')


class BriefTests(unittest.TestCase):
    def test_spanish_script_requirements(self):
        req = agent_authoring.script_requirements(
            '¿Por qué sube la marea?', 'short-form',
            'lemo:crayon-world', 'es')
        self.assertEqual(req['languageCode'], 'es')
        self.assertEqual(req['words'], '84-114 total (about 99 at 2.2 words/second for 45s)')
        self.assertEqual(req['wordsPerSecond'], 2.2)
        rules = ' '.join(req['rules'])
        self.assertIn('español', rules)
        self.assertIn('acentos', rules)
        self.assertIn('¿ ¡', rules)
        self.assertIn('entirely in Spanish', rules)  # publish guidance
        self.assertIn('"language": "es"', rules)
        structure = req['storyStructure']
        self.assertEqual(structure['language'], 'es')
        self.assertEqual(structure['beatMap'][0]['block'], 'Gancho')
        self.assertTrue(any('2.2 palabras/s' in line
                            for line in structure['delivery']))

    def test_english_requirements_unchanged(self):
        req = agent_authoring.script_requirements(
            'Why tides rise', 'long-form', 'lemo:crayon-world')
        self.assertEqual(req['languageCode'], 'en')
        self.assertEqual(req['words'], '857-1159 total (about 1008 at 2.4 words/second for 420s)')
        self.assertIn('about 47', req['beats'])
        self.assertIn('English', ' '.join(req['rules']))

    def test_duration_drives_words_and_beats(self):
        req = agent_authoring.script_requirements(
            'Tema', 'short-form', 'lemo:crayon-world', 'es',
            duration_sec=60)
        self.assertEqual(req['wordRange'], [112, 152])
        self.assertEqual(req['durationSec'], 60)
        with self.assertRaises(ValueError):
            agent_authoring.script_requirements(
                'Tema', 'short-form', 'lemo:crayon-world', 'es',
                duration_sec=5)

    def test_spanish_scene_labels_and_cap(self):
        board = agent_authoring.storyboard_requirements(
            'short-form', 'lemo:crayon-world', language='es')
        rules = ' '.join(board['rules'])
        self.assertIn('Etiquetas de escena en español', rules)
        self.assertIn('at most 21 words', rules)
        board_en = agent_authoring.storyboard_requirements(
            'short-form', 'lemo:crayon-world')
        self.assertIn('at most 23 words', ' '.join(board_en['rules']))

    def test_spanish_film_contract_labels(self):
        film = agent_authoring.film_requirements('lemo:crayon-world',
                                                 'es')
        self.assertEqual(film['language'], 'es')
        self.assertIn('en español',
                      ' '.join(film['contract']))

    def test_write_brief_reads_job_language_and_duration(self):
        with tempfile.TemporaryDirectory() as tmp:
            job = {'id': 'job-es', 'topic': '¿Por qué sube la marea?',
                   'format': 'short-form', 'style': 'lemo:crayon-world',
                   'captions': 'burned', 'language': 'es',
                   'duration_sec': 60}
            brief = agent_authoring.write_brief(Path(tmp), job)
            self.assertEqual(brief['language'], 'es')
            self.assertEqual(brief['durationSec'], 60)
            self.assertIn('language es', brief['instruction'])
            md = (Path(tmp) / 'authoring' / 'AUTHORING.md').read_text(
                encoding='utf-8')
            self.assertIn('Language: es', md)
            self.assertIn('Spanish (español)', md)
            self.assertIn('112-152 total (about 132 at 2.2 words/second', md)
            saved = json.loads((Path(tmp) / 'authoring' / 'brief.json')
                               .read_text(encoding='utf-8'))
            self.assertEqual(saved['script']['languageCode'], 'es')


class StoryWarningTests(unittest.TestCase):
    def test_good_spanish_script_has_no_warnings(self):
        self.assertEqual(
            story_structure.script_warnings(spanish_script(),
                                            'short-form'), [])

    def test_spanish_preamble_and_cta_warn_in_spanish(self):
        script = {'language': 'es', 'sections': [
            {'narration': '¡Bienvenidos! En este video vamos a ver '
                          'cómo el niño y la niña miran la luna.'},
            {'narration': 'Y por eso la luna brilla cada noche sobre '
                          'el río tranquilo del pueblo.'},
            {'narration': 'Suscríbete y dale like ahora mismo, '
                          'por favor, amigo.'}]}
        warnings = story_structure.script_warnings(script, 'short-form')
        joined = ' '.join(warnings)
        self.assertIn('preámbulo', joined)
        self.assertIn('llamado a la acción', joined)

    def test_accents_never_warn_by_themselves(self):
        script = spanish_script()
        script['sections'][0]['narration'] = (
            '¡El niño pingüino comió jamón en Cádiz!')
        warnings = story_structure.script_warnings(script, 'short-form')
        self.assertFalse(any('accent' in w or 'acento' in w
                             for w in warnings))


class PublishTests(unittest.TestCase):
    def test_spanish_seo_metadata_keeps_accents(self):
        meta = normalize_publish(
            {'title': '¿Por qué el niño mira la luna llena?',
             'description': 'El niño y la niña descubren por qué la '
                            'luna llena brilla tanto.',
             'tags': ['#luna llena', '¿por qué hay luna llena?',
                      'niño y luna', 'LUNA LLENA']},
            'tema ignorado', {'language': 'es'})
        self.assertEqual(meta['language'], 'es')
        self.assertEqual(meta['title'],
                         '¿Por qué el niño mira la luna llena?')
        self.assertIn('niña', meta['description'])
        self.assertEqual(meta['tags'], ['luna llena',
                                        'por qué hay luna llena',
                                        'niño y luna'])
        self.assertEqual(meta['filename'],
                         'por-que-el-nino-mira-la-luna-llena.mp4')

    def test_slug_folds_accents_enye_and_umlaut(self):
        self.assertEqual(
            slugify('El niño pingüino comió jamón en Cádiz'),
            'el-nino-pinguino-comio-jamon-en-cadiz')
        self.assertEqual(slugify('¡Míralo, María José!'),
                         'miralo-maria-jose')

    def test_spanish_fallback_and_limits(self):
        meta = normalize_publish(None, '¿por qué sube la marea?',
                                 {'language': 'Spanish'})
        self.assertEqual(meta['title'], '¿Por qué sube la marea?')
        self.assertEqual(normalize_publish(None, '', language='es')
                         ['title'], 'Video sin título')
        long_title = clean_title('¿POR QUÉ LA LUNA BRILLA TANTO?')
        self.assertEqual(long_title, '¿Por Qué La Luna Brilla Tanto?')
        meta = normalize_publish(
            {'title': 'palabra ' * 40, 'description': 'frase ' * 200,
             'tags': [f'etiqueta {i}' for i in range(30)]},
            'tema', language='es')
        self.assertLessEqual(len(meta['title']), 100)
        self.assertLessEqual(len(meta['description']), 500)
        self.assertLessEqual(len(meta['tags']), 15)

    def test_guidance_per_language_same_limits(self):
        es = title_guidance('es')
        en = title_guidance('en')
        self.assertIn('Spanish', es)
        self.assertIn('never strip accents', es)
        for guidance in (es, en):
            self.assertIn('60 characters', guidance)
            self.assertIn('300 characters', guidance)
            self.assertIn('8-12', guidance)


class CaptionTests(unittest.TestCase):
    def test_speaker_labels_spanish(self):
        self.assertEqual(speaker_label('narrator', 'Narrador'), '')
        self.assertEqual(speaker_label('narrador'), '')
        self.assertEqual(speaker_label('voz', 'La Narradora'), '')
        self.assertEqual(speaker_label('maria', 'María José'),
                         'María José: ')
        self.assertEqual(cue_text('¡Míralo, niño!', 'luis', 'Luis'),
                         'Luis: ¡Míralo, niño!')

    def test_from_manifest_spanish_labels_and_cap(self):
        manifest = {'language': 'es', 'segmentGapSec': 0,
                    'master': {'durationSec': 3}, 'segments': [
                        {'status': 'ok',
                         'text': 'El niño miró la luna llena sobre el '
                                 'río tranquilo del pueblo.',
                         'durationSec': 1, 'speaker': 'narrator',
                         'speakerName': 'Narrador'},
                        {'status': 'ok',
                         'text': '¡Mírala, María! ¿La ves brillar?',
                         'durationSec': 1, 'speaker': 'luis',
                         'speakerName': 'Luis'},
                        {'status': 'ok',
                         'text': '¡Sí! Es hermosa esta noche.',
                         'durationSec': 1, 'speaker': 'maria',
                         'speakerName': 'María'}]}
        cues = from_manifest(manifest)
        self.assertFalse(cues[0]['text'].startswith('Narrador'))
        # Spanish cues cap at 8 words (longer words, same line width).
        self.assertTrue(all(len(c['text'].split()) <= 9 for c in cues))
        texts = [c['text'] for c in cues]
        self.assertIn('Luis: ¡Mírala, María! ¿La ves brillar?', texts)
        self.assertIn('María: ¡Sí! Es hermosa esta noche.', texts)

    def test_split_words_and_narration_preserve_spanish(self):
        chunks = split_words('¿Por qué el niño pingüino comió jamón '
                             'ayer en Cádiz ?', 4)
        self.assertEqual(' '.join(chunks),
                         '¿Por qué el niño pingüino comió jamón ayer '
                         'en Cádiz ?')
        parts = split_text('¡El niño miró la luna! ¿La niña también '
                           'la vio desde Cádiz?', 24)
        self.assertEqual(' '.join(parts),
                         '¡El niño miró la luna! ¿La niña también la '
                         'vio desde Cádiz?')

    def test_read_srt_preserves_spanish(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'subs.srt'
            path.write_text(
                '1\n00:00:00,000 --> 00:00:01,500\n'
                'María: ¡Míralo, niño!\n\n'
                '2\n00:00:01,500 --> 00:00:03,000\n'
                '¿Por qué brilla la luna?\n', encoding='utf-8')
            cues = read_srt(path)
            self.assertEqual(cues[0]['text'], 'María: ¡Míralo, niño!')
            self.assertEqual(cues[1]['text'],
                             '¿Por qué brilla la luna?')

    def test_alignment_labels_each_speaker_turn(self):
        segments = [
            ('narrator', 'Narrador', 'La luna salió sobre el río.'),
            ('ana', 'Ana', '¡Mírala, Luis!'),
            ('luis', 'Luis', '¿La ves brillar?'),
            ('ana', 'Ana', '¡Sí, es hermosa!'),
        ]
        words, manifest_segments, cursor = [], [], 0.0
        for speaker, name, text in segments:
            manifest_segments.append(
                {'status': 'ok', 'text': text, 'speaker': speaker,
                 'speakerName': name})
            for token in text.split():
                words.append({'text': token, 'startSec': cursor,
                              'endSec': cursor + 0.3})
                cursor += 0.3
        manifest = {'language': 'es', 'segments': manifest_segments,
                    'master': {'durationSec': cursor}}
        cues = from_alignment(manifest, {'words': words,
                                         'method': 'test'})
        texts = [c['text'] for c in cues]
        self.assertEqual(texts[0], 'La luna salió sobre el río.')
        self.assertIn('Ana: ¡Mírala, Luis!', texts)
        self.assertIn('Luis: ¿La ves brillar?', texts)
        # Ana speaks again after Luis: her new turn is labelled again.
        self.assertIn('Ana: ¡Sí, es hermosa!', texts)


if __name__ == '__main__':
    unittest.main()
