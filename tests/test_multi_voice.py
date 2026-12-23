import json, os, subprocess, sys, tempfile, threading, unittest, wave
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / '.opencode/skills/viral-explainer-studio/scripts'
sys.path.insert(0, str(SCRIPTS))
import dialogue
import chat_queue
from sync_subtitles import from_manifest

PROFILES = [
    {'id': 'narr', 'name': 'El Narrador - Ingles', 'language': 'English',
     'gender': 'male', 'age': 'adult'},
    {'id': 'ana', 'name': 'Ana', 'language': 'English',
     'gender': 'female', 'age': 'young'},
    {'id': 'luis', 'name': 'Luis', 'language': 'English',
     'gender': 'male', 'age': 'young'},
    {'id': 'marta', 'name': 'Marta', 'language': 'English',
     'gender': 'female', 'age': 'adult'},
]

SCRIPT = {
    'title': 'Two friends', 'format': 'short-form', 'language': 'English',
    'characters': [
        {'id': 'ana', 'name': 'Ana', 'gender': 'mujer', 'age': 12,
         'role': 'protagonist'},
        {'id': 'luis', 'name': 'Luis', 'gender': 'hombre', 'age': 13,
         'role': 'friend'},
    ],
    'sections': [
        {'id': 'beat-1', 'heading': 'Intro', 'narration': 'Ana found a key.',
         'speaker': 'narrator'},
        {'id': 'beat-2', 'heading': 'Talk', 'narration': 'Look at this! Wow, open it!',
         'lines': [{'speaker': 'ana', 'text': 'Look at this!'},
                   {'speaker': 'luis', 'text': 'Wow, open it!'}]},
    ],
}


def wav_bytes(seconds=0.5, rate=24000):
    import io, struct
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        frames = b''.join(struct.pack('<h', 8000 if i % 2 else -8000)
                           for i in range(int(seconds * rate)))
        w.writeframes(frames)
    return buf.getvalue()


class DialogueTests(unittest.TestCase):
    def test_validate_and_join(self):
        chars, lines = dialogue.validate_dialogue(SCRIPT)
        self.assertEqual([l['speaker'] for l in lines],
                         ['narrator', 'ana', 'luis'])
        self.assertEqual(dialogue.joined_narration(SCRIPT),
                         'Ana found a key. Look at this! Wow, open it!')

    def test_unknown_speaker_blocked(self):
        bad = json.loads(json.dumps(SCRIPT))
        bad['sections'][1]['lines'][0]['speaker'] = 'ghost'
        with self.assertRaises(ValueError):
            dialogue.validate_dialogue(bad)

    def test_single_voice_compat(self):
        script = {'sections': [{'id': 'b1', 'heading': 'H',
                                'narration': 'Hello world.'}]}
        self.assertFalse(dialogue.is_dialogue(script))

    def test_intake_dialogue_and_gender_question(self):
        plan = chat_queue.plan_intake({
            'topic': 'historia de dos amigos', 'format': 'short-form',
            'style': 'lemo:rubber-hose'})
        self.assertTrue(plan['dialogue']['detected'])
        # One question at a time: characters/voices is step 8, after
        # topic/orientation/duration/style/language/captions/music.
        plan2 = chat_queue.plan_intake({
            'topic': 'story', 'orientation': 'vertical',
            'duration': '45 segundos', 'style': 'auto',
            'language': 'en', 'captions': 'burned',
            'music_bed': 'auto',
            'characters': [{'id': 'ana', 'name': 'Ana'}]})
        self.assertEqual(len(plan2['questions']), 1)
        self.assertEqual(plan2['nextQuestion']['step'], 'characters')
        self.assertEqual(plan2['nextQuestion']['stepNumber'], 8)
        self.assertTrue(any('Ana' in q for q in plan2['questions']))

    def test_caption_speaker_prefix(self):
        manifest = {'segmentGapSec': 0.35, 'master': {'durationSec': 2},
                    'segments': [
                        {'status': 'ok', 'text': 'Look at this!',
                         'durationSec': 1, 'speaker': 'ana',
                         'speakerName': 'Ana'},
                        {'status': 'ok', 'text': 'Wow open it',
                         'durationSec': 0.65, 'speaker': 'luis',
                         'speakerName': 'Luis'}]}
        cues = from_manifest(manifest)
        self.assertTrue(cues[0]['text'].startswith('Ana: '))
        self.assertTrue(cues[1]['text'].startswith('Luis: '))


class MockVoiceStudio(BaseHTTPRequestHandler):
    calls = []
    def log_message(self, *a):
        pass
    def do_GET(self):
        body = json.dumps({'status': 'ok'} if self.path == '/health'
                          else PROFILES).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.end_headers(); self.wfile.write(body)
    def do_POST(self):
        length = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(length).decode('utf-8', 'ignore')
        MockVoiceStudio.calls.append(body)
        data = wav_bytes()
        self.send_response(200)
        self.send_header('Content-Type', 'audio/wav')
        self.end_headers(); self.wfile.write(data)


class NarrationSmokeTests(unittest.TestCase):
    def test_two_characters_plus_narrator(self):
        server = HTTPServer(('127.0.0.1', 0), MockVoiceStudio)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with tempfile.TemporaryDirectory() as tmp:
                proj = Path(tmp) / 'proj'
                (proj / 'writing').mkdir(parents=True)
                (proj / 'writing/script.json').write_text(
                    json.dumps(SCRIPT), encoding='utf-8')
                env = {**os.environ,
                       'VES_VOICESTUDIO_URL':
                           f'http://127.0.0.1:{server.server_port}'}
                result = subprocess.run(
                    [sys.executable, str(SCRIPTS / 'generate_narration.py'),
                     '--project', str(proj)],
                    capture_output=True, text=True, env=env)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertIn('CASTING', result.stdout)
                manifest = json.loads(
                    (proj / 'production/narration/narration-manifest.json')
                    .read_text())
                self.assertTrue(manifest['multiVoice'])
                voices = [s['voiceName'] for s in manifest['segments']]
                self.assertEqual(len(set(voices)), 3, voices)
                self.assertEqual(
                    [s['speaker'] for s in manifest['segments']],
                    ['narrator', 'ana', 'luis'])
                starts = [s['startSec'] for s in manifest['segments']]
                self.assertEqual(starts, sorted(starts))
                self.assertTrue(
                    (proj / 'production/narration/narration-master.wav')
                    .is_file())
                # Re-run refuses overwrite: no duplicated audio.
                again = subprocess.run(
                    [sys.executable, str(SCRIPTS / 'generate_narration.py'),
                     '--project', str(proj)],
                    capture_output=True, text=True, env=env)
                self.assertNotEqual(again.returncode, 0)
        finally:
            server.shutdown()


if __name__ == '__main__':
    unittest.main()
