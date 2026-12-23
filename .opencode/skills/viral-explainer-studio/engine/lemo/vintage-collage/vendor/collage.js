// Vintage Engraving Collage — MINIMAL HONEST LAYER (not a separable upstream
// JS engine). Upstream (lemo-opuscar styles/vintage-collage/demo/) bakes its
// paper parts offline with Python (src/collage_lib.py: paper texture, torn
// masks, flat papers, ink cutouts from archive images, engraving screen) and
// composites baked PNGs in index.html. No archive material is bundled here:
// this layer provides the cutting-table operations in Canvas 2D — torn
// coloured papers, perforated stamp frame, halftone/engraved cutout of a
// SUPPLIED image (archive engraving/photo the author provides), ransom
// letters, drop shadows — so a film scene can collage real material.
// Palette/concepts after Lemo-Opuscar by Lemomo (LemoLab), MIT (see
// ../../LEMO-OPUSCAR-MIT.txt). MATERIAL REQUIRED: archive engravings/photos.
import { clamp, mulberry } from '/shared/lib.js';

export const PAL = {
  paper: '#ECDFC2', card: '#F6EEDB', ink: '#221C17', ochre: '#C65F3A',
  teal: '#2F7F7A', mustard: '#E1AB3B', red: '#C8463F', blue: '#2F5D8C',
};
const EDGE = '#B49D78';

// Aged paper ground with fibres + mottle (deterministic).
let groundCache = null;
export function ground(ctx, W = 1920, H = 1080) {
  if (!groundCache) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), r = mulberry(11);
    g.fillStyle = PAL.paper; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { // low-frequency mottle
      g.fillStyle = `rgba(${150 + r() * 60},${120 + r() * 45},${70 + r() * 35},${0.05 + r() * 0.06})`;
      g.beginPath(); g.ellipse(r() * W, r() * H, 60 + r() * 260, 40 + r() * 160, r() * 3, 0, 7); g.fill();
    }
    for (let i = 0; i < 14000; i++) {
      g.fillStyle = r() < .5 ? 'rgba(120,95,60,.10)' : 'rgba(255,248,230,.14)';
      g.fillRect(r() * W, r() * H, 1.7, 1.7);
    }
    const gr = g.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 1180);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(110,85,50,0.32)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    groundCache = cv;
  }
  ctx.drawImage(groundCache, 0, 0);
}

// Torn-edge polygon around a rect (jittered perimeter, seeded).
export function tornPath(x, y, w, h, { seed = 1, rough = 7, step = 46 } = {}) {
  const r = mulberry(seed), pts = [];
  const edge = (x0, y0, x1, y1) => {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let i = 0; i < n; i++) {
      const u = i / n;
      pts.push([x0 + (x1 - x0) * u + (r() - .5) * rough * 2, y0 + (y1 - y0) * u + (r() - .5) * rough * 2]);
    }
  };
  edge(x, y, x + w, y); edge(x + w, y, x + w, y + h); edge(x + w, y + h, x, y + h); edge(x, y + h, x, y);
  const p = new Path2D();
  pts.forEach(([px, py], i) => i ? p.lineTo(px, py) : p.moveTo(px, py));
  p.closePath();
  return p;
}

