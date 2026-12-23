// VES film test scene (original): night harbor dock, pixel houses/chars, DOF+bloom post.
import * as THREE from 'three';
import { mats, house, crate, barrel, fire, ridge, box, windowQuad } from '/vendor/kit.js';
import { sky, stars, sea, flick } from '/vendor/fx.js';
import { makeChar } from '/vendor/chars.js';
import { ground, cobbles } from '/vendor/px.js';
import { mat } from '/vendor/kit.js';
import { makePost } from '/vendor/post_ts.js';
export const DUR = 5;
const gl = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: false, preserveDrawingBuffer: true });
renderer.setSize(1920, 1080, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.4;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#0d1626', .028);
const camera = new THREE.PerspectiveCamera(38, 1920/1080, .1, 900);
const sk = sky({}); scene.add(sk.mesh);
const st = stars(700, 3, {}); scene.add(st);
const seaM = sea(400, {}); seaM.mesh.position.y = -.55; scene.add(seaM.mesh);
scene.add(new THREE.HemisphereLight('#46679c', '#241a10', 1.35));
const moon = new THREE.DirectionalLight('#a9c4ff', 1.7); moon.position.set(-18, 26, -12); moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048); moon.shadow.camera.left=-22; moon.shadow.camera.right=22; moon.shadow.camera.top=22; moon.shadow.camera.bottom=-22;
scene.add(moon);
const M = mats();
const dock = box(16, .5, 7, M.plank); dock.position.set(0, -.5, 2.5); scene.add(dock);
const shore = box(60, .4, 16, mat(ground(192, 96, { seed: 5 }))); shore.position.set(0, -.42, -9); scene.add(shore);
const h1 = house({ w: 5.2, d: 4.4, h: 3.4 }); h1.position.set(-6.4, 0, -6.5); h1.rotation.y = .18; scene.add(h1);
const h2 = house({ w: 4.2, d: 3.8, h: 2.9, wall:'wall2', roof:'roof2' }); h2.position.set(5.6, 0, -7.4); h2.rotation.y = -.24; scene.add(h2);
const h3 = house({ w: 3.4, d: 3.2, h: 2.5, wall:'wall3', roof:'roof3' }); h3.position.set(.4, 0, -10.5); scene.add(h3);
for (const [x,y,z,ry] of [[-6.2,1.7,-4.2,.18],[5.4,1.5,-5.4,-.24],[.4,1.4,-8.8,0]]) { const w = windowQuad(1,1.3); w.position.set(x,y,z); w.rotation.y = ry; scene.add(w); }
for (const [x,z,s] of [[-3.4,1.4,.9],[-2.5,1.2,.7],[3.8,1.6,.85],[4.6,3.4,.65]]) { const c = crate(s); c.position.set(x,0,z); c.rotation.y = x; scene.add(c); }
for (const [x,z] of [[2.9,1.1],[-4.4,3.2]]) { const b = barrel(.36,.95); b.position.set(x,0,z); scene.add(b); }
const fires = [];
for (const [x,z] of [[-1.6,2.2],[2.2,3.6]]) {
  const f = fire(1.15, {}); f.position.set(x, .35, z); scene.add(f); fires.push(f);
  const pl = new THREE.PointLight('#ff9a3c', 26, 13, 1.8); pl.position.set(x, 1.2, z); scene.add(pl); fires.push(pl);
  const post = box(.16, .8, .16, M.beam); post.position.set(x, 0, z); scene.add(post);
}
const r1 = ridge(160, 26, '#16233c', 4, {}); r1.position.set(0, 0, -70); scene.add(r1);
const r2 = ridge(200, 38, '#0e1830', 9, {}); r2.position.set(-30, 0, -110); scene.add(r2);
const wren = makeChar('wren'); wren.root.position.set(-.7, 0, 2.6); scene.add(wren.root);
const keep = makeChar('keep'); keep.root.position.set(1.15, 0, 2.9); scene.add(keep.root);
const post = makePost(renderer, scene, camera, 1920, 1080, { ssaa: 1, ao: true });
if (post.dof?.uniforms) { /* focus set per-frame below if exposed */ }
export function frame(t) {
  camera.position.set(Math.sin(t*.22)*1.8, 4.7 + Math.sin(t*.16)*.4, 12.8);
  camera.lookAt(0, 1.1, -1);
  st.material.uniforms.t.value = t;
  seaM.u.t.value = t; seaM.u.camPos.value.copy(camera.position);
  wren.frame(Math.floor(t*4)%2 ? 'w1' : 'w3'); keep.frame(Math.floor(t*2)%2 ? 'idle1' : 'wave0');
  wren.face(camera); keep.face(camera, true);
  wren.root.position.y = Math.abs(Math.sin(t*4))*.05;
  fires.forEach((f,i)=>{ if (f.isPointLight) f.intensity = 26 * flick(t, i*3); });
  post.dof.focus = 11.5; post.dof.aper = 240; post.dof.maxCoc = 17;
  post.composer.render();
}
