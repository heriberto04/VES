// security-xray — film treatment layer for VES (MIT).
// No separable generic upstream module exists for this style beyond
// what is noted below, so this is a minimal honest treatment layer:
// it styles user-supplied real material and labels synthetic test
// placeholders as test material. It invents no footage or data.

// Minimal honest treatment layer (VES-authored, MIT): captions, overlays and
// instrument graphics only. It never invents footage or data: without user
// material it draws clearly labelled synthetic TEST placeholders, and every
// default number/text below is marked as an example to replace.
// User material: frame(t, { material, caption, title, source, data }) where
// material is a drawable (img/canvas/video) or an array of drawables the
// caller has the rights to use, with its source credited via `source`.
import { clamp, lerp, seg, eo, eio, mulberry, hash } from '/shared/lib.js';
export const DUR = 8;
const W = 1920, H = 1080;
const cv = () => document.getElementById('gl');
const ctx2d = () => cv().getContext('2d');
function rr(x, a, b, w, h, r) { x.beginPath(); x.roundRect(a, b, w, h, r); }
function txt(x, s, a, b, font, col, align = 'left', alpha = 1) {
  x.save(); x.globalAlpha = alpha; x.font = font; x.fillStyle = col;
  x.textAlign = align; x.textBaseline = 'alphabetic'; x.fillText(s, a, b); x.restore();
}
function cover(x, img, a, b, w, h) {
  const iw = img.videoWidth || img.naturalWidth || img.width, ih = img.videoHeight || img.naturalHeight || img.height;
  if (!iw || !ih) return false;
  const s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s;
  x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip();
  x.drawImage(img, a + (w - dw) / 2, b + (h - dh) / 2, dw, dh); x.restore(); return true;
}
const mats = o => o.material == null ? [] : (Array.isArray(o.material) ? o.material : [o.material]);
// Synthetic stand-in plate: layered abstract silhouettes with depth and
// fine detail, always labelled. Not footage, not a real place.
function placeholder(x, a, b, w, h, label, hue, seed = 1, t = 0) {
  const r = mulberry(seed * 7919);
  x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip();
  const sky = x.createLinearGradient(a, b, a, b + h);
  sky.addColorStop(0, `hsl(${hue} 34% 34%)`); sky.addColorStop(.52, `hsl(${hue + 14} 36% 22%)`);
  sky.addColorStop(1, `hsl(${hue - 12} 34% 11%)`);
  x.fillStyle = sky; x.fillRect(a, b, w, h);
  // low sun / practical glow, offset per seed
  const sx = a + w * (.24 + r() * .52), sy = b + h * (.2 + r() * .22), sr = Math.min(w, h) * .42;
  const sg = x.createRadialGradient(sx, sy, 0, sx, sy, sr);
  sg.addColorStop(0, `hsla(${hue + 34} 88% 72% / .8)`); sg.addColorStop(.22, `hsla(${hue + 24} 80% 58% / .34)`);
  sg.addColorStop(1, 'transparent');
  x.fillStyle = sg; x.fillRect(a, b, w, h);
  x.fillStyle = `hsla(${hue + 36} 92% 80% / .55)`;
  x.beginPath(); x.arc(sx, sy, Math.min(w, h) * .03, 0, 7); x.fill();
  // three silhouette layers: far ridge, mid blocks, near ground
  const layer = (base, amp, light, blocky) => {
    x.fillStyle = `hsl(${hue} 30% ${light}%)`; x.beginPath(); x.moveTo(a, b + h);
    let px = a;
    while (px < a + w) {
      const segW = w * (.05 + r() * .1), top = b + h * base - r() * h * amp;
      if (blocky) { x.lineTo(px, top); x.lineTo(px + segW, top); }
      else x.quadraticCurveTo(px + segW / 2, top - h * .03, px + segW, top + r() * h * .04);
      px += segW;
    }
    x.lineTo(a + w, b + h); x.closePath(); x.fill();
  };
  layer(.58, .16, 20, false);
  layer(.7, .2, 14, true);
  // lit windows / detail speckle in the mid layer
  for (let i = 0; i < 260; i++) {
    const px = a + r() * w, py = b + h * (.52 + r() * .4);
    x.fillStyle = r() < .72 ? `hsla(${hue + 40} 90% 74% / ${.25 + r() * .6})` : `rgba(255,255,255,${.15 + r() * .4})`;
    x.fillRect(px, py, 2.6, 3.6);
  }
  layer(.86, .1, 7, false);
  // foreground sheen sweep (slow, deterministic)
  const pan = ((t * 26 + seed * 130) % (w + 480)) - 240;
  const lg = x.createLinearGradient(a + pan - 150, b, a + pan + 150, b);
  lg.addColorStop(0, 'transparent'); lg.addColorStop(.5, 'rgba(255,255,255,.07)'); lg.addColorStop(1, 'transparent');
  x.fillStyle = lg; x.fillRect(a, b, w, h);
  // fine grain so the plate reads as material, not a blur
  for (let i = 0; i < 900; i++) {
    x.fillStyle = `rgba(255,255,255,${r() * .09})`;
    x.fillRect(a + r() * w, b + r() * h, 1.5, 1.5);
  }
  x.restore();
  x.save(); x.fillStyle = 'rgba(0,0,0,.62)'; const tw = Math.min(w - 24, 24 + label.length * 11.5);
  rr(x, a + 14, b + h - 48, tw, 34, 4); x.fill();
  txt(x, label, a + 26, b + h - 25, '600 19px system-ui, sans-serif', '#ffd94d'); x.restore();
}
function panel(x, o, i, a, b, w, h, label, hue, seed, t) {
  const m = mats(o)[i];
  if (m && cover(x, m, a, b, w, h)) return true;
  placeholder(x, a, b, w, h, label, hue, seed, t); return false;
}
function testTag(x, s = 'TEST MATERIAL — replace with your own') {
  x.save(); x.fillStyle = '#ffd94d'; rr(x, 36, 30, 30 + s.length * 12.6, 40, 4); x.fill();
  txt(x, s, 52, 58, '800 21px system-ui, sans-serif', '#111'); x.restore();
}
function captionBar(x, s, sub, y = 948) {
  x.save(); x.fillStyle = 'rgba(5,8,12,.82)'; x.fillRect(0, y, W, H - y);
  x.fillStyle = '#ffd94d'; x.fillRect(0, y, 10, H - y);
  txt(x, s, 64, y + 62, '800 46px system-ui, sans-serif', '#fff');
  if (sub) txt(x, sub, 64, y + 104, '400 27px system-ui, sans-serif', 'rgba(255,255,255,.75)');
  x.restore();
}
function grain(x, t, alpha = .07, mono = false) {
  const r = mulberry(1000 + Math.floor(t * 12));
  x.save();
  for (let i = 0; i < 2600; i++) {
    const v = Math.floor(r() * 255);
    x.fillStyle = mono ? `rgba(${v},${v},${v},${alpha})` : `rgba(255,255,255,${alpha * r()})`;
    x.fillRect(r() * W, r() * H, 1.6, 1.6);
  }
  x.restore();
}
function vignette(x, a = .5) {
  const g = x.createRadialGradient(W/2, H/2, H*.42, W/2, H/2, H*.95);
  g.addColorStop(0, 'transparent'); g.addColorStop(1, `rgba(0,0,0,${a})`);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
}
function brackets(x, a, b, w, h, col = '#ff5a3c', len = 44, lw = 4) {
  x.save(); x.strokeStyle = col; x.lineWidth = lw; x.beginPath();
  for (const [cx, cy, dx, dy] of [[a,b,1,1],[a+w,b,-1,1],[a,b+h,1,-1],[a+w,b+h,-1,-1]]) {
    x.moveTo(cx + dx * len, cy); x.lineTo(cx, cy); x.lineTo(cx, cy + dy * len);
  }
  x.stroke(); x.restore();
}
const easeIn = (t, a, d = .7) => eo(seg(t, a, a + d));

