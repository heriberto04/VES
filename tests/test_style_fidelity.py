"""Style fidelity matrix (100 styles) + brief/QA validation bounces.

One authored row per verified Film style (material, composition,
camera, motion, typography, colour, do-not, components, transition),
generated into docs/style-fidelity-matrix.md. Validation bounces on
style mixing, saturation over the style cap, missing transition and
absent subject. Renderers and the recommender are out of scope.
"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import scene_briefs  # noqa: E402
import style_fidelity as sf  # noqa: E402

BRIEF = {
    'beat': 'the mouse at work', 'setting': 'dark board',
    'foreground': 'wireless mouse drawn large in chalk strokes',
    'midground': 'label arrows', 'background': 'smudged board',
    'action': 'the mouse is labelled part by part',
    'motion': 'chalk draws each label on cue',
    'portrait': 'mouse centred, captions below',
    'landscape': 'mouse left, labels right',
    'continuity': 'same board next scene',
    'assumptions': 'no neon tubes, no pixel sprite',
}


def scene(**overrides):
    base = {'id': 's1', 'subject': 'wireless mouse',
            'transition': 'erase',
            'palette': ['#223322', '#f5f0dc', '#8a8f7a'],
            'visualBrief': dict(BRIEF)}
    base.update(overrides)
    return base


def codes(report):
    return [e['code'] for e in report['errors']]


class MatrixCoverageTests(unittest.TestCase):
    def test_100_styles_match_film_engines_exactly(self):
        catalog = json.loads(
            (SKILL / 'templates' / 'film-engines.json')
            .read_text(encoding='utf-8'))['styles']
        self.assertEqual(len(catalog), 100)
        self.assertEqual({s['slug'] for s in catalog}, set(sf.ROWS))

    def test_every_row_complete_and_specific(self):
        rows = sf.all_rows()
        self.assertEqual(len(rows), 100)
        for row in rows:
            for field in sf.FIELDS:
                self.assertTrue(row[field].strip(),
                                f"{row['slug']}.{field} empty")
            self.assertTrue(0 < row['saturationCap'] <= 1, row['slug'])
            self.assertTrue(row['transitions'], row['slug'])
            self.assertTrue(row['signatureTerms'], row['slug'])
            self.assertTrue(row['label'] and row['category'],
                            row['slug'])
        # Rows are authored per style, not one template repeated.
        self.assertGreaterEqual(
            len({r['material'] for r in rows}), 90)
        self.assertGreaterEqual(
            len({r['composition'] for r in rows}), 90)
        self.assertGreaterEqual(len({r['avoid'] for r in rows}), 90)

    def test_matrix_doc_generated_and_in_sync(self):
        doc = (ROOT / 'docs' / 'style-fidelity-matrix.md') \
            .read_text(encoding='utf-8')
        self.assertEqual(doc, sf.render_matrix())
        self.assertEqual(doc.count('\n### `'), 100)
        for label in ('Material', 'Composition', 'Camera', 'Motion',
                      'Typography', 'Colour', 'Do not', 'Components',
                      'Transition', 'Machine checks'):
            self.assertIn(f'**{label}:**', doc)
        self.assertIn('No upstream', doc)
        self.assertIn('STYLE.md text is reproduced', doc)

    def test_every_style_accepts_its_own_signature(self):
        # A brief staged in the style's own material, with subject,
        # muted palette and an allowed transition, never bounces:
        # catches lexicon self-foreign false positives across all 100.
        for row in sf.all_rows():
            brief = dict(BRIEF)
            brief['foreground'] = (
                f"wireless mouse staged with {row['signatureTerms'][0]}")
            report = sf.validate_scene_fidelity(row['slug'], {
                'id': 's1', 'subject': 'wireless mouse',
                'transition': row['transitions'][0],
                'palette': ['#404040', '#e8e2d4'],
                'visualBrief': brief})
            self.assertTrue(report['ok'],
                            f"{row['slug']}: {report['errors']}")


class BounceTests(unittest.TestCase):
    def test_good_chalkboard_brief_passes(self):
        report = sf.validate_scene_fidelity('lemo:chalkboard', scene())
        self.assertTrue(report['ok'], report['errors'])

    def test_style_mixing_foreign_material(self):
        brief = dict(BRIEF, foreground='wireless mouse under neon tubes')
        report = sf.validate_scene_fidelity(
            'chalkboard', scene(visualBrief=brief))
        self.assertIn('style-mixing', codes(report))
        self.assertIn('neon-tubes', report['errors'][0]['detail'])

    def test_style_mixing_spanish_term(self):
        brief = dict(BRIEF,
                     foreground='ratón con tubos de neón y la mouse')
        report = sf.validate_scene_fidelity(
            'chalkboard', scene(visualBrief=brief))
        self.assertIn('style-mixing', codes(report))

    def test_negated_and_assumptions_do_not_mix(self):
        brief = dict(BRIEF, foreground=(
            'wireless mouse in chalk strokes, no neon tubes anywhere'))
        report = sf.validate_scene_fidelity(
            'chalkboard', scene(visualBrief=brief))
        self.assertTrue(report['ok'], report['errors'])

    def test_subject_topic_noun_is_not_mixing(self):
        # Explaining watercolour on a chalkboard is legitimate.
        brief = dict(BRIEF, foreground=(
            'wireless mouse beside a watercolor painting sketch'))
        report = sf.validate_scene_fidelity(
            'chalkboard', scene(visualBrief=brief))
        self.assertTrue(report['ok'], report['errors'])

    def test_declared_style_mismatch_mixes(self):
        report = sf.validate_scene_fidelity(
            'chalkboard', scene(style='lemo:neon-tubes'))
        self.assertIn('style-mixing', codes(report))

    def test_foreign_transition_mixes(self):
        report = sf.validate_scene_fidelity(
            'chalkboard', scene(transition='glitch'))
        self.assertIn('style-mixing', codes(report))

    def test_saturation_palette_bounce_and_pop_art_pass(self):
        palette = ['#ff0000', '#00cc00', '#0044ff', '#111111', '#ffffff']
        report = sf.validate_scene_fidelity(
            'chalkboard', scene(palette=palette))
        self.assertIn('saturation', codes(report))
        pop = sf.validate_scene_fidelity('pop-art', {
            'id': 's1', 'subject': 'wireless mouse',
            'transition': 'pop', 'palette': palette,
            'visualBrief': dict(
                BRIEF, foreground='wireless mouse in ben-day dots')})
        self.assertTrue(pop['ok'], pop['errors'])

    def test_saturation_wording_bounces_muted_style(self):
        brief = dict(BRIEF, foreground=(
            'wireless mouse in oversaturated colour'))
        report = sf.validate_scene_fidelity(
            'newsreel', scene(visualBrief=brief, transition='cut'))
        self.assertIn('saturation', codes(report))

    def test_single_accent_warns_not_bounces(self):
        report = sf.validate_scene_fidelity('chalkboard', scene(
            palette=['#223322', '#f5f0dc', '#e8e2d4', '#8a8f7a',
                     '#d8d2c4', '#4a4f45', '#c9c2b2', '#eeeeee', '#333333', '#ff2200']))
        self.assertTrue(report['ok'], report['errors'])
        self.assertTrue(report['warnings'])

    def test_missing_transition_and_final_exempt(self):
        report = sf.validate_scene_fidelity(
            'chalkboard', scene(transition=None))
        self.assertIn('missing-transition', codes(report))
        report = sf.validate_scene_fidelity(
            'chalkboard', scene(transition='none'))
        self.assertIn('missing-transition', codes(report))
        two = sf.validate_scenes_fidelity('chalkboard', [
            scene(), scene(id='s2', transition=None)])
        self.assertTrue(two['ok'], two['errors'])
        one = sf.validate_scenes_fidelity(
            'chalkboard', [scene(transition=None)])
        self.assertTrue(one['ok'], one['errors'])  # only scene = final

    def test_subject_absent_undeclared(self):
        report = sf.validate_scene_fidelity(
            'chalkboard', scene(subject=None))
        self.assertIn('subject-absent', codes(report))

    def test_subject_absent_declared_but_not_drawn(self):
        report = sf.validate_scene_fidelity(
            'chalkboard', scene(subject='battery'))
        self.assertIn('subject-absent', codes(report))
        self.assertIn('battery', report['errors'][-1]['detail'])

    def test_subject_in_components_and_spanish_accents(self):
        report = sf.validate_scene_fidelity('teardown', {
            'id': 's1', 'subject': 'batería', 'transition': 'rise',
            'visualBrief': dict(BRIEF, foreground='exploded view'),
            'styleScene': {'components': [
                {'id': 'battery', 'label': 'Batería', 'kind': 'battery',
                 'highlight': True}]}})
        self.assertNotIn('subject-absent', codes(report))

    def test_highlighted_component_counts_as_subject(self):
        report = sf.validate_scene_fidelity('teardown', {
            'id': 's1', 'transition': 'rise',
            'visualBrief': dict(BRIEF, foreground='exploded view'),
            'components': [{'id': 'scroll-wheel',
                            'label': 'Scroll wheel',
                            'kind': 'scroll-wheel', 'highlight': True}]})
        self.assertNotIn('subject-absent', codes(report))

    def test_unknown_style_raises(self):
        with self.assertRaises(sf.StyleFidelityError):
            sf.validate_scene_fidelity('lemo:not-a-style', scene())

    def test_assert_fidelity_names_codes_and_fixes(self):
        report = sf.validate_scene_fidelity(
            'chalkboard', scene(transition=None, subject='battery'))
        with self.assertRaises(sf.StyleFidelityError) as ctx:
            sf.assert_fidelity(report)
        self.assertIn('[missing-transition]', str(ctx.exception))
        self.assertIn('[subject-absent]', str(ctx.exception))
        self.assertIn('Fix:', str(ctx.exception))


class IntegrationTests(unittest.TestCase):
    def test_validate_brief_with_style_bounces(self):
        with self.assertRaises(ValueError) as ctx:
            scene_briefs.validate_brief(
                dict(BRIEF, foreground='mouse under neon tubes'),
                style='lemo:chalkboard', subject='mouse',
                transition='erase')
        self.assertIn('style-mixing', str(ctx.exception))

    def test_validate_brief_legacy_without_style_unchanged(self):
        brief = dict(BRIEF)
        self.assertIs(scene_briefs.validate_brief(brief), brief)

    def test_make_prompt_carries_fidelity_row(self):
        script = {'title': 't', 'format': 'short-form',
                  'narration': 'n', 'sections': [], 'sources': [],
                  'uncertainties': []}
        prompt = scene_briefs.make_prompt(
            script, [{'id': 's1', 'narration': 'the mouse'}], 0,
            style='lemo:chalkboard')
        self.assertEqual(prompt['styleFidelity']['slug'], 'chalkboard')
        self.assertIn('erase', prompt['styleFidelity']['transitions'])
        plain = scene_briefs.make_prompt(
            script, [{'id': 's1', 'narration': 'the mouse'}], 0)
        self.assertNotIn('styleFidelity', plain)

    def _project(self, tmp, style, scenes):
        project = Path(tmp)
        (project / 'authoring').mkdir(parents=True)
        (project / 'direction').mkdir(parents=True)
        (project / 'authoring' / 'brief.json').write_text(
            json.dumps({'style': style}), encoding='utf-8')
        (project / 'direction' / 'storyboard.short.json').write_text(
            json.dumps({'scenes': scenes}), encoding='utf-8')
        return project

    def test_qa_report_fails_bad_scenes(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = self._project(tmp, 'lemo:chalkboard', [
                scene(), scene(id='s2', subject='battery',
                               transition=None)])
            report = sf.qa_report_for_project(project)
            self.assertEqual(report['status'], 'fail')
            self.assertIn('subject-absent', codes(report))

    def test_qa_report_warns_legacy_without_metadata(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = self._project(tmp, 'lemo:chalkboard',
                                    [{'id': 's1', 'beatId': 's1'}])
            report = sf.qa_report_for_project(project)
            self.assertEqual(report['status'], 'warn')
            self.assertTrue(report['ok'])

    def test_qa_report_none_for_non_film_style(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = self._project(tmp, 'cinematic-documentary',
                                    [scene()])
            self.assertIsNone(sf.qa_report_for_project(project))

    def test_frame_saturation_qa(self):
        try:
            from PIL import Image
        except ImportError:
            self.skipTest('Pillow unavailable')
        with tempfile.TemporaryDirectory() as tmp:
            red = Path(tmp) / 'red.png'
            grey = Path(tmp) / 'grey.png'
            Image.new('RGB', (64, 64), (255, 0, 0)).save(red)
            Image.new('RGB', (64, 64), (110, 112, 108)).save(grey)
            bad = sf.validate_frame_fidelity('chalkboard', red)
            self.assertIn('saturation', codes(bad))
            good = sf.validate_frame_fidelity('chalkboard', grey)
            self.assertTrue(good['ok'], good['errors'])

    def _documents(self, transition='erase'):
        script = {'title': 'Mouse', 'format': 'short-form',
                  'language': 'English', 'targetAudience': 'all',
                  'estimatedDurationSec': 10, 'hook': 'h',
                  'narration': 'the mouse works',
                  'sections': [{'id': 's1', 'heading': 'Mouse',
                                'objective': 'explain',
                                'narration': 'the mouse works'}],
                  'sources': []}
        scenes = []
        for i in (1, 2):
            scenes.append({
                'id': f's{i}', 'sectionId': 's1',
                'narration': 'the mouse' if i == 1 else 'works',
                'durationSec': 2, 'purpose': 'p',
                'visualDescription': 'mouse', 'visualElements': [],
                'animation': {}, 'camera': {}, 'composition': {},
                'transition': 'fade',
                **({'transitionToNext': transition} if i == 1 else {}),
                'palette': ['#223322', '#f5f0dc'],
                'visualContext': {
                    'scriptEvidence': 'the mouse' if i == 1 else 'works',
                    'setting': 'board', 'subject': 'wireless mouse',
                    'action': 'labelled', 'background': 'board'},
                'visualBrief': dict(BRIEF)})
        board = {'projectName': 'x', 'format': 'short-form',
                 'style': {}, 'scenes': scenes}
        return script, board

    def test_validate_documents_bounces_with_style(self):
        # agent_authoring validate / chat_queue resume reach
        # validate_documents(style=...) -> validate_brief(style=,
        # subject=, palette=, transition=): real fidelity bounce.
        import produce
        script, board = self._documents(transition=None)
        del board['scenes'][0]['transitionToNext']
        with self.assertRaises(ValueError) as ctx:
            produce.validate_documents(
                script, board, 'short-form', style='lemo:chalkboard')
        self.assertIn('missing-transition', str(ctx.exception))
        script, board = self._documents(transition='iris')
        with self.assertRaises(ValueError) as ctx:
            produce.validate_documents(
                script, board, 'short-form', style='lemo:chalkboard')
        self.assertIn('style-mixing', str(ctx.exception))

    def test_validate_documents_passes_declared_and_legacy(self):
        import produce
        script, board = self._documents()
        produce.validate_documents(
            script, board, 'short-form', style='lemo:chalkboard')
        # Legacy/prepared callers (style=None) unchanged even
        # without declarations.
        del board['scenes'][0]['transitionToNext']
        produce.validate_documents(script, board, 'short-form')

    def test_brief_asks_for_fidelity_declarations(self):
        import agent_authoring
        board = agent_authoring.storyboard_requirements(
            'short-form', 'lemo:chalkboard')
        self.assertEqual(board['styleFidelity']['slug'], 'chalkboard')
        self.assertIn('transitionToNext',
                      board['styleSceneShape'])
        self.assertTrue(any('transitionToNext' in rule
                            for rule in board['rules']))
        film = agent_authoring.film_requirements('lemo:chalkboard')
        self.assertEqual(film['styleFidelity']['slug'], 'chalkboard')
        self.assertTrue(any('transitionToNext' in rule
                            for rule in film['contract']))

    def test_pip_contract_is_flocked_pips_not_inset(self):
        import lemo_contracts
        contract = lemo_contracts.STYLE_CONTRACTS['lemo:pip-simulation']
        text = json.dumps(contract).lower()
        self.assertIn('flocked pip', text)
        self.assertIn('paper lab board', text)
        self.assertNotIn('smaller inset', text)
        row = sf.fidelity_row('pip-simulation')
        self.assertIn('flocked pip', row['material'].lower())
        self.assertNotIn('picture-in-picture',
                         row['material'].lower())

    def test_hardcore_section_vs_teardown_distinction(self):
        row = sf.fidelity_row('hardcore-info')
        self.assertIn('A-A', row['composition'])
        self.assertIn('registered to the section',
                      row['composition'])
        self.assertIn('dark studio', row['avoid'].lower())
        teardown = sf.fidelity_row('teardown')
        self.assertIn('dark graphite studio',
                      teardown['color'].lower())
        import agent_authoring
        rules = ' '.join(agent_authoring.STYLE_LOCK_RULES)
        self.assertIn('A-A', rules)
        self.assertIn('floating PBR plates', rules)

    def test_cli_check_matrix(self):
        self.assertEqual(sf.main(
            ['--check-matrix',
             str(ROOT / 'docs' / 'style-fidelity-matrix.md')]), 0)


if __name__ == '__main__':
    unittest.main()
