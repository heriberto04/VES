"""All final VES videos are 24 fps (explainer content).

Fast used to render 30 fps while film rendered 24; Heriberto ordered
24 everywhere: fast and film, short and long-form.  These tests pin
every production source of fps and probe real rendered MP4s.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
SCRIPTS = SKILL / 'scripts'
sys.path.insert(0, str(SCRIPTS))

import benchmark_turbo  # noqa: E402
import film_mode  # noqa: E402
import produce  # noqa: E402


def probe_video(path):
    out = subprocess.run(
        ['ffprobe', '-v', 'error', '-select_streams', 'v:0',
         '-show_entries',
         'stream=r_frame_rate,avg_frame_rate,nb_frames,width,height',
         '-of', 'json', str(path)],
        capture_output=True, text=True, encoding='utf-8', errors='replace',
        timeout=60)
    assert out.returncode == 0, out.stderr
    return json.loads(out.stdout)['streams'][0]


class FpsSourcesTest(unittest.TestCase):
    def test_benchmark_and_film_fps_are_24(self):
        self.assertEqual(benchmark_turbo.FAST_FPS, 24)
        self.assertEqual(benchmark_turbo.FILM_FPS, 24)
        for entry in film_mode.FILM_STYLES.values():
            self.assertEqual(entry['fps'], 24)

    def test_production_config_is_24_everywhere(self):
        config = json.loads(
            (SKILL / 'templates' / 'production-config.json')
            .read_text(encoding='utf-8'))

        def fps_values(node):
            if isinstance(node, dict):
                for key, value in node.items():
                    if key == 'fps':
                        yield value
                    yield from fps_values(value)
            elif isinstance(node, list):
                for value in node:
                    yield from fps_values(value)

        values = list(fps_values(config))
        self.assertTrue(values)
        self.assertEqual(set(values), {24})

    def test_timeline_validation_requires_24(self):
        timeline = {
            'format': 'long-form', 'width': 1920, 'height': 1080,
            'fps': 24, 'durationSec': 4.0,
            'scenes': [{'id': 's1', 'startSec': 0.0, 'durationSec': 4.0,
                        'narration': 'hello world'}],
        }
        produce.validate_timeline(timeline, 'long-form', 4.0, 'hello world')
        timeline['fps'] = 30
        with self.assertRaises(ValueError):
            produce.validate_timeline(
                timeline, 'long-form', 4.0, 'hello world')

    def test_no_30fps_left_in_production_paths(self):
        offenders = []
        for rel in ('scripts/build_timeline.py', 'scripts/produce.py',
                    'scripts/quality_check.py', 'scripts/render_video.py',
                    'scripts/benchmark_turbo.py',
                    'templates/production-config.json', 'SKILL.md',
                    'references/studio-workflow.md'):
            text = (SKILL / rel).read_text(encoding='utf-8')
            if '30fps' in text or '30 fps' in text or 'fps!=30' in text \
                    or "get('fps',30)" in text or 'FAST_FPS = 30' in text:
                offenders.append(rel)
        self.assertEqual(offenders, [])


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'),
                     'ffmpeg/ffprobe required')
class RenderedMp4FpsTest(unittest.TestCase):
    def assert_24(self, path, frames):
        stream = probe_video(path)
        self.assertEqual(stream['r_frame_rate'], '24/1')
        self.assertEqual(stream['avg_frame_rate'], '24/1')
        self.assertEqual(int(stream['nb_frames']), frames)

    @unittest.skipUnless(
        __import__('importlib.util').util.find_spec('playwright'),
        'playwright required')
    def test_fast_final_mp4_is_24fps(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp) / 'project'
            benchmark_turbo.build_fast_project(project, 'long-form', 2)
            result = subprocess.run(
                [sys.executable, str(SCRIPTS / 'render_video.py'),
                 '--project', str(project), '--format', 'long-form',
                 '--quality', 'production', '--capture', 'auto',
                 '--subtitle-mode', 'burned'],
                capture_output=True, text=True, encoding='utf-8',
                errors='replace', timeout=300)
            if not os.environ.get('VES_REQUIRE_BROWSER_TESTS') and result.returncode != 0 and 'Chromium' in (
                    result.stderr + result.stdout):
                self.skipTest('no local Chromium')
            self.assertEqual(result.returncode, 0,
                             (result.stderr or result.stdout)[-800:])
            self.assert_24(project / 'output' / 'final-long-form.mp4', 48)

    @unittest.skipUnless(shutil.which('node'), 'node required')
    def test_film_segment_mp4_is_24fps(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp)
            (project / 'scenes').mkdir()
            (project / 'scenes' / 'film.js').write_text(
                'export const DUR = 1;\n'
                'export const SCENES = [{beatId:"b1",start:0,end:1}];\n'
                'export function frame(t) {\n'
                '  const c = document.getElementById("gl");\n'
                '  const ctx = c.getContext("2d");\n'
                '  ctx.fillStyle = "#123"; ctx.fillRect(0,0,1920,1080);\n'
                '  ctx.fillStyle = "#fc0";\n'
                '  ctx.beginPath(); ctx.arc(200 + t * 600, 500, 90, 0, 7);'
                ' ctx.fill();\n'
                '}\n', encoding='utf-8')
            vendor = SKILL / 'engine' / 'lemo' / 'crayon-world' / 'vendor'
            out = project / 'seg.mp4'
            result = subprocess.run(
                ['node', str(SCRIPTS / 'film_render.mjs'),
                 '--project', str(project), '--vendor', str(vendor),
                 '--out', str(project), '--segment', str(out),
                 '--start-sec', '0', '--duration-sec', '1',
                 '--fps', '24', '--unique-fps', '12',
                 '--encoder', 'auto', '--timeout-ms', '120000'],
                capture_output=True, text=True, encoding='utf-8',
                errors='replace', timeout=300)
            if not os.environ.get('VES_REQUIRE_BROWSER_TESTS') and result.returncode != 0 and 'Chromium' in (
                    result.stderr + result.stdout):
                self.skipTest('no local Chromium')
            self.assertEqual(result.returncode, 0,
                             (result.stderr or result.stdout)[-800:])
            self.assert_24(out, 24)


if __name__ == '__main__':
    unittest.main()
