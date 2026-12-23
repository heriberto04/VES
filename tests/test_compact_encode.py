"""Compact encode: <100 MB for ~7 min without visible quality loss."""
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import compact_encode  # noqa: E402
import turbo  # noqa: E402


class TargetBitrateTests(unittest.TestCase):
    def test_1080p24_target_and_424s_budget(self):
        target = turbo.target_video_bitrate(1920, 1080, 24)
        self.assertAlmostEqual(target / 1e6, 1.49, places=2)
        # Expected actual: (1.49 + 0.128) Mbps * 424.6 s / 8 ~= 86 MB.
        expected = (target + turbo.audio_bitrate()) * 424.6 / 8
        self.assertLess(expected, 95e6)
        self.assertGreater(expected, 80e6)
        # Budget upper bound (VBV headroom) stays around 100 MB.
        self.assertLess(turbo.size_budget_bytes(424.6, 1920, 1080, 24),
                        100e6)

    def test_scales_by_resolution_and_orientation(self):
        landscape = turbo.target_video_bitrate(1920, 1080, 24)
        portrait = turbo.target_video_bitrate(1080, 1920, 24)
        self.assertEqual(landscape, portrait)
        self.assertLess(turbo.target_video_bitrate(1280, 720, 24),
                        landscape)
        self.assertLess(
            turbo.target_video_bitrate(1920, 1080, 24, 'preview'),
            landscape)
        self.assertEqual(turbo.audio_bitrate(), 128_000)

    def test_invalid_inputs(self):
        for args in [(0, 1080, 24), (1920, 0, 24), (1920, 1080, 0)]:
            with self.assertRaises(ValueError):
                turbo.target_video_bitrate(*args)


class CappedOptionsTests(unittest.TestCase):
    def test_nvenc_capped_vbr_quality_preset(self):
        opts = turbo.encoder_options('h264_nvenc', 'balanced', 1_492_992)
        self.assertIn('p6', opts)
        self.assertEqual(opts[opts.index('-b:v') + 1], '1492992')
        self.assertEqual(opts[opts.index('-maxrate') + 1],
                         str(int(1_492_992 * 1.4)))
        self.assertIn('-spatial-aq', opts)
        self.assertNotIn('-cq', opts)  # no uncapped constant quality

    def test_libx264_capped_medium(self):
        opts = turbo.encoder_options('libx264', 'balanced', 1_492_992)
        self.assertEqual(opts[opts.index('-preset') + 1], 'medium')
        self.assertIn('-maxrate', opts)
        self.assertNotIn('-crf', opts)

    def test_hevc_av1_optin_options(self):
        for encoder in ('hevc_nvenc', 'av1_nvenc', 'libx265', 'libsvtav1'):
            opts = turbo.encoder_options(encoder, 'balanced', 1_492_992)
            self.assertIn('-b:v', opts, encoder)
        self.assertIn('hvc1',
                      turbo.encoder_options('libx265', 'balanced', 1000))

    def test_legacy_options_unchanged_without_target(self):
        opts = turbo.encoder_options('h264_nvenc', 'balanced')
        self.assertEqual(opts[opts.index('-cq') + 1], '20')


class CodecSelectionTests(unittest.TestCase):
    def test_auto_prefers_av1_then_hevc_then_h264(self):
        def runner(cmd):
            encoder = cmd[cmd.index('-c:v') + 1]
            return subprocess.CompletedProcess(
                cmd, 0 if encoder in ('hevc_nvenc', 'h264_nvenc') else 1)
        self.assertEqual(
            compact_encode.select_codec_encoder('auto', runner=runner),
            'hevc_nvenc')

    def test_h264_fallback_to_libx264(self):
        def runner(cmd):
            encoder = cmd[cmd.index('-c:v') + 1]
            return subprocess.CompletedProcess(
                cmd, 0 if encoder == 'libx264' else 1)
        self.assertEqual(
            compact_encode.select_codec_encoder('h264', runner=runner),
            'libx264')

    def test_build_command_audio_128k_faststart(self):
        cmd = compact_encode.build_command(
            'in.mp4', 'out.mp4', 'h264_nvenc', 1_492_992)
        self.assertEqual(cmd[cmd.index('-b:a') + 1], '128000')
        self.assertIn('+faststart', cmd)
        self.assertIn('1492992', cmd)


class ProductionWiringTests(unittest.TestCase):
    def test_no_fixed_16_or_20_mbps_in_production(self):
        for name in ('render_video.py', 'film_render.mjs', 'film_mode.py'):
            text = (SKILL / 'scripts' / name).read_text(encoding='utf-8')
            self.assertNotIn('16000000', text, name)
            self.assertNotIn('20000000', text, name)
            self.assertNotIn("'192k'", text, name)

    def test_qa_size_budget_warns_never_fails(self):
        text = (SKILL / 'scripts' / 'quality_check.py').read_text(
            encoding='utf-8')
        self.assertIn('video.size_budget', text)
        self.assertIn("'warn' if over else 'pass'", text)


if __name__ == '__main__':
    unittest.main()
