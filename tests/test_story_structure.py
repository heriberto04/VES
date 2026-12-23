"""Story bible incorporation: beat map in brief, soft warnings only."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))
sys.path.insert(0, str(ROOT / 'tests'))

import agent_authoring  # noqa: E402
import dashboard  # noqa: E402
import story_structure  # noqa: E402
from test_agent_authoring import fixture_script  # noqa: E402


def good_script():
    lines = [
        'Your coast floods, then drains, then floods again.',
        'Why does the water keep returning?',
        'The Moon pulls the nearest ocean.',
        'That pull raises a bulge.',
        'Far side water lags behind Earth.',
        'Another bulge forms over there.',
        'Earth spins through both bulges daily.',
        'Your shore passes each bulge in turn.',
        'So high tide keeps returning.',
        'That steady rhythm shapes every coastline you know.',
    ]
    sections = [{'id': f'beat-{i}', 'heading': f'Beat {i}',
                 'narration': line, 'objective': line}
                for i, line in enumerate(lines, 1)]
    return {'sections': sections,
            'retention': {'promise': 'Two tides explained',
                          'hook': lines[0], 'firstValue': lines[2],
                          'payoff': lines[8]}}


class StoryStructureTests(unittest.TestCase):
    def test_beat_map_scales_by_duration_percentage(self):
        # Legacy formats default to 45 s / 7 min on the duration scale.
        short = story_structure.beat_map('short-form')
        long = story_structure.beat_map('long-form')
        self.assertEqual([r['percent'] for r in short],
                         ['0-5%', '5-15%', '15-35%', '35-55%',
                          '55-75%', '75-90%', '90-100%'])
        self.assertIn('124', short[-1]['words'])   # 45s: 92-124 words
        self.assertIn('1159', long[-1]['words'])   # 420s: 857-1159
        self.assertIn('Payoff', long[5]['block'])
        req = story_structure.structure_requirements('long-form')
        self.assertEqual(req['durationSeconds'], 420)
        self.assertEqual(req['targetWords'], 1008)
        self.assertTrue(any('2.4 words/second' in line
                            for line in req['delivery']))
        # Same percentages at 10 s and 30 min.
        tiny = story_structure.beat_map(duration_seconds=10)
        huge = story_structure.beat_map(duration_seconds=1800)
        self.assertEqual([r['percent'] for r in tiny],
                         [r['percent'] for r in huge])
        self.assertIn('28', tiny[-1]['words'])
        self.assertIn('4968', huge[-1]['words'])
        self.assertIn('~1620-1800s', huge[-1]['seconds'])

    def test_duration_plan_table(self):
        table = {10: (24, [20, 28], 1), 45: (108, [92, 124], 5),
                 180: (432, [367, 497], 20),
                 420: (1008, [857, 1159], 47),
                 1800: (4320, [3672, 4968], 200)}
        for seconds, (words, word_range, beats) in table.items():
            plan = story_structure.duration_plan(seconds)
            self.assertEqual(plan['targetWords'], words, seconds)
            self.assertEqual(plan['wordRange'], word_range, seconds)
            self.assertEqual(plan['targetBeats'], beats, seconds)
        self.assertEqual(story_structure.duration_class(90), 'short')
        self.assertEqual(story_structure.duration_class(91), 'long')
        for bad in (9, 1801):
            with self.assertRaises(ValueError):
                story_structure.normalize_duration(bad)

    def test_brief_contains_beat_map_and_delivery(self):
        with tempfile.TemporaryDirectory() as tmp:
            projects = Path(tmp) / 'projects'
            queue = dashboard.Queue(projects)
            queue.add({'topic': 'Why tides rise twice',
                       'format': 'long-form', 'style': 'lemo:crayon-world',
                       'captions': 'burned', 'mode': 'fast'})
            job = queue.listing()[0]
            project = projects / job['project']
            brief = json.loads((project / 'authoring' / 'brief.json')
                               .read_text(encoding='utf-8'))
            structure = brief['script']['storyStructure']
            self.assertEqual(len(structure['beatMap']), 7)
            self.assertTrue(any('story-structure.md' in p
                                for p in brief['playbooks']))
            md = (project / 'authoring' / 'AUTHORING.md').read_text(
                encoding='utf-8')
            self.assertIn('Story structure — beat map', md)
            self.assertIn('75-90%', md)
            self.assertIn('857-1159', md)
            self.assertIn('420s', md)
            self.assertNotIn('900-1100', md)

    def test_good_script_has_no_warnings(self):
        self.assertEqual(
            story_structure.script_warnings(good_script(), 'short-form'),
            [])

    def test_bad_script_warns_without_raising(self):
        long_sentence = ' '.join(['word'] * 90) + '.'
        script = {'sections': [
            {'id': 'beat-1', 'heading': 'Intro',
             'narration': 'Welcome, in this video we will slowly explore '
                          'one two three four five six seven eight nine '
                          'ten eleven twelve things? Really? Truly? '
                          'Honestly? ' + long_sentence,
             'objective': 'intro'},
            {'id': 'beat-2', 'heading': 'End', 'narration': 'Subscribe now.',
             'objective': 'end'}],
            'retention': {'promise': 'p', 'hook': 'Welcome, in this video',
                          'firstValue': 'one two three',
                          'payoff': 'Welcome, in this video'}}
        warnings = story_structure.script_warnings(script, 'short-form')
        joined = ' '.join(warnings)
        self.assertIn('preamble', joined)
        self.assertIn('sentences average', joined)
        self.assertIn('numbers per minute', joined)
        self.assertIn('payoff lands', joined)

    def test_warnings_never_block_validation_and_reach_card_and_brief(self):
        with tempfile.TemporaryDirectory() as tmp:
            projects = Path(tmp) / 'projects'
            queue = dashboard.Queue(projects)
            job_id = queue.add(
                {'topic': 'Why most coasts get two high tides per day',
                 'format': 'short-form', 'style': 'lemo:crayon-world',
                 'captions': 'burned', 'mode': 'fast'})
            job, _brief = agent_authoring.claim_job(projects, job_id)
            project = projects / job['project']
            (project / 'writing').mkdir(parents=True, exist_ok=True)
            (project / 'writing' / 'script.json').write_text(
                json.dumps(fixture_script()), encoding='utf-8')
            _job, script, _board = agent_authoring.validate_job(
                projects, job_id)  # must not raise despite warnings
            self.assertTrue(script['storyWarnings'])
            saved = json.loads((project / 'authoring' /
                                'story-warnings.json').read_text(
                                    encoding='utf-8'))
            self.assertEqual(saved['warnings'], script['storyWarnings'])
            brief = json.loads((project / 'authoring' / 'brief.json')
                               .read_text(encoding='utf-8'))
            self.assertEqual(brief['warnings'], script['storyWarnings'])
            md = (project / 'authoring' / 'AUTHORING.md').read_text(
                encoding='utf-8')
            self.assertIn('Story-structure warnings', md)
            listing = queue.listing()[0]
            self.assertEqual(listing['storyWarnings'],
                             script['storyWarnings'])


if __name__ == '__main__':
    unittest.main()
