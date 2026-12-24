"""Agent authoring: dashboard waits, agent writes files, validate + resume."""
import json
import sys
import tempfile
import unittest
from unittest import mock
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import agent_authoring  # noqa: E402
import dashboard  # noqa: E402
import dashboard_production  # noqa: E402

BEATS = [
    ('Two bulges of ocean',
     'Most coasts get two high tides every day because the ocean forms two bulges.'),
    ('The Moon pulls water',
     'The Moon pulls hardest on the water facing it, raising one bulge toward the Moon.'),
    ('The far side bulge',
     'On the far side, the pull is weakest, so water is left behind in a second bulge.'),
    ('Earth spins through',
     'Earth rotates through both bulges, so a coast passes through high water twice daily.'),
    ('Why timing shifts',
     'The Moon also moves along its orbit, so high tide arrives later each day.'),
    ('Continents reshape tides',
     'Continents, bays, and shallow shelves bend the bulges, changing local tide height.'),
    ('Some coasts differ',
     'A few places get one daily tide because their basin resonates with a different rhythm.'),
    ('The simple picture',
     'Two bulges plus one spinning Earth explain the twice daily rhythm of most tides.'),
]
KINDS = ['wave', 'moon', 'wave', 'planet', 'clock', 'island', 'wave', 'sun']


def fixture_script():
    sections = []
    for index, ((heading, narration), kind) in enumerate(zip(BEATS, KINDS), 1):
        sections.append({
            'id': f'beat-{index}', 'heading': heading, 'narration': narration,
            'objective': heading,
            'styleScene': {
                'title': heading, 'setting': 'Paper coastline under a scribbled sky',
                'subject': 'Ocean bulge', 'action': 'Water rises toward the shore',
                'background': 'Crayon hills and sky',
                'palette': ['#7fb2d9', '#f2e3b3', '#88b06a'],
                'transitionToNext': 'push',
                'model': {'note': 'Two bulges, one spinning Earth',
                          'elements': [
                              {'kind': kind, 'at': [42, 56], 'size': 42,
                               'tone': 'main', 'label': 'High tide'},
                              {'kind': 'tree', 'at': [74, 64], 'size': 26, 'tone': 'accent'},
                              {'kind': 'sun', 'at': [82, 20], 'size': 18, 'tone': 'soft'}]},
            },
        })
    narration = ' '.join(beat[1] for beat in BEATS)
    return {
        'title': 'Why Most Coasts Get Two High Tides',
        'format': 'short-form', 'language': 'English',
        'targetAudience': 'Curious general audience',
        'hook': BEATS[0][1], 'narration': narration, 'sections': sections,
        'sources': [], 'estimatedDurationSec': len(narration.split()) / 2.5,
        'retention': {'promise': 'Why two high tides happen each day',
                      'hook': BEATS[0][1], 'firstValue': BEATS[1][1],
                      'payoff': BEATS[-1][1]},
        'publish': {'title': 'Why Most Coasts Get Two High Tides Per Day',
                    'description': 'Two high tides per day happen because Earth spins '
                                   'through two ocean bulges raised by the Moon.',
                    'tags': ['why two high tides', 'how tides work', 'moon tides explained']},
    }


class AgentAuthoringTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.projects = Path(self.tmp.name) / 'projects'
        self.queue = dashboard.Queue(self.projects)

    def tearDown(self):
        self.tmp.cleanup()

    def add_tides_job(self):
        return self.queue.add({'topic': 'Why most coasts get two high tides per day',
                               'format': 'short-form', 'style': 'lemo:crayon-world',
                               'captions': 'burned', 'mode': 'fast'})

    def test_new_job_waits_for_agent_with_brief_and_instruction(self):
        job_id = self.add_tides_job()
        job = self.queue.listing()[0]
        self.assertEqual(job['status'], 'waiting-agent')
        self.assertIn('Waiting for AI agent', job['stage'])
        self.assertIn(job_id, job['authoring']['instruction'])
        self.assertIn('you are the author', job['authoring']['instruction'])
        project = self.projects / job['project']
        brief = json.loads((project / 'authoring' / 'brief.json').read_text(encoding='utf-8'))
        self.assertEqual(brief['style'], 'lemo:crayon-world')
        self.assertEqual(brief['storyboard']['styleLabel'], 'Crayon World 3D')
        self.assertTrue(brief['storyboard']['direction'])
        self.assertIn('publish', ' '.join(brief['script']['rules']))
        md = (project / 'authoring' / 'AUTHORING.md').read_text(encoding='utf-8')
        self.assertIn('agent_authoring.py', md)
        self.assertIn('validate', md)
        # Worker must not pick it up while waiting.
        self.assertIsNone(self.queue.claim())

    def test_prepared_topic_skips_authoring(self):
        self.queue.add({'topic': 'Why Solar Panels Still Work on Cloudy Days',
                        'format': 'short-form', 'style': 'lemo:urban-sketch',
                        'captions': 'burned', 'mode': 'fast'})
        job = self.queue.listing()[0]
        self.assertEqual(job['status'], 'queued')
        self.assertIsNone(job['authoring'])

    def test_claim_validate_resume_happy_path(self):
        job_id = self.add_tides_job()
        job, brief = agent_authoring.claim_job(self.projects, job_id)
        self.assertEqual(self.queue.listing()[0]['status'], 'authoring')
        project = self.projects / job['project']
        (project / 'writing').mkdir(parents=True, exist_ok=True)
        (project / 'writing' / 'script.json').write_text(
            json.dumps(fixture_script()), encoding='utf-8')
        _job, script, storyboard = agent_authoring.validate_job(self.projects, job_id)
        self.assertEqual(script['publish']['title'],
                         'Why Most Coasts Get Two High Tides Per Day')
        self.assertEqual(len(storyboard['scenes']), len(BEATS))
        agent_authoring.resume_job(self.projects, job_id)
        self.assertEqual(self.queue.listing()[0]['status'], 'queued')
        claimed = self.queue.claim()
        self.assertEqual(claimed['id'], job_id)

    def test_invalid_authored_files_bounce_back_with_specifics(self):
        job_id = self.add_tides_job()
        job = self.queue.listing()[0]
        project = self.projects / job['project']
        script = fixture_script()
        del script['sections'][2]['styleScene']  # one beat not directed
        (project / 'writing').mkdir(parents=True, exist_ok=True)
        (project / 'writing' / 'script.json').write_text(json.dumps(script), encoding='utf-8')
        with self.assertRaises(SystemExit) as caught:
            agent_authoring.validate_job(self.projects, job_id)
        self.assertIn('beat-3', str(caught.exception))
        listing = self.queue.listing()[0]
        self.assertEqual(listing['status'], 'waiting-agent')
        self.assertIn('beat-3', listing['stage'])
        brief = json.loads((project / 'authoring' / 'brief.json').read_text(encoding='utf-8'))
        self.assertTrue(any('beat-3' in error for error in brief['errors']))
        # Dashboard resume endpoint path also refuses and keeps it waiting.
        with self.assertRaises(ValueError):
            self.queue.resume_prepared(job_id)
        self.assertEqual(self.queue.listing()[0]['status'], 'waiting-agent')

    def test_run_job_parks_instead_of_authoring(self):
        job_id = self.add_tides_job()
        job = dict(self.queue.get(job_id))
        project = self.projects / job['project']
        with self.assertRaises(dashboard_production.WaitingForAgent):
            dashboard_production.run_job(job, lambda stage: None, project)
        self.assertTrue((project / 'authoring' / 'AUTHORING.md').is_file())

    def test_resumed_job_runs_local_production(self):
        job_id = self.add_tides_job()
        job = dict(self.queue.get(job_id))
        project = self.projects / job['project']
        (project / 'writing').mkdir(parents=True, exist_ok=True)
        (project / 'writing' / 'script.json').write_text(
            json.dumps(fixture_script()), encoding='utf-8')
        agent_authoring.resume_job(self.projects, job_id)
        claimed = self.queue.claim()

        class FakeProcess:
            stdout = iter(['OK seg-01 recorded\n', 'VES_RENDER_SCENE 1\n'])

            def __enter__(self):
                (project / 'output').mkdir(parents=True, exist_ok=True)
                (project / 'output' / 'final-short-form.mp4').write_bytes(b'video')
                (project / 'reports').mkdir(parents=True, exist_ok=True)
                (project / 'reports' / 'quality-report.short-form.production.1.json').write_text(
                    json.dumps({'checks': [{'status': 'pass'}]}), encoding='utf-8')
                return self

            def __exit__(self, *exc):
                return False

            def wait(self):
                return 0

        with mock.patch.object(dashboard_production, 'voice_preflight', lambda project: None), \
                mock.patch.object(dashboard_production.subprocess, 'Popen',
                                  lambda *a, **k: FakeProcess()), \
                mock.patch.object(dashboard_production.subprocess, 'run',
                                  lambda *a, **k: mock.Mock(returncode=0)):
            status, message = dashboard_production.run_job(
                claimed, lambda stage: None, project)
        self.assertEqual(status, 'review')
        publish = json.loads((project / 'output' / 'publish.json').read_text(encoding='utf-8'))
        self.assertEqual(publish['title'], 'Why Most Coasts Get Two High Tides Per Day')
        named = project / 'output' / 'why-most-coasts-get-two-high-tides-per-day.mp4'
        self.assertTrue(named.is_file())
        self.assertTrue((project / 'direction' / 'storyboard.short.json').is_file())

    def test_cli_create_list(self):
        job, waiting = agent_authoring.create_job(
            self.projects, 'Why the sky is blue', 'long-form',
            'lemo:crayon-world', 'burned', orientation='horizontal',
            duration_seconds=420, language='es')
        self.assertTrue(waiting)
        self.assertEqual(job['mode'], 'film')
        self.assertEqual(job['orientation'], 'horizontal')
        self.assertEqual(job['durationSeconds'], 420)
        self.assertEqual(job['language'], 'es')
        stored = agent_authoring.get_job(self.projects, job['id'])
        self.assertEqual(stored['orientation'], 'horizontal')
        self.assertEqual(stored['duration_seconds'], 420)
        self.assertEqual(stored['language'], 'es')
        pending = agent_authoring.pending_jobs(self.projects)
        self.assertEqual([row['id'] for row in pending], [job['id']])

    def test_no_authoring_endpoint_remains(self):
        offenders = []
        for folder in (SKILL / 'scripts', SKILL / 'dashboard'):
            for path in folder.rglob('*'):
                if path.suffix not in ('.py', '.js', '.html') or '__pycache__' in path.parts:
                    continue
                text = path.read_text(encoding='utf-8', errors='ignore')
                for needle in ('generate/text', 'VES_OPENCODE', 'VES_DASHBOARD_MODEL',
                               'VES_LOCAL_LLM', 'opencode_author'):
                    if needle in text:
                        offenders.append(f'{path.name}: {needle}')
        self.assertEqual(offenders, [])


if __name__ == '__main__':
    unittest.main()
