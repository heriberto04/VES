// Halftone Dossier — film engine (no separable upstream engine exists).
// Upstream (lemo-opuscar styles/halftone-dossier/demo/) has no engine module:
// the whole demo (SVG stage, cat character, story scenes) lives in index.html
// and fetch_fonts.mjs only downloads fonts. This file adapts the generic
// print helpers from that index.html (palette, halftone dot field, paper
// grain, caption bar, stamp, per-character pop) to Canvas 2D so a film scene
// can draw into the capture canvas. Character/story/brand content excluded.
// Original helpers: Lemo-Opuscar by Lemomo (LemoLab), MIT (see
// ../../LEMO-OPUSCAR-MIT.txt). Fonts are not bundled; pass family names.
import { clamp, seg, lerp, mulberry } from '/shared/lib.js';

export const C = {
  paper: '#F4ECDD', navy: '#1D2340', blue: '#2E55D6', pink: '#FF5A87',
  yellow: '#FFC628', orange: '#F58A34', ored: '#D9621E', cream: '#FFF4E2',
  red: '#E8384F', mint: '#56C29E',
};
export const back = p => { const c = 1.9; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
export const pop = (t, t0, d = 0.35) => t < t0 ? 0 : back(seg(t, t0, t0 + d));

// Paper: mottling + grain + vignette + centre fold (upstream buildPaper).
const paperCache = new Map(); // keyed by size: vertical/horizontal differ
export function paper(ctx, W = 1920, H = 1080) {
  const key = W + 'x' + H;
  if (!paperCache.has(key)) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), r = mulberry(3);
    g.fillStyle = C.paper; g.fillRect(0, 0, W, H);
    const small = document.createElement('canvas'); small.width = 96; small.height = 54;
    const sg = small.getContext('2d'), sim = sg.createImageData(96, 54);
    for (let i = 0; i < sim.data.length; i += 4) {
      const v = 242 + r() * 13;
      sim.data[i] = sim.data[i + 1] = sim.data[i + 2] = v; sim.data[i + 3] = 255;
    }
    sg.putImageData(sim, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.imageSmoothingEnabled = true; g.drawImage(small, 0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = r() < .5 ? 'rgba(120,100,80,.10)' : 'rgba(255,250,235,.16)';
      g.fillRect(r() * W, r() * H, 1.6, 1.6);
    }
    const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W,H)*.37, W / 2, H / 2, Math.hypot(W,H)*.6);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(120,100,80,0.30)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(140,120,100,0.20)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2 + 2, H); g.stroke();
    paperCache.set(key, cv);
  }
  ctx.drawImage(paperCache.get(key), 0, 0);
}

// Halftone dots: f(x,y) -> 0..1 dot size (upstream halftone()).
export function halftone(ctx, { x0 = 0, y0 = 0, w = 1920, h = 1080, step = 22, angle = 15, color, f, maxK = 0.62, alpha = 1 }) {
  const a = angle * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const n = Math.ceil(Math.hypot(w, h) / step / 2) + 2;
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.globalCompositeOperation = 'multiply';
  ctx.beginPath();
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const u = i * step, v = j * step;
    const x = x0 + w / 2 + u * ca - v * sa, y = y0 + h / 2 + u * sa + v * ca;
    if (x < x0 - step || x > x0 + w + step || y < y0 - step || y > y0 + h + step) continue;
    const s = clamp(f(x, y)); if (s < 0.05) continue;
    const r = s * step * maxK;
    ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fill(); ctx.restore();
}
export const radial = (cx, cy, R, pw = 1.2) => (x, y) => Math.pow(clamp(1 - Math.hypot(x - cx, y - cy) / R), pw);
export const edge = (R = 900, pw = 1.6) => (x, y) => Math.pow(clamp(Math.hypot(x - 960, y - 540) / R - 0.35), pw) * 1.3;

