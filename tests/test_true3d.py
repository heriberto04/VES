"""True-3D technical styles (2026-12-24).

Heriberto rejected the software-2.5D teardown: watch anatomy wrong
(hands under the dial) and parts that were flat plates, not full 3D
elements. teardown / hardcore-info / assembly-line-diagram now render
with vendored Three.js WebGL (shared/three-classic.js +
shared/true3d.js): volumetric geometry, PBR materials, shadows,
perspective camera. Unknown/flat component kinds bounce.
"""
import json
import re
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
ENGINE = SKILL / 'engine' / 'lemo'
SHARED = ENGINE / 'shared'
sys.path.insert(0, str(SKILL / 'scripts'))

import lemo_styles  # noqa: E402
from lemo_contracts import (  # noqa: E402
    TECH3D_COMPONENT_KINDS, TRUE3D_STYLES, WATCH_LAYER_ORDER,
    validate_semantic_components)

TRUE3D_SLUGS = ('teardown', 'hardcore-info', 'assembly-line-diagram')


def watch_components(hands_layer=2, dial_layer=3):
    rows = [
        ('crystal', 'Cristal', 0), ('bezel', 'Bisel', 1),
        ('hands', 'Agujas', hands_layer), ('dial', 'Esfera', dial_layer),
        ('movement', 'Movimiento', 4), ('case', 'Caja', 5),
    ]
    return [{'id': kind, 'label': label, 'kind': kind, 'x': 50, 'y': 50,
             'scale': 1.0, 'layer': layer, 'highlight': kind == 'hands'}
            for kind, label, layer in rows]


class ThreeClassicSyncTests(unittest.TestCase):
    def test_classic_bundle_matches_vendored_module(self):
        module = (SKILL / 'engine' / 'shared-film' / 'three'
                  / 'three.module.js').read_text('utf-8')
        classic = (SHARED / 'three-classic.js').read_text('utf-8')
        exports = re.search(r'export\s*\{([^}]*)\}\s*;?\s*$', module)
        self.assertIsNotNone(exports, 'vendored module export list')
        names = [n.strip() for n in exports.group(1).split(',')
                 if n.strip()]
        self.assertGreater(len(names), 400)
        for name in names:
            self.assertIn(name, classic)
        self.assertIn('window.THREE = {', classic)
        self.assertIn("REVISION = '170'", classic)
        self.assertIn('@license', classic)


class True3dAdapterTests(unittest.TestCase):
    def test_adapters_declare_true3d_and_fingerprint_valid(self):
        for slug in TRUE3D_SLUGS:
            with self.subTest(style=slug):
                row = json.loads(
                    (ENGINE / slug / 'adapter.json').read_text('utf-8'))
                self.assertIn('shared/three-classic.js',
                              row['dependencies'])
                self.assertIn('shared/true3d.js', row['dependencies'])
                self.assertNotIn('vendor/tech3d.js', row['dependencies'])
                self.assertFalse(
                    (ENGINE / slug / 'vendor' / 'tech3d.js').exists(),
                    'software-2.5D engine must not ship in true-3D style')
                renderer = (ENGINE / slug / 'renderer.js').read_text('utf-8')
                self.assertIn('VESTrue3D', renderer)
                self.assertNotIn('VESTech3D', renderer)
                _row, _source, fingerprint = lemo_styles.adapter(
                    f'lemo:{slug}')
                self.assertEqual(fingerprint, row['validatedModuleSha256'])

    def test_label_sizes_legible(self):
        engine = (SHARED / 'true3d.js').read_text('utf-8')
        self.assertIn('nameSize = Math.max(19, u * .036)', engine)
        self.assertIn('specSize = Math.max(15, u * .0255)', engine)

    def test_watch_layer_order_contract(self):
        self.assertEqual(
            WATCH_LAYER_ORDER,
            ('crystal', 'bezel', 'hands', 'dial', 'movement',
             'gear-train', 'escapement', 'balance-wheel', 'mainspring',
             'case'))
        self.assertLess(WATCH_LAYER_ORDER.index('hands'),
                        WATCH_LAYER_ORDER.index('dial'))


