// Tides pilot: three bespoke Crayon World 3D scenes for
// "Why most coasts get two high tides per day", written as scene code
// (a 3D world redrawn in crayon), not generic elements. Each scene is a
// deterministic render(t) over its own beat window; 12 drawings a second.
// Engine: ../vendor (MIT, Crayon World 3D by 2nd1st in Lemo-Opuscar).
import * as THREE from 'three';
import { makeComp } from '../vendor/gl.js';
import * as C from '../vendor/crayon.js';
import { makeNPR, snap, shapes, silhouette, region, mesh, REG, REGM, RW, RH } from '../vendor/npr.js';
import { clamp, lerp, seg, eio, hash } from '../vendor/lib.js';

export const DUR = 12;            // 3 scenes x 4 s
const P = { line: '#2c2f6b', sky: '#8cc3e8', white: '#ffffff', sea: '#2e7fc2', deep: '#2456a6',
  sand: '#e8cf9a', grass: '#6cb24a', olive: '#8a8f3a', lemon: '#f2d43a', earth: '#8a5a35',
  brick: '#c8452f', cream: '#f4c49a', plum: '#8a4f8c', night: '#343a7d' };
const PAPER = [0.957, 0.937, 0.890];

const R = {
  sky: region({ col: P.sky, p: .45, ang: .12, gap: 14, w: 14, ow: 0, cross: 1 }),
  night: region({ col: P.night, p: .8, ang: .2, gap: 12, w: 13, ow: 0, cross: 1 }),
  cloud: region({ col: P.white, p: 0, nofill: 1, ow: 7 }),
  sun: region({ col: P.lemon, p: .9, ang: .5, gap: 8, w: 11, ow: 7, shade: 1 }),
  sea: region({ col: P.sea, p: .72, ang: .06, gap: 11, w: 12, ow: 0, shade: 1 }),
  deep: region({ col: P.deep, p: .8, ang: .1, gap: 10, w: 12, ow: 7, shade: 1 }),
  foam: region({ col: P.white, p: .25, ang: .05, gap: 7, w: 9, ow: 5 }),
  sand: region({ col: P.sand, p: .55, ang: .15, gap: 11, w: 12, ow: 0 }),
  grass: region({ col: P.grass, p: .6, ang: .25, gap: 11, w: 12, ow: 7, shade: 1 }),
  rock: region({ col: P.earth, p: .55, ang: .7, gap: 9, w: 11, ow: 8, shade: 1 }),
  wood: region({ col: P.earth, p: .85, ang: .3, gap: 7, w: 9, ow: 7 }),
  pierWood: region({ col: P.earth, p: .85, ang: .3, gap: 7, w: 9, ow: 7, grp: 'fg' }),
  wallFg: region({ col: P.earth, p: .7, ang: .1, gap: 10, w: 11, ow: 8, grp: 'fg', shade: 1 }),
  markFg: region({ col: P.white, p: .97, ang: 0, gap: 6, w: 8, ow: 5, grp: 'fg' }),
  markHiFg: region({ col: P.lemon, p: .95, ang: 0, gap: 6, w: 9, ow: 6, grp: 'fg' }),
  hull: region({ col: P.brick, p: .88, ang: .5, gap: 8, w: 10, ow: 8, grp: 'fg', shade: 1 }),
  sail: region({ col: P.white, p: .3, ang: 1.2, gap: 9, w: 11, ow: 7, grp: 'fg', shade: 1 }),
  earthSea: region({ col: P.sea, p: .8, ang: .5, gap: 9, w: 11, ow: 8, shade: 1 }),
  land: region({ col: P.grass, p: .85, ang: .7, gap: 8, w: 10, ow: 6, shade: 1 }),
  bulge: region({ col: P.sky, p: .75, ang: .15, gap: 9, w: 11, ow: 7, shade: 1 }),
  moon: region({ col: P.cream, p: .7, ang: .6, gap: 9, w: 11, ow: 8, shade: 1 }),
  crater: region({ col: P.earth, p: .5, ang: .8, gap: 6, w: 8, ow: 5 }),
  wall: region({ col: P.brick, p: .7, ang: .1, gap: 10, w: 11, ow: 8, shade: 1 }),
  mark: region({ col: P.white, p: .35, ang: 0, gap: 6, w: 8, ow: 5 }),
  markHi: region({ col: P.lemon, p: .95, ang: 0, gap: 6, w: 9, ow: 6 }),
  houseWall: region({ col: P.white, p: .3, ang: 1.45, gap: 11, w: 12, ow: 8, shade: 1 }),
  roof: region({ col: P.brick, p: .85, ang: .55, gap: 9, w: 11, ow: 8, shade: 1 }),
};

