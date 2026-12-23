// All paper-cut art: characters (poses that can be redrawn every frame) + set props + book pages
import { mulberry, TAU, clamp, lerp } from '/shared/lib.js';
import { cv, finishCut, sh, blob, smoothClosed, smoothOpen, crescent, paperFill, INK, GRAIN, rr } from './paper.js';

const LW = 9;   // main outline
const LW2 = 5;  // detail lines

// (demo sprite character excluded: story content, not engine)
// ============ Crumple (crumpled-paper monster) ============
export const CR_W = 760, CR_H = 760;
const CRUMPLE_PTS = (() => { const R = mulberry(41), pts = []; for (let i = 0; i < 17; i++) { const a = i / 17 * TAU + (R() - .5) * .18, r = 270 * (.82 + R() * .2); pts.push([380 + Math.cos(a) * r, 400 + Math.sin(a) * r * .92]); } return pts; })();
export function drawCrumple(x, p = {}) {
  const { mood = 'angry', blink = 0, mouthOpen = 0 } = p;
  x.clearRect(0, 0, CR_W, CR_H);
  const W = cv(CR_W, CR_H), a = W.getContext('2d'), R = mulberry(77), P = CRUMPLE_PTS;
  const body = () => { a.beginPath(); a.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) a.lineTo(P[i][0], P[i][1]); a.closePath(); };
  body(); a.fillStyle = '#f2eee4'; a.fill();
  a.save(); body(); a.clip();
  const C = [372, 392];
  for (let i = 0; i < P.length; i++) {
    const q = P[(i + 1) % P.length], m = [(P[i][0] + q[0]) / 2 + (R() - .5) * 60, (P[i][1] + q[1]) / 2 + (R() - .5) * 60];
    const tone = 214 + R() * 38 - (Math.cos(i / P.length * TAU - .8) * 18);
    a.beginPath(); a.moveTo(C[0] + (R() - .5) * 90, C[1] + (R() - .5) * 90); a.lineTo(P[i][0], P[i][1]); a.lineTo(m[0], m[1]); a.closePath();
    a.fillStyle = `rgb(${tone | 0},${(tone - 4) | 0},${(tone - 14) | 0})`; a.fill();
  }
  a.strokeStyle = 'rgba(120,105,90,.55)'; a.lineWidth = 3.5;
  for (let i = 0; i < 16; i++) { const p0 = P[(R() * P.length) | 0], p1 = [C[0] + (R() - .5) * 260, C[1] + (R() - .5) * 260]; a.beginPath(); a.moveTo(p0[0], p0[1]); a.lineTo(lerp(p0[0], p1[0], .5) + (R() - .5) * 40, lerp(p0[1], p1[1], .5) + (R() - .5) * 40); a.lineTo(p1[0], p1[1]); a.stroke(); }
  // ruled lines (notebook paper)
  a.strokeStyle = 'rgba(110,150,210,.35)'; a.lineWidth = 4;
  for (let k = 0; k < 7; k++) { a.beginPath(); let y = 190 + k * 70; a.moveTo(90, y); for (let xx = 90; xx < 680; xx += 60) a.lineTo(xx, y + Math.sin(xx * .05 + k) * 12); a.stroke(); }
  a.restore();
  body(); sh(a, null, LW + 1);
  // face
  const ex = 395, ey = 390;
  if (mood === 'dizzy') {
    for (const dx of [-72, 72]) { a.beginPath(); for (let i = 0; i < 40; i++) { const an = i * .5, r = i * 1.1; a.lineTo(ex + dx + Math.cos(an) * r, ey + Math.sin(an) * r); } a.lineWidth = 8; a.strokeStyle = INK; a.stroke(); }
    a.beginPath(); a.moveTo(ex - 50, ey + 110); for (let i = 0; i <= 6; i++) a.lineTo(ex - 50 + i * 17, ey + 110 + (i % 2 ? -14 : 8)); a.lineWidth = 8; a.stroke();
  } else {
    for (const dx of [-72, 72]) {
      const ry = 34 * (1 - blink * .9);
      a.beginPath(); a.ellipse(ex + dx, ey + 12, 22, ry, 0, 0, TAU); a.fillStyle = INK; a.fill();
      if (ry > 10) { a.beginPath(); a.ellipse(ex + dx - 6, ey - 4, 7, 10, 0, 0, TAU); a.fillStyle = '#fff'; a.fill(); }
    }
    a.lineCap = 'round'; a.strokeStyle = INK;
    if (mood === 'angry') {
      a.lineWidth = 20; a.beginPath(); a.moveTo(ex - 120, ey - 58); a.lineTo(ex - 36, ey - 26); a.moveTo(ex + 120, ey - 58); a.lineTo(ex + 36, ey - 26); a.stroke();
      a.beginPath(); a.moveTo(ex - 58, ey + 120); a.quadraticCurveTo(ex, ey + 74 - mouthOpen * 20, ex + 58, ey + 120);
      if (mouthOpen > .05) { a.quadraticCurveTo(ex, ey + 120 + mouthOpen * 50, ex - 58, ey + 120); sh(a, '#7a2323', 8); } else { a.lineWidth = 10; a.stroke(); }
    } else {
      a.lineWidth = 10; a.beginPath(); a.moveTo(ex - 50, ey + 90); a.quadraticCurveTo(ex, ey + 130, ex + 50, ey + 90); a.stroke();
    }
  }
  x.drawImage(finishCut(W, 14, { grainA: .5 }), 0, 0);
}

