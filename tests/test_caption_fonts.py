"""Caption font catalog, style mapping and selection logic."""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import caption_fonts  # noqa: E402


class CatalogTests(unittest.TestCase):
    def test_every_font_file_and_license_on_disk(self):
        for row in caption_fonts.fonts():
            font_file = caption_fonts.FONTS_DIR / row['file']
            self.assertTrue(font_file.is_file(), row['file'])
            self.assertGreater(font_file.stat().st_size, 10_000, row['file'])
            license_file = caption_fonts.FONTS_DIR / (Path(row['file']).stem + '-LICENSE.txt')
            self.assertTrue(license_file.is_file(), license_file.name)
        self.assertTrue((caption_fonts.FONTS_DIR / 'FONTS.md').is_file())

    def test_font_specs_complete_and_unique(self):
        ids = caption_fonts.font_ids()
        self.assertEqual(len(ids), len(set(ids)))
        self.assertGreaterEqual(len(ids), 10)
        for row in caption_fonts.fonts():
            for key in ('label', 'family', 'file', 'weight', 'sizeScale',
                        'letterSpacing', 'uppercase', 'outline', 'shadow', 'lineHeight'):
                self.assertIn(key, row, f"{row['id']}.{key}")
            self.assertTrue(0.7 <= row['sizeScale'] <= 1.5, row['id'])

    def test_mapping_covers_all_lemo_styles(self):
        lemo = SKILL / 'engine' / 'lemo'
        slugs = {p.name for p in lemo.iterdir() if p.is_dir() and p.name != 'shared'}
        mapped = caption_fonts.catalog()['styleFonts']
        self.assertEqual(set(mapped), slugs)
        self.assertEqual(len(slugs), 100)

    def test_every_mapped_font_exists(self):
        data = caption_fonts.catalog()
        known = set(caption_fonts.font_ids())
        for slug, font_id in data['styleFonts'].items():
            self.assertIn(font_id, known, slug)
        for style, font_id in data['builtinStyleFonts'].items():
            self.assertIn(font_id, known, style)
        self.assertIn(data['defaultFont'], known)


class SelectionTests(unittest.TestCase):
    def test_auto_follows_scene_style(self):
        by_style, used = caption_fonts.resolve(
            'auto', [{'visualStyle': 'lemo:pixel-rpg'}, {'visualStyle': 'lemo:chalkboard'}])
        self.assertEqual(by_style, {'lemo:pixel-rpg': 'pixel-retro',
                                    'lemo:chalkboard': 'handwritten-marker'})
        self.assertEqual(used, ['handwritten-marker', 'pixel-retro'])

    def test_manual_overrides_every_scene(self):
        by_style, used = caption_fonts.resolve(
            'serif-editorial', [{'visualStyle': 'lemo:pixel-rpg'}, {}])
        self.assertEqual(set(by_style.values()), {'serif-editorial'})
        self.assertEqual(used, ['serif-editorial'])

    def test_default_for_unknown_and_missing_styles(self):
        default = caption_fonts.catalog()['defaultFont']
        self.assertEqual(caption_fonts.font_for_style('lemo:not-a-style'), default)
        self.assertEqual(caption_fonts.font_for_style('something-else'), default)
        self.assertEqual(caption_fonts.font_for_style(None), default)
        by_style, _ = caption_fonts.resolve('auto', [])
        self.assertEqual(by_style, {'': default})

    def test_builtin_style_mapping(self):
        self.assertEqual(caption_fonts.font_for_style('hand-drawn'), 'handwritten-marker')
        self.assertEqual(caption_fonts.font_for_style('cinematic-documentary'), 'serif-editorial')

    def test_validate(self):
        self.assertEqual(caption_fonts.validate(None), 'auto')
        self.assertEqual(caption_fonts.validate(''), 'auto')
        self.assertEqual(caption_fonts.validate('auto'), 'auto')
        self.assertEqual(caption_fonts.validate('pixel-retro'), 'pixel-retro')
        for bad in ('comic-sans', 42, ['auto']):
            with self.assertRaises(ValueError):
                caption_fonts.validate(bad)

    def test_page_payload_embeds_only_used_fonts(self):
        css, cfg = caption_fonts.page_payload('auto', [{'visualStyle': 'lemo:watercolor'}])
        self.assertEqual(css.count('@font-face'), 1)
        self.assertIn('data:font/ttf;base64,', css)
        self.assertNotIn('http', css)
        self.assertEqual(cfg['default']['id'], 'elegant-script')
        self.assertEqual(cfg['byStyle']['lemo:watercolor']['id'], 'elegant-script')


class DashboardBriefTests(unittest.TestCase):
    def test_brief_caption_font(self):
        import dashboard
        base = {'topic': 'Why bridges hum', 'format': 'short-form',
                'style': 'auto', 'captions': 'burned'}
        self.assertEqual(dashboard.brief(base)[4], 'auto')
        self.assertEqual(dashboard.brief({**base, 'captionFont': 'typewriter'})[4], 'typewriter')
        with self.assertRaises(ValueError):
            dashboard.brief({**base, 'captionFont': 'comic-sans'})


if __name__ == '__main__':
    unittest.main()