let comp, N, cam, LY;
const scenes = [];
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
const sph = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h);
function put(parent, m, x, y, z) { m.position.set(x, y, z); parent.add(m); return m; }
function grp(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
function skyDome(scene, reg) { put(scene, mesh(sph(220, 32, 20), reg, THREE.BackSide), 0, 0, -20); }
function clouds(scene, list) {
  const out = [];
  for (const [x, y, z, k] of list) {
    const g = grp(scene, x, y, z); out.push([g, x]);
    for (let i = 0; i < 4; i++) put(g, mesh(sph(k * (1 - .15 * (i % 2))), R.cloud), (i - 1.5) * k * 1.1, (i % 2) * k * .45, 0);
  }
  return out;
}
function boat(parent, s = 1) {
  const g = new THREE.Group(); g.scale.setScalar(s); parent.add(g);
  const hull = put(g, mesh(cyl(.9, .45, 2.6, 4), R.hull), 0, .25, 0);
  hull.rotation.z = Math.PI / 2; hull.rotation.y = Math.PI / 4; hull.scale.set(1, 1, .55);
  put(g, mesh(cyl(.05, .05, 2.6, 8), R.wood), 0, 1.5, 0);
  const sailShape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 2.1), new THREE.Vector2(1.25, .25)]);
  const sail = put(g, mesh(new THREE.ShapeGeometry(sailShape), R.sail, THREE.DoubleSide), .06, .55, 0);
  sail.rotation.y = .25;
  return g;
}

// ── Scene A: dawn coast. Beat: "Twice a day, the sea climbs the shore."
// Low skim over the water toward the pier; the tide visibly rises over
// the rocks and up the pier posts while foam creeps up the sand.
function buildCoast() {
  const scene = new THREE.Scene();
  skyDome(scene, R.sky);
  put(scene, mesh(sph(7), R.sun), -38, 9, -120);
  const cl = clouds(scene, [[-45, 30, -140, 7], [35, 38, -160, 9], [75, 26, -110, 5]]);
  const sea = put(scene, mesh(box(300, .1, 190), R.sea), 0, 0, -70);
  const shore = put(scene, mesh(box(300, .1, 60), R.sand), 0, -.55, 42); shore.rotation.x = .045;
  const dune = put(scene, mesh(sph(1), R.grass), -34, -3.5, 34); dune.scale.set(30, 6, 14);
  const dune2 = put(scene, mesh(sph(1), R.grass), 40, -4, 40); dune2.scale.set(34, 6.5, 15);
  const rocks = [];
  for (let i = 0; i < 9; i++) {
    const x = -16 + i * 3.6 + (hash(i * 3.1) - .5) * 1.6, z = 2 + (hash(i * 7.7) - .5) * 4;
    const r = put(scene, mesh(new THREE.DodecahedronGeometry(.55 + hash(i) * .6, 0), R.rock), x, .1, z);
    r.scale.y = .65; r.rotation.set(hash(i) * 2, hash(i * 2) * 3, 0); rocks.push(r);
  }
  // pier: posts the water climbs, planks, a lamp
  const pier = grp(scene, 5.5, 0, -2); pier.scale.setScalar(1.35);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1])
    put(pier, mesh(cyl(.14, .16, 3.4, 10), R.pierWood), s * 1.1, .6, -i * 3.2);
  put(pier, mesh(box(2.8, .18, 15), R.pierWood), 0, 2.35, -6.4);
  put(pier, mesh(cyl(.07, .07, 2.2, 8), R.pierWood), 1.1, 3.5, -13);
  put(pier, mesh(sph(.32), R.sun), 1.1, 4.75, -13);
  const bt = boat(scene, 1.7); bt.position.set(-5.5, .1, -8); bt.rotation.y = .7;
  const foam = [];
  for (let i = 0; i < 26; i++) {
    const f = put(scene, mesh(sph(.55 + hash(i * 1.3) * .5), R.foam), -26 + i * 2.1, .12, 16 + Math.sin(i * 1.7) * 1.2);
    f.scale.set(1.6, .28, .7); foam.push(f);
  }
  return { scene, pose(t) {
    const u = eio(seg(t, 0, 4));
    sea.position.y = lerp(-.25, .85, u);                       // the tide comes in
    foam.forEach((f, i) => { f.position.z = 16 + Math.sin(i * 1.7) * 1.2 + u * 7 + Math.sin(t * 1.6 + i) * .35;
      f.position.y = sea.position.y + .14; });
    bt.position.y = sea.position.y + .12 + Math.sin(t * 1.9) * .07;
    bt.rotation.z = Math.sin(t * 1.4) * .045;
    cl.forEach(([g, x0]) => { g.position.x = x0 + t * .5; });
    // low skim over the water, gaze rising to the pier lamp
    cam.position.set(lerp(-7, -2.5, u), lerp(1.5, 2.4, u), lerp(13, 6, u));
    cam.lookAt(lerp(1, 5.5, u), lerp(.9, 2.4, u), -6);
  } };
}