// Generic engine ported upstream: ./xr.js (MIT, see header there) —
// thickness accumulation + dual-energy colouriser over three.js.
import { THREE, makeEngine, item, X, boxShell, cylShell, tube, V, ORG, ALU, PVC, CELL, PCB } from './xr.js';
export const MATERIAL = { needs: 'real X-ray/scan imagery',
  request: 'Provide real X-ray/scan imagery you may publish, or describe the objects to model as X-ray solids with material classes; never present modelled solids as a real scan.' };
let eng = null, view = null, items = [], overlay = null;
// Scanner HUD drawn once onto a transparent full-frame sprite: the x-ray
// panel (left) stays clear, data panels sit right, status bar below —
// the poster composition. All values are labelled examples.
function hudTexture() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#05080c'; g.fillRect(0, 0, W, H);
  g.clearRect(36, 118, 1030, 820); // x-ray window
  g.strokeStyle = 'rgba(140,190,230,.5)'; g.lineWidth = 3; g.strokeRect(36, 118, 1030, 820);
  g.fillStyle = '#ffd94d'; g.beginPath(); g.roundRect(36, 34, 1010, 62, 8); g.fill();
  g.fillStyle = '#111'; g.font = '800 36px system-ui, sans-serif';
  g.fillText('TEST SOLIDS — modelled shapes, not a real scan', 62, 76);
  g.fillStyle = '#e8f2fa'; g.font = '800 40px system-ui, sans-serif';
  g.fillText('X-RAY VIEW', 36, 1008);
  g.fillStyle = 'rgba(232,242,250,.62)'; g.font = '500 27px system-ui, sans-serif';
  g.fillText('Dual-energy colour: orange organic · blue metal · green mixed', 36, 1050);
  // right data panels
  const panelBox = (y, h, title) => {
    g.fillStyle = '#0b1119'; g.beginPath(); g.roundRect(1110, y, 774, h, 12); g.fill();
    g.strokeStyle = 'rgba(140,190,230,.35)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#8fc3e8'; g.font = '800 27px ui-monospace, monospace';
    g.fillText(title, 1146, y + 48);
  };
  panelBox(118, 300, 'MATERIAL LEGEND — EXAMPLE');
  [['#ff8a2a', 'Organic — example'], ['#3a9be0', 'Metal — example'],
   ['#37c978', 'Mixed — example'], ['#e8f2fa', 'Dense — example']].forEach(([col, s], i) => {
    g.fillStyle = col; g.beginPath(); g.roundRect(1146, 196 + i * 54, 44, 30, 5); g.fill();
    g.fillStyle = 'rgba(232,242,250,.88)'; g.font = '500 29px system-ui, sans-serif';
    g.fillText(s, 1220, 221 + i * 54);
  });
  panelBox(448, 300, 'DENSITY PROFILE — EXAMPLE DATA');
  g.strokeStyle = 'rgba(140,190,230,.25)'; g.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(1150, 540 + i * 44); g.lineTo(1844, 540 + i * 44); g.stroke(); }
  g.strokeStyle = '#ffb03a'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const px = 1150 + i * 17.35;
    const py = 660 - 120 * Math.exp(-((i - 13) ** 2) / 26) - 70 * Math.exp(-((i - 29) ** 2) / 12) - 18 * Math.sin(i * .8);
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.stroke();
  panelBox(778, 160, 'STATUS — EXAMPLE');
  g.fillStyle = '#37c978'; g.beginPath(); g.arc(1176, 882, 17, 0, 7); g.fill();
  g.fillStyle = '#e8f2fa'; g.font = '700 34px system-ui, sans-serif';
  g.fillText('CLEAR — replace with your reading', 1216, 894);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
