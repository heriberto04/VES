import * as THREE from 'three';
import { studio, fit, title } from '/shared/webgl-film.js';

export function build({ w, h, model, shot }) {
  if (!model.points?.length || !model.source) throw new Error('LiDAR needs points[] and source');
  const world = studio(w, h, '#07131c');
  const { scene, camera, renderer } = world;
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(model.points.length * 3);
  const colors = new Float32Array(positions.length);
  model.points.forEach((v, i) => positions.set(v.slice(0, 3), i * 3));
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  const center = geo.boundingBox.getCenter(new THREE.Vector3());
  const color = new THREE.Color();
  model.points.forEach((v, i) => {
    const elevation = (v[1] - geo.boundingBox.min.y) / Math.max(size.y, .001);
    color.setHSL(.55 - .47 * elevation, .83, .59);
    color.toArray(colors, i * 3);
  });
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ vertexColors: true,
    size: Math.min(w, h) * .0045, sizeAttenuation: false }));
  scene.add(points);
  return { ...world, frame(t, p) {
    geo.setDrawRange(0, Math.ceil((.04 + .96 * p) * model.points.length));
    fit(camera, center.toArray(), Math.hypot(size.x, size.z) * 1.12,
      size.y + size.z * .9, .44, .5, p, shot);
    renderer.render(scene, camera);
  }, overlay(ctx, t, p) {
    title(ctx, model.source, '#d9efef');
    title(ctx, Math.ceil(p * model.points.length) + ' / ' + model.points.length, '#89dfdd', true);
  } };
}
