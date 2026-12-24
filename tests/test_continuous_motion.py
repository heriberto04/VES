"""Continuous motion: cueAt contract, Film frame-diff, QA freeze.

Regression for animations ending in the first milliseconds/seconds of
a beat and then freezing: cues are normalized beat fractions tied to
the narration word that names each part/element, spread across the
whole beat; Film validation diffs five frames per scene (incl. a
98% tail sample) and bounces a stalled one; production QA warns
over 1.5 s static, fails over 2.5 s.
"""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / '.opencode/skills/viral-explainer-studio/scripts'
sys.path.insert(0, str(SCRIPTS))

import agent_authoring  # noqa: E402
import dashboard_production  # noqa: E402
import film_mode  # noqa: E402
import quality_check  # noqa: E402
from lemo_contracts import (  # noqa: E402
    apply_motion_cues, derive_cue_at, motion_cue_contract,
    normalize_cue_at, validate_dramatic_pause,
    validate_semantic_components)

MOUSE_NARRATION = (
    'The scroll wheel turns an encoder while the optical sensor reads '
    'the desk, and the battery feeds the circuit board.')


def component(cid, label, kind, **extra):
    return {'id': cid, 'label': label, 'kind': kind, 'x': 50, 'y': 50,
            'scale': 1, 'layer': 1, 'highlight': False, **extra}


