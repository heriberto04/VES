import { C, el, g, rng, shaded, clipOf, text, sup, r1 } from './flat.js';
// nextRing/scaleRibbon/galaxy/tinyGalaxy/satellite/bacterium/rbc extracted from upstream index.html style frames.
function nextRing(p, x, y, r, label, lx, ly, anchor = 'start') {
  el('circle', { cx: x, cy: y, r, fill: 'none', stroke: C.sun, 'stroke-width': 4 }, p);
  el('circle', { cx: x, cy: y, r: r + 13, fill: 'none', stroke: C.sun, 'stroke-width': 2.5, 'stroke-dasharray': '3 9', 'stroke-linecap': 'round' }, p);
  const a = Math.atan2(ly - y, lx - x), sx = x + Math.cos(a) * (r + 22), sy = y + Math.sin(a) * (r + 22);
  const below = ly > y, ex = lx + (anchor === 'start' ? 30 : anchor === 'end' ? -30 : 0), ey = below ? ly - 46 : ly + 30;
  el('path', { d: `M${r1(sx)},${r1(sy)}L${ex},${ey}`, stroke: C.sun, 'stroke-width': 2.5, 'stroke-linecap': 'round' }, p);
  text(p, lx, ly - 18, 'NEXT STOP', { 'font-size': 16, 'font-weight': 600, fill: C.sun, 'letter-spacing': 3, 'text-anchor': anchor });
  text(p, lx, ly + 14, label, { 'font-size': 28, 'font-weight': 600, fill: C.cream, 'text-anchor': anchor });
}

// ---------- the scale ribbon: one log track, 10^25 m to 10^-10 m, shared by every frame ----------
export const STOPS = [
  { e: 21.24, read: '185,000', unit: 'light-years', glyph: 'galaxy' },
  { e: 7.75, read: '56,000', unit: 'km', glyph: 'earth' },
  { e: -4.32, read: '48', unit: 'µm', glyph: 'cell' },
];
function scaleRibbon(p, cur) {
  const x0 = 1220, L = 580, y = 1000, pos = e => x0 + (25 - e) / 35 * L;
  const G = g(p);
  const s = STOPS[cur];
  text(G, x0, 872, 'FIELD OF VIEW', { 'font-size': 16, 'font-weight': 600, fill: C.mist, 'letter-spacing': 3 });
  text(G, x0, 926, `${s.read}<tspan font-size="30" font-weight="500" fill="${C.mist}" dx="10">${s.unit}</tspan>`, { 'font-size': 52, 'font-weight': 600, fill: C.cream });
  el('rect', { x: x0, y: y - 5, width: L, height: 10, rx: 5, fill: C.n3 }, G);
  el('rect', { x: x0, y: y - 5, width: r1(pos(s.e) - x0), height: 10, rx: 5, fill: C.sun }, G);
  for (let e = 25; e >= -10; e--) if (e % 5 === 0) el('rect', { x: r1(pos(e) - 1.5), y: y + 12, width: 3, height: e % 10 === 0 ? 12 : 7, rx: 1.5, fill: C.n3 }, G);
  for (const [e, lab] of [[20, '10' + sup('20', 16)], [10, '10' + sup('10', 16)], [0, '1 m'], [-10, '10' + sup('−10', 16)]])
    text(G, pos(e), y + 46, lab, { 'font-size': 16, 'font-weight': 500, fill: C.mist, 'text-anchor': 'middle' });
  STOPS.forEach((st, i) => {
    const x = pos(st.e), cy = y - 34, on = i === cur, seen = i < cur, k = on ? 1 : 0.78;
    if (on) el('circle', { cx: r1(x), cy, r: 21, fill: 'none', stroke: C.sun, 'stroke-width': 3 }, G);
    const col = (a, b) => (on || seen) ? a : (b === C.n2 ? C.night : C.mist);
    if (st.glyph === 'galaxy') {
      el('ellipse', { cx: r1(x), cy, rx: 13 * k, ry: 6 * k, fill: col(C.blue, C.n3), transform: `rotate(-18 ${r1(x)} ${cy})` }, G);
      el('circle', { cx: r1(x), cy, r: 4 * k, fill: col(C.cream, C.n3) }, G);
    } else if (st.glyph === 'earth') {
      el('circle', { cx: r1(x), cy, r: 11 * k, fill: col(C.blue, C.n3) }, G);
      el('ellipse', { cx: r1(x - 3 * k), cy: cy - 3 * k, rx: 5 * k, ry: 4 * k, fill: col(C.mint, C.n2) }, G);
    } else {
      el('circle', { cx: r1(x), cy, r: 11 * k, fill: col(C.mint, C.n3) }, G);
      el('circle', { cx: r1(x + 3 * k), cy: cy - 2 * k, r: 4.5 * k, fill: col(C.blue, C.n2) }, G);
    }
    el('rect', { x: r1(x - 1.5), y: y - 16, width: 3, height: 8, rx: 1.5, fill: on ? C.sun : C.n3 }, G);
  });
}

