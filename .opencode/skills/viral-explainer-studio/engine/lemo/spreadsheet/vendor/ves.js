// Spreadsheet Film — minimal honest VES layer.
// Upstream has no separable engine module: the film lives in one
// index.html and tl.js is only its story timeline (excluded). Nothing
// upstream is ported. This original layer provides the generic
// grammar: a neutral spreadsheet shell (no product name, logo or brand
// colours), sourced data the author supplies, a moving selection,
// formula bar, conditional bars and a highlighted result.
import { clamp, lerp } from '/shared/lib.js';

export const PAL = { bg: '#e8eaed', sheet: '#ffffff', head: '#f1f3f4', ink: '#20242b',
  dim: '#5f6672', line: '#d8dce1', sel: '#1a73e8', selSoft: 'rgba(26,115,232,.12)',
  bar: '#7aa7e8', good: '#c9e7c0', warn: '#f6d8a8' };

const colName = i => String.fromCharCode(65 + i);

// Draw a spreadsheet frame. data: rows of cells (string|number|null);
// opts: colW[], rowH, selection [col,row], formula string, bars:
// {col, max} draws in-cell bars, fills: {"c,r": colour}, reveal 0..1
// rows appearing, title for the sheet tab.
export function drawSheet(g, o = {}) {
  const { W = 1920, H = 1080, data = [], colW = null, rowH = 58,
    selection = null, formula = '', bars = null, fills = {}, reveal = 1,
    title = 'Sheet1', pal = PAL } = o;
  const cols = Math.max(...data.map(r => r.length), 1);
  const widths = colW || Array.from({ length: cols }, (_, i) => i === 0 ? 330 : 240);
  const x0 = 92, y0 = 196, headW = 64, headH = 46;
  const totalW = headW + widths.reduce((a, b) => a + b, 0);
  g.fillStyle = pal.bg; g.fillRect(0, 0, W, H);
  // toolbar strip (generic, unbranded)
  g.fillStyle = pal.sheet; g.fillRect(0, 0, W, 118);
  g.fillStyle = pal.line; g.fillRect(0, 118, W, 1.5);
  g.fillStyle = pal.ink; g.font = '600 30px Inter, system-ui, sans-serif';
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(title, 40, 42);
  g.fillStyle = pal.dim; g.font = '400 23px Inter, system-ui, sans-serif';
  g.fillText('B  I  U', 40, 88);
  // formula bar
  const fx = 300;
  g.strokeStyle = pal.line; g.lineWidth = 1.6;
  g.strokeRect(fx, 66, W - fx - 40, 44);
  g.fillStyle = pal.dim; g.font = 'italic 500 24px Georgia, serif';
  g.fillText('fx', fx + 16, 89);
  g.fillStyle = pal.ink; g.font = '500 25px "JetBrains Mono", ui-monospace, monospace';
  g.fillText(formula, fx + 58, 89);
  if (selection) {
    g.fillStyle = pal.dim; g.font = '500 24px "JetBrains Mono", ui-monospace, monospace';
    g.fillText(colName(selection[0]) + (selection[1] + 1), 190, 89);
  }
  // grid
  const rowsShown = Math.ceil(data.length * clamp(reveal));
  g.save();
  g.fillStyle = pal.sheet; g.fillRect(x0, y0, totalW, headH + data.length * rowH);
  // column headers
  let cx = x0 + headW;
  g.font = '600 23px Inter, system-ui, sans-serif'; g.textAlign = 'center';
  for (let c = 0; c < cols; c++) {
    const active = selection && selection[0] === c;
    g.fillStyle = active ? pal.selSoft : pal.head;
    g.fillRect(cx, y0, widths[c], headH);
    g.fillStyle = active ? pal.sel : pal.dim;
    g.fillText(colName(c), cx + widths[c] / 2, y0 + headH / 2 + 1);
    cx += widths[c];
  }
  g.fillStyle = pal.head; g.fillRect(x0, y0, headW, headH);
  data.forEach((row, r) => {
    const ry = y0 + headH + r * rowH;
    const active = selection && selection[1] === r;
    g.fillStyle = active ? pal.selSoft : pal.head;
    g.fillRect(x0, ry, headW, rowH);
    g.fillStyle = active ? pal.sel : pal.dim;
    g.font = '600 23px Inter, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(String(r + 1), x0 + headW / 2, ry + rowH / 2 + 1);
    if (r >= rowsShown) return;
    let x = x0 + headW;
    row.forEach((cell, c) => {
      const fill = fills[c + ',' + r];
      if (fill) { g.fillStyle = fill; g.fillRect(x + 1, ry + 1, widths[c] - 2, rowH - 2); }
      if (bars && c === bars.col && typeof cell === 'number') {
        g.fillStyle = pal.bar;
        g.fillRect(x + 10, ry + rowH / 2 - 11, (widths[c] - 20) * clamp(cell / bars.max), 22);
      }
      if (cell !== null && cell !== undefined && cell !== '') {
        const num = typeof cell === 'number';
        g.fillStyle = pal.ink;
        g.font = `${r === 0 ? 600 : 500} 26px Inter, system-ui, sans-serif`;
        g.textAlign = num ? 'right' : 'left';
        g.fillText(num ? cell.toLocaleString('en-US') : String(cell),
          num ? x + widths[c] - 18 : x + 18, ry + rowH / 2 + 1);
      }
      x += widths[c];
    });
  });
  // grid lines
  g.strokeStyle = pal.line; g.lineWidth = 1.3;
  g.beginPath();
  let lx = x0;
  g.moveTo(lx, y0); g.lineTo(lx, y0 + headH + data.length * rowH);
  lx += headW; g.moveTo(lx, y0); g.lineTo(lx, y0 + headH + data.length * rowH);
  for (let c = 0; c < cols; c++) { lx += widths[c]; g.moveTo(lx, y0); g.lineTo(lx, y0 + headH + data.length * rowH); }
  for (let r = 0; r <= data.length; r++) {
    const ly = y0 + headH + (r ? headH * 0 + r * rowH : 0) + (r ? 0 : 0);
    const yy = r === 0 ? y0 : y0 + headH + (r - 1) * rowH + rowH;
    g.moveTo(x0, yy); g.lineTo(x0 + totalW, yy);
  }
  g.moveTo(x0, y0 + headH); g.lineTo(x0 + totalW, y0 + headH);
  g.stroke();
  // selection rectangle
  if (selection) {
    const [sc, sr] = selection;
    const sx = x0 + headW + widths.slice(0, sc).reduce((a, b) => a + b, 0);
    const sy = y0 + headH + sr * rowH;
    g.fillStyle = pal.selSoft; g.fillRect(sx, sy, widths[sc], rowH);
    g.strokeStyle = pal.sel; g.lineWidth = 3.4;
    g.strokeRect(sx + 1.5, sy + 1.5, widths[sc] - 3, rowH - 3);
    g.fillStyle = pal.sel; g.fillRect(sx + widths[sc] - 7, sy + rowH - 7, 11, 11);
  }
  g.restore();
  return { x0, y0, headW, headH, widths, rowH };
}
