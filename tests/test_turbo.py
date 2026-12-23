"""Offline unit tests for the turbo render core (no GPU, no network)."""
import io
import json
import sys
import tempfile
import threading
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import turbo  # noqa: E402


def assert_exact_coverage(case, chunks, total_frames, fps):
    case.assertEqual([c['index'] for c in chunks], list(range(len(chunks))))
    pos = 0
    for chunk in chunks:
        case.assertEqual(chunk['start_frame'], pos)
        case.assertGreater(chunk['end_frame'], chunk['start_frame'])
        case.assertEqual(chunk['frames'],
                         chunk['end_frame'] - chunk['start_frame'])
        case.assertEqual(chunk['frame_count'], chunk['frames'])
        case.assertAlmostEqual(chunk['start_sec'], pos / fps)
        case.assertAlmostEqual(chunk['dur_sec'], chunk['frames'] / fps)
        pos = chunk['end_frame']
    case.assertEqual(pos, total_frames)


class PlanChunksTests(unittest.TestCase):
    def test_exact_coverage_many_shapes(self):
        for total, fps, workers in [(1, 30, 4), (45, 30, 4), (900, 30, 4),
                                    (1800, 30, 1), (10800, 30, 8),
                                    (1440, 24, 2), (61, 30, 3),
                                    (300 * 30, 30, 4)]:
            chunks = turbo.plan_chunks(total, fps, workers)
            assert_exact_coverage(self, chunks, total, fps)

    def test_empty_and_invalid(self):
        self.assertEqual(turbo.plan_chunks(0, 30, 4), [])
        for args in [(-1, 30, 4), (100, 0, 4), (100, 30, 0)]:
            with self.assertRaises(ValueError):
                turbo.plan_chunks(*args)
        with self.assertRaises(ValueError):
            turbo.plan_chunks(100, 30, 4, min_chunk_sec=5, max_chunk_sec=2)

    def test_small_balanced_chunks_for_work_stealing(self):
        # 60 s at 30 fps, 4 workers: many small chunks, not 4 giant ones,
        # each inside [min_chunk_sec, max_chunk_sec] and near-equal.
        chunks = turbo.plan_chunks(1800, 30, workers=4)
        self.assertGreaterEqual(len(chunks), 12)
        sizes = [c['frames'] for c in chunks]
        self.assertLessEqual(max(sizes) - min(sizes), 1)
        for chunk in chunks:
            self.assertGreaterEqual(chunk['dur_sec'], 2.0)
            self.assertLessEqual(chunk['dur_sec'], 10.0)

    def test_max_chunk_caps_long_renders(self):
        chunks = turbo.plan_chunks(600 * 30, 30, workers=1)
        self.assertTrue(all(c['dur_sec'] <= 10.0 for c in chunks))
        self.assertGreaterEqual(len(chunks), 60)

    def test_deterministic(self):
        args = (4321, 30, 4)
        kwargs = {'scene_boundaries_frames': [500, 1500, 3000]}
        self.assertEqual(turbo.plan_chunks(*args, **kwargs),
                         turbo.plan_chunks(*args, **kwargs))

    def test_scene_boundaries_are_cut_points(self):
        chunks = turbo.plan_chunks(900, 30, workers=2,
                                   scene_boundaries_frames=[300, 600])
        assert_exact_coverage(self, chunks, 900, 30)
        cuts = {c['end_frame'] for c in chunks}
        self.assertIn(300, cuts)
        self.assertIn(600, cuts)

    def test_many_small_scenes_pack_on_boundaries(self):
        boundaries = list(range(30, 900, 30))  # 1 s scenes
        chunks = turbo.plan_chunks(900, 30, workers=4,
                                   scene_boundaries_frames=boundaries)
        assert_exact_coverage(self, chunks, 900, 30)
        for chunk in chunks[:-1]:
            self.assertIn(chunk['end_frame'], boundaries)

    def test_boundaries_out_of_range_and_duplicates_ignored(self):
        chunks = turbo.plan_chunks(900, 30, workers=4,
                                   scene_boundaries_frames=[0, 900, -5,
                                                            450, 450, 99999])
        assert_exact_coverage(self, chunks, 900, 30)

    def test_tiny_tail_scene_not_a_sliver_chunk(self):
        chunks = turbo.plan_chunks(905, 30, workers=4,
                                   scene_boundaries_frames=[450, 900])
        assert_exact_coverage(self, chunks, 905, 30)
        self.assertGreater(chunks[-1]['frames'], 5)


