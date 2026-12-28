// Film entry for a scene authored with a VES drawing model. The renderer is
// selected by the job's locked vendor directory, not by an arbitrary URL.
import { clamp, ss } from './lib.js';

function loadScript(index) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/adapter/' + index + '.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Missing adapter dependency ' + index));
    document.head.appendChild(script);
  });
}

function surface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d');
}

// Use the last drawing of the outgoing beat. The incoming beat always
// starts at its own local zero, even on a seek or a parallel worker.
export function composite(ctx, a, b, kind, p) {
  const { width: w, height: h } = ctx.canvas;
  const q = ss(p);
  ctx.save();
  ctx.drawImage(a, 0, 0);
  if (kind === 'fade' || kind === 'dissolve' || kind === 'drift') {
    ctx.globalAlpha = q;
  } else if (kind === 'slide' || kind === 'push' || kind === 'pan') {
    ctx.drawImage(a, -w * q, 0);
    ctx.translate(w * (1 - q), 0);
  } else if (kind === 'stamp') {
    const scale = 1 + .28 * (1 - q);
    ctx.globalAlpha = Math.min(1, p * 2);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-.045 * (1 - q));
    ctx.scale(scale, scale);
    ctx.translate(-w / 2, -h / 2);
  } else if (kind === 'scan') {
    const y = h * q;
    ctx.drawImage(b, 0, 0, w, y, 0, 0, w, y);
    const light = ctx.createLinearGradient(0, y - h * .04, 0, y + h * .04);
    light.addColorStop(0, 'transparent');
    light.addColorStop(.5, 'rgba(210,245,255,.8)');
    light.addColorStop(1, 'transparent');
    ctx.fillStyle = light;
    ctx.fillRect(0, y - h * .04, w, h * .08);
    ctx.restore();
    return;
  } else if (kind === 'flash' || kind === 'light-sweep') {
    if (p > .5) ctx.drawImage(b, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = Math.sin(p * Math.PI);
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return;
  } else if (kind === 'zoom' || kind === 'pop' || kind === 'spin' || kind === 'orbit') {
    ctx.translate(w / 2, h / 2);
    if (kind === 'spin' || kind === 'orbit') ctx.rotate((1 - q) * Math.PI / 2);
    ctx.scale(q, q);
    ctx.translate(-w / 2, -h / 2);
  } else {
    ctx.beginPath();
    if (kind === 'iris') ctx.arc(w / 2, h / 2, Math.hypot(w, h) * q / 2, 0, Math.PI * 2);
    else if (kind === 'drop') ctx.rect(0, 0, w, h * q);
    else if (kind === 'rise') ctx.rect(0, h * (1 - q), w, h * q);
    else if (kind === 'curtain' || kind === 'split') ctx.rect(w * (1 - q) / 2, 0, w * q, h);
    else if (kind === 'page-turn' || kind === 'fold') {
      const fold = w * (1 - q);
      const skew = h * .12 * Math.sin(q * Math.PI);
      ctx.moveTo(w, 0);
      ctx.lineTo(fold, 0);
      ctx.lineTo(fold - skew, h);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.save();
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(fold, 0);
      ctx.lineTo(fold - skew, h);
      ctx.lineTo(fold - skew + w * .07, h);
      ctx.lineTo(fold + w * .07, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(20,15,10,' + .25 * Math.sin(p * Math.PI) + ')';
      ctx.fill();
      ctx.restore();
      return;
    } else ctx.rect(0, 0, w * q, h);
    ctx.clip();
  }
  ctx.drawImage(b, 0, 0);
  ctx.restore();
}

export function createFilm(scenes) {
  const stage = document.getElementById('gl');
  const ctx = stage.getContext('2d');
  const { width: w, height: h } = stage;
  const incoming = surface(w, h);
  const outgoing = surface(w, h);
  const style = window.__VES_STYLE;
  let renderer;
  let cachedExit = -1;
  const models = scenes.map(scene => {
    if (!scene.model && !scene.components) throw new Error('Missing model for ' + scene.beatId);
    return {
      ...scene, id: scene.id || scene.beatId, visualStyle: style, lemo: scene.model || {},
      title: scene.title || scene.subject, durationSec: scene.end - scene.start
    };
  });

  async function init() {
    if (!style) throw new Error('This style requires its native Film engine.');
    for (let i = 0; i < window.__VES_ADAPTER_FILES; i++) await loadScript(i);
    renderer = window.VES.getStyle(style);
    if (!renderer?.draw) throw new Error('Missing renderer for ' + style);
    window.__VES_ACTIVE_ADAPTER__ = style;
    if (style === 'lemo:blueprint') {
      const { loadFonts } = await import('/vendor/draw.js');
      if (typeof loadFonts === 'function') await loadFonts();
    }
    if (style === 'lemo:urban-sketch' || style === 'lemo:dataviz') {
      const native = await import('/vendor/engine.js');
      for (const scene of models) scene.native = native;
    }
  }

  function draw(target, index, elapsed) {
    const scene = models[index];
    target.save();
    target.resetTransform();
    target.clearRect(0, 0, w, h);
    const previous = models[index - 1];
    const transition = previous?.transitionToNext;
    const kind = typeof transition === 'object' ? transition.type : transition;
    window.__PREV_SCENE__ = kind && kind !== 'cut' ? previous : null;
    try {
      renderer.draw(target, w, h, scene, elapsed, clamp(elapsed / scene.durationSec));
    } finally {
      window.__PREV_SCENE__ = null;
      target.restore();
    }
  }

  function frame(t) {
    const index = scenes.findIndex(s => t < s.end);
    const i = index === -1 ? scenes.length - 1 : index;
    const elapsed = Math.max(0, t - scenes[i].start);
    const transition = scenes[i - 1]?.transitionToNext;
    const kind = typeof transition === 'object' ? transition.type : transition;
    const requested = typeof transition === 'object' ? transition.durationSec : null;
    const duration = Math.min(requested ?? .42, models[i].durationSec * .4);
    // The drawing engines own their pen, board and route continuity.
    const nativeTransition = kind === 'draw-on' || kind === 'route-draw' ||
      (kind === 'erase' && (style === 'lemo:whiteboard' || style === 'lemo:chalkboard'));
    if (!kind || kind === 'cut' || kind === 'match-cut' || elapsed >= duration || nativeTransition) {
      draw(ctx, i, elapsed);
      return;
    }
    if (cachedExit !== i) {
      draw(outgoing, i - 1, models[i - 1].durationSec);
      cachedExit = i;
    }
    draw(incoming, i, elapsed);
    composite(ctx, outgoing.canvas, incoming.canvas, kind, elapsed / duration);
  }
  return { init, frame };
}
