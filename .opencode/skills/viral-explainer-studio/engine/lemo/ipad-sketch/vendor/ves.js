// Tablet Sketch Explainer — minimal honest VES layer.
// Upstream has NO separable engine module: the film lives in one
// index.html (story, objects and page all inline), so nothing upstream
// is ported. This original layer provides the generic grammar only:
// warm cream pencil page, wobbly graphite sketch strokes (drawn twice,
// slightly offset, like a hand re-tracing), translucent colour washes,
// a colour-swatch row, handwritten labels, dashed process arrows and a
// generic unbranded stylus (no tablet/OS UI, no brand marks). The
// author draws the actual objects for their movie with these primitives
// (or plain canvas) and reveals them by t. Deterministic: all jitter
// is seeded; render(t) must depend on t only.
import { clamp, lerp, mulberry, seg, ss } from '/shared/lib.js';

export const PAL = { paper: '#f6f0e2', paper2: '#efe6d2', graphite: '#3a362e',
  soft: '#8a8172', red: '#c34a38', orange: '#d98a3d', yellow: '#e3b93e',
  green: '#7d9b57', brown: '#7a5230', blue: '#5d7d94' };
export const HAND = '"Segoe Print","Bradley Hand","Comic Sans MS",cursive';

export function paper(g, W = 1920, H = 1080, seed = 7) {
  const grad = g.createRadialGradient(W * .42, H * .38, 80, W / 2, H / 2, W * .75);
  grad.addColorStop(0, PAL.paper); grad.addColorStop(1, PAL.paper2);
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  const R = mulberry(seed);
  g.fillStyle = 'rgba(120,105,80,.05)';
  for (let i = 0; i < 2600; i++) g.fillRect(R() * W, R() * H, 1.6, 1.6);
  // faint pencil ruling ghosts
  g.strokeStyle = 'rgba(93,125,148,.07)'; g.lineWidth = 2;
  for (let y = 150; y < H; y += 92) { g.beginPath(); g.moveTo(70, y); g.lineTo(W - 70, y); g.stroke(); }
}

// one hand-wobbled stroke through pts [[x,y]...], revealed 0..1, re-traced
export function sketch(g, pts, reveal = 1, o = {}) {
  const { color = PAL.graphite, w = 4.5, seed = 1, passes = 2, alpha = .92 } = o;
  const R = mulberry(seed * 131 + 17);
  const jit = pts.map(([x, y]) => [x + (R() - .5) * 5, y + (R() - .5) * 5]);
  let total = 0; const lens = [0];
  for (let i = 1; i < jit.length; i++) { total += Math.hypot(jit[i][0] - jit[i-1][0], jit[i][1] - jit[i-1][1]); lens.push(total); }
  const upto = total * clamp(reveal);
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (let p = 0; p < passes; p++) {
    g.strokeStyle = color; g.globalAlpha = alpha * (p ? .38 : 1);
    g.lineWidth = w * (p ? .7 : 1);
    g.beginPath();
    let drawn = 0;
    for (let i = 0; i < jit.length; i++) {
      const [x, y] = jit[i], ox = p ? 2.4 : 0, oy = p ? -1.8 : 0;
      if (i === 0) { g.moveTo(x + ox, y + oy); continue; }
      const segLen = lens[i] - lens[i-1];
      if (drawn + segLen <= upto) { g.lineTo(x + ox, y + oy); drawn += segLen; }
      else { const u = segLen ? (upto - drawn) / segLen : 0;
        g.lineTo(lerp(jit[i-1][0], x, u) + ox, lerp(jit[i-1][1], y, u) + oy); break; }
    }
    g.stroke();
  }
  g.restore();
}
export const sketchCircle = (g, cx, cy, r, reveal = 1, o = {}) => {
  const pts = []; const a0 = o.a0 ?? -2.4, sweep = (Math.PI * 2 + .5) * (o.dir ?? 1);
  for (let i = 0; i <= 42; i++) { const a = a0 + sweep * i / 42;
    pts.push([cx + Math.cos(a) * r * (o.rx ?? 1), cy + Math.sin(a) * r * (o.ry ?? 1)]); }
  sketch(g, pts, reveal, o);
};
// translucent colour wash inside a path fn, with pencil hatch edge
export function wash(g, pathFn, color, reveal = 1, alpha = .5) {
  if (reveal <= 0) return;
  g.save(); g.globalAlpha = alpha * clamp(reveal); g.fillStyle = color;
  g.beginPath(); pathFn(g); g.fill(); g.restore();
}
export function label(g, str, x, y, o = {}) {
  const { size = 44, color = PAL.graphite, align = 'left', alpha = 1, rot = -.012 } = o;
  if (alpha <= 0) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = clamp(alpha);
  g.font = `600 ${size}px ${HAND}`; g.fillStyle = color; g.textAlign = align;
  g.fillText(str, 0, 0); g.restore();
}
export function highlight(g, x, y, w, reveal = 1, color = 'rgba(227,185,62,.55)') {
  g.save(); g.fillStyle = color;
  g.beginPath(); g.roundRect(x, y, w * clamp(reveal), 16, 8); g.fill(); g.restore();
}
// colour-study swatch row (the page's palette, top corner)
export function swatches(g, x, y, items, reveal = 1) {
  items.forEach(([color, name], i) => {
    const a = ss(seg(reveal, i / items.length, (i + 1) / items.length));
    if (a <= 0) return;
    g.save(); g.globalAlpha = a; g.fillStyle = color;
    g.beginPath(); g.roundRect(x + i * 118, y, 86, 58, 7); g.fill();
    g.strokeStyle = 'rgba(58,54,46,.35)'; g.lineWidth = 2; g.stroke();
    g.font = `500 25px ${HAND}`; g.fillStyle = PAL.soft; g.textAlign = 'center';
    g.fillText(name, x + i * 118 + 43, y + 92); g.restore();
  });
}
export function arrow(g, x0, y0, x1, y1, reveal = 1, o = {}) {
  const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - (o.bow ?? 46);
  const pts = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24;
    pts.push([lerp(lerp(x0, mx, u), lerp(mx, x1, u), u), lerp(lerp(y0, my, u), lerp(my, y1, u), u)]); }
  sketch(g, pts, reveal, { w: 3.6, color: o.color || PAL.soft, seed: o.seed ?? 9, passes: 1 });
  if (reveal > .92) { const a = Math.atan2(y1 - my, x1 - mx);
    sketch(g, [[x1 - Math.cos(a - .5) * 30, y1 - Math.sin(a - .5) * 30], [x1, y1],
      [x1 - Math.cos(a + .5) * 30, y1 - Math.sin(a + .5) * 30]], 1,
      { w: 3.6, color: o.color || PAL.soft, seed: 10, passes: 1 }); }
}
// generic stylus resting on / pointing at the page (unbranded, no UI)
export function stylus(g, x, y, ang = -.62, len = 430) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.shadowColor = 'rgba(80,66,44,.35)'; g.shadowBlur = 18; g.shadowOffsetY = 10;
  const grad = g.createLinearGradient(0, -13, 0, 13);
  grad.addColorStop(0, '#fdfcf9'); grad.addColorStop(.55, '#e9e6de'); grad.addColorStop(1, '#c9c4b8');
  g.fillStyle = grad; g.beginPath(); g.roundRect(26, -13, len, 26, 13); g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = '#4a463e'; g.beginPath();
  g.moveTo(0, 0); g.lineTo(30, -9); g.lineTo(30, 9); g.closePath(); g.fill();
  g.fillStyle = 'rgba(58,54,46,.25)'; g.fillRect(len - 26, -13, 5, 26);
  g.restore();
}
