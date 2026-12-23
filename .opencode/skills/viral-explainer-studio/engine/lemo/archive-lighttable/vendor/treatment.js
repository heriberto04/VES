// archive-lighttable — film treatment layer for VES (MIT).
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

export const MATERIAL = { needs: 'archive photos/documents',
  request: 'Provide archive photos/documents (film strips, plates, prints) you have rights to, with catalogue/source notes; light table, loupe and brackets are treatment only.' };
export function frame(t, o = {}) {
  const x = ctx2d();
  const g = x.createRadialGradient(W/2, H/2, 120, W/2, H/2, 1050);
  g.addColorStop(0, '#f4f1e8'); g.addColorStop(.7, '#d8d2c2'); g.addColorStop(1, '#8f887a');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // one large archive plate on the light table, sprocket strips top/bottom
  const a = 170, b = 152, w = W - 340, h = 664;
  x.save(); x.shadowColor = 'rgba(30,26,20,.45)'; x.shadowBlur = 36; x.shadowOffsetY = 14;
  x.fillStyle = '#191713'; x.fillRect(a - 26, b - 58, w + 52, h + 116); x.restore();
  const real = panel(x, o, 0, a, b, w, h, 'TEST ARCHIVE FRAME', 40, 71, t);
  x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip();
  x.globalCompositeOperation = 'saturation'; x.fillStyle = '#7d7d7d'; x.fillRect(a, b, w, h);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgba(216,190,140,.48)'; x.fillRect(a, b, w, h);
  x.globalCompositeOperation = 'source-over';
  // analyst annotations: circle + leader lines + labels
  const p = easeIn(t, .7, 1.3);
  x.strokeStyle = 'rgba(255,250,238,.92)'; x.lineWidth = 5;
  x.beginPath(); x.ellipse(a + w * .38, b + h * .42, 250 * p + 1, 185 * p + 1, -.05, .3, .3 + Math.PI * 2 * p); x.stroke();
  x.strokeStyle = '#ff5a3c'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(a + w * .38 + 230, b + h * .3); x.lineTo(a + w * .68, b + 120); x.stroke();
  x.fillStyle = '#ff5a3c'; x.beginPath(); x.arc(a + w * .38 + 230, b + h * .3, 8, 0, 7); x.fill();
  x.fillStyle = 'rgba(15,13,10,.82)'; x.fillRect(a + w * .68, b + 84, 360, 52);
  txt(x, o.note || 'DETAIL — label yours', a + w * .68 + 20, b + 119, '700 27px ui-monospace, monospace', '#f4f1e8');
  x.restore();
  x.fillStyle = '#f4f1e8';
  for (let i = 0; i < 24; i++) { const sx = a - 8 + i * (w + 16) / 24; rr(x, sx, b - 44, 36, 30, 5); x.fill(); rr(x, sx, b + h + 14, 36, 30, 5); x.fill(); }
  // loupe, smaller and offset to the lower-right of the plate
  const lx = W - 360 + Math.sin(t * .5) * 40, ly = 700 + Math.cos(t * .4) * 24;
  x.save(); x.beginPath(); x.arc(lx, ly, 158, 0, 7); x.clip();
  const m = mats(o)[1] || mats(o)[0];
  if (m) cover(x, m, lx - 320, ly - 320, 640, 640);
  else placeholder(x, lx - 320, ly - 320, 640, 640, 'TEST — MAGNIFIED', 44, 75, t);
  x.globalCompositeOperation = 'saturation'; x.fillStyle = '#7d7d7d'; x.fillRect(lx - 158, ly - 158, 316, 316);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgba(216,190,140,.42)'; x.fillRect(lx - 158, ly - 158, 316, 316);
  x.globalCompositeOperation = 'source-over';
  const sheen = x.createLinearGradient(lx - 158, ly - 158, lx + 158, ly + 158);
  sheen.addColorStop(0, 'rgba(255,255,255,.22)'); sheen.addColorStop(.45, 'rgba(255,255,255,0)');
  x.fillStyle = sheen; x.fillRect(lx - 158, ly - 158, 316, 316);
  x.restore();
  x.strokeStyle = '#23201b'; x.lineWidth = 14; x.beginPath(); x.arc(lx, ly, 164, 0, 7); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; x.beginPath(); x.arc(lx, ly, 154, 0, 7); x.stroke();
  txt(x, o.catalogue || 'CATALOGUE No. — add yours', W/2, 84, '700 29px ui-monospace, monospace', '#3a352c', 'center');
  txt(x, '×2.5', W - 170, 84, '700 34px ui-monospace, monospace', '#ff5a3c', 'right');
  captionBar(x, o.caption || 'Archive light table — your frames, examined', o.source || 'SOURCE: add archive credit here');
  if (!real) testTag(x);
  grain(x, t, .045, true);
}
