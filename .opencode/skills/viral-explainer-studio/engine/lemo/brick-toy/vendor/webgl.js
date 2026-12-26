import * as THREE from 'three';
import { brick, COL } from './bricks.js';
import { studio, floor, fit, title } from '/shared/webgl-film.js';
import { clamp } from '/shared/lib.js';

export function build({ w, h, model, scene: beat, shot }) {
  const world = studio(w, h, '#e6eaf0');
  const { scene, camera, renderer } = world;
  floor(scene, 160, '#d6dce4', -.025);
  if (!model.pieces?.length) throw new Error('Brick Toy needs pieces[]');
  const parts = model.pieces.map((piece, i) => {
    const [x, y, z] = piece.at;
    const [a, b] = piece.studs;
    const mesh = brick(a, b, COL[piece.color] || piece.color, { h: piece.height ?? 1.2 });
    mesh.position.set(x, y, z);
    mesh.rotation.y = (piece.turn || 0) * Math.PI / 2;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return { mesh, y, delay: piece.delay ?? i / model.pieces.length * .72 };
  });
  const bounds = new THREE.Box3();
  parts.forEach(({ mesh }) => bounds.expandByObject(mesh));
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const width = Math.hypot(size.x, size.z);
  return { ...world, frame(t, p) {
    for (const { mesh, y, delay } of parts) {
      const f = clamp((p - delay) / .25);
      mesh.visible = p >= delay;
      mesh.position.y = y + size.y * .55 * (1 - f) ** 2;
    }
    fit(camera, center.toArray(), width * 1.3, size.y + width * .8, .63, .45, p, shot);
    renderer.render(scene, camera);
  }, overlay(ctx) { title(ctx, beat.title); } };
}
