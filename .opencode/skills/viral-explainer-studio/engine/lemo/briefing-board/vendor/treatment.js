// briefing-board — film treatment layer for VES (MIT).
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

// Generic engine ported upstream: ./board.js (MIT, see header there).
import { setScene, renderScene } from './board.js';
export const MATERIAL = { needs: 'real engineering documents/data',
  request: 'Provide the real engineering documents/data (drawings, photos, measurements) to pin on the board; board, ink, tags and camera are the ported engine.' };
let ready = false;
export async function init(o = {}) {
  const OX = 2100, OY = 1150, P = pts => pts.map(([a, b]) => [a + OX, b + OY]);
  const line = (pts, color = 'graphite', lw = 7, t = 0, d = 1.2) =>
    ({ type: 'ink', kind: 'line', points: P(pts), color, lw, t, d });
  const write = (text, x, y, size, color = 'graphite', t = .6, d = 1.2) =>
    ({ type: 'ink', kind: 'write', text, xy: [OX + x, OY + y], size, color, t, d });
  const els = [
    // title top-right, magnets pushed to the corners so nothing overlaps it
    write(o.title || 'BRIEFING BOARD', 430, -640, 128, 'red', .4, 1.6),
    write(o.sub2 || 'example board - your documents here', 448, -540, 52, 'blue', .9, 1.2),
    { type: 'magnet', xy: [OX - 1520, OY - 760], r: 44, color: 'red', arrive: { kind: 'snap', t: .3 } },
    { type: 'magnet', xy: [OX + 1540, OY - 760], r: 44, color: 'blue', arrive: { kind: 'snap', t: .5 } },
    { type: 'magnet', xy: [OX - 1520, OY + 720], r: 40, color: 'blue', arrive: { kind: 'snap', t: .7 } },
    { type: 'magnet', xy: [OX + 1540, OY + 720], r: 40, color: 'red', arrive: { kind: 'snap', t: .9 } },
    // main span diagram, left-centre: dimension line + twin peaks + deck
    line([[-1420, -380], [180, -380]], 'graphite', 7, 0, 1.2),
    line([[-1420, -424], [-1420, -336]], 'graphite', 5, .2, .4),
    line([[180, -424], [180, -336]], 'graphite', 5, .4, .4),
    write(o.dimension || 'SPAN - your measurement', -1180, -470, 66, 'blue', .8, 1.4),
    line([[-1320, 190], [-820, -190], [-320, 190]], 'graphite', 10, 1.2, 1.6),
    line([[-320, 190], [180, -190], [620, 190]], 'graphite', 10, 1.8, 1.6),
    line([[-1400, 240], [700, 240]], 'grey', 6, 2.2, 1),
    line([[-820, -190], [-820, 240]], 'grey', 4, 2.4, .8),
    line([[180, -190], [180, 240]], 'grey', 4, 2.6, .8),
    // secondary elevation sketch, bottom-left
    line([[-1420, 620], [-1420, 420], [-900, 420], [-900, 620]], 'graphite', 7, 2.4, 1.2),
    line([[-1420, 520], [-900, 520]], 'grey', 4, 2.8, .8),
    write('ELEVATION - example', -1420, 700, 54, 'graphite', 3, 1),
    // ring annotation around a joint
    { type: 'ink', kind: 'ring', c: [OX - 320, OY + 190], r: 120, color: 'red', lw: 8, t: 2.8, d: 1 },
    write('JOINT - check yours', -180, 330, 50, 'red', 3.2, 1),
    // document card, right-centre
    { type: 'card', xy: [OX + 1030, OY - 60], w: 760, h: 460, magnets: [[-330, -190, 'red'], [330, -190, 'blue']], lines: [
      { text: o.cardTitle || 'EXAMPLE CARD', size: 56, weight: 800, x: 52, y: -120 },
      { rule: true, x: 52, y: -84, w: 300, h: 8, color: 'red' },
      { text: 'Replace with your documents', size: 44, x: 52, y: -10 },
      { text: 'and verified measurements.', size: 44, x: 52, y: 56 },
      { text: 'Source: add yours here', size: 40, x: 52, y: 140 }], arrive: { kind: 'drop', t: .6 } },
    // small notes card, bottom-right
    { type: 'card', xy: [OX + 980, OY + 500], w: 640, h: 300, magnets: [[0, -118, 'graphite']], lines: [
      { text: 'NOTES - example', size: 46, weight: 800, x: 44, y: -60 },
      { text: 'Pin your real data here.', size: 40, x: 44, y: 14 },
      { text: 'Nothing here is measured.', size: 40, x: 44, y: 76 }], arrive: { kind: 'drop', t: 1.1 } },
    { type: 'tag', text: o.tag || 'TEST', xy: [OX + 240, OY + 560], size: 60, color: 'red', arrive: { kind: 'swing', t: 1.4 } },
    { type: 'stamp', text: 'TEST', xy: [OX - 520, OY + 560], size: 110, color: 'red', t: 2.6 },
  ];
  await setScene({ board: { w: 4200, h: 2400, seed: 5, texScale: .08, ghosts: 12, tray: false },
    cam: { x: OX, y: OY - 40, z: .58, moves: [] },
    hand: 0, elements: els,
    subs: [{ t0: 0, t1: 99, zh: o.caption || 'Engineering briefing board', en: o.sub || 'Test scene - pin your real documents and data here.' }] });
  ready = true;
}
export function frame(t, o = {}) {
  const x = ctx2d();
  if (!ready) { x.fillStyle = '#f3f1eb'; x.fillRect(0, 0, W, H); return; }
  renderScene(cv(), t);
  testTag(x, 'TEST BOARD — replace with your engineering documents/data');
}