// ---------- spiral galaxy, flat ----------
function galaxy(p, cx, cy, R, tilt, sq, seed) {
  const rr = rng(seed);
  const G = g(p, { transform: `translate(${cx},${cy}) rotate(${tilt}) scale(1,${sq})` });
  el('circle', { r: R * 1.1, fill: C.n2 }, G);
  el('circle', { r: R * 0.78, fill: C.n3 }, G);
  const b = 0.29, r0 = R * 0.085, th = Math.log(1 / 0.085) / b;
  const armPt = (ph, t, off = 0) => {
    const r = r0 * Math.exp(b * t), a = t + ph;
    const nx = Math.cos(a) * b - Math.sin(a), ny = Math.sin(a) * b + Math.cos(a), nl = Math.hypot(nx, ny);
    return [Math.cos(a) * r - ny / nl * off, Math.sin(a) * r + nx / nl * off];
  };
  const ribbon = (ph, wmax, t0, t1, col) => {
    const A = [], B = [];
    for (let i = 0; i <= 90; i++) {
      const u = i / 90, t = t0 + (t1 - t0) * u, w = wmax * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.25 + 0.05)), 0.8) * (0.55 + 0.45 * Math.exp(b * t) / Math.exp(b * t1));
      A.push(armPt(ph, t, w)); B.push(armPt(ph, t, -w));
    }
    const pts = A.concat(B.reverse());
    el('path', { d: 'M' + pts.map(q => `${r1(q[0])},${r1(q[1])}`).join('L') + 'Z', fill: col, 'stroke-linejoin': 'round' }, G);
  };
  for (const ph of [0, Math.PI]) ribbon(ph, R * 0.15, 1.0, th, C.blueD);
  for (const ph of [Math.PI * 0.5, Math.PI * 1.5]) ribbon(ph, R * 0.075, 2.2, th - 0.5, C.blueD);
  for (const ph of [0, Math.PI]) ribbon(ph - 0.05, R * 0.09, 1.2, th - 0.2, C.blue);
  // star clouds along the arms
  for (const ph of [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5]) {
    const minor = ph % Math.PI !== 0;
    for (let i = 0; i < (minor ? 50 : 120); i++) {
      const t = 1.2 + rr() * (th - 1.2), u = t / th;
      const [x, y] = armPt(ph, t, (rr() - 0.5) * R * (minor ? 0.14 : 0.26));
      const k = rr(), size = (1 - u * 0.5) * (minor ? 6 : 10) * (0.35 + rr());
      const fill = k < 0.06 ? C.coral : k < 0.12 ? C.mint : u < 0.4 ? (k < 0.6 ? C.sun : C.cream) : k < 0.78 ? C.cream : C.sun;
      el('circle', { cx: r1(x), cy: r1(y), r: r1(size), fill }, G);
    }
  }
  // core: three flat steps
  el('circle', { r: R * 0.15, fill: C.sun }, G);
  el('circle', { r: R * 0.075, fill: C.cream }, G);
  return { at: (ph, t, off = 0) => { const [x, y] = armPt(ph, t, off); const a = tilt * Math.PI / 180, ys = y * sq; return [cx + Math.cos(a) * x - Math.sin(a) * ys, cy + Math.sin(a) * x + Math.cos(a) * ys]; }, r0, b, th };
}

