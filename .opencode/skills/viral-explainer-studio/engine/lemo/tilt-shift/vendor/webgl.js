import * as THREE from 'three';
import { studio, fit } from '/shared/webgl-film.js';
import { buildCity, RAIL } from './city.js';
import { makeTrain } from './train.js';
import { makeSky } from './sky.js';
import { makePost } from './post.js';

export function build({ w, h, model, shot }) {
  const world = studio(w, h);
  const { scene, renderer, camera } = world;
  scene.remove(world.key);
  camera.near = 1;
  camera.far = 5000;
  camera.updateProjectionMatrix();
  const sky = makeSky(scene, renderer);
  const city = buildCity(scene, [model.sign || 'CITY', model.label || '']);
  const train = makeTrain(scene);
  const post = makePost(renderer, scene, camera, w, h, { msaa: 2 });
  const target = [0, 18, -190];
  return { ...world, frame(t, p) {
    sky.apply(2400 + t * 100, new THREE.Vector3(...target), 460);
    train.place(-140 + 300 * p, RAIL.zA);
    city.craneArm.rotation.y = t * .08;
    fit(camera, target, 490, 430, .53, .68, p, shot);
    post.dof.focus = camera.position.distanceTo(new THREE.Vector3(...target));
    post.composer.render();
  } };
}