// ── Scene B: Earth and Moon. Beat: "The Moon's pull stretches the ocean
// into two bulges — one facing the Moon, one on the far side."
// Camera orbits slowly; bulges grow toward and away from the Moon.
function buildEarthMoon() {
  const scene = new THREE.Scene();
  skyDome(scene, R.night);
  const earth = grp(scene, -3.2, 0, 0);
  put(earth, mesh(sph(3.1, 40, 28), R.earthSea), 0, 0, 0);
  // continents: squashed spheres stuck on the surface
  for (const [la, lo, s] of [[.5, .4, 1.25], [-.4, 1.1, .95], [.9, 2.4, .8], [-.8, 3.4, 1.05], [.2, 4.6, .7], [1.1, 5.5, .6]]) {
    const c = put(earth, mesh(sph(s), R.land),
      Math.cos(la) * Math.sin(lo) * 2.95, Math.sin(la) * 2.95, Math.cos(la) * Math.cos(lo) * 2.95);
    c.scale.set(1, .55, 1); c.lookAt(c.position.clone().multiplyScalar(2).add(earth.position));
  }
  const bulges = [-1, 1].map(s => {
    const b = put(scene, mesh(sph(1, 32, 22), R.bulge), -3.2 + s * 2.4, 0, -.6);
    b.scale.set(2.3, 2.55, 2.55); return b;
  });
  const moon = grp(scene, 8.2, 2.4, -2);
  put(moon, mesh(sph(1.9, 36, 26), R.moon), 0, 0, 0);
  for (const [x, y, r] of [[-.5, .45, .34], [.35, -.2, .26], [.1, .75, .2], [-.2, -.7, .3]]) {
    const c = put(moon, mesh(sph(r), R.crater), x, y, 1.74); c.scale.z = .35;
  }
  const stars = [];
  for (let i = 0; i < 70; i++) stars.push([hash(i * 3.7) * 1920, hash(i * 9.1) * 900, 2 + hash(i * 5.3) * 4]);
  return { scene, stars, pose(t) {
    const u = eio(seg(t, .3, 3.6));
    earth.rotation.y = t * .12;
    bulges.forEach((b, i) => { const s = i ? 1 : -1;
      b.scale.set(lerp(1.2, 2.45, u), lerp(2.95, 2.5, u), lerp(2.95, 2.5, u));
      b.position.x = -3.2 + s * lerp(1.6, 2.75, u); });
    moon.position.y = 2.4 + Math.sin(t * .8) * .18;
    const a = lerp(-.32, .3, eio(seg(t, 0, 4)));
    cam.position.set(Math.sin(a) * 14.5, lerp(2.0, 3.8, u), Math.cos(a) * 14.5);
    cam.lookAt(.6, .3, 0);
  } };
}

