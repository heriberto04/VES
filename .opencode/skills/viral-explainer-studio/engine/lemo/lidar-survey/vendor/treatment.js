// lidar-survey — film treatment layer for VES (MIT).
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

export const MATERIAL = { needs: 'real LiDAR/scan data',
  request: 'Provide real LiDAR/scan data as points ([x,y,z] arrays via data.points) or a scan image, with survey source/date; point rendering and survey HUD are treatment only.' };
export function frame(t, o = {}) {
  const x = ctx2d(); x.fillStyle = '#060809'; x.fillRect(0, 0, W, H);
  const m = mats(o)[0];
  if (m) { cover(x, m, 0, 0, W, H); x.fillStyle = 'rgba(6,8,10,.55)'; x.fillRect(0, 0, W, H); }
  const pts = (o.data && o.data.points) || null;
  const scanX = ((t % 5) / 5) * W;
  if (pts) {
    const ang = -.6 + t * .06, ca = Math.cos(ang), sa = Math.sin(ang);
    const draw = pts.map(p => {
      const rx = p[0] * ca - p[1] * sa, ry = p[0] * sa + p[1] * ca;
      return [W/2 + rx * 13, 780 - p[2] * 13 + ry * 5.2, ry, p[2]];
    }).sort((a, b) => a[2] - b[2]);
    for (const p of draw) {
      const hgt = clamp(((p[3] ?? 0) + 8) / 22);
      const near = Math.max(0, 1 - Math.abs(p[0] - scanX) / 130);
      x.fillStyle = near > .05 ? `rgba(255,214,90,${.35 + .65 * near})`
        : `hsla(${95 + hgt * 40} 65% ${36 + hgt * 40}% / .92)`;
      const s = near > .05 ? 3.4 : 2.6; x.fillRect(p[0], p[1], s, s);
    }
  } else {
    // dense perspective point plane (synthetic test terrain, labelled):
    // rows recede to a horizon, height shapes the surface, scan band sweeps
    const height = (u, v) =>
      .16 * Math.sin(u * 9.1 + v * 4.2) * Math.cos(v * 7.3 - u * 2.6)
      + .2 * Math.exp(-((u - .68) ** 2 + (v - .42) ** 2) * 14)
      + .22 * Math.exp(-((u - .3) ** 2 + (v - .6) ** 2) * 18)
      + (Math.abs(u - .52) < .012 || Math.abs(v - .3) < .012 ? .12 : 0);
    const r = mulberry(31);
    for (let row = 0; row < 150; row++) {
      const v = row / 149;                       // 0 far .. 1 near
      const yBase = 300 + Math.pow(v, 1.7) * 640;
      const spread = 240 + Math.pow(v, 1.4) * 1500;
      const n = Math.floor(26 + v * 130);
      for (let i = 0; i < n; i++) {
        const u = (i + r() * .8) / n;
        const px = W/2 + (u - .5) * spread;
        const hgt = height(u, 1 - v);
        const py = yBase - hgt * (60 + v * 300);
        const near = Math.max(0, 1 - Math.abs(px - scanX) / 110);
        const s = .8 + v * 2.6;
        x.fillStyle = near > .04 ? `rgba(255,224,120,${.3 + .7 * near})`
          : `hsla(${88 + hgt * 130} 72% ${30 + hgt * 95 + v * 14}% / ${.35 + v * .65})`;
        x.fillRect(px, py, s, s);
      }
    }
  }
  x.fillStyle = 'rgba(255,214,90,.13)'; x.fillRect(scanX - 3, 90, 6, 830);
  // readout, right side like the poster
  const d = o.data || {};
  x.save(); x.globalAlpha = easeIn(t, .8);
  x.fillStyle = 'rgba(4,6,8,.72)'; rr(x, W - 560, 372, 500, 262, 14); x.fill();
  txt(x, d.label || 'EXAMPLE COVERAGE', W - 84, 430, '700 29px ui-monospace, monospace', 'rgba(255,255,255,.8)', 'right');
  txt(x, d.value || '00.0%', W - 80, 548, '800 128px system-ui, sans-serif', '#ff8a2a', 'right');
  txt(x, d.note || 'replace with your measured value', W - 84, 604, '500 27px system-ui, sans-serif', 'rgba(255,255,255,.66)', 'right');
  x.restore();
  txt(x, o.survey || 'SURVEY — add site, date and source', 70, 96, '700 30px ui-monospace, monospace', '#f2f5f6');
  txt(x, pts ? pts.length.toLocaleString() + ' points (your data)' : 'SYNTHETIC TEST TERRAIN — not survey data',
      70, 142, '500 26px ui-monospace, monospace', pts ? 'rgba(255,255,255,.75)' : '#ffd94d');
  captionBar(x, o.caption || 'LiDAR survey — what the points reveal', o.sub || 'Example caption; replace with your documented reading.');
  if (!pts && !m) testTag(x, 'TEST DATA — provide real LiDAR/scan points');
  grain(x, t, .035);
}
