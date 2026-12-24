"""Semantic components: named parts are drawn and labelled, not symbolised.

Regression for the mouse Teardown/Hardcore failure, where a gear labelled
"Mechanism" and a bolt labelled "Battery" stood in for the real parts.
The contract lives in lemo_contracts, is published in the authoring brief,
and is enforced by dashboard_production validation (prepared packages
exempt from the named-part demand).
"""
import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import agent_authoring  # noqa: E402
import dashboard_production  # noqa: E402
from lemo_contracts import (  # noqa: E402
    COMPONENT_FIELDS, MOUSE_COMPONENT_EXAMPLE, detect_key_components,
    semantic_component_contract, validate_semantic_components)

MOUSE_NARRATION = (
    'The scroll wheel turns an encoder while the optical sensor reads '
    'the desk, and the battery feeds the circuit board.')
PLATE_MODEL = {'note': 'Taken apart, in order', 'elements': [
    {'kind': 'document', 'at': [50, 50], 'size': 52, 'tone': 'main',
     'label': 'Exploded view'}]}
GEAR_MODEL = {'note': 'Taken apart, in order', 'elements': [
    {'kind': 'gear', 'at': [50, 50], 'size': 44, 'tone': 'accent',
     'label': 'Mechanism'}]}


def mouse_components(*ids):
    return [copy.deepcopy(item) for item in MOUSE_COMPONENT_EXAMPLE
            if not ids or item['id'] in ids]


class DetectionTests(unittest.TestCase):
    def test_detects_mouse_parts_english(self):
        found = detect_key_components(MOUSE_NARRATION)
        self.assertEqual(
            [item['id'] for item in found],
            ['scroll-wheel', 'encoder', 'optical-sensor', 'battery',
             'circuit-board'])

    def test_detects_mouse_parts_spanish(self):
        found = detect_key_components(
            'La rueda de desplazamiento gira el codificador, el sensor '
            'óptico lee el escritorio y la batería alimenta la placa de '
            'circuito bajo la carcasa.')
        self.assertEqual(
            [item['id'] for item in found],
            ['scroll-wheel', 'encoder', 'optical-sensor', 'battery',
             'circuit-board', 'shell'])

    def test_longest_alias_consumes_span(self):
        # "scroll wheel" is not also a plain wheel; "left button" is not
        # also a plain button; "optical sensor" is not also a sensor.
        found = detect_key_components(
            'The left button and right button flank the scroll wheel '
            'above the optical sensor.')
        self.assertEqual(
            [item['id'] for item in found],
            ['left-button', 'right-button', 'scroll-wheel',
             'optical-sensor'])

    def test_plurals_english_and_spanish(self):
        found = detect_key_components(
            'Batteries, gears and switches; baterías, engranajes, '
            'botones y sensores.')
        self.assertEqual(
            {item['id'] for item in found},
            {'battery', 'gear', 'switch', 'button', 'sensor'})

    def test_no_false_positives_on_ordinary_narration(self):
        self.assertEqual(detect_key_components(
            'Most coasts get two high tides because the Moon pulls the '
            'ocean. In spring the timing shifts, and you can switch '
            'your walk to the far side of the panel discussion.'), [])


