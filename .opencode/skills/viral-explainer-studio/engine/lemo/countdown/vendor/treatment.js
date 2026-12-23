// countdown — film treatment layer for VES (MIT).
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

export const MATERIAL = { needs: 'real event/footage material',
  request: 'Provide your own (or licensed) event footage/photos for the feed grid, the real event name and the true T-zero time; the clock and checklist are treatment only.' };
export function frame(t, o = {}) {
  const x = ctx2d(); x.fillStyle = '#05070a'; x.fillRect(0, 0, W, H);
  // one main feed + two stacked side feeds (poster layout)
  let real = panel(x, o, 0, 24, 24, 1226, 606, 'TEST MAIN FEED', 210, 21, t);
  real &= panel(x, o, 1, 1270, 24, 626, 293, 'TEST FEED 2', 192, 24, t + .7);
  real &= panel(x, o, 2, 1270, 337, 626, 293, 'TEST FEED 3', 160, 27, t + 1.4);
  [[24, 24, 'CAM 1 — MAIN'], [1270, 24, 'CAM 2'], [1270, 337, 'CAM 3']].forEach(([a, b, s]) => {
    x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 2;
    x.strokeRect(a, b, a === 24 ? 1226 : 626, a === 24 ? 606 : 293);
    x.fillStyle = 'rgba(5,7,10,.72)'; x.fillRect(a + 16, b + 16, 34 + s.length * 15, 44);
    x.fillStyle = '#e8321e'; x.beginPath(); x.arc(a + 38, b + 38, 9, 0, 7); x.fill();
    txt(x, s, a + 58, b + 47, '700 25px ui-monospace, monospace', '#fff');
  });
  // comparison bars under the main feed, like the poster
  const d = o.data || {};
  const bars = [[d.barALabel || 'EXAMPLE A', d.barA ?? .82, '#ff5a1e', d.barAValue || 'example'],
                [d.barBLabel || 'EXAMPLE B', d.barB ?? .55, '#8b95a3', d.barBValue || 'example']];
  bars.forEach(([label, f, col, val], i) => {
    const y = 682 + i * 62;
    txt(x, label, 40, y + 30, '700 25px system-ui, sans-serif', 'rgba(255,255,255,.85)');
    x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(300, y, 760, 34);
    x.fillStyle = col; x.fillRect(300, y, 760 * clamp(f) * easeIn(t, .5 + i * .3, 1.2), 34);
    txt(x, val, 1080, y + 30, '600 25px system-ui, sans-serif', '#fff');
  });
  const remain = Math.max(0, (o.tMinus ?? 10) - t);
  const mm = String(Math.floor(remain / 60)).padStart(2, '0'), ss = (remain % 60).toFixed(1).padStart(4, '0');
  txt(x, 'T-', 40, 1010, '800 132px ui-monospace, monospace', '#ff5a1e');
  txt(x, mm + ':' + ss, 238, 1010, '800 132px ui-monospace, monospace', remain < 5 ? '#ff4a33' : '#fff');
  const items = o.checklist || ['Example check one', 'Example check two', 'Example check three', 'Example check four'];
  items.slice(0, 4).forEach((s, i) => {
    const done = t > 1 + i * 1.4;
    txt(x, done ? '✓' : '○', 1290, 724 + i * 52, '700 31px system-ui, sans-serif', done ? '#3ddc74' : 'rgba(255,255,255,.5)');
    txt(x, s, 1342, 724 + i * 52, '500 30px system-ui, sans-serif', done ? '#fff' : 'rgba(255,255,255,.55)');
  });
  txt(x, o.caption || 'Countdown — your event', 1290, 972, '800 35px system-ui, sans-serif', '#fff');
  txt(x, o.sub || 'Clock counts from the tMinus you supply.', 1292, 1020, '400 27px system-ui, sans-serif', 'rgba(255,255,255,.7)');
  if (!real) testTag(x);
  grain(x, t, .035);
}
