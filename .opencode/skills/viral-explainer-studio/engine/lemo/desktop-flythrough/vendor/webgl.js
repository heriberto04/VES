import { makeWorld, card } from './world.js';
import { cardBase, txt } from './cards.js';
import { fit, surface } from '/shared/webgl-film.js';

export function build({ w, h, model, shot }) {
  const world = makeWorld({ offscreen: true });
  const { scene, camera, renderer } = world;
  renderer.toneMappingExposure = .68;
  world.sun.intensity = 2.1;
  const cards = model.cards || model.elements;
  if (!cards?.length) throw new Error('Desktop Flythrough needs cards');
  const windows = cards.map((item, i) => {
    const cv = surface(720, 440);
    const g = cv.getContext('2d');
    cardBase(g, cv.width, cv.height, item.label || item.kind, item.subtitle || '');
    const content = item.lines || [item.text || item.label || model.note || ''];
    content.forEach((line, j) => txt(g, line, 46, 182 + j * 49, { size: 35, wt: 650 }));
    const panel = card(world, cv, .66, .4, .02);
    const [x, y] = item.at || [50, 50];
    panel.position.set((x - 50) * .019, .02 * i, (y - 50) * .018);
    panel.rotation.y = (i % 2 ? 1 : -1) * .04;
    scene.add(panel);
    return panel;
  });
  return { ...world, frame(t, p) {
    windows.forEach((panel, i) => {
      panel.position.y = i * .02 + .055 * Math.sin(p * Math.PI + i * .7);
    });
    fit(camera, [0, 0, .12], 2.15, 1.64, .32, .9, p, shot);
    renderer.render(scene, camera);
  } };
}
