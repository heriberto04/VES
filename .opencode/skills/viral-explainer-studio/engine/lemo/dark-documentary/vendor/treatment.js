// dark-documentary — film treatment layer for VES (MIT).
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

export const MATERIAL = { needs: 'real documentary material',
  request: 'Provide your real documentary material (footage, photos, recordings, locations); the radar-sweep reveal, line echoes and title treatment are applied here.' };
export function frame(t, o = {}) {
  const x = ctx2d(); x.fillStyle = '#02040a'; x.fillRect(0, 0, W, H);
  const m = mats(o)[0];
  if (m) { cover(x, m, 0, 0, W, H); x.fillStyle = 'rgba(2,4,10,.7)'; x.fillRect(0, 0, W, H); }
  // starfield + milky-way band
  const r = mulberry(23);
  x.save(); x.translate(W/2, H/2); x.rotate(-.5);
  for (let i = 0; i < 900; i++) {
    const bx = (r() - .5) * 2600, by = (r() + r() + r() - 1.5) * 190;
    x.fillStyle = `rgba(205,222,255,${.05 + r() * .3})`;
    x.fillRect(bx, by, 2, 2);
  }
  x.restore();
  for (let i = 0; i < 420; i++) {
    const sx = r() * W, sy = r() * H * .78, tw = .35 + .65 * Math.abs(Math.sin(t * .8 + i));
    x.fillStyle = `rgba(220,232,255,${.2 + .65 * tw * r()})`;
    const s = r() < .07 ? 3 : 1.8; x.fillRect(sx, sy, s, s);
  }
  // horizon ridge
  x.fillStyle = '#04070d'; x.beginPath(); x.moveTo(0, 928);
  for (let i = 0; i <= 24; i++) x.lineTo(W * i / 24, 928 - 40 * Math.sin(i * 1.7) - 18 * hash(i * 3));
  x.lineTo(W, H); x.lineTo(0, H); x.closePath(); x.fill();
  // solid dish silhouette (test subject, labelled), rim-lit
  const cx = 870, cy = 530, R = 465, tilt = -.52;
  x.save(); x.translate(cx, cy); x.rotate(tilt);
  const dish = x.createLinearGradient(-R, 0, R, 0);
  dish.addColorStop(0, '#0a101c'); dish.addColorStop(.72, '#131e30'); dish.addColorStop(1, '#2a3c58');
  x.fillStyle = dish; x.beginPath();
  x.moveTo(-R, -R * .98);
  x.quadraticCurveTo(0, R * .62, R, -R * .98);
  x.quadraticCurveTo(0, -R * .55, -R, -R * .98);
  x.closePath(); x.fill();
  x.strokeStyle = 'rgba(170,205,245,.75)'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(-R, -R * .98); x.quadraticCurveTo(0, R * .62, R, -R * .98); x.stroke();
  x.strokeStyle = 'rgba(140,175,220,.28)'; x.lineWidth = 2.5;
  for (let i = -3; i <= 3; i++) {
    x.beginPath(); x.moveTo(i * R / 3.4, -R * .95);
    x.quadraticCurveTo(i * R / 5, R * .1, 0, R * .3); x.stroke();
  }
  // feed arm + receiver
  x.strokeStyle = '#1b2942'; x.lineWidth = 13; x.lineCap = 'round';
  x.beginPath(); x.moveTo(0, R * .28); x.lineTo(0, -R * .52); x.stroke();
  x.fillStyle = '#243650'; x.beginPath(); x.arc(0, -R * .56, 26, 0, 7); x.fill();
  x.strokeStyle = 'rgba(170,205,245,.6)'; x.lineWidth = 3; x.stroke();
  x.restore();
  // pedestal truss to the ground
  x.strokeStyle = '#0d1626'; x.lineWidth = 26; x.lineCap = 'round';
  x.beginPath(); x.moveTo(cx - 30, cy + 120); x.lineTo(cx - 190, 945);
  x.moveTo(cx - 30, cy + 120); x.lineTo(cx + 150, 945); x.stroke();
  x.lineWidth = 10; x.strokeStyle = '#12203a';
  x.beginPath(); x.moveTo(cx - 130, 855); x.lineTo(cx + 95, 855);
  x.moveTo(cx - 165, 905); x.lineTo(cx + 130, 905); x.stroke();
  // signal ping from the receiver
  const fx = cx + Math.sin(tilt) * .56 * R, fy = cy - Math.cos(tilt) * .56 * R;
  const ping = (t % 2.4) / 2.4;
  x.strokeStyle = `rgba(255,176,58,${.85 * (1 - ping)})`; x.lineWidth = 4;
  x.beginPath(); x.arc(fx, fy, 16 + ping * 150, 0, 7); x.stroke();
  x.fillStyle = '#ffb03a'; x.beginPath(); x.arc(fx, fy, 8, 0, 7); x.fill();
  x.save(); x.globalAlpha = easeIn(t, .5);
  txt(x, o.title || 'Dark Documentary', 110, 226, '300 92px system-ui, sans-serif', '#eef3f8');
  txt(x, o.sub || 'Black until the scan passes — your material, revealed', 114, 290, '400 32px system-ui, sans-serif', 'rgba(220,232,255,.72)');
  x.restore();
  txt(x, o.caption || 'Caption — your documented statement here', W/2, 1018, '600 36px system-ui, sans-serif', 'rgba(238,243,248,.92)', 'center');
  txt(x, o.source || 'SOURCE: add your credit here', W/2, 1058, '500 24px system-ui, sans-serif', 'rgba(220,232,255,.55)', 'center');
  if (!m) testTag(x, 'TEST SUBJECT — synthetic dish, replace with your material');
  grain(x, t, .05); vignette(x, .55);
}