export function init() {
  eng = makeEngine(W, H);
  view = eng.makeView(26);
  view.cam.position.set(0, 1.38, .02); view.look.set(0, 0, 0); view.up.set(0, 0, -1);
  // Synthetic TEST solids only (generic shapes, not demo props, not a scan):
  const tray = item('test-tray');
  boxShell(.62, .05, .44, .02, .006, PVC, 1.1, tray);
  const caseA = item('test-case');
  const shellA = boxShell(.42, .13, .30, .03, .008, ORG, .85, caseA);
  shellA.forEach(s => { s.position.set(-.06, .10, -.02); s.rotation.y = .18; });
  const cell = item('test-cell');
  cylShell(.035, .16, .004, CELL, 2.4, cell).forEach(s => { s.rotation.z = Math.PI / 2; s.position.set(.16, .07, .10); });
  const board = item('test-board');
  const b1 = X(new THREE.BoxGeometry(.20, .012, .14), PCB, 1.6, board); b1.position.set(.14, .06, -.11); b1.rotation.y = -.3;
  const cable = item('test-cable');
  tube([V(-.26, .06, .14), V(-.08, .05, .20), V(.10, .06, .16), V(.26, .05, .20)], .011, ALU, 1.8, cable, 80);
  items = [tray, caseA, cell, board, cable];
  items.forEach(i => eng.scene.add(i));
  const mat = new THREE.SpriteMaterial({ map: hudTexture(), depthTest: false, transparent: true });
  const spr = new THREE.Sprite(mat); spr.scale.set(2, 2, 1); spr.position.set(0, 0, 0);
  const scene = new THREE.Scene(); scene.add(spr);
  overlay = { scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
}
export function frame(t, o = {}) {
  if (!eng) init();
  const split = clamp((t - .6) / 2.4);
  eng.renderer.setClearColor(0x05080c, 1);
  eng.renderView(view, [36, 118, 1030, 820], items);
  eng.drawView(view, { split: split >= 1 ? 2 : split, belt: t * .02, gain: 1.05,
    hot: t > 3 ? [.52, .30, .34, .42] : [0, 0, 0, 0] });
  eng.renderer.autoClear = false;
  eng.renderer.render(overlay.scene, overlay.cam);
  eng.renderer.autoClear = true;
}
