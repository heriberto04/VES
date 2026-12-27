import * as THREE from 'three';
import { makeNPR, region, releaseRegion, mesh, snap, shapes, RW, RH, K } from './npr.js';
import { makeComp } from './gl.js';
import { layer, clear, fill, line, BOIL } from './crayon.js';
import { surface, fit, requireElements } from '/shared/webgl-film.js';

export function validateModel(model) {
  requireElements(model, ['planet', 'earth', 'moon', 'sun', 'wave', 'asteroid', 'ringed-planet', 'comet']);
}

export function build({ w, h, model }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, RW / RH, .1, 100);
  const npr = makeNPR();
  const output = surface(w, h);
  const composite = makeComp(output, w, h);
  const marks = layer();
  const colors = { planet: '#4379a0', earth: '#3985bb', moon: '#c2c3ce',
    sun: '#f5b528', wave: '#4fa7b6', asteroid: '#92847a',
    'ringed-planet': '#ddac60', comet: '#b7d5eb' };
  const items = model.elements.map((item, i) => {
    const color = item.color || colors[item.kind];
    const material = region({ shade: item.kind !== 'sun', col: color });
    const radius = item.size / 28;
    const geo = item.kind === 'wave' ? new THREE.TorusGeometry(radius, radius * .18, 12, 64, Math.PI) :
      item.kind === 'asteroid' ? new THREE.DodecahedronGeometry(radius, 0) :
      new THREE.SphereGeometry(radius, 36, 24);
    const obj = mesh(geo, material);
    obj.position.set((item.at[0] - 50) * .09, (50 - item.at[1]) * .067, -i * .32);
    scene.add(obj);
    if (item.kind === 'asteroid') obj.scale.set(1.24, .8, .91);
    if (item.kind === 'ringed-planet' || item.kind === 'comet') {
      const ringed = item.kind === 'ringed-planet';
      const accent = region({ shade: true, col: ringed ? '#ac825d' : '#85c3dc' });
      const detail = mesh(ringed
        ? new THREE.TorusGeometry(radius * 1.66, radius * .16, 12, 72)
        : new THREE.ConeGeometry(radius * .74, radius * 3.6, 24), accent);
      detail.rotation.x = ringed ? 1.18 : 0;
      detail.rotation.z = ringed ? -.32 : Math.PI / 2;
      if (!ringed) detail.position.x = -radius * 1.8;
      obj.add(detail);
      obj.userData.accent = accent;
      obj.userData.accentColor = ringed ? '#ac825d' : '#85c3dc';
    }
    if (item.kind === 'earth') {
      // The coloured islands turn with the sphere, not with the screen.
      const land = region({ shade: true, col: '#85ac54' });
      const patches = [[.5, .2, .35, .55], [-.4, -.35, .25, .48], [-.65, .45, .4, .23]];
      for (const [lon, lat, a, b] of patches) {
        const patch = mesh(new THREE.SphereGeometry(radius * 1.008, 12, 12,
          lon + Math.PI / 2 - a, a * 2, Math.PI / 2 - lat - b, b * 2), land);
        obj.add(patch);
      }
      obj.userData.land = land;
    }
    return { obj, material, color, item };
  });
  return { renderer: npr.r, scene, output, frame(t, p) {
    BOIL.step = Math.floor(t * 12);
    items.forEach(({ obj, item }, i) => {
      obj.rotation.y = p * 1.4;
      const [x, y] = item.at;
      obj.position.set((x - 50) * .09, (50 - y) * .067 + .12 * Math.sin(t * 1.6 + i), -i * .32);
      if (item.orbit) {
        const { center, radius, start = 0, turns = 1 } = item.orbit;
        const angle = (start + p * turns) * Math.PI * 2;
        obj.position.set((center[0] - 50) * .09 + radius * Math.cos(angle),
          (50 - center[1]) * .067 + radius * .54 * Math.sin(angle), radius * .62 * Math.sin(angle));
      }
      if (item.kind === 'moon' && item.light) {
        obj.material.uniforms.uL.value = new THREE.Vector3(...item.light).normalize();
      }
    });
    fit(camera, [0, 0, 0], 10, 6.1, .12, .06, p);
    const outlines = shapes(snap(npr, scene, camera));
    clear(marks);
    const scale = Math.min(w / (RW * K), h / (RH * K));
    const point = ([x, y]) => [(x - RW * K * .5) * scale + w / 2, (y - RH * K * .5) * scale + h / 2];
    const regions = items.flatMap(({ material, color, obj }) => obj.userData.accent
      ? [{ material, color }, { material: obj.userData.accent, color: obj.userData.accentColor }]
      : obj.userData.land
      ? [{ material, color }, { material: obj.userData.land, color: '#85ac54' }]
      : [{ material, color }]);
    // The GPU region ID can change after a seek. Hatching belongs to
    // the object's position in the authored scene, not its allocation.
    const subjects = [];
    for (const [index, { material, color }] of regions.entries()) {
      const seed = index + 1;
      const shape = outlines[material];
      if (!shape) continue;
      for (const ring of shape.rings) {
        const poly = ring.map(point);
        const xs = poly.map(v => v[0]), ys = poly.map(v => v[1]);
        const x = Math.min(...xs), y = Math.min(...ys);
        subjects.push({ x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y });
        fill(marks, poly, { col: color, seed: seed * 3, gap: 7, w: 10 });
        line(marks, [...poly, poly[0]], { seed: seed * 7, w: 5 });
      }
      for (const ring of shape.dark) fill(marks, ring.map(point), { col: '#314c73', seed });
    }
    for (const { obj, item } of items) {
      if (item.kind !== 'sun') continue;
      const pos = obj.position.clone().project(camera);
      const x = w / 2 + pos.x * RW * K * scale / 2;
      const y = h / 2 - pos.y * RH * K * scale / 2;
      const radius = item.size / 28 * RH * K * scale / (2 * Math.tan(Math.PI / 10) * camera.position.distanceTo(obj.position));
      for (let i = 0; i < 12; i++) {
        const theta = i * Math.PI / 6 + t * .1;
        line(marks, [1.14, 1.45].map(r => [x + r * radius * Math.cos(theta),
          y + r * radius * Math.sin(theta)]), { col: '#e69129', w: 8, seed: i });
      }
    }
    window.__VES_LAYOUT_REPORT__ = { subjects };
    composite.begin();
    composite.crayon(marks.c);
    composite.finish();
  }, dispose() {
    npr.rt.dispose();
    for (const { material, obj } of items) {
      releaseRegion(material);
      if (obj.userData.land) releaseRegion(obj.userData.land);
      if (obj.userData.accent) releaseRegion(obj.userData.accent);
    }
  } };
}
