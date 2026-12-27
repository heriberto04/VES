// Project artwork is decoded before the first frame. All motion is a function of t.
import { clamp, ss, hash } from './lib.js';

const paper = '#f3f0e8';
const ink = '#121212';
const red = '#d4162b';

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

async function loadArt(id, manga) {
  const response = await fetch('/artwork/' + encodeURIComponent(id));
  if (!response.ok) throw new Error('Missing artwork: ' + id);
  const bitmap = await createImageBitmap(await response.blob());
  const result = canvas(bitmap.width, bitmap.height);
  const ctx = result.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const keyed = response.headers.get('X-VES-Chroma') === '1';
  if (!keyed && !manga) return result;
  const pixels = ctx.getImageData(0, 0, result.width, result.height);
  const rgba = pixels.data;
  for (let i = 0; i < rgba.length; i += 4) {
    const [r, g, b] = [rgba[i], rgba[i + 1], rgba[i + 2]];
    if (keyed) {
      const green = g - Math.max(r, b);
      rgba[i + 3] *= 1 - clamp((green - 30) / 55);
      rgba[i + 1] = Math.min(g, Math.max(r, b) + 25);
    }
    if (manga) {
      const luma = (r * .2126 + g * .7152 + b * .0722) / 255;
      const x = (i / 4) % result.width;
      const y = Math.floor(i / 4 / result.width);
      const dot = (Math.cos((x + y) * .85) + Math.cos((x - y) * .85) + 2) / 4;
      const dark = luma < .16 || (luma < .88 && dot > luma);
      const color = r > 110 && r > 1.6 * Math.max(g, b) && dot < .72 ? [240, 60, 30]
        : dark ? [18, 18, 18] : [243, 240, 232];
      rgba.set(color, i);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return result;
}

function drawArt(ctx, image, box, zoom, focus, cover) {
  const [x, y, w, h] = box;
  const ratio = (cover ? Math.max : Math.min)(w / image.width, h / image.height) * zoom;
  const width = image.width * ratio;
  const height = image.height * ratio;
  ctx.drawImage(image, x + (w - width) * focus[0], y + (h - height) * focus[1], width, height);
}

function title(ctx, text, box, color, size) {
  const [x, y, w, h] = box;
  ctx.save();
  ctx.font = '900 ' + size + 'px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  const measure = ctx.measureText(text).width;
  if (measure > w) ctx.font = '900 ' + Math.floor(size * w / measure) + 'px Arial, sans-serif';
  ctx.fillText(text, x + w / 2, y + h / 2);
  ctx.restore();
}

export function createIllustrationFilm(style, scenes) {
  const stage = document.getElementById('gl');
  const { width: w, height: h } = stage;
  const ctx = stage.getContext('2d');
  const portrait = h > w;
  const manga = style === 'manga-panels';
  const flash = style === 'text-flash-cuts';
  const assets = new Map();
  const side = Math.min(w, h);
  const top = portrait ? 260 : 48;
  const bottom = portrait ? 1280 : h - 144;
  const margin = portrait ? 86 : 60;
  const safeWidth = w - margin - (portrait ? 156 : margin);

  async function init() {
    const ids = new Set(scenes.flatMap(s => [s.asset, ...(s.layers || []).map(l => l.asset)]));
    for (const id of ids) {
      if (!id) throw new Error('Each illustrated scene needs an asset ID.');
      assets.set(id, await loadArt(id, manga));
    }
  }

  function draw(scene, p) {
    const image = assets.get(scene.asset);
    const focus = scene.focus || [.5, .5];
    const box = [margin, top, safeWidth, bottom - top];
    const zoom = 1 + .09 * ss(p);
    ctx.save();
    ctx.fillStyle = flash ? ink : manga ? paper : '#e5d6bb';
    ctx.fillRect(0, 0, w, h);
    if (flash) {
      ctx.fillStyle = red;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * (.64 + .17 * p), 0);
      ctx.lineTo(w * (.22 + .17 * p), h);
      ctx.lineTo(0, h);
      ctx.fill();
    }
    if (scene.title) box[3] -= side * .15;
    ctx.save();
    ctx.beginPath();
    if (manga) {
      ctx.moveTo(box[0], box[1] + 30);
      ctx.lineTo(box[0] + box[2], box[1]);
      ctx.lineTo(box[0] + box[2], box[1] + box[3] - 24);
      ctx.lineTo(box[0], box[1] + box[3]);
      ctx.closePath();
    } else ctx.rect(...box);
    ctx.clip();
    if (!flash) {
      ctx.fillStyle = paper;
      ctx.fillRect(...box);
    }
    const cover = scene.fit === 'cover' || (!manga && !flash && scene.fit !== 'contain');
    if (manga && !portrait && image.width < image.height) {
      // Use the side panels for detail shots when the source is a portrait.
      const [x, y, width, height] = box;
      const center = width * .46;
      const wing = (width - center) / 2;
      for (const [left, point] of [[x, [.2, .65]], [x + width - wing, [.7, .22]]]) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(left, y, wing - 14, height);
        ctx.clip();
        drawArt(ctx, image, [left, y, wing, height], 1.8 + .1 * p, point, true);
        ctx.restore();
      }
      ctx.fillStyle = paper;
      ctx.fillRect(x + wing - 14, y, center + 28, height);
      ctx.lineWidth = 7;
      ctx.strokeStyle = ink;
      ctx.strokeRect(x + wing, y, center, height);
      drawArt(ctx, image, [x + wing, y, center, height], .89 * zoom, focus, false);
    } else {
      drawArt(ctx, image, box, cover ? zoom : .90 * zoom, focus, cover);
    }
    for (const layer of scene.layers || []) {
      const figure = assets.get(layer.asset);
      const width = Math.min(box[2] * layer.width, box[3] * layer.y * .94 * figure.width / figure.height);
      const height = width * figure.height / figure.width;
      ctx.save();
      ctx.translate(box[0] + box[2] * layer.x, box[1] + box[3] * layer.y);
      ctx.rotate((layer.swing ?? .055) * Math.sin(p * Math.PI * 2));
      if (!flash && !manga) {
        ctx.shadowColor = '#37230d66';
        ctx.shadowBlur = 9;
        ctx.shadowOffsetY = 14;
        ctx.shadowOffsetX = 9;
      }
      ctx.drawImage(figure, -width / 2, -height, width, height);
      ctx.restore();
    }
    if (!flash) {
      ctx.fillStyle = '#42291618';
      for (let i = 0; i < 1600; i++) {
        ctx.fillRect(hash(i) * w, hash(i + 4000) * h, 2, 1);
      }
    }
    ctx.restore();
    if (!flash) {
      ctx.lineWidth = 7;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    const labels = [];
    if (scene.title) {
      labels.push({ x: margin, y: bottom - side * .135, w: safeWidth, h: side * .135 });
      title(ctx, scene.title, [margin, bottom - side * .135, safeWidth, side * .135],
            flash ? paper : ink, side * (flash ? .12 : .067));
    }
    window.__VES_LAYOUT_REPORT__ = { illustrationLabels: labels,
      subjects: [{ x: box[0], y: box[1], w: box[2], h: box[3] }] };
    ctx.restore();
  }

  function frame(t) {
    const index = scenes.findIndex(s => t < s.end);
    const i = index < 0 ? scenes.length - 1 : index;
    const scene = scenes[i];
    const p = clamp((t - scene.start) / (scene.end - scene.start));
    draw(scene, p);
    if (!i) return;
    const previous = scenes[i - 1];
    const transition = previous.transitionToNext;
    const kind = typeof transition === 'string' ? transition : transition?.type;
    const span = Math.min(.36, (scene.end - scene.start) * .18);
    const q = clamp((t - scene.start) / span);
    if (q >= 1) return;
    if (kind === 'flash') {
      ctx.fillStyle = q < .24 ? paper : red;
      if (q < .45) ctx.fillRect(0, 0, w, h);
    } else if (['page-turn', 'slide', 'wipe'].includes(kind)) {
      const edge = w * ss(q);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w - edge, h);
      ctx.clip();
      const layout = window.__VES_LAYOUT_REPORT__;
      draw(previous, 1);
      window.__VES_LAYOUT_REPORT__ = layout;
      ctx.restore();
      ctx.fillStyle = ink;
      ctx.fillRect(w - edge, 0, 6, h);
    }
  }
  return { init, frame };
}
