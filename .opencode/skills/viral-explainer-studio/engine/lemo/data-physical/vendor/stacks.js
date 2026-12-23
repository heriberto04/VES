// Adapted from Lemo-Opuscar by Lemomo (LemoLab) data-physical demo set.js — MIT;
// see engine/LEMO-OPUSCAR-MIT.txt. Changes: the demo's fixed solar/wind series,
// timeline and Poly Haven HDR/textures are removed; data is injected by the
// caller, materials/lighting/disc/instanced sheets follow the demo, and the
// walnut is a procedural canvas grain (no external assets, no network);
// acrylic uses opacity instead of transmission (same milky read, far cheaper).
// One sheet = unitPerSheet of the caller's unit; every brassEvery-th sheet is
// brass, so stacks stay comparable. Real films must inject sourced data.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, seg, eo, hash, lerp } from '/shared/lib.js';

export const DISC_R = 3.35, DISC_H = .11, SHEET_T = .0125, SHEET_W = .5, SHEET_D = .42;

export function buildStacks(scene, renderer, o = {}) {
  const labels = o.labels || [];
  const series = o.series || [];               // [{name, material:'alu'|'acrylic', values:[...]}]
  const unit = o.unitPerSheet || 10, brassEvery = o.brassEvery || 10;
  const N = labels.length;
  if (renderer) {
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
    scene.environmentIntensity = .75;
  }
  const key = new THREE.DirectionalLight('#fff1dc', 3.1);
  key.position.set(-6.2, 4.4, 1.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: .5, far: 20 });
  key.shadow.bias = -.00012; key.shadow.normalBias = .004; key.shadow.radius = 3;
  const rim = new THREE.DirectionalLight('#b9d2ff', 2.1); rim.position.set(5.5, 3.2, -5.5);
  const rim2 = new THREE.DirectionalLight('#c6dbff', 1.2); rim2.position.set(4.5, 2.6, 6.0);
  const topL = new THREE.DirectionalLight('#eef2f8', .5); topL.position.set(1.5, 8, 3);
  scene.add(key, key.target, rim, rim2, topL);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120),
    new THREE.MeshStandardMaterial({ color: o.floor || '#bfb8ad', roughness: .94 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // procedural walnut grain (canvas): long streaks, no external texture
  const wc = document.createElement('canvas'); wc.width = wc.height = 1024;
  const wg = wc.getContext('2d');
  wg.fillStyle = '#8a6a50'; wg.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 900; i++) {
    const y = hash(i * 1.7) * 1024, a = .04 + hash(i * 3.1) * .12;
    wg.strokeStyle = hash(i) > .5 ? `rgba(60,38,22,${a})` : `rgba(214,178,140,${a})`;
    wg.lineWidth = .6 + hash(i * 5.3) * 2.4; wg.beginPath();
    for (let x = 0; x <= 1024; x += 64) wg.lineTo(x, y + Math.sin(x / 180 + i) * 6);
    wg.stroke();
  }
  const wTex = new THREE.CanvasTexture(wc);
  wTex.wrapS = wTex.wrapT = THREE.RepeatWrapping; wTex.repeat.set(1.6, 1.6);
  wTex.colorSpace = THREE.SRGBColorSpace; wTex.anisotropy = 8;
  const walnut = new THREE.MeshStandardMaterial({ map: wTex, roughness: .82, color: '#b99a7e' });
  const walnutSide = walnut.clone(); walnutSide.map = wTex.clone();
  walnutSide.map.repeat.set(8, .25); walnutSide.map.needsUpdate = true;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(DISC_R, DISC_R, DISC_H, 160, 1),
    [walnutSide, walnut, walnut]);
  disc.position.y = DISC_H / 2; disc.castShadow = disc.receiveShadow = true; scene.add(disc);
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(DISC_R, .006, 8, 220),
    new THREE.MeshStandardMaterial({ color: '#d8d8d6', metalness: 1, roughness: .25 }));
  rimRing.rotation.x = Math.PI / 2; rimRing.position.y = DISC_H; scene.add(rimRing);

  // spiral layout: one pair of stacks per label, two rings (outer/inner series)
  const step = N > 1 ? Math.min(.4817, 5.3 / (N - 1)) : 0;
  const th = i => .70 - (N - 1 - i) * step;
  const radius = (si, i) => 2.25 + .03 * i - si * .6;
  const stacks = [];
  labels.forEach((label, i) => {
    series.forEach((s, si) => {
      const v = s.values[i] ?? 0, a = th(i), r = radius(si, i);
      stacks.push({ label, i, si, name: s.name, material: s.material || (si ? 'acrylic' : 'alu'),
        value: v, n: Math.max(0, Math.round(v / unit)), a, r, x: r * Math.sin(a), z: r * Math.cos(a) });
    });
  });
  const topY = st => DISC_H + st.n * SHEET_T;

  // dial inlay: tick ring, spiral tracks, labels
  {
    const C = 2048, c = document.createElement('canvas'); c.width = c.height = C;
    const x = c.getContext('2d'), px = v => (v / DISC_R + 1) / 2 * C;
    x.strokeStyle = x.fillStyle = '#fff';
    for (let a = 0; a < 180; a++) {
      const ang = a / 180 * Math.PI * 2, r0 = DISC_R - .07, r1 = DISC_R - (a % 15 === 0 ? .2 : .12);
      x.lineWidth = a % 15 === 0 ? 5 : 2.5; x.beginPath();
      x.moveTo(px(r0 * Math.sin(ang)), px(r0 * Math.cos(ang)));
      x.lineTo(px(r1 * Math.sin(ang)), px(r1 * Math.cos(ang))); x.stroke();
    }
    x.lineWidth = 3; x.beginPath(); x.arc(C / 2, C / 2, (DISC_R - .26) / DISC_R * C / 2, 0, Math.PI * 2); x.stroke();
    series.forEach((s, si) => {
      x.lineWidth = 3; x.setLineDash(si ? [4, 12] : [16, 14]); x.beginPath();
      for (let q = 0; q <= 240; q++) {
        const f = q / 240 * Math.max(1, N - 1), a = th(f), r = radius(si, f);
        const X = px(r * Math.sin(a)), Z = px(r * Math.cos(a));
        q ? x.lineTo(X, Z) : x.moveTo(X, Z);
      }
      x.stroke();
    });
    x.setLineDash([]);
    x.font = `500 ${Math.round(.15 / DISC_R * C / 2)}px monospace`;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    labels.forEach((label, i) => {
      const a = th(i), rr = radius(0, i) + SHEET_D / 2 + .2;
      x.save(); x.translate(px(rr * Math.sin(a)), px(rr * Math.cos(a))); x.rotate(-a);
      x.fillText(String(label), 0, 0); x.restore();
    });
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    const inlay = new THREE.Mesh(new THREE.CircleGeometry(DISC_R, 160),
      new THREE.MeshStandardMaterial({ color: '#efe4cf', alphaMap: t, transparent: true, roughness: .55,
        polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
    inlay.rotation.x = -Math.PI / 2; inlay.position.y = DISC_H + .0005;
    inlay.receiveShadow = true; scene.add(inlay);
  }

  // sheets (instanced; position is a pure function of progress u)
  const sheets = [];
  for (const st of stacks) for (let k = 0; k < st.n; k++) sheets.push({ st, k,
    brass: (k + 1) % brassEvery === 0,
    jt: (hash(st.i * 1000 + k + st.si * 500) - .5) * .007,
    jr: (hash(st.i * 1000 + k + .5) - .5) * .007,
    ja: (hash(st.i * 777 + k * 3.1 + st.si * 9) - .5) * .016,
    shade: .9 + hash(st.i * 91 + k * 1.7 + st.si) * .14 });
  const geo = new THREE.BoxGeometry(SHEET_W, SHEET_T * .985, SHEET_D);
  const mats = {
    alu: new THREE.MeshStandardMaterial({ color: '#c8ccd1', metalness: 1, roughness: .27 }),
    brass: new THREE.MeshStandardMaterial({ color: '#d2b07a', metalness: 1, roughness: .27 }),
    acrylic: new THREE.MeshPhysicalMaterial({ color: '#9fd3d6', roughness: .22, metalness: 0,
      clearcoat: 1, clearcoatRoughness: .06, transparent: true, opacity: .62, specularIntensity: 1 }),
  };
  const groups = { alu: [], brass: [], acrylic: [] };
  for (const sh of sheets) { sh.g = sh.brass ? 'brass' : sh.st.material; sh.idx = groups[sh.g].length; groups[sh.g].push(sh); }
  const meshes = {};
  for (const gname of Object.keys(groups)) {
    if (!groups[gname].length) continue;
    const m = new THREE.InstancedMesh(geo, mats[gname], groups[gname].length);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    for (const sh of groups[gname]) {
      const v = gname === 'acrylic' ? .97 + (sh.shade - .97) * .3 : sh.shade;
      m.setColorAt(sh.idx, new THREE.Color(v, v, v));
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    scene.add(m); meshes[gname] = m;
  }
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(),
        P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Vector3(0, 0, 0);
  // u: 0..1 build progress; stacks build label by label, sheets riffle in
  function update(u) {
    for (const sh of sheets) {
      const { st, k } = sh;
      const start = N > 1 ? (st.i / N) * .82 : 0, local = seg(u, start, start + .18);
      const land = st.n ? Math.pow((k + 1) / st.n, .85) : 1;
      if (local < land - .12) { M4.compose(P.set(0, -5, 0), Q.identity(), ZERO); }
      else {
        const f = eo(seg(local, land - .12, land));
        const y = DISC_H + SHEET_T * (k + .5) + .12 * (1 - f);
        const tx = Math.cos(st.a), tz = -Math.sin(st.a), rx = Math.sin(st.a), rz = Math.cos(st.a);
        P.set(st.x + tx * sh.jt + rx * sh.jr, y, st.z + tz * sh.jt + rz * sh.jr);
        Q.setFromEuler(E.set(0, st.a + sh.ja, 0, 'YXZ')); M4.compose(P, Q, ONE);
      }
      meshes[sh.g].setMatrixAt(sh.idx, M4);
    }
    for (const gname in meshes) meshes[gname].instanceMatrix.needsUpdate = true;
  }
  update(1);
  return { update, stacks, topY, key, rim, unitPerSheet: unit, brassEvery,
           landed: (st, u) => Math.round(st.n * clamp(seg(u, (st.i / Math.max(1, N)) * .82, (st.i / Math.max(1, N)) * .82 + .18))) };
}
