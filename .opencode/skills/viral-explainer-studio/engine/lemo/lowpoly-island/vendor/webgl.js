import * as THREE from 'three';
import { buildWorld, T } from './world.js';
import { makeSea } from './sea.js';
import { makePost } from './post.js';
import { studio, cameraAt } from '/shared/webgl-film.js';

export function build({ w, h, model }) {
  const world = studio(w, h, '#b5dae5');
  const { scene, renderer, key } = world;
  const camera = new THREE.OrthographicCamera(-10, 10, 5, -5, 1, 1600);
  key.position.set(13, 25, 18);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 });
  key.shadow.camera.updateProjectionMatrix();
  const sea = makeSea(scene);
  const island = buildWorld(scene);
  const post = makePost(renderer, scene, camera, w, h, { ssaa: 1 });
  const night = model.variant === 'night' ? 1 : 0;
  const landmark = model.landmark || 'island';
  const focus = { boat: island.landmarks.boat, lighthouse: island.landmarks.lighthouse,
    windmill: island.landmarks.windmill, buoy: island.landmarks.buoy,
    house: island.landmarks.houses[model.index ?? 0],
    tree: island.landmarks.trees[model.index ?? 0] }[landmark];
  if (landmark !== 'island' && !focus) throw new Error('Unknown island landmark: ' + landmark);
  return { ...world, frame(t, p) {
    const time = (night ? T.night : landmark === 'boat' ? T.dock : T.details) + p * (night ? 4 : 6);
    const span = Math.max(21, 28 * h / w) * (focus ? .42 : 1) * (1 - p * .15);
    camera.left = -span * w / h / 2;
    camera.right = -camera.left;
    camera.top = span / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    cameraAt(camera, [0, 1, 0], 90, .6 + p * .45, .63);
    post.comp.camDist.value = 90;
    post.comp.hz0.value = span * .34;
    post.comp.hz1.value = span * 1.25;
    post.comp.time.value = time;
    post.comp.hor.value.set(night ? '#bf718b' : '#f9e2be');
    post.comp.zen.value.set(night ? '#423564' : '#73c8f2');
    const camBack = camera.position.clone().normalize();
    sea.U.uTime.value = time;
    sea.U.uAmp.value = 1;
    island.update(time, { night, amp: 1, sea, camBack, winAmt: night, px: 20 / Math.min(w, h) });
    if (focus) {
      const point = focus.getWorldPosition(new THREE.Vector3());
      if (landmark === 'lighthouse' || landmark === 'windmill') point.y += 1.2;
      cameraAt(camera, point.toArray(), 90, .6 + p * .45, .63);
    }
    post.composer.render();
  } };
}
