// Generic manuscript pieces adapted from the upstream world module:
// flat pigment, spire clusters, gold stars/sun, shrine, trees, clouds,
// aureole, lantern and the patterned border. Demo layout, figures,
// plaque and story are not ported; the author places these pieces.
import { clamp, lerp, seg, ss, eo, mulberry, TAU, cnv, ink, leaf, leafCord, goldPat, gpush, maskErase, maskPath, P2, polyPath, catmull, tubePath, arclen, alongPath, spirePts, star8, triad, pearls, pearlLine, hiLine, rimShade, mixHex, rgba, INK, initTextures, lineWeights,
  LAPIS, LAPIS_L, ULTRA, ULTRA_D, VERM, VERM_D, VERM_L, VERD, VERD_D, VERD_L, VERDI, VERDI_D, WHITE, ROSE, AZUR, LILAC, LILAC_D, LILAC_L, OCHRE_L } from './lib.js';
let PAINTC = null;
export function makePaint() {   // ground ultramarine as paint: granular, deep, matte
  const s = 512, c = cnv(s, s), g = c.getContext('2d'); g.drawImage(initTextures().grain, 0, 0);
  const im = g.getImageData(0, 0, s, s), d = im.data, A = [20, 30, 98], B = [58, 82, 176];
  for (let i = 0; i < d.length; i += 4) { const v = d[i] / 255, u = clamp(v * 1.15 - .1); d[i] = lerp(A[0], B[0], u); d[i + 1] = lerp(A[1], B[1], u); d[i + 2] = lerp(A[2], B[2], u); }
  g.putImageData(im, 0, 0); return c;
}
export function paint(g, path, fill, rim, rimW, lw = 2.4) {   // flat pigment: fill, inner darker band, ink line; covers gold behind it
  g.fillStyle = fill; g.fill(path); if (rim) rimShade(g, path, rim, rimW || 10);
  ink(g, path, lw); maskErase(g, path);
}

export const PALE = { lil: ['#cbc1de', '#9a8fb7', '#efeaf7'], az: ['#abc7db', '#7599b5', '#dfecf4'], ro: ['#e6c6bd', '#b78c81', '#f7e5df'], ve: ['#acd0c0', '#76a291', '#ddefe7'] };
export const MIDP = { ve: [VERDI, VERDI_D, '#9fd8c0'], ro: ['#d4877c', '#94503f', '#f4c4b6'], az: ['#5f93b8', '#38668a', '#b7d6ea'], li: [LILAC, LILAC_D, LILAC_L] };
export function cluster(out, R, cx, by, h, w, n, cols, o = {}) {   // one tall spire with smaller ones leaning off it: a clump, not a fence
  const items = [{ bx: cx, h, w, lean: (R() - .5) * .06, c: 0 }];
  for (let k = 1; k <= n; k++) { const sd = k % 2 ? -1 : 1, rank = Math.ceil(k / 2), off = w * (.42 + .3 * R()) * rank;
    items.push({ bx: cx + sd * off, h: h * (.26 + .3 * R()) / Math.pow(rank, .35), w: w * (.62 + .25 * R()), lean: sd * (.05 + .09 * R()), c: k, dy: 20 + R() * 50 * rank }); }
  items.sort((a, b) => b.h - a.h);   // tallest behind
  items.forEach(it => { const col = cols[(it.c + (o.shift || 0)) % cols.length], y = by + (it.dy || 0);
    out.push({ pts: spirePts(it.bx, y, it.w, it.h, it.lean, R), col: col[0], colD: col[1], top: col[2], bx: it.bx, by: y, w: it.w, h: it.h, pale: !!o.pale }); });
}
export function mesa(R, bx, by, w, h, col) {   // a broad, flat-topped rock: breaks the rhythm of the spires
  const pts = [[bx - w / 2, by]], n = 3; for (let i = 1; i <= n; i++) { const y = by - h * i / n, x = bx - w / 2 + w * .09 * i + (R() - .5) * 20; pts.push([x - 18, y + 16], [x - 18, y], [x + 8, y]); }
  pts.push([bx + w * .12, by - h - 10], [bx + w * .28, by - h]);
  for (let i = n; i >= 1; i--) { const y = by - h * i / n, x = bx + w / 2 - w * .09 * i + (R() - .5) * 20; pts.push([x - 8, y], [x + 18, y], [x + 18, y + 16]); }
  pts.push([bx + w / 2, by]);
  return { pts, col: col[0], colD: col[1], top: col[2], bx, by, w, h, pale: true };
}
export function drawSky(g, rect = [-200, -200, 5200, 3100]) { if (!PAINTC) PAINTC = makePaint();
  if (!g.__paint) { g.__paint = g.createPattern(PAINTC, 'repeat'); g.__paint.setTransform(new DOMMatrix().scale(1.1)); }
  g.fillStyle = g.__paint; g.fillRect(rect[0], rect[1], rect[2], rect[3]);
  const gr = g.createLinearGradient(0, 0, 0, 2000); gr.addColorStop(0, 'rgba(8,10,48,.4)'); gr.addColorStop(.7, 'rgba(20,30,100,.08)'); gr.addColorStop(1, 'rgba(80,110,200,.16)');
  g.fillStyle = gr; g.fillRect(rect[0], rect[1], rect[2], rect[3] * .85);
  }
