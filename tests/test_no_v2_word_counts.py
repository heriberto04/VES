"""No-v2 regressions: word validation and produce preflight catch a script
that would fail QA duration BEFORE any narration/render spend, and tell the
agent to fix the same job/project instead of creating a v2 copy."""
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
                'model': {'variant': variant, 'note': 'Two bulges, one Earth',
                          'elements': [
                              {'kind': 'wave', 'at': [42, 62], 'size': 44,
                               'tone': 'deep', 'label': 'High tide'},
                              {'kind': 'moon', 'at': [78, 26], 'size': 24,
                               'tone': 'soft', 'label': 'Moon'}]},
            },
        })
    narration = ' '.join(s['narration'] for s in sections)
    return {
        'title': 'Why Most Coasts Get Two High Tides Per Day',
        'format': 'long-form', 'language': 'English',
        'targetAudience': 'Curious general audience',
        'hook': sections[0]['narration'], 'narration': narration,
        'sections': sections, 'sources': [],
        'estimatedDurationSec': total_words / 2.45,
        'retention': {'promise': 'Why two high tides',
                      'hook': sections[0]['narration'],
                      'firstValue': sections[1]['narration'],
                      'payoff': sections[-1]['narration']},
        'publish': {'title': 'Why Most Coasts Get Two High Tides a Day',
                    'description': 'Two ocean bulges explain two high tides.',
                    'tags': ['high tides', 'moon tides']},
    }


def validate(script):
    with tempfile.TemporaryDirectory() as tmp:
        project = Path(tmp)
        (project / 'writing').mkdir()
        (project / 'writing' / 'script.json').write_text(
            json.dumps(script), encoding='utf-8')
        job = {'topic': 'Why most coasts get two high tides per day',
               'format': 'long-form', 'style': 'lemo:crayon-world',
               'captions': 'burned'}
        return dashboard_production.validate_authored_job(project, job)


class WordCountValidationTests(unittest.TestCase):
    def test_651_word_long_form_bounces_with_same_job_message(self):
        # The exact first-video failure: 651 words rendered 268 s, QA 300-900.
        with self.assertRaises(dashboard_production.NeedsPreparation) as ctx:
            validate(long_script(651))
        message = str(ctx.exception)
        self.assertIn('651 words', message)
        self.assertIn('900-1100', message)
        self.assertIn('add at least 249', message)
        self.assertIn('same job', message)
        self.assertIn('-v2', message)

    def test_950_word_long_form_passes_validation(self):
        script, storyboard = validate(long_script(950))
        self.assertEqual(len(script['narration'].split()), 950)
        self.assertTrue(storyboard['scenes'])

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
    def test_651_words_fails_before_render(self):
        script = long_script(651)
        error = produce.duration_preflight(
            script, 'long-form', produce.script_text(script))
        self.assertIsNotNone(error)
        self.assertIn('651 words', error)
        self.assertIn('300-900', error)
        self.assertIn('same job', error)

    def test_in_range_scripts_pass(self):
        for words in (789, 950, 1100):
            script = long_script(words)
            self.assertIsNone(produce.duration_preflight(
                script, 'long-form', produce.script_text(script)), words)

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
