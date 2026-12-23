// Rhythm Game Show — MINIMAL HONEST LAYER (not a separable upstream engine).
// Upstream (lemo-opuscar styles/game-show/demo/) is three monolithic SVG
// story films (main.js / main_b.js / main_v1.js, ~100 KB each) whose cast
// is named AI products and whose scenes are the demo's history timeline;
// there is no generic engine module to port, and the product names /
// story must not ship. This file is an original VES Canvas-2D layer that
// keeps only the style grammar those films use: flat saturated stage,
// scalloped curtain, thick ink outlines, original "bean" mascots that
// bounce on the beat, call-and-response cue cards, a big judgement word
// ("Perfect!"), confetti and an audience silhouette row. No real show,
// game, product or person is named or drawn. Palette adapted from the
// upstream demo colours. Original style: Lemo-Opuscar by Lemomo
// (LemoLab), MIT (see ../../LEMO-OPUSCAR-MIT.txt). Fonts are not
// bundled; pass family names (rounded display reads best).
import { clamp, seg, mulberry, hash } from '/shared/lib.js';

export const C = {
  paper: '#F4ECDD', navy: '#1D2340', blue: '#2E55D6', pink: '#FF5A87',
  yellow: '#FFC628', orange: '#F58A34', cream: '#FFF4E2', red: '#E8384F',
  night: '#18203F', mint: '#56C29E', stage: '#6C3BD4', stageD: '#4A24A0',
  curtain: '#FF4D6D', ink: '#241A33', white: '#FFFFFF',
};
export const BEAN_COLS = ['#3FA7F5', '#8B5CF6', '#F58A34', '#E8E4DA',
  '#56C29E', '#FF5A87', '#FFC628', '#4DD0C4'];

const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

// Flat shape with the house look: fill, hard offset shadow, ink outline.
export function shape(g, pathFn, fill, o = {}) {
  const sh = o.sh ?? 8;
  g.save();
  if (sh) { g.save(); g.translate(sh * .7, sh); pathFn(g); g.fillStyle = o.shade || 'rgba(24,16,48,.28)'; g.fill(); g.restore(); }
  pathFn(g); g.fillStyle = fill; g.fill();
  if (o.lw !== 0) { g.strokeStyle = o.line || C.ink; g.lineWidth = o.lw || 7; g.lineJoin = 'round'; g.stroke(); }
  g.restore();
}

export function outlinedText(g, txt, x, y, o = {}) {
  g.save();
  g.font = o.font || '700 72px Fredoka, "Arial Rounded MT Bold", sans-serif';
  g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
  if (o.rot) { g.translate(x, y); g.rotate(o.rot); x = 0; y = 0; }
  g.lineJoin = 'round';
  if (o.shadow) { g.fillStyle = o.shadow; g.fillText(txt, x + (o.sd?.[0] ?? 5), y + (o.sd?.[1] ?? 7)); }
  g.strokeStyle = o.line || C.ink; g.lineWidth = o.lw ?? 12; g.strokeText(txt, x, y);
  g.fillStyle = o.fill || C.white; g.fillText(txt, x, y);
  g.restore();
}

// Stage: saturated flat backdrop, scalloped top curtain, floor band,
// spotlight cones. t drives the slow curtain shimmer / spot sway.
export function stage(g, t, o = {}) {
  const W = 1920, H = 1080;
  g.fillStyle = o.bg || C.stage; g.fillRect(0, 0, W, H);
  // radiating backdrop stripes (very flat, two purples)
  g.save(); g.translate(W / 2, 1150);
  for (let i = 0; i < 24; i += 2) {
    const a0 = Math.PI + i / 24 * Math.PI, a1 = Math.PI + (i + 1) / 24 * Math.PI;
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 2200, a0, a1); g.closePath();
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fill();
  }
  g.restore();
  // spotlights
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const [x0, col] of [[260, 'rgba(255,214,90,'], [1660, 'rgba(120,220,255,']]) {
    const sw = Math.sin(t * 1.1 + x0) * 130;
    const gr = g.createLinearGradient(x0, 0, 960 + sw, 980);
    gr.addColorStop(0, col + '.20)'); gr.addColorStop(1, col + '0)');
    g.fillStyle = gr; g.beginPath();
    g.moveTo(x0 - 46, -20); g.lineTo(x0 + 46, -20);
    g.lineTo(960 + sw + 300, 1000); g.lineTo(960 + sw - 300, 1000);
    g.closePath(); g.fill();
  }
  g.restore();
  // floor
  g.fillStyle = o.floor || C.stageD; g.fillRect(0, 880, W, 200);
  g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(0, 880, W, 8);
  g.save(); g.globalAlpha = .5; g.fillStyle = '#FFD65A';
  g.beginPath(); g.ellipse(960, 945, 760, 62, 0, 0, Math.PI * 2); g.fill(); g.restore();
  // scalloped curtain across the top
  const cy = 96 + Math.sin(t * 2) * 3;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, cy - 60);
  for (let x = W; x > 0; x -= 160) g.arc(x - 80, cy - 60, 80, 0, Math.PI, false);
  g.closePath(); g.fillStyle = C.curtain; g.fill();
  g.strokeStyle = C.ink; g.lineWidth = 7; g.stroke();
  g.fillStyle = C.yellow;
  for (let x = 80; x < W; x += 160) { g.beginPath(); g.arc(x, cy + 8, 11, 0, Math.PI * 2); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 4; g.stroke(); }
}

