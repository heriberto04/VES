"""Spanish voice front: language-hard casting, creation flow, narration.

All VoiceStudio profiles are mocks; the narration tests run against a local
mock HTTP backend and assert what would be sent to POST /generate.
"""
import io
import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
import wave
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / '.opencode/skills/viral-explainer-studio/scripts'
sys.path.insert(0, str(SCRIPTS))

import voice_casting as vc  # noqa: E402


def profile(pid, name, **extra):
    return dict({'id': pid, 'name': name}, **extra)


EN_NARRATOR = profile('narr-en', 'El Narrador - Ingles', language='English')
ES_NARRATOR = profile('narr-es', 'El Narrador - Espanol', language='Spanish',
                      description='hombre adulto')
PROFILES = [
    EN_NARRATOR,
    ES_NARRATOR,
    profile('carlos', 'Carlos', language='Spanish',
            description='hombre joven'),
    profile('maria', 'María', language='Spanish',
            description='mujer adulta'),
    profile('john', 'John', language='English', description='adult man'),
    profile('emma', 'Emma', language='English', description='young woman'),
    profile('mystery', 'Clone 42', description='hombre adulto'),
]


def by_name(result):
    return {a['character_name']: a for a in result['assignments']}


class SpanishCastingTests(unittest.TestCase):
    def test_spanish_narrator_distinct_from_english_narrator(self):
        result = vc.cast_voices(
            [{'name': 'Narrador', 'role': 'narrator', 'language': 'es'}],
            PROFILES)
        assignment = result['assignments'][0]
        self.assertEqual(assignment['profile_id'], 'narr-es')
        self.assertNotEqual(assignment['profile_id'], 'narr-en')
        self.assertEqual(assignment['profile']['language'], 'es')

    def test_spanish_narrator_without_default_casts_spanish_man(self):
        profiles = [p for p in PROFILES if p['id'] != 'narr-es']
        result = vc.cast_voices(
            [{'name': 'Narrador', 'role': 'narrator', 'gender': 'hombre',
              'age_group': 'adult', 'language': 'es'}],
            profiles, narrator_name=vc.NARRATOR_NAME_ES)
        self.assertEqual(result['assignments'][0]['profile_id'], 'carlos')

    def test_multi_voice_spanish_hombre_mujer(self):
        result = vc.cast_voices([
            {'name': 'Narrador', 'role': 'narrator', 'language': 'es'},
            {'name': 'Lucía', 'gender': 'mujer', 'language': 'es'},
            {'name': 'Marco', 'gender': 'hombre', 'age': 'young',
             'language': 'es'},
        ], PROFILES)
        cast = by_name(result)
        self.assertEqual(cast['Narrador']['profile_id'], 'narr-es')
        self.assertEqual(cast['Lucía']['profile_id'], 'maria')
        self.assertEqual(cast['Marco']['profile_id'], 'carlos')
        for assignment in result['assignments']:
            self.assertEqual(assignment['profile']['language'], 'es')

    def test_english_casting_unchanged(self):
        result = vc.cast_voices([
            {'name': 'Narrator', 'role': 'narrator', 'language': 'en'},
            {'name': 'Sofia', 'gender': 'mujer', 'language': 'en'},
        ], PROFILES)
        cast = by_name(result)
        self.assertEqual(cast['Narrator']['profile_id'], 'narr-en')
        self.assertEqual(cast['Sofia']['profile_id'], 'emma')

    def test_missing_spanish_voice_never_assigns_english(self):
        profiles = [EN_NARRATOR,
                    profile('john', 'John', language='English',
                            description='adult man'),
                    profile('emma', 'Emma', language='English',
                            description='young woman')]
        with self.assertRaises(vc.CastingError) as ctx:
            vc.cast_voices(
                [{'name': 'Narrador', 'role': 'narrator',
                  'gender': 'hombre', 'language': 'es'},
                 {'name': 'Lucía', 'gender': 'mujer', 'language': 'es'}],
                profiles)
        details = ctx.exception.details
        self.assertTrue(details['needs_confirmation'])
        proposals = details['voice_creation']
        self.assertEqual(len(proposals), 2)
        narrator_proposal = proposals[0]
        self.assertTrue(narrator_proposal['needs_confirmation'])
        self.assertEqual(
            narrator_proposal['proposed_profile']['name'],
            'El Narrador - Espanol')
        self.assertEqual(
            narrator_proposal['proposed_profile']['language'], 'Spanish')
        self.assertEqual(
            narrator_proposal['proposed_profile']['gender'], 'hombre')
        self.assertFalse(narrator_proposal['api']['supported'])
        self.assertIn('kind=clone', narrator_proposal['api']['evidence'])
        self.assertTrue(any('VoiceStudio' in step
                            for step in narrator_proposal['voicestudio_steps']))
        self.assertTrue(narrator_proposal['chat_options'])
        # The English narrator is not offered as the fix for Spanish.
        option_ids = {o['profile_id'] for o in details['options']}
        self.assertNotIn('narr-en', option_ids)

    def test_unknown_language_profile_not_auto_assigned_for_spanish(self):
        profiles = [profile('mystery', 'Clone 42',
                            description='hombre adulto')]
        with self.assertRaises(vc.CastingError) as ctx:
            vc.cast_voices(
                [{'name': 'Marco', 'gender': 'hombre', 'language': 'es'}],
                profiles)
        options = ctx.exception.details['options']
        self.assertEqual([o['profile_id'] for o in options], ['mystery'])
        self.assertIn('language is unknown', options[0]['note'])

    def test_spanish_name_alone_does_not_count_as_spanish_voice(self):
        got = vc.classify_profile(profile('x', 'María García'))
        self.assertIsNone(got['language'])
        got = vc.classify_profile(profile(
            'y', 'Voz Nueva', description='mujer adulta en español'))
        self.assertEqual(got['language'], 'es')
        got = vc.classify_profile(profile(
            'z', 'Clone 7', metadata={'language': 'es-419'}))
        self.assertEqual(got['language'], 'es')

    def test_explicit_override_crossing_language_warns(self):
        result = vc.cast_voices(
            [{'name': 'Lucía', 'gender': 'mujer', 'language': 'es',
              'voice_override': 'emma'}], PROFILES)
        self.assertEqual(result['assignments'][0]['profile_id'], 'emma')
        self.assertTrue(any('language=en' in w
                            for w in result['warnings']))


