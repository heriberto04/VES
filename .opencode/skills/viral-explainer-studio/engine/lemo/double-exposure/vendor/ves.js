// Double Exposure — minimal honest VES layer.
// Upstream has no separable engine module: the whole film (story,
// shaders, fetched CC0 photos and PhyloPic silhouettes) lives in one
// index.html. Nothing upstream is ported. This original layer provides
// the generic grammar only: the user's own photograph (or footage
// frame) living inside a silhouette, over a quiet ground, with film
// grain and vignette. Real films need user-supplied photography and a
// silhouette; no stock material is bundled.
import { clamp, lerp, hash, mulberry } from '/shared/lib.js';

// Build a Path2D from polygon points [[x,y],...] in 1920x1080 space.
export function pathFromPoints(pts) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y));
  p.closePath(); return p;
}

// Deterministic film grain tile (seeded; same frame = same grain).
export function grainTile(seed = 7, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), id = g.createImageData(size, size), R = mulberry(seed);
  for (let i = 0; i < id.data.length; i += 4) {
    const v = 118 + (R() - 0.5) * 90;
    id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0); return c;
}

// Composite one double-exposure frame.
//   photo: canvas/image/video frame (the user's material), drawn cover-fit
//   silhouette: Path2D the photo lives inside
//   ground: [top, bottom] colours behind the silhouette
//   drift: 0..1 slow pan of the photo inside the silhouette
//   reveal: 0..1 silhouette fade/scale-in
export function composite(g, o) {
  const { W = 1920, H = 1080, photo, silhouette, ground = ['#23272e', '#0c0e11'],
    drift = 0, reveal = 1, grain = 0.16, frame = 0, mono = 0.35 } = o;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, ground[0]); bg.addColorStop(1, ground[1]);
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  if (photo && silhouette) {
    g.save(); g.globalAlpha = clamp(reveal);
    g.clip(silhouette);
    const pw = photo.width || photo.videoWidth || W, ph = photo.height || photo.videoHeight || H;
    const s = Math.max(W / pw, H / ph) * 1.12;
    const dw = pw * s, dh = ph * s;
    const dx = (W - dw) / 2 + (drift - 0.5) * W * 0.05, dy = (H - dh) / 2;
    g.filter = `grayscale(${mono}) contrast(1.06) brightness(1.02)`;
    g.drawImage(photo, dx, dy, dw, dh);
    g.filter = 'none';
    // warm light pooling inside the silhouette
    const lg = g.createRadialGradient(W * 0.62, H * 0.34, 0, W * 0.62, H * 0.34, W * 0.55);
    lg.addColorStop(0, 'rgba(255,196,130,.20)'); lg.addColorStop(1, 'rgba(255,196,130,0)');
    g.globalCompositeOperation = 'screen'; g.fillStyle = lg; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    g.restore();
    // hairline edge so the silhouette reads against the ground
    g.save(); g.globalAlpha = 0.35 * clamp(reveal);
    g.strokeStyle = 'rgba(255,244,224,.8)'; g.lineWidth = 1.6; g.stroke(silhouette); g.restore();
  }
  // vignette
  const vg = g.createRadialGradient(W / 2, H * 0.46, H * 0.34, W / 2, H / 2, H * 1.02);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.52)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  if (grain > 0) {
    const tile = grainTile(1000 + (frame % 8));
    g.save(); g.globalAlpha = grain; g.globalCompositeOperation = 'overlay';
    const ox = -Math.floor(hash(frame) * 200), oy = -Math.floor(hash(frame + 9) * 200);
    for (let y = oy; y < H; y += 256) for (let x = ox; x < W; x += 256) g.drawImage(tile, x, y);
    g.restore();
  }
}
