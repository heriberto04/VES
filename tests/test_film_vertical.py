"""Film-only vertical/horizontal: orientation, free duration, QA.

Spec: mode always film; orientation vertical (1080x1920) or
horizontal (1920x1080); durationSeconds 10-1800 either way; 24 fps.
"""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / '.opencode/skills/viral-explainer-studio/scripts'
sys.path.insert(0, str(SCRIPTS))

import film_mode  # noqa: E402
import quality_check  # noqa: E402
import turbo  # noqa: E402


class DecodedPictureTests(unittest.TestCase):
    def test_burned_caption_bounds_and_actual_intersection(self):
        from PIL import Image, ImageDraw
        from film_visual import caption_box, inspect_geometry
        zone = film_mode.caption_safe_zone('vertical')
        silent = Image.new('L', (360, 640), 240)
        self.assertIsNone(caption_box(silent, silent, zone))
        final = silent.copy()
        ImageDraw.Draw(final).rectangle((50, 470, 250, 492), fill=12)
        box = caption_box(silent, final, zone)
        self.assertEqual(box, dict(x=150, y=1410, w=603, h=69))
        sample = dict(labels=[dict(x=160, y=1400, w=480, h=60)],
                      subjects=[dict(x=1200, y=890, w=120, h=90)])
        self.assertEqual(inspect_geometry(sample, box, zone),
                         ['caption-overlap', 'subject-outside-frame'])

    def test_layout_coverage_distinguishes_missing_and_unreported_subjects(self):
        from film_visual import inspect_geometry
        zone = film_mode.caption_safe_zone('horizontal')
        self.assertEqual(inspect_geometry({}, None, zone), [])
        self.assertEqual(inspect_geometry({'subjects': []}, None, zone), ['missing-subject'])
        label = dict(x=1899, y=25, w=60, h=30)
        self.assertEqual(inspect_geometry({'labels': [label]}, None, zone), ['clipped-label'])


class OrientationSpecTests(unittest.TestCase):
    def test_dimensions_and_legacy_mapping(self):
        self.assertEqual(film_mode.orientation_dimensions('vertical'),
                         (1080, 1920))
        self.assertEqual(film_mode.orientation_dimensions('horizontal'),
                         (1920, 1080))
        self.assertEqual(film_mode.normalize_orientation(fmt='short-form'),
                         'vertical')
        self.assertEqual(film_mode.normalize_orientation(fmt='long-form'),
                         'horizontal')
        self.assertEqual(film_mode.legacy_format('vertical'), 'short-form')
        with self.assertRaises(film_mode.FilmModeError):
            film_mode.normalize_orientation('diagonal')

    def test_film_job_vertical_and_short_duration_accepted(self):
        for style in ('lemo:brick-toy', 'lemo:teardown',
                      'lemo:rubber-hose'):
            self.assertEqual(
                film_mode.check_job('film', style, orientation='vertical',
                                    duration_seconds=10), 'film')
            self.assertEqual(
                film_mode.check_job('film', style, 'short-form',
                                    duration_seconds=1800), 'film')
            self.assertEqual(
                film_mode.check_job('film', style, orientation='horizontal',
                                    duration_seconds=45), 'film')

    def test_duration_bounds_both_orientations(self):
        for seconds in (10, 15, 90, 300, 1800):
            self.assertEqual(
                film_mode.validate_duration_seconds(seconds), seconds)
        for seconds in (9.9, 0, 1800.1, 3600):
            with self.assertRaises(film_mode.FilmModeError):
                film_mode.validate_duration_seconds(seconds)
            with self.assertRaises(film_mode.FilmModeError):
                film_mode.check_job('film', 'lemo:brick-toy',
                                    orientation='vertical',
                                    duration_seconds=seconds)

    def test_caption_safe_zone_vertical(self):
        zone = film_mode.caption_safe_zone('vertical')
        # Caption box bottom above the Shorts/Reels bottom UI, top
        # below the subject band, right margin clears the rail.
        self.assertLessEqual(zone['bottomPx'], zone['avoidBottomPx'])
        self.assertGreaterEqual(zone['topPx'], 1150)
        self.assertEqual(zone['height'] - zone['marginV'],
                         zone['bottomPx'])
        self.assertGreaterEqual(zone['marginR'], 120)
        filt = film_mode.burned_caption_filter('subs.srt', 'vertical')
        # libass script units (384x288), not pixels: MarginV=400
        # would render off-screen (measured on a real frame).
        self.assertIn('FontSize=9', filt)
        self.assertIn('MarginV=60', filt)
        self.assertIn('MarginR=53', filt)
        self.assertNotIn('MarginV=400', filt)
        # Horizontal keeps the exact legacy style.
        self.assertIn('MarginV=10',
                      film_mode.burned_caption_filter('s.srt', 'horizontal'))

    def test_compact_bitrate_by_orientation(self):
        vertical = turbo.target_video_bitrate(1080, 1920, 24)
        horizontal = turbo.target_video_bitrate(1920, 1080, 24)
        self.assertEqual(vertical, horizontal)  # same pixel count
        self.assertAlmostEqual(vertical / 1e6, 1.49, places=2)

    def test_qa_dimensions_and_duration(self):
        self.assertEqual(quality_check.expected_dimensions('vertical'),
                         (1080, 1920))
        self.assertEqual(quality_check.expected_dimensions('horizontal'),
                         (1920, 1080))
        self.assertEqual(
            quality_check.expected_dimensions('vertical',
                                              quality='preview'),
            (720, 1280))
        for seconds in (10, 45, 300, 1800):
            self.assertTrue(quality_check.duration_in_range(seconds))
        for seconds in (9, 1801):
            self.assertFalse(quality_check.duration_in_range(seconds))


