/* VESTech3D — original VES software-3D engine for the technical-diagram
   styles (teardown, hardcore-info / line-art cutaway, blueprint,
   assembly-line-diagram, circuit-board). One identical copy ships in each
   style's vendor/ folder so adapters stay isolated; keep copies in sync
   (tests/test_tech3d_styles.py enforces byte equality).

   Why this exists: the previous adapters drew flat pictogram plates in a
   narrow column with diminutive labels (the clock teardown evidence:
   unknown part kinds became labelled 2D plates, the stack filled ~12% of
   the frame width). Upstream grammar (lemo-opuscar STYLE.md, read as
   reference only): teardown = real parts with volume on one exploded
   axis, studio light, leader labels with index + spec, camera travelling;
   hardcore-info = the same 3D model traced as line art on paper, one
   accent path, section hatching, dimensions; blueprint = white line work
   on cyanotype, oblique extrusion, balloons, title block (never a shaded
   3D render); assembly-line = flat front elevation of rooms/machines/
   workers/pipes; circuit-board = top-down board, light on copper.
   This engine renders true perspective solids (painter-sorted faces,
   per-face shading, edge tiers) for teardown/hardcore, orthographic
   oblique solids for blueprint, and exports shared helpers for the flat
   elevation / top-down styles.

   Component contract (styleScene.components[] / scene.lemo.components):
     { id, label, kind, layer, scale, highlight, note|dimension, cueAt,
       x, y, parts[] } — layer 0 is the top of the exploded stack.
   Known kinds build volumetric parts (clock crystal/dial/hands/gears/
   mainspring/case, mouse shell/buttons/wheel/switch/encoder/pcb/sensor/
   lens/battery/receiver, keyboard, phone, chip, capacitor, resistor,
   motor, engine, spring, screw, led, speaker, antenna, cable, heart,
   eye, plane, rocket, bulb, bridge, plant, ...). Unknown kinds build a
   specific ribbed housing with hub and fasteners — never a flat plate
   with the label printed inside. parts[] primitives extrude to solids.
   Labels are drawn at >= .034u name / .025u spec (u = min(w,h); 37/27px
   at 1080) in a de-collided column, anchored by leader to the part.
   Motion: layers separate top-first on narration cues (spread to 85% of
   the beat), camera orbits/pushes continuously on t+p, gears/wheels/
   hands turn on t, revealed layers float with offset phases. */