// Per-character headline with misregistration shadow + pop-in (upstream chars/charsPop).
export function chars(ctx, str, { x, y, size, family, weight = 900, fill = C.navy, shadow, t = 9, t0 = 0, stagger = 0.05 }) {
  ctx.save(); ctx.font = `${weight} ${size}px ${family}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const arr = [...str], widths = arr.map(ch => ctx.measureText(ch).width);
  let cx = x;
  arr.forEach((ch, i) => {
    const p = seg(t, t0 + i * stagger, t0 + i * stagger + 0.38);
    if (p > 0) {
      const s = Math.max(0.01, back(p)), sq = 1 + 0.25 * Math.sin(p * Math.PI) * (1 - p);
      ctx.save();
      ctx.translate(cx + widths[i] / 2, y + 60 * (1 - p));
      ctx.scale(s / sq, s * sq);
      if (shadow) { ctx.fillStyle = shadow.fill; ctx.globalCompositeOperation = 'multiply'; ctx.fillText(ch, shadow.dx, shadow.dy); ctx.globalCompositeOperation = 'source-over'; }
      ctx.fillStyle = fill; ctx.fillText(ch, 0, 0);
      ctx.restore();
    }
    cx += widths[i];
  });
  ctx.restore();
  return cx - x;
}

// Caption bar: navy rounded bar, pink offset plate (upstream caption()).
export function caption(ctx, parts, { x = 960, y = 980, size = 46, family, t = 9, t0 = 0 }) {
  const p = seg(t, t0, t0 + 0.4); if (p <= 0) return;
  ctx.save(); ctx.font = `900 ${size}px ${family}`;
  const w = parts.reduce((a, [s]) => a + ctx.measureText(s).width, 0);
  const padX = 34, hgt = size * 1.7;
  ctx.translate(x, y + 40 * (1 - p)); ctx.rotate(-0.6 * Math.PI / 180);
  ctx.globalAlpha = seg(t, t0, t0 + 0.12);
  ctx.fillStyle = C.pink; ctx.beginPath(); ctx.roundRect(-w / 2 - padX + 8, -hgt / 2 + 8, w + padX * 2, hgt, 14); ctx.fill();
  ctx.fillStyle = C.navy; ctx.beginPath(); ctx.roundRect(-w / 2 - padX, -hgt / 2, w + padX * 2, hgt, 14); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  let cx = -w / 2;
  for (const [s, col] of parts) { ctx.fillStyle = col || C.cream; ctx.fillText(s, cx, 2); cx += ctx.measureText(s).width; }
  ctx.restore();
}

// Rubber stamp (upstream stampEl/stampAnim, without the SVG ink filter).
export function stamp(ctx, str, { x, y, size = 120, color = C.red, family, rot = -8, t = 9, t0 = 0 }) {
  if (t < t0 - 0.09) return;
  const p = seg(t, t0 - 0.09, t0);
  const scale = lerp(2.6, 1, p * p * p);
  ctx.save(); ctx.font = `900 ${size}px ${family}`;
  const w = ctx.measureText(str).width + size * 0.7, h = size * 1.5;
  ctx.translate(x, y); ctx.rotate(rot * Math.PI / 180); ctx.scale(scale, scale);
  ctx.globalAlpha = p < 1 ? 0.3 + 0.7 * p : 0.92;
  ctx.globalCompositeOperation = 'multiply';
  ctx.strokeStyle = color; ctx.lineWidth = size * 0.09;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 22); ctx.stroke();
  ctx.lineWidth = size * 0.032;
  ctx.beginPath(); ctx.roundRect(-w / 2 + size * 0.16, -h / 2 + size * 0.16, w - size * 0.32, h - size * 0.32, 12); ctx.stroke();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(str, 0, 4);
  ctx.restore();
}

// Starburst badge (dossier "pow" shape, generic).
export function burst(ctx, { x, y, r = 150, points = 14, fill = C.yellow, stroke = C.navy, lw = 7, rot = 0, t = 9, t0 = 0 }) {
  const s = pop(t, t0); if (s <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = i / (points * 2) * Math.PI * 2, rr = i % 2 ? r * 0.72 : r;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.restore();
}

// --- VES film additions (original code, 2026-12-23): dossier furniture ---
// Continuous idle drift for pinned exhibits (deterministic in t, seconds).
export const drift = (t, amp = 6, period = 7, phase = 0) =>
  Math.sin((t / period + phase) * Math.PI * 2) * amp;

// Halftone-screen a supplied image/canvas (author exhibit photo) as ink
// dots: luminance -> dot size, optional second ink for the shadows.
const screenCache = new WeakMap();
export function screenImage(ctx, img, { x, y, w, h, ink = C.navy, ink2 = null, step = 11, angle = 15, paper = C.cream }) {
  const key = [w, h, ink, ink2, step, angle, paper].join('|');
  let per = screenCache.get(img);
  if (!per) { per = new Map(); screenCache.set(img, per); }
  if (!per.has(key)) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    const sw = Math.max(2, Math.round(w / step)), sh = Math.max(2, Math.round(h / step));
    const tmp = document.createElement('canvas'); tmp.width = sw; tmp.height = sh;
    const tg = tmp.getContext('2d', { willReadFrequently: true });
    tg.drawImage(img, 0, 0, sw, sh);
    const d = tg.getImageData(0, 0, sw, sh).data;
    g.fillStyle = paper; g.fillRect(0, 0, w, h);
    // Axis-aligned dot grid (rows offset half a step): rotating the grid
    // would rotate the screened image itself. `angle` kept for API compat.
    for (const [col, lo, hi] of ink2 ? [[ink2, .16, .55], [ink, .55, 1.01]] : [[ink, 0, 1.01]]) {
      g.fillStyle = col; g.beginPath();
      for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
        const k = (j * sw + i) * 4;
        const tone = 1 - (d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11) / 255;
        if (tone < lo || tone >= hi || tone < .05) continue;
        const px = i * step + step / 2 + (j % 2 ? step / 2 : 0) - step / 4;
        const py = j * step + step / 2;
        const r = Math.sqrt(tone) * step * .6;
        g.moveTo(px + r, py); g.arc(px, py, r, 0, Math.PI * 2);
      }
      g.fill();
    }
    per.set(key, cv);
  }
  ctx.drawImage(per.get(key), x, y);
}

// Mugshot height chart: ruled lines + numbers behind the subject.
export function heightChart(ctx, { x, y, w, h, family, top = 190, stepCm = 10, ink = C.navy }) {
  ctx.save(); ctx.strokeStyle = ink; ctx.fillStyle = ink;
  ctx.font = `700 ${Math.max(20, h * .032)}px ${family}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const rows = Math.floor(top / stepCm);
  for (let i = 0; i <= rows; i++) {
    const yy = y + (i / rows) * h, major = i % 2 === 0;
    ctx.globalAlpha = major ? .55 : .25; ctx.lineWidth = major ? 3 : 1.6;
    ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke();
    if (major) { ctx.globalAlpha = .8; ctx.fillText(String(top - i * stepCm), x + 10, yy - h * .02); }
  }
  ctx.restore();
}

