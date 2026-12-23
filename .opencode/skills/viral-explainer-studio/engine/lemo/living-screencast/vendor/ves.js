// Living Screencast — minimal honest VES layer.
// Upstream's only modules draw a third-party mascot and redraw a
// third-party app interface; neither is licensed for reuse, so nothing
// upstream is ported. This layer is original VES code for the generic
// grammar only: a living screen recording of the USER's own app —
// neutral window chrome (no third-party UI), a physical cursor with
// press squash, typed text, and cards that react. Bring your own app
// content; do not redraw anyone else's interface with it.
import { clamp, lerp, seg, ss, hash } from '/shared/lib.js';

export const PAL = { desk: '#dfe3e8', win: '#f7f8fa', bar: '#eceef2', ink: '#1c2430',
  dim: '#5b6675', line: '#d4d9e0', accent: '#2563eb', accentSoft: '#dbe7fd', ok: '#1d9e6c' };

export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); }

// A generic application window. Returns the content rectangle.
export function appWindow(g, x, y, w, h, o = {}) {
  const { title = 'Untitled', theme = PAL, alpha = 1 } = o;
  g.save(); g.globalAlpha *= alpha;
  g.shadowColor = 'rgba(20,30,50,.28)'; g.shadowBlur = 48; g.shadowOffsetY = 18;
  rr(g, x, y, w, h, 18); g.fillStyle = theme.win; g.fill(); g.shadowColor = 'transparent';
  g.save(); rr(g, x, y, w, h, 18); g.clip();
  g.fillStyle = theme.bar; g.fillRect(x, y, w, 52);
  g.fillStyle = theme.line; g.fillRect(x, y + 52, w, 1.5);
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + 30 + i * 26, y + 26, 7, 0, 7);
    g.fillStyle = ['#c9ced6', '#c9ced6', '#c9ced6'][i]; g.fill(); }
  g.fillStyle = theme.dim; g.font = '500 21px Inter, system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(title, x + w / 2, y + 27);
  g.restore();
  rr(g, x, y, w, h, 18); g.strokeStyle = theme.line; g.lineWidth = 1.5; g.stroke();
  g.restore();
  return { x, y: y + 53, w, h: h - 53 };
}

// Sidebar rows (labels are the user's own navigation words).
export function sidebar(g, x, y, w, rows, o = {}) {
  const { theme = PAL, active = 0, rowH = 46 } = o;
  g.save();
  rows.forEach((label, i) => {
    const ry = y + i * rowH;
    if (i === active) { rr(g, x, ry, w, rowH - 8, 10); g.fillStyle = theme.accentSoft; g.fill(); }
    g.beginPath(); g.arc(x + 24, ry + (rowH - 8) / 2, 6, 0, 7);
    g.fillStyle = i === active ? theme.accent : theme.line; g.fill();
    g.fillStyle = i === active ? theme.ink : theme.dim;
    g.font = `${i === active ? 600 : 500} 22px Inter, system-ui, sans-serif`;
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(label, x + 46, ry + (rowH - 8) / 2 + 1);
  });
  g.restore();
}

// A content card with a title, body lines and an optional progress bar.
export function card(g, x, y, w, h, o = {}) {
  const { theme = PAL, title = '', lines = [], progress = null, check = 0, lift = 0 } = o;
  g.save(); g.translate(0, -lift * 6);
  g.shadowColor = 'rgba(20,30,50,.16)'; g.shadowBlur = 24 + lift * 18; g.shadowOffsetY = 8 + lift * 8;
  rr(g, x, y, w, h, 16); g.fillStyle = '#ffffff'; g.fill(); g.shadowColor = 'transparent';
  rr(g, x, y, w, h, 16); g.strokeStyle = theme.line; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = theme.ink; g.font = '600 27px Inter, system-ui, sans-serif';
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(title, x + 28, y + 48);
  g.fillStyle = theme.dim; g.font = '400 22px Inter, system-ui, sans-serif';
  lines.forEach((s, i) => g.fillText(s, x + 28, y + 90 + i * 34));
  if (progress !== null) {
    rr(g, x + 28, y + h - 44, w - 56, 12, 6); g.fillStyle = theme.line; g.fill();
    rr(g, x + 28, y + h - 44, (w - 56) * clamp(progress), 12, 6); g.fillStyle = theme.accent; g.fill();
  }
  if (check > 0) {
    const cx = x + w - 34, cy = y + 36, r = 17 * ss(check);
    g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = theme.ok; g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 3.4; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(cx - 7, cy); g.lineTo(cx - 2, cy + 5); g.lineTo(cx + 8, cy - 6); g.stroke();
  }
  g.restore();
}

// Input field with typed text (chars = how many are typed) and caret.
export function inputField(g, x, y, w, h, text, chars, o = {}) {
  const { theme = PAL, caretOn = true, placeholder = '' } = o;
  g.save();
  rr(g, x, y, w, h, 14); g.fillStyle = '#ffffff'; g.fill();
  rr(g, x, y, w, h, 14); g.strokeStyle = theme.accent; g.lineWidth = 2.4; g.stroke();
  const shown = text.slice(0, Math.max(0, Math.floor(chars)));
  g.font = '400 26px Inter, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  if (shown) { g.fillStyle = theme.ink; g.fillText(shown, x + 24, y + h / 2 + 1); }
  else { g.fillStyle = theme.dim; g.fillText(placeholder, x + 24, y + h / 2 + 1); }
  if (caretOn) {
    const tw = shown ? g.measureText(shown).width : 0;
    g.fillStyle = theme.accent; g.fillRect(x + 26 + tw, y + h / 2 - 17, 2.6, 34);
  }
  g.restore();
}

// The living cursor: an arrow with press squash and a click ripple.
export function cursor(g, x, y, o = {}) {
  const { press = 0, ripple = -1, scale = 1 } = o;
  g.save(); g.translate(x, y);
  if (ripple >= 0 && ripple <= 1) {
    g.beginPath(); g.arc(0, 0, 12 + ripple * 46, 0, 7);
    g.strokeStyle = `rgba(37,99,235,${0.55 * (1 - ripple)})`; g.lineWidth = 3.5; g.stroke();
  }
  const s = scale * (1 - 0.16 * press);
  g.scale(s, s * (1 - 0.1 * press)); g.rotate(-0.04 * press);
  g.shadowColor = 'rgba(15,25,45,.35)'; g.shadowBlur = 7; g.shadowOffsetY = 3;
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(0, 40); g.lineTo(11, 30); g.lineTo(17, 46);
  g.lineTo(24, 43); g.lineTo(18, 27); g.lineTo(31, 27); g.closePath();
  g.fillStyle = '#141a24'; g.fill();
  g.shadowColor = 'transparent'; g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.lineJoin = 'round'; g.stroke();
  g.restore();
}

// Ease a cursor along waypoints [[t,x,y],...] with dwell-friendly easing.
export function cursorAt(waypoints, t) {
  const W = waypoints;
  if (t <= W[0][0]) return [W[0][1], W[0][2]];
  for (let i = 1; i < W.length; i++) {
    if (t <= W[i][0]) {
      const u = ss(seg(t, W[i - 1][0], W[i][0]));
      return [lerp(W[i - 1][1], W[i][1], u), lerp(W[i - 1][2], W[i][2], u)];
    }
  }
  const last = W[W.length - 1]; return [last[1], last[2]];
}
