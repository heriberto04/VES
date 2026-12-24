import copy, json, sys, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / '.opencode/skills/viral-explainer-studio/scripts'
sys.path.insert(0, str(SCRIPTS))
import chat_queue
import dialogue
import voice_casting

SCRIPT = {
    'title': 'Tres amigos', 'format': 'short-form', 'language': 'es',
    'characterCount': 3,
    'characters': [
        {'id': 'ana', 'name': 'Ana', 'gender': 'mujer', 'age': 12,
         'role': 'protagonista',
         'appearance': {'silhouette': 'slim silhouette',
                        'clothing': 'purple dress',
                        'hair': 'long black hair',
                        'accessory': 'silver star earring',
                        'colors': 'purple'}},
        {'id': 'luis', 'name': 'Luis', 'gender': 'hombre', 'age': 13,
         'role': 'amigo',
         'appearance': {'silhouette': 'short silhouette',
                        'clothing': 'teal hoodie',
                        'hair': 'black curly hair',
                        'accessory': 'yellow cap', 'colors': 'teal'}},
        {'id': 'marta', 'name': 'Marta', 'gender': 'mujer', 'age': 40,
         'role': 'vecina',
         'appearance': {'silhouette': 'tall silhouette',
                        'clothing': 'red jacket',
                        'hair': 'dark brown hair',
                        'accessory': 'round glasses', 'colors': 'red'}},
    ],
    'sections': [
        {'id': 'beat-1', 'heading': 'Intro',
         'narration': 'Tres amigos llegaron al parque.',
         'speaker': 'narrator',
         'charactersPresent': ['ana', 'luis', 'marta'],
         'speakingCharacter': []},
        {'id': 'beat-2', 'heading': 'Ana y Luis',
         'narration': 'Miren la llave. La abro yo.',
         'lines': [{'speaker': 'ana', 'text': 'Miren la llave.'},
                   {'speaker': 'luis', 'text': 'La abro yo.'}],
         'charactersPresent': ['ana', 'luis', 'marta'],
         'speakingCharacter': ['ana', 'luis']},
        {'id': 'beat-3', 'heading': 'Marta',
         'narration': 'Esperen, esa puerta es mía.',
         'speaker': 'marta',
         'charactersPresent': ['ana', 'luis', 'marta'],
         'speakingCharacter': 'marta'},
    ],
}

PROFILES = [
    {'id': 'narr', 'name': 'Narrador ES', 'language': 'Spanish',
     'gender': 'male', 'age': 'adult'},
    {'id': 'ana-v', 'name': 'Ana', 'language': 'Spanish',
     'gender': 'female', 'age': 'young'},
    {'id': 'luis-v', 'name': 'Luis', 'language': 'Spanish',
     'gender': 'male', 'age': 'young'},
    {'id': 'marta-v', 'name': 'Marta', 'language': 'Spanish',
     'gender': 'female', 'age': 'adult'},
]


