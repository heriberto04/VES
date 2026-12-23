"""Regression tests for the real-PC benchmark findings (Windows + NVENC).

1. fast workers=2 "Failed to fetch" x3: chunk POSTs are serialized,
   sequence-tagged and retried; the server sink dedupes by seq and
   speaks HTTP/1.1 keep-alive.
2. film reported libx264 on an NVENC PC: the benchmark measured the
   legacy --clip path with a hardcoded libx264; it now measures the
   production segment route with the detected encoder.
3. Determinism flake: raster flush lives in film_render.mjs, capture in
   the same task as render(); scene code needs no flush workaround.
4. Benchmark keeps VES_CAPTURE / prefer-hardware evidence in the JSON
   and runs film workers 2/4 instead of skipping them.
"""
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio' / 'scripts'
sys.path.insert(0, str(SCRIPTS))

import benchmark_turbo  # noqa: E402
import turbo  # noqa: E402


class StreamSinkTest(unittest.TestCase):
    def test_duplicate_seq_never_rewrites(self):
        buf = io.BytesIO()
        sink = turbo.StreamSink(buf)
        self.assertTrue(sink.write(0, b'aaa'))
        self.assertFalse(sink.write(0, b'aaa'))  # retry after fetch fail
        self.assertTrue(sink.write(1, b'bbb'))
        self.assertEqual(buf.getvalue(), b'aaabbb')
        self.assertEqual(sink.duplicates, 1)

    def test_gap_raises_instead_of_corrupting(self):
        sink = turbo.StreamSink(io.BytesIO())
        sink.write(0, b'a')
        with self.assertRaisesRegex(ValueError, 'gap'):
            sink.write(2, b'c')

    def test_handler_keepalive_parallel_and_retry(self):
        buf = io.BytesIO()
        sink = turbo.StreamSink(buf)
        handler = turbo.make_stream_handler(b'<html/>', lambda: sink)
        server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
        server.daemon_threads = True
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            port = server.server_address[1]
            # One connection, many POSTs (keep-alive), one retried seq.
            conn = HTTPConnection('127.0.0.1', port, timeout=10)
            for seq in range(20):
                conn.request('POST', f'/stream?seq={seq}',
                             body=f'chunk{seq};'.encode())
                self.assertEqual(conn.getresponse().read(), b'')
            conn.request('POST', '/stream?seq=19', body=b'chunk19;')
            conn.getresponse().read()
            conn.close()
            self.assertEqual(
                buf.getvalue(),
                b''.join(f'chunk{i};'.encode() for i in range(20)))
            self.assertEqual(sink.duplicates, 1)
        finally:
            server.shutdown()


class CaptureEvidenceTest(unittest.TestCase):
    def test_ves_capture_line_kept_with_prefer_hardware(self):
        ev = benchmark_turbo.parse_capture_evidence(
            'noise\nVES_CAPTURE webcodecs ok:prefer-hardware\nmore\n')
        self.assertEqual(ev['capture'], 'webcodecs')
        self.assertTrue(ev['preferHardware'])
        self.assertEqual(len(ev['captureLines']), 1)

    def test_parent_auto_report_does_not_override_lines(self):
        ev = benchmark_turbo.parse_capture_evidence(
            'VES_CAPTURE webcodecs ok:prefer-hardware\n'
            'VES_CAPTURE webcodecs ok:prefer-hardware\n',
            {'capture': 'auto'})
        self.assertEqual(ev['capture'], 'webcodecs')
        self.assertTrue(ev['preferHardware'])