class AutoWorkersTests(unittest.TestCase):
    def test_env_override_and_clamp(self):
        self.assertEqual(turbo.auto_workers(env={'VES_RENDER_WORKERS': '3'}), 3)
        self.assertEqual(turbo.auto_workers(env={'VES_RENDER_WORKERS': '99'}), 8)
        self.assertEqual(turbo.auto_workers(env={'VES_RENDER_WORKERS': '0'}), 1)

    def test_env_invalid_falls_back_to_heuristic(self):
        self.assertEqual(
            turbo.auto_workers(cores=4, mem_gb=64,
                               env={'VES_RENDER_WORKERS': 'lots'}), 1)

    def test_leaves_one_core_free_above_four(self):
        self.assertEqual(turbo.auto_workers(cores=8, mem_gb=64, env={}), 3)
        self.assertEqual(turbo.auto_workers(cores=16, mem_gb=64, env={}), 7)
        self.assertEqual(turbo.auto_workers(cores=4, mem_gb=64, env={}), 1)
        self.assertEqual(turbo.auto_workers(cores=1, mem_gb=64, env={}), 1)

    def test_memory_cap(self):
        # ~1.2 GB per worker: 4 GB of RAM allows 3, 1 GB still allows 1.
        self.assertEqual(turbo.auto_workers(cores=8, mem_gb=4, env={}), 3)
        self.assertEqual(turbo.auto_workers(cores=8, mem_gb=1, env={}), 1)

    def test_gpu_cap(self):
        self.assertEqual(
            turbo.auto_workers(cores=16, mem_gb=64, gpu=True, env={}), 4)
        # An explicit env override still wins over the GPU cap.
        self.assertEqual(
            turbo.auto_workers(cores=16, mem_gb=64, gpu=True,
                               env={'VES_RENDER_WORKERS': '6'}), 6)


class _FakeRunner:
    """Records commands; succeeds only for encoders in ``ok``."""

    def __init__(self, ok):
        self.ok = set(ok)
        self.commands = []

    def __call__(self, cmd):
        self.commands.append(list(cmd))
        encoder = cmd[cmd.index('-c:v') + 1]
        if encoder in self.ok:
            return (0, '', '')
        return (1, '', 'encoder %s unavailable' % encoder)


