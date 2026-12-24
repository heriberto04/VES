"""No-v2 regressions: word/beat validation scales by durationSeconds
(10 s-30 min, either orientation) and the produce preflight catches a
script that would miss its target/QA duration BEFORE any
narration/render spend, telling the agent to fix the same job/project
instead of creating a v2 copy."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import dashboard_production  # noqa: E402
import produce  # noqa: E402
from lemo_direction import validate_model  # noqa: E402


def long_script(total_words, variant='coast'):
    """Authored long-form script with an exact word count, crayon scenes."""
    per = 25
    sections, remaining = [], total_words
    index = 0
    while remaining > 0:
        index += 1
        count = min(per, remaining)
        remaining -= count
        narration = ' '.join([f'beat{index}'] + ['tide'] * (count - 1)) + '.'
        sections.append({
            'id': f'beat-{index}', 'heading': f'Beat {index}',
            'narration': narration, 'objective': 'Show the tide',
            'styleScene': {
                'title': f'Beat {index}', 'setting': 'Crayon coast',
                'subject': 'Ocean bulge', 'action': 'Water rises',
                'background': 'Scribbled sky over the sea',
                'palette': ['#7fb2d9', '#f2e3b3', '#88b06a'],
                'transitionToNext': 'push',
                'model': {'variant': variant, 'note': 'Two bulges, one Earth',
                          'elements': [
                              {'kind': 'wave', 'at': [42, 62], 'size': 44,
                               'tone': 'deep', 'label': 'High tide'},
                              {'kind': 'moon', 'at': [78, 26], 'size': 24,
                               'tone': 'soft', 'label': 'Moon'}]},
            },
        })
    narration = ' '.join(s['narration'] for s in sections)
    if len(sections) == 1:
        words = narration.split()
        third = max(1, len(words) // 3)
        retention = {'promise': 'Why two high tides',
                     'hook': ' '.join(words[:third]),
                     'firstValue': ' '.join(words[third:2 * third]),
                     'payoff': ' '.join(words[2 * third:])}
        hook = retention['hook']
    else:
        retention = {'promise': 'Why two high tides',
                     'hook': sections[0]['narration'],
                     'firstValue': sections[1]['narration'],
                     'payoff': sections[-1]['narration']}
        hook = sections[0]['narration']
    return {
        'title': 'Why Most Coasts Get Two High Tides Per Day',
        'format': 'long-form', 'language': 'English',
        'targetAudience': 'Curious general audience',
        'hook': hook, 'narration': narration,
        'sections': sections, 'sources': [],
        'estimatedDurationSec': total_words / 2.4,
        'retention': retention,
        'publish': {'title': 'Why Most Coasts Get Two High Tides a Day',
                    'description': 'Two ocean bulges explain two high tides.',
                    'tags': ['high tides', 'moon tides']},
    }


def validate(script, job_overrides=None):
    with tempfile.TemporaryDirectory() as tmp:
        project = Path(tmp)
        (project / 'writing').mkdir()
        (project / 'writing' / 'script.json').write_text(
            json.dumps(script), encoding='utf-8')
        job = {'topic': 'Why most coasts get two high tides per day',
               'format': 'long-form', 'style': 'lemo:crayon-world',
               'captions': 'burned', 'orientation': 'horizontal',
               'durationSeconds': 420, 'language': 'en'}
        job.update(job_overrides or {})
        return dashboard_production.validate_authored_job(project, job)


class WordCountValidationTests(unittest.TestCase):
    def test_651_words_bounces_for_420s_target_same_job(self):
        # 651 words is ~271 s: valid duration in general, wrong for a
        # 420 s (7 min) target of 857-1159 words.
        with self.assertRaises(dashboard_production.NeedsPreparation) as ctx:
            validate(long_script(651))
        message = str(ctx.exception)
        self.assertIn('651 words', message)
        self.assertIn('420s', message)
        self.assertIn('857-1159', message)
        self.assertNotIn('900-1100', message)
        self.assertIn('add at least 206', message)
        self.assertIn('same job', message)
        self.assertIn('-v2', message)

    def test_950_word_420s_passes_validation(self):
        script, storyboard = validate(long_script(950))
        self.assertEqual(len(script['narration'].split()), 950)
        self.assertEqual(script['durationSeconds'], 420)
        self.assertTrue(storyboard['scenes'])

    def test_10s_vertical_script_is_valid(self):
        script = long_script(24)
        script['format'] = 'short-form'
        validated, storyboard = validate(
            script, {'format': 'short-form', 'orientation': 'vertical',
                     'durationSeconds': 10, 'language': 'es'})
        self.assertEqual(validated['durationSeconds'], 10)
        self.assertEqual(validated['orientation'], 'vertical')
        self.assertTrue(storyboard['scenes'])

    def test_beat_count_scales_with_duration(self):
        # 950 words in 38 beats fits 420 s; the same script aimed at
        # 180 s fails on words first, and a word-fitting 180 s script
        # crammed into too few beats fails on beats.
        script = long_script(432)
        script['sections'] = script['sections'][:4]
        narration = ' '.join(s['narration'] for s in script['sections'])
        # Pad beat 1 narration to keep the word count at target.
        missing = 432 - len(narration.split())
        script['sections'][0]['narration'] += ' ' + ' '.join(
            ['tide'] * missing)
        script['narration'] = ' '.join(
            s['narration'] for s in script['sections'])
        script['retention']['hook'] = script['sections'][0]['narration']
        script['hook'] = script['sections'][0]['narration']
        script['retention']['firstValue'] = \
            script['sections'][1]['narration']
        script['retention']['payoff'] = script['sections'][-1]['narration']
        with self.assertRaises(dashboard_production.NeedsPreparation) as ctx:
            validate(script, {'durationSeconds': 180})
        self.assertIn('beats', str(ctx.exception))
        self.assertIn('180s', str(ctx.exception))

    def test_30min_plan_is_valid(self):
        import agent_authoring
        import story_structure
        plan = story_structure.duration_plan(1800)
        self.assertEqual(plan['targetWords'], 4320)
        self.assertEqual(plan['targetBeats'], 200)
        req = agent_authoring.script_requirements(
            'Tides', 'long-form', 'lemo:crayon-world',
            duration_seconds=1800, orientation='horizontal',
            language='en')
        self.assertEqual(req['durationSeconds'], 1800)
        self.assertIn('3672-4968', req['words'])
        self.assertIn('200', req['beats'])
        req10 = agent_authoring.script_requirements(
            'Tides', 'short-form', 'lemo:crayon-world',
            duration_seconds=10, orientation='vertical', language='es')
        self.assertEqual(req10['language'], 'Spanish')
        self.assertIn('19-25', req10['words'])  # es 2.2 w/s

    def test_crayon_variant_valid_and_invalid(self):
        model = {'style': 'lemo:crayon-world', 'variant': 'coast',
                 'note': 'Two bulges',
                 'elements': [{'kind': 'wave', 'at': [42, 62], 'size': 44,
                               'tone': 'deep', 'label': 'High tide'}]}
        validate_model('lemo:crayon-world', model)  # must not raise
        with self.assertRaises(ValueError):
            validate_model('lemo:crayon-world', {**model, 'variant': 'volcano-land'})
        # Old storyboards without a variant default to landscape and pass.
        legacy = {k: v for k, v in model.items() if k != 'variant'}
        validate_model('lemo:crayon-world', legacy)


class ProducePreflightTests(unittest.TestCase):
    def test_651_words_fails_for_420s_target_before_render(self):
        script = long_script(651)
        error = produce.duration_preflight(
            script, 'long-form', produce.script_text(script),
            duration_seconds=420)
        self.assertIsNotNone(error)
        self.assertIn('651 words', error)
        self.assertIn('857-1159', error)
        self.assertNotIn('300-900', error)
        self.assertIn('same job', error)
        # Without a target, ~271 s is inside QA 10-1800 and passes.
        self.assertIsNone(produce.duration_preflight(
            script, 'long-form', produce.script_text(script)))

    def test_in_range_scripts_pass(self):
        for words in (950, 1008, 1100):
            script = long_script(words)
            self.assertIsNone(produce.duration_preflight(
                script, 'long-form', produce.script_text(script),
                duration_seconds=420), words)

    def test_qa_range_is_10_to_1800_any_orientation(self):
        for words, fmt in ((24, 'short-form'), (72, 'long-form'),
                           (4320, 'long-form'), (1440, 'short-form')):
            script = long_script(words)
            self.assertIsNone(produce.duration_preflight(
                script, fmt, produce.script_text(script)), words)
        script = long_script(21)  # ~9 s: below QA floor
        error = produce.duration_preflight(
            script, 'short-form', produce.script_text(script))
        self.assertIsNotNone(error)
        self.assertIn('10-1800', error)

    def test_prepared_packages_are_exempt(self):
        # Shade long-form is 620 words and cells short-form 78: both below
        # the authored floors, both must keep working as shipped.
        shade = dashboard_production.prepared_script(
            dashboard_production.SHADE, 'long-form', 'lemo:urban-sketch')
        self.assertIsNone(produce.duration_preflight(
            shade, 'long-form', produce.script_text(shade)))
        cells = dashboard_production.prepared_script(
            dashboard_production.CELLS, 'short-form', 'cinematic-documentary')
        self.assertIsNone(produce.duration_preflight(
            cells, 'short-form', produce.script_text(cells)))


if __name__ == '__main__':
    unittest.main()