// ============ Whale ============
export function drawWhale(x, p = {}) {
  const w = x.canvas.width, h = x.canvas.height; x.clearRect(0, 0, w, h);
  const W = cv(w, h), a = W.getContext('2d');
  const body = () => { a.beginPath(); a.moveTo(140, 470); a.bezierCurveTo(130, 250, 380, 150, 640, 170); a.bezierCurveTo(900, 190, 1020, 300, 1070, 380); a.bezierCurveTo(1120, 330, 1180, 250, 1250, 230); a.bezierCurveTo(1240, 320, 1200, 380, 1170, 420); a.bezierCurveTo(1230, 440, 1290, 500, 1300, 560); a.bezierCurveTo(1220, 540, 1140, 500, 1080, 470); a.bezierCurveTo(1000, 560, 800, 620, 560, 620); a.bezierCurveTo(330, 620, 150, 580, 140, 470); a.closePath(); };
  crescent(a, body, '#2f6db0', 0, -40, '#4b90d6'); body(); sh(a, null, LW + 2);
  a.save(); body(); a.clip(); a.beginPath(); a.moveTo(150, 500); a.bezierCurveTo(400, 560, 800, 560, 1080, 470); a.lineTo(1080, 700); a.lineTo(150, 700); a.closePath(); a.fillStyle = '#cfe6f7'; a.fill();
  a.strokeStyle = '#9cc4e4'; a.lineWidth = 5; for (let i = 0; i < 6; i++) { a.beginPath(); a.moveTo(260 + i * 110, 540 + Math.sin(i) * 4); a.lineTo(280 + i * 110, 610); a.stroke(); }
  a.restore(); body(); sh(a, null, LW + 2);
  a.beginPath(); a.moveTo(150, 500); a.bezierCurveTo(400, 560, 800, 560, 1080, 470); a.lineWidth = LW2; a.strokeStyle = INK; a.stroke();
  // eyes, blush, mouth
  if (p.happy) { a.beginPath(); a.moveTo(300, 380); a.quadraticCurveTo(330, 340, 360, 380); a.lineWidth = 11; a.lineCap = 'round'; a.stroke(); }
  else { a.beginPath(); a.ellipse(330, 370, 22, 36, 0, 0, TAU); a.fillStyle = INK; a.fill(); a.beginPath(); a.ellipse(323, 356, 8, 11, 0, 0, TAU); a.fillStyle = '#fff'; a.fill(); }
  a.beginPath(); a.ellipse(300, 440, 40, 22, 0, 0, TAU); a.fillStyle = 'rgba(255,130,150,.55)'; a.fill();
  a.beginPath(); a.moveTo(190, 470); a.quadraticCurveTo(260, 520, 360, 480); a.lineWidth = 9; a.strokeStyle = INK; a.lineCap = 'round'; a.stroke();
  // fin
  a.beginPath(); a.moveTo(560, 520); a.bezierCurveTo(600, 600, 660, 640, 720, 630); a.bezierCurveTo(690, 590, 660, 540, 640, 510); a.closePath(); sh(a, '#3a7cc2', LW2 + 2);
  // blowhole
  a.beginPath(); a.ellipse(600, 178, 30, 10, 0, 0, TAU); sh(a, '#2a5a90', LW2);
  x.drawImage(finishCut(W, 16), 0, 0);
}