(() => {
  'use strict';
  const clamp = v => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
  const easeInOut = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const TAU = Math.PI * 2;
  const hash = str => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };

  /* ---- colour ---------------------------------------------------- */
  function rgb(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shade(hex, f) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) return hex;
    const [r, g, b] = rgb(hex).map(v => Math.max(0, Math.min(255, Math.round(v * f))));
    return `rgb(${r},${g},${b})`;
  }
  function mix(a, b, t) {
    const A = rgb(a), B = rgb(b);
    return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
  }

  /* ---- 3D scene --------------------------------------------------- */
  /* World: x right, y up, z toward camera. Camera yaw (around y) then
     pitch (around x, looking down at the stack). Perspective unless
     ortho (blueprint oblique). Faces painter-sorted far -> near. */
  function makeScene(palette, opts) {
    const o = opts || {};
    const faces = [], lines = [];
    const P = Object.assign({
      body: '#c9ccd2', body2: '#9aa0a8', metal: '#b9c0c8', dark: '#343a42',
      accent: '#e4572e', soft: '#8fb8c9', glass: '#bcd6e2', copper: '#c97e4a',
      green: '#1e6b45', gold: '#d9b25b', paper: '#f6f5f0', ink: '#141414',
      edge: 'rgba(20,20,20,.85)', edgeSoft: 'rgba(20,20,20,.45)',
    }, palette || {});
    const shadeLo = o.shadeLo == null ? .42 : o.shadeLo;
    const shadeHi = o.shadeHi == null ? 1.12 : o.shadeHi;

    function xform(pt, tr) {
      let [x, y, z] = pt;
      const s = tr.s == null ? 1 : tr.s;
      x *= s; y *= s; z *= s;
      if (tr.rz) { const c = Math.cos(tr.rz), n = Math.sin(tr.rz); [x, y] = [x * c - y * n, x * n + y * c]; }
      if (tr.rx) { const c = Math.cos(tr.rx), n = Math.sin(tr.rx); [y, z] = [y * c - z * n, y * n + z * c]; }
      if (tr.ry) { const c = Math.cos(tr.ry), n = Math.sin(tr.ry); [x, z] = [x * c + z * n, -x * n + z * c]; }
      return [x + (tr.x || 0), y + (tr.y || 0), z + (tr.z || 0)];
    }
    function face(pts, mat, tr, fo) {
      const f = fo || {};
      faces.push({
        pts: pts.map(p => xform(p, tr || {})),
        mat: P[mat] || mat, alpha: f.alpha == null ? 1 : f.alpha,
        edge: f.edge === undefined ? P.edge : f.edge,
        edgeW: f.edgeW == null ? 1.6 : f.edgeW,
        hatch: !!f.hatch, glow: !!f.glow, flat: !!f.flat,
        noCull: !!f.noCull || (f.alpha != null && f.alpha < 1),
      });
    }
    function line(pts, mat, tr, lo) {
      const f = lo || {};
      lines.push({
        pts: pts.map(p => xform(p, tr || {})), mat: P[mat] || mat,
        width: f.width == null ? 2 : f.width, alpha: f.alpha == null ? 1 : f.alpha,
        dash: f.dash || null, glow: !!f.glow, dot: f.dot || 0,
      });
    }
    const S = { faces, lines, P, face, line, xform };

    S.box = (w, h, d, mat, tr, fo) => {
      const x = w / 2, y = h / 2, z = d / 2;
      const v = [[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]];
      const quads = [[4,5,6,7],[1,0,3,2],[3,2,6,7],[0,1,5,4],[1,2,6,5],[0,4,7,3]];
      quads.forEach(q => face(q.map(i => v[i]), mat, tr, fo));
    };
    /* extruded polygon in the XZ plane, thickness h along y */
    S.extrude = (pts, h, mat, tr, fo) => {
      const top = pts.map(([x, z]) => [x, h / 2, z]);
      const bot = pts.map(([x, z]) => [x, -h / 2, z]);
      face(top, mat, tr, fo);
      face([...bot].reverse(), mat, tr, fo);
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length];
        face([[p[0], -h / 2, p[1]], [q[0], -h / 2, q[1]], [q[0], h / 2, q[1]], [p[0], h / 2, p[1]]], mat, tr, fo);
      });
    };
    S.plate = (w, d, h, r, mat, tr, fo) => {
      const pts = [], x = w / 2 - r, z = d / 2 - r;
      for (const [cx, cz, a0] of [[x, z, 0], [-x, z, Math.PI / 2], [-x, -z, Math.PI], [x, -z, Math.PI * 1.5]])
        for (let i = 0; i <= 3; i++) {
          const a = a0 + i / 3 * Math.PI / 2;
          pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
        }
      S.extrude(pts, h, mat, tr, fo);
    };
    S.cyl = (r, h, mat, tr, fo) => {
      const seg = (fo && fo.seg) || 28, pts = [];
      for (let i = 0; i < seg; i++) { const a = i / seg * TAU; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
      S.extrude(pts, h, mat, tr, fo);
    };
    S.ring = (rOut, rIn, h, mat, tr, fo) => {
      const seg = (fo && fo.seg) || 36;
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
        const p = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
        face([p(rIn, a0, h / 2), p(rOut, a0, h / 2), p(rOut, a1, h / 2), p(rIn, a1, h / 2)], mat, tr, fo);
        face([p(rOut, a0, -h / 2), p(rOut, a0, h / 2), p(rOut, a1, h / 2), p(rOut, a1, -h / 2)], mat, tr, fo);
        face([p(rIn, a0, h / 2), p(rIn, a0, -h / 2), p(rIn, a1, -h / 2), p(rIn, a1, h / 2)], mat, tr, fo);
        face([p(rIn, a0, -h / 2), p(rOut, a0, -h / 2), p(rOut, a1, -h / 2), p(rIn, a1, -h / 2)], mat, tr, fo);
      }
    };
    S.cone = (r, h, mat, tr, fo) => {
      const seg = (fo && fo.seg) || 24;
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
        face([[Math.cos(a0) * r, -h / 2, Math.sin(a0) * r],
              [Math.cos(a1) * r, -h / 2, Math.sin(a1) * r], [0, h / 2, 0]], mat, tr, fo);
      }
      S.cyl(r, .02, mat, Object.assign({}, tr, { y: (tr && tr.y || 0) - h / 2 }), fo);
    };
    S.sphere = (r, mat, tr, fo) => {
      const lat = 10, lon = 16;
      const pt = (i, j) => {
        const phi = i / lat * Math.PI, th = j / lon * TAU;
        return [r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th)];
      };
      for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++)
        face([pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)], mat, tr,
             Object.assign({}, fo, { edge: null }));
    };
    S.torus = (R, r, mat, tr, fo) => {
      const seg = 28, tube = 10;
      const pt = (i, j) => {
        const a = i / seg * TAU, b = j / tube * TAU;
        const rad = R + Math.cos(b) * r;
        return [Math.cos(a) * rad, Math.sin(b) * r, Math.sin(a) * rad];
      };
      for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++)
        face([pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], mat, tr,
             Object.assign({}, fo, { edge: (fo && fo.edge) || null }));
    };
    S.gear = (r, teeth, h, mat, tr, fo) => {
      const pts = [];
      for (let i = 0; i < teeth; i++) {
        const a = i / teeth * TAU, w = TAU / teeth;
        for (const [da, rad] of [[0, r * .82], [w * .28, r * .82], [w * .42, r], [w * .72, r], [w * .86, r * .82]])
          pts.push([Math.cos(a + da) * rad, Math.sin(a + da) * rad]);
      }
      S.extrude(pts, h, mat, tr, fo);
      S.cyl(r * .3, h * 1.7, (fo && fo.hub) || 'dark', tr, fo);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + .5;
        S.cyl(r * .13, h * 1.06, 'dark',
          Object.assign({}, tr, { x: (tr.x || 0) + Math.cos(a) * r * .55 * (tr.s || 1),
                                  z: (tr.z || 0) + Math.sin(a) * r * .55 * (tr.s || 1) }), fo);
      }
    };
    S.tube = (pts, mat, tr, lo) => line(pts, mat, tr, Object.assign({ width: 5 }, lo));
    S.spiral = (r0, r1, turns, y, mat, tr, lo) => {
      const pts = [];
      for (let i = 0; i <= 90; i++) {
        const f = i / 90, a = f * turns * TAU, r = lerp(r0, r1, f);
        pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
      }
      line(pts, mat, tr, Object.assign({ width: 4 }, lo));
    };
    S.helix = (r, h, turns, mat, tr, lo) => {
      const pts = [];
      for (let i = 0; i <= 110; i++) {
        const f = i / 110, a = f * turns * TAU;
        pts.push([Math.cos(a) * r, (f - .5) * h, Math.sin(a) * r]);
      }
      line(pts, mat, tr, Object.assign({ width: 5 }, lo));
    };

    /* render with camera {yaw,pitch,ortho,dist} fitted into rect;
       fitBox = world bbox corners used for the constant fit scale */
    S.render = (ctx, cam, rect, fitBox, push) => {
      const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
      const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      const dist = cam.dist || 10;
      const toCam = ([x, y, z]) => {
        const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
        return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
      };
      const raw = pt => {
        const c = toCam(pt);
        const k = cam.ortho ? 1 : dist / Math.max(2.5, dist - c[2]);
        return [c[0] * k, -c[1] * k, c[2], k];
      };
      const corners = [];
      if (fitBox && fitBox.points) {
        for (const pt of fitBox.points) corners.push(raw(pt));
      } else {
        const fb = fitBox || [[-1.6, -3, -1], [1.6, 3, 1]];
        for (const x of [fb[0][0], fb[1][0]])
          for (const y of [fb[0][1], fb[1][1]])
            for (const z of [fb[0][2], fb[1][2]]) corners.push(raw([x, y, z]));
      }
      const xs = corners.map(c => c[0]), ys = corners.map(c => c[1]);
      const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
      const scale = Math.min(rect.w / Math.max(bw, .01), rect.h / Math.max(bh, .01)) * (push || 1);
      const ox = rect.x + rect.w / 2 - (Math.min(...xs) + Math.max(...xs)) / 2 * scale;
      const oy = rect.y + rect.h / 2 - (Math.min(...ys) + Math.max(...ys)) / 2 * scale;
      const proj = pt => {
        const r = raw(pt);
        return [ox + r[0] * scale, oy + r[1] * scale, r[2], r[3] * scale];
      };
      const light = [-.38, .78, .5];
      const drawFaces = faces.map(f => {
        const camPts = f.pts.map(toCam);
        const [a, b, c] = camPts;
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const nl = Math.hypot(...n) || 1; n = n.map(m => m / nl);
        const depth = camPts.reduce((s, p) => s + p[2], 0) / camPts.length;
        return { f, n, depth, screen: f.pts.map(proj) };
      }).filter(d => d.f.noCull || d.n[2] > .015)
        .sort((a, b) => a.depth - b.depth);
      for (const d of drawFaces) {
        const lum = Math.max(0, d.n[0] * light[0] + d.n[1] * light[1] + d.n[2] * light[2]);
        const rim = Math.pow(1 - Math.abs(d.n[2]), 2) * .22;
        const bright = d.f.flat ? 1 : lerp(shadeLo, shadeHi, lum) + rim;
        ctx.save();
        ctx.globalAlpha *= d.f.alpha;
        if (d.f.glow) { ctx.shadowColor = d.f.mat; ctx.shadowBlur = 26; }
        ctx.beginPath();
        d.screen.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.closePath();
        ctx.fillStyle = shade(d.f.mat, bright);
        ctx.fill();
        if (d.f.hatch) {
          ctx.clip();
          ctx.strokeStyle = P.edgeSoft; ctx.lineWidth = 1.1;
          const xs2 = d.screen.map(p => p[0]), ys2 = d.screen.map(p => p[1]);
          const x0 = Math.min(...xs2), x1 = Math.max(...xs2), y0 = Math.min(...ys2), y1 = Math.max(...ys2);
          ctx.beginPath();
          for (let x = x0 - (y1 - y0); x < x1; x += 9) { ctx.moveTo(x, y1); ctx.lineTo(x + (y1 - y0), y0); }
          ctx.stroke();
        }
        if (d.f.edge) {
          ctx.strokeStyle = d.f.edge;
          ctx.lineWidth = d.f.edgeW;
          ctx.lineJoin = 'round';
          ctx.stroke();
        }
        ctx.restore();
      }
      const drawLines = lines.map(l => ({
        l, depth: l.pts.reduce((s, p) => s + toCam(p)[2], 0) / l.pts.length,
        screen: l.pts.map(proj),
      })).sort((a, b) => a.depth - b.depth);
      for (const d of drawLines) {
        ctx.save();
        ctx.globalAlpha *= d.l.alpha;
        if (d.l.glow) { ctx.shadowColor = d.l.mat; ctx.shadowBlur = 20; }
        ctx.strokeStyle = d.l.mat;
        ctx.lineWidth = Math.max(1, d.l.width * scale / 260);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (d.l.dash) ctx.setLineDash(d.l.dash.map(v => v * scale / 260));
        ctx.beginPath();
        d.screen.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.stroke();
        ctx.setLineDash([]);
        if (d.l.dot) {
          ctx.fillStyle = d.l.mat;
          for (const [x, y] of [d.screen[0], d.screen[d.screen.length - 1]]) {
            ctx.beginPath(); ctx.arc(x, y, d.l.dot * scale / 260, 0, TAU); ctx.fill();
          }
        }
        ctx.restore();
      }
      return { proj, scale, ox, oy };
    };
    return S;
  }

  /* ---- volumetric part builders ------------------------------------ */
  /* Local space: part roughly x -1.15..1.15, z -.8..8, y thickness.
     tr positions the part in the exploded stack. */
  function buildPart(S, comp, tr, env) {
    const kind = String(comp.kind || comp.id || comp.label || '').toLowerCase()
      .replace(/[\s_]+/g, '-');
    const t = env.t, hi = !!comp.highlight;
    const acc = hi ? 'accent' : 'soft';
    const at = (dx, dy, dz, extra) => Object.assign({}, tr,
      { x: tr.x + (dx || 0) * (tr.s || 1), y: tr.y + (dy || 0) * (tr.s || 1),
        z: tr.z + (dz || 0) * (tr.s || 1) }, extra || {});
    const has = (...words) => words.some(w => kind.includes(w));

    if (Array.isArray(comp.parts) && comp.parts.length) {
      comp.parts.forEach((part, i) => {
        const px = (part.x || 0) / 44, pz = (part.y || 0) / 44;
        const mat = part.fill && part.fill !== 'fill' ? part.fill : (i === 0 ? 'body' : 'body2');
        if (part.shape === 'circle' || part.shape === 'ellipse')
          S.cyl(Math.max(.08, (part.r || 10) / 44), .3, mat, at(px, 0, pz));
        else if (part.shape === 'poly' && part.points)
          S.extrude(part.points.map(([x, y]) => [x / 44, y / 44]), .3, mat, at(0, 0, 0));
        else if (part.shape === 'line' && part.from && part.to)
          S.tube([[part.from[0] / 44, .1, part.from[1] / 44],
                  [part.to[0] / 44, .1, part.to[1] / 44]], part.stroke || 'ink', at(0, 0, 0), { width: 5 });
        else if (part.shape !== 'text')
          S.box(Math.max(.12, (part.w || 30) / 44), .3, Math.max(.12, (part.h || 20) / 44), mat, at(px, 0, pz));
      });
      return;
    }
    /* clock family */
    if (has('crystal', 'glass', 'bezel')) {
      S.ring(1.12, 1.0, .11, 'metal', at(0, 0, 0));
      S.cyl(.99, .05, 'glass', at(0, .05, 0), { alpha: .26, edge: S.P.edgeSoft });
      S.sphere(.99, 'glass', at(0, -.72, 0), { alpha: .09, edge: null });
      S.line([[.55, .16, -.4], [.2, .2, .15], [-.35, .16, .55]], 'paper', at(0, 0, 0),
             { width: 4, alpha: .8 });
      return;
    }
    if (has('dial', 'face', 'esfera')) {
      S.cyl(1.08, .14, 'body', at(0, 0, 0));
      S.ring(1.08, .94, .18, 'metal', at(0, .02, 0));
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU, big = i % 3 === 0;
        const r0 = big ? .6 : .7;
        S.line([[Math.cos(a) * r0, .1, Math.sin(a) * r0],
                [Math.cos(a) * .88, .1, Math.sin(a) * .88]],
               i === 0 ? 'accent' : 'dark', at(0, 0, 0), { width: big ? 8 : 5 });
      }
      S.cyl(.13, .22, 'dark', at(0, .12, 0));
      return;
    }
    if (has('hand', 'aguja', 'needle')) {
      S.ring(1.02, .94, .07, 'metal', at(0, -.04, 0), { alpha: .55 });
      S.cyl(.16, .2, 'dark', at(0, 0, 0));
      const hourA = -t * .12 + 2.2, minA = -t * .7 + .6;
      for (const [a, len, wdt, mat] of [[hourA, .62, .13, 'dark'], [minA, .95, .09, hi ? 'accent' : 'dark']]) {
        S.box(wdt, .09, len, mat, at(Math.sin(a) * len / 2, .1, -Math.cos(a) * len / 2, { ry: a }));
        S.box(wdt * .8, .08, .24, mat, at(-Math.sin(a) * .12, .1, Math.cos(a) * .12, { ry: a }));
      }
      S.cyl(.07, .3, 'accent', at(0, .12, 0));
      return;
    }
    if (has('mainspring', 'barrel', 'muelle')) {
      S.cyl(.92, .34, 'metal', at(0, 0, 0));
      S.ring(.92, .8, .4, 'dark', at(0, .02, 0));
      S.spiral(.14, .72, 4.5, .22, hi ? 'accent' : 'copper', at(0, 0, 0), { width: 6 });
      S.cyl(.15, .52, 'dark', at(0, .05, 0));
      S.box(.2, .2, .2, 'dark', at(0, .34, 0));
      return;
    }
    if (has('escapement', 'balance')) {
      S.ring(.85, .68, .16, 'gold', at(0, 0, 0, { ry: Math.sin(t * 6) * .5 }));
      for (let i = 0; i < 3; i++)
        S.box(1.35, .1, .14, 'gold', at(0, .02, 0, { ry: i * Math.PI / 3 + Math.sin(t * 6) * .5 }));
      S.spiral(.1, .45, 5, .2, 'accent', at(0, 0, 0), { width: 3.5 });
      S.cyl(.12, .4, 'dark', at(0, 0, 0));
      return;
    }
    if (has('case', 'caja', 'housing') && !has('mouse', 'shell')) {
      S.cyl(1.14, .42, 'metal', at(0, 0, 0));
      S.cyl(.96, .46, 'dark', at(0, .06, 0));
      S.ring(1.14, .96, .5, 'body2', at(0, .05, 0));
      S.cyl(.2, .3, 'metal', at(1.32, 0, 0, { rz: Math.PI / 2 }));
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * TAU;
        S.box(.07, .3, .07, 'dark', at(1.32, Math.cos(a) * .2, Math.sin(a) * .2));
      }
      for (const sx of [-.62, .62]) for (const sz of [-1, 1])
        S.box(.3, .26, .36, 'metal', at(sx, -.02, sz * 1.18, { rx: sz * .3 }));
      return;
    }
    if (has('clock', 'reloj', 'watch')) {
      buildPart(S, { kind: 'case', highlight: hi }, tr, env);
      buildPart(S, { kind: 'dial' }, at(0, .3, 0), env);
      buildPart(S, { kind: 'hands', highlight: hi }, at(0, .48, 0), env);
      return;
    }
    /* mouse / electronics */
    if (has('scroll', 'wheel', 'rueda') && !has('gear')) {
      S.cyl(.52, .34, 'dark', at(0, 0, 0, { rz: Math.PI / 2, ry: t * 1.4 }));
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * TAU + t * 1.4;
        S.box(.38, .1, .1, hi ? 'accent' : 'body2',
          at(0, Math.cos(a) * .52, Math.sin(a) * .52, { rx: -a }));
      }
      S.cyl(.1, .9, 'metal', at(0, 0, 0, { rz: Math.PI / 2 }));
      return;
    }
    if (has('button', 'boton', 'botón')) {
      const side = comp.side === 'right' || kind.includes('right') ? 1 : -1;
      S.plate(1.05, 1.5, .3, .3, 'body', at(side * .1, 0, 0, { rx: .1 }));
      S.plate(.8, 1.1, .16, .24, 'body2', at(side * .1, .2, -.08, { rx: .1 }));
      S.box(.16, .34, .16, 'dark', at(side * .1, -.3, .45));
      return;
    }
    if (has('shell', 'carcasa', 'mouse', 'base', 'bottom')) {
      const flip = has('base', 'bottom');
      S.plate(2.15, 3.0, .34, .85, flip ? 'body2' : 'body', at(0, 0, 0));
      S.plate(1.85, 2.6, .3, .75, flip ? 'dark' : 'body2', at(0, flip ? -.2 : .26, .08));
      S.plate(1.35, 1.9, .26, .6, flip ? 'body2' : 'body', at(0, flip ? -.42 : .5, .18));
      if (!flip) S.box(.1, .1, 1.5, 'dark', at(0, .62, -.55));
      else {
        S.cyl(.3, .12, 'dark', at(0, -.58, .2));
        for (const sx of [-.7, .7]) S.plate(.5, .8, .08, .2, 'paper', at(sx, -.56, -.9));
      }
      return;
    }
    if (has('switch', 'interruptor')) {
      S.box(.95, .55, .75, 'dark', at(0, 0, 0));
      S.box(.7, .18, .5, 'body2', at(0, .36, 0));
      S.cyl(.14, .34, hi ? 'accent' : 'soft', at(0, .58, 0));
      for (const dx of [-.3, 0, .3]) S.box(.08, .4, .08, 'gold', at(dx, -.45, 0));
      return;
    }
    if (has('encoder', 'codificador')) {
      S.cyl(.55, .5, 'body2', at(0, 0, 0));
      S.cyl(.42, .16, 'dark', at(0, .34, 0));
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU + t * 1.4;
        S.box(.09, .2, .09, i % 3 ? 'metal' : 'accent',
          at(Math.cos(a) * .48, .3, Math.sin(a) * .48));
      }
      S.cyl(.1, .5, 'metal', at(0, .6, 0));
      return;
    }
    if (has('pcb', 'circuit', 'motherboard', 'placa', 'board')) {
      S.plate(2.3, 1.65, .14, .12, 'green', at(0, 0, 0));
      const rand = (() => { let s = 12345; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; })();
      for (let i = 0; i < 9; i++) {
        const x0 = -1 + rand() * 2, z0 = -.65 + rand() * 1.3;
        S.line([[x0, .1, z0], [x0 + (rand() - .5) * .9, .1, z0],
                [x0 + (rand() - .5) * .9, .1, z0 + (rand() - .5) * .7]],
               'gold', at(0, 0, 0), { width: 2.6, alpha: .85 });
      }
      S.box(.72, .22, .72, 'dark', at(-.45, .18, -.2));
      S.box(.45, .18, .45, 'dark', at(.55, .16, .35));
      S.cyl(.17, .42, 'body2', at(.82, .28, -.45));
      S.cyl(.13, .34, 'dark', at(-.9, .24, .45));
      for (let i = 0; i < 6; i++) S.box(.12, .08, .2, 'gold', at(-.95 + i * .38, .1, .72));
      if (hi) S.line([[-1.05, .16, .6], [0, .16, .1], [1.05, .16, -.5]], 'accent',
                     at(0, 0, 0), { width: 5, glow: true });
      return;
    }
    if (has('sensor')) {
      S.box(.85, .45, .85, 'dark', at(0, .1, 0));
      S.cyl(.3, .3, 'body2', at(0, -.18, 0));
      S.sphere(.2, 'glass', at(0, -.3, 0), { alpha: .7 });
      S.cone(.42, .8, 'accent', at(0, -.75, 0, { rx: Math.PI }), { alpha: .3, glow: true, edge: null });
      for (const dx of [-.28, .28]) S.box(.08, .35, .08, 'gold', at(dx, .48, 0));
      return;
    }
    if (has('lens', 'lente')) {
      S.cyl(.62, .4, 'dark', at(0, 0, 0));
      S.ring(.62, .46, .48, 'metal', at(0, .04, 0));
      S.sphere(.44, 'glass', at(0, -.18, 0), { alpha: .65 });
      S.cyl(.16, .1, 'accent', at(0, .3, 0), { alpha: .8, glow: hi });
      return;
    }
    if (has('battery', 'bateria', 'batería', 'pila', 'cell')) {
      S.plate(1.7, 1.05, .42, .18, 'dark', at(0, 0, 0));
      S.plate(1.45, .8, .1, .12, hi ? 'accent' : 'soft', at(0, .26, 0));
      const charge = .35 + .6 * (.5 + .5 * Math.sin(t * 1.3));
      S.box(1.2 * charge, .12, .3, 'accent', at(-.6 + .6 * charge, .34, 0), { glow: true, edge: null });
      for (const dx of [-.5, .5]) S.box(.22, .18, .3, 'gold', at(dx, .1, -.62));
      return;
    }
    if (has('receiver', 'dongle', 'usb')) {
      S.box(.8, .4, 1.1, 'dark', at(0, 0, .15));
      S.box(.62, .3, .55, 'metal', at(0, 0, -.68));
      S.box(.4, .12, .3, 'soft', at(0, .05, -.7));
      S.cyl(.07, .1, 'accent', at(0, .26, .35), { glow: true });
      return;
    }
    if (has('keyboard', 'teclado')) {
      S.plate(2.5, 1.5, .22, .14, 'dark', at(0, 0, 0));
      for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
        const accentKey = r === 0 && c === 6;
        const press = Math.max(0, Math.sin(t * 2.4 + r * 1.7 + c)) * .05;
        S.box(.28, .2, .28, accentKey ? 'accent' : 'body',
          at(-.95 + c * .32, .2 - press, -.5 + r * .34));
      }
      return;
    }
    if (has('phone', 'screen', 'pantalla', 'display', 'telefono', 'teléfono')) {
      S.plate(1.35, 2.5, .2, .22, 'dark', at(0, 0, 0));
      S.plate(1.18, 2.3, .08, .16, hi ? 'soft' : 'glass', at(0, .15, 0), { alpha: .9 });
      S.cyl(.06, .06, 'dark', at(0, .22, -1.02));
      S.box(.5, .06, .1, 'accent', at(0, .22, .95), { glow: hi });
      return;
    }
    if (has('chip', 'processor', 'procesador', 'cpu', 'mcu', 'memory', 'memoria')) {
      S.box(1.25, .34, 1.25, 'dark', at(0, 0, 0));
      S.box(.7, .12, .7, 'body2', at(0, .23, 0));
      S.cyl(.09, .08, 'gold', at(-.45, .2, -.45));
      for (let i = 0; i < 5; i++) {
        const d = -.48 + i * .24;
        S.box(.14, .08, .3, 'gold', at(d, -.12, -.78));
        S.box(.14, .08, .3, 'gold', at(d, -.12, .78));
        S.box(.3, .08, .14, 'gold', at(-.78, -.12, d));
        S.box(.3, .08, .14, 'gold', at(.78, -.12, d));
      }
      return;
    }
    if (has('capacitor', 'condensador')) {
      S.cyl(.5, 1.0, 'dark', at(0, 0, 0));
      S.cyl(.5, .12, 'metal', at(0, .55, 0));
      S.box(.7, .06, .12, 'dark', at(0, .63, 0));
      S.box(.12, .06, .7, 'dark', at(0, .63, 0));
      S.box(.2, .8, .06, hi ? 'accent' : 'soft', at(0, 0, .5));
      return;
    }
    if (has('resistor', 'resistencia')) {
      S.cyl(.34, 1.15, 'copper', at(0, 0, 0, { rz: Math.PI / 2 }));
      for (let i = 0; i < 4; i++)
        S.cyl(.36, .12, ['accent', 'gold', 'dark', 'soft'][i],
          at(-.36 + i * .24, 0, 0, { rz: Math.PI / 2 }));
      S.tube([[-1.25, 0, 0], [-.58, 0, 0]], 'metal', at(0, 0, 0), { width: 4 });
      S.tube([[.58, 0, 0], [1.25, 0, 0]], 'metal', at(0, 0, 0), { width: 4 });
      return;
    }
    if (has('motor', 'engine')) {
      const electric = has('motor');
      S.cyl(.72, 1.5, electric ? 'body2' : 'dark', at(0, 0, 0, { rz: Math.PI / 2 }));
      for (let i = 0; i < 7; i++)
        S.cyl(.8, .09, 'metal', at(-.6 + i * .2, 0, 0, { rz: Math.PI / 2 }));
      S.cyl(.14, .8, 'metal', at(1.1, 0, 0, { rz: Math.PI / 2, ry: t * 3 }));
      S.box(.18, .5, .18, hi ? 'accent' : 'dark', at(1.42, .2, 0, { rx: t * 3 }));
      S.box(.7, .3, .9, 'dark', at(-.2, -.85, 0));
      if (!electric) for (let i = 0; i < 3; i++)
        S.cyl(.2, .5, 'metal', at(-.45 + i * .45, .8, 0));
      return;
    }
    if (has('gear', 'engranaje')) {
      S.gear(.78, 14, .3, hi ? 'accent' : 'gold', at(-.42, 0, .1, { ry: t * 1.1 }), { hub: 'dark' });
      S.gear(.52, 11, .26, 'metal', at(.62, .12, -.28, { ry: -t * 1.65 + .3 }), { hub: 'dark' });
      S.gear(.4, 9, .22, 'copper', at(.35, -.08, .62, { ry: t * 2.1 }), { hub: 'dark' });
      S.plate(2.0, 1.3, .1, .3, 'body2', at(0, -.34, 0), { alpha: .55 });
      return;
    }
    if (has('pulley', 'polea', 'belt', 'correa')) {
      S.torus(.62, .16, 'dark', at(-.55, 0, 0));
      S.torus(.42, .14, 'dark', at(.68, .1, 0));
      S.cyl(.16, .5, 'metal', at(-.55, 0, 0));
      S.cyl(.13, .5, 'metal', at(.68, .1, 0));
      S.line([[-.55, .18, -.62], [.68, .28, -.42]], hi ? 'accent' : 'soft', at(0, 0, 0), { width: 6 });
      S.line([[-.55, .18, .62], [.68, .28, .42]], hi ? 'accent' : 'soft', at(0, 0, 0), { width: 6 });
      return;
    }
    if (has('spring', 'resorte', 'muelle')) {
      S.helix(.55, 1.15, 6, hi ? 'accent' : 'metal', at(0, 0, 0), { width: 7 });
      S.cyl(.68, .12, 'dark', at(0, -.66, 0));
      S.cyl(.68, .12, 'dark', at(0, .66, 0));
      return;
    }
    if (has('screw', 'tornillo', 'bolt')) {
      S.cyl(.52, .3, 'metal', at(0, .55, 0));
      S.box(.8, .12, .16, 'dark', at(0, .72, 0, { ry: .6 }));
      S.cyl(.26, 1.0, 'body2', at(0, -.1, 0));
      for (let i = 0; i < 6; i++) S.torus(.27, .05, 'metal', at(0, -.48 + i * .16, 0));
      S.cone(.26, .4, 'body2', at(0, -.8, 0, { rx: Math.PI }));
      return;
    }
    if (has('led', 'bulb', 'bombilla', 'foco', 'lamp')) {
      S.sphere(.58, hi ? 'accent' : 'glass', at(0, .25, 0), { alpha: .85, glow: true });
      S.cyl(.34, .45, 'metal', at(0, -.45, 0));
      for (let i = 0; i < 3; i++) S.torus(.35, .045, 'dark', at(0, -.6 + i * .16, 0));
      S.line([[0, -.2, 0], [-.18, .25, 0], [0, .5, 0], [.18, .25, 0], [0, -.2, 0]],
             'accent', at(0, 0, 0), { width: 4, glow: true });
      return;
    }
    if (has('speaker', 'altavoz', 'bocina')) {
      S.ring(.85, .68, .3, 'dark', at(0, 0, 0));
      S.cone(.68, .55, 'body2', at(0, -.1, 0, { rx: Math.PI }));
      S.sphere(.3, hi ? 'accent' : 'soft', at(0, .18, 0));
      S.cyl(.4, .4, 'metal', at(0, -.5, 0));
      return;
    }
    if (has('antenna', 'antena')) {
      S.cyl(.42, .3, 'dark', at(0, -.7, 0));
      S.tube([[0, -.55, 0], [.12, .3, 0], [.3, 1.05, 0]], 'metal', at(0, 0, 0), { width: 6 });
      S.sphere(.13, 'accent', at(.3, 1.1, 0), { glow: hi });
      for (let i = 0; i < 3; i++) {
        const r = .35 + i * .3, a = t * 2 - i * .8;
        S.line([[.3 + Math.cos(a) * r * .4, 1.1 + Math.sin(a) * r * .2, -.2],
                [.3 + r, 1.1 + r * .45, -.2]], 'accent', at(0, 0, 0),
               { width: 3.5, alpha: .75 - i * .2 });
      }
      return;
    }
    if (has('cable', 'wire', 'alambre')) {
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const f = i / 40;
        pts.push([lerp(-1.15, 1.15, f), Math.sin(f * Math.PI * 2 + t * 1.5) * .16,
                  Math.sin(f * Math.PI) * .45]);
      }
      S.tube(pts, hi ? 'accent' : 'dark', at(0, 0, 0), { width: 8 });
      S.box(.4, .34, .4, 'body2', at(-1.25, 0, 0));
      S.box(.4, .34, .4, 'body2', at(1.25, 0, 0));
      return;
    }
    if (has('heart', 'corazon', 'corazón')) {
      const beat = 1 + Math.max(0, Math.sin(t * 4.4)) * .07;
      S.sphere(.62, 'accent', at(-.34, .32, 0, { s: (tr.s || 1) * beat }));
      S.sphere(.62, 'accent', at(.34, .32, 0, { s: (tr.s || 1) * beat }));
      S.cone(.78, 1.25, 'accent', at(0, -.42, 0, { rx: Math.PI, s: (tr.s || 1) * beat }));
      S.tube([[-.2, .85, 0], [-.25, 1.25, 0]], 'soft', at(0, 0, 0), { width: 9 });
      S.tube([[.3, .85, 0], [.45, 1.2, .1]], 'accent', at(0, 0, 0), { width: 9 });
      return;
    }
    if (has('eye', 'ojo')) {
      S.sphere(.85, 'paper', at(0, 0, 0));
      S.cyl(.42, .18, 'soft', at(0, .62, .45, { rx: .9 }));
      S.cyl(.2, .2, 'dark', at(0, .68, .52, { rx: .9 }));
      S.tube([[-1.0, .3, .55], [0, .85, .7], [1.0, .3, .55]], 'dark', at(0, 0, 0), { width: 6 });
      return;
    }
    if (has('plane', 'avion', 'avión', 'airframe')) {
      S.cyl(.42, 2.3, 'body', at(0, 0, 0, { rz: Math.PI / 2 }));
      S.cone(.42, .7, 'body', at(1.45, 0, 0, { rz: -Math.PI / 2 }));
      S.box(.85, .1, 2.0, hi ? 'accent' : 'body2', at(-.1, .05, 0));
      S.box(.5, .65, .1, 'accent', at(-1.15, .4, 0));
      S.box(.45, .09, .95, 'body2', at(-1.15, .05, 0));
      for (let i = 0; i < 5; i++) S.cyl(.07, .06, 'dark', at(-.7 + i * .35, .28, .34, { rx: Math.PI / 2 }));
      return;
    }
    if (has('rocket', 'cohete')) {
      S.cyl(.55, 1.7, 'body', at(0, .1, 0));
      S.cone(.55, .85, 'accent', at(0, 1.35, 0));
      S.cyl(.24, .14, 'glass', at(0, .55, .5, { rx: Math.PI / 2 }), { alpha: .9 });
      for (let i = 0; i < 3; i++) {
        const a = i / 3 * TAU;
        S.box(.12, .75, .55, 'accent', at(Math.cos(a) * .62, -.75, Math.sin(a) * .62, { ry: -a }));
      }
      S.cone(.34, .8 + Math.sin(t * 9) * .12, 'gold', at(0, -1.35, 0, { rx: Math.PI }),
             { alpha: .85, glow: true });
      return;
    }
    if (has('bridge', 'puente')) {
      S.box(2.5, .22, .8, 'body2', at(0, 0, 0));
      for (const dx of [-.95, .95]) S.box(.28, 1.5, .28, 'metal', at(dx, .55, 0));
      for (let i = 0; i <= 8; i++) {
        const x = lerp(-.95, .95, i / 8), y = 1.28 - Math.cos((i / 8 - .5) * Math.PI) * .55;
        S.line([[x, y, .3], [x, .12, .3]], hi ? 'accent' : 'dark', at(0, 0, 0), { width: 3 });
        if (i < 8) {
          const x2 = lerp(-.95, .95, (i + 1) / 8), y2 = 1.28 - Math.cos(((i + 1) / 8 - .5) * Math.PI) * .55;
          S.line([[x, y, .3], [x2, y2, .3]], 'dark', at(0, 0, 0), { width: 4 });
        }
      }
      return;
    }
    if (has('plant', 'planta')) {
      S.cone(.62, .8, 'copper', at(0, -.65, 0, { rx: Math.PI }));
      S.tube([[0, -.3, 0], [.06, .45, 0]], 'green', at(0, 0, 0), { width: 7 });
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU + Math.sin(t * 1.2 + i) * .08;
        S.sphere(.34, 'green', at(Math.cos(a) * .48, .62 + (i % 2) * .28, Math.sin(a) * .48));
      }
      return;
    }
    if (has('surface', 'desk', 'superficie')) {
      S.plate(2.5, 1.8, .16, .12, 'body2', at(0, 0, 0));
      S.plate(2.2, 1.5, .08, .1, 'soft', at(0, .12, 0), { alpha: .6 });
      return;
    }
    if (has('computer', 'laptop', 'monitor')) {
      S.plate(1.9, .16, 1.35, .08, 'dark', at(0, .45, -.35, { rx: Math.PI / 2 - .18 }));
      S.plate(1.65, .08, 1.1, .06, 'soft', at(0, .48, -.24, { rx: Math.PI / 2 - .18 }), { alpha: .9 });
      S.plate(1.9, 1.25, .14, .08, 'body2', at(0, -.45, .25));
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++)
        S.box(.22, .07, .22, 'dark', at(-.68 + c * .27, -.34, .05 + r * .3));
      return;
    }
    if (has('car', 'truck', 'train', 'boat')) {
      S.box(2.0, .55, .95, hi ? 'accent' : 'body', at(0, -.1, 0));
      S.box(1.05, .55, .85, 'glass', at(-.1, .42, 0), { alpha: .85 });
      for (const dx of [-.68, .68]) for (const dz of [-.5, .5]) {
        S.cyl(.3, .18, 'dark', at(dx, -.48, dz, { rx: Math.PI / 2 }));
        S.cyl(.13, .2, 'metal', at(dx, -.48, dz, { rx: Math.PI / 2 }));
      }
      return;
    }
    /* unknown kind: specific ribbed housing, hashed proportions */
    const h1 = hash(kind || comp.label || 'part');
    const wdt = 1.7 + h1 * .7, dep = 1.05 + hash(kind + 'd') * .55;
    S.plate(wdt, dep, .42, .2, 'body', at(0, 0, 0));
    S.plate(wdt * .78, dep * .72, .3, .16, 'body2', at(0, .34, 0));
    const ribs = 3 + Math.floor(h1 * 4);
    for (let i = 0; i < ribs; i++)
      S.box(.1, .22, dep * .8, hi ? 'accent' : 'metal',
        at(-wdt * .32 + i * (wdt * .64 / Math.max(ribs - 1, 1)), .55, 0));
    S.cyl(.3, .34, 'dark', at(wdt * .22, .55, 0));
    S.cyl(.15, .2, acc, at(wdt * .22, .78, 0), { glow: hi });
    for (const dx of [-wdt / 2 + .22, wdt / 2 - .22])
      for (const dz of [-dep / 2 + .22, dep / 2 - .22])
        S.cyl(.09, .14, 'metal', at(dx, .28, dz));
  }

  /* ---- exploded stack (teardown / hardcore / blueprint) ------------ */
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

  function drawExploded(ctx, w, h, opts) {
    const o = opts || {};
    const mode = o.mode || 'teardown';
    const t = o.t || 0, p = clamp(o.p == null ? 1 : o.p);
    const vertical = h > w, u = Math.min(w, h);
    const comps = (o.components || []).map((c, i) => Object.assign({}, c,
      { _i: i, layer: c.layer == null ? i : c.layer }));
    if (!comps.length) return null;
    const layers = [...new Set(comps.map(c => c.layer))].sort((a, b) => a - b);
    const rows = layers.length;
    const palettes = {
      teardown: { body: '#d8d5cc', body2: '#8a929c', metal: '#aeb6bf', dark: '#2b2f36',
        accent: '#ff6b3d', soft: '#8fb8c9', glass: '#bcd6e2', copper: '#c97e4a',
        green: '#2e7d54', gold: '#d9a84e', paper: '#f2f0e9', ink: '#14161a',
        edge: 'rgba(10,11,14,.55)', edgeSoft: 'rgba(242,240,233,.5)' },
      hardcore: { body: '#f4f3ee', body2: '#dcdcd8', metal: '#c9c9c4', dark: '#4a4a49',
        accent: '#ff4d1a', soft: '#bcbcb8', glass: '#e8e8e2', copper: '#9a9a94',
        green: '#d8d8d2', gold: '#b8b8b0', paper: '#f6f5f0', ink: '#141414',
        edge: 'rgba(20,20,20,.92)', edgeSoft: 'rgba(20,20,20,.45)' },
      blueprint: { body: '#2a58a6', body2: '#22497f', metal: '#3565b4', dark: '#18336b',
        accent: '#7db8ef', soft: '#94b8df', glass: '#2f5a92', copper: '#94b8df',
        green: '#22497f', gold: '#e7f0f9', paper: '#e7f0f9', ink: '#e7f0f9',
        edge: 'rgba(231,240,249,.95)', edgeSoft: 'rgba(231,240,249,.55)' },
    };
    const S = makeScene(palettes[mode] || palettes.teardown, {
      shadeLo: mode === 'teardown' ? .38 : mode === 'hardcore' ? .82 : .72,
      shadeHi: mode === 'teardown' ? 1.14 : mode === 'hardcore' ? 1.02 : 1.08,
    });
    /* subject rect leaves a label column on the right */
    const rect = o.rect || (vertical
      ? { x: w * .015, y: h * .115, w: w * .575, h: h * .735 }
      : { x: w * .03, y: h * .12, w: w * .60, h: h * .74 });
    const labelX = o.labelX || (vertical ? w * .625 : w * .665);
    const spacing = rows > 1 ? Math.max(1.0, Math.min(1.95,
      (vertical ? 9.6 : 8.8) / (rows - 1))) : 1;
    const tilt = vertical ? .12 : .34; /* diagonal exploded axis */
    const partMul = vertical ? 1.12 : 1.12;
    const placed = [];
    let explodeSum = 0;
    layers.forEach((layer, row) => {
      const rowComps = comps.filter(c => c.layer === layer);
      const cue = compressCue(rowComps[0].cueAt != null ? rowComps[0].cueAt : null);
      const start = cue != null ? cue : (rows === 1 ? .03 : .03 + .52 * (row / Math.max(rows - 1, 1)));
      const e = easeInOut(clamp((p - start) / .2));
      explodeSum += e;
      const explodedY = ((rows - 1) / 2 - row) * spacing;
      const assembledY = ((rows - 1) / 2 - row) * .17;
      const y = lerp(assembledY, explodedY, e) + Math.sin(t * 1.05 + row * 1.9) * .035 * e;
      const x = explodedY * tilt * e;
      rowComps.forEach((comp, idx) => {
        const n = rowComps.length;
        const scale = Math.max(.45, Math.min(1.6, comp.scale == null ? 1 : comp.scale))
          * (n > 1 ? .8 : 1) * (rows >= 7 ? .9 : 1) * partMul;
        const px = x + (idx - (n - 1) / 2) * 2.05 * scale;
        const pz = (idx % 2 ? .22 : -.1) * (n > 1 ? 1 : 0);
        const tr = { x: px, y, z: pz, s: scale, ry: Math.sin(t * .35 + row) * .05 * e };
        buildPart(S, comp, tr, { t, mode });
        placed.push({ comp, row, x: px, y, z: pz, scale, e, start,
                      anchor: [px + 1.18 * scale, y + .12, pz + .3] });
      });
    });
    const explodeAvg = explodeSum / rows;
    /* guide axis + accent path through the stack */
    const centers = layers.map((layer, row) => {
      const first = placed.find(pl => pl.row === row);
      return [first.x - (placed.filter(pl => pl.row === row).length > 1
        ? (placed.filter(pl => pl.row === row).length - 1) * 1.025 * first.scale : 0),
        first.y, first.z];
    });
    if (rows > 1) {
      S.line(centers, mode === 'blueprint' ? 'soft' : 'edgeSoft', {},
             { width: 2, dash: [10, 8], alpha: .65 });
      const pulseF = (t * .22) % 1;
      const seg = Math.min(rows - 2, Math.floor(pulseF * (rows - 1)));
      const local = pulseF * (rows - 1) - seg;
      const pp = centers[seg].map((v, i) => lerp(v, centers[seg + 1][i], local));
      S.sphere(.09, 'accent', { x: pp[0], y: pp[1], z: pp[2] + .5 }, { glow: true, edge: null });
    }
    /* floor shadow (teardown) / section hatch disc (hardcore) */
    const bottomY = Math.min(...placed.map(pl => pl.y)) - spacing * .62;
    if (mode === 'teardown') {
      const shadowPts = [];
      for (let i = 0; i <= 28; i++) {
        const a = i / 28 * TAU;
        shadowPts.push([Math.cos(a) * 1.9 + bottomY * tilt * .4, bottomY, Math.sin(a) * .95]);
      }
      S.face(shadowPts, '#000000', {}, { alpha: .42, edge: null, flat: true, noCull: true });
    }
    const hero = placed.find(pl => pl.comp.highlight) || placed[Math.floor(rows / 2)];
    if (mode === 'hardcore' && hero) {
      const disc = [];
      for (let i = 0; i <= 32; i++) {
        const a = i / 32 * TAU;
        disc.push([hero.x + Math.cos(a) * 1.55 * hero.scale, hero.y - .28,
                   hero.z + Math.sin(a) * 1.05 * hero.scale]);
      }
      S.face(disc, '#e3e1d8', {}, { alpha: .5, hatch: true, edge: S.P.edgeSoft, noCull: true });
    }
    const cam = mode === 'blueprint'
      ? { yaw: -.58 + Math.sin(t * .22) * .05, pitch: .6, ortho: true }
      : { yaw: -.62 + Math.sin(t * .26) * .09 + p * .16,
          pitch: .40 + Math.cos(t * .21) * .04, dist: 16 };
    const fitPoints = [];
    layers.forEach((layer, row) => {
      const ey = ((rows - 1) / 2 - row) * spacing, ex = ey * tilt;
      const rowScale = Math.max(...placed.filter(pl => pl.row === row).map(pl => pl.scale), 1);
      const rowHalfW = (placed.filter(pl => pl.row === row).length > 1
        ? 2.1 * rowScale : 1.42 * rowScale);
      for (const dx of [-rowHalfW, rowHalfW])
        for (const dy of [-.62, .62])
          for (const dz of [-1.15 * rowScale, 1.15 * rowScale])
            fitPoints.push([ex + dx, ey + dy, dz]);
    });
    const fitBox = { points: fitPoints };
    const view = S.render(ctx, cam, rect, fitBox, 1.42 - .42 * explodeAvg + p * .03);

    /* ---- labels: index + name + spec, leader to the part ---- */
    const inkCol = mode === 'teardown' ? '#f2f0e9' : mode === 'blueprint' ? '#e7f0f9' : '#141414';
    const specCol = mode === 'teardown' ? 'rgba(242,240,233,.62)'
      : mode === 'blueprint' ? 'rgba(231,240,249,.68)' : '#5a5955';
    const accentCol = mode === 'blueprint' ? '#e7f0f9' : '#ff4d1a';
    const labelled = placed.filter(pl => pl.comp.label);
    const nameSize = u * .036, specSize = u * .0255;
    const minGap = Math.max(u * .072, (rect.h) / Math.max(labelled.length, 1));
    let cursor = -Infinity;
    for (const pl of labelled) {
      pl.anchorScreen = view.proj(pl.anchor);
      pl.labelY = Math.max(pl.anchorScreen[1], cursor + minGap);
      cursor = pl.labelY;
    }
    const overflow = cursor - (rect.y + rect.h);
    if (overflow > 0) labelled.forEach(pl => { pl.labelY -= overflow; });
    labelled.forEach((pl, li) => {
      const lp = easeOut(clamp((p - pl.start - .1) / .14));
      if (lp <= 0) return;
      const [ax, ay] = pl.anchorScreen;
      const ly = pl.labelY;
      const elbowX = labelX - u * .035;
      ctx.save();
      ctx.globalAlpha = lp;
      ctx.strokeStyle = mode === 'hardcore' ? 'rgba(20,20,20,.6)' : 'rgba(231,240,249,.55)';
      ctx.lineWidth = Math.max(1.4, u * .0016);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(lerp(ax, elbowX, lp), lerp(ay, ly, lp));
      ctx.lineTo(lerp(ax, labelX - u * .012, lp), ly);
      ctx.stroke();
      if (mode === 'blueprint') {
        ctx.beginPath(); ctx.arc(ax, ay, u * .021, 0, TAU);
        ctx.fillStyle = 'rgba(24,51,107,.92)'; ctx.fill();
        ctx.strokeStyle = '#e7f0f9'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#e7f0f9'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `700 ${u * .024}px ui-monospace, monospace`;
        ctx.fillText(String(li + 1), ax, ay + 1);
      } else {
        ctx.fillStyle = accentCol;
        ctx.beginPath(); ctx.arc(ax, ay, Math.max(3, u * .006), 0, TAU); ctx.fill();
        ctx.strokeStyle = inkCol; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(ax, ay, Math.max(6, u * .011), 0, TAU); ctx.stroke();
      }
      if (lp > .55) {
        const maxW = w - labelX - u * .035;
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.font = `800 ${specSize}px ui-monospace, monospace`;
        ctx.fillStyle = accentCol;
        const idx = String(li + 1).padStart(2, '0');
        ctx.fillText(idx, labelX, ly - nameSize * .72);
        const idxW = ctx.measureText(idx).width + u * .014;
        const name = mode === 'hardcore' ? String(pl.comp.label).toUpperCase() : String(pl.comp.label);
        let fs = nameSize;
        ctx.font = `${mode === 'hardcore' ? 700 : 800} ${fs}px Arial, sans-serif`;
        const longest = Math.max(...name.split(/\s+/).map(word => ctx.measureText(word).width), 1);
        if (longest > maxW - idxW) {
          fs = Math.max(u * .03, fs * (maxW - idxW) / longest);
          ctx.font = `${mode === 'hardcore' ? 700 : 800} ${fs}px Arial, sans-serif`;
        }
        const lines = wrapText(ctx, name, maxW - idxW, 2);
        ctx.fillStyle = pl.comp.highlight && mode !== 'blueprint' ? accentCol : inkCol;
        lines.forEach((line, i) => {
          const ty = ly + (i - (lines.length - 1) / 2) * fs * 1.08 + fs * .34;
          if (mode === 'teardown') {
            ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,11,14,.85)'; ctx.lineJoin = 'round';
            ctx.strokeText(line, labelX + idxW, ty);
          }
          ctx.fillText(line, labelX + idxW, ty);
        });
        const spec = pl.comp.note || pl.comp.dimension || '';
        if (spec) {
          ctx.font = `600 ${specSize}px ui-monospace, monospace`;
          ctx.fillStyle = specCol;
          ctx.fillText(String(spec), labelX + idxW,
            ly + lines.length * fs * .58 + specSize * 1.05, maxW - idxW);
        }
      }
      ctx.restore();
    });

    /* ---- dimensions + section line (hardcore) ---- */
    if (mode === 'hardcore' && rows > 1) {
      const top = view.proj(centers[0]), bot = view.proj(centers[centers.length - 1]);
      const dx = Math.max(u * .045, rect.x + u * .02);
      const dp = easeInOut(clamp((p - .45) / .35));
      ctx.save();
      ctx.strokeStyle = 'rgba(20,20,20,.75)'; ctx.fillStyle = '#141414'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(dx, top[1]); ctx.lineTo(dx, lerp(top[1], bot[1], dp)); ctx.stroke();
      for (const y of [top[1], bot[1]]) {
        ctx.beginPath(); ctx.moveTo(dx - u * .014, y); ctx.lineTo(dx + u * .014, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(dx + u * .02, y); ctx.lineTo(top[0] - u * .06, y);
        ctx.globalAlpha = .3; ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (o.dimensionLabel && dp > .6) {
        ctx.save();
        ctx.translate(dx - u * .028, (top[1] + bot[1]) / 2); ctx.rotate(-Math.PI / 2);
        ctx.font = `700 ${u * .03}px ui-monospace, monospace`; ctx.textAlign = 'center';
        ctx.lineWidth = 5; ctx.strokeStyle = '#f6f5f0'; ctx.lineJoin = 'round';
        ctx.strokeText(String(o.dimensionLabel), 0, 0);
        ctx.fillText(String(o.dimensionLabel), 0, 0);
        ctx.restore();
      }
      if (hero) {
        const hy = view.proj([hero.x, hero.y, hero.z])[1];
        const lp = easeOut(clamp((p - .3) / .4));
        ctx.strokeStyle = '#ff4d1a'; ctx.lineWidth = 1.6;
        ctx.setLineDash([u * .03, u * .012, u * .008, u * .012]);
        ctx.lineDashOffset = -t * u * .03;
        ctx.beginPath(); ctx.moveTo(rect.x, hy);
        ctx.lineTo(lerp(rect.x, labelX - u * .05, lp), hy); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#ff4d1a';
        ctx.font = `800 ${u * .032}px ui-monospace, monospace`; ctx.textAlign = 'left';
        ctx.fillText('A', rect.x, hy - u * .018);
        if (lp > .9) { ctx.textAlign = 'right'; ctx.fillText('A', labelX - u * .05, hy - u * .018); }
      }
      ctx.restore();
    }
    const result = { placed, labelCount: labelled.length, rows, explodeAvg,
                     rect, labelX, nameSize, specSize };
    if (typeof window !== 'undefined') window.__TECH3D_LAST__ = result;
    return result;
  }

  /* elements[] -> components[] (legacy authored scenes) */
  function elementsToComponents(elements) {
    return (elements || []).map((el, i) => ({
      id: el.id || ('el-' + i), label: el.label, kind: el.kind,
      layer: i, scale: clamp((el.size || 30) / 30, .6, 1.45),
      highlight: el.tone === 'accent', note: el.note, cueAt: el.cueAt,
    }));
  }
  function extractComponents(scene) {
    if (!scene) return null;
    const lists = [
      scene.lemo && scene.lemo.components,
      scene.styleScene && scene.styleScene.components,
      scene.styleScene && scene.styleScene.model && scene.styleScene.model.components,
      scene.lemo && scene.lemo.model && scene.lemo.model.components,
      scene.components,
    ];
    for (const list of lists) if (Array.isArray(list) && list.length) return list;
    return null;
  }

  window.VESTech3D = {
    version: 1, clamp, lerp, easeOut, easeInOut, shade, mix, hash,
    makeScene, buildPart, drawExploded, elementsToComponents,
    extractComponents, wrapText, compressCue,
  };
})();
