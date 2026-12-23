// Colored-pencil science illustration — ORIGINAL VES film engine.
//
// Upstream (Lemo-Opuscar by Lemomo (LemoLab), styles/colored-pencil/) has
// ZERO separable engine modules: the whole demo is one monolithic main.js
// bound to its story, voice lines, glyph data and fetch() calls, so no
// upstream code is ported here. This file is new VES code that only
// provides the generic drawing primitives a bespoke scene needs to read
// as colored pencil on paper: directional hatch fills with paper showing
// through, jittered multi-pass outlines, scribbled foliage blobs and
// recursive branch/root lines. Everything is seeded and deterministic in
// its arguments; `progress` (0..1) reveals strokes in a fixed order so a
// scene can animate the drawing being made.
import { mulberry, clamp } from '/shared/lib.js';

export const PAPER = '#f6f1e3';
export const INK = '#3a3128';

function pathPoly(ctx, poly) {
  ctx.beginPath();
  poly.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
}

// Warm paper with fibre speckle (deterministic per seed).
const paperCache = new Map(); // keyed by size+seed (long films redraw paper)
export function paper(ctx, w, h, seed = 1) {
  const key = w + 'x' + h + '|' + seed;
  if (paperCache.has(key)) { ctx.drawImage(paperCache.get(key), 0, 0); return; }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  const rng = mulberry(seed * 7919 + 13);
  for (let i = 0; i < 2600; i++) {
    const x = rng() * w, y = rng() * h, l = 2 + rng() * 7;
    g.strokeStyle = rng() < .5 ? 'rgba(120,100,70,.05)' : 'rgba(255,255,255,.16)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (rng() - .5) * 2); g.stroke();
  }
  paperCache.set(key, cv);
  ctx.drawImage(cv, 0, 0);
}

// Directional pencil hatch inside a polygon. Short overlapping strokes at
// `ang`, paper gaps between rows, alpha/width jitter per stroke; a second
// lighter cross pass when `cross` is set. This is the core pencil read:
// colour is built from visible strokes, never a flat fill.
export function hatch(ctx, poly, o = {}) {
  const col = o.col || '#7fa04a', ang = o.ang ?? -0.6, gap = o.gap ?? 7;
  const wdt = o.w ?? 2.6, alpha = o.alpha ?? .55, seed = o.seed ?? 1;
  const progress = clamp(o.progress ?? 1);
  if (progress <= 0) return;
  const rng = mulberry(seed * 104729 + 7);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const diag = Math.hypot(x1 - x0, y1 - y0);
  ctx.save();
  pathPoly(ctx, poly); ctx.clip();
  ctx.lineCap = 'round';
  const passes = o.cross ? [[ang, 1], [ang + 1.15, .45]] : [[ang, 1]];
  for (const [a, k] of passes) {
    const dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    const rows = Math.ceil(diag / gap);
    const upto = Math.floor(rows * progress);
    for (let r = 0; r < upto; r++) {
      const off = -diag / 2 + r * gap + (rng() - .5) * gap * .5;
      // break each row into pencil-length segments with lifts
      let s = -diag / 2 + (rng() - .5) * 30;
      while (s < diag / 2) {
        const len = 34 + rng() * 90;
        const jx = (rng() - .5) * 2.4, jy = (rng() - .5) * 2.4;
        ctx.strokeStyle = col;
        ctx.globalAlpha = alpha * k * (.55 + rng() * .6);
        ctx.lineWidth = wdt * (.7 + rng() * .6);
        ctx.beginPath();
        ctx.moveTo(cx + dx * s + nx * off + jx, cy + dy * s + ny * off + jy);
        ctx.lineTo(cx + dx * (s + len) + nx * off + (rng() - .5) * 3,
                   cy + dy * (s + len) + ny * off + (rng() - .5) * 3);
        ctx.stroke();
        s += len + 4 + rng() * 22;
      }
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// Jittered outline: 2-3 thin passes slightly offset, like a pencil going
// over its own line. `progress` draws a prefix of the polyline.
export function outline(ctx, pts, o = {}) {
  const col = o.col || INK, wdt = o.w ?? 2.2, seed = o.seed ?? 1;
  const progress = clamp(o.progress ?? 1);
  if (progress <= 0 || pts.length < 2) return;
  const rng = mulberry(seed * 31337 + 5);
  const P = o.closed ? [...pts, pts[0]] : pts;
  let total = 0; const lens = [];
  for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); lens.push(l); total += l; }
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let pass = 0; pass < (o.passes ?? 2); pass++) {
    ctx.strokeStyle = col;
    ctx.globalAlpha = (o.alpha ?? .8) * (pass ? .45 : 1);
    ctx.lineWidth = wdt * (pass ? .7 : 1);
    ctx.beginPath();
    let budget = total * progress, started = false;
    for (let i = 1; i < P.length && budget > 0; i++) {
      const [ax, ay] = P[i - 1], [bx, by] = P[i];
      const u = Math.min(1, budget / (lens[i - 1] || 1));
      const ex = ax + (bx - ax) * u, ey = ay + (by - ay) * u;
      const j = () => (rng() - .5) * 2.6;
      if (!started) { ctx.moveTo(ax + j(), ay + j()); started = true; }
      // midpoint wobble so long segments are not ruler-straight
      ctx.lineTo((ax + ex) / 2 + j() * 1.6, (ay + ey) / 2 + j() * 1.6);
      ctx.lineTo(ex + j(), ey + j());
      budget -= lens[i - 1];
    }
    ctx.stroke();
  }
  ctx.restore(); ctx.globalAlpha = 1;
}