class ContractValidationTests(unittest.TestCase):
    def test_mouse_example_is_complete_and_valid(self):
        components, warnings = validate_semantic_components(
            mouse_components(), narration=MOUSE_NARRATION, model=PLATE_MODEL)
        self.assertEqual(warnings, [])
        self.assertEqual(
            [item['id'] for item in components],
            ['top-shell', 'left-button', 'right-button', 'scroll-wheel',
             'click-switch', 'encoder', 'circuit-board', 'optical-sensor',
             'battery', 'usb-receiver'])
        for item in components:
            self.assertEqual(set(item), set(COMPONENT_FIELDS))

    def test_spanish_labels_satisfy_spanish_narration(self):
        components = [
            {'id': 'rueda', 'label': 'Rueda de desplazamiento',
             'kind': 'scroll-wheel', 'x': 50, 'y': 32, 'scale': 0.7,
             'layer': 5, 'highlight': True},
            {'id': 'sensor', 'label': 'Sensor óptico',
             'kind': 'optical-sensor', 'x': 50, 'y': 66, 'scale': 0.6,
             'layer': 3, 'highlight': False},
        ]
        _normalized, warnings = validate_semantic_components(
            components,
            narration='La rueda de desplazamiento y el sensor óptico '
                      'trabajan juntos.')
        self.assertEqual(warnings, [])

    def test_missing_named_components_block_with_names(self):
        with self.assertRaises(ValueError) as caught:
            validate_semantic_components(
                mouse_components('scroll-wheel', 'battery'),
                narration=MOUSE_NARRATION, model=PLATE_MODEL)
        message = str(caught.exception)
        self.assertIn('encoder', message)
        self.assertIn('optical-sensor', message)
        self.assertIn('circuit-board', message)

    def test_no_components_blocks_and_calls_out_generic_symbol(self):
        with self.assertRaises(ValueError) as caught:
            validate_semantic_components(
                None, narration=MOUSE_NARRATION, model=GEAR_MODEL)
        message = str(caught.exception)
        self.assertIn('scroll-wheel', message)
        self.assertIn('generic "gear" symbol', message)

    def test_generic_component_kind_blocks(self):
        components = mouse_components('battery')
        components[0]['kind'] = 'bolt'
        with self.assertRaises(ValueError) as caught:
            validate_semantic_components(
                components, narration='The battery feeds the board.')
        self.assertIn('generic symbol kind "bolt"', str(caught.exception))

    def test_real_gear_may_use_gear_kind(self):
        components = [{'id': 'drive-gear', 'label': 'Drive gear',
                       'kind': 'gear', 'x': 50, 'y': 50, 'scale': 1,
                       'layer': 2, 'highlight': True}]
        _normalized, warnings = validate_semantic_components(
            components, narration='The gear turns once per click.')
        self.assertEqual(warnings, [])
        # Shaft named but undrawn blocks, even with a real gear drawn.
        with self.assertRaises(ValueError) as caught:
            validate_semantic_components(
                components, narration='The gear turns the shaft.')
        self.assertIn('shaft', str(caught.exception))

    def test_malformed_components_block(self):
        base = mouse_components('scroll-wheel')
        cases = []
        extra = copy.deepcopy(base)
        extra[0]['tone'] = 'main'
        cases.append(extra)
        missing = copy.deepcopy(base)
        del missing[0]['label']
        cases.append(missing)
        blank_label = copy.deepcopy(base)
        blank_label[0]['label'] = '  '
        cases.append(blank_label)
        bad_scale = copy.deepcopy(base)
        bad_scale[0]['scale'] = 9
        cases.append(bad_scale)
        bad_layer = copy.deepcopy(base)
        bad_layer[0]['layer'] = True
        cases.append(bad_layer)
        bad_highlight = copy.deepcopy(base)
        bad_highlight[0]['highlight'] = 1
        cases.append(bad_highlight)
        off_stage = copy.deepcopy(base)
        off_stage[0]['x'] = 140
        cases.append(off_stage)
        duplicate = base + copy.deepcopy(base)
        cases.append(duplicate)
        for components in cases:
            with self.assertRaises(ValueError, msg=str(components)):
                validate_semantic_components(
                    components, narration='The scroll wheel turns.')

    def test_generic_central_symbol_warns_next_to_valid_components(self):
        _normalized, warnings = validate_semantic_components(
            mouse_components(), narration=MOUSE_NARRATION, model=GEAR_MODEL)
        self.assertTrue(any('generic "gear" symbol' in warning
                            for warning in warnings))

    def test_generic_central_symbol_warns_without_named_parts(self):
        normalized, warnings = validate_semantic_components(
            None, narration='The idea grows until it fills the room.',
            model={'elements': [{'kind': 'circle', 'at': [50, 50],
                                 'size': 48, 'tone': 'main'}]})
        self.assertIsNone(normalized)
        self.assertTrue(any('generic "circle" symbol' in warning
                            for warning in warnings))

    def test_no_named_parts_no_components_passes_clean(self):
        normalized, warnings = validate_semantic_components(
            None,
            narration='Earth rotates through both ocean bulges daily.',
            model=PLATE_MODEL)
        self.assertIsNone(normalized)
        self.assertEqual(warnings, [])

    def test_highlight_misuse_warns(self):
        components = mouse_components('scroll-wheel', 'battery')
        for item in components:
            item['highlight'] = False
        _normalized, warnings = validate_semantic_components(
            components,
            narration='The scroll wheel spins; the battery feeds it.')
        self.assertTrue(any('highlight' in warning for warning in warnings))

    def test_prepared_exempt_from_demand_not_from_shape(self):
        normalized, warnings = validate_semantic_components(
            None, narration=MOUSE_NARRATION, model=GEAR_MODEL,
            required=False)
        self.assertIsNone(normalized)
        self.assertEqual(warnings, [])
        malformed = mouse_components('battery')
        malformed[0]['scale'] = 'big'
        with self.assertRaises(ValueError):
            validate_semantic_components(
                malformed, narration=MOUSE_NARRATION, required=False)


