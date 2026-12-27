import json
import os
from pathlib import Path
import sqlite3
from contextlib import closing
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / '.opencode/skills/viral-explainer-studio/scripts'
sys.path.insert(0, str(SCRIPTS))

import film_mode  # noqa: E402


def script_fixture():
    return {'sections': [
        {'id': 'beat-1', 'heading': 'One', 'narration': 'The sea climbs.'},
        {'id': 'beat-2', 'heading': 'Two', 'narration': 'The Moon pulls.'},
        {'id': 'beat-3', 'heading': 'Three', 'narration': 'The harbour fills.'},
    ]}


class FakeRenderer:
    """Stand-in for film_render.mjs: writes frame files, reports JSON."""

    def __init__(self, scenes=None, blocked=None, nondeterministic=False):
        self.scenes = scenes or [
            {'beatId': 'beat-1', 'start': 0, 'end': 4, 'shot': {'type':'wide','angle':'eye-level','movement':'pan','subject':'sea'}, 'geometry':'three-3d'},
            {'beatId': 'beat-2', 'start': 4, 'end': 8, 'shot': {'type':'medium','angle':'three-quarter','movement':'zoom-in','subject':'moon'}, 'geometry':'three-3d'},
            {'beatId': 'beat-3', 'start': 8, 'end': 12, 'shot': {'type':'close-up','angle':'low','movement':'static','subject':'harbour'}, 'geometry':'three-3d'},
        ]
        self.blocked = blocked or []
        self.nondeterministic = nondeterministic
        self.calls = 0

    def __call__(self, command, **kwargs):
        self.calls += 1
        out = Path(command[command.index('--out') + 1])
        out.mkdir(parents=True, exist_ok=True)
        times = [float(t) for t in
                 command[command.index('--times') + 1].split(',')]
        frames = []
        for i, t in enumerate(times):
            name = f'frame-{i:03d}.jpg'
            # Tiny valid JPEG via PIL so the contact sheet can open it.
            from PIL import Image
            Image.new('RGB', (64, 36),
                      (min(250, 30 + i * 12), 80, 140)).save(out / name)
            digest = f'hash-{t}'
            if self.nondeterministic and i == len(times) - 1 and len(times) > 1:
                digest = 'different'
            frames.append({'t': t, 'file': name, 'sha256': digest, 'ms': 1})
        report = {'dur': 12, 'scenes': self.scenes, 'frames': frames,
                  'blocked': self.blocked}
        return subprocess.CompletedProcess(
            command, 4 if self.blocked else 0,
            stdout=json.dumps(report), stderr='')


class FilmModeTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.library = self.root / 'lemo-opuscar'
        (self.library / 'styles/crayon-world').mkdir(parents=True)
        for name in ('DIRECTOR.md', 'TECHNIQUE.md'):
            (self.library / name).write_text('guide', encoding='utf-8')
        (self.library / 'styles/crayon-world/STYLE.md').write_text(
            'style guide', encoding='utf-8')
        self.env = patch.dict(os.environ,
                              {'VES_LEMO_LIBRARY': str(self.library)})
        self.env.start()
        self.project = self.root / 'project'
        (self.project / 'authoring').mkdir(parents=True)
        (self.project / 'scenes').mkdir(parents=True)
        (self.project / 'authoring/TREATMENT.md').write_text(
            '# Treatment', encoding='utf-8')
        (self.project / 'scenes/film.js').write_text(
            "import * as THREE from 'three';\nexport const DUR = 12;", encoding='utf-8')

    def tearDown(self):
        self.env.stop()
        self.tmp.cleanup()

    def test_mode_validation_and_honest_catalog(self):
        self.assertEqual(film_mode.validate_mode(None), 'film')
        self.assertEqual(
            film_mode.check_job('film', 'lemo:crayon-world', 'long-form'),
            'film')
        # colored-pencil verified 2026-12-23 (96/96 film styles).
        self.assertEqual(
            film_mode.check_job('film', 'lemo:colored-pencil', 'long-form'),
            'film')
        with self.assertRaises(film_mode.FilmModeError):
            film_mode.check_job('film', 'lemo:no-such-style', 'long-form')
        # Vertical film is accepted (legacy short-form tag and the
        # spec orientation/durationSeconds alike).
        self.assertEqual(
            film_mode.check_job('film', 'lemo:crayon-world', 'short-form'),
            'film')
        self.assertEqual(
            film_mode.check_job('film', 'lemo:crayon-world',
                                orientation='vertical',
                                duration_seconds=15),
            'film')
        with self.assertRaises(film_mode.FilmModeError):
            film_mode.validate_mode('turbo')

    def test_library_setup_is_explicit(self):
        missing = self.root / 'elsewhere'
        with patch.dict(os.environ, {'VES_LEMO_LIBRARY': str(missing)}):
            self.assertFalse(film_mode.library_status('lemo:crayon-world')['ready'])
            with self.assertRaises(film_mode.FilmModeError):
                film_mode.setup_library(allow_download=False)
            calls = []

            def fake_runner(command, **kwargs):
                calls.append(command)
                missing.mkdir(parents=True)
                (missing / 'DIRECTOR.md').write_text('g', encoding='utf-8')
                return subprocess.CompletedProcess(command, 0, '', '')

            result = film_mode.setup_library(True, runner=fake_runner)
            self.assertEqual(result['action'], 'downloaded')
            self.assertIn('clone', calls[0])

    def test_validate_scenes_frames_determinism_and_sheet(self):
        frames = self.project / 'authoring/style-frames'
        frames.mkdir(parents=True)
        (frames / 'old-beat-a.jpg').write_bytes(b'stale')
        result = film_mode.validate_scenes(
            self.project, script_fixture(), 'lemo:crayon-world',
            runner=FakeRenderer())
        self.assertTrue(result['deterministic'])
        self.assertEqual(len(result['frames']), 15)  # 5 per scene
        self.assertTrue((frames / 'contact-sheet.jpg').is_file())
        self.assertTrue((frames / 'beat-1-a.jpg').is_file())
        self.assertTrue((frames / 'beat-1-e.jpg').is_file())  # 98% frame
        self.assertEqual(result['motion']['beat-1']['fractions'],
                         [0.15, 0.4, 0.65, 0.9, 0.98])
        # Stale frames cleaned; the sheet is not counted as a frame.
        self.assertFalse((frames / 'old-beat-a.jpg').exists())
        self.assertNotIn('contact-sheet.jpg',
                         film_mode.style_frames(self.project))
        self.assertEqual(len(film_mode.style_frames(self.project)), 15)
        # Labelled sheet: 5 thumbs wide, label bar above each row.
        from PIL import Image
        with Image.open(frames / 'contact-sheet.jpg') as sheet:
            self.assertEqual(sheet.width, 5 * 480)
            self.assertEqual(sheet.height, 3 * (270 + 28))
        self.assertEqual(film_mode.phase(self.project)['name'], 'correction')

    def test_validate_scenes_rejects_nondeterminism_and_network(self):
        with self.assertRaisesRegex(film_mode.FilmModeError, 'not deterministic'):
            film_mode.validate_scenes(
                self.project, script_fixture(), 'lemo:crayon-world',
                runner=FakeRenderer(nondeterministic=True))
        with self.assertRaisesRegex(film_mode.FilmModeError, 'network'):
            film_mode.validate_scenes(
                self.project, script_fixture(), 'lemo:crayon-world',
                runner=FakeRenderer(blocked=['https://example.com/x.js']))

    def test_validate_scenes_beat_mismatch_and_missing_treatment(self):
        bad = FakeRenderer(scenes=[{'beatId': 'beat-9', 'start': 0, 'end': 4, 'shot': {'type':'wide','angle':'eye-level','movement':'pan','subject':'sea'}, 'geometry':'three-3d'}])
        with self.assertRaisesRegex(film_mode.FilmModeError, 'must match'):
            film_mode.validate_scenes(
                self.project, script_fixture(), 'lemo:crayon-world',
                runner=bad)
        (self.project / 'authoring/TREATMENT.md').unlink()
        with self.assertRaisesRegex(film_mode.FilmModeError, 'TREATMENT'):
            film_mode.validate_scenes(
                self.project, script_fixture(), 'lemo:crayon-world',
                runner=FakeRenderer())

    def test_film_brief_points_at_local_guides_without_embedding(self):
        import agent_authoring
        job = {'id': 'a' * 32, 'topic': 'Tides', 'format': 'long-form',
               'style': 'lemo:crayon-world', 'captions': 'burned',
               'caption_font': 'auto', 'mode': 'film'}
        brief = agent_authoring.write_brief(self.project, job)
        self.assertEqual(brief['mode'], 'film')
        self.assertTrue(brief['film']['library']['ready'])
        self.assertIn(str(self.library), brief['film']['guides']['style'])
        text = (self.project / 'authoring/AUTHORING.md').read_text(
            encoding='utf-8')
        self.assertIn('Film mode', text)
        self.assertIn('scenes/film.js', text)
        self.assertNotIn('style guide', text)  # guide content not embedded
        # No Fast storyboard section in a film brief; cueAt timing
        # lives inside scenes/film.js, not a storyboard.
        self.assertFalse(brief['storyboard']['applicable'])
        self.assertIn('cueAt', text)
        self.assertNotIn('## 2. Storyboard', text)
        self.assertIn('## 2. Film mode', text)
        self.assertIn('FILM MODE', agent_authoring.instruction_text(
            job, self.project))

    def test_dashboard_queue_mode_migration_and_film_job(self):
        import dashboard
        projects = self.root / 'projects'
        queue = dashboard.Queue(projects)
        # Simulate a pre-film-mode queue: drop mode, reopen, it migrates.
        with closing(sqlite3.connect(queue.db)) as db, db:
            db.execute('ALTER TABLE jobs DROP COLUMN mode')
        queue = dashboard.Queue(projects)
        job_id = queue.add({
            'topic': 'Why coasts get two high tides', 'format': 'long-form',
            'style': 'lemo:crayon-world', 'captions': 'burned',
            'mode': 'film'})
        job = dict(queue.get(job_id))
        self.assertEqual(job['mode'], 'film')
        self.assertEqual(job['status'], 'waiting-agent')
        listing = queue.listing()
        self.assertEqual(listing[0]['film']['phase']['name'], 'treatment')
        # colored-pencil is film-verified since 2026-12-23: accepted.
        pencil_id = queue.add({'topic': 'Pencils', 'format': 'long-form',
                               'style': 'lemo:colored-pencil',
                               'captions': 'burned', 'mode': 'film'})
        self.assertEqual(dict(queue.get(pencil_id))['mode'], 'film')
        with self.assertRaises(ValueError):
            queue.add({'topic': 'Nope', 'format': 'long-form',
                       'style': 'lemo:no-such-style', 'captions': 'burned',
                       'mode': 'film'})
        fast_id = queue.add({'topic': 'Solar panels on cloudy days',
                             'format': 'short-form', 'style': 'auto',
                             'captions': 'burned'})
        self.assertEqual(dict(queue.get(fast_id))['mode'], 'film')


if __name__ == '__main__':
    unittest.main()