class True3dValidationTests(unittest.TestCase):
    def test_correct_watch_passes(self):
        normalized, _warnings = validate_semantic_components(
            watch_components(), narration='las agujas sobre la esfera',
            required=True, style='lemo:teardown')
        self.assertEqual(len(normalized), 6)

    def test_hands_under_dial_bounces(self):
        with self.assertRaisesRegex(ValueError, 'watch anatomy order'):
            validate_semantic_components(
                watch_components(hands_layer=3, dial_layer=2),
                required=True, style='lemo:teardown')

    def test_unknown_flat_kind_bounces(self):
        components = watch_components()
        components[0] = dict(components[0], kind='flat-plate')
        with self.assertRaisesRegex(ValueError, 'no full-3D builder'):
            validate_semantic_components(
                components, required=True, style='lemo:hardcore-info')

    def test_missing_components_bounce_for_teardown(self):
        with self.assertRaisesRegex(ValueError, 'true-3D style'):
            validate_semantic_components(
                None, narration='un reloj', required=True,
                style='lemo:teardown')

    def test_true3d_styles_registry(self):
        self.assertEqual(TRUE3D_STYLES, frozenset(
            f'lemo:{slug}' for slug in TRUE3D_SLUGS))


NODE_BUILDERS = r"""
const fs = require('fs');
const path = require('path');
const SHARED = process.argv[2];
global.window = global;
global.document = {
  createElement: () => ({
    width: 0, height: 0,
    getContext: () => new Proxy({}, {
      get: (t, k) => {
        if (k === 'createRadialGradient' || k === 'createLinearGradient')
          return () => ({addColorStop(){}});
        if (k === 'measureText') return () => ({width: 10});
        return () => {};
      },
      set: () => true,
    }),
  }),
};
eval(fs.readFileSync(path.join(SHARED, 'three-classic.js'), 'utf8'));
eval(fs.readFileSync(path.join(SHARED, 'true3d.js'), 'utf8'));
const T = global.THREE, V = global.VESTrue3D;
if (!T || T.REVISION !== '170') throw new Error('three r170 missing');
const out = {};
for (const kind of V.OBJECT_KINDS) {
  const group = V.buildObject(kind, {mode: 'teardown', highlight: true,
                                     label: kind});
  let meshes = 0;
  group.traverse(o => { if (o.isMesh) meshes++; });
  const box = new T.Box3().setFromObject(group);
  const size = box.getSize(new T.Vector3());
  out[kind] = {meshes, size: [size.x, size.y, size.z]};
  if (meshes < 2) throw new Error(kind + ' has only ' + meshes + ' meshes');
  const dims = [size.x, size.y, size.z].filter(d => d > 0.05).length;
  if (dims < 3) throw new Error(kind + ' is flat: ' + size.toArray());
}
let threw = false;
try { V.buildObject('flat-plate', {}); } catch (e) { threw = /no full-3D/.test(e.message); }
if (!threw) throw new Error('unknown kind did not throw');
console.log(JSON.stringify({kinds: V.OBJECT_KINDS,
                            watchLayers: V.WATCH_LAYERS, out}));
"""


@unittest.skipUnless(shutil.which('node'), 'node required')
class True3dBuilderTests(unittest.TestCase):
    def test_every_builder_is_volumetric_and_registry_synced(self):
        proc = subprocess.run(
            ['node', '-e', NODE_BUILDERS, 'true3d-builders', str(SHARED)],
            capture_output=True, text=True, timeout=180)
        self.assertEqual(proc.returncode, 0, proc.stderr[-3000:])
        report = json.loads(proc.stdout.strip().splitlines()[-1])
        self.assertEqual(set(report['kinds']),
                         set(TECH3D_COMPONENT_KINDS))
        self.assertEqual(tuple(report['watchLayers']), WATCH_LAYER_ORDER)
        for kind in ('watch', 'mouse-shell', 'keyboard', 'phone',
                     'computer', 'motor', 'engine', 'heart', 'eye',
                     'bridge', 'plane', 'rocket', 'bulb', 'battery',
                     'gear', 'movement', 'balance-wheel', 'escapement',
                     'mainspring', 'case', 'crystal', 'hands', 'dial'):
            self.assertIn(kind, report['out'])
            self.assertGreaterEqual(report['out'][kind]['meshes'],
                                    2 if kind == 'crystal' else 5, kind)


if __name__ == '__main__':
    unittest.main()
