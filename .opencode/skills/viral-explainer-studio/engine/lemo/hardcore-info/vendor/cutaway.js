// Minimal honest layer for VES (own code, MIT): the upstream hardcore-info
// demo has no separable module — everything lives in its demo film (a phone,
// traced by normal/depth edge detection). This layer provides the generic
// grammar: an exploded stack of thin layers with ink edge lines, small
// internal detail, and leader-line labels, with the object injected by the
// caller. It is not the upstream edge-tracing renderer; say so if asked.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// layers: [{name, sub, w, d, h, color, accent, detail:'chips'|'battery'|'screen'|null}]
// Exploded along +Y by `explode` (0 assembled .. 1 fully separated).
export function makeLayers(layers, o = {}) {
  const gap = o.gap ?? 1.15, group = new THREE.Group(), items = [];
  let y = 0;
  layers.forEach((L, i) => {
    const g = new THREE.Group();
    const geo = new RoundedBoxGeometry(L.w, L.h, L.d, 3, Math.min(.16, L.h * .45));
    const mat = new THREE.MeshStandardMaterial({ color: L.color || '#f4f4f2',
      roughness: L.roughness ?? .55, metalness: L.metalness ?? .08,
      transparent: !!L.opacity, opacity: L.opacity ?? 1 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 24),
      new THREE.LineBasicMaterial({ color: o.ink || '#3a3d42', transparent: true, opacity: .55 }));
    g.add(edges);
    if (L.detail === 'chips') {
      const chipMat = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: .4 });
      const gold = new THREE.MeshStandardMaterial({ color: '#c8a456', roughness: .35, metalness: .8 });
      const spots = [[-1.5, -.7, 1.5, 1.5], [.4, .5, 1.1, 1.1], [1.7, -.9, .8, .8], [-.6, 1.1, 1.9, .55], [1.9, 1.0, .6, .6]];
      for (const [x, z, w, d] of spots) {
        const chip = new THREE.Mesh(new RoundedBoxGeometry(w, .16, d, 2, .04), chipMat);
        chip.position.set(x, L.h / 2 + .08, z); chip.castShadow = true; g.add(chip);
      }
      for (let k = 0; k < 26; k++) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(.16, .03, .1), gold);
        pad.position.set(-L.w / 2 + .5 + (k % 13) * (L.w - 1) / 12, L.h / 2 + .02, k < 13 ? -L.d / 2 + .35 : L.d / 2 - .35);
        g.add(pad);
      }
    }
    if (L.detail === 'battery') {
      const cell = new THREE.Mesh(new RoundedBoxGeometry(L.w * .72, L.h * .7, L.d * .8, 2, .08),
        new THREE.MeshStandardMaterial({ color: L.accent || '#e4572e', roughness: .5 }));
      cell.position.y = L.h * .18; g.add(cell);
    }
    if (L.detail === 'screen') {
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(L.w * .92, L.d * .9),
        new THREE.MeshStandardMaterial({ color: '#10141c', roughness: .15, metalness: .3 }));
      glass.rotation.x = -Math.PI / 2; glass.position.y = L.h / 2 + .012; g.add(glass);
    }
    const baseY = y + L.h / 2; y += L.h + .06;
    g.position.y = baseY;
    group.add(g);
    items.push({ ...L, group: g, baseY, index: i,
      anchor: new THREE.Vector3(L.w / 2, 0, 0) });
  });
  const total = y;
  function setExplode(u) {
    for (const it of items) it.group.position.y = it.baseY + u * gap * (it.index - (items.length - 1) / 2);
  }
  setExplode(o.explode ?? 1);
  return { group, items, setExplode, totalHeight: total + gap * (items.length - 1) };
}

// Leader-line labels on a 2D overlay: items from makeLayers + project fn.
export function drawLabels(g, items, project, o = {}) {
  const ink = o.ink || '#2b2e33', x = o.x ?? 1430;
  g.save();
  items.forEach((it, i) => {
    const p = project(it);
    if (!p) return;
    const ly = o.y0 ?? 250, step = o.step ?? 118, ty = ly + i * step;
    g.strokeStyle = 'rgba(43,46,51,.45)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(x - 18, ty - 8); g.stroke();
    g.fillStyle = it.accent || '#c0392b';
    g.beginPath(); g.arc(p[0], p[1], 4.5, 0, 7); g.fill();
    g.fillStyle = ink; g.font = '600 27px Inter, sans-serif'; g.textAlign = 'left';
    g.fillText(it.name, x, ty);
    if (it.sub) { g.fillStyle = 'rgba(43,46,51,.62)'; g.font = '400 21px Inter, sans-serif';
      g.fillText(it.sub, x, ty + 30); }
  });
  g.restore();
}