// ── Scene C: harbour wall. Beat: "So the harbour fills, empties, and
// fills again — two high tides, every single day."
// Water climbs the painted marks on the wall; the boat rises with it.
function buildHarbour() {
  const scene = new THREE.Scene();
  skyDome(scene, R.sky);
  put(scene, mesh(sph(6), R.sun), 46, 26, -130);
  const cl = clouds(scene, [[-50, 34, -150, 8], [20, 44, -170, 10]]);
  const sea = put(scene, mesh(box(260, .1, 120), R.sea), 0, 0, -34);
  const wall = put(scene, mesh(box(46, 7, 2.2), R.wallFg), 0, 1.2, 6);
  wall.rotation.y = -.06;
  // painted tide marks: white lines, the top one lemon (high tide)
  const marks = [];
  for (let i = 0; i < 5; i++) {
    const m = put(scene, mesh(box(9, .5, .12), i === 4 ? R.markHiFg : R.markFg), -6, .4 + i * .95, 4.3);
    m.rotation.y = -.06; marks.push(m);
  }
  put(scene, mesh(box(46, .5, 7), R.sand), 0, 4.95, 10.5);   // quay top
  for (let i = 0; i < 4; i++) {                               // harbour houses
    const x = -16 + i * 10.5, h = 4.6 + hash(i * 4.2) * 1.6, g = grp(scene, x, 5.2, 16 + (i % 2) * 3);
    put(g, mesh(box(6, h, 5), R.houseWall), 0, h / 2, 0);
    const roof = put(g, mesh(new THREE.CylinderGeometry(1, 1, 6.6, 3, 1), R.roof), 0, h + .8, 0);
    roof.rotation.z = Math.PI / 2; roof.rotation.x = -Math.PI / 2; roof.scale.set(1.25, 1, 3.1);
    put(g, mesh(box(1, 1.1, .1), R.deep), -1.4, h * .55, -2.55);
    put(g, mesh(box(1, 1.1, .1), R.deep), 1.4, h * .55, -2.55);
  }
  const bt = boat(scene, 1.25); bt.position.set(3.5, .1, -2); bt.rotation.y = -.5;
  const foam = [];
  for (let i = 0; i < 20; i++) {
    const f = put(scene, mesh(sph(.5 + hash(i) * .45), R.foam), -20 + i * 2.1, .12, 4.2 + Math.sin(i * 2.1) * .5);
    f.scale.set(1.7, .3, .6); foam.push(f);
  }
  return { scene, pose(t) {
    const u = eio(seg(t, 0, 4));
    sea.position.y = lerp(-.15, 4.05, u);                     // fills to the lemon mark
    foam.forEach((f, i) => { f.position.y = sea.position.y + .13 + Math.sin(t * 2 + i * 1.3) * .04; });
    bt.position.y = sea.position.y + .15 + Math.sin(t * 1.7) * .08;
    bt.rotation.z = Math.sin(t * 1.3) * .05;
    cl.forEach(([g, x0]) => { g.position.x = x0 + t * .45; });
    cam.position.set(lerp(-13, -8, u), lerp(2.4, 6.4, u), lerp(-17, -14, u));   // rising with the water
    cam.lookAt(-2, lerp(1.6, 3.4, u), 6);
  } };
}

