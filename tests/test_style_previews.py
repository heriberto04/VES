import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))
import style_previews  # noqa: E402

BLOB = 'https://github.com/heriberto04/VES/blob/main/'
RAW = 'https://raw.githubusercontent.com/heriberto04/VES/main/'


def catalog_slugs():
    rows = json.loads((SKILL / 'templates' / 'film-engines.json')
                      .read_text())['styles']
    return [r['slug'] for r in rows]


class StylePreviewsTests(unittest.TestCase):
    def test_all_100_catalog_styles_have_a_photo(self):
        slugs = catalog_slugs()
        self.assertEqual(len(slugs), 100)
        previews = style_previews.all_style_previews()
        self.assertEqual(sorted(previews), sorted(slugs))
        for slug in slugs:
            entry = previews[slug]
            photo = ROOT / entry['path']
            self.assertTrue(photo.is_file(), slug)
            self.assertGreater(photo.stat().st_size, 3000, slug)
            self.assertEqual(photo.suffix, '.jpg', slug)
            self.assertTrue(entry['label'], slug)

    def test_urls_are_well_formed_github_links(self):
        entries = list(style_previews.all_style_previews().values())
        entries.append(style_previews.contact_sheet())
        for entry in entries:
            self.assertEqual(entry['url'], BLOB + entry['path'])
            self.assertEqual(entry['rawUrl'], RAW + entry['path'])
            self.assertNotIn(' ', entry['url'])
            self.assertNotIn('\\', entry['path'])

    def test_contact_sheet_exists_and_covers_named_styles(self):
        sheet = style_previews.contact_sheet()
        self.assertEqual(sheet['path'],
                         'docs/images/styles-contact-sheet.jpg')
        self.assertTrue((ROOT / sheet['path']).is_file())
        for slug in ('halftone-dossier', 'vintage-collage',
                     'colored-pencil'):
            self.assertIsNotNone(style_previews.style_preview(slug), slug)

    def test_unknown_slug_returns_none(self):
        self.assertIsNone(style_previews.style_preview('no-such-style'))


if __name__ == '__main__':
    unittest.main()
