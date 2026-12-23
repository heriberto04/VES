// Vintage Engraving Collage — film engine (no separable upstream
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
const groundCache = new Map(); // keyed by size: vertical/horizontal differ
export function ground(ctx, W = 1920, H = 1080) {
  const key = W + 'x' + H;
  if (!groundCache.has(key)) {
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
    const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W,H)*.39, W / 2, H / 2, Math.hypot(W,H)*.62);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(110,85,50,0.32)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    groundCache.set(key, cv);
  }
  ctx.drawImage(groundCache.get(key), 0, 0);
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

// --- VES film additions (original code, 2026-12-23): cutting-table extras ---
// Continuous idle flutter for pinned scraps (deterministic in t, seconds).
export const flutter = (t, amp = .006, period = 8, phase = 0) =>
  Math.sin((t / period + phase) * Math.PI * 2) * amp;

// Translucent washi tape strip with torn ends and fibre streaks.
export function tape(ctx, { x, y, w = 260, h = 64, rot = -.5, color = 'rgba(222,196,138,.72)', seed = 4 }) {
  const r = mulberry(seed);
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  const jag = () => (r() - .5) * 14;
  ctx.moveTo(-w / 2 + jag(), -h / 2);
  ctx.lineTo(w / 2 + jag(), -h / 2 + jag() * .4);
  ctx.lineTo(w / 2 + jag(), h / 2);
  ctx.lineTo(-w / 2 + jag(), h / 2 + jag() * .4);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = .35; ctx.strokeStyle = 'rgba(120,95,55,.8)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    const yy = -h / 2 + r() * h;
    ctx.beginPath(); ctx.moveTo(-w / 2 + r() * 30, yy);
    ctx.lineTo(w / 2 - r() * 30, yy + (r() - .5) * 6); ctx.stroke();
  }
  ctx.restore();
}

// Circular postmark cancel: ring text + wavy killer lines, stamps in.
export function postmark(ctx, { x, y, r = 120, text = 'CORREO · 1927 ·', family = 'Georgia,serif', ink = PAL.ink, t = 9, t0 = 0, rot = -.18 }) {
  const p = clamp((t - t0) / .3); if (p <= 0) return;
  const s = 1 + (1 - p) * 1.4;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.globalAlpha = .78 * p; ctx.strokeStyle = ink; ctx.fillStyle = ink;
  ctx.globalCompositeOperation = 'multiply';
  ctx.lineWidth = r * .045;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
  ctx.lineWidth = r * .02;
  ctx.beginPath(); ctx.arc(0, 0, r * .68, 0, 7); ctx.stroke();
  ctx.font = `700 ${r * .21}px ${family}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  [...text].forEach((ch, i) => {
    const a = (i / text.length) * Math.PI * 2 - Math.PI / 2;
    ctx.save(); ctx.rotate(a); ctx.translate(0, -r * .84); ctx.fillText(ch, 0, 0); ctx.restore();
  });
  ctx.font = `700 ${r * .3}px ${family}`;
  ctx.fillText('★', 0, 2);
  ctx.lineWidth = r * .05; ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    for (let px = 0; px <= r * 1.7; px += 8)
      ctx.lineTo(r * .95 + px, -r * .34 + k * r * .34 + Math.sin(px / r * 9) * r * .07);
    ctx.stroke();
  }
  ctx.restore();
}

// Wax seal: irregular blob, embossed initial.
export function seal(ctx, { x, y, r = 74, letter = 'A', family = 'Georgia,serif', color = PAL.red, seed = 8, t = 9, t0 = 0 }) {
  const p = clamp((t - t0) / .35); if (p <= 0) return;
  const rng = mulberry(seed), s = 1 + (1 - p) * .9;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha = .35 + .65 * p;
  ctx.save(); ctx.translate(6, 9); ctx.globalAlpha *= .35;
  ctx.fillStyle = 'rgb(62,40,22)';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.restore();
  ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const a = i / 28 * Math.PI * 2, rr = r * (.9 + rng() * .17);
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, r * .72, 0, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(255,235,220,.9)';
  ctx.font = `700 ${r * .95}px ${family}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(letter, 0, r * .05);
  ctx.restore();
}

