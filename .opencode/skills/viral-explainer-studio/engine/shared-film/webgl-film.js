// A project supplies the shots and models. Only the locked vendor directory
// supplies the engine. The presentation surface remains available for text
// and transitions even when the renderer uses its own post-processing chain.
import * as THREE from 'three';
import { composite } from './adapter-film.js';
import { clamp, ss } from './lib.js';

export function surface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

export function studio(w, h, background = '#f3f0e7') {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  const camera = new THREE.PerspectiveCamera(36, w / h, .015, 4000);
  const key = new THREE.DirectionalLight(0xfff3df, 2.3);
  key.position.set(5, 9, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = .01;
  scene.add(key, new THREE.HemisphereLight(0xfff8ef, 0xb6c1d4, 1.7));
  return { scene, renderer, camera, key };
}

export function floor(scene, size, color, y = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({ color, roughness: .82 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

export function cameraAt(camera, target, radius, azimuth, elevation) {
  const r = radius * Math.cos(elevation);
  camera.position.set(target[0] + Math.sin(azimuth) * r, target[1] + radius * Math.sin(elevation),
    target[2] + Math.cos(azimuth) * r);
  camera.lookAt(...target);
  camera.updateMatrixWorld(true);
}

export function fit(camera, target, width, height, angle, elevation, p, shot = {}) {
  const aspect = camera.aspect;
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const span = Math.max(width / aspect, height);
  const framing = { wide: 1.1, medium: .94, 'close-up': .72, detail: .62 }[shot.type] ?? 1;
  const move = shot.movement === 'zoom-out' ? 1.04 - .14 * p : 1 - .1 * p;
  const pan = shot.movement === 'orbit' ? .85 : .28;
  const tilt = shot.angle === 'low' ? -.22 : shot.angle === 'high' ? .2 : 0;
  cameraAt(camera, target, span / (2 * half) * framing * move, angle + (p - .5) * pan, elevation + tilt);
}

export function title(ctx, text, color = '#25282d', bottom = false) {
  if (!text) return;
  const { width: w, height: h } = ctx.canvas;
  const u = Math.min(w, h);
  ctx.save();
  ctx.font = '600 ' + Math.round(u * .04) + 'px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, bottom ? h * .89 : h * .1, w * .8);
  ctx.restore();
}

function release(engine) {
  engine.dispose?.();
  const resources = new Set();
  engine.scene?.traverse(obj => {
    if (obj.geometry) resources.add(obj.geometry);
    for (const material of [obj.material].flat()) {
      if (!material) continue;
      for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
      resources.add(material);
    }
  });
  for (const resource of resources) resource.dispose();
  engine.renderer.dispose();
  // The browser reports deliberate disposal as a context-loss event too.
  engine.renderer.domElement.dataset.vesDisposed = 'true';
  engine.renderer.forceContextLoss();
}

// Reject unsupported subjects before rendering instead of silently substituting
// a sphere, character or stock environment for an authored object.
export function requireElements(model, kinds) {
  if (!Array.isArray(model.elements) || model.elements.length === 0) {
    throw new Error('Supply model.elements with at least one supported object.');
  }
  for (const item of model.elements) {
    if (!kinds.includes(item.kind)) {
      throw new Error('Unsupported subject ' + item.kind + '. Use ' + kinds.join(', ') +
        ' or author a custom scene with the native engine.');
    }
  }
}

export function createFilm(scenes) {
  const ctx = document.getElementById('gl').getContext('2d');
  const { width: w, height: h } = ctx.canvas;
  const incoming = surface(w, h).getContext('2d');
  const outgoing = surface(w, h).getContext('2d');
  const cache = new Map();
  let build, lastExit = -1;

  async function init() {
    const native = await import('/vendor/webgl.js');
    build = native.build;
    for (const scene of scenes) {
      if (scene.model?.elements && !native.validateModel) {
        throw new Error(scene.beatId + ': this engine needs a style-specific model, not generic elements.');
      }
      native.validateModel?.(scene.model);
    }
    if (!scenes.length || !scenes.every(s => s.model && s.end > s.start)) {
      throw new Error('Every WebGL scene needs a model and a positive duration');
    }
  }

  function draw(target, i, t) {
    const scene = scenes[i];
    let engine = cache.get(i);
    if (!engine) {
      if (cache.size === 2) {
        const oldest = cache.keys().next().value;
        release(cache.get(oldest));
        cache.delete(oldest);
      }
      engine = build({ w, h, scene, model: scene.model, shot: scene.shot || {} });
    }
    cache.delete(i);
    cache.set(i, engine);
    const renderer = engine.renderer;
    renderer.info.autoReset = false;
    renderer.info.reset();
    const p = clamp(t / (scene.end - scene.start));
    target.save();
    target.resetTransform();
    target.clearRect(0, 0, w, h);
    engine.frame(t, p);
    const { calls, triangles, points } = renderer.info.render;
    if (!calls || !(triangles || points)) throw new Error('Empty WebGL render: ' + scene.beatId);
    target.drawImage(engine.output || renderer.domElement, 0, 0, w, h);
    engine.overlay?.(target, t, p);
    target.restore();
    window.__VES_WEBGL_FRAME__ = { style: window.__VES_STYLE, beatId: scene.beatId,
      calls, triangles, points, width: w, height: h };
  }

  function frame(t) {
    const found = scenes.findIndex(s => t < s.end);
    const i = found < 0 ? scenes.length - 1 : found;
    const elapsed = Math.max(0, t - scenes[i].start);
    const transition = scenes[i - 1]?.transitionToNext;
    const kind = typeof transition === 'object' ? transition.type : transition;
    const duration = Math.min(transition?.durationSec ?? .42, (scenes[i].end - scenes[i].start) * .4);
    if (!kind || kind === 'cut' || kind === 'match-cut' || elapsed >= duration) {
      draw(ctx, i, elapsed);
      return;
    }
    if (lastExit !== i) {
      draw(outgoing, i - 1, scenes[i - 1].end - scenes[i - 1].start);
      lastExit = i;
    }
    draw(incoming, i, elapsed);
    if (kind === 'draw-on' || kind === 'route-draw') {
      ctx.drawImage(outgoing.canvas, 0, 0);
      ctx.save();
      ctx.globalAlpha = ss(elapsed / duration);
      ctx.drawImage(incoming.canvas, 0, 0);
      ctx.restore();
    } else composite(ctx, outgoing.canvas, incoming.canvas, kind, elapsed / duration);
  }
  return { init, frame };
}
