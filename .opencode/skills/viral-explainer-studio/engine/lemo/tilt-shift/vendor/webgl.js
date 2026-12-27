import * as THREE from 'three';
import { studio, fit } from '/shared/webgl-film.js';
import { buildCity, RAIL } from './city.js';
import { makeTrain } from './train.js';
import { makeDucks, HOPS_Y } from './ducks.js';
import { makeFleet } from './traffic.js';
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
  const train = model.train ? makeTrain(scene) : null;
  const cars = model.cars || [];
  if (cars.some(car => !['car', 'truck', 'bus', 'taxi'].includes(car.type ?? 'car'))) {
    throw new Error('Expected car, truck, bus or taxi.');
  }
  const ducks = model.ducks ? makeDucks(scene) : null;
  const fleet = cars.length ? makeFleet(scene, cars.length + 1) : null;
  const post = makePost(renderer, scene, camera, w, h, { msaa: 2 });
  const target = model.target || [0, 18, -190];
  const span = model.span || 490;
  return { ...world, frame(t, p) {
    sky.apply(2400 + t * 100, new THREE.Vector3(...target), 460);
    if (train) {
      const { from, to, track } = model.train;
      train.place(from + (to - from) * p, track === 'B' ? RAIL.zB : RAIL.zA, to < from ? -1 : 1);
    }
    if (fleet) {
      fleet.begin();
      for (const car of cars) {
        const [x, z] = car.from;
        const dx = car.to[0] - x, dz = car.to[1] - z;
        fleet.put(x + p * dx, z + p * dz, Math.atan2(dx, dz), car.type ?? 'car', car.color || '#dd7730');
      }
      fleet.end(0);
    }
    if (ducks) {
      const { from, to } = model.ducks;
      const dx = to[0] - from[0], dz = to[1] - from[1];
      ducks.D.forEach((duck, i) => {
        const q = Math.max(0, p - i * .04);
        ducks.pose(i, { x: from[0] + q * dx, y: HOPS_Y, z: from[1] + q * dz,
          yaw: Math.atan2(dx, dz), phase: t * 7 + i, walk: 1 });
      });
    }
    city.craneArm.rotation.y = t * .08;
    fit(camera, target, span, span * .88, .53, .68, p, shot);
    post.dof.focus = camera.position.distanceTo(new THREE.Vector3(...target));
    post.composer.render();
  } };
}