class FilmEncoderChoiceTest(unittest.TestCase):
    class Args:
        encoder = 'auto'

    def test_auto_uses_detected_nvenc(self):
        detected = {'recommended': 'h264_nvenc',
                    'options': turbo.encoder_options('h264_nvenc')}
        encoder, opts = benchmark_turbo.film_encoder_options(
            self.Args(), detected)
        self.assertEqual(encoder, 'h264_nvenc')
        self.assertIn('-cq', opts)

    def test_forced_libx264_still_respected(self):
        class Args:
            encoder = 'libx264'
        encoder, _ = benchmark_turbo.film_encoder_options(
            Args(), {'recommended': 'h264_nvenc', 'options': []})
        self.assertEqual(encoder, 'libx264')


class RendererSourceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.film = (SCRIPTS / 'film_render.mjs').read_text(encoding='utf-8')
        cls.fast = (SCRIPTS / 'render_video.py').read_text(encoding='utf-8')
        cls.bench = (SCRIPTS / 'benchmark_turbo.py').read_text(encoding='utf-8')

    def test_film_help_documents_segment(self):
        self.assertIn('--segment <out.mp4>', self.film)
        self.assertIn("process.argv.includes('--help')", self.film)

    def test_flush_in_renderer_same_task_as_capture(self):
        self.assertIn('window.__vesFlush', self.film)
        self.assertIn('gl.finish()', self.film)
        # shot(): render + flush + toDataURL in one evaluate
        self.assertIn('await window.render(', self.film)
        self.assertIn('window.__vesFlush();', self.film)

    def test_both_transports_retry_with_seq(self):
        for source in (self.film, self.fast):
            self.assertIn('seq=', source)
            self.assertIn('failed after 4 attempts', source)

    def test_fast_parallel_parent_accepts_auto_capture(self):
        self.assertIn("args.capture in ('auto','pipe','webcodecs')",
                      self.fast)

    def test_benchmark_film_uses_segment_route_not_clip(self):
        self.assertIn('"--segment", str(out)', self.bench)
        self.assertNotIn('"--clip", "--duration"', self.bench)


@unittest.skipUnless(shutil.which('node'), 'node required')
class DeterminismRepeatTest(unittest.TestCase):
    def test_same_t_hashes_identical_repeatedly(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp)
            (project / 'scenes').mkdir()
            (project / 'scenes' / 'film.js').write_text(
                'export const DUR = 4;\n'
                'export const SCENES = [{beatId:"b1",start:0,end:4}];\n'
                'export async function frame(t) {\n'
                '  const c = document.getElementById("gl");\n'
                '  const ctx = c.getContext("2d");\n'
                '  ctx.fillStyle = "#123"; ctx.fillRect(0,0,1920,1080);\n'
                '  ctx.fillStyle = "#fc0";\n'
                '  ctx.beginPath(); ctx.arc(200 + t * 300, 500, 90, 0, 7);'
                ' ctx.fill();\n'
                '  await new Promise(r => setTimeout(r, 5));\n'
                '}\n', encoding='utf-8')
            vendor = (ROOT / '.opencode' / 'skills'
                      / 'viral-explainer-studio' / 'engine' / 'lemo'
                      / 'crayon-world' / 'vendor')
            out = project / 'frames'
            result = subprocess.run(
                ['node', str(SCRIPTS / 'film_render.mjs'),
                 '--project', str(project), '--vendor', str(vendor),
                 '--out', str(out), '--times', '1.0,1.0,1.0,2.0,1.0',
                 '--timeout-ms', '60000'],
                capture_output=True, text=True, encoding='utf-8',
                errors='replace', timeout=180)
            if result.returncode != 0 and 'Chromium' in result.stderr:
                self.skipTest('no local Chromium: ' + result.stderr[-200:])
            self.assertEqual(result.returncode, 0, result.stderr[-500:])
            report = json.loads(result.stdout.strip().splitlines()[-1])
            hashes = [f['sha256'] for f in report['frames']]
            self.assertEqual(hashes[0], hashes[1])
            self.assertEqual(hashes[0], hashes[2])
            self.assertEqual(hashes[0], hashes[4])
            self.assertNotEqual(hashes[0], hashes[3])


if __name__ == '__main__':
    unittest.main()
