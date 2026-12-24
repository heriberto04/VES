"""Sheet/top-down technical styles still on vendor/tech3d.js.

teardown / hardcore-info / assembly-line-diagram moved to TRUE
WebGL 3D on 2026-12-24 (see tests/test_true3d.py) after Heriberto
rejected the software-2.5D watch. blueprint (cyanotype sheet, 2D by
design) and circuit-board (top-down PCB) keep the shared
software engine: their medium IS flat. They must declare the
dependency, keep a valid fingerprint, use legible labels and draw
in both orientations.
"""
import json
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
ENGINE = SKILL / 'engine' / 'lemo'
sys.path.insert(0, str(SKILL / 'scripts'))

import lemo_styles  # noqa: E402
from lemo_contracts import COMPONENT_KINDS  # noqa: E402

STYLES = ('blueprint', 'circuit-board')


class Tech3dAdapterTests(unittest.TestCase):
    def test_vendor_engine_byte_identical(self):
        blobs = {(ENGINE / slug / 'vendor' / 'tech3d.js').read_bytes()
                 for slug in STYLES}
        self.assertEqual(len(blobs), 1, 'tech3d.js diverged between styles')
        self.assertGreater(len(blobs.pop()), 30000)

    def test_adapters_declare_engine_and_fingerprint_valid(self):
        for slug in STYLES:
            with self.subTest(style=slug):
                row = json.loads(
                    (ENGINE / slug / 'adapter.json').read_text('utf-8'))
                self.assertIn('vendor/tech3d.js', row['dependencies'])
                renderer = (ENGINE / slug / 'renderer.js').read_text('utf-8')
                self.assertIn('VESTech3D', renderer)
                # Raises if the validated fingerprint no longer matches.
                _row, _source, fingerprint = lemo_styles.adapter(
                    f'lemo:{slug}')
                self.assertEqual(fingerprint, row['validatedModuleSha256'])

    def test_label_sizes_legible(self):
        engine = (ENGINE / 'blueprint' / 'vendor' / 'tech3d.js').read_text(
            'utf-8')
        # Part names >= 0.036u (~39px at 1080), specs >= 0.0255u.
        self.assertIn('nameSize = u * .036', engine)
        self.assertIn('specSize = u * .0255', engine)

    def test_clock_kinds_in_contract(self):
        for kind in ('crystal', 'dial', 'hands', 'mainspring', 'case',
                     'escapement', 'balance-wheel', 'bezel', 'crown',
                     'gear-train'):
            self.assertIn(kind, COMPONENT_KINDS)


NODE_HARNESS = r"""
const fs = require('fs');
const path = require('path');
const ENGINE = process.argv[2];
const clock = [
  ['crystal','Cristal','vidrio zafiro',1.25],['dial','Esfera','12 índices',1.2],
  ['hands','Agujas','hora · minuto',1.0],
  ['gear-train','Tren de engranajes','rueda de escape',1.15],
  ['mainspring','Muelle real','energía guardada',1.05],
  ['case','Caja','acero cepillado',1.3],
].map(([kind,label,note,scale],i)=>({id:kind,kind,label,note,scale,
  layer:i,highlight:i===3,x:50,y:15+i*14}));
const scenes = {
  'blueprint': {title:'Reloj mecánico', durationSec:6,
    lemo:{figure:3,note:'Vista explotada',paths:[
      {layer:'outline',points:[[30,85],[30,35],[50,18],[70,35],[70,85],[30,85]]},
      {layer:'outline',points:[[42,85],[42,55],[58,55],[58,85]]},
      {layer:'center',points:[[50,8],[50,92]]}]},
    styleScene:{components:clock}},
  'circuit-board': {title:'Sigue el pulso',
    lemo:{note:'Follow the pulse',elements:[
      {kind:'bolt',label:'Energía',at:[22,55]},
      {kind:'chip',label:'Procesador',at:[46,42]},
      {kind:'memory',label:'Memoria',at:[68,62]},
      {kind:'bulb',label:'Salida',at:[86,38]}]}},
};
function makeCtx(counts){
  const grad = {addColorStop(){}};
  const base = {
    measureText: s => ({width: String(s).length * 10}),
    createLinearGradient: () => grad, createRadialGradient: () => grad,
    createPattern: () => ({}),
    getImageData: (x,y,w,h) => ({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
    canvas: {width:1920,height:1080},
  };
  return new Proxy(base, {
    get(t, k){
      if (k in t) return t[k];
      return (...a) => { counts[k] = (counts[k]||0)+1; };
    },
    set(){ return true; },
  });
}
const out = {};
for (const slug of Object.keys(scenes)){
  global.window = global;
  const registry = {};
  global.VES = {registerStyle:(id,impl)=>{registry[id]=impl;}};
  for (const f of ['shared/style-kit.js','shared/semantic-components.js',
                   slug+'/vendor/tech3d.js', slug+'/renderer.js'])
    eval(fs.readFileSync(path.join(ENGINE,f),'utf8'));
  const impl = registry['lemo:'+slug];
  if (!impl) throw new Error(slug+' did not register');
  out[slug] = {};
  for (const [w,h] of [[1920,1080],[1080,1920]]){
    for (const p of [0.35,0.85]){
      const counts = {};
      impl.draw(makeCtx(counts), w, h,
                JSON.parse(JSON.stringify(scenes[slug])), p*6, p);
      const paint = (counts.fill||0)+(counts.stroke||0)+(counts.fillRect||0)
                  + (counts.fillText||0);
      out[slug][w+'x'+h+'@'+p] = paint;
      if (paint < 200) throw new Error(slug+' '+w+'x'+h+' p='+p+
                                       ' painted only '+paint+' ops');
    }
  }
}
console.log(JSON.stringify(out));
"""


@unittest.skipUnless(shutil.which('node'), 'node required')
class Tech3dDrawTests(unittest.TestCase):
    def test_all_styles_draw_both_orientations(self):
        proc = subprocess.run(
            ['node', '-e', NODE_HARNESS, 'tech3d-harness', str(ENGINE)],
            capture_output=True, text=True, timeout=120)
        self.assertEqual(proc.returncode, 0, proc.stderr[-2000:])
        painted = json.loads(proc.stdout.strip().splitlines()[-1])
        self.assertEqual(set(painted), set(STYLES))
        for slug, frames in painted.items():
            self.assertEqual(len(frames), 4, slug)


if __name__ == '__main__':
    unittest.main()
