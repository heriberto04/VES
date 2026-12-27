"""Regression tests from the 2026-12-22 full audit pass."""
import json
import os
import socket
from unittest.mock import patch
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
SCRIPTS = SKILL / 'scripts'


def run(script, *args):
    return subprocess.run([sys.executable, str(SCRIPTS / script), *args],
                          capture_output=True, text=True, encoding='utf-8',
                          errors='replace', timeout=60)


class AuditFixTests(unittest.TestCase):
    def test_every_style_has_a_local_dashboard_preview(self):
        catalog = json.loads((SKILL / 'templates' / 'lemo-catalog.json')
                             .read_text(encoding='utf-8'))
        missing = [slug for slug in catalog
                   if not (SKILL / 'dashboard' / 'previews' / f'{slug}.jpg').is_file()]
        self.assertEqual(missing, [])

    def test_dashboard_has_no_external_preview_fallback(self):
        source = (SCRIPTS / 'dashboard.py').read_text(encoding='utf-8')
        self.assertNotIn('raw.githubusercontent.com', source)

    def test_job_path_never_fetches_upstream_style_content(self):
        source = (SCRIPTS / 'dashboard_production.py').read_text(encoding='utf-8')
        self.assertNotIn('lemo_styles.prepare(', source)

    def test_interrupted_jobs_can_be_retried_and_cleared(self):
        server = (SCRIPTS / 'dashboard.py').read_text(encoding='utf-8')
        ui = (SKILL / 'dashboard' / 'dashboard.js').read_text(encoding='utf-8')
        self.assertIn("'interrupted'", server.split('CLEARABLE')[1].split('\n')[0])
        self.assertIn("'interrupted','waiting-agent','authoring'", ui)

    def test_voice_preflight_runs_after_authoring_validation(self):
        # Agent authors first; VoiceStudio is checked before production so a
        # closed VoiceStudio blocks with a friendly message, not mid-render.
        source = (SCRIPTS / 'dashboard_production.py').read_text(encoding='utf-8')
        run_job = source.split('def run_job')[1]
        self.assertLess(run_job.index('validate_authored_job(project,job)'),
                        run_job.index('voice_preflight(project)'))
        self.assertLess(run_job.index('voice_preflight(project)'),
                        run_job.index("'produce.py'"))

    def test_quality_warnings_are_advisory_not_failures(self):
        source = (SCRIPTS / 'quality_check.py').read_text(encoding='utf-8')
        self.assertIn("if status=='fail'", source)
        self.assertNotIn("status in ('fail','warn')", source)

    def test_sync_subtitles_rejects_empty_cues(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp)
            narration = project / 'production' / 'narration'
            narration.mkdir(parents=True)
            (narration / 'narration-manifest.json').write_text(json.dumps({
                'segments': [{'id': 'seg-01', 'text': '', 'status': 'error',
                              'durationSec': 0}],
                'master': {'durationSec': 0},
            }), encoding='utf-8')
            result = run('sync_subtitles.py', '--project', str(project),
                         '--format', 'short-form')
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('No subtitle cues', result.stderr + result.stdout)
            self.assertNotIn('Traceback', result.stderr)

    def test_generate_narration_missing_voicestudio_is_friendly(self):
        # Reserve a loopback port without listening, independently of any
        # real VoiceStudio service running on the developer machine.
        with tempfile.TemporaryDirectory() as tmp, socket.socket() as unavailable:
            unavailable.bind(('127.0.0.1', 0))
            url = f'http://127.0.0.1:{unavailable.getsockname()[1]}'
            with patch.dict(os.environ, {'VES_VOICESTUDIO_URL': url}):
                result = run('generate_narration.py', '--project', tmp,
                             '--text', 'Hello world.')
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('VoiceStudio is not reachable', result.stderr + result.stdout)
            self.assertNotIn('Traceback', result.stderr)


if __name__ == '__main__':
    unittest.main()