// Original bean mascot: rounded body, belly, stub arms, antenna ball.
// o: {s scale, bounce 0..1 squash, arms -1..1 raise, face 'grin'|'wow'|'sing', tag label|null, ant bool}
export function bean(g, x, y, col, o = {}) {
  const s = o.s || 1, sq = 1 - (o.bounce || 0) * .12;
  g.save(); g.translate(x, y); g.scale(s * (2 - sq) * .5 + s * .5, s * sq);
  const arms = o.arms ?? .4;
  for (const dir of [-1, 1]) {
    g.save(); g.translate(dir * 74, -92); g.rotate(dir * (0.5 + arms * 1.5));
    shape(g, gg => rr(gg, -15, 0, 30, 76, 15), col, { sh: 5, lw: 6 });
    g.beginPath(); g.arc(0, 82, 19, 0, Math.PI * 2); g.fillStyle = C.white; g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 6; g.stroke(); g.restore();
  }
  for (const dir of [-1, 1]) {
    g.beginPath(); g.ellipse(dir * 38, -6, 34, 16, 0, 0, Math.PI * 2);
    g.fillStyle = col; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 6; g.stroke();
  }
  shape(g, gg => {
    gg.beginPath();
    gg.moveTo(-84, -18); gg.bezierCurveTo(-92, -118, -54, -182, 0, -182);
    gg.bezierCurveTo(54, -182, 92, -118, 84, -18);
    gg.bezierCurveTo(76, 2, -76, 2, -84, -18); gg.closePath();
  }, col, { sh: 8, lw: 7 });
  g.beginPath(); g.ellipse(0, -52, 46, 34, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
  if (o.ant !== false) {
    g.strokeStyle = C.ink; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, -180); g.lineTo(0, -216); g.stroke();
    g.beginPath(); g.arc(0, -232, 17, 0, Math.PI * 2);
    g.fillStyle = C.yellow; g.fill(); g.lineWidth = 6; g.stroke();
  }
  // face
  for (const dir of [-1, 1]) {
    g.beginPath(); g.ellipse(dir * 30, -122, 15, 19, 0, 0, Math.PI * 2);
    g.fillStyle = C.white; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 5; g.stroke();
    g.beginPath(); g.arc(dir * 30 + (o.look || 0) * 5, -118, 6.5, 0, Math.PI * 2);
    g.fillStyle = C.ink; g.fill();
  }
  g.strokeStyle = C.ink; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath();
  if (o.face === 'wow' || o.face === 'sing') { g.ellipse(0, -82, 15, o.face === 'sing' ? 20 : 13, 0, 0, Math.PI * 2); g.fillStyle = '#7A2436'; g.fill(); g.stroke(); }
  else { g.arc(0, -96, 24, Math.PI * .15, Math.PI * .85); g.stroke(); }
  for (const dir of [-1, 1]) {
    g.beginPath(); g.ellipse(dir * 56, -94, 13, 8, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,110,140,.65)'; g.fill();
  }
  if (o.tag) {
    shape(g, gg => rr(gg, -52, -34, 104, 34, 10), C.white, { sh: 4, lw: 5 });
    outlinedText(g, o.tag, 0, -16, { font: '700 24px Fredoka, sans-serif', fill: C.navy, lw: 0 });
  }
  g.restore();
}

// Beat cue card (top-left): round tag + label, pops on the beat.
export function cueCard(g, x, y, big, small, t, o = {}) {
  const pop = 1 + Math.max(0, 1 - ((t * 2) % 1)) * .05;
  g.save(); g.translate(x, y); g.scale(pop, pop); g.rotate(-.02);
  shape(g, gg => rr(gg, -190, -64, 380, 128, 26), o.fill || C.red, { sh: 9, lw: 7 });
  outlinedText(g, big, 0, -22, { font: '700 54px Fredoka, sans-serif', fill: C.white, lw: 9, shadow: 'rgba(24,16,48,.35)' });
  outlinedText(g, small, 0, 34, { font: '600 30px Fredoka, sans-serif', fill: C.cream, lw: 6 });
  g.restore();
}

