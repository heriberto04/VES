import * as THREE from 'three';
import { coverCanvases, makeBook, BW, BD, PG } from './book.js';
import { pine, hill, boat, flower, mushHouse, moon, cloud, star } from './art.js';
import { cutMesh } from './cutmesh.js';
import { studio, fit, floor } from '/shared/webgl-film.js';
import { ss } from '/shared/lib.js';

import { requireElements } from '/shared/webgl-film.js';

export function validateModel(model) {
  requireElements(model, ['castle', 'tree', 'sun', 'boat', 'flower', 'house', 'moon', 'cloud', 'star']);
}

export function build({ w, h, model, scene: beat, shot }) {
  const world = studio(w, h, '#f0e9dc');
  const { scene, renderer, camera } = world;
  floor(scene, 6, '#e4d4b9', -.001);
  const words = (beat.title || '').split(' ');
  const cover = coverCanvases((g, x, y, a, b) => {
    g.fillStyle = '#dbb15c';
    g.beginPath();
    g.arc(x + a / 2, y + b / 2, a * .37, 0, Math.PI * 2);
    g.fill();
  }, [words[0], words.slice(1).join(' '), '', model.note || '']);
  const book = makeBook(cover);
  scene.add(book.root);
  const ridge = cutMesh(hill(.41, .095, '#557e7f', '#31535d', 8));
  ridge.position.set(0, 0, .055);
  book.stage.add(ridge);
  const items = (model.elements || []).map((item, i) => {
    const size = .09 + (item.size || 30) * .002;
    const cuts = {
      tree: () => pine(size, '#4a875b', '#215a47', i + 1),
      boat: () => boat(size),
      flower: () => flower(size, item.color || '#ec7860', i + 1),
      house: () => mushHouse(size),
      moon: () => moon(size * .36),
      cloud: () => cloud(size, i + 1),
      star: () => star(size * .36, item.color),
    };
    const obj = cuts[item.kind] ? cutMesh(cuts[item.kind]()) : new THREE.Group();
    if (item.kind === 'sun') {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(size * .32, 48),
        new THREE.MeshBasicMaterial({ color: '#efba41', side: THREE.DoubleSide }));
      disc.position.y = size * .75;
      obj.add(disc);
    } else if (item.kind === 'castle') {
      const color = new THREE.MeshStandardMaterial({ color: '#df9959', roughness: .9 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(.115, size * .55, .035), color);
      body.position.y = size * .275;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(.035, size * .8, .04), color);
      tower.position.set(-.052, size * .4, 0);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(.029, size * .22, 4),
        new THREE.MeshStandardMaterial({ color: '#a74445' }));
      roof.position.set(-.052, size * .91, 0);
      obj.add(body, tower, roof);
    }
    obj.position.set((item.at[0] / 100 - .5) * BW * .75, .001, BD * (.24 + item.at[1] / 240));
    if (['moon', 'cloud', 'star'].includes(item.kind)) obj.position.y += size * .65;
    book.stage.add(obj);
    return obj;
  });
  return { ...world, frame(t, p) {
    const open = ss(Math.min(1, p / .5));
    book.setOpen(open * Math.PI / 2);
    ridge.rotation.x = (1 - open) * 1.55;
    items.forEach((obj, i) => { obj.rotation.x = (1 - ss(p * 1.6 - i * .12)) * 1.55; });
    fit(camera, [0, PG + .11, BD * .38], .64, .68, .23, .69, p, shot);
    renderer.render(scene, camera);
  } };
}
