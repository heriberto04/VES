import * as THREE from 'three';
import { makeStudio } from './studio.js';
import { makeBud, makeCase, explode, glass } from './product.js';
import { studio, fit } from '/shared/webgl-film.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function build({ w, h, model, shot }) {
  const world = studio(w, h, '#11161e');
  const { renderer, scene, camera } = world;
  scene.remove(world.key);
  const light = makeStudio(renderer, scene);
  const device = model.product;
  if (!['phone', 'earbud', 'case', 'earbuds'].includes(device)) {
    throw new Error('Specify model.product as phone, earbud, case or earbuds, or author the actual geometry.');
  }
  let animate, width, height;
  if (device === 'phone') {
    const shell = new THREE.Group();
    const frame = new THREE.Mesh(new RoundedBoxGeometry(26, 48, 2.2, 6, 1),
      new THREE.MeshStandardMaterial({ color: '#526678', metalness: .95, roughness: .24 }));
    const panel = new THREE.Mesh(new RoundedBoxGeometry(24.6, 46.6, .38, 6, .18),
      new THREE.MeshPhysicalMaterial({ color: '#101b2b', metalness: .32, roughness: .14, clearcoat: 1 }));
    const cover = new THREE.Mesh(new RoundedBoxGeometry(25.4, 47.6, .55, 6, .26),
      glass({ thickness: .75, roughness: .08 }));
    shell.add(frame, panel, cover);
    shell.position.y = 11;
    scene.add(shell);
    width = 39;
    height = 65;
    animate = p => {
      shell.rotation.set(-.22, -.55 + .68 * p, -.12);
      panel.position.z = 1.3 + 2 * Math.sin(p * Math.PI);
      cover.position.z = 1.8 + 5 * Math.sin(p * Math.PI);
    };
  } else if (device === 'case' || device === 'earbuds') {
    const charging = makeCase();
    scene.add(charging.root);
    const buds = device === 'earbuds' ? [makeBud(-1), makeBud(1)] : [];
    buds.forEach((bud, index) => {
      charging.root.add(bud.root);
      bud.root.position.copy(charging.cradles[index]);
    });
    width = 116;
    height = 94;
    animate = p => {
      const open = Math.sin(Math.PI * p);
      charging.lidPivot.rotation.y = 1.7 * open;
      charging.root.rotation.y = -.4 + p * .9;
      charging.setGlow(.12 + .7 * open);
      buds.forEach((bud, index) => {
        bud.root.position.y = charging.cradles[index].y + 24 * open ** 2;
        bud.root.rotation.y = (index ? 1 : -1) * open;
      });
    };
  } else {
    const bud = makeBud(1);
    scene.add(bud.root);
    width = 45;
    height = 65;
    animate = p => {
      explode(bud, .25 * Math.sin(p * Math.PI), p);
      bud.root.rotation.y = p * 1.3;
    };
  }
  return { ...world, frame(t, p) {
    animate(p);
    light.updateEnv({ sweep: { I: 1.2, x: p * 2 - 1, az: .18, tilt: .35 } });
    fit(camera, [0, 11, 0], width, height, .18, .32, p, shot);
    renderer.render(scene, camera);
  } };
}
