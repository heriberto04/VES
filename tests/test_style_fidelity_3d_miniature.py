"""3D/miniature style fidelity: narration protagonist + declared shot.

Regression for the lowpoly evidence frame (2026-12-24): the same city
and camera in every beat, the narrated subject (la Luna / las mareas)
absent. The ten 3D/miniature styles now cast the named subject as
protagonist (sky subjects in the sky, tide in the water foreground,
authored generic pieces demoted to support), reframe from the declared
shot {type, angle, movement}, and keep a foreground depth layer.
Brick-toy builds the narrated subject from voxel bricks and moves its
real WebGL camera.
"""
import json
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
LEMO = SKILL / 'engine' / 'lemo'
sys.path.insert(0, str(SKILL / 'scripts'))
STYLES = ['lowpoly-island', 'brick-toy', 'isometric-picture-book',
          'memphis-diorama', 'tilt-shift', 'glass-product', 'hd-2d',
          'pixel-rpg', 'microgame', 'game-show']
MOON = '#f7e8a0'
WAVE = '#2a9dcc'

NODE_HARNESS = r"""
const fs = require('fs'), vm = require('vm');
const [kitPath, lemoDir] = process.argv.slice(1);
const styles = %s;
function stubCtx(record) {
  const grad = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'measureText') return s => ({ width: String(s).length * 11 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient')
        return () => grad;
      if (k === 'scale') return (x, y) => record.scales.push(x);
      if (k === 'canvas') return { width: 0, height: 0 };
      return () => {};
    },
    set(t, k, v) {
      t[k] = v;
      if (k === 'fillStyle' && typeof v === 'string') record.colors.push(v);
      return true;
    },
  });
  return ctx;
}
const generic = [
  {kind:'building', at:[32,54], size:38, tone:'main', label:'Downtown', cueAt:.1},
  {kind:'house', at:[58,58], size:34, tone:'soft', label:'The house', cueAt:.4},
  {kind:'car', at:[80,66], size:26, tone:'accent', cueAt:.7}];
function sceneFor(slug, shot) {
  const scene = {
    title: 'La Luna levanta las mareas', durationSec: 6, shot,
    narration: 'La Luna tira del oceano y las mareas suben dos veces al dia.',
    visualContext: { subject: 'la Luna y las mareas',
                     action: 'la marea sube', setting: 'costa de noche' },
    lemo: { note: 'La marea sube con la Luna',
            elements: generic.map(e => ({ ...e })) },
  };
  if (slug === 'brick-toy') scene.lemo = { shot: 'low', pieces: [
    {at:[-2,0,-1], studs:[4,2], height:1.2, color:'red', delay:0},
    {at:[1,0,-1], studs:[2,2], height:1.2, color:'blue', delay:.1},
    {at:[-2,1.2,-1], studs:[4,2], height:1.2, color:'white', delay:.25},
    {at:[-1,2.4,-1], studs:[6,2], height:.4, color:'charcoal', delay:.5}] };
  if (slug === 'pixel-rpg') Object.assign(scene.lemo,
    { hero: 'LUNA', hp: 82, dialog: 'La Luna tira del oceano.' });
  if (slug === 'microgame') scene.lemo.instruction = 'SUBE!';
  if (slug === 'game-show') scene.lemo.judgement = 'PERFECT!';
  return scene;
}
const SHOTS = {
  wide: { type: 'wide', angle: 'high', movement: 'travelling', subject: 'Luna' },
  close: { type: 'close-up', angle: 'low', movement: 'zoom-in', subject: 'Luna' },
};
const out = {};
for (const slug of styles) {
  out[slug] = {};
  for (const [name, shot] of Object.entries(SHOTS)) {
    const record = { colors: [], scales: [], eyes: [], voxel: [] };
    const sandbox = { console, Math, JSON };
    sandbox.window = sandbox;
    sandbox.document = { createElement: () =>
      ({ width: 0, height: 0, getContext: () => stubCtx(record) }) };
    sandbox.VES = {
      styles: {},
      registerStyle(n, def) { this.styles[n] = def; },
      math: { lerp: (a, b, t) => a + (b - a) * t,
              smooth: t => { t = Math.max(0, Math.min(1, t));
                             return t * t * (3 - 2 * t); },
              wrapLines: (ctx, text) => [String(text)] },
      webglStage: { create: () => ({
        begin(w, h, eye, target, haze) {
          record.eyes.push({ eye, target, haze: haze || null }); },
        draw(mesh, origin, scale, color) {
          record.voxel.push(color); record.colors.push(color); },
        composite() {},
      }) },
    };
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(kitPath, 'utf8'), sandbox);
    vm.runInContext(fs.readFileSync(
      lemoDir + '/' + slug + '/renderer.js', 'utf8'), sandbox);
    const adapter = sandbox.VES.styles['lemo:' + slug];
    if (!adapter) throw new Error('missing adapter ' + slug);
    for (const [w, h] of [[540, 960], [960, 540]])
      adapter.draw(stubCtx(record), w, h, sceneFor(slug, shot), 3.9, .65);
    out[slug][name] = {
      colors: [...new Set(record.colors)],
      maxScale: Math.max(...record.scales, 0),
      eyes: record.eyes,
      voxelColors: [...new Set(record.voxel)],
    };
  }
}
console.log(JSON.stringify(out));
"""