def wav_bytes(seconds=0.5, rate=24000):
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(rate)
        handle.writeframes(b''.join(
            b'\x40\x1f\xc0\xe0' for _ in range(int(seconds * rate))))
    return buf.getvalue()


class MockVoiceStudio(BaseHTTPRequestHandler):
    profiles = PROFILES
    generate_bodies = []

    def log_message(self, *args):
        pass

    def do_GET(self):
        body = json.dumps({'status': 'ok'} if self.path == '/health'
                          else type(self).profiles).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        length = int(self.headers.get('Content-Length') or 0)
        type(self).generate_bodies.append(
            self.rfile.read(length).decode('utf-8', 'ignore'))
        data = wav_bytes()
        self.send_response(200)
        self.send_header('Content-Type', 'audio/wav')
        self.end_headers()
        self.wfile.write(data)


class SpanishNarrationTests(unittest.TestCase):
    def run_narration(self, script, profiles=PROFILES, extra_args=()):
        MockVoiceStudio.profiles = profiles
        MockVoiceStudio.generate_bodies = []
        server = HTTPServer(('127.0.0.1', 0), MockVoiceStudio)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with tempfile.TemporaryDirectory() as tmp:
                proj = Path(tmp) / 'proj'
                (proj / 'writing').mkdir(parents=True)
                (proj / 'writing/script.json').write_text(
                    json.dumps(script), encoding='utf-8')
                env = {**os.environ,
                       'VES_VOICESTUDIO_URL':
                           f'http://127.0.0.1:{server.server_port}'}
                env.pop('VES_VOICE_NAME_ES', None)
                result = subprocess.run(
                    [sys.executable, str(SCRIPTS / 'generate_narration.py'),
                     '--project', str(proj), *extra_args],
                    capture_output=True, text=True, env=env)
                manifest = None
                manifest_path = (proj / 'production/narration'
                                 / 'narration-manifest.json')
                if manifest_path.is_file():
                    manifest = json.loads(manifest_path.read_text())
                return result, manifest, list(MockVoiceStudio.generate_bodies)
        finally:
            server.shutdown()
            server.server_close()

    def test_single_voice_spanish_uses_spanish_narrator(self):
        result, manifest, bodies = self.run_narration({
            'title': 'Nubes', 'language': 'Spanish',
            'narration': 'Las nubes cubrieron el barrio antes del desayuno.'})
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(manifest['language'], 'Spanish')
        self.assertEqual(manifest['languageCode'], 'es')
        self.assertEqual(manifest['voiceName'], 'El Narrador - Espanol')
        self.assertEqual(manifest['voiceId'], 'narr-es')
        self.assertTrue(bodies)
        self.assertIn('Spanish', bodies[0])
        self.assertIn('narr-es', bodies[0])
        self.assertNotIn('narr-en', bodies[0])

    def test_dialogue_spanish_casts_spanish_voices(self):
        result, manifest, bodies = self.run_narration({
            'title': 'Dos amigos', 'language': 'es',
            'characters': [
                {'id': 'lucia', 'name': 'Lucía', 'gender': 'mujer',
                 'age': 30},
                {'id': 'marco', 'name': 'Marco', 'gender': 'hombre',
                 'age': 25}],
            'sections': [
                {'id': 'b1', 'heading': 'Intro',
                 'narration': 'Lucía encontró una llave.',
                 'speaker': 'narrator'},
                {'id': 'b2', 'heading': 'Charla',
                 'lines': [{'speaker': 'lucia', 'text': '¡Mira esto!'},
                           {'speaker': 'marco', 'text': '¡Guau, ábrelo!'}]}]})
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(manifest['languageCode'], 'es')
        voices = [s['voiceId'] for s in manifest['segments']]
        self.assertEqual(voices, ['narr-es', 'maria', 'carlos'])
        for body in bodies:
            self.assertIn('Spanish', body)
            self.assertNotIn('English', body)

    def test_missing_spanish_voice_blocks_with_creation_proposal(self):
        profiles = [EN_NARRATOR,
                    profile('john', 'John', language='English',
                            description='adult man')]
        result, manifest, bodies = self.run_narration({
            'title': 'Nubes', 'language': 'Spanish',
            'narration': 'Las nubes cubrieron el barrio.'},
            profiles=profiles)
        self.assertNotEqual(result.returncode, 0)
        self.assertIsNone(manifest)
        self.assertEqual(bodies, [])  # nothing synthesized in English
        output = result.stdout + result.stderr
        self.assertIn('needs-confirmation', output)
        self.assertIn('El Narrador - Espanol', output)
        self.assertIn('Voice creation proposal', output)

    def test_english_single_voice_unchanged(self):
        result, manifest, bodies = self.run_narration({
            'title': 'Clouds', 'language': 'English',
            'narration': 'Clouds covered the neighborhood.'})
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(manifest['language'], 'English')
        self.assertEqual(manifest['voiceId'], 'narr-en')
        self.assertIn('English', bodies[0])


if __name__ == '__main__':
    unittest.main()
