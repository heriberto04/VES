import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))
import film_mode  # noqa: E402

ILLUSTRATED = {'manga-panels', 'text-flash-cuts', 'comic-history'}


class FilmEnginesRegistryTests(unittest.TestCase):
    def test_original_sitcom_uses_the_bundled_guide(self):
        import agent_authoring
        import chat_queue
        import lemo_styles
        import visual_styles

        style = visual_styles.resolve_style('Comedia de barrio')
        self.assertEqual(style, 'lemo:barrio-sitcom')
        self.assertNotIn('barrio-sitcom', lemo_styles.read_json(lemo_styles.CATALOG))
        self.assertEqual(film_mode.film_style(style)['origin'], 'VES')
        brief = agent_authoring.film_requirements(style, orientation='vertical')
        self.assertTrue(brief['library']['ready'])
        self.assertEqual(set(brief['guides']), {'style'})
        self.assertTrue(Path(brief['guides']['style']).is_file())
        self.assertIn('createFilm(SCENES, cast)', ' '.join(brief['rules']))
        self.assertNotIn('DIRECTOR.md', ' '.join(brief['rules']))
        picks = chat_queue.recommend_styles(['comedia animada'], lang='es', seed='sitcom')
        self.assertIn('barrio-sitcom', [pick['slug'] for pick in picks])

    def test_manifest_covers_all_styles(self):
        rows = json.loads((SKILL / 'templates' / 'film-engines.json')
                          .read_text(encoding='utf-8'))['styles']
        self.assertEqual(len(rows), 100)
        self.assertEqual(ILLUSTRATED, {r['slug'] for r in rows if r['status'] == 'illustrated'})

    def test_image_generator_styles_available_in_film(self):
        catalog = json.loads((SKILL / 'templates' / 'lemo-catalog.json')
                             .read_text(encoding='utf-8'))
        self.assertEqual(len(catalog), 99)
        self.assertTrue(ILLUSTRATED <= set(catalog))
        for slug in ILLUSTRATED:
            self.assertTrue((SKILL / 'engine' / 'lemo' / slug).exists())
            self.assertTrue((SKILL / 'dashboard' / 'previews'
                              / f'{slug}.jpg').exists())

    def test_verified_styles_have_vendor_and_credit(self):
        for style, entry in film_mode.FILM_STYLES.items():
            self.assertTrue(entry['vendor'].is_dir(), style)
            self.assertTrue(entry['credit'], style)
            self.assertEqual(entry['fps'], 24)

    def test_film_status_distinguishes_illustrated_styles(self):
        rows = json.loads((SKILL / 'templates' / 'film-engines.json')
                          .read_text(encoding='utf-8'))['styles']
        self.assertEqual({r['status'] for r in rows}, {'verified', 'illustrated'})
        self.assertEqual(len(film_mode.FILM_STYLES), 100)
        for slug in ('halftone-dossier', 'vintage-collage',
                     'colored-pencil'):
            self.assertEqual(
                film_mode.check_job('film', f'lemo:{slug}', 'long-form'),
                'film', slug)

    def test_material_note_is_honest(self):
        note = film_mode.film_note('lemo:caption-news')
        self.assertIn('material', note)

    def test_shared_film_core_present_once(self):
        shared = SKILL / 'engine' / 'shared-film'
        for rel in ('lib.js', 'three-post.js', 'crt.js',
                    'three/three.module.js', 'three/LICENSE',
                    'fonts/OFL.md'):
            self.assertTrue((shared / rel).is_file(), rel)


if __name__ == '__main__':
    unittest.main()