function tinyGalaxy(p, x, y, r, rot) {
  const G = g(p, { transform: `translate(${x},${y}) rotate(${rot}) scale(1,0.42)` });
  el('circle', { r: r * 1.5, fill: C.n2 }, G); el('circle', { r, fill: C.n3 }, G);
  el('circle', { r: r * 0.55, fill: C.blueD }, G); el('circle', { r: r * 0.22, fill: C.cream }, G);
}

// ---------- satellites ----------
function satellite(p, x, y, s, rot, body = C.cream, bodyD = C.creamD) {
  const G = g(p, { transform: `translate(${x},${y}) rotate(${rot})` });
  el('rect', { x: -s * 1.05, y: -s * 0.05, width: s * 2.1, height: s * 0.1, fill: C.mist }, G);
  for (const sx of [-1, 1]) {
    const px = sx > 0 ? s * 0.42 : -s * 1.12;
    el('rect', { x: px, y: -s * 0.24, width: s * 0.7, height: s * 0.48, rx: s * 0.05, fill: C.blueD }, G);
    el('rect', { x: px, y: -s * 0.24, width: s * 0.7, height: s * 0.22, rx: s * 0.05, fill: C.blue }, G);
  }
  shaded(G, 'rect', { x: -s * 0.3, y: -s * 0.3, width: s * 0.6, height: s * 0.6, rx: s * 0.12 }, body, bodyD, s * 0.1, s * 0.1);
  el('circle', { cx: 0, cy: -s * 0.02, r: s * 0.1, fill: C.coral }, G);
  return G;
}

// ---------- bacterium: coral rod with flagella ----------
function bacterium(p, x, y, len, wid, rot, o = {}) {
  const G = g(p, { transform: `translate(${x},${y}) rotate(${rot})` });
  const base = o.dim ? C.coralD : C.coral, shade = o.dim ? '#B83A3C' : C.coralD;
  if (o.tails !== false) for (const [sy, k] of [[-0.25, 1], [0.2, -1], [0.0, 1]]) {
    const x0 = -len / 2 + wid * 0.2, y0 = sy * wid;
    el('path', { d: `M${x0},${y0}C${x0 - len * 0.25},${y0 + k * wid * 0.6} ${x0 - len * 0.35},${y0 - k * wid * 0.7} ${x0 - len * 0.62},${y0 + k * wid * 0.1}`, fill: 'none', stroke: shade, 'stroke-width': Math.max(2.5, wid * 0.09), 'stroke-linecap': 'round' }, G);
  }
  shaded(G, 'rect', { x: -len / 2, y: -wid / 2, width: len, height: wid, rx: wid / 2 }, base, shade, 0, wid * 0.22);
  if (!o.dim) for (const q of [-0.22, 0.12]) el('circle', { cx: q * len, cy: -wid * 0.08, r: wid * 0.12, fill: C.sun }, G);
  return G;
}

// red blood cell, top view (flat disc + dimple)
function rbc(p, x, y, r) {
  shaded(p, 'circle', { cx: x, cy: y, r }, C.coral, C.coralD, r * 0.1, r * 0.1);
  el('circle', { cx: x + r * 0.04, cy: y + r * 0.04, r: r * 0.52, fill: C.coralD }, p);
  const G = g(p, { 'clip-path': clipOf('circle', { cx: x + r * 0.04, cy: y + r * 0.04, r: r * 0.52 }) });
  el('circle', { cx: x + r * 0.16, cy: y + r * 0.16, r: r * 0.52, fill: C.coral }, G);
}



export { nextRing, scaleRibbon, galaxy, tinyGalaxy, satellite, bacterium, rbc };
