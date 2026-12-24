"""Cartoon staging: component cap, protagonist, safe zones, shot changes.

Regression for the saturated rubber-hose evidence frame (2026-12-24):
seven labelled elements accumulated overlapped in the same kitchen,
the protagonist was pushed off-frame, labels overlapped each other and
the note plate sat inside the burned-caption box. The seven cartoon
styles now stage protagonist + narration subject + nearest context
(capped 3 vertical / 4 horizontal), one label at a time, title below
the top player chrome, and cast/labels/note above the caption box
(top ~.702h vertical, ~.833h horizontal) in both orientations.
"""
import json
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
LEMO = SKILL / 'engine' / 'lemo'
STYLES = ['rubber-hose', 'cel-anime-80s', 'midcentury-toon', 'scifi-toon',
          'crayon-book', 'stick-explainer', 'pictogram-motion']
LABELS = ['Heroina', 'Engranaje', 'Idea', 'Cohete', 'Casa', 'Estrella',
          'Libro']
NOTE = 'La idea clave queda clara al final'
# drawImage calls per visible element (shadow/hatch passes included)
DRAW_IMAGE_MULT = {'rubber-hose': 1, 'cel-anime-80s': 2,
                   'midcentury-toon': 1, 'scifi-toon': 1, 'crayon-book': 3,
                   'stick-explainer': 1, 'pictogram-motion': 0}

NODE_HARNESS = r"""
const fs = require('fs'), vm = require('vm');
const [kitPath, lemoDir] = process.argv.slice(1);
const styles = %s;
function stubCtx(record) {
  const grad = { addColorStop() {} };
  let tf = { tx: 0, ty: 0, sx: 1, sy: 1 };
  const stack = [];
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'measureText') return s => ({ width: String(s).length * 11 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient')
        return () => grad;
      if (k === 'save') return () => stack.push({ ...tf });
      if (k === 'restore') return () => { tf = stack.pop() || tf; };
      if (k === 'translate') return (x, y) => {
        tf.tx += x * tf.sx; tf.ty += y * tf.sy; };
      if (k === 'scale') return (x, y) => { tf.sx *= x; tf.sy *= y; };
      if (k === 'fillText') return (text, x, y) => record.texts.push(
        { text: String(text), x: tf.tx + x * tf.sx, y: tf.ty + y * tf.sy });
      if (k === 'drawImage') return () => { record.drawImages++; };
      if (k === 'canvas') return { width: 0, height: 0 };
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  return ctx;
}
const els = [
  {kind:'person',at:[30,66],size:36,tone:'main',label:'Heroina',cueAt:.04},
  {kind:'gear',at:[47,54],size:30,tone:'accent',label:'Engranaje',cueAt:.18},
  {kind:'bulb',at:[60,38],size:30,tone:'soft',label:'Idea',cueAt:.32},
  {kind:'rocket',at:[74,34],size:30,tone:'main',label:'Cohete',cueAt:.46},
  {kind:'house',at:[56,68],size:34,tone:'accent',label:'Casa',cueAt:.60},
  {kind:'star',at:[84,58],size:28,tone:'soft',label:'Estrella',cueAt:.74},
  {kind:'book',at:[40,34],size:28,tone:'deep',label:'Libro',cueAt:.86}];
const glyph = [];
for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2;
  glyph.push({kind:'bar', from:[50+Math.cos(a)*30, 50+Math.sin(a)*30],
              to:[50+Math.cos(a+2.4)*18, 50+Math.sin(a+2.4)*18], size:5}); }
glyph.push({kind:'disc', from:[50,50], size:16});
const out = {};
for (const style of styles) {
  const record = { texts: [], drawImages: 0 };
  const sandbox = { console, Math, JSON };
  sandbox.window = sandbox;
  sandbox.document = { createElement: () =>
    ({ width: 0, height: 0, getContext: () => stubCtx(record) }) };
  sandbox.VES = { styles: {},
    registerStyle(name, def) { this.styles[name] = def; } };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(kitPath, 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync(
    lemoDir + '/' + style + '/renderer.js', 'utf8'), sandbox);
  out[style] = {};
  for (const [tag, w, h] of [['v', 540, 960], ['h', 960, 540]])
    for (const bp of [.5, .92]) {
      record.texts = []; record.drawImages = 0;
      const scene = { title: 'La cocina de las siete cosas brillantes',
        durationSec: 8, visualStyle: 'lemo:' + style,
        lemo: style === 'pictogram-motion'
          ? { glyph, hue: 'coast', index: 3, total: 7,
              label: 'sujeto actual de la narracion' }
          : { elements: els, note: %s } };
      sandbox.VES.styles['lemo:' + style]
        .draw(stubCtx(record), w, h, scene, bp * 8, bp);
      out[style][tag + bp] = { texts: record.texts,
                               drawImages: record.drawImages };
    }
}
console.log(JSON.stringify(out));
""" % (json.dumps(STYLES), json.dumps(NOTE))


