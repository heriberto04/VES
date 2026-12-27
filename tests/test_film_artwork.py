import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image

SKILL = Path(__file__).resolve().parents[1] / '.opencode/skills/viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))
import comfy_artwork
import film_mode
import sync_subtitles


class FilmClockTests(unittest.TestCase):
    def test_measured_turns_map_to_scene_boundaries_and_captions(self):
        validation = {'dur': 10, 'scenes': [
            {'beatId': 'a', 'start': 0, 'end': 5},
            {'beatId': 'b', 'start': 5, 'end': 10},
        ]}
        manifest = {'segments': [
            {'beatId': 'a', 'text': 'Primera frase', 'status': 'ok', 'durationSec': 2},
            {'beatId': 'a', 'text': 'Segunda frase', 'status': 'ok', 'durationSec': 1,
             'startSec': 2.35},
            {'beatId': 'b', 'text': 'Tercera frase', 'status': 'ok', 'durationSec': 7,
             'startSec': 3.7},
        ]}
        clock = film_mode.narration_clock(validation, manifest, 10.7)
        self.assertEqual(clock[0]['audioEnd'], 3.7)
        self.assertEqual(clock[1]['audioStart'], 3.7)
        self.assertEqual(clock[1]['audioEnd'], 10.7)
        self.assertEqual(sync_subtitles.from_manifest(manifest)[-1]['startSec'], 3.7)

    def test_action_tracks_recognized_word_but_rejects_interpolation(self):
        validation = {'dur': 10, 'scenes': [
            {'beatId': 'a', 'start': 0, 'end': 5,
             'motionCues': [{'word': 'Luna', 'at': .5, 'occurrence': 2}]},
            {'beatId': 'b', 'start': 5, 'end': 10},
        ]}
        manifest = {'segments': [
            {'beatId': 'a', 'text': 'Luna y Luna.', 'durationSec': 3},
            {'beatId': 'b', 'text': 'Fin.', 'durationSec': 7},
        ]}
        words = [{'text': word, 'startSec': t, 'matched': True}
                 for word, t in zip(['Luna', 'y', 'Luna.', 'Fin.'], [0, .8, 1.7, 3.1])]
        alignment = {'words': words}
        clock = film_mode.narration_clock(validation, manifest, 10, alignment)
        self.assertEqual(clock[0]['motionCues'], [{'word': 'Luna.', 'at': .5, 'audioSec': 1.7}])
        words[2]['matched'] = False
        with self.assertRaisesRegex(film_mode.FilmModeError, 'interpolated'):
            film_mode.narration_clock(validation, manifest, 10, alignment)

    def test_legacy_narration_keeps_proportional_timing(self):
        validation = {'dur': 12, 'scenes': [
            {'beatId': 'a', 'start': 0, 'end': 4},
            {'beatId': 'b', 'start': 4, 'end': 12},
        ]}
        clock = film_mode.narration_clock(validation, {}, 15)
        self.assertEqual(clock[0]['audioEnd'], 5)
        self.assertEqual(clock[1]['audioEnd'], 15)


class ArtworkTests(unittest.TestCase):
    def test_reuse_supplied_art_and_only_regenerate_changed_prompts(self):
        with tempfile.TemporaryDirectory() as folder:
            project = Path(folder)
            assets = project / 'assets'
            assets.mkdir()
            Image.new('RGB', (256, 256)).save(assets / 'original.png')
            supplied = {'file': 'original.png', 'credit': 'Artist', 'rights': 'Owned',
                        'source': 'Local', 'description': 'Original art'}
            (assets / 'artwork.json').write_text(json.dumps({'original': supplied}))
            workflow = project / 'workflow.json'
            workflow.write_text('{}')

            async def generate(graph, output):
                path = output / 'result.png'
                Image.new('RGB', (256, 256)).save(path)
                return path, 'test-job'

            plan = {'original': {}, 'hero': {'prompt': 'Ink portrait', 'size': [256, 256]}}
            with (patch.object(comfy_artwork, 'workflow_path', return_value=workflow),
                  patch.object(comfy_artwork, 'graph_for', side_effect=lambda *args: args[1:]),
                  patch.object(comfy_artwork, 'generate', side_effect=generate) as call):
                first = comfy_artwork.prepare(project, plan)
                self.assertEqual(first['original']['file'], 'original.png')
                self.assertEqual(first['hero']['credit'], 'ComfyUI · MOSS-Image')
                comfy_artwork.prepare(project, plan)
                self.assertEqual(call.call_count, 1)
                plan['hero']['prompt'] = 'Ink portrait with a scarf'
                second = comfy_artwork.prepare(project, plan)
                self.assertEqual(call.call_count, 2)
                self.assertNotEqual(first['hero']['file'], second['hero']['file'])
