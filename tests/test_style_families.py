"""Style family audit (2026-12-24).

Heriberto suspected some styles were in the wrong families. Catalog
categories match upstream opuscar for all 99; the rules were wrong:
dimensional styles inside exempt categories (teardown/hardcore-info/
assembly in Line Diagrams) were briefed as flat diagrams. These tests
pin the rule-family overrides and cross-registry consistency.
"""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import camera_direction  # noqa: E402
import style_families  # noqa: E402


class FamilyAuditTests(unittest.TestCase):
    def test_all_99_classified(self):
        rows = style_families.all_families()
        self.assertEqual(len(rows), 99)
        for row in rows:
            self.assertTrue(row['category'], row)
            self.assertTrue(row['ruleFamily'], row)
            self.assertTrue(row['reason'], row)

    def test_catalog_and_film_categories_agree(self):
        catalog = json.loads(
            (SKILL / 'templates' / 'lemo-catalog.json').read_text('utf-8'))
        film = {row['slug']: row for row in json.loads(
            (SKILL / 'templates' / 'film-engines.json')
            .read_text('utf-8'))['styles']}
        self.assertEqual(set(catalog), set(film))
        for slug, entry in catalog.items():
            self.assertEqual(entry['category'], film[slug]['category'],
                             slug)

    def test_technical_3d_reclassified_with_camera(self):
        for slug in ('teardown', 'hardcore-info',
                     'assembly-line-diagram'):
            record = style_families.family(slug)
            self.assertEqual(record['category'], 'Line Diagrams')
            self.assertEqual(record['ruleFamily'], 'technical-3d')
            self.assertTrue(record['camera'], slug)
            self.assertTrue(record['true3d'], slug)
            self.assertTrue(camera_direction.needs_camera(
                f'lemo:{slug}'), slug)
            grammar = camera_direction.camera_grammar(f'lemo:{slug}')
            self.assertTrue(grammar['applicable'], slug)

    def test_confirmed_flat_styles_stay_exempt(self):
        for slug in ('blueprint', 'instruction-manual', 'pen-plotter',
                     'circuit-board'):
            record = style_families.family(slug)
            self.assertFalse(record['camera'], slug)
            self.assertFalse(record['true3d'], slug)
            self.assertFalse(camera_direction.needs_camera(
                f'lemo:{slug}'), slug)

    def test_dimensional_overrides_have_camera(self):
        for slug in ('precise-mechanism', 'iso-infographic',
                     'data-physical', 'white-model', 'map-explainer',
                     'lidar-survey', 'microscope', 'hologram-hud'):
            self.assertTrue(style_families.needs_camera(slug), slug)

    def test_audit_doc_generated_and_current(self):
        doc = (ROOT / 'docs' / 'style-family-audit.md').read_text('utf-8')
        self.assertEqual(doc, style_families.render_audit())
        self.assertIn('teardown', doc)
        self.assertIn('technical-3d', doc)


if __name__ == '__main__':
    unittest.main()


class DimensionAuditTests(unittest.TestCase):
    def test_every_style_has_dimension(self):
        for row in style_families.all_families():
            self.assertIn(row['dimension'], ('2d', '2.5d', 'full-3d'))
            self.assertTrue(row['dimensionReason'], row)

    def test_full_3d_styles_require_volume(self):
        full = {r['slug'] for r in style_families.all_families()
                if r['dimension'] == 'full-3d'}
        for slug in ('teardown', 'hardcore-info',
                     'assembly-line-diagram', 'precise-mechanism',
                     'brick-toy', 'paper-popup', 'lowpoly-island',
                     'glass-product', 'data-physical', 'white-model',
                     'map-explainer', 'lidar-survey', 'backrooms'):
            self.assertIn(slug, full)
            self.assertTrue(style_families.is_true3d(slug), slug)
        for slug in ('blueprint', 'circuit-board', 'rubber-hose',
                     'chalkboard'):
            self.assertNotIn(slug, full)