class BriefTests(unittest.TestCase):
    def test_contract_shape_and_mouse_example(self):
        contract = semantic_component_contract()
        self.assertEqual(set(contract['fields']), set(COMPONENT_FIELDS))
        self.assertEqual(contract['exampleComponents'],
                         MOUSE_COMPONENT_EXAMPLE)
        self.assertTrue(any('generic symbol' in rule
                            for rule in contract['rules']))

    def test_brief_publishes_contract_for_teardown_and_hardcore(self):
        for style in ('lemo:teardown', 'lemo:hardcore-info'):
            board = agent_authoring.storyboard_requirements(
                'short-form', style)
            self.assertIn('components', board, style)
            self.assertIn('components', board['styleSceneShape'], style)
            ids = [item['id']
                   for item in board['components']['exampleComponents']]
            self.assertIn('scroll-wheel', ids, style)
            self.assertIn('optical-sensor', ids, style)
            self.assertTrue(any('styleScene.components[]' in rule
                                for rule in board['rules']), style)

    def test_data_styles_exempt_from_contract(self):
        for style in ('lemo:dataviz', 'lemo:caption-news',
                      'lemo:spreadsheet'):
            board = agent_authoring.storyboard_requirements(
                'short-form', style)
            self.assertNotIn('components', board, style)
        storyboard = {'scenes': [{
            'id': 'scene-001',
            'narration': 'Battery prices fell as the motor market grew.',
            'lemo': {'style': 'lemo:dataviz'}}]}
        self.assertEqual(
            dashboard_production.validate_storyboard_components(
                storyboard), [])

    def test_written_brief_carries_contract_and_example(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp)
            job = {'id': 'job-1', 'topic': 'How a computer mouse works',
                   'format': 'short-form', 'style': 'lemo:teardown',
                   'captions': 'burned'}
            brief = agent_authoring.write_brief(project, job)
            on_disk = json.loads(
                (project / 'authoring' / 'brief.json').read_text(
                    encoding='utf-8'))
            self.assertEqual(on_disk['storyboard']['components'],
                             brief['storyboard']['components'])
            md = (project / 'authoring' / 'AUTHORING.md').read_text(
                encoding='utf-8')
            self.assertIn('styleScene.components[]', md)
            self.assertIn('"id": "scroll-wheel"', md)
            self.assertIn('"label": "Optical sensor"', md)
            self.assertIn('highlight', md)


MOUSE_BEATS = [
    ('Inside the mouse',
     'Open a wireless mouse and the top shell lifts away from the '
     'parts doing the real work underneath it.',
     ['top-shell']),
    ('Two buttons, one wheel',
     'The left button and right button flank the scroll wheel, the '
     'three controls your fingers touch all day long.',
     ['left-button', 'right-button', 'scroll-wheel']),
    ('Clicks become signals',
     'A click switch snaps shut under each finger, while the encoder '
     'counts every notch as it turns slowly past.',
     ['click-switch', 'encoder']),
    ('Seeing the desk',
     'The optical sensor photographs the desk thousands of times '
     'every second to track how far you moved.',
     ['optical-sensor']),
    ('The board ties it together',
     'Everything solders to one circuit board, and the battery feeds '
     'power to the whole assembly for months.',
     ['circuit-board', 'battery']),
    ('Nothing dragging behind',
     'A tiny USB receiver in your laptop hears the mouse, so nothing '
     'drags across the desk while you work all day.',
     ['usb-receiver']),
]