// Scribbled foliage blob: clusters of short curved strokes in layered
// greens, denser/darker at the bottom, paper flecks left at the top.
export function scribbleBlob(ctx, cx, cy, r, o = {}) {
  const cols = o.cols || ['#4e7d33', '#6da544', '#93c25e', '#c4dc8a'];
  const seed = o.seed ?? 1, progress = clamp(o.progress ?? 1);
  const rng = mulberry(seed * 65599 + 3);
  const n = Math.round((o.n ?? 340) * progress);
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, rr = r * Math.sqrt(rng());
    const x = cx + Math.cos(a) * rr * 1.18, y = cy + Math.sin(a) * rr * .82;
    const depth = clamp((y - (cy - r)) / (2 * r));       // 0 top .. 1 bottom
    const col = cols[Math.min(cols.length - 1,
      Math.floor((1 - depth) * cols.length * (.55 + rng() * .6)))];
    const la = rng() * Math.PI * 2, len = 9 + rng() * 20;
    ctx.strokeStyle = col;
    ctx.globalAlpha = .5 + rng() * .45;
    ctx.lineWidth = 2 + rng() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(la) * len * .5, y + Math.sin(la) * len * .5 - 3,
                         x + Math.cos(la) * len, y + Math.sin(la) * len);
    ctx.stroke();
  }
  ctx.restore(); ctx.globalAlpha = 1;
}

// Recursive tapered branch/root line with jitter; depth-limited, seeded.
export function branch(ctx, x, y, ang, len, wdt, o = {}) {
  const seed = o.seed ?? 1, depth = o.depth ?? 4;
  const rng = mulberry(seed * 12289 + Math.round(x) + Math.round(y) * 131);
  const col = o.col || '#6b4a2f';
  ctx.save(); ctx.lineCap = 'round';
  const walk = (x, y, ang, len, wdt, d) => {
    const steps = 5; let px = x, py = y, a = ang;
    const pts = [[px, py]];
    for (let i = 0; i < steps; i++) {
      a += (rng() - .5) * .34;
      px += Math.cos(a) * len / steps; py += Math.sin(a) * len / steps;
      pts.push([px, py]);
      // fine root hairs / twigs
      if (o.hairs !== false && d <= 2 && rng() < .6) {
        const ha = a + (rng() < .5 ? -1 : 1) * (.7 + rng() * .6);
        ctx.strokeStyle = col; ctx.globalAlpha = .4; ctx.lineWidth = .8;
        ctx.beginPath(); ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(ha) * len * .16, py + Math.sin(ha) * len * .16); ctx.stroke();
      }
    }
    // one continuous stroke per level (segment joints must not dot)
    ctx.strokeStyle = col; ctx.globalAlpha = .82;
    ctx.lineWidth = Math.max(.7, wdt);
    ctx.beginPath();
    pts.forEach(([qx, qy], i) => i ? ctx.lineTo(qx, qy) : ctx.moveTo(qx, qy));
    ctx.stroke();
    ctx.globalAlpha = .45; ctx.lineWidth = Math.max(.6, wdt * .55);
    ctx.beginPath();
    pts.forEach(([qx, qy], i) => i ? ctx.lineTo(qx + 1.5, qy) : ctx.moveTo(qx + 1.5, qy));
    ctx.stroke();
    if (d <= 0) return;
    const kids = d > 2 ? 2 : (rng() < .75 ? 2 : 1);
    for (let k = 0; k < kids; k++)
      walk(px, py, a + (k ? 1 : -1) * (.32 + rng() * .4), len * (.62 + rng() * .16),
           wdt * .62, d - 1);
  };
  walk(x, y, ang, len, wdt, depth);
  ctx.restore(); ctx.globalAlpha = 1;
}

