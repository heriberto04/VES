import { makeTerrain, makeMarker, makeRoute } from './terrain.js';
import { studio, fit, title } from '/shared/webgl-film.js';
import { clamp, lerp } from '/shared/lib.js';

export function build({ w, h, model, shot }) {
  const { heights, route, source } = model;
  if (!source || !heights?.length || !route || route.length < 2) {
    throw new Error('Map Explainer needs a height grid, route and source');
  }
  const world = studio(w, h, '#102835');
  const { scene, camera, renderer } = world;
  const width = model.width || 40, depth = model.depth || 24;
  const height = (x, z) => {
    const u = clamp(x / width + .5) * (heights[0].length - 1);
    const v = clamp(z / depth + .5) * (heights.length - 1);
    const i = Math.min(heights[0].length - 2, Math.floor(u));
    const j = Math.min(heights.length - 2, Math.floor(v));
    return lerp(lerp(heights[j][i], heights[j][i + 1], u - i),
      lerp(heights[j + 1][i], heights[j + 1][i + 1], u - i), v - j);
  };
  const terrain = makeTerrain({ w: width, d: depth, height });
  const path = makeRoute(terrain, route, { r: width * .003, lift: width * .009 });
  const marker = makeMarker(path.pointAt(0), { r: width * .008 });
  scene.add(terrain.group, path.group, marker);
  return { ...world, frame(t, p) {
    path.setGrowth(p);
    marker.position.copy(path.pointAt(p));
    fit(camera, [0, 0, 0], width * 1.22, depth * 1.5, .23, .92, p, shot);
    renderer.render(scene, camera);
  }, overlay(ctx) { title(ctx, source, '#f5f3ed', true); } };
}
