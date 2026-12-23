// Firefly Pointillism — minimal honest VES layer.
// Upstream is a Python film (engine.py + film.py, numpy/Pillow), not a
// separable JS engine, so nothing upstream is ported. This original
// layer provides the generic grammar: a picture made only of living
// points of light — sample any drawn shape into points, then render
// them as breathing fireflies over a dark ground with bokeh.
import { clamp, lerp, hash, mulberry } from '/shared/lib.js';

// Sample points from a drawing: drawFn(g,w,h) paints white shapes on
// black; points land where the paint is, jittered, with density by
// brightness. Returns [{x,y,r,ph}] in 1920x1080 space.
export function pointsFromDrawing(drawFn, o = {}) {
  const { W = 1920, H = 1080, count = 2600, seed = 11 } = o;
  const sw = 480, sh = 270;
  const c = document.createElement('canvas'); c.width = sw; c.height = sh;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, sw, sh); g.fillStyle = '#fff'; g.strokeStyle = '#fff';
  drawFn(g, sw, sh);
  const d = g.getImageData(0, 0, sw, sh).data, R = mulberry(seed), pts = [];
  let guard = count * 60;
  while (pts.length < count && guard-- > 0) {
    const x = R() * sw, y = R() * sh;
    const a = d[((y | 0) * sw + (x | 0)) * 4] / 255;
    if (R() < a) pts.push({ x: x / sw * W, y: y / sh * H,
      r: 1.1 + R() * 2.3, ph: R() * Math.PI * 2, tw: 0.6 + R() * 1.6 });
  }
  return pts;
}

// Render points as fireflies at time t. gather 0..1: points drift in
// from scattered positions (seeded) into the picture.
export function drawFireflies(g, pts, t, o = {}) {
  const { W = 1920, H = 1080, gather = 1, hue = [255, 226, 150], glow = 1 } = o;
  g.save(); g.globalCompositeOperation = 'lighter';
  pts.forEach((p, i) => {
    const sx = hash(i * 1.7) * W, sy = hash(i * 2.3 + 5) * H;
    const u = clamp(gather * 1.25 - hash(i + 31) * 0.25);
    const e = u * u * (3 - 2 * u);
    const x = lerp(sx, p.x, e) + Math.sin(t * p.tw + p.ph) * 3.2;
    const y = lerp(sy, p.y, e) + Math.cos(t * p.tw * 0.83 + p.ph * 1.7) * 2.6;
    const breathe = 0.55 + 0.45 * Math.sin(t * (1.1 + p.tw) + p.ph * 3);
    const a = e * breathe;
    if (a <= 0.01) return;
    const r = p.r * (0.8 + 0.4 * breathe);
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 5.2 * glow);
    gr.addColorStop(0, `rgba(${hue[0]},${hue[1]},${hue[2]},${0.85 * a})`);
    gr.addColorStop(0.35, `rgba(${hue[0]},${hue[1] - 30},${Math.max(0, hue[2] - 70)},${0.28 * a})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r * 5.2 * glow, 0, 7); g.fill();
    g.fillStyle = `rgba(255,252,238,${a})`;
    g.beginPath(); g.arc(x, y, r * 0.62, 0, 7); g.fill();
  });
  g.restore();
}

// Dark night ground with a low horizon glow and soft bokeh discs.
export function nightGround(g, t, o = {}) {
  const { W = 1920, H = 1080, horizon = 0.82 } = o;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#05080f'); bg.addColorStop(horizon, '#0a1018'); bg.addColorStop(1, '#04060a');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.save(); g.globalCompositeOperation = 'lighter';
  const hg = g.createRadialGradient(W / 2, H * horizon, 0, W / 2, H * horizon, W * 0.62);
  hg.addColorStop(0, 'rgba(190,220,150,.13)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hg; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) {
    const x = hash(i * 3.1) * W, y = hash(i * 5.7) * H * 0.9, r = 18 + hash(i + 4) * 64;
    const a = 0.028 + 0.02 * Math.sin(t * 0.7 + i);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,230,170,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  g.restore();
}
