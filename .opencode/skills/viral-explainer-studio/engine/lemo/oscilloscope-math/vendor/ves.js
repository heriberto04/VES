// Oscilloscope Math — minimal honest VES layer.
// Upstream is a Python/Manim film with a numpy phosphor pass, not a
// separable JS engine, so nothing upstream is ported. This original
// layer provides the generic grammar: a green phosphor trace on a
// graticule, persistence, epicycles that draw the waveform, and a
// formula slot. Mathematics and formulas are the author's own.
import { clamp, lerp } from '/shared/lib.js';

export const PHOS = '#5dff8f';

// Graticule + bezel. Returns the plot rectangle.
export function graticule(g, o = {}) {
  const { W = 1920, H = 1080, plot = { x: 210, y: 150, w: 1500, h: 740 } } = o;
  g.fillStyle = '#020604'; g.fillRect(0, 0, W, H);
  const bg = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.62);
  bg.addColorStop(0, 'rgba(30,90,50,.20)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.save();
  g.strokeStyle = 'rgba(110,255,160,.16)'; g.lineWidth = 1.4;
  for (let i = 0; i <= 10; i++) {
    const x = plot.x + plot.w * i / 10;
    g.beginPath(); g.moveTo(x, plot.y); g.lineTo(x, plot.y + plot.h); g.stroke();
  }
  for (let i = 0; i <= 8; i++) {
    const y = plot.y + plot.h * i / 8;
    g.beginPath(); g.moveTo(plot.x, y); g.lineTo(plot.x + plot.w, y); g.stroke();
  }
  g.strokeStyle = 'rgba(110,255,160,.34)'; g.lineWidth = 2;
  g.strokeRect(plot.x, plot.y, plot.w, plot.h);
  g.beginPath();
  g.moveTo(plot.x, plot.y + plot.h / 2); g.lineTo(plot.x + plot.w, plot.y + plot.h / 2);
  g.moveTo(plot.x + plot.w / 2, plot.y); g.lineTo(plot.x + plot.w / 2, plot.y + plot.h);
  g.stroke();
  g.restore();
  return plot;
}

// Phosphor trace of fn(x) for x in [0,1] -> y in [-1,1], drawn up to
// head (0..1) with persistence: older parts dimmer, head brightest.
export function trace(g, plot, fn, head, o = {}) {
  const { color = PHOS, width = 3.4, amp = 0.42 } = o;
  const X = x => plot.x + x * plot.w;
  const Y = y => plot.y + plot.h / 2 - y * plot.h * amp;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  const passes = [[0.10, width * 4.2], [0.22, width * 2.1], [0.95, width]];
  for (const [alpha, w] of passes) {
    g.strokeStyle = color; g.globalAlpha = alpha; g.lineWidth = w;
    g.shadowColor = color; g.shadowBlur = w * 3.2;
    g.beginPath();
    const N = 420;
    for (let i = 0; i <= N; i++) {
      const x = i / N * clamp(head);
      i ? g.lineTo(X(x), Y(fn(x))) : g.moveTo(X(x), Y(fn(x)));
    }
    g.stroke();
  }
  g.shadowBlur = 18; g.globalAlpha = 1; g.fillStyle = '#eaffef';
  g.beginPath(); g.arc(X(clamp(head)), Y(fn(clamp(head))), width * 1.7, 0, 7); g.fill();
  g.restore();
  return [X(clamp(head)), Y(fn(clamp(head)))];
}

// Epicycles: terms [{r, k, ph}] rotating circles whose tip height is
// the waveform. Draws circles, radii and the tip; returns tip [x,y].
export function epicycles(g, cx, cy, scale, terms, phase, o = {}) {
  const { color = PHOS } = o;
  let x = cx, y = cy;
  g.save();
  terms.forEach((tm, i) => {
    const a = phase * tm.k + (tm.ph || 0);
    const nx = x + Math.cos(a) * tm.r * scale, ny = y - Math.sin(a) * tm.r * scale;
    g.strokeStyle = color; g.globalAlpha = 0.34 - i * 0.035; g.lineWidth = 1.8;
    g.beginPath(); g.arc(x, y, Math.abs(tm.r) * scale, 0, 7); g.stroke();
    g.globalAlpha = 0.85; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
    x = nx; y = ny;
  });
  g.globalAlpha = 1; g.fillStyle = '#eaffef'; g.shadowColor = color; g.shadowBlur = 16;
  g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill();
  g.restore();
  return [x, y];
}

// Readout text in phosphor mono (formula, settings, measurements).
export function readout(g, text, x, y, o = {}) {
  const { size = 30, alpha = 0.92, align = 'left', color = PHOS } = o;
  g.save(); g.globalAlpha = alpha; g.fillStyle = color;
  g.font = `500 ${size}px "JetBrains Mono", ui-monospace, monospace`;
  g.textAlign = align; g.textBaseline = 'alphabetic';
  g.shadowColor = color; g.shadowBlur = 9;
  g.fillText(text, x, y); g.restore();
}
