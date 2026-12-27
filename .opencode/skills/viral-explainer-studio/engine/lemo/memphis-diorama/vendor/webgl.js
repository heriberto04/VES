import * as THREE from 'three';
import { Diorama, mesh, box, flat, PAPER } from './memphis.js';
import { surface, fit, title } from '/shared/webgl-film.js';

import { requireElements } from '/shared/webgl-film.js';

export function validateModel(model) {
  requireElements(model, ['chair', 'triangle', 'circle']);
}

export function build({ w, h, model, shot, scene: beat }) {
  const output = surface(w, h);
  const world = new Diorama(surface(w, h), output.getContext('2d'));
  const { scene, cam, r } = world;
  scene.background = new THREE.Color(PAPER);
  const group = new THREE.Group();
  scene.add(group);
  const colors = ['#fa575d', '#00bfb3', '#fdca4c', '#5555bd'];
  mesh(box(74, 3, 52), flat('#f5ddce'), 0, -3, 0, group);
  const items = (model.elements || []).map((item, i) => {
    const piece = new THREE.Group();
    group.add(piece);
    const x = (item.at[0] - 50) * .69, z = (item.at[1] - 50) * .46;
    piece.position.set(x, 0, z);
    const c = flat(colors[i % colors.length]);
    if (item.kind === 'chair') {
      mesh(box(21, 3, 18), c, 0, 12, 0, piece);
      mesh(box(21, 23, 4), flat('#f5c144'), 0, 13, -8, piece);
      for (const dx of [-8, 8]) for (const dz of [-6, 6]) {
        mesh(new THREE.CylinderGeometry(1.5, 1.8, 12), flat('#2b2840'), dx, 6, dz, piece);
      }
    } else {
      const geometry = item.kind === 'triangle' ? new THREE.ConeGeometry(10, 25, 3) :
        new THREE.TorusGeometry(9, 3.5, 10, 48);
      mesh(geometry, c, 0, 12.5, 0, piece);
    }
    return piece;
  });
  return { renderer: r, scene, output, frame(t, p) {
    items.forEach((item, i) => { item.rotation.y = p * .7 + i * .3; });
    fit(cam, [0, 9, 0], 112, 108, .4, .5, p, shot);
    world.render(t, Math.floor(t * 24));
  }, overlay(ctx) { title(ctx, beat.title, '#25214a', true); } };
}
