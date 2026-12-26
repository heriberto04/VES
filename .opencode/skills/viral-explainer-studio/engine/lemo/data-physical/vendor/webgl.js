import { buildStacks, DISC_R } from './stacks.js';
import { studio, fit, title } from '/shared/webgl-film.js';

export function build({ w, h, model, shot }) {
  if (!model.source || !model.labels?.length || !model.series?.length ||
      !model.series.every(s => s.values?.length === model.labels.length)) {
    throw new Error('Data Physicalization needs labels, series of equal length and source');
  }
  const world = studio(w, h, '#e8e2d6');
  const { renderer, camera, scene } = world;
  scene.remove(world.key);
  renderer.toneMappingExposure = .72;
  const stacks = buildStacks(scene, renderer, model);
  const height = Math.max(...stacks.stacks.map(stacks.topY));
  return { ...world, frame(t, p) {
    stacks.update(p);
    fit(camera, [0, height / 2, 0], DISC_R * 2.5, DISC_R * 2.4 + height, .44, .68, p, shot);
    renderer.render(scene, camera);
  }, overlay(ctx) { title(ctx, model.source, '#302927', true); } };
}
