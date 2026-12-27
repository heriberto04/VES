import * as THREE from 'three';
import { involute, slab } from './gears.js';
import { makeOutline } from './outline.js';
import { studio, fit, title } from '/shared/webgl-film.js';

export function build({ w, h, model, shot }) {
  const world = studio(w, h, '#f7f3e7');
  const { scene, camera, renderer } = world;
  const teeth = model.teeth;
  if (!Array.isArray(teeth)) throw new Error('Specify the tooth count of each gear in model.teeth.');
  if (teeth.length < 2 || !teeth.every(n => Number.isInteger(n) && n >= 8 && n <= 120)) {
    throw new Error('Use at least two gears of 8–120 teeth');
  }
  const palette = ['#17728d', '#ed6d2c', '#a4be46'];
  const width = teeth.reduce((sum, n) => sum + n, 0) * .1;
  let x = -width / 2;
  const wheels = teeth.map((n, i) => {
    const shape = involute(n, .1);
    const hole = Array.from({ length: 48 }, (_, j) =>
      [.3 * Math.cos(j * Math.PI / 24), .3 * Math.sin(j * Math.PI / 24)]);
    const mesh = new THREE.Mesh(slab(shape.pts, [hole], .32, .012),
      new THREE.MeshStandardMaterial({ color: palette[i % palette.length], roughness: .5 }));
    x += shape.rp;
    mesh.position.set(x, 0, 0);
    x += shape.rp;
    scene.add(mesh);
    return mesh;
  });
  const post = makeOutline(renderer, scene, camera, w, h, { ink: '#1d2a39' });
  return { ...world, frame(t, p) {
    wheels.forEach((wheel, i) => {
      const phase = i % 2 ? Math.PI / teeth[i] : 0;
      wheel.rotation.y = phase + (i % 2 ? -1 : 1) * p * 4 * teeth[0] / teeth[i];
    });
    fit(camera, [0, 0, 0], width * 1.35, width, .12, 1.12, p, shot);
    post.render();
  }, overlay(ctx) { title(ctx, teeth.join('  :  ') + '  ·  dientes', '#21384c', true); } };
}