export async function init() {
  comp = makeComp(document.getElementById('gl'));
  N = makeNPR();
  cam = new THREE.PerspectiveCamera(52, 16 / 9, .05, 500);
  scenes.push(buildCoast(), buildEarthMoon(), buildHarbour());
  const L = () => C.layer();
  LY = { bg: [L(), L()], ch: [L(), L()], fg: [L(), L()], sil: document.createElement('canvas'), knock: L() };
  LY.sil.width = RW; LY.sil.height = RH;
}

const _v = new THREE.Vector3();
function anc(r) { const m = REGM[r]?.[0]; if (!m) return undefined; m.getWorldPosition(_v).project(cam); return [(_v.x * .5 + .5) * 1920, (.5 - _v.y * .5) * 1080]; }
function openLines(rings) {
  const out = [];
  for (const r of rings) {
    let cur = []; const on = ([x, y]) => x > 3 && x < 1917 && y > 3 && y < 1077;
    for (const p of r) { if (on(p)) cur.push(p); else { if (cur.length > 3) out.push(cur); cur = []; } }
    if (cur.length > 3) out.push(cur);
    if (out.length && r.every(on)) { out.pop(); out.push([...r, r[0]]); }
  }
  return out;
}

export function frame(t) {
  const idx = Math.min(2, Math.floor(t / 4)), local = t - idx * 4;
  const step = Math.floor(t * 12 + 1e-6);
  C.BOIL.step = step; C.BOIL.amp = 0;                        // no boil: hatching sticks
  const S = scenes[idx];
  S.pose(Math.floor(local * 12) / 12);                       // 12 drawings a second
  S.scene.updateMatrixWorld(true);
  const snapS = snap(N, S.scene, cam), SH = shapes(snapS);
  for (const k of ['bg', 'ch', 'fg']) LY[k].forEach(C.clear);
  const order = Object.keys(SH).map(Number).sort((a, b) => SH[b].n - SH[a].n);
  for (const r of order) {
    const g = REG[r], s = SH[r]; if (!g || !s.rings.length) continue;
    const [F, Ln] = LY[g.grp];
    const p = g.p * (1.05 - .25 * s.shade), anchor = anc(r);
    if (!g.nofill) C.fill(F, s.rings, { col: g.col, p, ang: g.ang, gap: g.gap, w: g.w, over: g.over, seed: r * 7.3, anchor, hand: 1, cross: g.cross, crossP: .55 });
    if (s.dark.length) C.fill(F, s.dark, { col: g.col, p: Math.min(1, g.p + .15), ang: g.ang + 1.1, gap: g.gap * .8, w: g.w * .9, over: 3, seed: r * 7.3 + 50, anchor });
    if (g.ow) openLines(s.rings).forEach((l, i) => C.line(Ln, l, { col: P.line, w: g.ow, p: .92, seed: r * 13 + i, closed: false, taper: .08 }));
  }
  if (S.stars) for (const [x, y, r] of S.stars)               // tiny things are 2D doodles
    C.dab(LY.bg[1], x, y, r, { col: P.cream, p: .9, seed: x, gap: 3, w: 4 });
  comp.paperCam(0, 0, 1);
  comp.begin(PAPER, [0, 0]);
  const knock = regs => { const g = LY.knock.g; C.clear(LY.knock); g.imageSmoothingEnabled = true;
    g.drawImage(silhouette(snapS, regs, LY.sil), 0, 0, 1920, 1080); comp.knock(LY.knock.c, PAPER, [0, 0]); };
  const grpRegs = k => new Set(REG.filter(g => g && g.grp === k).map(g => g.id));
  comp.crayon(LY.bg[0].c, { goff: [0, 0] }); comp.crayon(LY.bg[1].c, { goff: [0, 0] });
  knock(grpRegs('ch')); comp.crayon(LY.ch[0].c, { goff: [0, 0] }); comp.crayon(LY.ch[1].c, { goff: [0, 0] });
  knock(grpRegs('fg')); comp.crayon(LY.fg[0].c, { goff: [0, 0] }); comp.crayon(LY.fg[1].c, { goff: [0, 0] });
  comp.finish({ vig: .28, emb: .55, poff: [0, 0] });
}