class DetectEncodersTests(unittest.TestCase):
    def setUp(self):
        turbo.clear_encoder_cache()

    def test_nvenc_preferred_on_windows(self):
        runner = _FakeRunner({'h264_nvenc', 'h264_qsv', 'libx264'})
        result = turbo.detect_encoders(runner=runner, platform='win32')
        self.assertEqual(result['available'],
                         ['h264_nvenc', 'h264_qsv', 'libx264'])
        self.assertEqual(result['recommended'], 'h264_nvenc')
        self.assertIn('-cq', result['options'])
        self.assertEqual(result['options'][result['options'].index('-cq') + 1],
                         '20')
        self.assertIn('p4', result['options'])
        # Real probe: 3 lavfi frames per candidate, in platform order.
        probed = [c[c.index('-c:v') + 1] for c in runner.commands]
        self.assertEqual(probed, ['h264_nvenc', 'h264_qsv', 'h264_amf',
                                  'libx264'])
        for cmd in runner.commands:
            self.assertEqual(cmd[cmd.index('-frames:v') + 1], '3')
            self.assertIn('lavfi', cmd)

    def test_nvenc_failure_falls_through_to_qsv_then_x264(self):
        runner = _FakeRunner({'h264_qsv', 'libx264'})
        result = turbo.detect_encoders(runner=runner, platform='windows')
        self.assertEqual(result['recommended'], 'h264_qsv')
        self.assertFalse(result['probes']['h264_nvenc']['ok'])
        self.assertIn('unavailable', result['probes']['h264_nvenc']['detail'])

        runner = _FakeRunner({'libx264'})
        result = turbo.detect_encoders(runner=runner, platform='windows',
                                       use_cache=False)
        self.assertEqual(result['available'], ['libx264'])
        self.assertEqual(result['recommended'], 'libx264')
        self.assertIn('veryfast', result['options'])
        self.assertIn('-crf', result['options'])

    def test_libx264_always_the_fallback(self):
        runner = _FakeRunner(set())  # everything fails, even libx264
        result = turbo.detect_encoders(runner=runner, platform='linux')
        self.assertEqual(result['available'], [])
        self.assertEqual(result['recommended'], 'libx264')

    def test_macos_order(self):
        runner = _FakeRunner({'h264_videotoolbox', 'libx264'})
        result = turbo.detect_encoders(runner=runner, platform='darwin')
        self.assertEqual(result['recommended'], 'h264_videotoolbox')
        probed = [c[c.index('-c:v') + 1] for c in runner.commands]
        self.assertEqual(probed, ['h264_videotoolbox', 'libx264'])

    def test_runner_exception_is_a_failed_probe(self):
        def boom(cmd):
            raise OSError('ffmpeg not found')
        result = turbo.detect_encoders(runner=boom, platform='linux')
        self.assertEqual(result['recommended'], 'libx264')
        self.assertIn('ffmpeg not found',
                      result['probes']['h264_nvenc']['detail'])

    def test_cache_avoids_reprobing(self):
        runner = _FakeRunner({'h264_nvenc', 'libx264'})
        turbo.detect_encoders(runner=runner, platform='win32')
        calls = len(runner.commands)
        again = turbo.detect_encoders(runner=runner, platform='win32')
        self.assertEqual(len(runner.commands), calls)
        self.assertEqual(again['recommended'], 'h264_nvenc')
        turbo.detect_encoders(runner=runner, platform='win32',
                              use_cache=False)
        self.assertGreater(len(runner.commands), calls)

    def test_profiles_keep_quality_target(self):
        # fast: same cq/crf 20, faster preset. quality: cq/crf 18.
        fast = turbo.encoder_options('h264_nvenc', 'fast')
        self.assertEqual(fast[fast.index('-cq') + 1], '20')
        self.assertIn('p2', fast)
        quality = turbo.encoder_options('libx264', 'quality')
        self.assertEqual(quality[quality.index('-crf') + 1], '18')
        with self.assertRaises(ValueError):
            turbo.encoder_options('h264_nvenc', 'turbo-max')
        with self.assertRaises(ValueError):
            turbo.encoder_options('vp9', 'balanced')


class DedupPlanTests(unittest.TestCase):
    def test_crayon_12_in_30_cadence_and_exact_sum(self):
        plan = turbo.unique_frame_times(10.0, 30, 12)
        self.assertEqual(sum(p['repeat'] for p in plan), 300)
        self.assertEqual(len(plan), 120)
        self.assertEqual([p['repeat'] for p in plan[:6]], [3, 2, 3, 2, 3, 2])
        pos = 0
        for entry in plan:
            self.assertEqual(entry['start_frame'], pos)
            self.assertEqual(entry['repeat_count'], entry['repeat'])
            pos = entry['end_frame']
        self.assertEqual(pos, 300)

    def test_crayon_12_in_24(self):
        plan = turbo.unique_frame_times(5.0, 24, 12)
        self.assertEqual(len(plan), 60)
        self.assertTrue(all(p['repeat'] == 2 for p in plan))
        self.assertEqual(sum(p['repeat'] for p in plan), 120)

    def test_partial_tail_sums_exactly(self):
        for duration, fps, unique in [(1.0, 30, 12), (0.37, 30, 12),
                                      (3.33, 24, 8), (0.1, 30, 12)]:
            plan = turbo.unique_frame_times(duration, fps, unique)
            self.assertEqual(sum(p['repeat'] for p in plan),
                             round(duration * fps))

    def test_unique_at_or_above_fps_is_every_frame(self):
        plan = turbo.unique_frame_times(1.0, 24, 24)
        self.assertEqual(len(plan), 24)
        self.assertTrue(all(p['repeat'] == 1 for p in plan))

    def test_static_scene_and_empty(self):
        plan = turbo.dedup_plan(4.0, 30, static=True)
        self.assertEqual(len(plan), 1)
        self.assertEqual(plan[0]['repeat'], 120)
        self.assertEqual(turbo.unique_frame_times(0, 30, 12), [])
        with self.assertRaises(ValueError):
            turbo.unique_frame_times(1.0, 0, 12)