// ============ Static paper cut-outs (generated once) ============
// each returns {c: canvas, w,h: metres (world size), ax,ay: anchor (0..1)}
const PPM = 5200; // pixels per metre for static props
function cut(wm, hm, draw, o = {}) {
  const pad = o.pad ?? 30, w = Math.ceil(wm * PPM) + pad * 2, h = Math.ceil(hm * PPM) + pad * 2;
  const c = cv(w, h), x = c.getContext('2d'); x.translate(pad, pad);
  draw(x, w - pad * 2, h - pad * 2);
  const out = o.raw ? c : finishCut(c, o.border ?? 14, o);
  return { c: out, w: w / PPM, h: h / PPM, ax: o.ax ?? .5, ay: o.ay ?? 1 - pad / h, pad };
}
export { cut, PPM };

// Hill: width wm, height hm
export function hill(wm, hm, col, shade, seed, o = {}) {
  return cut(wm, hm, (x, W, H) => {
    const R = mulberry(seed), n = o.bumps ?? 3, pts = [[0, H]];
    for (let i = 0; i <= n * 2; i++) {
      const u = i / (n * 2), top = i % 2 === 0 ? (.25 + R() * .45) : (.05 + R() * .2);
      pts.push([u * W, H * (i % 2 ? top : top + .1) + (i === 0 || i === n * 2 ? H * .35 : 0)]);
    }
    pts.push([W, H]);
    const path = () => { x.beginPath(); x.moveTo(0, H + 40); x.lineTo(pts[1][0], pts[1][1]); smoothOpen(x, pts.slice(1, -1), false); x.lineTo(W, H + 40); x.closePath(); };
    crescent(x, path, shade, 40, 30, col); path(); sh(x, null, LW);
    // grass-tuft pattern
    x.strokeStyle = shade; x.lineWidth = 6; x.lineCap = 'round';
    for (let i = 0; i < (o.tufts ?? 10); i++) { const px = W * (.08 + R() * .84), py = H * (.45 + R() * .45); x.beginPath(); x.moveTo(px - 14, py); x.lineTo(px - 6, py - 22); x.moveTo(px, py); x.lineTo(px + 2, py - 30); x.moveTo(px + 12, py); x.lineTo(px + 12, py - 20); x.stroke(); }
    if (o.dots) { for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(W * (.1 + R() * .8), H * (.5 + R() * .4), 8 + R() * 6, 0, TAU); x.fillStyle = pickc(R, o.dots); x.fill(); } }
  }, { ay: 1, ...o });
}
const pickc = (R, a) => a[(R() * a.length) | 0];