class CueContractTests(unittest.TestCase):
    def test_cue_at_is_fraction_never_seconds(self):
        self.assertEqual(normalize_cue_at(0.5), 0.5)
        self.assertEqual(normalize_cue_at(0), 0.0)
        with self.assertRaisesRegex(ValueError, 'never seconds'):
            normalize_cue_at(3)
        with self.assertRaises(ValueError):
            normalize_cue_at('halfway')
        with self.assertRaises(ValueError):
            normalize_cue_at(True)

    def test_concentrated_cues_rejected_with_exact_fix(self):
        components = [
            component('scroll-wheel', 'Scroll wheel', 'scroll-wheel',
                      cueAt=0.02),
            component('encoder', 'Encoder', 'encoder', cueAt=0.08),
            component('battery', 'Battery', 'battery', cueAt=0.2),
        ]
        with self.assertRaises(ValueError) as caught:
            apply_motion_cues(components, None, MOUSE_NARRATION)
        message = str(caught.exception)
        self.assertIn('first 20%', message)
        self.assertIn('last reveal near cueAt 0.85', message)
        self.assertIn('same project', message)
        self.assertIn('dramaticPause', message)

    def test_spread_cues_pass_and_dramatic_pause_escapes(self):
        components = [
            component('scroll-wheel', 'Scroll wheel', 'scroll-wheel',
                      cueAt=0.05),
            component('encoder', 'Encoder', 'encoder', cueAt=0.3),
            component('battery', 'Battery', 'battery', cueAt=0.85),
        ]
        pause, warnings = apply_motion_cues(
            components, None, MOUSE_NARRATION)
        self.assertIsNone(pause)
        self.assertEqual(warnings, [])
        concentrated = [dict(item, cueAt=0.1) for item in components]
        pause, _warnings = apply_motion_cues(
            concentrated, None, MOUSE_NARRATION, dramatic_pause=True)
        self.assertEqual(pause, {'declared': True})
        # Prepared packages derive cues but are never bounced.
        apply_motion_cues([dict(item, cueAt=0.1) for item in components],
                          None, MOUSE_NARRATION, enforce=False)

    def test_cue_derivation_by_narration_word(self):
        # Battery is word 16 of 20 (0-based 15) -> 0.75 of the beat.
        cue = derive_cue_at(['battery'], MOUSE_NARRATION)
        self.assertAlmostEqual(cue, 15 / 20, places=2)
        self.assertIsNone(derive_cue_at(['flux capacitor'],
                                        MOUSE_NARRATION))
        components = [
            component('scroll-wheel', 'Scroll wheel', 'scroll-wheel'),
            component('optical-sensor', 'Optical sensor',
                      'optical-sensor'),
            component('circuit-board', 'Circuit board', 'circuit-board'),
        ]
        _pause, warnings = apply_motion_cues(
            components, None, MOUSE_NARRATION)
        cues = [item['cueAt'] for item in components]
        self.assertEqual(cues, sorted(cues))
        self.assertLess(cues[0], 0.2)
        self.assertGreater(cues[-1], 0.8)
        self.assertEqual(warnings, [])

    def test_derivation_spanish_label_on_english_narration(self):
        components = [component('bateria', 'Batería', 'battery')]
        apply_motion_cues(components, None, MOUSE_NARRATION)
        self.assertAlmostEqual(components[0]['cueAt'], 15 / 20, places=2)

    def test_missing_cues_warn_not_block(self):
        model = {'elements': [
            {'kind': 'tree', 'label': 'Backdrop'},
            {'kind': 'sun', 'label': 'Sky glow'},
            {'kind': 'cloud', 'label': 'Drift'},
        ]}
        _pause, warnings = apply_motion_cues(
            None, model, 'Nothing here names those things at all.')
        self.assertTrue(any('no cueAt' in w for w in warnings))

    def test_component_shape_allows_cue_fields(self):
        components, _warnings = validate_semantic_components(
            [component('battery', 'Battery', 'battery', cueAt=0.7,
                       cueWord='battery', highlight=True)],
            narration='The battery feeds it.')
        self.assertEqual(components[0]['cueAt'], 0.7)
        self.assertEqual(components[0]['cueWord'], 'battery')
        with self.assertRaisesRegex(ValueError, 'never seconds'):
            validate_semantic_components(
                [component('battery', 'Battery', 'battery', cueAt=2.5)],
                narration='The battery feeds it.')

    def test_dramatic_pause_validation(self):
        self.assertIsNone(validate_dramatic_pause(None))
        self.assertIsNone(validate_dramatic_pause(False))
        self.assertEqual(
            validate_dramatic_pause({'at': 0.6, 'seconds': 2,
                                     'reason': 'hold'}),
            {'declared': True, 'at': 0.6, 'seconds': 2.0,
             'reason': 'hold'})
        with self.assertRaises(ValueError):
            validate_dramatic_pause({'seconds': 30})
        with self.assertRaises(ValueError):
            validate_dramatic_pause('yes')

    def test_storyboard_file_front_loaded_cues_bounce(self):
        storyboard = {'scenes': [{
            'id': 'scene-001',
            'narration': 'Three shapes appear on a plate together.',
            'lemo': {'style': 'lemo:blueprint', 'elements': [
                {'kind': 'document', 'label': 'Plate', 'cueAt': 0.05},
                {'kind': 'gear', 'label': 'Wheel', 'cueAt': 0.1},
                {'kind': 'bolt', 'label': 'Power', 'cueAt': 0.15},
            ]}}]}
        with self.assertRaisesRegex(
                dashboard_production.NeedsPreparation, 'first 20%'):
            dashboard_production.validate_storyboard_components(
                storyboard)

    def test_brief_publishes_motion_contract_fast_and_film(self):
        contract = motion_cue_contract()
        self.assertEqual(contract['exampleCues'][-1]['cueAt'], 0.85)
        board = agent_authoring.storyboard_requirements(
            'long-form', 'lemo:teardown')
        self.assertIn('motion', board)
        self.assertTrue(any('cueAt' in rule for rule in board['rules']))
        film = agent_authoring.film_requirements('lemo:crayon-world')
        joined = ' '.join(film['contract'])
        self.assertIn('Continuous motion', joined)
        self.assertIn('five frames per scene', joined)
        self.assertIn('98%', joined)
        self.assertIn('dramaticPause', joined)


