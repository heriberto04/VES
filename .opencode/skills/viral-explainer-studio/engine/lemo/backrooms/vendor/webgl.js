import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { studio, surface } from '/shared/webgl-film.js';
import { VHS } from './vhs.js';
import { drawOSD } from './osd.js';
import { buildWorld, buildProps, updateLights } from './world.js';

export function build({ w, h, model }) {
  const world = studio(w, h, '#161911');
  const { scene, camera, renderer } = world;
  buildWorld(scene);
  buildProps(scene);
  const tape = surface(720, 540);
  const osd = new THREE.CanvasTexture(tape);
  const composer = new EffectComposer(renderer);
  const pass = new ShaderPass(VHS);
  pass.uniforms.res.value = [w, h];
  pass.uniforms.tOSD.value = osd;
  pass.uniforms.expo.value = 1.4;
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(pass);
  camera.aspect = w > h ? 4 / 3 : w / h;
  camera.fov = h > w ? 78 : 65;
  camera.updateProjectionMatrix();
  const path = model.path;
  if (!path || path.length !== 2 || !path.every(v => v.length === 3 && v.every(Number.isFinite))) {
    throw new Error('Specify both endpoints of the camera path in model.path.');
  }
  return { ...world, frame(t, p) {
    const start = path[0], end = path[1];
    const coord = i => start[i] + (end[i] - start[i]) * p;
    camera.position.set(coord(0) + .032 * Math.sin(t * 2.6), coord(1) + .02 * Math.sin(t * 5.2), coord(2));
    const target = model.lookAt || [.18 + .2 * Math.sin(t * .6), 1.46, coord(2) - 7];
    camera.lookAt(...target);
    camera.rotateZ(.007 * Math.sin(t * 2.2));
    updateLights(t);
    drawOSD(tape, { rec: true, bat: 4, counter: t.toFixed(2) });
    osd.needsUpdate = true;
    pass.uniforms.frame.value = Math.floor(t * 24);
    composer.render();
  }, dispose() { osd.dispose(); composer.dispose(); } };
}