// One torn coloured paper with fringe edge, mottle and drop shadow.
const paperSprites = new Map();
export function flatPaper(ctx, { x, y, w, h, color, seed = 1, rot = 0, rough = 7, shadow = 0.34 }) {
  const key = [w, h, color, seed, rough, shadow].join('|');
  if (!paperSprites.has(key)) {
    const pad = 40, cv = document.createElement('canvas');
    cv.width = w + pad * 2; cv.height = h + pad * 2;
    const g = cv.getContext('2d'); g.translate(pad, pad);
    flatPaperDraw(g, { x: 0, y: 0, w, h, color, seed, rot: 0, rough, shadow });
    paperSprites.set(key, cv);
  }
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot);
  ctx.drawImage(paperSprites.get(key), -w / 2 - 40, -h / 2 - 40);
  ctx.restore();
}
function flatPaperDraw(ctx, { x, y, w, h, color, seed = 1, rot = 0, rough = 7, shadow = 0.34 }) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.translate(-w / 2, -h / 2);
  const path = tornPath(0, 0, w, h, { seed, rough });
  ctx.save(); ctx.translate(9, 13); ctx.globalAlpha = shadow;
  ctx.fillStyle = 'rgb(62,40,22)'; ctx.fill(path); ctx.restore();
  ctx.fillStyle = EDGE; ctx.save(); ctx.translate(2.5, 3); ctx.fill(path); ctx.restore();
  ctx.fillStyle = color; ctx.fill(path);
  ctx.save(); ctx.clip(path);
  const r = mulberry(seed * 7 + 3);
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = r() < .5 ? 'rgba(0,0,0,.055)' : 'rgba(255,250,235,.07)';
    ctx.fillRect(r() * w, r() * h, 2.2, 2.2);
  }
  ctx.restore(); ctx.restore();
}

// Perforated stamp: card + punched holes + inner printed frame.
// drawInner(ctx, w, h) paints the stamp picture (archive cutout or plate).
export function stamp(ctx, { x, y, w, h, rot = 0, frame = PAL.red, drawInner, seed = 5 }) {
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.translate(-w / 2, -h / 2);
  ctx.save(); ctx.translate(10, 15); ctx.globalAlpha = 0.36;
  ctx.fillStyle = 'rgb(62,40,22)'; ctx.fillRect(0, 0, w, h); ctx.restore();
  ctx.fillStyle = PAL.card; ctx.fillRect(0, 0, w, h);
  const r = mulberry(seed);
  for (let i = 0; i < 500; i++) { ctx.fillStyle = 'rgba(130,105,70,.08)'; ctx.fillRect(r() * w, r() * h, 2, 2); }
  const m = Math.min(w, h) * 0.075;
  ctx.save(); ctx.beginPath(); ctx.rect(m, m, w - 2 * m, h - 2 * m); ctx.clip();
  ctx.fillStyle = frame; ctx.fillRect(m, m, w - 2 * m, h - 2 * m);
  const m2 = m * 1.9;
  ctx.fillStyle = PAL.card; ctx.fillRect(m2, m2, w - 2 * m2, h - 2 * m2);
  if (drawInner) { ctx.save(); ctx.translate(m2, m2); drawInner(ctx, w - 2 * m2, h - 2 * m2); ctx.restore(); }
  ctx.restore();
  // perforation holes punched along the edge (paper colour showing through)
  ctx.fillStyle = PAL.paper;
  const pr = Math.min(w, h) * 0.028, gap = pr * 3.1;
  for (let px = gap / 2; px < w; px += gap) for (const py of [0, h]) { ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill(); }
  for (let py = gap / 2; py < h; py += gap) for (const px of [0, w]) { ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill(); }
  ctx.restore();
}