export function drawStar(g, s) {
  const p = P2(q => star8(q, s.x, s.y, s.r, s.n === 6 ? .5 : .42, s.rot, s.n));
  g.save(); g.translate(3, 4); g.fillStyle = 'rgba(6,10,40,.55)'; g.fill(p); g.restore();   // raised (gesso) gold casts a small shadow
  leaf(g, p, [s.x - s.r, s.y - s.r, s.r * 2, s.r * 2], { lw: 1.8, rimW: 3 });
  if (s.r > 26) { g.fillStyle = 'rgba(92,48,4,.6)'; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; g.beginPath(); g.arc(s.x + Math.cos(a) * s.r * .26, s.y + Math.sin(a) * s.r * .26, 1.6, 0, TAU); g.fill(); } }
  gpush(s.x, s.y, s.r * 3.2, .9);
}
export function sunRayPath(S, k, wavy) {
  return P2(q => {
    const a = k / 24 * TAU, w = TAU / 24 * .36, r0 = S.r - 6, r1 = S.r + (k % 2 ? 80 : 122);
    if (!wavy || k % 2) { q.moveTo(S.x + Math.cos(a - w) * r0, S.y + Math.sin(a - w) * r0); q.lineTo(S.x + Math.cos(a) * r1, S.y + Math.sin(a) * r1); q.lineTo(S.x + Math.cos(a + w) * r0, S.y + Math.sin(a + w) * r0); q.closePath(); }
    else { const pts = [], back = [];
      for (let j = 0; j <= 10; j++) { const u = j / 10, rr = lerp(r0, r1, u), ww = w * (1 - u) * 1.05, off = Math.sin(u * Math.PI * 2.2) * .05 * (1 - u * .4); pts.push([a + off - ww, rr]); back.unshift([a + off + ww, rr]); }
      pts.concat(back).forEach(([an, rr], i) => i ? q.lineTo(S.x + Math.cos(an) * rr, S.y + Math.sin(an) * rr) : q.moveTo(S.x + Math.cos(an) * rr, S.y + Math.sin(an) * rr)); q.closePath(); }
  });
}
// sun: { dim: dark (1) → lit (0); rayDim(k): per ray; glory 0..1 (long thin painted rays); ring: {x, y, r} a lit region spreading over the disc }
export function drawSun(g, o = {}) {
  const S = o.sun || { x: 0, y: 0, r: 250 }, dim = o.dim ?? 0;
  if (o.glory > 0) {
    for (let k = 0; k < 48; k++) { const a = (k + .5) / 48 * TAU, r0 = S.r + 150, r1 = r0 + ((k % 2 ? 120 : 250) + 20 * Math.sin(k * 2.3)) * o.glory, w = .013;   // painted rays: thin tapered wedges of leaf
      const p = P2(q => { q.moveTo(S.x + Math.cos(a - w) * r0, S.y + Math.sin(a - w) * r0); q.lineTo(S.x + Math.cos(a) * r1, S.y + Math.sin(a) * r1); q.lineTo(S.x + Math.cos(a + w) * r0, S.y + Math.sin(a + w) * r0); q.closePath(); });
      const mx = S.x + Math.cos(a) * (r0 + r1) / 2, my = S.y + Math.sin(a) * (r0 + r1) / 2, hb = (r1 - r0) / 2 + 12;
      leaf(g, p, [mx - hb, my - hb, hb * 2, hb * 2], { lw: 1.1, rim: false, dim: .35 }); }
  }
  const disc = P2(q => q.arc(S.x, S.y, S.r, 0, TAU));
  g.save(); g.translate(8, 10); g.fillStyle = 'rgba(6,10,40,.5)'; for (let k = 0; k < 24; k++) g.fill(sunRayPath(S, k, true)); g.fill(disc); g.restore();
  for (let k = 0; k < 24; k++) { const p = sunRayPath(S, k, true), a = k / 24 * TAU, mx = S.x + Math.cos(a) * (S.r + 58), my = S.y + Math.sin(a) * (S.r + 58);
    leaf(g, p, [mx - 80, my - 80, 160, 160], { lw: 2.2, rimW: 5, dim: o.rayDim ? o.rayDim(k) : dim }); }
  // the disc: a vermilion ring with white pearls under the gold edge, then leaf
  const ring = P2(q => { q.arc(S.x, S.y, S.r + 16, 0, TAU); });
  g.fillStyle = VERM; g.fill(ring); rimShade(g, ring, VERM_D, 6); ink(g, ring, 2.4); maskErase(g, ring);
  pearls(g, S.x, S.y, S.r + 8.5, 72, 2.6, .9);
  const deco = (dd) => {
    g.save(); g.clip(disc);
    const punch = (r, n, d) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, x = S.x + Math.cos(a) * r, y = S.y + Math.sin(a) * r; g.fillStyle = `rgba(92,48,4,${.62 + .2 * dd})`; g.beginPath(); g.arc(x, y, d, 0, TAU); g.fill(); g.fillStyle = `rgba(255,246,200,${.5 * (1 - .7 * dd)})`; g.beginPath(); g.arc(x - d * .35, y - d * .35, d * .4, 0, TAU); g.fill(); } };
    punch(S.r - 22, 72, 3.6); punch(S.r - 48, 60, 2.6); punch(150, 44, 3); punch(84, 28, 2.6);
    g.strokeStyle = 'rgba(92,48,4,.55)'; g.lineWidth = 2; for (const r of [S.r - 64, 118]) { g.beginPath(); g.arc(S.x, S.y, r, 0, TAU); g.stroke(); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; const pet = P2(q => { q.moveTo(S.x, S.y); q.quadraticCurveTo(S.x + Math.cos(a - .32) * 70, S.y + Math.sin(a - .32) * 70, S.x + Math.cos(a) * 62, S.y + Math.sin(a) * 62); q.quadraticCurveTo(S.x + Math.cos(a + .32) * 70, S.y + Math.sin(a + .32) * 70, S.x, S.y); });
      g.strokeStyle = 'rgba(92,48,4,.6)'; g.lineWidth = 1.8; g.stroke(pet); }
    g.restore();
  };
  leaf(g, disc, [S.x - S.r, S.y - S.r, S.r * 2, S.r * 2], { lw: 2.8, rimW: 9, dim }); deco(dim);
  if (o.ring && o.ring.r > 0) {   // the lit leaf spreading from where the flame touched
    const rg = P2(q => q.arc(o.ring.x, o.ring.y, o.ring.r, 0, TAU));
    g.save(); g.clip(rg); leaf(g, disc, [S.x - S.r, S.y - S.r, S.r * 2, S.r * 2], { lw: 2.8, rimW: 9, dim: 0, nomask: true }); deco(0); g.restore();
  }
  gpush(S.x, S.y, S.r * 1.6, .7); for (let k = 0; k < 24; k += 2) { const a = k / 24 * TAU; gpush(S.x + Math.cos(a) * (S.r + 70), S.y + Math.sin(a) * (S.r + 70), 70, .8); }
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + .13; gpush(S.x + Math.cos(a) * (S.r - 22), S.y + Math.sin(a) * (S.r - 22), 46, .75); }
}