class FakeFilmRenderer:
    """Writes solid frames; frozen scenes never change colour."""

    def __init__(self, scenes, frozen_beats=(), freeze_after=None):
        self.scenes = scenes
        self.frozen_beats = set(frozen_beats)
        # beatId -> scene fraction after which the frame stops changing
        self.freeze_after = freeze_after or {}

    def __call__(self, command, **kwargs):
        out = Path(command[command.index('--out') + 1])
        out.mkdir(parents=True, exist_ok=True)
        times = [float(t) for t in
                 command[command.index('--times') + 1].split(',')]
        from PIL import Image
        frames = []
        for i, t in enumerate(times):
            name = f'frame-{i:03d}.jpg'
            scene = next((s for s in self.scenes
                          if s['start'] <= t < s['end']), self.scenes[-1])
            if scene['beatId'] in self.frozen_beats:
                colour = (90, 90, 90)
            elif scene['beatId'] in self.freeze_after:
                span = scene['end'] - scene['start']
                cutoff = scene['start'] + self.freeze_after[
                    scene['beatId']] * span
                shown = min(t, cutoff)
                colour = (30 + int(shown * 18) % 200, 80, 140)
            else:
                colour = (30 + int(t * 18) % 200, 80, 140)
            Image.new('RGB', (320, 180), colour).save(out / name)
            frames.append({'t': t, 'file': name,
                           'sha256': f'hash-{t}', 'ms': 1})
        report = {'dur': 12, 'scenes': self.scenes, 'frames': frames,
                  'blocked': []}
        return subprocess.CompletedProcess(
            command, 0, stdout=json.dumps(report), stderr='')


class FilmMotionTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        library = self.root / 'lemo-opuscar'
        (library / 'styles/crayon-world').mkdir(parents=True)
        for name in ('DIRECTOR.md', 'TECHNIQUE.md'):
            (library / name).write_text('guide', encoding='utf-8')
        (library / 'styles/crayon-world/STYLE.md').write_text(
            'guide', encoding='utf-8')
        self.env = patch.dict(os.environ,
                              {'VES_LEMO_LIBRARY': str(library)})
        self.env.start()
        self.project = self.root / 'project'
        (self.project / 'authoring').mkdir(parents=True)
        (self.project / 'scenes').mkdir(parents=True)
        (self.project / 'authoring/TREATMENT.md').write_text(
            '# Treatment', encoding='utf-8')
        (self.project / 'scenes/film.js').write_text(
            "import * as THREE from 'three';\nexport const DUR = 12;", encoding='utf-8')
        self.script = {'sections': [
            {'id': 'beat-1', 'heading': 'One',
             'narration': 'The sea climbs.'},
            {'id': 'beat-2', 'heading': 'Two',
             'narration': 'The Moon pulls.'},
            {'id': 'beat-3', 'heading': 'Three',
             'narration': 'The harbour fills.'},
        ]}
        self.scenes = [
            {'beatId': 'beat-1', 'start': 0, 'end': 4, 'shot': {'type':'wide','angle':'eye-level','movement':'pan','subject':'sea'}, 'geometry':'three-3d'},
            {'beatId': 'beat-2', 'start': 4, 'end': 8, 'shot': {'type':'medium','angle':'three-quarter','movement':'zoom-in','subject':'moon'}, 'geometry':'three-3d'},
            {'beatId': 'beat-3', 'start': 8, 'end': 12, 'shot': {'type':'close-up','angle':'low','movement':'static','subject':'harbour'}, 'geometry':'three-3d'},
        ]

    def tearDown(self):
        self.env.stop()
        self.tmp.cleanup()

    def test_moving_scenes_pass_with_motion_metrics(self):
        result = film_mode.validate_scenes(
            self.project, self.script, 'lemo:crayon-world',
            runner=FakeFilmRenderer(self.scenes))
        self.assertEqual(len(result['frames']), 15)  # 5 per scene
        self.assertEqual(result['frozenScenes'], [])
        for beat in ('beat-1', 'beat-2', 'beat-3'):
            metrics = result['motion'][beat]
            self.assertEqual(metrics['fractions'],
                             [0.15, 0.4, 0.65, 0.9, 0.98])
            self.assertEqual(len(metrics['diffs']), 4)
            self.assertFalse(metrics['frozen'])
            self.assertGreater(metrics['maxDiff'],
                               film_mode.MOTION_DIFF_THRESHOLD)
        frames = self.project / 'authoring/style-frames'
        self.assertTrue((frames / 'beat-1-e.jpg').is_file())
        self.assertTrue((frames / 'contact-sheet.jpg').is_file())
        on_disk = json.loads(
            (self.project / 'authoring/film-validation.json')
            .read_text(encoding='utf-8'))
        self.assertIn('motion', on_disk)

    def test_frozen_scene_bounces_with_exact_fix(self):
        with self.assertRaises(film_mode.FilmModeError) as caught:
            film_mode.validate_scenes(
                self.project, self.script, 'lemo:crayon-world',
                runner=FakeFilmRenderer(self.scenes,
                                        frozen_beats={'beat-2'}))
        message = str(caught.exception)
        self.assertIn('Frozen scene(s): beat-2', message)
        self.assertIn('THIS project', message)
        self.assertIn('dramaticPause', message)
        # Metrics + contact sheet are written before the bounce.
        on_disk = json.loads(
            (self.project / 'authoring/film-validation.json')
            .read_text(encoding='utf-8'))
        self.assertEqual(on_disk['frozenScenes'], ['beat-2'])
        self.assertTrue(on_disk['motion']['beat-2']['frozen'])
        self.assertTrue(
            (self.project / 'authoring/style-frames/contact-sheet.jpg')
            .is_file())

    def test_declared_dramatic_pause_scene_may_hold(self):
        scenes = [dict(scene) for scene in self.scenes]
        scenes[1]['dramaticPause'] = {'at': 0.1, 'seconds': 3.5,
                                      'reason': 'hold on the Moon'}
        result = film_mode.validate_scenes(
            self.project, self.script, 'lemo:crayon-world',
            runner=FakeFilmRenderer(scenes, frozen_beats={'beat-2'}))
        self.assertEqual(result['frozenScenes'], [])
        self.assertTrue(result['motion']['beat-2']['frozen'])
        self.assertTrue(
            result['motion']['beat-2']['dramaticPause']['declared'])
        self.assertTrue(
            result['motion']['beat-2']['dramaticPauseCoversStall'])

    def test_move_then_freeze_bounces_despite_one_moving_interval(self):
        # Moves 15->40%, then frozen 40->98%: used to pass.
        with self.assertRaisesRegex(
                film_mode.FilmModeError, 'Frozen scene\\(s\\): beat-2'):
            film_mode.validate_scenes(
                self.project, self.script, 'lemo:crayon-world',
                runner=FakeFilmRenderer(
                    self.scenes, freeze_after={'beat-2': 0.4}))

    def test_frozen_tail_after_90_percent_bounces(self):
        # Only the 90->98% interval is static; the 98% sample sees it.
        with self.assertRaisesRegex(
                film_mode.FilmModeError, 'Frozen scene\\(s\\): beat-2'):
            film_mode.validate_scenes(
                self.project, self.script, 'lemo:crayon-world',
                runner=FakeFilmRenderer(
                    self.scenes, freeze_after={'beat-2': 0.9}))

    def test_dramatic_pause_must_cover_the_static_stretch(self):
        scenes = [dict(scene) for scene in self.scenes]
        scenes[1]['dramaticPause'] = {'at': 0.5, 'seconds': 0.5,
                                      'reason': 'brief hold'}
        with self.assertRaisesRegex(
                film_mode.FilmModeError, 'does not cover'):
            film_mode.validate_scenes(
                self.project, self.script, 'lemo:crayon-world',
                runner=FakeFilmRenderer(scenes, frozen_beats={'beat-2'}))
        # Bare true never exempts a long scene.
        self.assertFalse(film_mode._pause_covers_stall(
            {'declared': True}, 20.0, 16.0))
        self.assertTrue(film_mode._pause_covers_stall(
            {'declared': True}, 4.0, 3.3))

    def test_dramatic_pause_seconds_bounded_by_scene(self):
        scenes = [dict(scene) for scene in self.scenes]
        scenes[1]['dramaticPause'] = {'seconds': 5, 'reason': 'too long'}
        with self.assertRaisesRegex(
                film_mode.FilmModeError, 'cannot outlast'):
            film_mode.validate_scenes(
                self.project, self.script, 'lemo:crayon-world',
                runner=FakeFilmRenderer(scenes))
        scenes[1]['dramaticPause'] = {'at': 0.9, 'seconds': 2,
                                      'reason': 'runs past the end'}
        with self.assertRaisesRegex(
                film_mode.FilmModeError, 'past the end'):
            film_mode.validate_scenes(
                self.project, self.script, 'lemo:crayon-world',
                runner=FakeFilmRenderer(scenes))

    def test_missing_pil_bounces_with_install_fix(self):
        with patch.object(film_mode, '_pil_available', return_value=False):
            with self.assertRaisesRegex(
                    film_mode.FilmModeError, 'Pillow'):
                film_mode.validate_scenes(
                    self.project, self.script, 'lemo:crayon-world',
                    runner=FakeFilmRenderer(self.scenes))

    def test_contact_sheet_capped_and_labelled_for_long_form(self):
        from PIL import Image
        frames = self.project / 'authoring/style-frames'
        frames.mkdir(parents=True, exist_ok=True)
        names = []
        for scene in range(54):
            for suffix in 'abcde':
                name = f'beat-{scene}-{suffix}.jpg'
                Image.new('RGB', (320, 180), (90, 90, 90)).save(
                    frames / name)
                names.append(name)
        sheet = film_mode.make_contact_sheet(
            frames, names,
            scene_labels=[f'beat-{i}' for i in range(54)],
            frozen_beats={'beat-0'})
        with Image.open(sheet) as image:
            self.assertEqual(image.width, 5 * 192)  # capped thumbs
            self.assertLess(image.height, 54 * (108 + 24) + 1)
            # Frozen row label bar is red-tinted.
            red, green, _blue = image.getpixel((2, 2))
            self.assertGreater(red, green + 30)

    def test_write_film_timeline_for_qa(self):
        scenes = [dict(scene) for scene in self.scenes]
        scenes[1]['dramaticPause'] = {'at': 0.1, 'seconds': 3.5,
                                      'reason': 'hold'}
        film_mode.validate_scenes(
            self.project, self.script, 'lemo:crayon-world',
            runner=FakeFilmRenderer(scenes, frozen_beats={'beat-2'}))
        out = film_mode.write_film_timeline(
            self.project, 'long-form', duration=24.0)
        timeline = json.loads(out.read_text(encoding='utf-8'))
        rows = timeline['scenes']
        self.assertEqual([row['id'] for row in rows],
                         ['beat-1', 'beat-2', 'beat-3'])
        self.assertEqual(rows[1]['startSec'], 8.0)  # scaled 12s -> 24s
        self.assertEqual(rows[1]['dramaticPause']['seconds'], 3.5)