// Halftone/engraved cutout of a supplied image: re-screen its luminance as
// ink dots (news clipping) or horizontal engraved lines, in one ink colour.
// img: HTMLImageElement/canvas supplied by the author (archive material).
const cutoutCache = new WeakMap();
export function screenedCutout(ctx, img, { x, y, w, h, ink = PAL.blue, mode = 'halftone', step = 7, rot = 0, paper = PAL.card }) {
  const key = [w, h, ink, mode, step, paper].join('|');
  let per = cutoutCache.get(img);
  if (!per) { per = new Map(); cutoutCache.set(img, per); }
  if (per.has(key)) {
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot);
    ctx.drawImage(per.get(key), -w / 2, -h / 2); ctx.restore(); return;
  }
  const sprite = document.createElement('canvas'); sprite.width = w; sprite.height = h;
  screenedCutoutDraw(sprite.getContext('2d'), img, { x: 0, y: 0, w, h, ink, mode, step, rot: 0, paper });
  per.set(key, sprite);
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot);
  ctx.drawImage(sprite, -w / 2, -h / 2); ctx.restore();
}
function screenedCutoutDraw(ctx, img, { x, y, w, h, ink = PAL.blue, mode = 'halftone', step = 7, rot = 0, paper = PAL.card }) {
  const sw = Math.max(2, Math.round(w / step)), sh = Math.max(2, Math.round(h / step));
  const tmp = document.createElement('canvas'); tmp.width = sw; tmp.height = sh;
  const tg = tmp.getContext('2d', { willReadFrequently: true });
  tg.drawImage(img, 0, 0, sw, sh);
  const d = tg.getImageData(0, 0, sw, sh).data;
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = paper; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink;
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
    const k = (j * sw + i) * 4;
    const lum = (d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11) / 255;
    const tone = clamp(1 - lum);
    if (tone < 0.06) continue;
    if (mode === 'engrave') {
      const lw = tone * step * 0.92;
      ctx.fillRect(i * step, j * step + (step - lw) / 2, step + 0.6, lw);
    } else {
      const r = Math.sqrt(tone) * step * 0.62;
      ctx.beginPath(); ctx.arc(i * step + step / 2, j * step + step / 2, r, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

// Ransom letters: each glyph on its own torn paper chip, mixed fonts/inks.
export function ransom(ctx, str, { x, y, size = 92, seed = 3, families = ['Georgia,serif'], inks = [PAL.ink], papers = [PAL.card, '#EFE3C8', PAL.ink] }) {
  const r = mulberry(seed);
  let cx = x;
  [...str].forEach((ch, i) => {
    if (ch === ' ') { cx += size * 0.55; return; }
    const fam = families[Math.floor(r() * families.length)];
    const paper = papers[Math.floor(r() * papers.length)];
    const ink = paper === PAL.ink ? PAL.card : inks[Math.floor(r() * inks.length)];
    ctx.save(); ctx.font = `700 ${size}px ${fam}`;
    const cw = ctx.measureText(ch).width + size * 0.34, chh = size * 1.28;
    ctx.translate(cx + cw / 2, y + (r() - .5) * size * 0.16);
    ctx.rotate((r() - .5) * 0.14);
    ctx.save(); ctx.translate(5, 7); ctx.globalAlpha = 0.32;
    ctx.fillStyle = 'rgb(62,40,22)';
    ctx.fill(tornPath(-cw / 2, -chh / 2, cw, chh, { seed: seed + i, rough: 3.5, step: 30 })); ctx.restore();
    ctx.fillStyle = paper;
    ctx.fill(tornPath(-cw / 2, -chh / 2, cw, chh, { seed: seed + i, rough: 3.5, step: 30 }));
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ch, 0, size * 0.04);
    ctx.restore();
    cx += cw + size * 0.07;
  });
  return cx - x;
}

// Typed label strip (typewriter slip taped over the collage).
export function label(ctx, str, { x, y, size = 30, family = '"Courier New",monospace', rot = -0.02, seed = 9 }) {
  ctx.save(); ctx.font = `700 ${size}px ${family}`;
  const w = ctx.measureText(str).width + size * 1.1, h = size * 1.75;
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.translate(-w / 2, -h / 2);
  ctx.save(); ctx.translate(4, 6); ctx.globalAlpha = 0.3;
  ctx.fillStyle = 'rgb(62,40,22)';
  ctx.fill(tornPath(0, 0, w, h, { seed, rough: 3, step: 34 })); ctx.restore();
  ctx.fillStyle = '#F3EAD2'; ctx.fill(tornPath(0, 0, w, h, { seed, rough: 3, step: 34 }));
  ctx.fillStyle = PAL.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(str, w / 2, h / 2 + 1);
  ctx.restore();
}
