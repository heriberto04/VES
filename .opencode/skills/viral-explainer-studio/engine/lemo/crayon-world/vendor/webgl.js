import * as THREE from 'three';
import { makeNPR, region, mesh, snap, shapes, RW, RH, K } from './npr.js';
import { makeComp } from './gl.js';
import { layer, clear, fill, line, BOIL } from './crayon.js';
import { surface, fit } from '/shared/webgl-film.js';

export function build({ w, h, model }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, RW / RH, .1, 100);
  const npr = makeNPR();
  const output = surface(w, h);
  const composite = makeComp(output, w, h);
  const marks = layer();
  const colors = ['#4379a0', '#f9cf6a', '#4fa7b6', '#92b968'];
  const items = (model.elements || []).map((item, i) => {
    const material = region({ shade: true, col: colors[i % colors.length] });
    const geo = item.kind === 'wave' ? new THREE.TorusGeometry(1, .18, 12, 64, Math.PI) :
      new THREE.SphereGeometry(item.size / 28, 36, 24);
    const obj = mesh(geo, material);
    obj.position.set((item.at[0] - 50) * .09, (50 - item.at[1]) * .067, -i * .32);
    scene.add(obj);
    return { obj, material, color: colors[i % colors.length] };
  });
  return { renderer: npr.r, scene, output, frame(t, p) {
    BOIL.step = Math.floor(t * 12);
    items.forEach(({ obj }, i) => {
      obj.rotation.y = p * 1.4;
      obj.position.y = (50 - model.elements[i].at[1]) * .067 + .18 * Math.sin(t * 1.6 + i);
    });
    fit(camera, [0, 0, 0], 10, 6.1, .12, .06, p);
    const outlines = shapes(snap(npr, scene, camera));
    clear(marks);
    const scale = Math.min(w / (RW * K), h / (RH * K));
    const point = ([x, y]) => [(x - RW * K * .5) * scale + w / 2, (y - RH * K * .5) * scale + h / 2];
    for (const { material, color } of items) {
      const shape = outlines[material];
      if (!shape) continue;
      for (const ring of shape.rings) {
        const poly = ring.map(point);
        fill(marks, poly, { col: color, seed: material * 3, gap: 7, w: 10 });
        line(marks, [...poly, poly[0]], { seed: material * 7, w: 5 });
      }
      for (const ring of shape.dark) fill(marks, ring.map(point), { col: '#314c73', seed: material });
    }
    composite.begin();
    composite.crayon(marks.c);
    composite.finish();
  }, dispose() { npr.rt.dispose(); } };
}