def mouse_script(components=True, generic=False):
    sections = []
    for index, (heading, narration, ids) in enumerate(MOUSE_BEATS, 1):
        scene = {
            'title': heading, 'setting': 'Exploded mouse on a workbench',
            'subject': 'Wireless mouse parts',
            'action': 'Layers float apart in order',
            'background': 'Plain teardown plate',
            'palette': ['#3a3f46', '#d8dbe0', '#b5533c'],
            'transitionToNext': 'rise',
            'model': copy.deepcopy(GEAR_MODEL if generic else PLATE_MODEL),
        }
        if components:
            scene['components'] = mouse_components(*ids)
            for item in scene['components']:
                item['highlight'] = item['id'] == ids[0]
        sections.append({
            'id': f'beat-{index}', 'heading': heading,
            'narration': narration, 'objective': heading,
            'styleScene': scene,
        })
    narration = ' '.join(beat[1] for beat in MOUSE_BEATS)
    return {
        'title': 'How a Computer Mouse Works', 'format': 'short-form',
        'language': 'English', 'targetAudience': 'Curious general audience',
        'hook': MOUSE_BEATS[0][1], 'narration': narration,
        'sections': sections, 'sources': [],
        'estimatedDurationSec': len(narration.split()) / 2.5,
        'retention': {'promise': 'See every part inside a mouse',
                      'hook': MOUSE_BEATS[0][1],
                      'firstValue': MOUSE_BEATS[1][1],
                      'payoff': MOUSE_BEATS[-1][1]},
        'publish': {'title': 'How a Computer Mouse Works Inside',
                    'description': 'A teardown of a wireless mouse: '
                                   'buttons, scroll wheel, optical '
                                   'sensor, circuit board and battery.',
                    'tags': ['how a mouse works', 'mouse teardown']},
    }


def validate_mouse(script):
    with tempfile.TemporaryDirectory() as tmp:
        project = Path(tmp)
        (project / 'writing').mkdir()
        (project / 'writing' / 'script.json').write_text(
            json.dumps(script), encoding='utf-8')
        job = {'topic': 'How a computer mouse works',
               'format': 'short-form', 'style': 'lemo:teardown',
               'captions': 'burned'}
        return dashboard_production.validate_authored_job(project, job)


class ProductionValidationTests(unittest.TestCase):
    def test_mouse_teardown_with_components_validates_and_propagates(self):
        _script, storyboard = validate_mouse(mouse_script())
        self.assertEqual(len(storyboard['scenes']), len(MOUSE_BEATS))
        for scene, (_heading, _narration, ids) in zip(
                storyboard['scenes'], MOUSE_BEATS):
            self.assertEqual(
                [item['id'] for item in scene['components']], ids)
            self.assertNotIn('components', scene['lemo'])

    def test_mouse_teardown_without_components_blocks(self):
        with self.assertRaises(
                dashboard_production.NeedsPreparation) as caught:
            validate_mouse(mouse_script(components=False))
        message = str(caught.exception)
        self.assertIn('beat-1', message)
        self.assertIn('shell', message)
        self.assertIn('styleScene.components[]', message)

    def test_generic_symbol_scene_blocks(self):
        with self.assertRaises(
                dashboard_production.NeedsPreparation) as caught:
            validate_mouse(mouse_script(components=False, generic=True))
        self.assertIn('generic "gear" symbol', str(caught.exception))

    def test_storyboard_file_components_checked(self):
        storyboard = {'scenes': [{
            'id': 'scene-001', 'narration': MOUSE_NARRATION,
            'lemo': {'style': 'lemo:teardown', **copy.deepcopy(GEAR_MODEL)},
        }]}
        with self.assertRaises(dashboard_production.NeedsPreparation):
            dashboard_production.validate_storyboard_components(storyboard)
        storyboard['scenes'][0]['components'] = mouse_components()
        warnings = dashboard_production.validate_storyboard_components(
            storyboard)
        self.assertTrue(any('generic "gear" symbol' in warning
                            for warning in warnings))
        # Prepared packages keep validating without components.
        bare = {'scenes': [{'id': 'scene-001',
                            'narration': MOUSE_NARRATION,
                            'lemo': copy.deepcopy(GEAR_MODEL)}]}
        self.assertEqual(
            dashboard_production.validate_storyboard_components(
                bare, prepared=True), [])


if __name__ == '__main__':
    unittest.main()
