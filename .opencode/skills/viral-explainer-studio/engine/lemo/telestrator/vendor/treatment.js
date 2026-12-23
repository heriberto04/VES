// telestrator — film treatment layer for VES (MIT).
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

export const MATERIAL = { needs: 'real match footage',
  request: 'Provide match footage/photos you have rights to (freeze frames work); telestrator arrows, spotlight and score bug are treatment only — no broadcaster branding.' };
export function frame(t, o = {}) {
  const x = ctx2d();
  const m = mats(o)[0];
  // perspective pitch: pitch coords (0..1, 0..1) -> screen trapezoid
  const P = (u, v) => [W/2 + (u - .5) * (760 + v * 1020), 120 + v * 800];
  if (m) cover(x, m, 0, 0, W, H);
  else {
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0e3d1e'); g.addColorStop(.35, '#17632f'); g.addColorStop(1, '#1d7a38');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // mowing stripes in perspective
    for (let i = 0; i < 10; i++) {
      if (i % 2) continue;
      x.fillStyle = 'rgba(255,255,255,.055)'; x.beginPath();
      const [x1, y1] = P(i / 10, 0), [x2] = P((i + 1) / 10, 0), [x3, y3] = P((i + 1) / 10, 1), [x4] = P(i / 10, 1);
      x.moveTo(x1, y1); x.lineTo(x2, y1); x.lineTo(x3, y3); x.lineTo(x4, y3); x.closePath(); x.fill();
    }
    // grass speckle
    const rg = mulberry(15);
    for (let i = 0; i < 1600; i++) {
      x.fillStyle = `rgba(${20 + rg() * 60},${110 + rg() * 80},40,${.12 + rg() * .2})`;
      x.fillRect(rg() * W, 110 + rg() * (H - 110), 3, 2);
    }
    const line = (pts, lw = 5) => {
      x.strokeStyle = 'rgba(255,255,255,.88)'; x.lineWidth = lw; x.beginPath();
      pts.forEach(([u, v], i) => { const [px, py] = P(u, v); i ? x.lineTo(px, py) : x.moveTo(px, py); });
      x.stroke();
    };
    line([[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]);
    line([[.5, 0], [.5, 1]]);
    line([[0, .28], [.16, .28], [.16, .72], [0, .72]]);
    line([[1, .28], [.84, .28], [.84, .72], [1, .72]]);
    // centre circle as perspective ellipse
    const [ccx, ccy] = P(.5, .5);
    x.strokeStyle = 'rgba(255,255,255,.88)'; x.lineWidth = 5;
    x.beginPath(); x.ellipse(ccx, ccy, 215, 108, 0, 0, 7); x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(ccx, ccy, 6, 0, 7); x.fill();
    // players: shadow + body + head, scaled by depth
    const r = mulberry(9);
    const players = [];
    for (let i = 0; i < 18; i++) players.push([.08 + r() * .84, .1 + r() * .82, i % 2]);
    players.sort((p1, p2) => p1[1] - p2[1]);
    for (const [u, v, team] of players) {
      const [px, py] = P(u, v), s = .45 + v * .85;
      x.fillStyle = 'rgba(0,0,0,.35)';
      x.beginPath(); x.ellipse(px + 8 * s, py + 4, 26 * s, 8 * s, 0, 0, 7); x.fill();
      x.fillStyle = team ? '#f2f2f2' : '#1d2432';
      rr(x, px - 11 * s, py - 52 * s, 22 * s, 42 * s, 8 * s); x.fill();
      x.fillStyle = team ? '#d8b48f' : '#8a5a3c';
      x.beginPath(); x.arc(px, py - 62 * s, 10 * s, 0, 7); x.fill();
      x.strokeStyle = team ? '#f2f2f2' : '#1d2432'; x.lineWidth = 6 * s; x.lineCap = 'round';
      x.beginPath(); x.moveTo(px - 5 * s, py - 12 * s); x.lineTo(px - 10 * s, py); 
      x.moveTo(px + 5 * s, py - 12 * s); x.lineTo(px + 11 * s, py); x.stroke();
    }
    // ball
    const [bx, by] = P(.38, .74);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(bx + 6, by + 8, 20, 6, 0, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(bx, by, 15, 0, 7); x.fill();
    x.fillStyle = '#222'; x.beginPath(); x.arc(bx - 4, by - 3, 5, 0, 7); x.fill();
  }
  // spotlight + glowing dashed trajectory, animated in
  const p = easeIn(t, .5, 1.6);
  const [sx0, sy0] = P(.38, .74), [sx1, sy1] = P(.66, .42);
  x.save();
  const sg = x.createRadialGradient(sx1, sy1, 60, sx1, sy1, 480);
  sg.addColorStop(0, 'rgba(255,240,170,.2)'); sg.addColorStop(1, 'transparent');
  x.fillStyle = sg; x.fillRect(0, 0, W, H);
  x.shadowColor = 'rgba(255,217,77,.85)'; x.shadowBlur = 16;
  x.strokeStyle = '#ffd94d'; x.lineWidth = 10; x.lineCap = 'round'; x.setLineDash([30, 20]);
  x.beginPath(); x.moveTo(sx0, sy0);
  const ex = sx0 + (sx1 - sx0) * p, ey = sy0 + (sy1 - sy0) * p - Math.sin(p * Math.PI) * 90;
  x.quadraticCurveTo((sx0 + ex) / 2, Math.min(sy0, ey) - 120, ex, ey); x.stroke();
  x.setLineDash([]);
  x.fillStyle = '#ffd94d'; x.beginPath();
  x.moveTo(ex + 48, ey - 16); x.lineTo(ex - 28, ey - 38); x.lineTo(ex - 10, ey + 32); x.closePath(); x.fill();
  x.lineWidth = 8;
  x.beginPath(); x.ellipse(sx1, sy1, 205 * p + 1, 82 * p + 1, -.1, 0, 7); x.stroke();
  x.restore();
  x.fillStyle = '#ffd94d'; rr(x, W - 430, 44, 380, 62, 6); x.fill();
  txt(x, o.tag || 'FREEZE FRAME', W - 240, 87, '900 36px system-ui, sans-serif', '#111', 'center');
  const d = o.data || {};
  x.fillStyle = 'rgba(8,10,14,.92)'; rr(x, W/2 - 470, H - 112, 940, 76, 8); x.fill();
  x.fillStyle = '#ffd94d'; x.fillRect(W/2 - 470, H - 112, 10, 76);
  txt(x, d.score || 'HOME 0 — 0 AWAY   00\'', W/2 - 420, H - 62, '800 36px ui-monospace, monospace', '#fff');
  txt(x, o.caption || 'Telestrator — your analysis here', W/2 + 110, H - 62, '700 35px system-ui, sans-serif', '#fff');
  if (!m) testTag(x, 'TEST PITCH — replace with your match footage');
  grain(x, t, .03); vignette(x, .28);
}