// Judgement word with pop-in (lt = seconds since it landed).
export function judge(g, txt, x, y, lt, o = {}) {
  const p = clamp(lt / .22), s = (o.s || 1) * (p < 1 ? .4 + .6 * (1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2)) : 1);
  const a = lt > 1.4 ? clamp(1 - (lt - 1.4) / .4) : 1;
  g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(s, s);
  outlinedText(g, txt, 0, 0, {
    font: '700 104px Fredoka, "Arial Rounded MT Bold", sans-serif',
    fill: o.fill || C.yellow, lw: 16, rot: -.05, shadow: C.pink, sd: [7, 9],
  });
  g.restore();
}

// Falling rhythm notes (deterministic from t): discs with a stem.
export function notes(g, t, o = {}) {
  const n = o.n || 14, cols = [C.pink, C.yellow, C.mint, '#4DD0C4', C.orange];
  for (let i = 0; i < n; i++) {
    const speed = .10 + hash(i * 3.1) * .08;
    const u = (t * speed + hash(i * 7.7)) % 1;
    const x = 140 + hash(i * 13.3) * 1640 + Math.sin(t * 2 + i) * 14;
    const y = 150 + u * 700, col = cols[i % cols.length];
    g.save(); g.translate(x, y); g.rotate(Math.sin(t * 3 + i * 2) * .25);
    g.strokeStyle = C.ink; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(20, -4); g.lineTo(20, -58); g.stroke();
    g.beginPath(); g.moveTo(20, -58); g.quadraticCurveTo(52, -50, 46, -22);
    g.quadraticCurveTo(34, -40, 20, -38); g.closePath();
    g.fillStyle = col; g.fill(); g.lineWidth = 5; g.stroke();
    g.beginPath(); g.ellipse(0, 0, 24, 17, -.35, 0, Math.PI * 2);
    g.fillStyle = col; g.fill(); g.lineWidth = 6; g.stroke();
    g.restore();
  }
}

export function confetti(g, t, t0 = 0, o = {}) {
  const r = mulberry(o.seed || 7), cols = [C.pink, C.yellow, C.mint, C.blue, C.orange, C.white];
  for (let i = 0; i < (o.n || 130); i++) {
    const x0 = r() * 1920, vy = 200 + r() * 280, ph = r() * 6.28, sz = 10 + r() * 15, dl = r() * .6;
    const tt = t - t0 - dl; if (tt < 0) continue;
    const y = -40 + ((tt * vy) % 1220), x = x0 + Math.sin(tt * 3 + ph) * 42;
    g.save(); g.translate(x, y); g.rotate(tt * 4 + ph);
    g.scale(1, Math.abs(Math.sin(tt * 6 + ph)) + .15);
    g.fillStyle = cols[i % cols.length]; g.strokeStyle = C.ink; g.lineWidth = 2.5;
    g.beginPath(); g.rect(-sz / 2, -sz / 3, sz, sz * .66); g.fill(); g.stroke();
    g.restore();
  }
}

// Audience: two rows of dark head silhouettes bobbing on the beat.
export function audience(g, t, o = {}) {
  for (let row = 0; row < 2; row++) {
    const y = 1012 + row * 62, r = 44 + row * 10;
    for (let i = 0; i < 15; i++) {
      const x = 60 + i * 132 + (row ? 62 : 0);
      const bob = Math.abs(Math.sin(t * Math.PI * 2 + i * .7 + row)) * 10;
      g.beginPath(); g.arc(x, y - bob, r, Math.PI, 0); g.closePath();
      g.fillStyle = row ? '#2A1A52' : '#3A2470'; g.fill();
      g.strokeStyle = 'rgba(20,12,44,.8)'; g.lineWidth = 4; g.stroke();
    }
  }
}

// Score / report card (generic labels supplied by the scene).
export function scoreCard(g, x, y, title, rows, o = {}) {
  const w = o.w || 560, h = 120 + rows.length * 74;
  shape(g, gg => rr(gg, x - w / 2, y - h / 2, w, h, 30), C.cream, { sh: 12, lw: 8 });
  outlinedText(g, title, x, y - h / 2 + 58, { font: '700 52px Fredoka, sans-serif', fill: C.navy, lw: 0 });
  rows.forEach(([label, val, col], i) => {
    const ry = y - h / 2 + 138 + i * 74;
    outlinedText(g, label, x - w / 2 + 44, ry, { font: '600 36px Fredoka, sans-serif', fill: C.navy, lw: 0, align: 'left' });
    shape(g, gg => rr(gg, x + w / 2 - 190, ry - 28, 146, 56, 16), col || C.mint, { sh: 5, lw: 5 });
    outlinedText(g, val, x + w / 2 - 117, ry + 2, { font: '700 38px Fredoka, sans-serif', fill: C.white, lw: 6 });
  });
}