// Science-plate label: small caps text + thin leader line to a point.
export function label(ctx, text, x, y, tx, ty, o = {}) {
  ctx.save();
  ctx.fillStyle = o.col || INK;
  ctx.font = `${o.size ?? 30}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'middle';
  ctx.globalAlpha = .92;
  ctx.fillText(text, x, y);
  ctx.globalAlpha = .65; ctx.strokeStyle = o.col || INK; ctx.lineWidth = 1.4;
  const w = ctx.measureText(text).width;
  const sx = tx < x ? x - 14 : x + w + 14; // leader never crosses text
  ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.beginPath(); ctx.arc(tx, ty, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore(); ctx.globalAlpha = 1;
}

// --- VES film additions (original code, 2026-12-23): plate furniture ---
export function ellipsePoly(cx, cy, rx, ry, rot = 0, n = 28) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot),
              cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return pts;
}

// Layered colour build-up: 2-3 hatch passes in neighbouring hues at
// rotating angles — how colored pencil actually reaches saturation.
export function shade(ctx, poly, o = {}) {
  const cols = o.cols || ['#7fa04a', '#5d8a4a', '#3f6b35'];
  const progress = clamp(o.progress ?? 1);
  cols.forEach((col, i) => {
    hatch(ctx, poly, { col, ang: (o.ang ?? -0.6) + i * 0.55,
      gap: (o.gap ?? 7) + i * 2, w: o.w ?? 2.8,
      alpha: (o.alpha ?? .5) * (1 - i * .18), seed: (o.seed ?? 1) + i * 17,
      progress: clamp(progress * cols.length - i) });
  });
  if (o.outline !== false)
    outline(ctx, poly, { col: o.lineCol || cols[cols.length - 1],
      w: 2.4, seed: (o.seed ?? 1) + 5, closed: true, progress });
}

// Veined leaf: shaded blade, midrib and side veins, draw-on progress.
export function leaf(ctx, x, y, len, ang, o = {}) {
  const progress = clamp(o.progress ?? 1); if (progress <= 0) return;
  const wid = len * (o.wid ?? .34), dx = Math.cos(ang), dy = Math.sin(ang);
  const nx = -dy, ny = dx, pts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14, bulge = Math.sin(u * Math.PI) * wid / 2;
    pts.push([x + dx * len * u + nx * bulge, y + dy * len * u + ny * bulge]);
  }
  for (let i = 13; i >= 0; i--) {
    const u = i / 14, bulge = Math.sin(u * Math.PI) * wid / 2;
    pts.push([x + dx * len * u - nx * bulge, y + dy * len * u - ny * bulge]);
  }
  shade(ctx, pts, { cols: o.cols || ['#93c25e', '#6da544', '#4e7d33'],
    ang: ang + .5, gap: 6, seed: o.seed ?? 3, progress });
  const tip = [x + dx * len, y + dy * len];
  outline(ctx, [[x, y], tip], { col: '#3f6b35', w: 2.2, seed: 9, progress });
  for (let i = 1; i <= 5; i++) {
    const u = i / 6, bx = x + dx * len * u, by = y + dy * len * u;
    const bl = Math.sin(u * Math.PI) * wid * .42;
    for (const sgn of [1, -1])
      outline(ctx, [[bx, by],
        [bx + dx * bl * .7 + nx * bl * sgn, by + dy * bl * .7 + ny * bl * sgn]],
        { col: '#4e7d33', w: 1.3, alpha: .6, seed: 20 + i, progress });
  }
}

// Science-plate frame: double pencil rule, plate number, caption line.
export function plate(ctx, { x, y, w, h, number = 'PL. I', caption = '', family = "Georgia,'Times New Roman',serif" }) {
  const rect = (inset) => [[x + inset, y + inset], [x + w - inset, y + inset],
    [x + w - inset, y + h - inset], [x + inset, y + h - inset]];
  outline(ctx, rect(0), { col: INK, w: 2.6, seed: 41, closed: true });
  outline(ctx, rect(14), { col: INK, w: 1.3, alpha: .65, seed: 42, closed: true });
  ctx.save(); ctx.fillStyle = INK; ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(24, Math.min(w, h) * .04)}px ${family}`;
  ctx.textAlign = 'right'; ctx.fillText(number, x + w - 30, y + 44);
  if (caption) {
    let fs = Math.max(24, Math.min(w, h) * .042);
    ctx.font = `italic ${fs}px ${family}`;
    while (ctx.measureText(caption).width > w - 120 && fs > 16) {
      fs -= 2; ctx.font = `italic ${fs}px ${family}`;
    }
    ctx.textAlign = 'center'; ctx.fillText(caption, x + w / 2, y + h - 42);
  }
  ctx.restore();
}

// Pencil scale bar with end ticks and unit label.
export function scaleBar(ctx, x, y, len, { unit = '10 cm', col = INK, family = "Georgia,serif" } = {}) {
  outline(ctx, [[x, y], [x + len, y]], { col, w: 2.6, seed: 55 });
  for (const px of [x, x + len / 2, x + len])
    outline(ctx, [[px, y - 9], [px, y + 9]], { col, w: 2.2, seed: 56 });
  ctx.save(); ctx.fillStyle = col;
  ctx.font = `${Math.max(22, len * .11)}px ${family}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.fillText(unit, x + len / 2, y + 14); ctx.restore();
}

// Scribbled ground shadow under a specimen.
export function groundShadow(ctx, cx, cy, rx, o = {}) {
  hatch(ctx, ellipsePoly(cx, cy, rx, rx * .16), {
    col: o.col || '#8a7a5c', ang: .12, gap: 5, w: 2.4, alpha: .4,
    seed: o.seed ?? 61, progress: o.progress ?? 1 });
}

// Idle sway offset for foliage in a held shot (deterministic in t).
export const sway = (t, amp = 5, period = 6.5, phase = 0) =>
  Math.sin((t / period + phase) * Math.PI * 2) * amp;
