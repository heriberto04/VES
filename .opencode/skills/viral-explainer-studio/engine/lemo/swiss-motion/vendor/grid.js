// Swiss Motion grid layer (original VES code over upstream ease.js):
// frame/poster grids, palette and masked type reveal in the upstream
// film's constants (12-col frame grid; poster 706x1008, 7x91 cols, 40px rows).
// Upstream film.js is the Five Rules demo story and is not ported.
import { clamp, E } from './ease.js';
export const W = 1920, H = 1080;
export const C = { page:'#EAE9E5', paper:'#FFFFFF', ink:'#111111', red:'#E30613',
  grid:'#CFCEC9', pgrid:'#E2E1DC', mute:'#77766F', col:'#E2E1DC', wall:'#DFDED9' };
export const FM = 96, FG = 24, FC = 122;
export const fx = i => FM + i * (FC + FG);
export const PW = 706, PH = 1008, PM = 35, PMX = 34.5, CW = 91, RH = 40, NC = 7;
export const px = c => PMX + c * CW, py = r => PM + r * RH;
export function font(g, weight, size, fam = 'Archivo,sans-serif') { g.font = `${weight} ${size}px ${fam}`; }
export function frameGrid(g, p = 1) {
  g.save(); g.strokeStyle = C.grid; g.lineWidth = 1;
  for (let i = 0; i <= 12; i++) { const x = i === 12 ? W - FM : fx(i); g.beginPath(); g.moveTo(x, FM); g.lineTo(x, FM + (H - 2 * FM) * clamp(p)); g.stroke(); }
  g.restore();
}
export function posterGrid(g, x, y, p = 1, cols = NC, rows = 16) {
  g.save(); g.translate(x, y); g.strokeStyle = C.pgrid; g.lineWidth = 1;
  for (let c = 0; c <= cols; c++) { g.beginPath(); g.moveTo(px(c), PM); g.lineTo(px(c), PM + rows * RH * clamp(p)); g.stroke(); }
  for (let r = 0; r <= rows; r++) { g.beginPath(); g.moveTo(PMX, py(r)); g.lineTo(PMX + cols * CW * clamp(p), py(r)); g.stroke(); }
  g.restore();
}
// Masked baseline reveal: text rises into its line box with the precise ease.
export function revealText(g, s, x, y, size, p, { weight = 700, col = C.ink, fam, align = 'left' } = {}) {
  const k = E(clamp(p)); font(g, weight, size, fam);
  g.save(); g.beginPath(); g.rect(x - 4, y - size, g.measureText(s).width + 8, size * 1.18); g.clip();
  g.fillStyle = col; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillText(s, x, y + (1 - k) * size * 1.05); g.restore();
}
export function rule(g, x, y, w, p = 1, col = C.red, lw = 3) {
  g.save(); g.fillStyle = col; g.fillRect(x, y, w * E(clamp(p)), lw); g.restore();
}
