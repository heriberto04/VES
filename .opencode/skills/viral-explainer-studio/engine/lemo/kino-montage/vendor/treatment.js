// kino-montage — film treatment layer for VES (MIT).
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

export const MATERIAL = { needs: 'archive footage/photos',
  request: 'Provide archive footage/photos you have rights to, plus the verified figure/date for the constructivist title card; duotone and diagonal type are treatment only.' };
export function frame(t, o = {}) {
  const x = ctx2d(); x.fillStyle = '#ece3d0'; x.fillRect(0, 0, W, H);
  // halftone paper texture
  x.save(); x.fillStyle = 'rgba(90,74,50,.16)';
  for (let gy = 18; gy < H; gy += 26) for (let gx = 18 + (gy % 52 ? 13 : 0); gx < W; gx += 26) {
    x.beginPath(); x.arc(gx, gy, 1.7, 0, 7); x.fill();
  }
  x.restore();
  const slide = easeIn(t, .2, .9);
  x.save(); x.translate(W * .54 + (1 - slide) * 300, 0);
  const real = panel(x, o, 0, 0, 0, W * .46, H * .78, 'TEST ARCHIVE PANEL', 36, 31, t);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgba(140,110,66,.42)'; x.fillRect(0, 0, W * .46, H * .78);
  x.globalCompositeOperation = 'saturation'; x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, W * .46, H * .78);
  x.globalCompositeOperation = 'source-over';
  // tilted archive photo card overlapping the panel, like the poster
  x.save(); x.translate(W * .30, H * .52); x.rotate(-.045);
  x.shadowColor = 'rgba(20,16,10,.5)'; x.shadowBlur = 30; x.shadowOffsetY = 12;
  x.fillStyle = '#f6f1e4'; x.fillRect(-300, -215, 600, 470);
  x.shadowColor = 'transparent';
  panel(x, o, 1, -272, -188, 544, 372, 'TEST ARCHIVE PHOTO', 40, 37, t);
  x.globalCompositeOperation = 'saturation'; x.fillStyle = '#8a8a8a'; x.fillRect(-272, -188, 544, 372);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgba(150,118,74,.4)'; x.fillRect(-272, -188, 544, 372);
  x.globalCompositeOperation = 'source-over';
  txt(x, o.photoCaption || 'ARCHIVE PHOTO — add credit', -272, 232, '600 24px system-ui, sans-serif', '#4a4234');
  x.restore();
  x.restore();
  const d = o.data || {};
  x.save(); x.globalAlpha = easeIn(t, .6);
  txt(x, d.figure || '000', 84, 356, '900 300px system-ui, sans-serif', '#14120e');
  txt(x, d.unit || 'DAYS', 668, 356, '900 80px system-ui, sans-serif', '#14120e');
  txt(x, d.figure2 || '000', 84, 640, '900 300px system-ui, sans-serif', '#d92b1c');
  txt(x, d.unitAlt || 'FLOORS', 668, 640, '900 80px system-ui, sans-serif', '#d92b1c');
  x.restore();
  // black date strip + red diagonal banner
  x.fillStyle = '#14120e'; x.fillRect(84, 706, 880, 64);
  txt(x, (o.dateLine || 'DATE — your archive date and note here').toUpperCase(), 110, 750, '800 34px system-ui, sans-serif', '#ece3d0');
  x.save(); x.translate(W/2, H * .885); x.rotate(-.09);
  x.fillStyle = '#d92b1c'; x.fillRect(-W * .62, -56, W * 1.24, 112);
  txt(x, (o.caption || 'YOUR ARCHIVE STORY — PLACE AND YEARS').toUpperCase(), -W * .45, 20, '800 50px system-ui, sans-serif', '#fff');
  x.restore();
  txt(x, o.source || 'SOURCE: add archive credit here', 90, 824, '600 25px system-ui, sans-serif', '#4a4234');
  if (!real) testTag(x);
  grain(x, t, .06, true);
}
