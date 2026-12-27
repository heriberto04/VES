import * as THREE from 'three';
import { makeStage, makeBoard } from './stage.js';
import { makeMats, Crowd } from './blob.js';
import { surface, fit, title } from '/shared/webgl-film.js';

export function build({ w, h, model, shot }) {
  const world = makeStage({ canvas: surface(w, h), ssaa: 1 });
  const { scene, camera, renderer, post } = world;
  const items = model.agents;
  if (!items?.length) throw new Error('Specify model.agents for each simulated individual.');

  makeBoard(scene, { w: 14, d: 10 });
  const crowd = new Crowd(scene, makeMats(), items.length);
  const agents = items.map((item, i) => {
    const [x, z] = item.at || [50, 50];
    return { x: (x - 50) * .1, z: (z - 50) * .08, color: new THREE.Color(item.color || ['#ef9759', '#58b4ac', '#9678d5'][i % 3]) };
  });
  return { ...world, frame(t, p) {
    crowd.reset();
    agents.forEach((a, i) => {
      const phase = t * 3 + i * 1.6;
      crowd.add({ ...a, x: a.x + Math.sin(t * .65 + i) * .52, hop: .15 * Math.abs(Math.sin(phase)),
        squash: 1 + .06 * Math.sin(phase), yaw: .24 * Math.sin(phase * .45), s: 1.7 });
    });
    crowd.done();
    fit(camera, [0, .6, 0], 11, 7.5, .18, .51, p, shot);
    post.composer.render();
  }, overlay(ctx) { title(ctx, model.readout || String(agents.length), '#253653'); } };
}