// Exhibit card: taped photo plate with halftone field, giant numeral and
// typed label. draw(ctx,w,h) paints the subject area (e.g. screenImage).
export function exhibit(ctx, { x, y, w, h, rot = 0, t = 9, t0 = 0, numeral = '', label = '', family, draw, field = C.pink }) {
  const p = pop(t, t0, .5); if (p <= 0) return;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2 + drift(t, 5, 8, x * .001));
  ctx.rotate(rot + drift(t, .004, 9, y * .001)); ctx.scale(p, p);
  ctx.translate(-w / 2, -h / 2);
  ctx.save(); ctx.translate(12, 18); ctx.globalAlpha = .3;
  ctx.fillStyle = '#5a4632'; ctx.fillRect(0, 0, w, h); ctx.restore();
  ctx.fillStyle = '#FFFDF4'; ctx.fillRect(0, 0, w, h);
  const m = w * .055, iw = w - 2 * m, ih = h - m * 2 - h * .13;
  ctx.save(); ctx.beginPath(); ctx.rect(m, m, iw, ih); ctx.clip();
  ctx.fillStyle = C.cream; ctx.fillRect(m, m, iw, ih);
  halftone(ctx, { x0: m, y0: m, w: iw, h: ih, step: Math.max(14, iw * .035),
    color: field, f: radial(m + iw / 2, m + ih * .42, iw * .85), alpha: .5 });
  if (draw) { ctx.save(); ctx.translate(m, m); draw(ctx, iw, ih); ctx.restore(); }
  ctx.restore();
  ctx.strokeStyle = C.navy; ctx.lineWidth = 4; ctx.strokeRect(m, m, iw, ih);
  if (numeral) {
    ctx.font = `900 ${h * .3}px ${family}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = C.blue;
    ctx.fillText(numeral, w - m * .4 + 5, h - m * .2 + 5);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = C.red;
    ctx.fillText(numeral, w - m * .4, h - m * .2);
  }
  if (label) {
    ctx.font = `700 ${Math.max(22, h * .038)}px ${family}`;
    ctx.textAlign = 'left'; ctx.fillStyle = C.navy;
    ctx.fillText(label, m, h - m * .55);
  }
  // tape corners
  ctx.fillStyle = 'rgba(232,214,150,.75)';
  for (const [tx, ty, tr] of [[-14, -10, -.7], [w - 86, -12, .6]]) {
    ctx.save(); ctx.translate(tx + 50, ty + 16); ctx.rotate(tr);
    ctx.fillRect(-50, -16, 100, 32); ctx.restore();
  }
  ctx.restore();
}

// Red evidence string between two pins, sagging and swaying with t.
export function stringPin(ctx, x0, y0, x1, y1, { t = 0, sag = 60, color = C.red } = {}) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag + drift(t, 7, 6, x0 * .002);
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
  for (const [px, py] of [[x0, y0], [x1, y1]]) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(px, py, 13, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath(); ctx.arc(px - 4, py - 4, 4.5, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// Folder tab strip across the top of the file.
export function folderTab(ctx, { x, y, w, label, family, fill = C.yellow }) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, 54); ctx.lineTo(0, 14); ctx.quadraticCurveTo(0, 0, 16, 0);
  ctx.lineTo(w * .68, 0); ctx.lineTo(w * .74, 26); ctx.lineTo(w, 26);
  ctx.lineTo(w, 54); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = C.navy; ctx.lineWidth = 4; ctx.stroke();
  ctx.font = `900 30px ${family}`; ctx.fillStyle = C.navy;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 22, 30);
  ctx.restore();
}
