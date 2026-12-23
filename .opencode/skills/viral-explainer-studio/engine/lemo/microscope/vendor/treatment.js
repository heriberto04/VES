// microscope — film treatment layer for VES (MIT).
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

export const MATERIAL = { needs: 'real microscopy imagery',
  request: 'Provide real microscopy imagery with magnification/scale and source; scale bar, readouts and annotation brackets are treatment only — values come from your data.' };
export function frame(t, o = {}) {
  const x = ctx2d();
  const m = mats(o)[0];
  const d = o.data || {};
  if (m) {
    cover(x, m, 0, 0, W, H);
  } else {
    // bright-field slide: cream ground, one irregular stained specimen
    const g = x.createRadialGradient(W/2, H/2 - 40, 120, W/2, H/2, 1150);
    g.addColorStop(0, '#fbf7ee'); g.addColorStop(.72, '#f1e9d8'); g.addColorStop(1, '#d9cdb2');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const cx = W/2, cy = 470, r = mulberry(43);
    const blob = [];
    for (let i = 0; i <= 72; i++) {
      const ang = i / 72 * Math.PI * 2;
      const rad = 330 * (1 + .16 * Math.sin(ang * 3 + 1.2) + .11 * Math.sin(ang * 5 + .4) + .06 * Math.sin(ang * 9));
      blob.push([cx + Math.cos(ang) * rad * 1.28, cy + Math.sin(ang) * rad * .82]);
    }
    x.save();
    x.shadowColor = 'rgba(90,40,50,.35)'; x.shadowBlur = 34; x.shadowOffsetY = 12;
    x.beginPath(); blob.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.closePath();
    const sg = x.createRadialGradient(cx - 120, cy - 90, 60, cx, cy, 560);
    sg.addColorStop(0, '#c65a72'); sg.addColorStop(.55, '#a03a56'); sg.addColorStop(1, '#6e2440');
    x.fillStyle = sg; x.fill();
    x.shadowColor = 'transparent'; x.clip();
    // tissue texture: cells, nuclei, blue vein strokes
    for (let i = 0; i < 1500; i++) {
      const px = cx + (r() - .5) * 880, py = cy + (r() - .5) * 560, rad = 4 + r() * 20;
      x.fillStyle = `hsla(${338 + r() * 26} ${42 + r() * 34}% ${30 + r() * 34}% / .5)`;
      x.beginPath(); x.ellipse(px, py, rad, rad * (.55 + r() * .6), r() * 3, 0, 7); x.fill();
    }
    x.strokeStyle = 'rgba(70,110,190,.55)'; x.lineWidth = 4; x.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      x.beginPath(); let px = cx + (r() - .5) * 700, py = cy + (r() - .5) * 420; x.moveTo(px, py);
      for (let k = 0; k < 5; k++) { px += (r() - .5) * 240; py += (r() - .5) * 150; x.lineTo(px, py); }
      x.stroke();
    }
    for (let i = 0; i < 340; i++) {
      x.fillStyle = `rgba(46,16,58,${.35 + r() * .45})`;
      x.beginPath(); x.arc(cx + (r() - .5) * 840, cy + (r() - .5) * 520, 2.5 + r() * 5.5, 0, 7); x.fill();
    }
    x.restore();
    x.strokeStyle = 'rgba(110,36,64,.65)'; x.lineWidth = 4;
    x.beginPath(); blob.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.closePath(); x.stroke();
    // focus ring sweep
    const p = easeIn(t, .6, 1.6);
    x.strokeStyle = 'rgba(30,30,40,.4)'; x.lineWidth = 3;
    x.beginPath(); x.arc(cx, cy, 110 + p * 250, 0, 7); x.stroke();
  }
  const dark = !m;
  const read = (a, b, label, value, col) => {
    x.save(); x.fillStyle = dark ? 'rgba(20,16,22,.88)' : 'rgba(8,6,10,.78)';
    rr(x, a, b, 330, 122, 10); x.fill();
    txt(x, label, a + 26, b + 42, '600 24px system-ui, sans-serif', 'rgba(255,255,255,.75)');
    txt(x, value, a + 24, b + 102, '800 56px system-ui, sans-serif', col); x.restore();
  };
  x.save(); x.globalAlpha = easeIn(t, .5);
  read(70, 700, d.labelA || 'EXAMPLE READING A', d.valueA || '0.0%', '#7fd0ff');
  read(W - 400, 700, d.labelB || 'EXAMPLE READING B', d.valueB || '0.0%', '#ffd94d');
  x.restore();
  brackets(x, 790, 330, 340, 260, dark ? 'rgba(30,26,34,.75)' : 'rgba(255,255,255,.85)', 42, 4);
  x.fillStyle = dark ? 'rgba(251,247,238,.88)' : 'rgba(8,6,10,.6)'; x.fillRect(800, 286, 330, 40);
  txt(x, d.region || 'REGION — label yours', 812, 314, '700 26px system-ui, sans-serif', dark ? '#2a2430' : '#fff');
  // scale bar with end ticks, bottom centre like the poster
  const sx = W/2 - 190;
  x.fillStyle = dark ? '#241e2a' : '#fff'; x.fillRect(sx, 906, 380, 9);
  x.fillRect(sx, 892, 7, 36); x.fillRect(sx + 373, 892, 7, 36);
  txt(x, d.scale || 'SCALE — add yours', W/2, 962, '600 27px ui-monospace, monospace', dark ? '#2a2430' : '#fff', 'center');
  txt(x, o.caption || 'Under the microscope — your sample, your readings', W/2, 1022, '800 40px system-ui, sans-serif', dark ? '#241e2a' : '#fff', 'center');
  txt(x, o.source || 'SOURCE: add lab / dataset credit', W - 70, 74, '500 25px system-ui, sans-serif', dark ? 'rgba(36,30,42,.72)' : 'rgba(255,255,255,.85)', 'right');
  if (!m) testTag(x, 'TEST FIELD — synthetic, replace with real microscopy');
  grain(x, t, .03);
}