class CharacterIdentityTests(unittest.TestCase):
    def test_narrator_plus_three_count_presence_and_voices(self):
        report = dialogue.validate_character_presence(copy.deepcopy(SCRIPT))
        self.assertEqual(report['characterCount'], 3)
        self.assertEqual(report['presentCharacterCount'], 3)
        self.assertTrue(report['narratorSeparate'])
        chars, _ = dialogue.validate_dialogue(copy.deepcopy(SCRIPT))
        self.assertEqual(len({c['appearance']['signature'] for c in chars}), 3)
        casting = voice_casting.cast_voices(
            [{'id': 'narrator', 'name': 'Narrador', 'role': 'narrator',
              'language': 'es'}] + chars,
            PROFILES, narrator_name='Narrador ES',
            default_language='es')
        by_id = {a['character_id']: a['profile_id']
                 for a in casting['assignments']}
        self.assertEqual(by_id['ana'], 'ana-v')
        self.assertEqual(by_id['luis'], 'luis-v')
        self.assertEqual(by_id['marta'], 'marta-v')
        self.assertEqual(len(set(by_id.values())), 4)

    def test_third_character_missing_from_render_blocked(self):
        bad = copy.deepcopy(SCRIPT)
        bad['sections'][2]['charactersPresent'] = ['ana', 'luis']
        with self.assertRaisesRegex(ValueError, 'Marta.*not in charactersPresent'):
            dialogue.validate_character_presence(bad)

    def test_film_scenes_third_missing_blocked(self):
        scenes = [
            {'beatId': 'beat-1', 'start': 0, 'end': 3,
             'charactersPresent': ['ana', 'luis', 'marta'],
             'speakingCharacter': []},
            {'beatId': 'beat-2', 'start': 3, 'end': 6,
             'charactersPresent': ['ana', 'luis'],
             'speakingCharacter': ['ana', 'luis']},
            {'beatId': 'beat-3', 'start': 6, 'end': 9,
             'charactersPresent': ['ana', 'luis'],
             'speakingCharacter': 'marta'},
        ]
        with self.assertRaisesRegex(ValueError, 'Marta'):
            dialogue.validate_character_presence(
                copy.deepcopy(SCRIPT), scenes)

    def test_count_gender_speaking_and_appearance_gates(self):
        bad = copy.deepcopy(SCRIPT); bad['characterCount'] = 2
        with self.assertRaisesRegex(ValueError, 'count mismatch'):
            dialogue.validate_dialogue(bad)
        bad = copy.deepcopy(SCRIPT); del bad['characters'][2]['gender']
        with self.assertRaisesRegex(ValueError, 'no declared gender'):
            dialogue.validate_dialogue(bad)
        bad = copy.deepcopy(SCRIPT)
        bad['sections'][2]['speakingCharacter'] = 'ana'
        with self.assertRaisesRegex(ValueError, 'does not match'):
            dialogue.validate_character_presence(bad)
        bad = copy.deepcopy(SCRIPT)
        bad['sections'][2]['characterAppearances'] = {
            'marta': {'clothing': 'teal hoodie'}}
        with self.assertRaisesRegex(ValueError, 'appearance differs'):
            dialogue.validate_character_presence(bad)

    def test_never_appears_and_unregistered_blocked(self):
        bad = copy.deepcopy(SCRIPT)
        for section in bad['sections']:
            section['charactersPresent'] = ['ana', 'luis']
        bad['sections'][2]['lines'] = [
            {'speaker': 'ana', 'text': 'Esperen.'}]
        bad['sections'][2].pop('speaker')
        bad['sections'][2]['speakingCharacter'] = 'ana'
        with self.assertRaisesRegex(ValueError, 'never appear|never speaks'):
            dialogue.validate_character_presence(bad)
        bad = copy.deepcopy(SCRIPT)
        bad['sections'][0]['charactersPresent'].append('ghost')
        with self.assertRaisesRegex(ValueError, 'unregistered'):
            dialogue.validate_character_presence(bad)

    def test_intake_asks_appearance_when_missing(self):
        plan = chat_queue.plan_intake({
            'topic': 'historia de tres amigos', 'orientation': 'vertical',
            'duration': '45 segundos', 'style': 'auto', 'language': 'es',
            'captions': 'burned', 'music_bed': 'auto',
            'characters': [{'id': 'ana', 'name': 'Ana',
                            'gender': 'mujer', 'age': 12}]})
        self.assertEqual(plan['nextQuestion']['step'], 'characters')
        self.assertIn('apariencia', plan['questions'][0])


if __name__ == '__main__':
    unittest.main()


