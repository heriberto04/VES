// satellite-briefing — film treatment layer for VES (MIT).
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

// Generic engine ported upstream: ./engine.js + ./overlay.js (MIT, see headers).
import { makeCamera, project } from './engine.js';
import { brackets as satBrackets, tick, readout, text } from './overlay.js';
export const MATERIAL = { needs: 'real satellite imagery/data',
  request: 'Provide real satellite imagery (plates) with acquisition dates/source and the measured values to brief; camera math, graticule and analyst overlay are the ported engine.' };
export function frame(t, o = {}) {
  const x = ctx2d(); x.fillStyle = '#020409'; x.fillRect(0, 0, W, H);
  const m = mats(o)[0];
  if (m) {
    cover(x, m, 0, 0, W, H);
  } else {
    // planet limb from orbit (synthetic test plate, labelled): black space,
    // curved surface below, atmosphere rim — the poster composition
    const r = mulberry(53);
    for (let i = 0; i < 380; i++) {
      x.fillStyle = `rgba(220,232,255,${.15 + r() * .65})`;
      const s = r() < .06 ? 2.6 : 1.5; x.fillRect(r() * W, r() * H * .62, s, s);
    }
    const cx = W * .62, cy = H + 980, R = 1480;
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip();
    const surf = x.createLinearGradient(0, cy - R, 0, H);
    surf.addColorStop(0, '#7d94a8'); surf.addColorStop(.3, '#5d7488');
    surf.addColorStop(.65, '#43586c'); surf.addColorStop(1, '#26384c');
    x.fillStyle = surf; x.fillRect(0, cy - R, W, H - (cy - R));
    // landmass / cloud texture, abstract
    for (let i = 0; i < 520; i++) {
      const px = r() * W, py = cy - R + Math.pow(r(), 1.6) * (H - (cy - R));
      const rad = 16 + r() * 130;
      x.fillStyle = r() < .42 ? `hsla(${36 + r() * 30} ${22 + r() * 26}% ${34 + r() * 30}% / .34)`
                              : `hsla(${205 + r() * 25} ${18 + r() * 22}% ${52 + r() * 34}% / .3)`;
      x.beginPath(); x.ellipse(px, py, rad, rad * (.32 + r() * .4), r() * .8 - .4, 0, 7); x.fill();
    }
    // terminator shading
    const term = x.createLinearGradient(0, 0, W, 0);
    term.addColorStop(0, 'rgba(2,4,10,.55)'); term.addColorStop(.45, 'rgba(2,4,10,0)');
    term.addColorStop(1, 'rgba(2,4,10,.38)');
    x.fillStyle = term; x.fillRect(0, 0, W, H);
    x.restore();
    // atmosphere rim
    x.save(); x.shadowColor = 'rgba(120,190,255,.9)'; x.shadowBlur = 42;
    x.strokeStyle = 'rgba(165,215,255,.95)'; x.lineWidth = 5;
    x.beginPath(); x.arc(cx, cy, R, Math.PI * 1.12, Math.PI * 1.88); x.stroke();
    x.shadowBlur = 0; x.strokeStyle = 'rgba(120,190,255,.3)'; x.lineWidth = 16;
    x.beginPath(); x.arc(cx, cy, R + 12, Math.PI * 1.14, Math.PI * 1.86); x.stroke();
    x.restore();
  }
  // graticule through the ported camera projection
  const cam = makeCamera({ lat: o.lat ?? 18.2, lon: o.lon ?? -66.4, d: 900, tilt: 24, fov: 34 });
  x.save(); x.strokeStyle = 'rgba(242,245,246,.3)'; x.lineWidth = 1.4;
  for (let lon = -70; lon <= -62; lon += 1) {
    x.beginPath(); let pen = false;
    for (let lat = 12; lat <= 25; lat += .5) {
      const [px, py, vis] = project(cam, lat, lon);
      if (!vis) { pen = false; continue; }
      pen ? x.lineTo(px, py) : x.moveTo(px, py); pen = true;
    }
    x.stroke();
  }
  for (let lat = 14; lat <= 23; lat += 1) {
    x.beginPath(); let pen = false;
    for (let lon = -71; lon <= -61; lon += .5) {
      const [px, py, vis] = project(cam, lat, lon);
      if (!vis) { pen = false; continue; }
      pen ? x.lineTo(px, py) : x.moveTo(px, py); pen = true;
    }
    x.stroke();
  }
  x.restore();
  const [tx, ty] = project(cam, o.lat ?? 18.2, o.lon ?? -66.4);
  const p = easeIn(t, .6, 1.4);
  satBrackets(x, tx - 190 * p, ty - 140 * p, tx + 190 * p, ty + 140 * p, { len: 40, alpha: .95 });
  tick(x, tx, ty, 22);
  const d = o.data || {};
  readout(x, 1330, 640, { label: d.label || 'EXAMPLE MEASUREMENT', value: d.value || '0%',
    note: d.note || 'replace with your measured value', alpha: easeIn(t, 1) });
  // title block, left, like the poster
  x.save(); x.globalAlpha = easeIn(t, .4);
  txt(x, o.title || 'Satellite briefing', 84, 300, '300 84px Georgia, serif', '#f2f5f6');
  txt(x, o.place || 'PLACE — add yours', 88, 362, '600 33px system-ui, sans-serif', 'rgba(242,245,246,.92)');
  txt(x, o.source || 'SOURCE: add imagery credit + date', 88, 410, '500 26px system-ui, sans-serif', 'rgba(242,245,246,.68)');
  x.restore();
  x.fillStyle = '#f2f5f6'; x.fillRect(84, 990, 260, 5);
  text(x, d.scale || 'SCALE — add yours', 84, 972, { font: '500 24px ui-monospace, monospace' });
  txt(x, o.caption || 'Satellite briefing — your imagery, measured', W/2, 1036, '700 34px system-ui, sans-serif', 'rgba(242,245,246,.94)', 'center');
  if (!m) testTag(x, 'TEST PLATE — synthetic limb, replace with real imagery');
  grain(x, t, .03);
}