// ---------------------------------------------------------------- rock, ground, water, buildings
export function drawSpire(g, S, o = {}) {
  const p = polyPath(S.pts, true);
  g.fillStyle = S.col; g.fill(p);
  g.save(); g.clip(p); const tip = S.pts.reduce((a, q) => q[1] < a[1] ? q : a, S.pts[0]);
  g.fillStyle = rgba(S.colD, S.pale ? .32 : .5); g.beginPath(); g.moveTo(tip[0] + S.w * .02, tip[1] - 5); g.lineTo(S.bx + S.w * .6, S.by + 5); g.lineTo(S.bx + S.w * .1, S.by + 5); g.closePath(); g.fill();
  g.strokeStyle = S.colD; g.lineWidth = Math.max(4, S.w * .03); g.stroke(p);
  const R = mulberry(Math.round(S.bx * 7 + S.h)); g.strokeStyle = rgba(S.colD, .55); g.lineWidth = 2.4;
  for (let i = 0; i < 5; i++) { const y = S.by - S.h * (.15 + R() * .7), x = S.bx + (R() - .5) * S.w * .5; g.beginPath(); g.moveTo(x - S.w * .15, y + 8); g.quadraticCurveTo(x, y - 6, x + S.w * .17, y + 4); g.stroke(); }
  g.restore();
  ink(g, p, S.pale ? 2.0 : 2.6, S.pale ? '#4a3a40' : INK);
  g.strokeStyle = 'rgba(255,252,238,.88)'; g.lineWidth = 2.4 * lineWeights().LWH; g.lineCap = 'round';
  let st = 0;
  for (let k = 1; k < S.pts.length - 1; k++) { const a = S.pts[k], b = S.pts[k + 1]; if (Math.abs(a[1] - b[1]) < .5 && Math.abs(a[0] - b[0]) > 2) { const d = Math.sign(b[0] - a[0]); g.beginPath(); g.moveTo(a[0] + d * 3, a[1] + 4); g.lineTo(b[0] - d * 3, b[1] + 4); g.stroke();
    if (!S.pale && (st++ % 2 === 0)) triad(g, (a[0] + b[0]) / 2, a[1] + 16, 2.6, .85, R() * TAU); } }
  g.strokeStyle = rgba(S.top, .92); g.lineWidth = 2.4 * lineWeights().LWH * 1.7; g.beginPath(); g.moveTo(tip[0] - S.w * .04, tip[1] + S.h * .05); g.lineTo(lerp(tip[0], S.bx - S.w * .3, .45), lerp(tip[1], S.by, .45)); g.stroke();
  if (!S.pale) for (let i = 0; i < 2; i++) triad(g, S.bx - S.w * (.12 + .1 * i), S.by - S.h * (.3 + .25 * i), 3, .8, R() * TAU);
  maskErase(g, p);
}
export function drawShrine(g, S) {   // a wayside shrine: a post, a vermilion gable, a gold-ground panel with a punched rosette
  const { x, y } = S;
  const post = P2(q => q.rect(x - 9, y - 120, 18, 120)); paint(g, post, '#e9d6ca', '#a88e80', 4, 2.2);
  const box = P2(q => q.rect(x - 44, y - 210, 88, 96)); paint(g, box, '#ecc6b8', '#b07a6c', 6, 2.4);
  const pan = P2(q => { q.moveTo(x - 32, y - 122); q.lineTo(x - 32, y - 180); q.quadraticCurveTo(x - 32, y - 200, x, y - 206); q.quadraticCurveTo(x + 32, y - 200, x + 32, y - 180); q.lineTo(x + 32, y - 122); q.closePath(); });
  leaf(g, pan, [x - 32, y - 206, 64, 84], { lw: 2, rimW: 4 });
  g.fillStyle = 'rgba(100,54,6,.65)'; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; g.beginPath(); g.arc(x + Math.cos(a) * 14, y - 160 + Math.sin(a) * 14, 1.8, 0, TAU); g.fill(); }
  const gab = P2(q => { q.moveTo(x - 58, y - 206); q.lineTo(x, y - 262); q.lineTo(x + 58, y - 206); q.closePath(); }); paint(g, gab, VERM, VERM_D, 6, 2.4);
  pearlLine(g, [[x - 50, y - 212], [x, y - 254], [x + 50, y - 212]], 12, 2.2, .85);
  gpush(x, y - 160, 70, 1.1);
}
export function drawTree(g, T, front) {
  const { x, y, r, th } = T, cy = y - th - r * .55;
  if (!front) { if (T.cyp) return;
    const tr = P2(q => { q.moveTo(x - 12, y); q.quadraticCurveTo(x - 8, y - th * .6, x - 18, cy + r * .4); q.lineTo(x + 16, cy + r * .4); q.quadraticCurveTo(x + 7, y - th * .6, x + 13, y); q.closePath(); });
    paint(g, tr, '#7a4a26', '#4f2c12', 6, 2.4); hiLine(g, [[x - 5, y - 10], [x - 4, y - th * .7]], 2, .55);
    return;
  }
  const R = mulberry(50 + (T.seed || 0));
  if (T.cyp) {
    const h = r * 5.2, top = y - h, cp = P2(q => { q.moveTo(x, top); q.bezierCurveTo(x + r * .9, top + h * .35, x + r * 1.0, y - h * .25, x + r * .35, y - 20); q.lineTo(x - r * .35, y - 20); q.bezierCurveTo(x - r * 1.0, y - h * .25, x - r * .9, top + h * .35, x, top); q.closePath(); });
    paint(g, cp, VERDI_D, '#163f33', r * .22, 2.6);
    g.save(); g.clip(cp); g.strokeStyle = VERDI; g.lineWidth = 2.6; for (let i = 1; i < 9; i++) { const yy = top + h * i / 9.5, ww = r * .7 * Math.sin(Math.PI * i / 9.5); g.beginPath(); g.moveTo(x - ww, yy + 10); g.quadraticCurveTo(x, yy - 8, x + ww, yy + 10); g.stroke(); } g.restore();
    hiLine(g, [[x - r * .25, top + h * .12], [x - r * .55, top + h * .45], [x - r * .5, y - h * .3]], 2.2, .6);
    for (let i = 0; i < 3; i++) triad(g, x - r * .1 + (R() - .5) * r * .5, top + h * (.25 + .2 * i), 2.4, .8, R() * TAU);
    return;
  }
  const pts = []; for (let k = 0; k < 64; k++) { const a = k / 64 * TAU, rr = r * (1 + .07 * Math.abs(Math.sin(a * 6))); pts.push([x + Math.cos(a) * rr, cy + Math.sin(a) * rr * .92]); }
  const cr = polyPath(pts, true);
  paint(g, cr, VERD, VERD_D, r * .2, 2.8);
  g.save(); g.clip(cr); g.strokeStyle = VERD_L; g.lineWidth = 2.6; g.lineCap = 'round';
  for (let i = 0; i < 14; i++) { const a = R() * TAU, rr = Math.sqrt(R()) * r * .8, lx = x + Math.cos(a) * rr, ly = cy + Math.sin(a) * rr; g.beginPath(); g.arc(lx, ly, 10 + R() * 6, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  g.restore();
  g.strokeStyle = 'rgba(255,252,238,.82)'; g.lineWidth = 2.6 * lineWeights().LWH; g.beginPath(); g.arc(x, cy, r * .82, Math.PI * 1.08, Math.PI * 1.42); g.stroke();
  pearls(g, x, cy, r * .9, 9, 2.4, .85, Math.PI * 1.5, Math.PI * 1.95);
  for (let i = 0; i < 4; i++) { const a = R() * TAU, rr = Math.sqrt(R()) * r * .6; triad(g, x + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2.4, .8, R() * TAU); }
  for (const [fx, fy] of (T.fruit || [])) { const X = x + fx, Y = cy + fy, c = P2(q => q.arc(X, Y, 13, 0, TAU));
    g.fillStyle = 'rgba(20,40,20,.45)'; g.beginPath(); g.arc(X + 2.5, Y + 3, 13, 0, TAU); g.fill();
    leaf(g, c, [X - 13, Y - 13, 26, 26], { lw: 1.8, rimW: 2.5 }); gpush(X, Y, 44, 1); }
}
export function drawCloud(g, c) {
  const n = 14, pts = []; for (let k = 0; k <= n; k++) { const u = k / n; pts.push([c.x - c.w / 2 + u * c.w, c.y - Math.sin(u * Math.PI) * 18 * c.s]); }
  const th = 70 * c.s, top = [], bot = [], C = catmull(pts, 4);
  for (let i = 0; i < C.length; i++) { const u = i / (C.length - 1), env = Math.sin(u * Math.PI), b = c.bumps[Math.floor(u * 8.999)], sc = Math.abs(Math.sin(u * Math.PI * 9)) * 22 * c.s * b;
    top.push([C[i][0], C[i][1] - th * env * .7 - sc * env]); bot.push([C[i][0], C[i][1] + th * env * .3]); }
  const p = polyPath(top.concat(bot.reverse()), true);
  g.fillStyle = '#eef0f8'; g.fill(p); rimShade(g, p, 'rgba(110,140,210,.65)', 16); ink(g, p, 2.4); maskErase(g, p);
  g.strokeStyle = 'rgba(80,110,190,.65)'; g.lineWidth = 2.6; for (let k = 1; k < 5; k++) { const i = Math.floor(k / 5 * (C.length - 1)); g.beginPath(); g.arc(C[i][0], C[i][1] - th * .12, th * .26, Math.PI * .1, Math.PI * 1.3); g.stroke(); }
  pearlLine(g, bot.slice(Math.floor(bot.length * .2), Math.floor(bot.length * .8)).map(q => [q[0], q[1] - 9]), 18 * c.s, 2.2, .7);
}

export function drawAureole(g, G, sc, k) {   // a round gold glory (as painters mark the holy or the chosen): vermilion ring, pearls, punched rays
  const cx = G.x, cy = G.y - 128 * sc, R = 118 * sc * eo(k); if (R < 2) return;
  const ring = P2(q => q.arc(cx, cy, R + 12 * sc, 0, TAU)), disc = P2(q => q.arc(cx, cy, R, 0, TAU));
  g.fillStyle = VERM; g.fill(ring); rimShade(g, ring, VERM_D, 5 * sc); ink(g, ring, 2.4); maskErase(g, ring);
  leaf(g, disc, [cx - R, cy - R, R * 2, R * 2], { lw: 2, rimW: 6 * sc, dim: .1 });
  g.save(); g.clip(disc); g.strokeStyle = 'rgba(100,54,6,.5)'; g.lineWidth = 2;
  for (let a = 0; a < 24; a++) { const an = a / 24 * TAU; g.beginPath(); g.moveTo(cx + Math.cos(an) * R * .35, cy + Math.sin(an) * R * .35); g.lineTo(cx + Math.cos(an) * R * .92, cy + Math.sin(an) * R * .92); g.stroke(); }
  g.restore();
  pearls(g, cx, cy, R + 6 * sc, 28, 2.4 * sc, .9);
  gpush(cx, cy - R * .5, 120 * sc, 1.1);
}
export function drawLantern(g, x, y, tip, la, flame, t) {
  if (la <= 0) return;
  g.save(); g.globalAlpha = la;
  g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.moveTo(tip[0], tip[1]); g.lineTo(x, y - 30); g.stroke();
  const glass = P2(q => { q.moveTo(x - 14, y - 22); q.lineTo(x + 14, y - 22); q.lineTo(x + 17, y + 14); q.lineTo(x - 17, y + 14); q.closePath(); });
  g.fillStyle = flame > 0 ? '#f3d28c' : '#3a3550'; g.fill(glass); maskErase(g, glass);
  if (flame > 0) {
    const f = Math.floor(t * 10) % 3, wob = [0, 1.5, -1.2][f], hgt = [0, 2, -1.5][f];
    const fl = (w, h, c) => { const p = P2(q => { q.moveTo(x, y + 9); q.bezierCurveTo(x - w, y + 6, x - w * .7, y - h * .5, x + wob, y - h - hgt); q.bezierCurveTo(x + w * .7, y - h * .5, x + w, y + 6, x, y + 9); }); g.fillStyle = c; g.fill(p); return p; };
    const p1 = fl(9, 20, VERM); g.strokeStyle = 'rgba(42,26,16,.7)'; g.lineWidth = 1.2; g.stroke(p1); fl(6, 13, OCHRE_L); fl(3, 7, WHITE);
  }
  ink(g, glass, 1.6);
  const cap = P2(q => { q.moveTo(x - 20, y - 22); q.quadraticCurveTo(x - 16, y - 40, x, y - 42); q.quadraticCurveTo(x + 16, y - 40, x + 20, y - 22); q.closePath(); });
  leaf(g, cap, [x - 20, y - 42, 40, 22], { lw: 1.6, rimW: 2.5 });
  const base = P2(q => q.rect(x - 20, y + 13, 40, 8)); leaf(g, base, [x - 20, y + 13, 40, 8], { lw: 1.6, rimW: 2 });
  for (const bx of [-15, 0, 15]) leafCord(g, polyPath([[x + bx * .9, y - 22], [x + bx * 1.08, y + 14]]), 3, { ink: 1.4 });
  goldPat(g); const ring = P2(q => q.arc(x, y - 46, 5, 0, TAU)); g.strokeStyle = g.__gp; g.lineWidth = 3; g.stroke(ring); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(ring);
  g.restore();
}
// painted glory around the flame: thin gold rays (how a medieval painter draws light)
export function drawLampGlory(g, L, a, t) {
  if (a <= 0) return;
  const [x, y] = L; goldPat(g); const zk = Math.min(1, 1.5 / Math.max(lineWeights().ZOOM, .01));
  for (let k = 0; k < 16; k++) { const an = k / 16 * TAU + .1, r0 = 44, r1 = r0 + ((k % 2 ? 40 : 84) * zk * (1 + .05 * Math.sin(t * 9 + k))) * a;
    const p = P2(q => { const w = .05; q.moveTo(x + Math.cos(an - w) * r0, y + Math.sin(an - w) * r0); q.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); q.lineTo(x + Math.cos(an + w) * r0, y + Math.sin(an + w) * r0); q.closePath(); });
    g.save(); g.fillStyle = g.__gp; g.fill(p); g.fillStyle = 'rgba(255,240,190,.3)'; g.fill(p); g.strokeStyle = 'rgba(42,26,16,.6)'; g.lineWidth = .8 * lineWeights().LWK; g.stroke(p); g.restore(); maskPath(g, p); }
}

export function drawBorder(g, k = 1, WW = 4800, WH = 2700, b = 120) {
  if (k <= 0) return;
  const segL = 300;
  g.save();
  const outer = P2(q => { q.rect(-10, -10, WW + 20, WH + 20); q.rect(b, b, WW - 2 * b, WH - 2 * b); });
  const clipG = P2(q => { const L = k * WW * .52, Lh = k * WH * .52; q.rect(-10, -10, L + 10, b + 10); q.rect(WW - L, -10, L + 10, b + 10); q.rect(-10, WH - b, L + 10, b + 10); q.rect(WW - L, WH - b, L + 10, b + 10);
    q.rect(-10, -10, b + 10, Lh + 10); q.rect(-10, WH - Lh, b + 10, Lh + 10); q.rect(WW - b, -10, b + 10, Lh + 10); q.rect(WW - b, WH - Lh, b + 10, Lh + 10); });
  g.clip(clipG); g.clip(outer, 'evenodd');
  const segs = [];
  for (let x = b; x < WW - b; x += segL) segs.push([x, 0, Math.min(segL, WW - b - x), b, 'h']), segs.push([x, WH - b, Math.min(segL, WW - b - x), b, 'h']);
  for (let y = b; y < WH - b; y += segL) segs.push([0, y, b, Math.min(segL, WH - b - y), 'v']), segs.push([WW - b, y, b, Math.min(segL, WH - b - y), 'v']);
  segs.forEach(([sx, sy, sw, sh, o]) => {
    const idx = o === 'h' ? Math.round((sx - b) / segL) : Math.round((sy - b) / segL), col = idx % 2 ? [VERM, VERM_D] : [ULTRA, ULTRA_D];
    const p = P2(q => q.rect(sx, sy, sw, sh)); g.fillStyle = col[0]; g.fill(p); rimShade(g, p, col[1], 12); maskErase(g, p);
    g.strokeStyle = 'rgba(255,252,238,.88)'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath();
    if (o === 'h') { const cy = sy + sh / 2; for (let x = sx + 20; x <= sx + sw - 20; x += 4) { const u = (x - sx) / 60 * TAU; const yy = cy + Math.sin(u) * 16; x === sx + 20 ? g.moveTo(x, yy) : g.lineTo(x, yy); } }
    else { const cx = sx + sw / 2; for (let y = sy + 20; y <= sy + sh - 20; y += 4) { const u = (y - sy) / 60 * TAU; const xx = cx + Math.sin(u) * 16; y === sy + 20 ? g.moveTo(xx, y) : g.lineTo(xx, y); } }
    g.stroke(); g.fillStyle = 'rgba(255,252,238,.9)';
    for (let j = 0; j < 10; j++) { const u = (j + .5) / 10; const dx = o === 'h' ? sx + sw * u : sx + sw / 2 + (j % 2 ? 30 : -30), dy = o === 'h' ? sy + sh / 2 + (j % 2 ? 30 : -30) : sy + sh * u; g.beginPath(); g.arc(dx, dy, 4.5, 0, TAU); g.fill(); }
    ink(g, p, 2.4);
  });
  for (let x = b; x <= WW - b; x += segL) for (const yy of [b / 2, WH - b / 2]) { const c = P2(q => star8(q, x, yy, 32, .45)); leaf(g, c, [x - 32, yy - 32, 64, 64], { lw: 2.2 }); gpush(x, yy, 80, .8); }
  for (let y = b; y <= WH - b; y += segL) for (const xx of [b / 2, WW - b / 2]) { const c = P2(q => star8(q, xx, y, 32, .45)); leaf(g, c, [xx - 32, y - 32, 64, 64], { lw: 2.2 }); gpush(xx, y, 80, .8); }
  for (const [cx, cy] of [[b / 2, b / 2], [WW - b / 2, b / 2], [b / 2, WH - b / 2], [WW - b / 2, WH - b / 2]]) {
    const sq = P2(q => q.rect(cx - b / 2, cy - b / 2, b, b)); leaf(g, sq, [cx - b / 2, cy - b / 2, b, b], { lw: 2.6, rimW: 8 });
    const qf = P2(q => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; q.moveTo(cx + Math.cos(a) * 22 + 20, cy + Math.sin(a) * 22); q.arc(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, 20, 0, TAU); } });
    g.fillStyle = ULTRA; g.fill(qf); ink(g, qf, 2.2); maskErase(g, qf);
    const dot = P2(q => q.arc(cx, cy, 12, 0, TAU)); leaf(g, dot, [cx - 12, cy - 12, 24, 24], { lw: 1.8 }); gpush(cx, cy, 90, 1);
    pearls(g, cx, cy, 48, 16, 3, .9);
  }
  g.restore();
  const fil = (inset, w) => { const L = k * WW * .52, Lh = k * WH * .52; const p = new Path2D();
    const e = inset; p.moveTo(e, e + Lh); p.lineTo(e, e); p.lineTo(e + L, e); p.moveTo(WW - e - L, e); p.lineTo(WW - e, e); p.lineTo(WW - e, e + Lh);
    p.moveTo(WW - e, WH - e - Lh); p.lineTo(WW - e, WH - e); p.lineTo(WW - e - L, WH - e); p.moveTo(e + L, WH - e); p.lineTo(e, WH - e); p.lineTo(e, WH - e - Lh); leafCord(g, p, w, { ink: 3 }); };
  fil(8, 13); fil(b - 2, 11);
}