class CameraDirectionTests(unittest.TestCase):
    SCENES = [
        {'beatId': 'beat-1', 'start': 0, 'end': 4,
         'charactersPresent': ['ana', 'luis', 'marta'],
         'speakingCharacter': [],
         'shot': {'type': 'wide', 'angle': 'eye-level',
                  'movement': 'pan', 'subject': ['ana', 'luis', 'marta']}},
        {'beatId': 'beat-2', 'start': 4, 'end': 8,
         'charactersPresent': ['ana', 'luis', 'marta'],
         'speakingCharacter': ['ana', 'luis'],
         'shots': [{'type': 'over-shoulder', 'angle': 'three-quarter',
                    'movement': 'push-in', 'subject': 'ana'},
                   {'type': 'reverse', 'angle': 'profile',
                    'movement': 'static', 'subject': 'luis'}]},
        {'beatId': 'beat-3', 'start': 8, 'end': 12,
         'charactersPresent': ['ana', 'luis', 'marta'],
         'speakingCharacter': 'marta',
         'shot': {'type': 'close-up', 'angle': 'low',
                  'movement': 'static', 'subject': 'marta'}},
    ]

    def test_shot_list_variety_dialogue_coverage(self):
        import camera_direction
        report = camera_direction.validate_camera_direction(
            'lemo:rubber-hose', copy.deepcopy(self.SCENES),
            copy.deepcopy(SCRIPT))
        self.assertTrue(report['applicable'])
        self.assertEqual([row['shot'] for row in report['scenes']],
                         ['wide/eye-level/pan',
                          'over-shoulder/three-quarter/zoom-in',
                          'close-up/low/static'])
        self.assertEqual(report['warnings'], [])

    def test_monotony_and_long_locked_scene_blocked(self):
        import camera_direction
        scenes = copy.deepcopy(self.SCENES)
        for scene in scenes:
            scene.pop('shots', None)
            scene['shot'] = {'type': 'medium', 'angle': 'eye-level',
                             'movement': 'static',
                             'subject': scene['charactersPresent']}
        with self.assertRaisesRegex(ValueError, 'Camera monotony'):
            camera_direction.validate_camera_direction(
                'lemo:rubber-hose', scenes)
        scenes = copy.deepcopy(self.SCENES[:1])
        scenes[0]['end'] = 25
        with self.assertRaisesRegex(ValueError, 'locked perspective'):
            camera_direction.validate_camera_direction(
                'lemo:rubber-hose', scenes, copy.deepcopy(SCRIPT))

    def test_diagram_style_exempt_and_missing_shot_blocked(self):
        import camera_direction
        # blueprint is a flat sheet by design: exempt. teardown was
        # misruled as exempt diagram; it is technical-3d with camera.
        report = camera_direction.validate_camera_direction(
            'lemo:blueprint', [{'beatId': 'beat-1'}], copy.deepcopy(SCRIPT))
        self.assertFalse(report['applicable'])
        self.assertTrue(camera_direction.needs_camera('lemo:teardown'))
        with self.assertRaisesRegex(ValueError, 'needs camera direction'):
            camera_direction.validate_camera_direction(
                'lemo:crayon-world', [{'beatId': 'beat-1'}],
                copy.deepcopy(SCRIPT))


class CaptionCalibrationTests(unittest.TestCase):
    def test_horizontal_captions_contained(self):
        import film_mode
        zone = film_mode.caption_safe_zone('horizontal')
        self.assertLessEqual(zone['fontSize'] / zone['height'], 0.045)
        self.assertEqual(zone['maxLines'], 2)
        self.assertLessEqual(zone['maxWidthPct'], 82)
        self.assertLessEqual(zone['assFontSize'], 10)
        caption_filter = film_mode.burned_caption_filter(
            'captions.srt', 'horizontal')
        self.assertIn('FontSize=10', caption_filter)
        self.assertNotIn('FontSize=22', caption_filter)
        vertical = film_mode.caption_safe_zone('vertical')
        self.assertEqual(vertical['maxLines'], 2)
        template = (ROOT / '.opencode/skills/viral-explainer-studio/engine'
                    '/src/renderer/template.html').read_text()
        self.assertIn('vertical?0.031:0.035', template)
        self.assertIn('lines.length<=2', template)