def _probe_json(codec='h264', width=1920, height=1080, fps='30/1'):
    return json.dumps({'streams': [{'codec_name': codec, 'width': width,
                                    'height': height,
                                    'avg_frame_rate': fps,
                                    'r_frame_rate': fps}]})


class ConcatSegmentsTests(unittest.TestCase):
    def test_concat_command_and_list_file(self):
        seen = {}

        def runner(cmd):
            if cmd[0] == 'ffprobe':
                return (0, _probe_json(), '')
            seen['cmd'] = list(cmd)
            list_path = cmd[cmd.index('-i') + 1]
            seen['list'] = Path(list_path).read_text(encoding='utf-8')
            seen['list_path'] = list_path
            return (0, '', '')

        with tempfile.TemporaryDirectory() as tmp:
            segments = [str(Path(tmp) / 'a.mp4'), str(Path(tmp) / "b's.mp4")]
            out = str(Path(tmp) / 'out.mp4')
            result = turbo.concat_segments(segments, out, runner=runner)

        cmd = seen['cmd']
        self.assertEqual(cmd[:2], ['ffmpeg', '-y'])
        self.assertEqual(cmd[cmd.index('-f') + 1], 'concat')
        self.assertEqual(cmd[cmd.index('-safe') + 1], '0')
        self.assertEqual(cmd[cmd.index('-c') + 1], 'copy')
        self.assertEqual(cmd[-1], out)
        self.assertEqual(result['output'], out)
        self.assertTrue(result['validated'])
        self.assertEqual(result['stream']['codec'], 'h264')
        # Both segments listed, quote escaped, temp list cleaned up.
        self.assertEqual(seen['list'].count('file '), 2)
        self.assertIn("b'\\''s.mp4", seen['list'])
        self.assertFalse(Path(seen['list_path']).exists())

    def test_mismatch_raises_clear_error(self):
        probes = iter([_probe_json(), _probe_json(width=1280)])

        def runner(cmd):
            if cmd[0] == 'ffprobe':
                return (0, next(probes), '')
            raise AssertionError('ffmpeg must not run on mismatch')

        with self.assertRaises(ValueError) as ctx:
            turbo.concat_segments(['a.mp4', 'b.mp4'], 'out.mp4',
                                  runner=runner)
        self.assertIn('width', str(ctx.exception))
        self.assertIn('b.mp4', str(ctx.exception))

    def test_fps_mismatch_raises(self):
        probes = iter([_probe_json(fps='30/1'), _probe_json(fps='24/1')])

        def runner(cmd):
            return (0, next(probes), '') if cmd[0] == 'ffprobe' else (0, '', '')

        with self.assertRaises(ValueError) as ctx:
            turbo.concat_segments(['a.mp4', 'b.mp4'], 'out.mp4',
                                  runner=runner)
        self.assertIn('fps', str(ctx.exception))

    def test_unusable_probe_skips_validation(self):
        def runner(cmd):
            return (0, '', '')  # no metadata at all
        result = turbo.concat_segments(['a.mp4', 'b.mp4'], 'out.mp4',
                                       runner=runner)
        self.assertFalse(result['validated'])

    def test_ffmpeg_failure_and_empty_segments(self):
        def runner(cmd):
            if cmd[0] == 'ffprobe':
                return (0, _probe_json(), '')
            return (1, '', 'concat exploded')
        with self.assertRaises(RuntimeError) as ctx:
            turbo.concat_segments(['a.mp4'], 'out.mp4', runner=runner)
        self.assertIn('concat exploded', str(ctx.exception))
        with self.assertRaises(ValueError):
            turbo.concat_segments([], 'out.mp4', runner=runner)