FREEZE_LOG = """\
[freezedetect @ 0x1] lavfi.freezedetect.freeze_start: 3.0
[freezedetect @ 0x1] lavfi.freezedetect.freeze_duration: 4.2
[freezedetect @ 0x1] lavfi.freezedetect.freeze_end: 7.2
[freezedetect @ 0x1] lavfi.freezedetect.freeze_start: 20.0
[freezedetect @ 0x1] lavfi.freezedetect.freeze_duration: 1.8
[freezedetect @ 0x1] lavfi.freezedetect.freeze_end: 21.8
"""


class QaFreezeTests(unittest.TestCase):
    def test_parse_freeze_segments(self):
        segments = quality_check.parse_freeze_segments(FREEZE_LOG)
        self.assertEqual(
            [(s['start'], s['end'], s['duration']) for s in segments],
            [(3.0, 7.2, 4.2), (20.0, 21.8, 1.8)])
        trailing = quality_check.parse_freeze_segments(
            'lavfi.freezedetect.freeze_start: 9.5', duration=12.0)
        self.assertEqual(trailing[0]['duration'], 2.5)
        self.assertEqual(quality_check.parse_freeze_segments(''), [])

    def test_thresholds_warn_and_production_fail(self):
        def verdict(seconds, quality='production'):
            return quality_check.freeze_verdict(
                [{'start': 0, 'end': seconds, 'duration': seconds}],
                quality)[0]
        self.assertEqual(verdict(1.5), 'pass')
        self.assertEqual(verdict(1.6), 'warn')
        self.assertEqual(verdict(2.5), 'warn')
        self.assertEqual(verdict(2.6), 'fail')
        self.assertEqual(verdict(9.0, 'preview'), 'warn')

    def test_scene_mapping_and_dramatic_pause_exemption(self):
        segments = quality_check.parse_freeze_segments(FREEZE_LOG)
        scenes = [
            {'id': 'scene-001', 'startSec': 0, 'durationSec': 10,
             'dramaticPause': {'declared': True}},
            {'id': 'scene-002', 'startSec': 10, 'durationSec': 15},
        ]
        mapped = quality_check.map_freeze_segments(segments, scenes)
        self.assertEqual(mapped[0]['sceneIds'], ['scene-001'])
        self.assertTrue(mapped[0]['dramaticPauseExempt'])
        self.assertEqual(mapped[1]['sceneIds'], ['scene-002'])
        self.assertFalse(mapped[1]['dramaticPauseExempt'])
        # Only the 1.8 s non-exempt freeze counts: warn, not fail.
        status, longest = quality_check.freeze_verdict(mapped)
        self.assertEqual((status, longest), ('warn', 1.8))

    def test_declared_seconds_bound_qa_exemption(self):
        segments = [{'start': 3.0, 'end': 13.0, 'duration': 10.0}]
        scenes = [{'id': 'beat-1', 'startSec': 0, 'durationSec': 20,
                   'dramaticPause': {'declared': True, 'at': 0.15,
                                     'seconds': 0.5,
                                     'reason': 'brief hold'}}]
        mapped = quality_check.map_freeze_segments(segments, scenes)
        self.assertFalse(mapped[0]['dramaticPauseExempt'])
        scenes[0]['dramaticPause']['seconds'] = 10
        mapped = quality_check.map_freeze_segments(segments, scenes)
        self.assertTrue(mapped[0]['dramaticPauseExempt'])

    def test_qa_reads_film_validation_scenes_without_timeline(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp)
            (project / 'authoring').mkdir()
            (project / 'authoring/film-validation.json').write_text(
                json.dumps({
                    'dur': 12,
                    'scenes': [
                        {'beatId': 'beat-1', 'start': 0, 'end': 4, 'shot': {'type':'wide','angle':'eye-level','movement':'pan','subject':'sea'}, 'geometry':'three-3d'},
                        {'beatId': 'beat-2', 'start': 4, 'end': 8,
                         'dramaticPause': True}],
                    'motion': {'beat-2': {'dramaticPause': {
                        'declared': True, 'at': 0.1, 'seconds': 3.5,
                        'reason': 'hold'}}}}),
                encoding='utf-8')
            scenes = quality_check.load_timeline_scenes(
                str(project), 'long-form')
            self.assertEqual([s['id'] for s in scenes],
                             ['beat-1', 'beat-2'])
            self.assertEqual(scenes[1]['startSec'], 4)
            self.assertEqual(scenes[1]['durationSec'], 4)
            self.assertEqual(scenes[1]['dramaticPause']['seconds'], 3.5)
            segments = [{'start': 4.5, 'end': 7.5, 'duration': 3.0}]
            mapped = quality_check.map_freeze_segments(segments, scenes)
            self.assertEqual(mapped[0]['sceneIds'], ['beat-2'])
            self.assertTrue(mapped[0]['dramaticPauseExempt'])


if __name__ == '__main__':
    unittest.main()