// Lollipop tree (paper cut-out + wooden stick)
export function lolliTree(hm, col, shade, seed) {
  return cut(hm * .62, hm, (x, W, H) => {
    const R = mulberry(seed), r = W * .46, cy = r + 6;
    rr(x, W / 2 - 16, cy, 32, H - cy, 8); sh(x, '#a8733f', LW2 + 1);
    x.strokeStyle = '#7c5129'; x.lineWidth = 3; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(W / 2 - 6 + (i % 2) * 10, cy + 40 + i * (H - cy) / 6); x.lineTo(W / 2 - 4 + (i % 2) * 8, cy + 80 + i * (H - cy) / 6); x.stroke(); }
    const can = () => blob(x, W / 2, cy, r, r * .96, .06, seed);
    crescent(x, can, shade, 30, 26, col); can(); sh(x, null, LW);
    x.strokeStyle = shade; x.lineWidth = 6; x.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const a = R() * TAU, d = r * (.3 + R() * .45), px = W / 2 + Math.cos(a) * d, py = cy + Math.sin(a) * d; x.beginPath(); x.arc(px, py, 18, .3, 2.2); x.stroke(); }
    x.beginPath(); x.ellipse(W / 2 - r * .4, cy - r * .45, r * .22, r * .12, -.6, 0, TAU); x.fillStyle = 'rgba(255,255,255,.35)'; x.fill();
  });
}
// Pine: three stacked triangles
export function pine(hm, col, shade, seed, tiers = 3) {
  return cut(hm * .55, hm, (x, W, H) => {
    rr(x, W / 2 - 18, H * .72, 36, H * .28, 6); sh(x, '#7d5230', LW2 + 1);
    for (let k = 0; k < tiers; k++) {
      const top = H * (.02 + k * .2), bot = H * (.38 + k * .2), hw = W * (.26 + k * .12);
      const p = () => { x.beginPath(); x.moveTo(W / 2, top); x.quadraticCurveTo(W / 2 + hw * .5, (top + bot) / 2, W / 2 + hw, bot); x.quadraticCurveTo(W / 2, bot + 26, W / 2 - hw, bot); x.quadraticCurveTo(W / 2 - hw * .5, (top + bot) / 2, W / 2, top); x.closePath(); };
      crescent(x, p, shade, 26, 0, col); p(); sh(x, null, LW);
    }
  });
}
// Bush
export function bush(wm, hm, col, shade, seed, berries) {
  return cut(wm, hm, (x, W, H) => {
    const R = mulberry(seed), n = 4, pts = [];
    const p = () => {
      x.beginPath(); x.moveTo(0, H);
      for (let i = 0; i < n; i++) { const cx = W * (i + .5) / n, r = W / n * (.62 + R() * .1); x.arc(cx, H - r * .9 - (i % 2 ? H * .15 : 0), r, Math.PI * (1 + (i ? .05 : -.1)), Math.PI * 2 - .1 * (i < n - 1)); }
      x.lineTo(W, H); x.closePath();
    };
    const s = R; const seedR = mulberry(seed);
    const pp = () => { const RR = mulberry(seed); x.beginPath(); x.moveTo(4, H); for (let i = 0; i < n; i++) { const cx = W * (i + .5) / n, r = W / n * (.66 + RR() * .1); x.arc(cx, H * .98 - r * .95 - (i % 2 ? H * .16 : 0), r, Math.PI * 1.02, Math.PI * 1.98); } x.lineTo(W - 4, H); x.closePath(); };
    crescent(x, pp, shade, 24, 24, col); pp(); sh(x, null, LW);
    if (berries) for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(W * (.15 + seedR() * .7), H * (.35 + seedR() * .45), 14, 0, TAU); sh(x, berries, 4); }
  });
}
// Flower
export function flower(hm, petal, seed) {
  return cut(hm * .5, hm, (x, W, H) => {
    const cy = W * .45;
    x.beginPath(); x.moveTo(W / 2, cy); x.quadraticCurveTo(W / 2 + 14, H * .6, W / 2, H); x.lineWidth = 12; x.strokeStyle = INK; x.stroke(); x.lineWidth = 6; x.strokeStyle = '#4ea83d'; x.stroke();
    x.beginPath(); x.ellipse(W / 2 + 30, H * .72, 34, 14, -.5, 0, TAU); sh(x, '#5cbf48', 4);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; x.beginPath(); x.ellipse(W / 2 + Math.cos(a) * W * .22, cy + Math.sin(a) * W * .22, W * .17, W * .12, a, 0, TAU); sh(x, petal, 5); }
    x.beginPath(); x.arc(W / 2, cy, W * .13, 0, TAU); sh(x, '#ffd23f', 5);
  }, { border: 10 });
}
// Mushroom house
export function mushHouse(hm) {
  return cut(hm * 1.0, hm, (x, W, H) => {
    // stalk
    const stem = () => { x.beginPath(); x.moveTo(W * .22, H); x.bezierCurveTo(W * .2, H * .72, W * .28, H * .56, W * .3, H * .48); x.lineTo(W * .7, H * .48); x.bezierCurveTo(W * .72, H * .56, W * .8, H * .72, W * .78, H); x.closePath(); };
    crescent(x, stem, '#e2cfa8', 34, 0, '#fbefd3'); stem(); sh(x, null, LW);
    // doorway (the door is a separate piece)
    x.beginPath(); x.moveTo(W * .38, H); x.lineTo(W * .38, H * .78); x.arc(W * .5, H * .78, W * .12, Math.PI, 0); x.lineTo(W * .62, H); x.closePath(); sh(x, '#3b2418', LW2);
    // window
    x.beginPath(); x.arc(W * .68, H * .7, W * .055, 0, TAU); sh(x, '#6b4a2f', LW2 + 2);
    // cap
    const cap = () => { x.beginPath(); x.moveTo(W * .02, H * .52); x.bezierCurveTo(W * .0, H * .1, W * .3, 0, W * .5, 0); x.bezierCurveTo(W * .7, 0, W * 1.0, H * .1, W * .98, H * .52); x.quadraticCurveTo(W * .5, H * .6, W * .02, H * .52); x.closePath(); };
    crescent(x, cap, '#c23a2e', 40, 30, '#ec5140'); cap(); sh(x, null, LW + 1);
    const R = mulberry(5);
    for (const [u, v, r] of [[.2, .3, .07], [.45, .14, .08], [.72, .26, .09], [.34, .42, .05], [.86, .42, .05], [.6, .45, .045]]) { blob(x, W * u, H * v, W * r, W * r * .8, .08, (R() * 99) | 0); sh(x, '#fff7ea', LW2); }
    // chimney
  });
}
export function door(hm) {
  return cut(hm * .7, hm, (x, W, H) => {
    x.beginPath(); x.moveTo(0, H); x.lineTo(0, W / 2); x.arc(W / 2, W / 2, W / 2, Math.PI, 0); x.lineTo(W, H); x.closePath(); sh(x, '#a8683a', LW2 + 1);
    x.strokeStyle = '#7b4a28'; x.lineWidth = 5; for (const u of [.33, .66]) { x.beginPath(); x.moveTo(W * u, W * .1); x.lineTo(W * u, H); x.stroke(); }
    x.beginPath(); x.arc(W * .8, H * .6, 12, 0, TAU); sh(x, '#ffd23f', 4);
  }, { border: 8, ay: 1 });
}
export function windowGlow(rm) {
  return cut(rm * 2, rm * 2, (x, W, H) => {
    x.beginPath(); x.arc(W / 2, H / 2, W / 2, 0, TAU); x.fillStyle = '#ffd766'; x.fill();
    x.strokeStyle = '#6b4a2f'; x.lineWidth = 10; x.beginPath(); x.moveTo(W / 2, 0); x.lineTo(W / 2, H); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.stroke();
  }, { border: 0, grain: false, ay: .5 });
}
// Sun (on a wooden stick)
export function sunOnStick(rm, stickm) {
  return cut(rm * 2.6, rm * 2.6 + stickm, (x, W, H) => {
    const cx = W / 2, cy = W / 2, r = rm * PPM;
    rr(x, cx - 14, cy, 28, H - cy, 6); sh(x, '#b27a45', LW2 + 1);
    x.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, rad = i % 2 ? r * 1.08 : r * 1.28; x.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); } x.closePath(); sh(x, '#ffb52e', LW);
    const disk = () => { x.beginPath(); x.arc(cx, cy, r * .9, 0, TAU); };
    crescent(x, disk, '#ffb02a', 26, 26, '#ffd84a'); disk(); sh(x, null, LW);
    x.lineCap = 'round'; x.strokeStyle = INK; x.lineWidth = 11;
    x.beginPath(); x.moveTo(cx - r * .42, cy - r * .05); x.quadraticCurveTo(cx - r * .28, cy - r * .22, cx - r * .14, cy - r * .05); x.moveTo(cx + r * .14, cy - r * .05); x.quadraticCurveTo(cx + r * .28, cy - r * .22, cx + r * .42, cy - r * .05); x.stroke();
    x.beginPath(); x.moveTo(cx - r * .25, cy + r * .25); x.quadraticCurveTo(cx, cy + r * .48, cx + r * .25, cy + r * .25); x.stroke();
    x.beginPath(); x.ellipse(cx - r * .55, cy + r * .2, r * .14, r * .08, 0, 0, TAU); x.ellipse(cx + r * .55, cy + r * .2, r * .14, r * .08, 0, 0, TAU); x.fillStyle = 'rgba(255,110,80,.45)'; x.fill();
  }, { ay: 1 });
}
export function cloud(wm, seed, col = '#ffffff') {
  return cut(wm, wm * .55, (x, W, H) => {
    const p = () => { x.beginPath(); x.moveTo(W * .1, H * .9); x.arc(W * .22, H * .66, H * .28, Math.PI * .6, Math.PI * 1.55); x.arc(W * .45, H * .42, H * .38, Math.PI * 1.1, Math.PI * 1.85); x.arc(W * .72, H * .5, H * .32, Math.PI * 1.25, Math.PI * .1); x.arc(W * .82, H * .72, H * .2, Math.PI * 1.6, Math.PI * .5); x.closePath(); };
    crescent(x, p, '#d7e6f2', 0, -22, col); p(); sh(x, null, LW);
  }, { ay: 0 });
}
export function sign(wm, text, font = '700 120px sans-serif') {
  return cut(wm, wm * .75, (x, W, H) => {
    rr(x, W / 2 - 20, H * .3, 40, H * .7, 8); sh(x, '#8d5a31', LW2 + 1);
    const b = () => { x.beginPath(); x.moveTo(W * .04, H * .08); x.lineTo(W * .96, H * .04); x.lineTo(W * .98, H * .5); x.lineTo(W * .02, H * .54); x.closePath(); };
    crescent(x, b, '#b98150', 0, 20, '#d9a36c'); b(); sh(x, null, LW);
    x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#5a3417'; x.save(); x.translate(W / 2, H * .29); x.rotate(-.025);
    let fs = parseInt(font.match(/(\d+)px/)[1]); while (x.measureText(text).width > W * .82 && fs > 20) { fs -= 4; x.font = font.replace(/\d+px/, fs + 'px'); }
    x.fillText(text, 0, 0); x.restore();
  });
}
export function fence(wm, hm) {
  return cut(wm, hm, (x, W, H) => {
    rr(x, 0, H * .35, W, H * .12, 6); sh(x, '#fff3dc', LW2); rr(x, 0, H * .68, W, H * .12, 6); sh(x, '#fff3dc', LW2);
    const n = Math.max(3, Math.round(W / 70));
    for (let i = 0; i < n; i++) { const px = (i + .5) / n * W, pw = W / n * .5; x.beginPath(); x.moveTo(px - pw / 2, H); x.lineTo(px - pw / 2, H * .12); x.lineTo(px, 0); x.lineTo(px + pw / 2, H * .12); x.lineTo(px + pw / 2, H); x.closePath(); sh(x, '#fffaf0', LW2 + 1); }
  }, { border: 10 });
}
// Wave strip: width wm, height hm; scalloped waves along the top edge + white foam
export function waveStrip(wm, hm, col, dark, seed, n = 9) {
  return cut(wm, hm, (x, W, H) => {
    const p = () => { x.beginPath(); x.moveTo(0, H + 30); x.lineTo(0, H * .45); for (let i = 0; i < n; i++) { const x0 = W * i / n, x1 = W * (i + 1) / n; x.bezierCurveTo(x0 + (x1 - x0) * .25, H * .0, x0 + (x1 - x0) * .7, H * .0, x1 - (x1 - x0) * .08, H * .38); x.quadraticCurveTo(x1 - (x1 - x0) * .2, H * .2, x1 - (x1 - x0) * .02, H * .45); } x.lineTo(W, H + 30); x.closePath(); };
    crescent(x, p, dark, 0, -30, col); p(); sh(x, null, LW);
    x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 9; x.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x0 = W * i / n, x1 = W * (i + 1) / n; x.beginPath(); x.moveTo(x0 + (x1 - x0) * .2, H * .32); x.bezierCurveTo(x0 + (x1 - x0) * .35, H * .12, x0 + (x1 - x0) * .6, H * .12, x0 + (x1 - x0) * .72, H * .26); x.stroke(); }
    const R = mulberry(seed); x.strokeStyle = dark; x.lineWidth = 6;
    for (let i = 0; i < n * 1.5; i++) { const px = R() * W, py = H * (.55 + R() * .35); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 20, py - 12, px + 40, py); x.stroke(); }
  }, { ay: 1 });
}
export function boat(wm, part = 'all') {
  return cut(wm, wm * .62, (x, W, H) => {
    if (part !== 'hull') {
      const sail = () => { x.beginPath(); x.moveTo(W * .5, 0); x.lineTo(W * .72, H * .58); x.lineTo(W * .28, H * .58); x.closePath(); };
      crescent(x, sail, '#e8a43a', 30, 0, '#ffc85a'); sail(); sh(x, null, LW);
      x.beginPath(); x.moveTo(W * .5, 8); x.lineTo(W * .5, H * .58); x.lineWidth = 4; x.strokeStyle = '#c98a2a'; x.stroke();
    }
    if (part !== 'sail') {
      const hull = () => { x.beginPath(); x.moveTo(0, H * .52); x.lineTo(W, H * .52); x.lineTo(W * .8, H); x.lineTo(W * .2, H); x.closePath(); };
      crescent(x, hull, '#c9382e', 0, -26, '#e8513f'); hull(); sh(x, null, LW);
      x.beginPath(); x.moveTo(W * .28, H * .52); x.lineTo(W * .2, H); x.moveTo(W * .72, H * .52); x.lineTo(W * .8, H); x.lineWidth = 4; x.strokeStyle = '#a82a22'; x.stroke();
    }
  }, { ay: 1 });
}
export function moon(rm) {
  return cut(rm * 2, rm * 2, (x, W, H) => {
    const p = () => { x.beginPath(); x.arc(W / 2, H / 2, W * .46, -Math.PI * .62, Math.PI * .62, true); x.arc(W * .66, H * .45, W * .38, Math.PI * .7, -Math.PI * .75, false); x.closePath(); };
    crescent(x, p, '#f0c94a', 16, 16, '#ffe680'); p(); sh(x, null, LW);
    x.beginPath(); x.moveTo(W * .2, H * .46); x.quadraticCurveTo(W * .26, H * .52, W * .32, H * .46); x.lineWidth = 9; x.strokeStyle = INK; x.lineCap = 'round'; x.stroke();
    x.beginPath(); x.moveTo(W * .24, H * .64); x.quadraticCurveTo(W * .3, H * .69, W * .36, H * .62); x.stroke();
  }, { ay: 0 });
}
export function star(rm, col = '#ffe35a') {
  return cut(rm * 2, rm * 2, (x, W, H) => {
    const p = () => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i / 10 * TAU, r = (i % 2 ? .42 : 1) * W / 2 * .96; x.lineTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r * 1.02); } x.closePath(); };
    crescent(x, p, '#f2b92e', 12, 12, col); p(); sh(x, null, LW - 2);
  }, { ay: 0, border: 10 });
}
export function island(wm) {
  return cut(wm, wm * .7, (x, W, H) => {
    const g = () => { x.beginPath(); x.moveTo(0, H); x.quadraticCurveTo(W * .5, H * .55, W, H); x.closePath(); };
    crescent(x, g, '#d8b56a', 20, 10, '#f0d38a'); g(); sh(x, null, LW);
    x.beginPath(); x.moveTo(W * .5, H * .76); x.quadraticCurveTo(W * .54, H * .45, W * .6, H * .22); x.lineWidth = 22; x.strokeStyle = INK; x.stroke(); x.lineWidth = 12; x.strokeStyle = '#a0703c'; x.stroke();
    for (let i = 0; i < 5; i++) { const a = -Math.PI * (.05 + i * .22); x.beginPath(); x.moveTo(W * .6, H * .22); x.quadraticCurveTo(W * .6 + Math.cos(a) * W * .18, H * .22 + Math.sin(a) * W * .14 - 20, W * .6 + Math.cos(a) * W * .32, H * .22 + Math.sin(a) * W * .1 + 40); x.lineWidth = 26; x.strokeStyle = INK; x.stroke(); x.lineWidth = 16; x.strokeStyle = '#4fae45'; x.stroke(); }
  });
}
export function mushroom(hm, col, seed) {
  return cut(hm * .9, hm, (x, W, H) => {
    rr(x, W * .38, H * .4, W * .24, H * .6, 20); sh(x, '#fbefd3', LW2 + 1);
    const cap = () => { x.beginPath(); x.moveTo(W * .02, H * .5); x.bezierCurveTo(W * .02, H * .05, W * .98, H * .05, W * .98, H * .5); x.quadraticCurveTo(W * .5, H * .58, W * .02, H * .5); x.closePath(); };
    crescent(x, cap, shadeOf(col), 26, 18, col); cap(); sh(x, null, LW);
    const R = mulberry(seed); for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(W * (.25 + i * .25), H * (.26 + R() * .1), W * .06, 0, TAU); sh(x, '#fff7ea', 4); }
  });
}
export function log(wm) {
  return cut(wm, wm * .32, (x, W, H) => {
    rr(x, H * .2, H * .1, W - H * .4, H * .9, H * .4); sh(x, '#9a6236', LW);
    x.strokeStyle = '#6d4222'; x.lineWidth = 5; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(W * (.2 + i * .18), H * .3); x.lineTo(W * (.3 + i * .18), H * .35); x.stroke(); }
    x.beginPath(); x.ellipse(W - H * .45, H * .55, H * .3, H * .44, 0, 0, TAU); sh(x, '#e8c28e', LW2 + 2);
    x.beginPath(); x.ellipse(W - H * .45, H * .55, H * .15, H * .22, 0, 0, TAU); x.lineWidth = 4; x.strokeStyle = '#b88a5a'; x.stroke();
  });
}
export function fern(hm, seed) {
  return cut(hm * .9, hm, (x, W, H) => {
    const R = mulberry(seed);
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k - 2) * .42, len = H * (.75 + R() * .2);
      const ex = W / 2 + Math.cos(a) * len, ey = H + Math.sin(a) * len;
      x.beginPath(); x.moveTo(W / 2, H); x.quadraticCurveTo(W / 2 + Math.cos(a) * len * .4, H + Math.sin(a) * len * .6, ex, ey); x.lineWidth = 16; x.strokeStyle = INK; x.stroke();
      for (let i = 1; i < 8; i++) { const u = i / 8, px = lerp(W / 2, ex, u), py = lerp(H, ey, u), l = (1 - u) * W * .16 + 14; for (const sgn of [-1, 1]) { x.beginPath(); x.ellipse(px + sgn * l * .5 * Math.cos(a + Math.PI / 2), py + sgn * l * .5 * Math.sin(a + Math.PI / 2), l * .55, l * .22, a + Math.PI / 2 * sgn * .8, 0, TAU); sh(x, k % 2 ? '#3f9a44' : '#4fae4c', 4); } }
      x.beginPath(); x.moveTo(W / 2, H); x.quadraticCurveTo(W / 2 + Math.cos(a) * len * .4, H + Math.sin(a) * len * .6, ex, ey); x.lineWidth = 6; x.strokeStyle = '#2f7a33'; x.stroke();
    }
  });
}
// Pencil sketch (the last page): white paper + grey pencil lines, uncoloured
export function sketchTree(hm) {
  return cut(hm * .7, hm, (x, W, H) => {
    x.fillStyle = '#fbf6ea'; blob(x, W / 2, W * .4, W * .42, W * .38, .06, 3); x.fill(); rr(x, W / 2 - 16, W * .7, 32, H - W * .7, 6); x.fill();
    pencil(x, () => blob(x, W / 2, W * .4, W * .42, W * .38, .06, 3), 3);
    pencil(x, () => { x.beginPath(); x.moveTo(W / 2 - 16, H); x.lineTo(W / 2 - 14, W * .74); x.moveTo(W / 2 + 16, H); x.lineTo(W / 2 + 14, W * .74); }, 2);
    x.strokeStyle = 'rgba(80,80,90,.35)'; x.lineWidth = 3; for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(W * .2 + i * 16, W * .2 + i * 6); x.lineTo(W * .1 + i * 16, W * .5 + i * 6); x.stroke(); }
  }, { border: 8, edge: '#cfc8ba' });
}
export function sketchHouse(hm) {
  return cut(hm * .9, hm, (x, W, H) => {
    x.fillStyle = '#fbf6ea'; x.fillRect(W * .12, H * .42, W * .76, H * .58); x.beginPath(); x.moveTo(W * .04, H * .45); x.lineTo(W * .5, H * .04); x.lineTo(W * .96, H * .45); x.fill();
    pencil(x, () => { x.beginPath(); x.rect(W * .12, H * .42, W * .76, H * .58); x.moveTo(W * .04, H * .45); x.lineTo(W * .5, H * .04); x.lineTo(W * .96, H * .45); x.rect(W * .42, H * .7, W * .16, H * .3); }, 3);
  }, { border: 8, edge: '#cfc8ba' });
}
function pencil(x, pathFn, passes = 2) {
  for (let i = 0; i < passes; i++) { x.save(); x.translate((i - 1) * 2.5, (i % 2) * 2); pathFn(); x.lineWidth = 4.5 - i; x.strokeStyle = `rgba(70,72,82,${.55 - i * .12})`; x.lineCap = 'round'; x.stroke(); x.restore(); }
}
export { pencil };
function shadeOf(hex) { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, f = .78; return `rgb(${r * f | 0},${g * f | 0},${b * f | 0})`; }
export { shadeOf };

// Leaf (falling particle)
export function leafBit(col) {
  return cut(.006, .004, (x, W, H) => { x.beginPath(); x.ellipse(W / 2, H / 2, W / 2, H / 2 * .9, 0, 0, TAU); sh(x, col, 5); x.beginPath(); x.moveTo(4, H / 2); x.lineTo(W - 4, H / 2); x.lineWidth = 3; x.strokeStyle = shadeOf(col); x.stroke(); }, { border: 6, ay: .5, pad: 14 });
}
// Small exclamation-mark sign
export function bang() {
  return cut(.012, .016, (x, W, H) => {
    x.font = `900 ${H * 1.05}px "Lilita One"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 16; x.strokeStyle = INK; x.strokeText('!', W / 2, H * .55); x.fillStyle = '#ff4b3a'; x.fillText('!', W / 2, H * .55);
  }, { border: 12, ay: 1 });
}