class CartoonStagingContractTests(unittest.TestCase):
    def test_each_style_declares_cap_and_safe_zones(self):
        for style in STYLES:
            src = (LEMO / style / 'renderer.js').read_text()
            self.assertIn('captionTop', src, style)
            self.assertIn('.695', src, style)   # above vertical caption box
            self.assertIn('.825', src, style)   # above horizontal caption box
            self.assertIn('current', src, style)
            if style == 'pictogram-motion':
                self.assertIn('currentPiece', src, style)
            else:
                self.assertIn('MAX_ON_SCREEN = st.vertical ? 3 : 4', src,
                              style)
                self.assertIn('visible', src, style)


@unittest.skipUnless(shutil.which('node'), 'node required')
class CartoonStagingBehaviorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        proc = subprocess.run(
            ['node', '-e', NODE_HARNESS,
             str(LEMO / 'shared' / 'style-kit.js'), str(LEMO)],
            capture_output=True, text=True, timeout=120)
        assert proc.returncode == 0, proc.stderr
        cls.out = json.loads(proc.stdout)

    def test_saturated_scene_is_capped_and_caption_safe(self):
        for style in STYLES:
            for tag, w, h in [('v', 540, 960), ('h', 960, 540)]:
                caption_top = h * (.695 if tag == 'v' else .825)
                cap = 3 if tag == 'v' else 4
                for bp in (.5, .92):
                    frame = self.out[style][tag + str(bp)]
                    texts = frame['texts']
                    where = f'{style} {tag} p={bp}'
                    # one element label at a time, the narration subject
                    labels = [t for t in texts if t['text'] in LABELS]
                    self.assertLessEqual(len(labels), 1, where)
                    if bp == .92 and style != 'pictogram-motion':
                        self.assertEqual([t['text'] for t in labels],
                                         ['Libro'], where)
                    # labels and note never enter the caption box
                    for t in labels:
                        self.assertLessEqual(t['y'], caption_top + 2, where)
                    notes = [t for t in texts if t['text'] == NOTE]
                    if bp == .5:
                        self.assertEqual(notes, [], where)  # takeaway is late
                    else:
                        for t in notes:
                            self.assertLessEqual(t['y'], caption_top + 2,
                                                 where)
                    # title clears the top player chrome (vertical)
                    if tag == 'v':
                        title = [t for t in texts
                                 if 'cocina' in t['text'].lower()
                                 or 'brillantes' in t['text'].lower()]
                        self.assertTrue(title, where)
                        for t in title:
                            self.assertGreaterEqual(t['y'], h * .12, where)
                    # component cap: pictogram passes per element bounded
                    self.assertLessEqual(
                        frame['drawImages'],
                        cap * DRAW_IMAGE_MULT[style], where)


if __name__ == '__main__':
    unittest.main()