// Procedural engraved plate (stand-in when the author has no archive
// engraving to supply): hatched sky, rayed sun, cross-hatched hills,
// ruled sea and a sailing ship, all in one ink on card. Deterministic;
// `t` only drifts the sea lines so the plate breathes in a held shot.
const plateCache = new Map();
export function engravedPlate(ctx, { x, y, w, h, ink = PAL.ink, paper = '#EFE4C8', seed = 6, t = 0 }) {
  const key = [w, h, ink, paper, seed].join('|');
  if (!plateCache.has(key)) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'), r = mulberry(seed * 31 + 7);
    g.fillStyle = paper; g.fillRect(0, 0, w, h);
    g.strokeStyle = ink; g.lineCap = 'round';
    const horizon = h * .62;
    // sky: horizontal hatch, denser at top
    for (let yy = 6; yy < horizon; yy += 7) {
      g.globalAlpha = .16 + .3 * (1 - yy / horizon); g.lineWidth = 1.6;
      g.beginPath();
      for (let px = 0; px <= w; px += 26)
        g.lineTo(px, yy + Math.sin(px * .01 + yy) * 1.6 + (r() - .5) * 1.4);
      g.stroke();
    }
    // sun disc + rays
    const sx = w * .72, sy = h * .26, sr = Math.min(w, h) * .13;
    g.globalAlpha = .9; g.lineWidth = 2.4;
    g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.stroke();
    g.beginPath(); g.arc(sx, sy, sr * .78, 0, 7); g.stroke();
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      g.beginPath();
      g.moveTo(sx + Math.cos(a) * sr * 1.12, sy + Math.sin(a) * sr * 1.12);
      g.lineTo(sx + Math.cos(a) * sr * (1.45 + (i % 2) * .35),
               sy + Math.sin(a) * sr * (1.45 + (i % 2) * .35));
      g.stroke();
    }
    // hills: two cross-hatched ridges
    for (const [base, amp, ph, alpha] of [[horizon, h * .2, 1.2, .55], [horizon + h * .05, h * .13, 4.1, .8]]) {
      g.save(); g.beginPath(); g.moveTo(0, base);
      for (let px = 0; px <= w; px += 18)
        g.lineTo(px, base - Math.abs(Math.sin(px / w * 5.2 + ph)) * amp);
      g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.clip();
      g.globalAlpha = alpha; g.lineWidth = 1.7;
      for (let d = -h; d < w; d += 9) {
        g.beginPath(); g.moveTo(d, h); g.lineTo(d + h * .7, base - amp); g.stroke();
      }
      g.restore();
      g.globalAlpha = .95; g.lineWidth = 2.6; g.beginPath();
      for (let px = 0; px <= w; px += 18) {
        const yy = base - Math.abs(Math.sin(px / w * 5.2 + ph)) * amp;
        px ? g.lineTo(px, yy) : g.moveTo(px, yy);
      }
      g.stroke();
    }
    // sea: ruled lines with wave breaks
    g.lineWidth = 1.8;
    for (let yy = horizon + h * .1; yy < h - 4; yy += 9) {
      g.globalAlpha = .35 + .4 * ((yy - horizon) / (h - horizon));
      let px = (r() * 60) | 0;
      while (px < w) {
        const len = 40 + r() * 130;
        g.beginPath(); g.moveTo(px, yy); g.lineTo(Math.min(w, px + len), yy); g.stroke();
        px += len + 18 + r() * 40;
      }
    }
    // ship silhouette with hatched sails
    const bx = w * .34, by = horizon + h * .16, bs = Math.min(w, h);
    g.globalAlpha = .96; g.fillStyle = ink;
    g.beginPath();
    g.moveTo(bx - bs * .17, by); g.lineTo(bx + bs * .17, by);
    g.lineTo(bx + bs * .11, by + bs * .075); g.lineTo(bx - bs * .11, by + bs * .075);
    g.closePath(); g.fill();
    g.strokeStyle = ink; g.lineWidth = 3.4;
    for (const mx of [-.07, .05]) {
      g.beginPath(); g.moveTo(bx + bs * mx, by);
      g.lineTo(bx + bs * mx, by - bs * .3); g.stroke();
    }
    g.fillStyle = paper;
    for (const [mx, sw2, sh2] of [[-.07, .15, .13], [-.07, .13, .1], [.05, .14, .12], [.05, .115, .09]]) {
      const top = by - bs * .3 + (sh2 > .11 ? 0 : bs * .15);
      g.beginPath();
      g.moveTo(bx + bs * mx, top);
      g.quadraticCurveTo(bx + bs * (mx + sw2), top + bs * sh2 * .5, bx + bs * mx, top + bs * sh2);
      g.closePath(); g.fill(); g.globalAlpha = .85; g.lineWidth = 2; g.stroke();
      g.save(); g.clip(); g.globalAlpha = .4; g.lineWidth = 1.4;
      for (let d = 0; d < bs * .16; d += 6) {
        g.beginPath(); g.moveTo(bx + bs * mx + d, top);
        g.lineTo(bx + bs * mx + d - bs * .03, top + bs * sh2); g.stroke();
      }
      g.restore(); g.globalAlpha = .96;
    }
    g.fillStyle = ink; // pennant
    g.beginPath(); g.moveTo(bx + bs * .05, by - bs * .3);
    g.lineTo(bx + bs * .13, by - bs * .285); g.lineTo(bx + bs * .05, by - bs * .27);
    g.closePath(); g.fill();
    // plate border, double rule
    g.globalAlpha = .9; g.lineWidth = 3; g.strokeRect(7, 7, w - 14, h - 14);
    g.lineWidth = 1.2; g.strokeRect(15, 15, w - 30, h - 30);
    plateCache.set(key, cv);
  }
  ctx.drawImage(plateCache.get(key), x, y);
  // breathing sea glints over the cached plate (continuous motion)
  ctx.save(); ctx.strokeStyle = ink; ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const yy = y + h * (.78 + (i % 5) * .045);
    const px = x + ((i * 173 + t * 55) % Math.max(60, w - 120));
    ctx.globalAlpha = .3 + .22 * Math.sin(t * 1.7 + i * 2.1);
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(px, yy); ctx.lineTo(px + 44, yy); ctx.stroke();
  }
  ctx.restore();
}
