"""SEO publish title: parsing, slug, fallback, persistence, dashboard payload."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

from publish_metadata import (clean_title, ensure_publish, normalize_publish,
                              read_publish, slugify)


class PublishMetadataTests(unittest.TestCase):
    def test_authored_title_description_tags(self):
        meta = normalize_publish(
            {'title': 'Why Solar Panels Still Work on Cloudy Days',
             'description': 'Solar panels on cloudy days still generate power.',
             'tags': ['solar panels cloudy day', '#SolarPower', 'solar panels cloudy day']},
            'ignored topic')
        self.assertEqual(meta['title'], 'Why Solar Panels Still Work on Cloudy Days')
        self.assertEqual(meta['filename'], 'why-solar-panels-still-work-on-cloudy-days.mp4')
        self.assertEqual(meta['tags'], ['solar panels cloudy day', 'SolarPower'])

    def test_missing_publish_falls_back_to_script_title_then_topic(self):
        script = {'title': 'The Daylight a Roof Can Still See', 'hook': 'A thick cloud hides the Sun.'}
        meta = normalize_publish(None, 'Why Solar Panels Still Work on Cloudy Days', script)
        self.assertEqual(meta['title'], 'The Daylight a Roof Can Still See')
        self.assertEqual(meta['description'], 'A thick cloud hides the Sun.')
        meta = normalize_publish({'title': '  '}, 'why trees grow')
        self.assertEqual(meta['title'], 'Why trees grow')
        self.assertEqual(normalize_publish('garbage', '')['title'], 'Untitled Video')

    def test_title_cleaning_caps_and_length(self):
        self.assertEqual(clean_title('  "WHY SOLAR PANELS WORK." '), 'Why Solar Panels Work')
        long = clean_title('word ' * 40)
        self.assertLessEqual(len(long), 100)

    def test_slug_accents_and_punctuation(self):
        self.assertEqual(slugify('¿Por qué el cielo es azul? ¡Míralo!'),
                         'por-que-el-cielo-es-azul-miralo')
        self.assertEqual(slugify('!!!'), 'video')

    def test_ensure_publish_writes_json_and_named_copy(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp)
            (project / 'writing').mkdir()
            (project / 'output').mkdir()
            script = {'title': 'Poetic Title',
                      'publish': {'title': 'Why Solar Panels Still Work on Cloudy Days',
                                  'description': 'Desc', 'tags': ['solar']}}
            (project / 'writing' / 'script.json').write_text(json.dumps(script), encoding='utf-8')
            (project / 'output' / 'final-short-form.mp4').write_bytes(b'video-bytes')
            meta = ensure_publish(project, 'topic', 'short-form')
            named = project / 'output' / 'why-solar-panels-still-work-on-cloudy-days.mp4'
            self.assertEqual(named.read_bytes(), b'video-bytes')
            saved = json.loads((project / 'output' / 'publish.json').read_text(encoding='utf-8'))
            self.assertEqual(saved['title'], meta['title'])
            # Re-running is idempotent and read_publish serves the dashboard.
            ensure_publish(project, 'topic', 'short-form')
            self.assertEqual(read_publish(project, 'topic')['filename'], named.name)

    def test_read_publish_none_before_script(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertIsNone(read_publish(Path(tmp), 'topic'))

    def test_prepared_clouds_topic_has_seo_title(self):
        import dashboard_production
        script = dashboard_production.prepared_script(
            'Why Solar Panels Still Work on Cloudy Days', 'short-form', 'lemo:urban-sketch')
        self.assertEqual(script['publish']['title'],
                         'Why Solar Panels Still Work on Cloudy Days')
        self.assertLessEqual(len(script['publish']['title']), 60)
        self.assertTrue(script['publish']['tags'])

    def test_dashboard_listing_includes_publish(self):
        import dashboard
        with tempfile.TemporaryDirectory() as tmp:
            queue = dashboard.Queue(Path(tmp) / 'projects')
            job_id = queue.add({'topic': 'Why Solar Panels Still Work on Cloudy Days',
                                'format': 'short-form', 'style': 'lemo:urban-sketch',
                                'captions': 'burned'})
            job = queue.listing()[0]
            self.assertEqual(job['id'], job_id)
            self.assertIsNone(job['publish'])  # no script yet
            project = queue.projects / job['project']
            (project / 'writing').mkdir(parents=True)
            (project / 'writing' / 'script.json').write_text(json.dumps(
                {'title': 'Poetic', 'publish': {'title': 'SEO Title Here', 'tags': ['x']}}),
                encoding='utf-8')
            self.assertEqual(queue.listing()[0]['publish']['title'], 'SEO Title Here')


if __name__ == '__main__':
    unittest.main()