class FakePortraitRenderer:
    """film_render.mjs stand-in writing portrait frames, recording argv."""

    def __init__(self, dur=12):
        self.dur = dur
        self.commands = []
        self.scenes = [
            {'beatId': 'beat-1', 'start': 0, 'end': dur / 2, 'shot': {'type':'wide','angle':'eye-level','movement':'pan','subject':'subject'}, 'geometry':'three-3d'},
            {'beatId': 'beat-2', 'start': dur / 2, 'end': dur, 'shot': {'type':'close-up','angle':'low','movement':'zoom-in','subject':'subject'}, 'geometry':'three-3d'},
        ]

    def __call__(self, command, **kwargs):
        self.commands.append(command)
        out = Path(command[command.index('--out') + 1])
        out.mkdir(parents=True, exist_ok=True)
        times = [float(t) for t in
                 command[command.index('--times') + 1].split(',')]
        frames = []
        from PIL import Image
        for i, t in enumerate(times):
            name = f'frame-{i:03d}.jpg'
            Image.new('RGB', (36, 64),
                      (min(250, 30 + i * 18), 90, 150)).save(out / name)
            frames.append({'t': t, 'file': name,
                           'sha256': f'hash-{t}', 'ms': 1})
        report = {'dur': self.dur, 'scenes': self.scenes,
                  'frames': frames, 'blocked': [],
                  'orientation': 'vertical', 'width': 1080,
                  'height': 1920}
        return subprocess.CompletedProcess(
            command, 0, stdout=json.dumps(report), stderr='')


class VerticalValidateTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.library = self.root / 'lemo-opuscar'
        (self.library / 'styles/brick-toy').mkdir(parents=True)
        for name in ('DIRECTOR.md', 'TECHNIQUE.md'):
            (self.library / name).write_text('guide', encoding='utf-8')
        (self.library / 'styles/brick-toy/STYLE.md').write_text(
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
        self.script = {'sections': [
            {'id': 'beat-1', 'narration': 'One.'},
            {'id': 'beat-2', 'narration': 'Two.'}]}

    def tearDown(self):
        self.env.stop()
        self.tmp.cleanup()

    def test_validate_vertical_frames_sheet_and_argv(self):
        fake = FakePortraitRenderer(dur=12)  # short film, no 5-min floor
        result = film_mode.validate_scenes(
            self.project, self.script, 'lemo:brick-toy', runner=fake,
            orientation='vertical', duration_seconds=12)
        self.assertEqual(result['orientation'], 'vertical')
        self.assertEqual((result['width'], result['height']), (1080, 1920))
        self.assertEqual(result['fps'], 24)
        self.assertEqual(len(result['frames']), 10)  # 5 per scene
        for command in fake.commands:
            self.assertIn('--orientation', command)
            self.assertEqual(
                command[command.index('--orientation') + 1], 'vertical')
            self.assertEqual(command[command.index('--width') + 1], '1080')
            self.assertEqual(command[command.index('--height') + 1], '1920')
        from PIL import Image
        sheet = (self.project / 'authoring/style-frames'
                 / 'contact-sheet.jpg')
        with Image.open(sheet) as image:
            # Portrait thumbs: 5 x 270 wide, rows ~480 tall + label.
            self.assertEqual(image.width, 5 * 270)
            self.assertEqual(image.height, 2 * (480 + 24))
        timeline = film_mode.write_film_timeline(
            self.project, orientation='vertical', duration=12)
        self.assertEqual(timeline.name, 'timeline.short.json')
        data = json.loads(timeline.read_text(encoding='utf-8'))
        self.assertEqual(data['orientation'], 'vertical')

    def test_validate_rejects_duration_outside_10_1800(self):
        with self.assertRaises(film_mode.FilmModeError):
            film_mode.validate_scenes(
                self.project, self.script, 'lemo:brick-toy',
                runner=FakePortraitRenderer(dur=12),
                orientation='vertical', duration_seconds=5)
        with self.assertRaisesRegex(film_mode.FilmModeError, 'DUR is 5s'):
            film_mode.validate_scenes(
                self.project, self.script, 'lemo:brick-toy',
                runner=FakePortraitRenderer(dur=5),
                orientation='vertical')

    def test_portrait_brief_composition(self):
        import agent_authoring
        job = {'id': 'b' * 32, 'topic': 'Tides', 'mode': 'film',
               'orientation': 'vertical', 'durationSeconds': 45,
               'style': 'lemo:brick-toy', 'captions': 'burned',
               'caption_font': 'auto'}
        brief = agent_authoring.write_brief(self.project, job)
        self.assertEqual(brief['orientation'], 'vertical')
        self.assertEqual(brief['durationSeconds'], 45)
        self.assertEqual(brief['format'], 'short-form')  # derived tag
        self.assertEqual(brief['film']['width'], 1080)
        text = (self.project / 'authoring/AUTHORING.md').read_text(
            encoding='utf-8')
        self.assertIn('PORTRAIT COMPOSITION', text)
        self.assertIn('1080x1920', text)
        self.assertIn('cueAt', text)
        self.assertIn('Vertical 9:16', brief['instruction'])


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'),
                     'ffmpeg/ffprobe needed')
class QaVerticalClipTests(unittest.TestCase):
    def test_qa_accepts_short_vertical_production_clip(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp) / 'project'
            (project / 'output').mkdir(parents=True)
            (project / 'reports').mkdir()
            video = project / 'output/final-short-form.mp4'
            # 12 s vertical production clip: below the old 30 s
            # short-form floor and nowhere near 300 s.
            subprocess.run(
                ['ffmpeg', '-y', '-v', 'error',
                 '-f', 'lavfi', '-i',
                 'testsrc2=size=1080x1920:rate=24:duration=12',
                 '-f', 'lavfi', '-i',
                 'sine=frequency=440:duration=12',
                 '-c:v', 'libx264', '-preset', 'ultrafast',
                 '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest',
                 str(video)], check=True, capture_output=True)
            report = project / 'reports/qa.json'
            subprocess.run(
                [sys.executable, str(SCRIPTS / 'quality_check.py'),
                 '--project', str(project), '--orientation', 'vertical',
                 '--duration-seconds', '12', '--video', str(video),
                 '--report', str(report),
                 '--subtitle-mode', 'none'],
                capture_output=True, text=True)
            data = json.loads(report.read_text(encoding='utf-8'))
            self.assertEqual(data['orientation'], 'vertical')
            checks = {c['id']: c for c in data['checks']}
            self.assertEqual(checks['video.duration']['status'], 'pass')
            self.assertEqual(checks['video.resolution']['status'], 'pass')
            self.assertEqual(checks['video.fps']['status'], 'pass')


if __name__ == '__main__':
    unittest.main()
