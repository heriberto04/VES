// Minimal honest layer for VES (own code, MIT): the upstream map-explainer
// demo has no separable engine module beyond its post pass (identical to
// /shared/three-post.js); its terrain code is the demo film itself, built on
// downloaded elevation/bathymetry tiles. This layer provides the generic
// pieces a film needs — a heightfield mesh coloured by elevation, a water
// plane, a glowing route and markers — with geography injected by the
// caller. Real films must inject sourced geographic data (DEM/coastline)
// and credit it; do not present synthetic terrain as a real place.
import * as THREE from 'three';

// height(x, z) in world units over [-w/2, w/2] x [-d/2, d/2]; water at y=0.
export function makeTerrain(o = {}) {
  const w = o.w || 40, d = o.d || 24, segX = o.segX || 220, segZ = o.segZ || 140;
  const height = o.height || (() => 0);
  const ramp = o.ramp || [ // [elevation, colour] hypsometric tint, sea floor -> peaks
    [-3, '#1d3a4a'], [-.4, '#2e5a66'], [0, '#c2b28a'], [.5, '#a98f63'],
    [1.6, '#8a7350'], [3.2, '#6f5b45'], [5, '#9a8d7c'], [7, '#e8e2d4']];
  const cols = ramp.map(([e, c]) => [e, new THREE.Color(c)]);
  const colAt = (h, slope) => {
    let c = cols[cols.length - 1][1].clone();
    for (let i = 0; i < cols.length - 1; i++) {
      const [e0, c0] = cols[i], [e1, c1] = cols[i + 1];
      if (h <= e1) { c = c0.clone().lerp(c1, Math.max(0, (h - e0) / (e1 - e0))); break; }
    }
    if (h > 0) c.lerp(new THREE.Color('#5d5142'), Math.min(.55, slope * .5)); // rock on steep faces
    return c;
  };
  const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
  const hs = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) { hs[i] = height(pos.getX(i), pos.getZ(i)); pos.setY(i, hs[i]); }
  geo.computeVertexNormals();
  const nor = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const c = colAt(hs[i], 1 - nor.getY(i));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .96, metalness: 0 }));
  mesh.receiveShadow = true; mesh.castShadow = true;
  const group = new THREE.Group(); group.add(mesh);
  if (o.water !== false) {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.6, d * 1.6),
      new THREE.MeshPhysicalMaterial({ color: o.waterColor || '#14424f', roughness: .18,
        metalness: 0, transparent: true, opacity: .88 }));
    water.rotation.x = -Math.PI / 2; water.position.y = o.waterLevel ?? 0;
    water.receiveShadow = true; group.add(water);
  }
  return { group, mesh, height, waterLevel: o.waterLevel ?? 0 };
}

// A route that reads at night: bright core tube + soft halo tube.
// pts: [[x, z], ...] draped at height(x, z) + lift; growth 0..1 by length.
export function makeRoute(terrain, pts, o = {}) {
  const lift = o.lift ?? .22, color = o.color || '#ffd9a0';
  const v = pts.map(([x, z]) => new THREE.Vector3(x, Math.max(terrain.height(x, z), terrain.waterLevel ?? 0) + lift, z));
  const curve = new THREE.CatmullRomCurve3(v);
  const group = new THREE.Group();
  const core = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, o.r || .045, 8),
    new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  const halo = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, (o.r || .045) * 3.2, 8),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .16,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  group.add(halo, core);
  const total = core.geometry.index.count;
  return { group, curve,
    setGrowth(u) { const n = Math.floor(total * Math.max(0, Math.min(1, u)));
      core.geometry.setDrawRange(0, n); halo.geometry.setDrawRange(0, n); },
    pointAt(u) { return curve.getPointAt(Math.max(0, Math.min(1, u))); } };
}

export function makeMarker(p, o = {}) {
  const g = new THREE.Group();
  const dot = new THREE.Mesh(new THREE.SphereGeometry(o.r || .09, 20, 14),
    new THREE.MeshBasicMaterial({ color: o.color || '#ffffff', toneMapped: false }));
  const ring = new THREE.Mesh(new THREE.RingGeometry((o.r || .09) * 1.8, (o.r || .09) * 2.15, 40),
    new THREE.MeshBasicMaterial({ color: o.color || '#ffffff', transparent: true, opacity: .8,
      side: THREE.DoubleSide, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -.02;
  g.add(dot, ring); g.position.copy(p);
  return g;
}
