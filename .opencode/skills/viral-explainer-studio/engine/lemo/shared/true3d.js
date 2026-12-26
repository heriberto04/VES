/* VESTrue3D — true WebGL 3D for the technical styles (teardown,
   hardcore-info / line-art cutaway, assembly-line-diagram).
   Replaces the software painter-sorted tech3d.js for these styles:
   Heriberto rejected that render (watch anatomy wrong — hands under
   the dial, crystal as a ghost sphere — and parts that read as flat
   plates, not full 3D elements). This engine builds real volumetric
   geometry with the vendored Three.js r170 (shared/three-classic.js,
   window.THREE): extruded/lathe/tube meshes with thickness, PBR
   materials, directional shadows, perspective camera, layers
   exploded along one real axis. Labels/leaders stay a 2D overlay
   projected from 3D anchors so text stays crisp and measurable.
   Deterministic: everything is a function of (t, p) only.
   Unknown component kinds THROW — a technical style never silently
   substitutes a generic housing or flat plate for a named part;
   lemo_contracts.py bounces unknown kinds before render. */
(() => {
  'use strict';
  const clamp = v => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
  const easeInOut = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const TAU = Math.PI * 2;
  const hash = str => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };
  const compressCue = cue => cue == null ? null
    : clamp(cue) <= .7 ? clamp(cue) * .94 : .658 + (clamp(cue) - .7) * .53;
  function wrapText(ctx, text, maxW, maxLines) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = []; let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines.slice(0, maxLines || 2);
  }
  function three() {
    const T = (typeof window !== 'undefined' && window.THREE) ||
      (typeof globalThis !== 'undefined' && globalThis.THREE);
    if (!T || !T.WebGLRenderer)
      throw new Error('VESTrue3D requires vendored Three.js ' +
        '(shared/three-classic.js) loaded before shared/true3d.js');
    return T;
  }

  /* ---- materials --------------------------------------------------- */
  const PALETTES = {
    teardown: { steel: 0xb8bec7, steelDark: 0x6d747e, graphite: 0x2b2f36,
      black: 0x17191d, white: 0xf2f0e9, accent: 0xff6b3d, soft: 0x8fb8c9,
      gold: 0xd9a84e, brass: 0xc9a35f, copper: 0xc97e4a, ruby: 0xc41230,
      green: 0x1e6b45, blue: 0x3a6ea5, red: 0xc93a2e, cream: 0xf6efdd,
      leather: 0x5a4030, rubber: 0x22242a },
    hardcore: { steel: 0xd8d8d2, steelDark: 0x9a9a94, graphite: 0x4a4a49,
      black: 0x2a2a29, white: 0xf6f5f0, accent: 0xff4d1a, soft: 0xbcbcb8,
      gold: 0xcac4b2, brass: 0xb8b2a2, copper: 0xa8a294, ruby: 0xff4d1a,
      green: 0xd8d8d2, blue: 0xc4c4c0, red: 0xff4d1a, cream: 0xf6f5f0,
      leather: 0x8a8578, rubber: 0x3a3a39 },
    assembly: { steel: 0xb8bec7, steelDark: 0x6d747e, graphite: 0x2b2f36,
      black: 0x17191d, white: 0xfbf7ee, accent: 0xe04a2f, soft: 0x2e8d87,
      gold: 0xf3b23a, brass: 0xc9a35f, copper: 0xc97e4a, ruby: 0xc41230,
      green: 0x57a773, blue: 0x3a6ea5, red: 0xe04a2f, cream: 0xf2ece0,
      leather: 0x5a4030, rubber: 0x22242a },
  };
  function makeMaterials(T, mode) {
    const P = PALETTES[mode] || PALETTES.teardown;
    const std = (color, rough, metal, extra) => new T.MeshStandardMaterial(
      Object.assign({ color, roughness: rough, metalness: metal }, extra || {}));
    const M = {
      steel: std(P.steel, .32, .9), steelDark: std(P.steelDark, .42, .85),
      brushed: std(P.steel, .48, .88), graphite: std(P.graphite, .55, .35),
      black: std(P.black, .5, .25), white: std(P.white, .42, .05),
      accent: std(P.accent, .38, .25, { emissive: P.accent, emissiveIntensity: .12 }),
      soft: std(P.soft, .45, .3), gold: std(P.gold, .28, .95),
      brass: std(P.brass, .36, .92), copper: std(P.copper, .34, .92),
      ruby: std(P.ruby, .18, .1, { emissive: P.ruby, emissiveIntensity: .35 }),
      green: std(P.green, .6, .08), blue: std(P.blue, .45, .3),
      red: std(P.red, .42, .2), cream: std(P.cream, .55, .02),
      leather: std(P.leather, .82, 0), rubber: std(P.rubber, .9, 0),
      plastic: std(mode === 'hardcore' ? P.white : 0xe8e6df, .38, .04),
      plasticDark: std(P.graphite, .42, .1),
      glass: new T.MeshPhysicalMaterial({ color: 0xcfe4ee, roughness: .06,
        metalness: 0, transparent: true, opacity: mode === 'hardcore' ? .22 : .1,
        clearcoat: 1, clearcoatRoughness: .08, side: T.DoubleSide,
        depthWrite: false }),
      screen: std(0x10151f, .16, .4, { emissive: 0x1d3a5f, emissiveIntensity: .55 }),
      glow: std(P.accent, .3, 0, { emissive: P.accent, emissiveIntensity: 1.6 }),
      filament: std(0xffc46b, .3, 0, { emissive: 0xffa63d, emissiveIntensity: 2.4 }),
    };
    M.P = P; M.mode = mode;
    return M;
  }

  /* ---- geometry helpers (all real solids) -------------------------- */
  function mesh(T, geo, mat, x, y, z, rx, ry, rz) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.rotation.set(rx || 0, ry || 0, rz || 0);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  const box = (T, w, h, d, mat, x, y, z, rx, ry, rz) =>
    mesh(T, new T.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  /* cylinder whose axis is Z (disc facing camera) */
  const disc = (T, r, thick, mat, x, y, z, seg) =>
    mesh(T, new T.CylinderGeometry(r, r, thick, seg || 64), mat, x, y, z, Math.PI / 2);
  const cylY = (T, r, h, mat, x, y, z, seg) =>
    mesh(T, new T.CylinderGeometry(r, r, h, seg || 48), mat, x, y, z);
  const cylX = (T, r, len, mat, x, y, z, seg) =>
    mesh(T, new T.CylinderGeometry(r, r, len, seg || 40), mat, x, y, z, 0, 0, Math.PI / 2);
  const torusZ = (T, R, r, mat, x, y, z, arc) =>
    mesh(T, new T.TorusGeometry(R, r, 20, 72, arc || TAU), mat, x, y, z);
  const sphere = (T, r, mat, x, y, z, sx, sy, sz) => {
    const m = mesh(T, new T.SphereGeometry(r, 48, 32), mat, x, y, z);
    m.scale.set(sx || 1, sy || 1, sz || 1); return m;
  };
  function roundedRectShape(T, w, h, r) {
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  /* rounded plate in XY, extruded thickness along Z with bevel */
  function plate(T, w, h, thick, r, mat, x, y, z, rx, ry, rz) {
    const geo = new T.ExtrudeGeometry(roundedRectShape(T, w, h, r),
      { depth: Math.max(.01, thick - .04), bevelEnabled: true,
        bevelThickness: .02, bevelSize: .02, bevelSegments: 2, curveSegments: 24 });
    geo.translate(0, 0, -thick / 2);
    return mesh(T, geo, mat, x, y, z, rx, ry, rz);
  }
  function ringGeo(T, rOut, rIn, thick) {
    const s = new T.Shape(); s.absarc(0, 0, rOut, 0, TAU, false);
    const hole = new T.Path(); hole.absarc(0, 0, rIn, 0, TAU, true);
    s.holes.push(hole);
    const geo = new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true,
      bevelThickness: .012, bevelSize: .012, bevelSegments: 1, curveSegments: 72 });
    geo.translate(0, 0, -thick / 2);
    return geo;
  }
  const ring = (T, rOut, rIn, thick, mat, x, y, z) =>
    mesh(T, ringGeo(T, rOut, rIn, thick), mat, x, y, z);
  /* toothed gear with real teeth, hub hole and lightening holes */
  function gearGeo(T, r, teeth, thick, opts) {
    const o = opts || {}, root = r * (o.rootRatio || .86), s = new T.Shape();
    const step = TAU / teeth;
    for (let i = 0; i < teeth; i++) {
      const a = i * step;
      const pts = [[0, root], [.30, root], [.42, r], [.70, r], [.82, root]]
        .map(([f, rad]) => [Math.cos(a + f * step) * rad, Math.sin(a + f * step) * rad]);
      if (i === 0) s.moveTo(pts[0][0], pts[0][1]);
      pts.forEach(p => s.lineTo(p[0], p[1]));
    }
    s.closePath();
    const hub = new T.Path(); hub.absarc(0, 0, r * (o.hubRatio || .16), 0, TAU, true);
    s.holes.push(hub);
    const spokes = o.spokes == null ? 4 : o.spokes;
    for (let i = 0; i < spokes; i++) {
      const a = i / spokes * TAU + .4, hole = new T.Path();
      hole.absarc(Math.cos(a) * r * .52, Math.sin(a) * r * .52, r * .17, 0, TAU, true);
      s.holes.push(hole);
    }
    const geo = new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true,
      bevelThickness: .008, bevelSize: .008, bevelSegments: 1, curveSegments: 6 });
    geo.translate(0, 0, -thick / 2);
    return geo;
  }
  const gear = (T, r, teeth, thick, mat, x, y, z, opts) =>
    mesh(T, gearGeo(T, r, teeth, thick, opts), mat, x, y, z);
  function tube(T, pts, radius, mat, closed) {
    const curve = new T.CatmullRomCurve3(
      pts.map(p => new T.Vector3(p[0], p[1], p[2] || 0)), !!closed);
    return mesh(T, new T.TubeGeometry(curve, Math.max(24, pts.length * 6), radius, 10, !!closed), mat);
  }
  function helixTube(T, r, height, turns, wire, mat, axis) {
    const pts = [];
    for (let i = 0; i <= 140; i++) {
      const f = i / 140, a = f * turns * TAU;
      pts.push(axis === 'x'
        ? [(f - .5) * height, Math.cos(a) * r, Math.sin(a) * r]
        : [Math.cos(a) * r, (f - .5) * height, Math.sin(a) * r]);
    }
    return tube(T, pts, wire, mat);
  }
  function spiralTube(T, r0, r1, turns, wire, mat, z) {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const f = i / 160, a = f * turns * TAU, r = lerp(r0, r1, f);
      pts.push([Math.cos(a) * r, Math.sin(a) * r, z || 0]);
    }
    return tube(T, pts, wire, mat);
  }
  function lathe(T, profile, mat, seg) {
    const pts = profile.map(p => new T.Vector2(Math.max(.001, p[0]), p[1]));
    return mesh(T, new T.LatheGeometry(pts, seg || 72), mat);
  }
  function screw(T, M, r, len, mat) {
    const g = new T.Group();
    g.add(disc(T, r, r * .55, mat || M.steel, 0, 0, len / 2));
    g.add(box(T, r * 1.55, r * .34, r * .2, M.graphite, 0, 0, len / 2 + r * .26, 0, 0, .6));
    g.add(disc(T, r * .52, len, M.steelDark, 0, 0, 0));
    const thread = helixTube(T, r * .56, len * .9, 7, r * .13, M.steel, 'y');
    thread.rotation.x = Math.PI / 2; g.add(thread);
    return g;
  }
  function jewel(T, M, x, y, z, r) {
    const g = new T.Group();
    g.add(disc(T, r * 1.7, .035, M.gold, 0, 0, 0, 32));
    g.add(disc(T, r, .055, M.ruby, 0, 0, .012, 32));
    g.position.set(x, y, z);
    return g;
  }
  function canvasTexture(T, size, draw) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    return tex;
  }

  /* ---- watch anatomy -------------------------------------------------
     Local axes: dial in XY facing +Z, 12 o'clock +Y, crown +X,
     strap along Y, thickness along Z. Correct stack, front to back:
     crystal -> bezel -> hands -> dial -> movement (bridges, gear
     train, escapement, balance, barrel) -> case -> caseback.
     Radius 1 = case radius. */
  function watchCrystal(T, M) {
    const g = new T.Group();
    /* domed sapphire: lathe profile, thin shell with real rim */
    const dome = lathe(T, [[.001, .16], [.35, .145], [.65, .11], [.88, .06],
      [.97, .015], [.985, -.03], [.95, -.045], [.8, -.01], [.4, .045], [.001, .06]], M.glass);
    dome.rotation.x = Math.PI / 2; dome.castShadow = false;
    g.add(dome);
    g.add(torusZ(T, .975, .028, M.steel, 0, 0, -.01));
    return g;
  }
  function watchBezel(T, M) {
    const g = new T.Group();
    g.add(ring(T, 1.06, .93, .13, M.steel, 0, 0, 0));
    g.add(ring(T, .99, .925, .05, M.graphite, 0, 0, .075));
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * TAU, big = i % 5 === 0;
      g.add(box(T, big ? .035 : .018, big ? .11 : .06, .03,
        i === 0 ? M.accent : M.white,
        Math.sin(a) * .958, Math.cos(a) * .958, .105, 0, 0, -a));
    }
    for (let i = 0; i < 48; i++) { /* knurling */
      const a = i / 48 * TAU;
      g.add(box(T, .035, .05, .11, M.steelDark,
        Math.cos(a) * 1.065, Math.sin(a) * 1.065, 0, 0, 0, a + Math.PI / 2));
    }
    return g;
  }
  function handShape(T, len, wdt, tail) {
    const s = new T.Shape();
    s.moveTo(-wdt, -tail); s.lineTo(-wdt * .55, len * .72); s.lineTo(0, len);
    s.lineTo(wdt * .55, len * .72); s.lineTo(wdt, -tail); s.closePath();
    const geo = new T.ExtrudeGeometry(s, { depth: .028, bevelEnabled: true,
      bevelThickness: .006, bevelSize: .006, bevelSegments: 1 });
    return geo;
  }
  function watchHands(T, M, hi) {
    const g = new T.Group();
    const hour = new T.Group(), minute = new T.Group(), second = new T.Group();
    hour.add(mesh(T, handShape(T, .52, .075, .14), M.steel, 0, 0, 0));
    hour.add(box(T, .07, .34, .012, M.white, 0, .24, .04));
    minute.add(mesh(T, handShape(T, .8, .055, .16), M.steel, 0, 0, .035));
    minute.add(box(T, .05, .52, .012, M.white, 0, .4, .075));
    second.add(box(T, .022, .92, .016, M.accent, 0, .24, .07));
    second.add(disc(T, .075, .03, M.accent, 0, -.24, .07, 32));
    g.add(hour, minute, second);
    g.add(disc(T, .085, .16, M.steelDark, 0, 0, .02, 32));
    g.add(disc(T, .045, .2, M.accent, 0, 0, .05, 24));
    g.userData.animate = t => {
      hour.rotation.z = -2.35 - t * .012;
      minute.rotation.z = -.72 - t * .14;
      second.rotation.z = 1.9 - t * 1.05;
    };
    return g;
  }
  function watchDial(T, M) {
    const g = new T.Group();
    g.add(disc(T, .94, .045, M.graphite, 0, 0, -.02));
    const tex = canvasTexture(T, 1024, (c, S) => {
      const cx = S / 2, cy = S / 2;
      const grad = c.createRadialGradient(cx, cy, 40, cx, cy, S / 2);
      if (M.mode === 'hardcore') {
        grad.addColorStop(0, '#f6f5f0'); grad.addColorStop(1, '#e8e6df');
      } else {
        grad.addColorStop(0, '#26313f'); grad.addColorStop(.75, '#141c26');
        grad.addColorStop(1, '#0b1017');
      }
      c.fillStyle = grad; c.beginPath(); c.arc(cx, cy, S / 2, 0, TAU); c.fill();
      c.strokeStyle = M.mode === 'hardcore' ? 'rgba(42,42,41,.35)' : 'rgba(255,255,255,.16)'; c.lineWidth = 3;
      c.beginPath(); c.arc(cx, cy, S * .465, 0, TAU); c.stroke();
      for (let i = 0; i < 60; i++) {
        const a = i / 60 * TAU, big = i % 5 === 0;
        c.strokeStyle = M.mode === 'hardcore' ? '#2a2a29' : big ? '#f2f0e9' : 'rgba(242,240,233,.55)';
        c.lineWidth = big ? 7 : 3;
        c.beginPath();
        c.moveTo(cx + Math.sin(a) * S * (big ? .405 : .43), cy - Math.cos(a) * S * (big ? .405 : .43));
        c.lineTo(cx + Math.sin(a) * S * .462, cy - Math.cos(a) * S * .462);
        c.stroke();
      }
      c.fillStyle = M.mode === 'hardcore' ? '#2a2a29' : '#f2f0e9'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '700 44px Arial, sans-serif';
      c.fillText('VES', cx, cy - S * .19);
      c.font = '600 27px Arial, sans-serif'; c.fillStyle = M.mode === 'hardcore' ? 'rgba(42,42,41,.7)' : 'rgba(242,240,233,.75)';
      c.fillText('AUTOMATIC · 21 JEWELS', cx, cy + S * .2);
    });
    const face = mesh(T, new T.CircleGeometry(.93, 72),
      new T.MeshStandardMaterial({ map: tex, roughness: .42, metalness: .25 }), 0, 0, .006);
    g.add(face);
    for (let i = 0; i < 12; i++) {
      if (i === 3) continue; /* date window at 3 */
      const a = i / 12 * TAU, big = i % 3 === 0;
      const idx = box(T, big ? .085 : .05, big ? .2 : .14, .045, M.steel,
        Math.sin(a) * .74, Math.cos(a) * .74, .03, 0, 0, -a);
      const lume = box(T, big ? .055 : .032, big ? .15 : .1, .02, M.white,
        Math.sin(a) * .74, Math.cos(a) * .74, .06, 0, 0, -a);
      g.add(idx, lume);
    }
    g.add(box(T, .24, .17, .04, M.white, .72, 0, .03));
    const dateTex = canvasTexture(T, 256, (c, S) => {
      c.fillStyle = '#f6f5f0'; c.fillRect(0, 0, S, S);
      c.fillStyle = '#14161a'; c.font = '800 150px Arial, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('24', S / 2, S / 2 + 8);
    });
    g.add(mesh(T, new T.PlaneGeometry(.21, .14),
      new T.MeshStandardMaterial({ map: dateTex, roughness: .5 }), .72, 0, .055));
    g.add(disc(T, .1, .07, M.steelDark, 0, 0, .03, 32)); /* cannon pinion seat */
    return g;
  }
  function bridgeShape(T, pts, thick, mat, z) {
    const s = new T.Shape();
    pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]));
    s.closePath();
    const geo = new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true,
      bevelThickness: .015, bevelSize: .015, bevelSegments: 2, curveSegments: 24 });
    return mesh(T, geo, mat, 0, 0, z);
  }
  function watchMovement(T, M, hi) {
    const g = new T.Group();
    g.add(disc(T, .92, .07, M.brass, 0, 0, -.1));            /* mainplate */
    g.add(ring(T, .92, .84, .1, M.steelDark, 0, 0, -.06));
    const gears = [];
    const train = [
      [.34, .3, .34, 36, M.gold, 1], [.02, .48, .24, 28, M.steel, -1.45],
      [-.34, .28, .2, 24, M.brass, 1.9], [-.48, -.08, .16, 20, M.steel, -2.6],
    ];
    train.forEach(([x, y, r, teeth, mat, dir], i) => {
      const gr = gear(T, r, teeth, .07, mat, x, y, .02 + i * .012, { spokes: 4 });
      const pinion = gear(T, r * .34, 10, .12, M.steelDark, x, y, .1, { spokes: 0, hubRatio: .3 });
      gears.push([gr, dir], [pinion, dir]);
      g.add(gr, pinion, jewel(T, M, x, y, .14, .045));
    });
    /* bridges over the train, screwed down */
    g.add(bridgeShape(T, [[-.78, .62], [-.1, .78], [.55, .66], [.72, .3],
      [.3, .12], [-.35, .2], [-.72, .34]], .06, M.brushed, .13));
    g.add(bridgeShape(T, [[-.8, -.28], [-.25, -.12], [.28, -.3], [.1, -.72],
      [-.55, -.78], [-.82, -.55]], .06, M.brushed, .13));
    [[-.62, .52], [.5, .52], [-.6, -.6], [.05, -.58]].forEach(([x, y], i) => {
      const sc = screw(T, M, .07, .1, i % 2 ? M.steelDark : M.steel);
      sc.position.set(x, y, .2); g.add(sc);
    });
    [[.34, .3], [-.34, .28], [-.48, -.08]].forEach(([x, y]) =>
      g.add(jewel(T, M, x, y, .2, .05)));
    g.userData.animate = t => gears.forEach(([gr, dir]) => { gr.rotation.z = t * .55 * dir; });
    return g;
  }
  function watchEscapement(T, M, hi) {
    const g = new T.Group();
    const wheel = gear(T, .42, 20, .06, M.gold, -.28, 0, 0,
      { spokes: 4, rootRatio: .68, hubRatio: .14 });
    g.add(wheel);
    g.add(disc(T, .07, .22, M.steelDark, -.28, 0, .04, 24));
    const fork = new T.Group();
    fork.add(bridgeShape(T, [[-.05, -.3], [.1, -.3], [.06, .05], [.3, .3],
      [.18, .42], [0, .18], [-.18, .42], [-.3, .3], [-.06, .05]], .06, M.steel, 0));
    fork.add(box(T, .09, .16, .07, M.ruby, -.2, .34, .02, 0, 0, .5));
    fork.add(box(T, .09, .16, .07, M.ruby, .2, .34, .02, 0, 0, -.5));
    fork.position.set(.34, -.08, .03);
    g.add(fork, jewel(T, M, .34, -.08, .1, .05));
    g.userData.animate = t => {
      wheel.rotation.z = Math.floor(t * 5) * (TAU / 20) +
        Math.min(1, (t * 5) % 1 * 3) * (TAU / 20) * .35;
      fork.rotation.z = Math.sin(t * TAU * 2.5) * .16;
    };
    return g;
  }
  function watchBalance(T, M, hi) {
    const g = new T.Group();
    const wheel = new T.Group();
    wheel.add(torusZ(T, .62, .075, M.gold, 0, 0, 0));
    wheel.add(box(T, 1.24, .09, .06, M.gold, 0, 0, 0));
    wheel.add(box(T, .09, 1.24, .06, M.gold, 0, 0, 0));
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      const sc = cylX(T, .045, .1, M.brass, Math.cos(a) * .66, Math.sin(a) * .66, 0, 16);
      sc.rotation.z = a; wheel.add(sc);
    }
    wheel.add(disc(T, .09, .3, M.steelDark, 0, 0, 0, 24));
    wheel.add(disc(T, .16, .05, M.steel, 0, 0, -.14, 32));
    wheel.add(disc(T, .04, .08, M.ruby, .12, 0, -.14, 16));
    g.add(wheel);
    g.add(spiralTube(T, .08, .4, 6, .014, M.accent, .16)); /* hairspring */
    g.add(bridgeShape(T, [[-.85, .55], [-.2, .82], [.45, .72], [.3, .42],
      [-.3, .38], [-.8, .3]], .06, M.steel, .24));          /* balance cock */
    const sc = screw(T, M, .08, .1); sc.position.set(-.62, .58, .32); g.add(sc);
    g.add(jewel(T, M, 0, 0, .3, .06));
    g.userData.animate = t => { wheel.rotation.z = Math.sin(t * TAU * 2.5) * .85; };
    return g;
  }
  function watchBarrel(T, M, hi) {
    const g = new T.Group();
    g.add(gear(T, .78, 60, .16, M.brass, 0, 0, -.08, { spokes: 0, hubRatio: .12, rootRatio: .93 }));
    g.add(ring(T, .74, .66, .3, M.steelDark, 0, 0, .05));
    g.add(spiralTube(T, .14, .6, 5.5, .035, M.copper, .16)); /* mainspring */
    g.add(disc(T, .13, .42, M.steel, 0, 0, .08, 24));
    g.add(box(T, .17, .17, .14, M.steelDark, 0, 0, .32));
    g.userData.animate = t => { g.rotation.z = t * .07; };
    return g;
  }
  function watchCrown(T, M) {
    const g = new T.Group();
    g.add(cylX(T, .055, .34, M.steelDark, -.1, 0, 0, 20));   /* stem */
    g.add(cylX(T, .17, .2, M.steel, .18, 0, 0, 36));
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU;
      g.add(box(T, .2, .045, .045, M.steelDark, .18, Math.cos(a) * .175, Math.sin(a) * .175, a, 0, 0));
    }
    g.add(disc(T, .1, .03, M.accent, .29, 0, 0, 24)).children;
    g.children[g.children.length - 1].rotation.y = Math.PI / 2;
    return g;
  }
  function watchStrap(T, M, dir) {
    const g = new T.Group();
    for (let i = 0; i < 6; i++) {
      const f = i / 5, y = dir * (1.16 + f * 1.02), z = -.1 - f * f * .5;
      const seg = plate(T, .74 - f * .08, .3, .1, .1, M.leather, 0, y, z, dir * f * .62);
      g.add(seg);
      for (const sx of [-.3, .3])
        g.add(box(T, .035, .2, .02, M.cream, sx, y, z + .055, dir * f * .85));
    }
    if (dir > 0) { /* buckle */
      const b = torusZ(T, .3, .045, M.steel, 0, 2.42, -.68);
      b.scale.set(1.25, .8, 1); g.add(b);
      g.add(box(T, .04, .5, .04, M.steel, 0, 2.3, -.62, .7));
    } else {
      for (let i = 0; i < 5; i++)
        g.add(disc(T, .045, .12, M.black, 0, -(1.55 + i * .18), -.22 - i * i * .02, 16));
    }
    return g;
  }
  function watchCase(T, M, hi) {
    const g = new T.Group();
    const body = lathe(T, [[.001, -.3], [.72, -.3], [.95, -.24], [1.04, -.08],
      [1.06, .08], [1.02, .2], [.94, .26], [.9, .12], [.88, -.12], [.8, -.2],
      [.001, -.2]], M.steel);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    g.add(disc(T, .9, .06, M.steelDark, 0, 0, -.3));          /* caseback */
    g.add(ring(T, .62, .55, .03, M.brass, 0, 0, -.34));
    for (const sx of [-.58, .58]) for (const sy of [-1, 1]) { /* lugs */
      const lug = plate(T, .24, .52, .24, .09, M.steel, sx, sy * 1.08, -.04, sy * .28);
      g.add(lug);
    }
    for (const sy of [-1, 1])
      g.add(cylX(T, .035, 1.35, M.steelDark, 0, sy * 1.22, -.1, 16)); /* spring bars */
    const crown = watchCrown(T, M); crown.position.set(1.12, 0, 0); g.add(crown);
    g.add(watchStrap(T, M, 1), watchStrap(T, M, -1));
    return g;
  }
  function watchWhole(T, M, hi) {
    const g = new T.Group();
    const layers = [
      [watchCase(T, M, hi), -.42], [watchMovement(T, M, hi), -.05],
      [watchDial(T, M), .22], [watchHands(T, M, hi), .34],
      [watchBezel(T, M), .46], [watchCrystal(T, M), .58],
    ];
    const anims = [];
    layers.forEach(([part, z]) => {
      part.position.z = z; g.add(part);
      if (part.userData.animate) anims.push(part.userData.animate);
    });
    g.userData.animate = t => anims.forEach(fn => fn(t));
    return g;
  }

  /* ---- common technical objects (full 3D, anatomical proportions) -- */
  function mouseShell(T, M, hi) {
    const g = new T.Group();
    const body = sphere(T, 1, M.plastic, 0, 0, 0, .82, .42, 1.25);
    body.geometry = body.geometry.clone();
    const pos = body.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { /* flatten underside, taper nose */
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (y < -.25) y = -.25 - (y + .25) * .18;
      if (z < -.4) y *= 1 - (-z - .4) * .35;
      pos.setXYZ(i, x, y, z);
    }
    body.geometry.computeVertexNormals();
    g.add(body);
    g.add(box(T, .025, .03, 1.1, M.graphite, 0, .4, -.55));  /* button split */
    const wheel = cylX(T, .17, .12, M.rubber, 0, .38, -.78, 36);
    g.add(wheel);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU;
      g.add(box(T, .13, .035, .05, M.steelDark, 0, .38 + Math.cos(a) * .17, -.78 + Math.sin(a) * .17, a));
    }
    g.add(box(T, .08, .16, .5, M.accent, -.8, .02, -.25));   /* side buttons */
    g.add(box(T, .08, .16, .38, M.graphite, -.8, .02, .35));
    g.add(disc(T, .09, .03, hi ? M.glow : M.soft, 0, .43, .45, 24)).children;
    g.children[g.children.length - 1].rotation.x = Math.PI / 2 - .35;
    g.userData.animate = t => { wheel.rotation.x = t * 1.6; };
    return g;
  }
  function mouseBase(T, M) {
    const g = new T.Group();
    const base = plate(T, 1.55, 2.35, .16, .62, M.plasticDark, 0, 0, 0, -Math.PI / 2);
    g.add(base);
    g.add(ring(T, .24, .15, .06, M.black, 0, .1, .1)).children;
    g.children[g.children.length - 1].rotation.x = Math.PI / 2;
    g.add(disc(T, .1, .05, M.accent, 0, .12, .1, 24)).children;
    g.children[g.children.length - 1].rotation.x = Math.PI / 2;
    for (const [x, z] of [[-.5, -.85], [.5, -.85], [-.5, .9], [.5, .9]])
      g.add(plate(T, .42, .3, .05, .12, M.white, x, .1, z, -Math.PI / 2)); /* PTFE feet */
    g.add(box(T, .34, .1, .5, M.graphite, .42, .1, .72));
    const sc = screw(T, M, .06, .08); sc.rotation.x = Math.PI / 2;
    sc.position.set(-.55, .12, .95); g.add(sc);
    return g;
  }
  function mouseButton(T, M, side) {
    const g = new T.Group();
    const cap = sphere(T, 1, M.plastic, 0, -.18, 0, .42, .3, .78);
    g.add(cap);
    g.add(box(T, .1, .22, .3, M.plasticDark, side * .18, -.28, .45));
    g.add(cylX(T, .05, .5, M.steelDark, 0, -.3, .62, 16));
    g.add(box(T, .08, .3, .08, M.graphite, side * .05, -.42, -.35));
    g.userData.animate = t => { g.rotation.x = Math.max(0, Math.sin(t * 2.2 + (side > 0 ? 2 : 0))) * .05; };
    return g;
  }
  function scrollWheel(T, M, hi) {
    const g = new T.Group(), wheel = new T.Group();
    wheel.add(cylX(T, .52, .3, M.rubber, 0, 0, 0, 48));
    wheel.add(cylX(T, .34, .34, M.steelDark, 0, 0, 0, 36));
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU;
      wheel.add(box(T, .32, .07, .09, M.graphite, 0, Math.cos(a) * .53, Math.sin(a) * .53, a));
    }
    g.add(wheel, cylX(T, .07, 1.15, M.steel, 0, 0, 0, 20));
    g.add(gear(T, .3, 18, .1, M.accent, .42, 0, 0, { spokes: 3 })).children;
    g.children[g.children.length - 1].rotation.y = Math.PI / 2;
    g.userData.animate = t => { wheel.rotation.x = t * 1.7; };
    return g;
  }
  function clickSwitch(T, M, hi) {
    const g = new T.Group();
    g.add(plate(T, .8, .62, .55, .06, M.graphite, 0, 0, 0));
    g.add(plate(T, .66, .48, .12, .05, M.steelDark, 0, 0, .32));
    const plunger = cylY(T, .11, .24, hi ? M.accent : M.soft, 0, .38, 0, 24);
    g.add(plunger);
    for (const dx of [-.26, 0, .26]) g.add(box(T, .07, .42, .16, M.gold, dx, -.46, 0));
    g.userData.animate = t => { plunger.position.y = .38 - Math.max(0, Math.sin(t * 2.2)) * .07; };
    return g;
  }
  function encoder(T, M, hi) {
    const g = new T.Group(), rotor = new T.Group();
    g.add(cylY(T, .52, .42, M.steelDark, 0, -.1, 0, 40));
    rotor.add(cylY(T, .4, .16, M.graphite, 0, .2, 0, 36));
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * TAU;
      rotor.add(box(T, .07, .1, .14, i % 3 ? M.steel : M.accent,
        Math.cos(a) * .4, .2, Math.sin(a) * .4, 0, -a));
    }
    g.add(rotor, cylY(T, .08, .55, M.steel, 0, .42, 0, 20));
    for (const dx of [-.3, 0, .3]) g.add(box(T, .07, .36, .14, M.gold, dx, -.48, 0));
    g.userData.animate = t => { rotor.rotation.y = t * 1.7; };
    return g;
  }
  function circuitBoard(T, M, hi, big) {
    const g = new T.Group(), W = big ? 2.5 : 2.15, D = big ? 1.7 : 1.45;
    const tex = canvasTexture(T, 1024, (c, S) => {
      c.fillStyle = '#14532f'; c.fillRect(0, 0, S, S);
      let seed = 12345;
      const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      c.strokeStyle = '#d9a84e'; c.lineWidth = 5;
      for (let i = 0; i < 90; i++) {
        let x = rand() * S, y = rand() * S;
        c.beginPath(); c.moveTo(x, y);
        for (let s = 0; s < 3; s++) {
          if (rand() > .5) x += (rand() - .5) * 420; else y += (rand() - .5) * 420;
          c.lineTo(x, y);
        }
        c.stroke();
        c.fillStyle = '#f3d27a'; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '700 34px monospace';
      c.fillText('VES-01  REV C', 46, 64); c.fillText('U1', 300, 430); c.fillText('J4', 820, 880);
    });
    const board = plate(T, W, D, .09, .1,
      new T.MeshStandardMaterial({ map: tex, roughness: .55, metalness: .15 }),
      0, 0, 0, -Math.PI / 2);
    g.add(board);
    g.add(plate(T, .72, .72, .16, .04, M.black, -.45, .14, -.18, -Math.PI / 2));
    g.add(plate(T, .5, .5, .1, .03, M.steelDark, -.45, .26, -.18, -Math.PI / 2));
    for (let i = 0; i < 8; i++) {
      const d = -.72 + i * .077;
      g.add(box(T, .045, .04, .14, M.gold, d, .08, -.62));
      g.add(box(T, .045, .04, .14, M.gold, d, .08, .26));
    }
    g.add(cylY(T, .17, .42, M.graphite, .78, .26, -.42, 28));
    g.add(cylY(T, .13, .34, M.blue, .78, .22, .05, 28));
    g.add(plate(T, .55, .34, .2, .04, M.black, .55, .15, .48, -Math.PI / 2));
    for (let i = 0; i < 6; i++) g.add(box(T, .11, .05, .2, M.gold, -.85 + i * .34, .07, .62));
    const pulse = sphere(T, .055, M.glow, -1, .16, .5);
    g.add(pulse);
    g.userData.animate = t => {
      const f = (t * .3) % 1;
      pulse.position.set(lerp(-1, .85, f), .16, .5 - Math.sin(f * Math.PI) * .75);
    };
    return g;
  }
  function opticalSensor(T, M, hi) {
    const g = new T.Group();
    g.add(plate(T, .85, .85, .42, .08, M.black, 0, .12, 0));
    g.add(cylY(T, .3, .24, M.graphite, 0, -.2, 0, 36));
    g.add(sphere(T, .21, M.glass, 0, -.34, 0, 1, .72, 1));
    const beam = mesh(T, new T.ConeGeometry(.4, .85, 36, 1, true),
      new T.MeshBasicMaterial({ color: 0xff6b3d, transparent: true, opacity: .2,
        side: T.DoubleSide, depthWrite: false }), 0, -.82, 0, Math.PI);
    beam.castShadow = false; g.add(beam);
    for (const dx of [-.28, .28]) g.add(box(T, .08, .4, .16, M.gold, dx, .52, 0));
    g.userData.animate = t => { beam.material.opacity = .14 + .1 * (0.5 + 0.5 * Math.sin(t * 6)); };
    return g;
  }
  function lensUnit(T, M, hi) {
    const g = new T.Group();
    g.add(cylY(T, .58, .5, M.graphite, 0, 0, 0, 48));
    g.add(cylY(T, .5, .18, M.black, 0, .3, 0, 48));
    g.add(sphere(T, .42, M.glass, 0, .34, 0, 1, .55, 1));
    g.add(cylY(T, .18, .06, M.accent, 0, .42, 0, 32));
    for (let i = 0; i < 36; i++) {
      const a = i / 36 * TAU;
      g.add(box(T, .04, .3, .04, M.steelDark, Math.cos(a) * .59, 0, Math.sin(a) * .59, 0, -a));
    }
    return g;
  }
  function batteryUnit(T, M, hi) {
    const g = new T.Group();
    g.add(plate(T, 1.55, .95, .42, .14, M.graphite, 0, 0, 0));
    g.add(plate(T, 1.34, .74, .06, .1, hi ? M.accent : M.soft, 0, 0, .24));
    const tex = canvasTexture(T, 512, (c, S) => {
      c.fillStyle = '#f6f5f0'; c.fillRect(0, 0, S, S);
      c.fillStyle = '#14161a'; c.font = '800 92px Arial'; c.textAlign = 'center';
      c.fillText('Li-ion', S / 2, 190);
      c.font = '700 58px Arial'; c.fillText('3.7 V · 500 mAh', S / 2, 300);
      c.fillStyle = '#e4572e'; c.fillRect(70, 360, S - 140, 44);
    });
    g.add(mesh(T, new T.PlaneGeometry(1.2, .62),
      new T.MeshStandardMaterial({ map: tex, roughness: .5 }), 0, 0, .28));
    for (const dx of [-.42, .42]) g.add(box(T, .24, .16, .08, M.gold, dx, .56, 0));
    return g;
  }
  function receiverUnit(T, M) {
    const g = new T.Group();
    g.add(plate(T, .72, .42, 1.0, .12, M.graphite, 0, 0, .25));
    g.add(box(T, .58, .3, .55, M.steel, 0, 0, -.55));
    g.add(box(T, .42, .12, .34, M.soft, 0, -.04, -.58));
    g.add(sphere(T, .06, M.glow, 0, .24, .45));
    return g;
  }
  function keyboardUnit(T, M, hi) {
    const g = new T.Group();
    g.add(plate(T, 2.7, 1.05, .16, .1, M.graphite, 0, 0, 0, -Math.PI / 2));
    const rows = [14, 14, 13, 12];
    rows.forEach((n, r) => {
      for (let c = 0; c < n; c++) {
        const x = -1.18 + c * .182 + r * .045, z = -.36 + r * .22;
        const cap = plate(T, .16, .18, .13, .035,
          r === 0 && c === n - 1 ? M.accent : M.plastic, x, .14, z, -Math.PI / 2);
        cap.userData.pressPhase = r * 1.7 + c;
        g.add(cap);
      }
    });
    g.add(plate(T, 1.05, .18, .12, .04, M.plastic, -.1, .14, .52, -Math.PI / 2));
    g.add(tube(T, [[1.15, .05, -.45], [1.55, .12, -.8], [1.35, .05, -1.25]], .035, M.rubber));
    const caps = g.children.slice(1);
    g.userData.animate = t => caps.forEach((cap, i) => {
      cap.position.y = .14 - Math.max(0, Math.sin(t * 2.6 + i * 1.31)) * .018;
    });
    return g;
  }
  function phoneUnit(T, M, hi) {
    const g = new T.Group();
    g.add(plate(T, 1.25, 2.55, .16, .2, M.graphite, 0, 0, 0));
    const tex = canvasTexture(T, 512, (c, S) => {
      const grad = c.createLinearGradient(0, 0, S, S);
      grad.addColorStop(0, '#1d3a5f'); grad.addColorStop(1, '#7c3aed');
      c.fillStyle = grad; c.fillRect(0, 0, S, S);
      c.fillStyle = '#fff'; c.font = '800 92px Arial'; c.textAlign = 'center';
      c.fillText('9:41', S / 2, 150);
      for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) {
        c.fillStyle = ['#ff6b3d', '#57a773', '#3a6ea5', '#f3b23a'][(r + col) % 4];
        c.beginPath(); c.roundRect(52 + col * 108, 230 + r * 108, 82, 82, 20); c.fill();
      }
    });
    g.add(mesh(T, new T.PlaneGeometry(1.12, 2.4),
      new T.MeshStandardMaterial({ map: tex, roughness: .18, metalness: .2,
        emissive: 0x223355, emissiveIntensity: .35 }), 0, 0, .095));
    g.add(disc(T, .045, .03, M.black, 0, 1.14, .1, 20));
    g.add(plate(T, .52, .52, .07, .16, M.steelDark, -.3, .92, -.1));
    for (const [x, y] of [[-.42, 1.04], [-.18, 1.04], [-.3, .8]]) {
      g.add(disc(T, .1, .06, M.black, x, y, -.14, 28));
      g.add(disc(T, .055, .07, M.soft, x, y, -.15, 24));
    }
    g.add(box(T, .05, .42, .08, M.steel, .65, .55, 0));
    g.add(box(T, .05, .26, .08, M.steel, .65, .05, 0));
    g.add(box(T, .34, .05, .1, M.black, 0, -1.29, 0));
    return g;
  }
  function computerUnit(T, M, hi) {
    const g = new T.Group();
    g.add(plate(T, 2.3, 1.5, .13, .08, M.steelDark, 0, -.55, .25, -Math.PI / 2));
    for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++)
      g.add(plate(T, .17, .17, .05, .03, M.graphite, -.88 + c * .195, -.46, -.18 + r * .21, -Math.PI / 2));
    g.add(plate(T, .72, .46, .03, .05, M.steel, 0, -.47, .72, -Math.PI / 2));
    const lid = new T.Group(); lid.position.set(0, -.48, -.5); lid.rotation.x = -.32;
    lid.add(plate(T, 2.3, 1.5, .1, .08, M.graphite, 0, .75, 0));
    const tex = canvasTexture(T, 1024, (c, S) => {
      c.fillStyle = '#10151f'; c.fillRect(0, 0, S, S);
      c.fillStyle = '#1d3a5f'; c.fillRect(0, 0, S, 90);
      c.fillStyle = '#8fb8c9';
      for (let i = 0; i < 12; i++) c.fillRect(70, 150 + i * 62, 420 + (i % 4) * 110, 30);
      c.fillStyle = '#ff6b3d'; c.beginPath(); c.arc(790, 560, 150, 0, TAU); c.fill();
      c.fillStyle = '#f3b23a'; c.beginPath(); c.moveTo(790, 560);
      c.arc(790, 560, 150, -.4, 1.2); c.closePath(); c.fill();
    });
    lid.add(mesh(T, new T.PlaneGeometry(2.12, 1.32),
      new T.MeshStandardMaterial({ map: tex, roughness: .2, emissive: 0x16283f,
        emissiveIntensity: .5 }), 0, .75, .06));
    g.add(lid);
    g.add(cylX(T, .07, 1.9, M.steel, 0, -.48, -.5, 24));
    return g;
  }
  function chipUnit(T, M) {
    const g = new T.Group();
    g.add(plate(T, 1.15, 1.15, .2, .05, M.black, 0, 0, 0));
    g.add(plate(T, .68, .68, .08, .03, M.steelDark, 0, 0, .14));
    g.add(disc(T, .07, .04, M.gold, -.42, .42, .12, 20));
    for (let i = 0; i < 7; i++) {
      const d = -.45 + i * .15;
      g.add(box(T, .08, .16, .06, M.gold, d, .66, -.04));
      g.add(box(T, .08, .16, .06, M.gold, d, -.66, -.04));
      g.add(box(T, .16, .08, .06, M.gold, -.66, d, -.04));
      g.add(box(T, .16, .08, .06, M.gold, .66, d, -.04));
    }
    return g;
  }
  function motorUnit(T, M, hi, combustion) {
    const g = new T.Group(), rotor = new T.Group();
    if (!combustion) {
      g.add(cylX(T, .68, 1.45, M.steelDark, -.15, 0, 0, 48));
      for (let i = 0; i < 9; i++)
        g.add(cylX(T, .76, .07, M.graphite, -.78 + i * .16, 0, 0, 48));
      g.add(cylX(T, .5, .22, M.graphite, -.98, 0, 0, 40));
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU;
        g.add(torusZ(T, .3, .07, M.copper, .62, Math.cos(a) * .34, Math.sin(a) * .34)).children;
        g.children[g.children.length - 1].rotation.y = Math.PI / 2;
      }
      rotor.add(cylX(T, .13, 2.1, M.steel, .35, 0, 0, 24));
      rotor.add(cylX(T, .42, .55, M.steel, .45, 0, 0, 36));
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU;
        rotor.add(box(T, .5, .16, .2, M.accent, .45, Math.cos(a) * .3, Math.sin(a) * .3, a));
      }
      rotor.add(box(T, .16, .5, .16, M.graphite, 1.32, .2, 0));
      g.add(rotor);
      g.add(box(T, .8, .28, .9, M.graphite, -.2, -.88, 0));
    } else {
      g.add(plate(T, 1.7, 1.0, 1.05, .12, M.graphite, 0, -.15, 0));
      g.add(plate(T, 1.85, .42, 1.15, .1, M.steelDark, 0, .52, 0));
      for (let i = 0; i < 4; i++) {
        const x = -.63 + i * .42;
        g.add(cylY(T, .16, .42, M.steel, x, .9, 0, 28));
        g.add(cylY(T, .07, .3, M.white, x, 1.18, 0, 20));
        g.add(tube(T, [[x, 1.3, 0], [x + .18, 1.5, .2], [.75, 1.45, .35]], .035, M.rubber));
        const piston = cylY(T, .17, .22, M.steel, x, .18, .56, 28);
        piston.userData.phase = i * Math.PI / 2; g.add(piston);
        g.add(box(T, .09, .55, .07, M.steelDark, x, -.18, .56, 0, 0, .25));
      }
      const crank = cylX(T, .11, 1.9, M.steel, 0, -.5, .56, 24);
      g.add(crank);
      g.add(gear(T, .42, 24, .14, M.steelDark, 1.05, -.5, .56, { spokes: 4 })).children;
      g.children[g.children.length - 1].rotation.y = Math.PI / 2;
      g.userData.animate = t => g.children.forEach(ch => {
        if (ch.userData.phase != null)
          ch.position.y = .18 + Math.sin(t * 5 + ch.userData.phase) * .16;
      });
      return g;
    }
    g.userData.animate = t => { rotor.rotation.x = t * 3.2; };
    return g;
  }
  function gearTrainUnit(T, M, hi) {
    const g = new T.Group();
    g.add(plate(T, 2.3, 1.35, .1, .25, M.steelDark, 0, 0, -.28));
    const a = gear(T, .62, 24, .22, hi ? M.accent : M.gold, -.52, .08, 0, { spokes: 5 });
    const b = gear(T, .42, 16, .2, M.steel, .42, .34, .04, { spokes: 4 });
    const c = gear(T, .3, 12, .18, M.copper, .72, -.34, .08, { spokes: 3 });
    g.add(a, b, c);
    [[-.52, .08], [.42, .34], [.72, -.34]].forEach(([x, y]) => {
      g.add(disc(T, .09, .5, M.steelDark, x, y, 0, 20));
      g.add(jewel(T, M, x, y, .28, .045));
    });
    g.userData.animate = t => {
      a.rotation.z = t * .9; b.rotation.z = -t * 1.35 + .2; c.rotation.z = t * 1.9;
    };
    return g;
  }
  function heartUnit(T, M, hi) {
    const g = new T.Group();
    const body = sphere(T, .78, M.red, 0, -.08, 0, .92, 1.12, .88);
    const pos = body.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const f = clamp((y + .78) / 1.56);
      x *= .55 + .55 * f; z *= .65 + .45 * f;
      if (y < 0) x += -y * .22;
      pos.setXYZ(i, x, y, z);
    }
    body.geometry.computeVertexNormals();
    g.add(body);
    g.add(tube(T, [[-.18, .62, 0], [-.2, 1.05, 0], [.18, 1.28, 0], [.52, 1.05, -.05], [.55, .68, -.05]], .17, M.red));
    for (const dx of [-.28, 0, .28])
      g.add(tube(T, [[dx * .6, 1.18, 0], [dx, 1.52, 0]], .075, M.red));
    g.add(tube(T, [[.42, .55, .18], [.72, .95, .2], [.95, .9, .1]], .13, M.soft));
    g.add(tube(T, [[-.48, .5, .1], [-.72, .95, .05]], .15, M.soft));
    g.add(tube(T, [[-.1, .45, .62], [-.3, 0, .68], [-.18, -.55, .5]], .04, M.accent));
    g.add(tube(T, [[.28, .42, .58], [.48, -.05, .6], [.3, -.5, .42]], .035, M.accent));
    g.userData.animate = t => {
      const s = 1 + Math.max(0, Math.sin(t * 4.4)) * .045;
      g.scale.set(s, s, s);
    };
    return g;
  }
  function eyeUnit(T, M, hi) {
    const g = new T.Group();
    g.add(sphere(T, .85, M.white, 0, 0, 0));
    const irisTex = canvasTexture(T, 512, (c, S) => {
      const grad = c.createRadialGradient(S/2, S/2, 30, S/2, S/2, S/2);
      grad.addColorStop(0, '#0b1017'); grad.addColorStop(.32, '#0b1017');
      grad.addColorStop(.38, '#3a6ea5'); grad.addColorStop(.8, '#8fb8c9');
      grad.addColorStop(1, '#1d3a5f');
      c.fillStyle = grad; c.beginPath(); c.arc(S/2, S/2, S/2, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.35)';
      for (let i = 0; i < 60; i++) {
        const a = i / 60 * TAU;
        c.beginPath();
        c.moveTo(S/2 + Math.cos(a) * 95, S/2 + Math.sin(a) * 95);
        c.lineTo(S/2 + Math.cos(a) * 245, S/2 + Math.sin(a) * 245);
        c.stroke();
      }
    });
    g.add(disc(T, .4, .06, new T.MeshStandardMaterial({ map: irisTex, roughness: .25 }), 0, 0, .76, 48));
    g.add(sphere(T, .46, M.glass, 0, 0, .62, 1, 1, .55));
    g.add(cylY(T, .2, .8, M.cream, 0, 0, -.95, 28)).children;
    g.children[g.children.length - 1].rotation.x = Math.PI / 2;
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU;
      g.add(tube(T, [[Math.cos(a) * .82, Math.sin(a) * .82, .18],
        [Math.cos(a) * .62, Math.sin(a) * .62, .55]], .012, M.red));
    }
    return g;
  }
  function bridgeUnit(T, M, hi) {
    const g = new T.Group();
    g.add(box(T, 3.4, .18, .95, M.graphite, 0, 0, 0));
    g.add(box(T, 3.4, .04, .12, M.white, 0, .11, 0));
    for (const dx of [-1.25, 1.25]) {
      for (const dz of [-.34, .34]) g.add(box(T, .2, 1.9, .2, M.steel, dx, .85, dz));
      g.add(box(T, .24, .2, .9, M.steel, dx, 1.55, 0));
      g.add(box(T, .5, .75, 1.05, M.steelDark, dx, -.55, 0));
    }
    for (const dz of [-.42, .42]) {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const x = lerp(-1.7, 1.7, i / 24);
        pts.push([x, 1.78 - Math.cos(x / 1.25 * Math.PI / 2) * .95, dz]);
      }
      g.add(tube(T, pts, .035, hi ? M.accent : M.steelDark));
      for (let i = 1; i < 12; i++) {
        const x = lerp(-1.25, 1.25, i / 12);
        const y = 1.78 - Math.cos(x / 1.25 * Math.PI / 2) * .95;
        g.add(cylY(T, .018, y - .08, M.steel, x, (y + .08) / 2, dz, 8));
      }
    }
    const car = new T.Group();
    car.add(plate(T, .52, .2, .3, .07, M.accent, 0, .16, 0));
    car.add(plate(T, .3, .17, .27, .06, M.glass, -.03, .32, 0));
    for (const dx of [-.17, .17]) for (const dz of [-.16, .16])
      car.add(cylY(T, .07, .06, M.black, dx, .05, dz, 20)).children;
    g.add(car);
    g.userData.animate = t => { car.position.x = Math.sin(t * .45) * 1.25; };
    return g;
  }
  function planeUnit(T, M, hi) {
    const g = new T.Group();
    const fus = lathe(T, [[.001, -1.55], [.3, -1.45], [.42, -1.1], [.45, -.2],
      [.44, .8], [.36, 1.3], [.16, 1.62], [.001, 1.72]], M.white);
    fus.rotation.z = -Math.PI / 2; g.add(fus);
    g.add(box(T, 2.5, .07, .62, M.steel, -.08, -.08, 0, 0, 0, 0)).children;
    const wing = g.children[g.children.length - 1];
    wing.rotation.y = Math.PI / 2; wing.scale.set(1, 1, 1);
    for (const dz of [-.78, .78]) {
      g.add(cylX(T, .21, .62, M.steelDark, .18, -.3, dz, 32));
      g.add(disc(T, .16, .05, M.black, .5, -.3, dz, 28)).children;
      g.children[g.children.length - 1].rotation.y = Math.PI / 2;
    }
    g.add(box(T, .55, .62, .07, M.accent, -1.42, .42, 0, 0, 0, -.35));
    g.add(box(T, .5, .06, 1.05, M.steel, -1.45, .08, 0));
    for (let i = 0; i < 9; i++)
      g.add(disc(T, .055, .03, M.graphite, -.95 + i * .24, .18, .43, 16));
    g.add(plate(T, .42, .2, .5, .08, M.graphite, 1.28, .24, 0, 0, 0, -.2));
    g.userData.animate = t => { g.rotation.z = Math.sin(t * .8) * .035; };
    return g;
  }
  function rocketUnit(T, M, hi) {
    const g = new T.Group();
    g.add(cylY(T, .52, 1.75, M.white, 0, .05, 0, 48));
    const nose = lathe(T, [[.52, 0], [.48, .35], [.32, .72], [.12, .98], [.001, 1.08]], M.accent);
    nose.position.y = .92; g.add(nose);
    g.add(ring(T, .54, .47, .12, M.steelDark, 0, -.72, 0)).children;
    g.children[g.children.length - 1].rotation.x = Math.PI / 2;
    g.add(disc(T, .2, .08, M.steel, 0, .48, .5, 32));
    g.add(disc(T, .14, .09, M.glass, 0, .48, .52, 28));
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * TAU;
      const fin = bridgeShape(T, [[0, 0], [.55, -.55], [.55, -1.05], [0, -.75]],
        .07, M.accent, 0);
      fin.position.set(Math.cos(a) * .48, -.35, Math.sin(a) * .48);
      fin.rotation.y = -a + Math.PI / 2;
      g.add(fin);
    }
    const nozzle = lathe(T, [[.18, 0], [.24, -.22], [.4, -.5], [.44, -.62]], M.graphite);
    nozzle.position.y = -.82; g.add(nozzle);
    const flame = mesh(T, new T.ConeGeometry(.3, 1.0, 36, 1, true),
      new T.MeshBasicMaterial({ color: 0xffa63d, transparent: true, opacity: .75,
        side: T.DoubleSide, depthWrite: false }), 0, -1.85, 0, Math.PI);
    flame.castShadow = false; g.add(flame);
    g.userData.animate = t => {
      flame.scale.y = 1 + Math.sin(t * 11) * .14;
      g.position.y = Math.sin(t * 1.4) * .04;
    };
    return g;
  }
  function bulbUnit(T, M, hi) {
    const g = new T.Group();
    const glass = lathe(T, [[.001, 1.05], [.42, .92], [.66, .5], [.68, .05],
      [.5, -.38], [.3, -.55]], M.glass);
    glass.castShadow = false; g.add(glass);
    g.add(helixTube(T, .2, .42, 7, .025, M.filament, 'x')).children;
    g.children[g.children.length - 1].position.y = .22;
    g.add(tube(T, [[-.2, .22, 0], [-.2, -.5, 0]], .02, M.steelDark));
    g.add(tube(T, [[.2, .22, 0], [.2, -.5, 0]], .02, M.steelDark));
    g.add(cylY(T, .3, .5, M.steel, 0, -.78, 0, 36));
    g.add(helixTube(T, .31, .44, 4, .035, M.steelDark, 'y')).children;
    g.children[g.children.length - 1].position.y = -.78;
    g.add(sphere(T, .09, M.graphite, 0, -1.08, 0));
    return g;
  }
  function springUnit(T, M, hi) {
    const g = new T.Group();
    g.add(helixTube(T, .48, 1.55, 6, .085, hi ? M.accent : M.steel, 'y'));
    g.add(cylY(T, .58, .1, M.steelDark, 0, .86, 0, 40));
    g.add(cylY(T, .58, .1, M.steelDark, 0, -.86, 0, 40));
    g.userData.animate = t => { g.scale.y = 1 + Math.sin(t * 2.4) * .1; };
    return g;
  }
  function screwUnit(T, M, hi) {
    const g = screw(T, M, .34, 1.25, hi ? M.accent : M.steel);
    g.rotation.z = .5;
    return g;
  }
  function pulleyUnit(T, M, hi) {
    const g = new T.Group(), wheel = new T.Group();
    wheel.add(torusZ(T, .62, .13, M.steelDark, 0, 0, 0));
    wheel.add(disc(T, .5, .12, M.graphite, 0, 0, 0, 48));
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU;
      wheel.add(disc(T, .11, .16, M.black, Math.cos(a) * .3, Math.sin(a) * .3, 0, 20));
    }
    g.add(wheel, disc(T, .11, .55, M.steel, 0, 0, 0, 24));
    g.add(tube(T, [[-.62, .1, 0], [-.66, 1.05, 0]], .045, M.rubber));
    g.add(tube(T, [[.62, .1, 0], [.66, 1.05, 0]], .045, M.rubber));
    g.add(plate(T, .5, .42, .42, .06, hi ? M.accent : M.brass, .66, -.62, 0));
    g.userData.animate = t => { wheel.rotation.z = t * 1.1; };
    return g;
  }
  function speakerUnit(T, M, hi) {
    const g = new T.Group();
    g.add(disc(T, .85, .22, M.graphite, 0, 0, -.2, 56));
    const cone = mesh(T, new T.ConeGeometry(.68, .42, 56, 1, true), M.black, 0, 0, .05, Math.PI / 2);
    g.add(cone);
    g.add(sphere(T, .28, M.steelDark, 0, 0, .16, 1, 1, .55));
    g.add(torusZ(T, .8, .09, M.rubber, 0, 0, .18));
    g.add(cylY(T, .34, .4, M.steelDark, 0, 0, -.48, 36)).children;
    g.children[g.children.length - 1].rotation.x = Math.PI / 2;
    g.userData.animate = t => { cone.position.z = .05 + Math.sin(t * 9) * .035; };
    return g;
  }
  function antennaUnit(T, M) {
    const g = new T.Group();
    g.add(plate(T, 1.25, .62, .14, .18, M.green, 0, -.55, 0));
    g.add(tube(T, [[-.45, -.55, .1], [-.45, .05, .1], [.45, .05, .1], [.45, -.55, .1]], .045, M.gold));
    g.add(tube(T, [[-.25, -.55, .1], [-.25, -.12, .1], [.25, -.12, .1], [.25, -.55, .1]], .04, M.gold));
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const r = torusZ(T, .34 + i * .28, .025,
        new T.MeshBasicMaterial({ color: 0xff6b3d, transparent: true, opacity: .7 - i * .18 }),
        0, .62, 0, Math.PI * .9);
      r.rotation.z = Math.PI * .05; r.castShadow = false;
      rings.push(r); g.add(r);
    }
    g.userData.animate = t => rings.forEach((r, i) => {
      const f = (t * .45 + i / 3) % 1;
      r.scale.setScalar(.65 + f * .65);
      r.material.opacity = .75 * (1 - f);
    });
    return g;
  }
  function cableUnit(T, M) {
    const g = new T.Group();
    g.add(tube(T, [[-1.15, -.5, 0], [-.55, .45, .25], [.25, -.35, -.2], [1.05, .42, .1]], .09, M.rubber));
    g.add(plate(T, .42, .3, .55, .08, M.graphite, 1.22, .48, .1, 0, 0, .5));
    g.add(box(T, .3, .16, .34, M.steel, 1.42, .62, .1, 0, 0, .5));
    const pulse = sphere(T, .07, M.glow, -1, 0, 0); g.add(pulse);
    g.userData.animate = t => {
      const f = (t * .35) % 1;
      pulse.position.set(lerp(-1.1, 1.05, f), Math.sin(f * TAU * 1.4) * .38, Math.sin(f * TAU) * .18);
    };
    return g;
  }
  function capacitorUnit(T, M) {
    const g = new T.Group();
    g.add(cylY(T, .42, 1.15, M.blue, 0, .1, 0, 44));
    g.add(cylY(T, .43, .1, M.steel, 0, .72, 0, 44));
    g.add(box(T, .5, .035, .1, M.steelDark, 0, .79, 0));
    g.add(box(T, .16, .75, .04, M.white, .4, .1, .12, 0, .5));
    for (const dx of [-.18, .18]) g.add(cylY(T, .035, .55, M.steel, dx, -.72, 0, 12));
    return g;
  }
  function resistorUnit(T, M) {
    const g = new T.Group();
    const body = cylX(T, .3, 1.05, M.cream, 0, 0, 0, 36); g.add(body);
    [M.red, M.accent, M.brass].forEach((mat, i) =>
      g.add(cylX(T, .315, .1, mat, -.28 + i * .26, 0, 0, 36)));
    g.add(tube(T, [[-.52, 0, 0], [-1.05, 0, 0], [-1.05, -.5, 0]], .035, M.steel));
    g.add(tube(T, [[.52, 0, 0], [1.05, 0, 0], [1.05, -.5, 0]], .035, M.steel));
    return g;
  }
  function ledUnit(T, M, hi) {
    const g = new T.Group();
    g.add(cylY(T, .34, .55, hi ? M.accent : M.red, 0, .1, 0, 36));
    g.add(sphere(T, .34, hi ? M.glow : M.red, 0, .38, 0, 1, .8, 1));
    g.add(cylY(T, .4, .12, M.graphite, 0, -.22, 0, 36));
    for (const dx of [-.15, .15]) g.add(cylY(T, .03, .65, M.steel, dx, -.58, 0, 10));
    return g;
  }
  function screenUnit(T, M, hi) {
    const g = new T.Group();
    g.add(plate(T, 1.7, 1.15, .12, .06, M.graphite, 0, .18, 0));
    const tex = canvasTexture(T, 1024, (c, S) => {
      c.fillStyle = '#10151f'; c.fillRect(0, 0, S, S);
      c.strokeStyle = '#2e8d87'; c.lineWidth = 10; c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const x = 60 + i * 23, y = 520 + Math.sin(i * .55) * 190;
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
      c.fillStyle = '#f2f0e9'; c.font = '800 64px Arial';
      c.fillText('LIVE SIGNAL', 60, 110);
    });
    g.add(mesh(T, new T.PlaneGeometry(1.56, 1.0),
      new T.MeshStandardMaterial({ map: tex, roughness: .18, emissive: 0x16283f,
        emissiveIntensity: .55 }), 0, .18, .07));
    g.add(box(T, .18, .55, .12, M.steelDark, 0, -.62, -.05));
    g.add(plate(T, .85, .5, .08, .16, M.graphite, 0, -.92, 0, -Math.PI / 2));
    return g;
  }
  function carUnit(T, M, hi) {
    const g = new T.Group();
    g.add(plate(T, 2.25, .52, 1.02, .2, hi ? M.accent : M.blue, 0, -.08, 0));
    g.add(plate(T, 1.2, .48, .9, .18, M.glass, -.12, .38, 0));
    g.add(plate(T, 1.28, .1, .96, .05, M.graphite, -.12, .64, 0));
    const wheels = [];
    for (const dx of [-.75, .75]) for (const dz of [-.54, .54]) {
      const w = cylY(T, .3, .18, M.black, dx, -.42, dz, 36);
      w.rotation.x = Math.PI / 2;
      const hub = cylY(T, .15, .2, M.steel, dx, -.42, dz, 24);
      hub.rotation.x = Math.PI / 2;
      wheels.push(w, hub); g.add(w, hub);
    }
    g.add(box(T, .12, .16, .72, M.white, 1.14, -.02, 0));
    g.add(box(T, .1, .14, .72, M.red, -1.14, 0, 0));
    g.userData.animate = t => wheels.forEach(w => { w.rotation.y = t * 2.4; });
    return g;
  }
  function plantUnit(T, M) {
    const g = new T.Group();
    g.add(tube(T, [[0, -1, 0], [.08, -.2, 0], [0, .55, 0]], .07, M.green));
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU, leaf = sphere(T, .42, M.green,
        Math.cos(a) * .42, .35 + (i % 3) * .28, Math.sin(a) * .42, 1.25, .28, .55);
      leaf.rotation.set(Math.sin(a) * .5, -a, Math.cos(a) * .5);
      g.add(leaf);
    }
    const pot = lathe(T, [[.32, -1.25], [.48, -1.2], [.55, -.72], [.62, -.66], [.58, -.58], [.42, -.66]], M.accent);
    g.add(pot);
    return g;
  }
  function surfaceUnit(T, M, label) {
    const g = new T.Group();
    const tex = canvasTexture(T, 1024, (c, S) => {
      c.fillStyle = '#3a4a63'; c.fillRect(0, 0, S, S);
      for (let r = 0; r < 8; r++) for (let col = 0; col < 8; col++) {
        c.fillStyle = (r + col) % 2 ? '#22324d' : '#4a6ea5';
        c.fillRect(col * 128 + 6, r * 128 + 6, 116, 116);
      }
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 4;
      for (let i = 0; i <= 8; i++) {
        c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, S); c.stroke();
        c.beginPath(); c.moveTo(0, i * 128); c.lineTo(S, i * 128); c.stroke();
      }
    });
    g.add(plate(T, 2.25, 1.5, .14, .05,
      new T.MeshStandardMaterial({ map: tex, roughness: .35, metalness: .3 }),
      0, 0, 0, -Math.PI / 2));
    g.add(plate(T, 2.35, 1.6, .08, .05, M.steelDark, 0, -.11, 0, -Math.PI / 2));
    return g;
  }
  function housingUnit(T, M, hi, label) {
    /* a real enclosure: shell walls, lid, vents, ports, screws —
       never a flat plate. Used only for kinds that ARE housings. */
    const g = new T.Group();
    g.add(plate(T, 1.7, 1.15, .72, .16, hi ? M.soft : M.plastic, 0, 0, 0));
    g.add(plate(T, 1.52, .96, .1, .12, M.plasticDark, 0, 0, .4));
    for (let i = 0; i < 6; i++)
      g.add(box(T, .9, .055, .05, M.black, -.18, .32 - i * .13, .46));
    g.add(disc(T, .17, .08, M.accent, .55, .28, .46, 28));
    g.add(box(T, .34, .16, .08, M.black, .52, -.28, .46));
    for (const [x, y] of [[-.72, .45], [.72, .45], [-.72, -.45], [.72, -.45]]) {
      const sc = screw(T, M, .055, .07); sc.position.set(x, y, .48); g.add(sc);
    }
    return g;
  }

  /* kind -> builder. Keys are the contract: lemo_contracts.py
     TECH3D_COMPONENT_KINDS must match this registry (test-enforced). */
  const BUILDERS = {
    'crystal': (T, M, hi) => watchCrystal(T, M),
    'bezel': (T, M, hi) => watchBezel(T, M),
    'hands': (T, M, hi) => watchHands(T, M, hi),
    'dial': (T, M, hi) => watchDial(T, M),
    'movement': (T, M, hi) => watchMovement(T, M, hi),
    'gear-train': (T, M, hi) => watchMovement(T, M, hi),
    'escapement': (T, M, hi) => watchEscapement(T, M, hi),
    'balance-wheel': (T, M, hi) => watchBalance(T, M, hi),
    'mainspring': (T, M, hi) => watchBarrel(T, M, hi),
    'case': (T, M, hi) => watchCase(T, M, hi),
    'crown': (T, M, hi) => watchCrown(T, M),
    'strap': (T, M, hi) => { const g = new T.Group();
      g.add(watchStrap(T, M, 1), watchStrap(T, M, -1)); return g; },
    'watch': (T, M, hi) => watchWhole(T, M, hi),
    'clock': (T, M, hi) => watchWhole(T, M, hi),
    'mouse': (T, M, hi) => mouseShell(T, M, hi),
    'mouse-shell': (T, M, hi) => mouseShell(T, M, hi),
    'mouse-base': (T, M, hi) => mouseBase(T, M),
    'left-button': (T, M, hi) => mouseButton(T, M, -1),
    'right-button': (T, M, hi) => mouseButton(T, M, 1),
    'button': (T, M, hi) => mouseButton(T, M, -1),
    'scroll-wheel': (T, M, hi) => scrollWheel(T, M, hi),
    'switch': (T, M, hi) => clickSwitch(T, M, hi),
    'encoder': (T, M, hi) => encoder(T, M, hi),
    'circuit-board': (T, M, hi) => circuitBoard(T, M, hi, false),
    'motherboard': (T, M, hi) => circuitBoard(T, M, hi, true),
    'optical-sensor': (T, M, hi) => opticalSensor(T, M, hi),
    'sensor': (T, M, hi) => opticalSensor(T, M, hi),
    'lens': (T, M, hi) => lensUnit(T, M, hi),
    'battery': (T, M, hi) => batteryUnit(T, M, hi),
    'receiver': (T, M, hi) => receiverUnit(T, M),
    'keyboard': (T, M, hi) => keyboardUnit(T, M, hi),
    'phone': (T, M, hi) => phoneUnit(T, M, hi),
    'screen': (T, M, hi) => screenUnit(T, M, hi),
    'computer': (T, M, hi) => computerUnit(T, M, hi),
    'chip': (T, M, hi) => chipUnit(T, M),
    'capacitor': (T, M, hi) => capacitorUnit(T, M),
    'resistor': (T, M, hi) => resistorUnit(T, M),
    'led': (T, M, hi) => ledUnit(T, M, hi),
    'speaker': (T, M, hi) => speakerUnit(T, M, hi),
    'antenna': (T, M, hi) => antennaUnit(T, M),
    'cable': (T, M, hi) => cableUnit(T, M),
    'motor': (T, M, hi) => motorUnit(T, M, hi, false),
    'engine': (T, M, hi) => motorUnit(T, M, hi, true),
    'gear': (T, M, hi) => gearTrainUnit(T, M, hi),
    'gears': (T, M, hi) => gearTrainUnit(T, M, hi),
    'pulley': (T, M, hi) => pulleyUnit(T, M, hi),
    'spring': (T, M, hi) => springUnit(T, M, hi),
    'screw': (T, M, hi) => screwUnit(T, M, hi),
    'bulb': (T, M, hi) => bulbUnit(T, M, hi),
    'heart': (T, M, hi) => heartUnit(T, M, hi),
    'eye': (T, M, hi) => eyeUnit(T, M, hi),
    'bridge': (T, M, hi) => bridgeUnit(T, M, hi),
    'plane': (T, M, hi) => planeUnit(T, M, hi),
    'rocket': (T, M, hi) => rocketUnit(T, M, hi),
    'car': (T, M, hi) => carUnit(T, M, hi),
    'plant': (T, M, hi) => plantUnit(T, M),
    'surface': (T, M, hi, label) => surfaceUnit(T, M, label),
    'housing': (T, M, hi, label) => housingUnit(T, M, hi, label),
    'shell': (T, M, hi, label) => /mouse|rat[oó]n/i.test(label || '')
      ? mouseShell(T, M, hi) : housingUnit(T, M, hi, label),
  };
  const OBJECT_KINDS = Object.keys(BUILDERS).sort();
  /* canonical front-to-back watch stack (layer 0 = front) */
  const WATCH_LAYERS = ['crystal', 'bezel', 'hands', 'dial', 'movement',
    'gear-train', 'escapement', 'balance-wheel', 'mainspring', 'case'];
  const FACE_KINDS = new Set(['crystal', 'bezel', 'hands', 'dial', 'movement',
    'gear-train', 'escapement', 'balance-wheel', 'mainspring', 'case',
    'crown', 'strap', 'watch', 'clock', 'phone', 'screen', 'eye', 'heart',
    'speaker', 'antenna', 'chip', 'battery', 'housing', 'shell', 'switch']);
  const TOP_KINDS = new Set(['mouse', 'mouse-shell', 'mouse-base',
    'circuit-board', 'motherboard', 'keyboard', 'computer', 'surface',
    'optical-sensor', 'sensor', 'lens', 'encoder', 'left-button',
    'right-button', 'button', 'receiver']);

  function buildObject(kind, opts) {
    const T = three(), o = opts || {};
    const builder = BUILDERS[kind];
    if (!builder)
      throw new Error('VESTrue3D: no full-3D builder for component kind "' +
        kind + '". Technical styles never substitute a flat plate or ' +
        'generic symbol; use one of: ' + OBJECT_KINDS.join(', '));
    const M = makeMaterials(T, o.mode || 'teardown');
    const g = builder(T, M, !!o.highlight, o.label || '');
    g.userData.kind = kind;
    return g;
  }

  /* ---- WebGL stage (singleton, deterministic) ----------------------- */
  let stage = null;
  function ensureStage(w, h) {
    const T = three();
    if (!stage) {
      const canvas = document.createElement('canvas');
      const renderer = new T.WebGLRenderer({ canvas, alpha: true,
        antialias: true, preserveDrawingBuffer: true,
        powerPreference: 'high-performance' });
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.setPixelRatio(1);
      stage = { T, canvas, renderer, key: null, scene: null, w: 0, h: 0 };
    }
    if (stage.w !== w || stage.h !== h) {
      stage.renderer.setSize(w, h, false);
      stage.w = w; stage.h = h;
    }
    return stage;
  }
  function addLights(T, scene, mode) {
    scene.add(new T.HemisphereLight(0xffffff,
      mode === 'hardcore' ? 0xd8d2c4 : 0x2a3442, mode === 'hardcore' ? 1.15 : .95));
    const key = new T.DirectionalLight(0xffffff, 2.6);
    key.position.set(4.5, 6.5, 5.5);
    key.castShadow = mode !== 'hardcore';
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -6; key.shadow.camera.right = 6;
    key.shadow.camera.top = 6; key.shadow.camera.bottom = -6;
    key.shadow.camera.far = 25; key.shadow.bias = -0.0004;
    scene.add(key);
    const rim = new T.DirectionalLight(mode === 'hardcore' ? 0xffffff : 0x8fb8c9, 1.1);
    rim.position.set(-5, 2.5, -4);
    scene.add(rim);
    if (mode !== 'hardcore') {
      const glow = new T.PointLight(0xff6b3d, 12, 14);
      glow.position.set(-3.5, -2, 3.5);
      scene.add(glow);
    }
  }
  function addEdges(T, root) {
    const ink = new T.LineBasicMaterial({ color: 0x2a2a29, transparent: true, opacity: .5 });
    const meshes = [];
    root.traverse(o => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) meshes.push(o); });
    meshes.forEach(m => {
      try {
        const edges = new T.LineSegments(new T.EdgesGeometry(m.geometry, 28), ink);
        edges.raycast = () => {};
        m.add(edges);
      } catch (e) { /* degenerate geometry: fill still renders */ }
    });
  }
  function disposeScene(T, scene) {
    if (!scene) return;
    scene.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => { if (m) { if (m.map) m.map.dispose(); m.dispose(); } });
    });
  }
  function buildExplodedScene(T, mode, components) {
    const scene = new T.Scene();
    addLights(T, scene, mode);
    const root = new T.Group();
    scene.add(root);
    const parts = components.map(comp => {
      const group = buildObject(comp.kind,
        { mode, highlight: comp.highlight, label: comp.label });
      group.traverse(o => {
        if (o.isMesh && o.material && o.material.transparent)
          o.userData.baseOpacity = o.material.opacity;
      });
      root.add(group);
      const anchorR = { hands: .42, crown: .3, 'scroll-wheel': .55,
        switch: .45, encoder: .55, sensor: .45, 'optical-sensor': .45 }[comp.kind] || .95;
      return { comp, group, anchor: new T.Vector3(anchorR, .28, .35) };
    });
    if (mode === 'hardcore') addEdges(T, root);
    const axisGeo = new T.BufferGeometry().setFromPoints(
      [new T.Vector3(), new T.Vector3(0, 1, 0)]);
    const axis = new T.Line(axisGeo, new T.LineDashedMaterial({
      color: mode === 'hardcore' ? 0x8a8578 : 0x8fb8c9,
      dashSize: .16, gapSize: .11, transparent: true, opacity: .65 }));
    scene.add(axis);
    if (mode !== 'hardcore') {
      const ground = new T.Mesh(new T.PlaneGeometry(30, 30),
        new T.ShadowMaterial({ opacity: .18 }));
      ground.rotation.x = -Math.PI / 2; ground.position.y = -4.3;
      ground.receiveShadow = true;
      scene.add(ground);
    }
    const face = components.filter(c => FACE_KINDS.has(c.kind)).length;
    const top = components.filter(c => TOP_KINDS.has(c.kind)).length;
    const orientation = face >= top && face > 0 ? 'face' : top > 0 ? 'top' : 'side';
    return { scene, root, parts, axis, orientation,
      camera: new T.PerspectiveCamera(38, 1, .1, 100) };
  }
  function project(T, camera, v3, w, h) {
    const v = v3.clone().project(camera);
    return { x: (v.x * .5 + .5) * w, y: (-v.y * .5 + .5) * h, behind: v.z > 1 };
  }
  // Fit the projected geometry instead of using a fixed distance for
  // every subject. Camera offset reserves the annotation column without
  // changing the proportions of the model or the angle of its parts.
  function frameObject(T, root, camera, w, h, region, direction) {
    const bounds = new T.Box3().setFromObject(root);
    if (bounds.isEmpty()) throw new Error('No visible geometry to frame');
    const center = bounds.getCenter(new T.Vector3());
    const view = new T.Vector3(...direction).normalize();
    camera.aspect = w / h;
    camera.position.copy(center).addScaledVector(view, 1);
    camera.lookAt(center);
    camera.updateMatrixWorld(true);
    const halfSlope = Math.tan(camera.fov * Math.PI / 360);
    const slopeY = halfSlope * region.height;
    const slopeX = halfSlope * camera.aspect * region.width;
    let distance = 0;
    for (const x of [bounds.min.x, bounds.max.x])
      for (const y of [bounds.min.y, bounds.max.y])
        for (const z of [bounds.min.z, bounds.max.z]) {
          const pt = new T.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
          distance = Math.max(distance, 1 + pt.z +
            Math.max(Math.abs(pt.x) / slopeX, Math.abs(pt.y) / slopeY));
        }
    camera.position.copy(center).addScaledVector(view, distance * 1.035);
    camera.far = Math.max(100, distance * 3);
    camera.setViewOffset(w, h, w * (.5 - region.cx), h * (.5 - region.cy), w, h);
    camera.updateMatrixWorld(true);
  }
  function drawLabels(ctx, w, h, items, mode, portrait) {
    const u = Math.min(w, h);
    const nameSize = Math.max(19, u * .036), specSize = Math.max(15, u * .0255);
    const labelX = portrait ? w * .59 : w * .705;
    const maxW = w * (portrait ? .86 : .96) - labelX - u * .014;
    const sorted = items.slice().sort((a, b) => a.y - b.y);
    const start = h * (portrait ? .235 : .18);
    const end = h * (portrait ? .625 : .74);
    const minGap = Math.min(nameSize + specSize + u * .045,
      (end - start) / Math.max(1, sorted.length - 1));
    let cursor = start;
    sorted.forEach(item => {
      item.labelY = Math.max(item.y, cursor);
      cursor = item.labelY + minGap;
    });
    let last = end;
    for (let i = sorted.length - 1; i >= 0; --i) {
      sorted[i].labelY = Math.min(sorted[i].labelY, last);
      last = sorted[i].labelY - minGap;
    }
    const layout = [];
    ctx.save();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    sorted.forEach(item => {
      const ink = mode === 'hardcore' ? '#2a2a29' : '#f2f0e9';
      const sub = mode === 'hardcore' ? 'rgba(42,42,41,.68)' : 'rgba(242,240,233,.72)';
      const accent = mode === 'hardcore' ? '#ff4d1a' : '#ff6b3d';
      ctx.strokeStyle = item.highlight ? accent : sub;
      ctx.lineWidth = item.highlight ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(item.x, item.y);
      ctx.lineTo(labelX - u * .035, item.y);
      ctx.lineTo(labelX - u * .035, item.labelY);
      ctx.lineTo(labelX - u * .012, item.labelY);
      ctx.stroke();
      ctx.fillStyle = item.highlight ? accent : ink;
      ctx.beginPath(); ctx.arc(item.x, item.y, item.highlight ? 6 : 4.5, 0, TAU); ctx.fill();
      if (item.highlight) {
        ctx.fillStyle = accent;
        ctx.fillRect(labelX - u * .006, item.labelY - nameSize * .72, 5, nameSize * 1.5);
      }
      ctx.fillStyle = ink;
      ctx.font = `800 ${nameSize}px Arial, sans-serif`;
      ctx.fillText(item.label, labelX + u * .014, item.labelY - specSize * .62, maxW);
      ctx.fillStyle = sub;
      ctx.font = `600 ${specSize}px Arial, sans-serif`;
      if (minGap > nameSize + specSize)
        ctx.fillText(item.spec, labelX + u * .014, item.labelY + nameSize * .58, maxW);
      layout.push({ label: item.label, x: labelX, y: item.labelY,
        nameSize, specSize, anchorX: item.x, anchorY: item.y });
    });
    ctx.restore();
    return layout;
  }
  function drawExploded(ctx, w, h, scene, t, p, mode) {
    const st = ensureStage(w, h), T = st.T;
    const components = extractComponents(scene, mode);
    const key = mode + '|' + components.map(c =>
      [c.kind, c.label, c.layer, c.scale, c.highlight, c.x, c.y, c.cueAt, c.spec].join(':')).join('|');
    if (st.key !== key) {
      disposeScene(T, st.scene && st.scene.scene);
      st.scene = buildExplodedScene(T, mode, components);
      st.key = key;
    }
    const S = st.scene, portrait = h > w;
    const layers = [...new Set(components.map(c => c.layer))].sort((a, b) => a - b);
    const rows = layers.length;
    const explode = easeInOut(clamp(p * 1.12));
    const spacing = portrait
      ? Math.min(1.42, 7.4 / Math.max(1, rows))
      : Math.min(1.34, 6.4 / Math.max(1, rows));
    S.root.rotation.set(
      S.orientation === 'face' ? -.74 + Math.sin(t * .34) * .045
        : S.orientation === 'top' ? -.38 + Math.sin(t * .3) * .03
        : -.12,
      (S.orientation === 'side' ? -.42 : -.3) + Math.sin(t * .27) * .07,
      Math.sin(t * .21) * .018);
    S.root.position.x = portrait ? -.72 : -1.05;
    const centers = [];
    S.parts.forEach((part, i) => {
      const comp = part.comp, row = layers.indexOf(comp.layer);
      const center = (rows - 1) / 2;
      const cue = comp.cueAt != null ? compressCue(comp.cueAt)
        : rows > 1 ? .08 + .72 * (row / (rows - 1)) : .05;
      const reveal = easeOut(clamp((p - cue) / .16));
      const y = (center - row) * spacing * explode;
      const x = Math.max(-1.05, Math.min(1.05,
        ((comp.x == null ? 50 : comp.x) - 50) / 50 * 2.7)) *
        (portrait ? .62 : 1) +
        (row - center) * (portrait ? .1 : .2) * explode;
      const z = (center - row) * .34 * explode +
        (1 - explode) * (center - row) * .16;
      part.group.position.set(x, y + Math.sin(t * .9 + i * 1.7) * .025, z);
      part.group.rotation.y = TOP_KINDS.has(comp.kind) ? .55 : 0;
      let base = (comp.scale || 1) * (portrait ? .8 : .92) *
        Math.min(1, 4.4 / Math.max(1, rows));
      if (rows > 1 && (comp.kind === 'case' || comp.kind === 'watch' || comp.kind === 'clock'))
        base *= .74;
      if (rows === 1) base *= 1.18;
      part.group.scale.setScalar(Math.max(.001, base * (.45 + .55 * reveal)));
      part.group.visible = reveal > .01;
      part.group.traverse(o => {
        if (o.isMesh && o.material && o.material.isMeshStandardMaterial) {
          const baseOpacity = o.userData.baseOpacity == null ? 1 : o.userData.baseOpacity;
          // Three.js specializes the shader for opaque materials. Recompile
          // when a seek crosses that boundary, including backward seeks.
          const transparent = reveal < .98 || baseOpacity < 1;
          if (o.material.transparent !== transparent) {
            o.material.transparent = transparent;
            o.material.needsUpdate = true;
          }
          o.material.opacity = reveal * baseOpacity;
        }
      });
      if (part.group.userData.animate) part.group.userData.animate(t, p);
      centers[row] = new T.Vector3(x, y, z);
    });
    const axisPts = centers.filter(Boolean).map(v =>
      v.clone().applyEuler(S.root.rotation).add(S.root.position));
    if (axisPts.length > 1) {
      S.axis.geometry.setFromPoints(axisPts);
      S.axis.computeLineDistances();
      S.axis.visible = explode > .25;
    } else S.axis.visible = false;
    const yaw = Math.sin(t * .33) * .16;
    frameObject(T, S.root, S.camera, w, h, {
      cx: portrait ? .32 : .39, cy: portrait ? .435 : .46,
      width: portrait ? .46 : .54, height: portrait ? .37 : .55
    }, [Math.sin(yaw), (S.orientation === 'top' ? .36 : .2) + Math.sin(t * .37) * .035,
        Math.cos(yaw)]);
    st.renderer.render(S.scene, S.camera);
    ctx.drawImage(st.canvas, 0, 0, w, h);
    S.root.updateMatrixWorld(true);
    const items = S.parts.filter(part => part.group.visible).map(part => {
      const world = part.anchor.clone().applyMatrix4(part.group.matrixWorld);
      const pt = project(T, S.camera, world, w, h);
      return { x: pt.x, y: pt.y, label: part.comp.label,
        spec: part.comp.spec || part.comp.kind.replace(/-/g, ' '),
        highlight: !!part.comp.highlight };
    });
    const layout = drawLabels(ctx, w, h, items, mode, portrait);
    return { components, layout, renderer: 'three-webgl', parts: S.parts.length };
  }

  /* ---- assembly line (full 3D) -------------------------------------- */
  function workerUnit(T, M, hi) {
    const g = new T.Group();
    g.add(plate(T, .42, .62, .3, .12, hi ? M.accent : M.soft, 0, .72, 0));
    g.add(sphere(T, .21, M.cream, 0, 1.24, 0));
    g.add(sphere(T, .23, M.gold, 0, 1.32, 0, 1, .62, 1));
    const armL = plate(T, .14, .55, .14, .06, M.soft, -.32, .72, .08, .5, 0, .35);
    const armR = plate(T, .14, .55, .14, .06, M.soft, .32, .72, .08, .5, 0, -.35);
    g.add(armL, armR);
    g.add(plate(T, .17, .62, .2, .06, M.graphite, -.14, .08, 0));
    g.add(plate(T, .17, .62, .2, .06, M.graphite, .14, .08, 0));
    g.userData.armR = armR;
    return g;
  }
  function machineUnit(T, M, label, hi) {
    const g = new T.Group(), name = String(label || '').toLowerCase();
    g.add(plate(T, 1.05, 1.25, .85, .08, hi ? M.accent : M.soft, 0, .62, 0));
    g.add(plate(T, .8, .5, .08, .04, M.screen, 0, .95, .46));
    const moving = new T.Group(); g.add(moving);
    if (/robot|brazo|arm|ensambl|sold|weld/.test(name)) {
      moving.add(cylY(T, .2, .35, M.graphite, 0, 1.42, 0, 28));
      const upper = plate(T, .18, .95, .18, .07, M.gold, .28, 1.85, .1, 0, 0, -.65);
      const fore = plate(T, .14, .8, .14, .06, M.steel, .72, 1.72, .28, .7, 0, .8);
      moving.add(upper, fore, sphere(T, .14, M.graphite, .52, 2.12, .1));
      moving.add(box(T, .3, .08, .08, M.graphite, .92, 1.42, .5));
      g.userData.animate = t => { moving.rotation.y = Math.sin(t * 1.3) * .5; };
    } else if (/prens|press|molde|stamp|corte|cut/.test(name)) {
      moving.add(box(T, .72, .5, .62, M.graphite, 0, 1.62, .25));
      moving.add(cylY(T, .11, .65, M.steel, 0, 2.05, .25, 20));
      g.userData.animate = t => {
        moving.position.y = -Math.max(0, Math.sin(t * 2.6)) * .38;
      };
    } else if (/esc[aá]n|scan|inspecc|quality|calidad|c[aá]mara/.test(name)) {
      moving.add(plate(T, 1.25, .22, .3, .06, M.graphite, 0, 1.95, .45));
      for (const dx of [-.55, .55]) moving.add(box(T, .12, .85, .12, M.steel, dx, 1.5, .45));
      const beam = mesh(T, new T.PlaneGeometry(1.0, 1.15),
        new T.MeshBasicMaterial({ color: 0xff6b3d, transparent: true, opacity: .22,
          side: T.DoubleSide, depthWrite: false }), 0, 1.28, .45);
      beam.castShadow = false; moving.add(beam);
      g.userData.animate = t => { beam.material.opacity = .13 + .13 * (0.5 + 0.5 * Math.sin(t * 5)); };
    } else if (/empaq|pack|caja|box|sell|seal/.test(name)) {
      moving.add(plate(T, .78, .58, .7, .05, M.cream, 0, 1.55, .3));
      moving.add(box(T, .8, .08, .12, M.accent, 0, 1.86, .3));
      g.userData.animate = t => { moving.rotation.y = Math.sin(t * 1.8) * .22; };
    } else {
      moving.add(gear(T, .38, 16, .16, M.gold, 0, 1.62, .3, { spokes: 4 }));
      g.userData.animate = t => { moving.rotation.z = t * 1.4; };
    }
    return g;
  }
  function buildAssemblyScene(T, stations) {
    const scene = new T.Scene();
    addLights(T, scene, 'assembly');
    const M = makeMaterials(T, 'assembly');
    const root = new T.Group(); scene.add(root);
    const n = stations.length, span = Math.max(4.6, n * 1.55);
    const belt = plate(T, span, 1.05, .22, .08, M.graphite, 0, .42, .35, -Math.PI / 2);
    root.add(belt);
    const rollers = [];
    for (let i = 0; i < Math.floor(span * 2.4); i++) {
      const r = cylY(T, .09, .92, M.steel, -span / 2 + .35 + i * .42, .55, .35, 20);
      r.rotation.x = Math.PI / 2; rollers.push(r); root.add(r);
    }
    for (const dx of [-span / 2 + .3, span / 2 - .3])
      for (const dz of [-.05, .75])
        root.add(box(T, .14, .85, .14, M.steelDark, dx, -.05, dz));
    const ground = new T.Mesh(new T.PlaneGeometry(34, 34),
      new T.ShadowMaterial({ opacity: .28 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -.52;
    ground.receiveShadow = true; scene.add(ground);
    const units = stations.map((station, i) => {
      const x = n === 1 ? 0 : lerp(-span / 2 + .85, span / 2 - .85, i / (n - 1));
      const machine = machineUnit(T, M, station.label, station.highlight);
      machine.position.set(x, -.45, -1.3); root.add(machine);
      const worker = workerUnit(T, M, station.highlight);
      worker.position.set(x + .62, -.48, 1.15); worker.rotation.y = Math.PI; worker.scale.setScalar(.82);
      root.add(worker);
      const partKind = station.kind && BUILDERS[station.kind] &&
        !['gear', 'gears'].includes(station.kind) ? station.kind : 'housing';
      const part = buildObject(partKind,
        { mode: 'assembly', highlight: station.highlight, label: station.label });
      part.scale.setScalar(.26); part.position.set(x - .35, .88, .35);
      root.add(part);
      return { station, x, machine, worker, part };
    });
    for (let i = 0; i < 3; i++)
      root.add(tube(T, [[-span / 2, 3.05 + i * .24, -1.7],
        [0, 3.22 + i * .24, -1.7], [span / 2, 3.05 + i * .24, -1.7]],
        .05, [M.accent, M.soft, M.gold][i]));
    const product = new T.Group();
    product.add(plate(T, .72, .5, .62, .06, M.cream, 0, .28, 0));
    product.add(box(T, .74, .09, .14, M.accent, 0, .55, 0));
    product.position.set(-span / 2 + .6, .58, .35);
    root.add(product);
    return { scene, root, units, rollers, product, span,
      camera: new T.PerspectiveCamera(38, 1, .1, 100) };
  }
  function drawAssembly(ctx, w, h, scene, t, p) {
    const st = ensureStage(w, h), T = st.T;
    const stations = extractStations(scene);
    const key = 'assembly|' + stations.map(s => s.label + ':' + s.highlight).join('|');
    if (st.key !== key) {
      disposeScene(T, st.scene && st.scene.scene);
      st.scene = buildAssemblyScene(T, stations);
      st.key = key;
    }
    const S = st.scene, portrait = h > w;
    S.root.rotation.y = (portrait ? -.45 : -.34) + Math.sin(t * .26) * .06;
    S.root.rotation.x = .08;
    S.root.scale.setScalar(portrait ? .7 : 1);
    S.root.position.y = portrait ? .25 : 0;
    S.rollers.forEach(r => { r.rotation.y = t * 2.6; });
    S.units.forEach((unit, i) => {
      if (unit.machine.userData.animate) unit.machine.userData.animate(t + i);
      unit.worker.position.y = -.48 + Math.abs(Math.sin(t * 2.2 + i * 1.4)) * .045;
      unit.worker.userData.armR.rotation.x = .5 + Math.sin(t * 2.2 + i) * .35;
      const reveal = easeOut(clamp((p - i / Math.max(1, S.units.length)) / .14));
      unit.part.scale.setScalar(.26 * (.4 + .6 * reveal));
      unit.part.rotation.y = t * .7 + i;
      if (unit.part.userData.animate) unit.part.userData.animate(t, p);
    });
    const travel = easeInOut(clamp(p * 1.08));
    S.product.position.x = lerp(-S.span / 2 + .6, S.span / 2 - .6, travel);
    S.product.position.y = .58 + Math.abs(Math.sin(t * 3.2)) * .025;
    frameObject(T, S.root, S.camera, w, h, {
      cx: portrait ? .47 : .5, cy: portrait ? .44 : .49,
      width: portrait ? .76 : .86, height: portrait ? .35 : .51
    }, [Math.sin(t * .22) * .09, .31, 1]);
    st.renderer.render(S.scene, S.camera);
    ctx.drawImage(st.canvas, 0, 0, w, h);
    S.root.updateMatrixWorld(true);
    const u = Math.min(w, h);
    const items = S.units.map(unit => {
      const world = new T.Vector3(unit.x, 2.3, -1.3)
        .applyMatrix4(S.root.matrixWorld);
      const pt = project(T, S.camera, world, w, h);
      return { x: pt.x, y: pt.y, label: unit.station.label,
        spec: unit.station.spec || 'estación', highlight: !!unit.station.highlight };
    });
    /* station plaques above machines, not the side label column */
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const labels = items.slice().sort((a, b) => a.x - b.x);
    let previousRight = 0;
    labels.forEach((item, i) => {
      const size = Math.max(17, u * .027);
      ctx.font = `800 ${size}px Arial, sans-serif`;
      const tw = Math.min(w * .75 / labels.length, ctx.measureText(item.label).width + size * 1.1);
      if (item.x - tw / 2 < previousRight) item.y -= size * 1.7;
      previousRight = item.x + tw / 2;
      if (i && item.y < labels[i - 1].y - size * 1.6) item.y = labels[i - 1].y + size * 1.7;
      ctx.fillStyle = item.highlight ? '#e04a2f' : 'rgba(23,25,29,.88)';
      ctx.beginPath(); ctx.roundRect(item.x - tw / 2, item.y - size * .78, tw, size * 1.56, size * .4);
      ctx.fill();
      ctx.fillStyle = '#fbf7ee';
      ctx.fillText(item.label, item.x, item.y, tw - size * .6);
    });
    ctx.restore();
    return { stations, layout: items, renderer: 'three-webgl' };
  }

  /* ---- scene -> components ------------------------------------------ */
  const LABEL_KINDS = [
    [/cristal|crystal|zafiro|sapphire/, 'crystal'],
    [/bisel|bezel/, 'bezel'],
    [/aguja|manecilla|hands?/, 'hands'],
    [/esfera|dial|car[aá]tula/, 'dial'],
    [/volante|balance/, 'balance-wheel'],
    [/[aá]ncora|escape|escapement|pallet/, 'escapement'],
    [/barrilete|muelle real|mainspring|barrel/, 'mainspring'],
    [/movimiento|movement|calibre/, 'movement'],
    [/corona|crown/, 'crown'],
    [/correa|strap|pulsera/, 'strap'],
    [/reloj|watch|clock/, 'watch'],
    [/caja|case|carcasa/, 'case'],
    [/rueda|scroll|wheel/, 'scroll-wheel'],
    [/sensor [oó]ptico|optical/, 'optical-sensor'],
    [/sensor/, 'sensor'],
    [/lente|lens/, 'lens'],
    [/interruptor|switch|clic/, 'switch'],
    [/codificador|encoder/, 'encoder'],
    [/placa|circuito|circuit|pcb/, 'circuit-board'],
    [/bater[ií]a|battery|pila/, 'battery'],
    [/receptor|receiver|dongle/, 'receiver'],
    [/teclado|keyboard/, 'keyboard'],
    [/tel[eé]fono|phone|celular|smartphone/, 'phone'],
    [/computadora|computer|laptop|port[aá]til/, 'computer'],
    [/pantalla|screen|monitor/, 'screen'],
    [/chip|procesador|processor/, 'chip'],
    [/condensador|capacitor/, 'capacitor'],
    [/resistencia|resistor/, 'resistor'],
    [/altavoz|speaker|bocina/, 'speaker'],
    [/antena|antenna/, 'antenna'],
    [/cable/, 'cable'],
    [/mouse|rat[oó]n/, 'mouse-shell'],
    [/base/, 'mouse-base'],
    [/bot[oó]n|button/, 'button'],
    [/motor el[eé]ctrico|electric motor/, 'motor'],
    [/motor|engine/, 'engine'],
    [/engranaje|gear/, 'gear'],
    [/polea|pulley/, 'pulley'],
    [/resorte|spring|muelle/, 'spring'],
    [/tornillo|screw/, 'screw'],
    [/bombilla|bulb|foco/, 'bulb'],
    [/coraz[oó]n|heart/, 'heart'],
    [/ojo|eye/, 'eye'],
    [/puente|bridge/, 'bridge'],
    [/avi[oó]n|plane|aircraft/, 'plane'],
    [/cohete|rocket/, 'rocket'],
    [/carro|auto|car\b/, 'car'],
    [/planta|plant|hoja/, 'plant'],
    [/panel|superficie|surface/, 'surface'],
  ];
  function kindFromLabel(label) {
    const name = String(label || '').toLowerCase();
    for (const [re, kind] of LABEL_KINDS) if (re.test(name)) return kind;
    return null;
  }
  function normalizeComponent(item, i) {
    const aliases = {
      'mouse-button': item.side === 'right' ? 'right-button' : 'left-button',
      pcb: 'circuit-board', 'mouse-pcb': 'circuit-board',
      'button-left': 'left-button', 'button-right': 'right-button'
    };
    const kind = aliases[item.kind] || (BUILDERS[item.kind] ? item.kind : kindFromLabel(item.label || item.kind));
    if (!kind)
      throw new Error('VESTrue3D: component "' + (item.label || item.kind) +
        '" has no full-3D builder (kind "' + item.kind + '"). Technical ' +
        'styles never draw flat plates or generic symbols; pick a kind ' +
        'from: ' + OBJECT_KINDS.join(', '));
    return {
      id: item.id || ('part-' + i), label: item.label || kind,
      kind, x: item.x ?? (item.side === 'left' || kind === 'left-button' ? 30 :
        item.side === 'right' || kind === 'right-button' ? 70 : 50), y: item.y ?? 50,
      scale: item.scale || 1, layer: item.layer == null ? i : item.layer,
      highlight: !!item.highlight, cueAt: item.cueAt, spec: item.spec || item.note,
    };
  }
  function extractComponents(scene, mode) {
    const s = scene || {};
    const declared = s.components || s.lemo?.components || s.model?.components ||
      (s.styleScene && (s.styleScene.components || s.styleScene.model?.components));
    if (Array.isArray(declared) && declared.length)
      return declared.map(normalizeComponent);
    if (Array.isArray(s.parts) && s.parts.length)
      return s.parts.map((part, i) => normalizeComponent({
        label: part.label || part.name, kind: part.kind, layer: i,
        highlight: part.highlight, cueAt: part.cueAt, spec: part.spec,
      }, i));
    const elements = (s.model && s.model.elements) || s.elements ||
      (s.lemo && s.lemo.elements) || [];
    const mapped = elements
      .filter(el => el && (BUILDERS[el.kind] || kindFromLabel(el.label || el.kind)))
      .map((el, i) => normalizeComponent({
        label: el.label || el.kind, kind: el.kind, layer: i,
        highlight: el.highlight, cueAt: el.cueAt, spec: el.spec,
        x: el.x, y: el.y, scale: el.size ? Math.max(.5, Math.min(1.5, el.size / 30)) : 1,
      }, i));
    if (mapped.length) return mapped.slice(0, 10);
    const subject = kindFromLabel(s.subject || s.title || s.topic);
    if (subject)
      return [normalizeComponent({ label: s.subject || s.title, kind: subject,
        layer: 0, highlight: true }, 0)];
    throw new Error('VESTrue3D: technical scene declares no components[] ' +
      'with full-3D kinds; flat element scenes are bounced by validation');
  }
  function extractStations(scene) {
    const s = scene || {};
    const raw = s.stations || s.components || s.lemo?.components || s.model?.components ||
      (s.styleScene && s.styleScene.components) ||
      (s.model && s.model.elements) || s.elements ||
      (s.lemo && s.lemo.elements) || [];
    const stations = raw.slice(0, 6).map((item, i) => ({
      label: item.label || item.name || ('Estación ' + (i + 1)),
      kind: item.kind, highlight: !!item.highlight, spec: item.spec,
    }));
    if (stations.length) return stations;
    return ['Corte', 'Ensamble', 'Inspección', 'Empaque']
      .map((label, i) => ({ label, highlight: i === 1 }));
  }
  function elementsToComponents(elements) {
    return (elements || [])
      .filter(el => el && (BUILDERS[el.kind] || kindFromLabel(el.label || el.kind)))
      .map((el, i) => normalizeComponent({
        label: el.label || el.kind, kind: el.kind, layer: i,
        highlight: el.highlight, cueAt: el.cueAt, spec: el.spec,
      }, i));
  }

  const api = {
    version: 2, renderer: 'three-webgl',
    drawExploded, drawAssembly, buildObject,
    buildWatchAssembly: (mode, hi) => buildObject('watch', { mode, highlight: hi }),
    extractComponents, extractStations, elementsToComponents,
    wrapText, compressCue, WATCH_LAYERS, OBJECT_KINDS,
    hasBuilder: kind => !!BUILDERS[kind],
  };
  if (typeof window !== 'undefined') window.VESTrue3D = api;
  if (typeof globalThis !== 'undefined') globalThis.VESTrue3D = api;
})();
