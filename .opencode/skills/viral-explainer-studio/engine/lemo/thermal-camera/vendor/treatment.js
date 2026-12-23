// thermal-camera — film treatment layer for VES (MIT).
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

// Generic helpers ported upstream: ./util.js (MIT, see header there).
import { mulberry as mulberryU, clamp as clampU } from './util.js';
export const MATERIAL = { needs: 'real thermal imagery',
  request: 'Provide real thermal imagery (or a photo to false-colour, labelled as such) with camera/date and any measured temperatures; the iron palette and HUD never invent readings.' };
// Iron palette stops (treatment): black -> purple -> magenta -> orange -> yellow -> white
const IRON = [[0,0,0],[42,8,84],[128,16,128],[214,44,32],[250,140,20],[252,220,90],[255,255,255]];
function iron(v) {
  v = clampU(v, 0, 1) * (IRON.length - 1);
  const i = Math.min(IRON.length - 2, Math.floor(v)), f = v - i;
  const a = IRON[i], b = IRON[i + 1];
  return `rgb(${a.map((c, k) => Math.round(c + (b[k] - c) * f)).join(',')})`;
}
function falseColour(x, img, a, b, w, h) {
  const off = document.createElement('canvas'); off.width = 480; off.height = 270;
  const g = off.getContext('2d');
  const iw = img.videoWidth || img.naturalWidth || img.width, ih = img.videoHeight || img.naturalHeight || img.height;
  const s = Math.max(480 / iw, 270 / ih);
  g.drawImage(img, (480 - iw * s) / 2, (270 - ih * s) / 2, iw * s, ih * s);
  const id = g.getImageData(0, 0, 480, 270), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] * .299 + d[i+1] * .587 + d[i+2] * .114) / 255;
    const v = clampU(lum, 0, 1) * (IRON.length - 1);
    const k = Math.min(IRON.length - 2, Math.floor(v)), f = v - k;
    for (let c = 0; c < 3; c++) d[i + c] = IRON[k][c] + (IRON[k+1][c] - IRON[k][c]) * f;
  }
  g.putImageData(id, 0, 0);
  x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip();
  x.imageSmoothingEnabled = true; x.drawImage(off, a, b, w, h); x.restore();
}
export function frame(t, o = {}) {
  const x = ctx2d(); x.fillStyle = '#05030a'; x.fillRect(0, 0, W, H);
  const m = mats(o)[0];
  // diagonal split sweeping slowly, like the poster
  const splitTop = W * (.56 + .05 * Math.sin(t * .35));
  const splitBot = W * (.4 + .05 * Math.sin(t * .35));
  const clipSide = left => {
    x.beginPath();
    if (left) { x.moveTo(0, 0); x.lineTo(splitTop, 0); x.lineTo(splitBot, H); x.lineTo(0, H); }
    else { x.moveTo(splitTop, 0); x.lineTo(W, 0); x.lineTo(W, H); x.lineTo(splitBot, H); }
    x.closePath(); x.clip();
  };
  if (m) {
    x.save(); clipSide(true); falseColour(x, m, 0, 0, W, H); x.restore();
    x.save(); clipSide(false); cover(x, m, 0, 0, W, H); x.restore();
  } else {
    // synthetic facade (labelled): one building, thermal left / visible right
    const r = mulberryU(67);
    const cols = 11, rows = 6, fx = 190, fy = 150, fw = W - 380, fh = 700;
    const cells = [];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++)
      cells.push({ col, row, heat: .16 + r() * .52 + (r() < .13 ? .38 : 0), lit: r() < .42 });
    const facade = thermal => {
      // sky + ground
      const sky = x.createLinearGradient(0, 0, 0, H);
      if (thermal) { sky.addColorStop(0, '#12042a'); sky.addColorStop(1, '#2a0a3a'); }
      else { sky.addColorStop(0, '#0a1220'); sky.addColorStop(1, '#16202f'); }
      x.fillStyle = sky; x.fillRect(0, 0, W, H);
      x.fillStyle = thermal ? iron(.1) : '#0d141f'; x.fillRect(0, fy + fh, W, H - fy - fh);
      // building body + roofline
      x.fillStyle = thermal ? iron(.2) : '#232d3d'; x.fillRect(fx, fy, fw, fh);
      x.fillStyle = thermal ? iron(.3) : '#2e3a4e'; x.fillRect(fx - 26, fy - 34, fw + 52, 40);
      x.fillRect(fx + fw * .62, fy - 92, 150, 62);
      const cw = fw / cols, ch = fh / rows;
      for (const c of cells) {
        const a = fx + c.col * cw, b = fy + c.row * ch;
        // balcony slab + railing
        x.fillStyle = thermal ? iron(.16 + c.heat * .22) : '#1a2331';
        x.fillRect(a + 8, b + ch - 20, cw - 16, 14);
        x.fillStyle = thermal ? iron(c.heat) : (c.lit ? '#ffd98a' : '#39445a');
        if (thermal && c.heat > .62) { x.save(); x.shadowColor = iron(c.heat); x.shadowBlur = 26; }
        x.fillRect(a + cw * .2, b + ch * .16, cw * .6, ch * .58);
        if (thermal && c.heat > .62) x.restore();
        // window frame cross
        x.fillStyle = thermal ? 'rgba(10,0,20,.55)' : 'rgba(10,14,20,.6)';
        x.fillRect(a + cw * .485, b + ch * .16, 5, ch * .58);
        x.fillRect(a + cw * .2, b + ch * .43, cw * .6, 5);
      }
      // entrance + street lamps + car silhouettes
      x.fillStyle = thermal ? iron(.72) : '#ffca7a';
      x.fillRect(W/2 - 46, fy + fh - 104, 92, 104);
      for (const lx of [300, 1620]) {
        x.strokeStyle = thermal ? iron(.45) : '#3a465c'; x.lineWidth = 8;
        x.beginPath(); x.moveTo(lx, fy + fh + 90); x.lineTo(lx, fy + fh - 130); x.stroke();
        x.fillStyle = thermal ? '#fff' : '#ffe2a8';
        x.save(); x.shadowColor = x.fillStyle; x.shadowBlur = 34;
        x.beginPath(); x.arc(lx, fy + fh - 142, 15, 0, 7); x.fill(); x.restore();
      }
      for (const [carX, heat] of [[600, .5], [1360, .34]]) {
        x.fillStyle = thermal ? iron(heat) : '#141c28';
        rr(x, carX, fy + fh + 44, 300, 62, 22); x.fill();
        rr(x, carX + 56, fy + fh + 6, 180, 52, 20); x.fill();
        x.fillStyle = thermal ? iron(.14) : '#05080d';
        x.beginPath(); x.arc(carX + 66, fy + fh + 106, 27, 0, 7); x.arc(carX + 236, fy + fh + 106, 27, 0, 7); x.fill();
      }
    };
    x.save(); clipSide(true); facade(true); x.restore();
    x.save(); clipSide(false); facade(false); x.restore();
  }
  x.strokeStyle = '#fff'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(splitTop, 0); x.lineTo(splitBot, H); x.stroke();
  txt(x, 'THERMAL', 48, 66, '800 34px ui-monospace, monospace', '#fff');
  txt(x, m ? 'FALSE-COLOUR OF YOUR IMAGE — not a measurement' : 'TEST FACADE — synthetic',
      48, 108, '600 24px ui-monospace, monospace', '#ffd94d');
  txt(x, 'VISIBLE', W - 48, 66, '800 34px ui-monospace, monospace', '#fff', 'right');
  const d = o.data || {};
  for (let i = 0; i < 40; i++) { x.fillStyle = iron(i / 39); x.fillRect(48 + i * 11, H - 150, 11, 26); }
  txt(x, d.scaleLo || 'LO — yours', 48, H - 164, '600 23px ui-monospace, monospace', '#fff');
  txt(x, d.scaleHi || 'HI — yours', 488, H - 164, '600 23px ui-monospace, monospace', '#fff', 'right');
  const sx = splitBot * .58, sy = 430 + Math.sin(t * .8) * 30;
  x.strokeStyle = '#fff'; x.lineWidth = 3;
  x.beginPath(); x.arc(sx, sy, 34, 0, 7); x.stroke();
  x.beginPath(); x.moveTo(sx - 52, sy); x.lineTo(sx + 52, sy); x.moveTo(sx, sy - 52); x.lineTo(sx, sy + 52); x.stroke();
  txt(x, d.spot || 'SPOT — your reading', sx + 64, sy + 10, '700 30px ui-monospace, monospace', '#fff');
  captionBar(x, o.caption || 'Thermal camera — your imagery, your readings', o.source || 'SOURCE: add camera / date credit');
  if (!m) testTag(x, 'TEST MATERIAL — provide real thermal imagery');
  grain(x, t, .04);
}
