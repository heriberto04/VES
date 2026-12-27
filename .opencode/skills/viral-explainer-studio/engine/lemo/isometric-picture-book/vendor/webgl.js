import * as THREE from 'three';
import { tri, person } from './engine.js';
import { studio, surface, title } from '/shared/webgl-film.js';
import { ss } from '/shared/lib.js';

function block(group, dimensions, xyz, color) {
  const [top, front, shade] = tri(color);
  const mats = [shade, shade, top, shade, front, front].map(c => new THREE.MeshBasicMaterial({ color: c }));
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...dimensions), mats);
  mesh.position.set(...xyz);
  group.add(mesh);
}

import { requireElements } from '/shared/webgl-film.js';

export function validateModel(model) {
  requireElements(model, ['house', 'tree', 'car', 'person', 'bridge', 'bench', 'lamp', 'shop']);
}

export function build({ w, h, model, scene: beat }) {
  const world = studio(w, h, '#fcf5e7');
  const { scene, renderer } = world;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 180);
  const base = new THREE.Group();
  scene.add(base);
  block(base, [15, .22, 12], [0, -.11, 0], '#c4d998');
  block(base, [15, .02, 2.8], [0, .01, 3], '#d9c5aa');
  const items = (model.elements || []).map(item => {
    const group = new THREE.Group();
    const x = (item.at[0] - 50) * .14, z = (item.at[1] - 50) * .105;
    group.position.set(x, 0, z);
    scene.add(group);
    if (item.kind === 'bridge') {
      block(group, [4, .32, 1.8], [0, .92, 0], '#c58b61');
      for (const dx of [-1.65, 1.65]) {
        block(group, [.42, .8, 1.7], [dx, .4, 0], '#93766d');
      }
      for (const dz of [-.83, .83]) {
        block(group, [4, .12, .12], [0, 1.62, dz], '#875035');
        for (const dx of [-1.9, 0, 1.9]) block(group, [.13, .6, .13], [dx, 1.34, dz], '#875035');
      }
    } else if (item.kind === 'bench') {
      block(group, [2.3, .14, .7], [0, .56, 0], '#be7447');
      block(group, [2.3, .57, .13], [0, .91, -.29], '#be7447');
      for (const dx of [-.92, .92]) block(group, [.14, .5, .61], [dx, .25, 0], '#384454');
    } else if (item.kind === 'lamp') {
      block(group, [.18, 2.45, .18], [0, 1.22, 0], '#394356');
      block(group, [.6, .6, .6], [0, 2.74, 0], '#ffcf62');
      block(group, [.8, .18, .8], [0, 3.1, 0], '#394356');
    } else if (item.kind === 'shop') {
      block(group, [3.6, 2.8, 2.8], [0, 1.4, 0], '#e2b896');
      block(group, [1, 1.9, .08], [-1, .95, 1.42], '#754945');
      block(group, [1.9, 1.4, .08], [.55, 1.24, 1.42], '#80b9cc');
      for (let n = 0; n < 8; n++) {
        block(group, [.45, .2, 1.1], [-1.575 + .45 * n, 2.21, 1.9], n % 2 ? '#fff4da' : '#c65747');
      }
    } else if (item.kind === 'house') {
      block(group, [3.7, 2.9, 3.4], [0, 1.45, 0], '#efbf76');
      block(group, [4, .3, 3.7], [0, 3.05, 0], '#ae554b');
      block(group, [.9, 1.8, .08], [0, .9, 1.72], '#754945');
      block(group, [.77, .72, .08], [1.2, 1.7, 1.72], '#7cc0d6');
    } else if (item.kind === 'tree') {
      block(group, [.35, 1.8, .35], [0, .9, 0], '#95682f');
      block(group, [1.8, 1.8, 1.8], [0, 2.4, 0], '#78ad65');
    } else if (item.kind === 'car') {
      block(group, [2.6, .59, 1.2], [0, .46, 0], '#d45337');
      block(group, [1.5, .55, 1.04], [0, 1, 0], '#85c5e0');
      for (const dx of [-.8, .8]) for (const dz of [-.55, .55]) {
        block(group, [.4, .4, .18], [dx, .28, dz], '#373d4d');
      }
    } else {
      const plate = surface(180, 240);
      const g = plate.getContext('2d');
      g.translate(90, 230);
      person(g, { h: 210 });
      const tex = new THREE.CanvasTexture(plate);
      tex.colorSpace = THREE.SRGBColorSpace;
      const figure = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      figure.scale.set(1.5, 2, 1);
      figure.position.y = 1;
      group.add(figure);
    }
    const scale = (item.size ?? 30) / 30;
    group.scale.setScalar(scale);
    return group;
  });
  return { ...world, frame(t, p) {
    const span = Math.max(21 / (w / h), 16) * (1.1 - .12 * p);
    camera.left = -span * w / h / 2;
    camera.right = -camera.left;
    camera.top = span / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    const shift = (p - .5) * 1.8;
    camera.position.set(32 + shift, 33, 32);
    camera.lookAt(shift, 1, 0);
    items.forEach((item, i) => { item.scale.y = item.scale.x * Math.max(.001, ss(p * 1.8 - i * .22)); });
    renderer.render(scene, camera);
  }, overlay(ctx) { title(ctx, beat.title, '#413434'); } };
}