class ChunkQueueTests(unittest.TestCase):
    def _chunks(self, n=6):
        return turbo.plan_chunks(n * 60, 30, workers=1,
                                 min_chunk_sec=2, max_chunk_sec=2)

    def test_claim_complete_progress(self):
        queue = turbo.ChunkQueue(self._chunks(4))
        first = queue.claim()
        self.assertEqual(first['attempt'], 1)
        queue.complete(first)
        progress = queue.progress()
        self.assertEqual((progress['done'], progress['total']), (1, 4))
        self.assertEqual(progress['percent'], 25.0)
        self.assertFalse(queue.is_done())

    def test_retry_then_success(self):
        queue = turbo.ChunkQueue(self._chunks(2), max_retries=2)
        chunk = queue.claim()
        self.assertTrue(queue.fail(chunk, 'boom'))   # requeued
        retry = None
        for _ in range(2):
            claimed = queue.claim()
            if claimed['index'] == chunk['index']:
                retry = claimed
            else:
                queue.complete(claimed)
        self.assertIsNotNone(retry)
        self.assertEqual(retry['attempt'], 2)
        queue.complete(retry)
        self.assertTrue(queue.is_done())
        self.assertEqual(queue.progress()['failed'], 0)

    def test_retries_exhausted_marks_failed(self):
        queue = turbo.ChunkQueue(self._chunks(1), max_retries=2)
        for attempt in (1, 2, 3):  # initial + 2 retries
            chunk = queue.claim()
            self.assertEqual(chunk['attempt'], attempt)
            requeued = queue.fail(chunk, 'still broken')
            self.assertEqual(requeued, attempt < 3)
        self.assertTrue(queue.is_done())
        progress = queue.progress()
        self.assertEqual(progress['failed'], 1)
        self.assertEqual(progress['done'], 0)

    def test_eta_from_measured_rate(self):
        now = [1000.0]
        queue = turbo.ChunkQueue(self._chunks(4), time_fn=lambda: now[0])
        self.assertIsNone(queue.progress()['eta_sec'])
        chunk = queue.claim()
        now[0] += 10.0
        queue.complete(chunk)  # 60 frames in 10 s -> 180 frames left = 30 s
        progress = queue.progress()
        self.assertAlmostEqual(progress['elapsed_sec'], 10.0)
        self.assertAlmostEqual(progress['eta_sec'], 30.0)

    def test_run_work_stealing_with_flaky_chunk(self):
        chunks = self._chunks(12)
        attempts = {}
        lock = threading.Lock()
        seen_progress = []

        def work(chunk):
            with lock:
                attempts[chunk['index']] = attempts.get(chunk['index'], 0) + 1
                count = attempts[chunk['index']]
            if chunk['index'] == 3 and count == 1:
                raise RuntimeError('flaky')
            return chunk['index'] * 10

        queue = turbo.ChunkQueue(chunks, on_progress=seen_progress.append)
        outcome = queue.run(work, workers=4)
        self.assertEqual(outcome['failed'], {})
        self.assertEqual(outcome['results'],
                         {c['index']: c['index'] * 10 for c in chunks})
        self.assertEqual(attempts[3], 2)
        self.assertEqual(outcome['progress']['done'], 12)
        self.assertTrue(seen_progress)
        self.assertEqual(seen_progress[-1]['done'], 12)

    def test_run_raises_on_permanent_failure(self):
        queue = turbo.ChunkQueue(self._chunks(3), max_retries=1)

        def work(chunk):
            if chunk['index'] == 1:
                raise RuntimeError('nope')
            return True

        with self.assertRaises(turbo.ChunkQueueError) as ctx:
            queue.run(work, workers=2)
        self.assertEqual(sorted(ctx.exception.failed), [1])
        self.assertEqual(sorted(ctx.exception.results), [0, 2])

    def test_progress_json_line(self):
        queue = turbo.ChunkQueue(self._chunks(2))
        queue.complete(queue.claim())
        line = turbo.format_progress(queue.progress(), chunk=0)
        self.assertTrue(line.startswith('VES_TURBO_PROGRESS '))
        payload = json.loads(line[len('VES_TURBO_PROGRESS '):])
        self.assertEqual(payload['event'], 'progress')
        self.assertEqual(payload['done'], 1)
        self.assertEqual(payload['total'], 2)
        self.assertEqual(payload['chunk'], 0)

        stream = io.StringIO()
        turbo.emit_progress(queue.progress(), stream=stream)
        self.assertTrue(stream.getvalue().startswith('VES_TURBO_PROGRESS '))


if __name__ == '__main__':
    unittest.main()
