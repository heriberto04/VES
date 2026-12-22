"""Authoring resilience: transient 503s retry, fall back, and explain."""
import sys
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import opencode_author  # noqa: E402


def run_request(fake_api, session_id=None):
    progress, delays = [], []
    with mock.patch.object(opencode_author, 'executable', return_value='opencode'), \
            mock.patch.object(opencode_author, 'api', side_effect=fake_api):
        reply = opencode_author.request_json(
            {'idea': 'tides'}, 'system', Path('.'), session_id,
            progress=progress.append, sleep=delays.append)
    return reply, progress, delays


class Transient503Tests(unittest.TestCase):
    def test_503_then_success_retries_with_backoff(self):
        calls = []

        def fake_api(cli, method, path, cwd, payload=None, timeout=12):
            calls.append(path)
            if len(calls) < 3:
                raise OSError('HTTP 503 Service Unavailable')
            return {'text': '{"title": "tides"}'}

        reply, progress, delays = run_request(fake_api)
        self.assertEqual(reply['title'], 'tides')
        self.assertEqual(len(calls), 3)
        self.assertEqual(delays, [5, 15])
        self.assertTrue(any('retrying' in note for note in progress))

    def test_503_exhausted_gives_plain_language_next_step(self):
        def fake_api(cli, method, path, cwd, payload=None, timeout=12):
            raise OSError('HTTP 503 Service Unavailable')

        with self.assertRaises(OSError) as caught:
            run_request(fake_api)
        message = str(caught.exception)
        self.assertIn('temporarily unavailable', message)
        self.assertIn('tried 3 times', message)
        self.assertIn('Retry job', message)
        self.assertIn('switch to a different model', message)
        self.assertIn('/api/experimental/generate/text', message)
        self.assertNotEqual(message.strip(), 'HTTP 503 Service Unavailable')

    def test_session_model_503_falls_back_to_default_model(self):
        generate = []

        def fake_api(cli, method, path, cwd, payload=None, timeout=12):
            if path.startswith('/api/session/'):
                return {'data': {'model': {'providerID': 'acme', 'modelID': 'busy-1'}}}
            generate.append(payload)
            if payload.get('model') is not None:
                raise OSError('HTTP 503 Service Unavailable')
            return {'text': '{"title": "default answered"}'}

        reply, progress, delays = run_request(fake_api, session_id='ses_1')
        self.assertEqual(reply['title'], 'default answered')
        # 3 tries on the session model, then the default model answers.
        self.assertEqual(len(generate), 4)
        self.assertNotIn('model', generate[-1])
        self.assertTrue(any('default model' in note for note in progress))

    def test_env_model_override_is_sent(self):
        generate = []

        def fake_api(cli, method, path, cwd, payload=None, timeout=12):
            generate.append(payload)
            return {'text': '{"title": "pinned"}'}

        with mock.patch.dict('os.environ',
                             {'VES_OPENCODE_MODEL': 'acme/fast-1'}):
            reply, progress, delays = run_request(fake_api)
        self.assertEqual(reply['title'], 'pinned')
        self.assertEqual(generate[0].get('model'), 'acme/fast-1')

    def test_connection_refused_is_transient(self):
        self.assertTrue(opencode_author.is_transient(
            OSError('connect ECONNREFUSED 127.0.0.1:4096')))
        self.assertFalse(opencode_author.is_transient(
            OSError('HTTP 404 model not found')))


if __name__ == '__main__':
    unittest.main()
