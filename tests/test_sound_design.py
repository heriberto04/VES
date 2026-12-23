"""Sound design: synthesized SFX, generative beds, auto-selection, mix."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import sound_design as sd  # noqa: E402


class SfxTests(unittest.TestCase):
    def test_catalog_breadth_and_families(self):
        self.assertGreaterEqual(len(sd.SFX), 40)
        families = {v[0] for v in sd.SFX.values()}
        self.assertTrue({'ui', 'game', 'transition', 'data', 'material'} <= families)

    def test_every_sfx_renders_stereo_bounded(self):
        for name in sd.SFX:
            x = sd.render_sfx(name, 3)
            self.assertEqual(x.ndim, 2, name)
            self.assertLessEqual(float(np.max(np.abs(x))), 0.9, name)
            self.assertGreater(len(x) / sd.SR, 0.05, name)
            self.assertLess(len(x) / sd.SR, 3.5, name)
            # anti-click: no discontinuity at the very first/last sample
            self.assertLess(float(np.max(np.abs(x[0]))), 0.02, name)
            self.assertLess(float(np.max(np.abs(x[-1]))), 0.05, name)

    def test_deterministic_and_varied(self):
        a = sd.render_sfx('soft-pop', 5)
        b = sd.render_sfx('soft-pop', 5)
        c = sd.render_sfx('soft-pop', 6)
        self.assertTrue(np.allclose(a, b))
        self.assertFalse(np.allclose(a[:len(c)], c[:len(a)]))


class BedTests(unittest.TestCase):
    def test_twelve_beds_distinct_keys_tempos(self):
        self.assertGreaterEqual(len(sd.BEDS), 12)
        self.assertGreaterEqual(len({v['key'] for v in sd.BEDS.values()}), 8)
        self.assertGreaterEqual(len({v['bpm'] for v in sd.BEDS.values()}), 10)

    def test_beds_render_at_bed_level(self):
        for bed in ('documentary', 'tech', 'jazz'):
            x = sd.render_bed(bed, 12, 5)
            rms_db = 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
            self.assertAlmostEqual(rms_db, -19.3, delta=1.2, msg=bed)
            self.assertLess(float(np.max(np.abs(x))), 0.85, bed)

    def test_bed_deterministic(self):
        a = sd.render_bed('lofi', 8, 2)
        b = sd.render_bed('lofi', 8, 2)
        self.assertTrue(np.allclose(a, b))


class SelectionTests(unittest.TestCase):
    def test_style_mapping_covers_catalog(self):
        catalog = json.loads((SKILL / 'templates' / 'lemo-catalog.json')
                             .read_text(encoding='utf-8'))
        missing = [slug for slug in catalog if slug not in sd.STYLE_BED]
        self.assertEqual(missing, [])
        # removed image-generation styles may stay mapped; fallback survives
        for slug in ('manga-panels', 'text-flash-cuts', 'comic-history'):
            self.assertIn(sd.select_bed(f'lemo:{slug}', 'a topic')['bed'], sd.BEDS)

    def test_topic_keyword_and_format_tempo(self):
        sel = sd.select_bed('lemo:dataviz', 'the hidden secret of money',
                            'short-form')
        self.assertIn(sel['bed'], ('mystery', 'corporate'))
        self.assertGreater(sel['tempoScale'], 1.0)
        long = sd.select_bed('lemo:crayon-world', 'why tides happen',
                             'long-form', 'film')
        self.assertEqual(long['bed'], 'nature')
        self.assertLess(long['tempoScale'], 1.0)

    def test_manual_override_and_off_win(self):
        self.assertEqual(sd.select_bed('lemo:dataviz', 'money', override='jazz')['bed'], 'jazz')
        self.assertIsNone(sd.select_bed(override='off')['bed'])
        with self.assertRaises(ValueError):
            sd.validate_bed('nope')
        with self.assertRaises(ValueError):
            sd.validate_volume(9)


class CueAndMixTests(unittest.TestCase):
    def test_cues_tasteful_density(self):
        scenes = [{'start': i * 6, 'end': i * 6 + 6,
                   'narration': 'In 1986 it cost 3 million dollars'}
                  for i in range(20)]
        cues = sd.derive_cues(scenes, 'lemo:dataviz', 120, 'long-form')
        names = [s for _, s in cues]
        self.assertLessEqual(names.count('ticks'), 4)
        self.assertIn('chime', names)  # payoff zone
        self.assertTrue(all(s in sd.SFX for s in names))

    def test_ducking_drops_under_voice(self):
        voice = np.zeros((sd.SR * 4, 2))
        voice[sd.SR:sd.SR * 3] = 0.3 * np.sin(
            2 * np.pi * 220 * np.arange(sd.SR * 2) / sd.SR)[:, None]
        gain = sd.duck_gain(voice, depth_db=15.0)
        self.assertLess(float(np.mean(gain[sd.SR * 2:sd.SR * 3])), 0.35)
        self.assertGreater(float(np.mean(gain[:sd.SR // 2])), 0.9)

    def test_apply_mix_loudness_and_one_mp4(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp) / 'proj'
            (project / 'production' / 'narration').mkdir(parents=True)
            (project / 'output').mkdir(parents=True)
            dur = 12
            t = np.arange(dur * sd.SR) / sd.SR
            voice = np.zeros((len(t), 2))
            for start in (0.5, 4.0, 8.0):  # speech-like bursts
                seg = slice(int(start * sd.SR), int((start + 2.5) * sd.SR))
                voice[seg] = (0.35 * np.sin(2 * np.pi * 180 * t[seg])
                              * (0.7 + 0.3 * np.sin(2 * np.pi * 4 * t[seg])))[:, None]
            sd.write_wav(project / 'production' / 'narration' / 'narration-master.wav', voice)
            video = project / 'output' / 'final-long-form.mp4'
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'lavfi',
                            '-i', 'color=c=black:s=320x180:r=24:d=12',
                            '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
                            '-shortest', '-c:v', 'libx264', '-c:a', 'aac',
                            str(video)], check=True)
            scenes = [{'start': i * 3, 'end': i * 3 + 3,
                       'narration': 'In 1986 it cost 3 million dollars'}
                      for i in range(4)]
            report = sd.apply_sound_design(
                project, video, 'lemo:dataviz', 'money charts', 'long-form',
                'fast', 'auto', 1.0, 1.0, scenes=scenes)
            self.assertTrue(report['applied'], report)
            self.assertEqual(report['bed'], 'corporate')
            self.assertTrue((project / 'reports' / 'sound-design.json').is_file())
            self.assertEqual(len(list((project / 'output').glob('*.mp4'))), 1)
            loud = report['loudness']
            self.assertIsNotNone(loud)
            self.assertAlmostEqual(loud['integratedLufs'], -14, delta=1.5)
            self.assertLessEqual(loud['truePeakDb'], -0.8)


if __name__ == '__main__':
    unittest.main()