@unittest.skipUnless(shutil.which('node'), 'node required')
class NarrationCastTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        harness = NODE_HARNESS % json.dumps(STYLES)
        proc = subprocess.run(
            ['node', '-e', harness, str(LEMO / 'shared' / 'style-kit.js'),
             str(LEMO)], capture_output=True, text=True, timeout=120)
        assert proc.returncode == 0, proc.stderr[-2000:]
        cls.out = json.loads(proc.stdout)

    def test_narrated_moon_and_tide_are_drawn(self):
        for slug in STYLES:
            if slug == 'brick-toy':
                continue
            for shot in ('wide', 'close'):
                colors = self.out[slug][shot]['colors']
                self.assertIn(MOON, colors, f'{slug} {shot}: no Luna')
                self.assertIn(WAVE, colors, f'{slug} {shot}: no marea')

    def test_declared_shot_reframes_the_miniature(self):
        for slug in STYLES:
            if slug == 'brick-toy':
                continue
            wide = self.out[slug]['wide']['maxScale']
            close = self.out[slug]['close']['maxScale']
            self.assertGreater(close, wide + .05,
                               f'{slug}: close-up does not reframe '
                               f'(wide {wide:.2f} close {close:.2f})')

    def test_brick_voxel_subject_and_real_camera(self):
        wide = self.out['brick-toy']['wide']
        close = self.out['brick-toy']['close']
        # voxel crescent moon (yellow) + tide wave (blue/white crest)
        self.assertIn('#f2cd37', wide['voxelColors'])
        self.assertIn('#0055bf', wide['voxelColors'])
        # night haze for the moon/tide beat
        self.assertEqual(wide['eyes'][0]['haze'], '#2a3a63')
        # close-up/low camera sits nearer and lower than wide/high
        import math
        def dist(e):
            return math.dist(e['eye'], e['target'])
        self.assertLess(dist(close['eyes'][0]), dist(wide['eyes'][0]))
        self.assertLess(close['eyes'][0]['eye'][1],
                        wide['eyes'][0]['eye'][1])


class ContractDirectionTests(unittest.TestCase):
    def test_contracts_demand_narration_fidelity_and_shot(self):
        from lemo_contracts import STYLE_CONTRACTS
        for slug in STYLES:
            if slug == 'brick-toy':
                continue  # brick direction lives in agent_authoring
            direction = ' '.join(STYLE_CONTRACTS[f'lemo:{slug}']['direction'])
            self.assertIn('NARRATION FIDELITY', direction, slug)
            self.assertIn('shot {type, angle, movement', direction, slug)
            self.assertIn('SHAPE ONLY', direction, slug)

    def test_renderers_carry_cast_camera_and_depth(self):
        for slug in STYLES:
            src = (LEMO / slug / 'renderer.js').read_text()
            for marker in ('beatCast', 'shotCam', 'SKY_KINDS',
                           'SUBJECT_WORDS'):
                self.assertIn(marker, src, f'{slug}: {marker}')
            if slug != 'brick-toy':
                self.assertIn('foreDepth', src, slug)


if __name__ == '__main__':
    unittest.main()
