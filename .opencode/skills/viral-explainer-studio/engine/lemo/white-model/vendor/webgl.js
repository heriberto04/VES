import * as THREE from 'three';
import { makeStudio } from './studio.js';
import { fit, surface, title } from '/shared/webgl-film.js';

export function build({ w, h, model, shot }) {
  const { size, b, p: footprints, source } = model;
  if (!size || !b?.length || !footprints?.length || !source) {
    throw new Error('White Model needs size, b, p and source');
  }
  const world = makeStudio(w, h, { ...model, decks: model.decks || [] }, surface(w, h), { ssaa: 1 });
  const { camera, post, U, renderer, house } = world;
  renderer.toneMappingExposure = .52;
  house.intensity = 1.05;
  post.bloom.strength = .08;
  post.bloom.threshold = 1.15;
  camera.far = Math.max(9, Math.hypot(...size) * 12);
  camera.updateProjectionMatrix();
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  world.build(new Map(), blank, blank.clone());
  const height = Math.max(...footprints.map(f => f[1]));
  return { ...world, frame(t, p) {
    U.uNow.value = p * 5;
    U.uProj.value = .32;
    U.uHgtOn.value = 1;
    U.uHgtF.value = p * height;
    fit(camera, [0, height / 2, 0], Math.hypot(...size) * 1.28, size[1] + height + 3, .36, .6, p, shot);
    post.dof.focus = camera.position.distanceTo(new THREE.Vector3(0, height / 2, 0));
    post.composer.render();
  }, overlay(ctx) { title(ctx, source, '#dedbd3', true); } };
}
