// Sketchnote — minimal honest VES layer.
// Upstream has NO separable engine module: the film lives in one
// index.html (poster layout, doodles and timeline inline), so nothing
// upstream is ported. This original layer provides the generic grammar
// only: warm white page, ribbon banner title, hand-drawn rounded boxes
// with numbered step flags, chunky arrows between them, yellow marker
// highlight, small caps hand labels, stat callouts and doodle marks.
// The author supplies the topic, icons and numbers. Deterministic:
// jitter is seeded; render(t) must depend on t only.
import { clamp, lerp, mulberry, seg, ss } from '/shared/lib.js';

export const PAL = { paper: '#fbf8f1', ink: '#2b2b30', soft: '#6d6a61',
  yellow: '#f2c230', yellowSoft: 'rgba(242,194,48,.5)', orange: '#e07b2a',
  blue: '#3d6e9e', green: '#5d8a4a', red: '#c34a38', box: '#ffffff' };
export const HAND = '"Segoe Print","Bradley Hand","Comic Sans MS",cursive';

export function paper(g, W = 1920, H = 1080, seed = 3) {
  g.fillStyle = PAL.paper; g.fillRect(0, 0, W, H);
  const R = mulberry(seed); g.fillStyle = 'rgba(110,100,80,.05)';
  for (let i = 0; i < 1800; i++) g.fillRect(R() * W, R() * H, 1.6, 1.6);
  g.strokeStyle = 'rgba(61,110,158,.08)'; g.lineWidth = 2; // dot grid
  g.fillStyle = 'rgba(61,110,158,.14)';
  for (let x = 60; x < W; x += 46) for (let y = 56; y < H; y += 46) {
    g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
}
// wobbly hand stroke through pts, revealed 0..1
export function stroke(g, pts, reveal = 1, o = {}) {
  const { color = PAL.ink, w = 5, seed = 1 } = o, R = mulberry(seed * 97 + 5);
  const jit = pts.map(([x, y]) => [x + (R() - .5) * 4, y + (R() - .5) * 4]);
  let total = 0; const lens = [0];
  for (let i = 1; i < jit.length; i++) { total += Math.hypot(jit[i][0]-jit[i-1][0], jit[i][1]-jit[i-1][1]); lens.push(total); }
  const upto = total * clamp(reveal);
  g.save(); g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); let drawn = 0;
  for (let i = 0; i < jit.length; i++) {
    if (i === 0) { g.moveTo(jit[0][0], jit[0][1]); continue; }
    const sl = lens[i] - lens[i-1];
    if (drawn + sl <= upto) { g.lineTo(jit[i][0], jit[i][1]); drawn += sl; }
    else { const u = sl ? (upto - drawn) / sl : 0;
      g.lineTo(lerp(jit[i-1][0], jit[i][0], u), lerp(jit[i-1][1], jit[i][1], u)); break; }
  }
  g.stroke(); g.restore();
}
export function highlight(g, x, y, w, h = 34, reveal = 1) {
  g.save(); g.fillStyle = PAL.yellowSoft;
  g.beginPath(); g.roundRect(x, y, w * clamp(reveal), h, 6); g.fill(); g.restore();
}
export function label(g, str, x, y, o = {}) {
  const { size = 40, color = PAL.ink, align = 'center', alpha = 1, weight = 700 } = o;
  if (alpha <= 0) return;
  g.save(); g.globalAlpha = clamp(alpha); g.font = `${weight} ${size}px ${HAND}`;
  g.fillStyle = color; g.textAlign = align; g.fillText(str, x, y); g.restore();
}
// ribbon banner with folded tails; title sits on it
export function banner(g, cx, y, w, title, reveal = 1, o = {}) {
  const a = ss(reveal); if (a <= 0) return;
  const h = o.h ?? 96, x = cx - w / 2;
  g.save(); g.globalAlpha = a; g.translate(cx, y + h / 2); g.scale(.6 + .4 * a, 1); g.translate(-cx, -(y + h / 2));
  g.fillStyle = '#d8d2c2';
  for (const s of [-1, 1]) { g.beginPath();
    const tx = s < 0 ? x - 74 : x + w + 74;
    g.moveTo(s < 0 ? x + 6 : x + w - 6, y + 16); g.lineTo(tx, y + 30);
    g.lineTo(tx + (s < 0 ? 30 : -30), y + h / 2); g.lineTo(tx, y + h - 14);
    g.lineTo(s < 0 ? x + 6 : x + w - 6, y + h - 2); g.closePath(); g.fill();
    g.strokeStyle = PAL.ink; g.lineWidth = 4; g.stroke(); }
  g.fillStyle = '#f4efe2'; g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill();
  g.strokeStyle = PAL.ink; g.lineWidth = 5; g.stroke();
  highlight(g, x + w * .52, y + h * .52, w * .42, h * .34, reveal);
  label(g, title, cx, y + h * .68, { size: o.size ?? 58 });
  g.restore();
}
// numbered step box; drawIcon(g, cx, cy, reveal) paints inside
export function stepBox(g, x, y, w, h, step, name, reveal = 1, drawIcon = null, o = {}) {
  const a = ss(reveal); if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  g.shadowColor = 'rgba(60,52,36,.16)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
  g.fillStyle = PAL.box; g.beginPath(); g.roundRect(x, y, w, h, 26); g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = PAL.ink; g.lineWidth = 5; g.stroke();
  // step flag
  const fw = 205, fx = x + w / 2 - fw / 2;
  g.fillStyle = o.flag || PAL.yellow; g.beginPath();
  g.moveTo(fx, y - 24); g.lineTo(fx + fw, y - 24); g.lineTo(fx + fw - 18, y + 8);
  g.lineTo(fx + 18, y + 8); g.closePath(); g.fill();
  g.strokeStyle = PAL.ink; g.lineWidth = 4; g.stroke();
  label(g, step, x + w / 2, y + 1, { size: 29 });
  if (drawIcon) drawIcon(g, x + w / 2, y + h * .44, a);
  label(g, name, x + w / 2, y + h - 74, { size: 42 });
  if (o.note) label(g, o.note, x + w / 2, y + h - 30, { size: 29, color: PAL.soft, weight: 500 });
  g.restore();
}
export function arrow(g, x0, y, x1, reveal = 1, color = PAL.orange) {
  const a = ss(reveal); if (a <= 0) return;
  g.save(); g.globalAlpha = a; g.fillStyle = color; g.strokeStyle = PAL.ink; g.lineWidth = 4;
  const mx = lerp(x0, x1, a), hh = 26;
  g.beginPath(); g.moveTo(x0, y - 13); g.lineTo(mx - 34, y - 13); g.lineTo(mx - 34, y - hh);
  g.lineTo(mx, y); g.lineTo(mx - 34, y + hh); g.lineTo(mx - 34, y + 13); g.lineTo(x0, y + 13);
  g.closePath(); g.fill(); g.stroke(); g.restore();
}
// big-number stat callout with marker underline
export function stat(g, big, small, x, y, reveal = 1, o = {}) {
  const a = ss(reveal); if (a <= 0) return;
  label(g, big, x, y, { size: o.size ?? 84, color: o.color || PAL.ink, alpha: a });
  highlight(g, x - 150, y + 14, 300, 15, a);
  label(g, small, x, y + 78, { size: 32, color: PAL.soft, weight: 500, alpha: a });
}
export function doodleSpark(g, x, y, r = 26, reveal = 1, color = PAL.orange) {
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4;
    stroke(g, [[x + Math.cos(a) * r * .35, y + Math.sin(a) * r * .35],
      [x + Math.cos(a) * r, y + Math.sin(a) * r]], reveal, { color, w: 5, seed: i + 3 }); }
}
