/* Firefly pointillism: element silhouettes sampled into hundreds of
   glowing points that swarm in from the dark and gather into form. */
(() => {
  'use strict';
  const P = { main: '#ffe9a8', accent: '#ffd76a', soft: '#fff6dd', ink: '#fff3d6' };
  const cache = {};
  function samplePoints(K, kind) {
    if (cache[kind]) return cache[kind];
    const S = 132, cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const c = cv.getContext('2d');
    K.element(c, kind, S / 2, S / 2, S * .92, '#ffffff');
    const d = c.getImageData(0, 0, S, S).data, pts = [];
    const step = 3;
    const filled = (x, y) => x >= 0 && y >= 0 && x < S && y < S &&
      d[((y | 0) * S + (x | 0)) * 4 + 3] > 110;
    for (let y = step / 2; y < S; y += step) for (let x = step / 2; x < S; x += step) {
      if (!filled(x, y)) continue;
      /* outline points (a neighbour is empty) carry the form; interior
         points are sparse fill so silhouettes never become solid blobs */
      const edge = !filled(x - step, y) || !filled(x + step, y) ||
        !filled(x, y - step) || !filled(x, y + step);
      pts.push([x / S - .5, y / S - .5, edge ? 1 : 0]);
    }
    cache[kind] = pts.length ? pts : [[0, 0]];
    return cache[kind];
  }
  VES.registerStyle('lemo:firefly-pointillism', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const pr = rp;
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#02040a'); bg.addColorStop(.62, '#06101c'); bg.addColorStop(1, '#030a08');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    /* ambient fireflies / stars */
    const rand = K.rng(31);
    ctx.save();
    for (let i = 0; i < 95; i++) {
      const x = rand() * w, y = rand() * h * .78, tw = .25 + .75 * Math.abs(Math.sin(t * 3 + i * 1.7));
      ctx.globalAlpha = .05 + .3 * tw * tw * rand();
      ctx.fillStyle = i % 5 ? '#ffeec0' : '#cfe8ff';
      ctx.beginPath(); ctx.arc(x, y, st.u * (.0016 + rand() * .0026), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    /* hill silhouette with dotted glowing rim */
    const hillY = x => h * (st.vertical ? .74 : .78) - Math.sin(x / w * Math.PI) * h * .055;
    ctx.fillStyle = '#04120c';
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 40) ctx.lineTo(x, hillY(x));
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    ctx.save();
    for (let x = st.u * .01; x < w; x += st.u * .016) {
      const tw = .5 + .5 * Math.sin(t * 6 + x * .05);
      ctx.globalAlpha = .35 + .6 * tw;
      ctx.fillStyle = '#ffe9a8';
      ctx.shadowColor = '#ffd76a'; ctx.shadowBlur = st.u * .012;
      ctx.beginPath(); ctx.arc(x, hillY(x), st.u * .0035, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    /* sparse grass points below the rim so the hill is points, not a slab */
    ctx.save();
    const grass = K.rng(53);
    for (let i = 0; i < 260; i++) {
      const gx = grass() * w;
      const gy = hillY(gx) + Math.pow(grass(), 1.8) * h * .13;
      ctx.globalAlpha = .12 + grass() * .4;
      ctx.fillStyle = i % 4 ? '#cfe8a8' : '#ffe9a8';
      ctx.beginPath(); ctx.arc(gx, gy, st.u * .0028, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    /* gathered point silhouettes */
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.14 : 1.68);
    const items = m.elements || [];
    const centroid = items.length
      ? items.reduce((a, e) => a + e.at[0], 0) / items.length : 50;
    const shiftX = (50 - centroid) / 100 * w * .86;
    const placed = items.map(item => {
      const size = Math.min(base * (item.size || 26) / 100, st.u * .46);
      const x = w * .07 + item.at[0] / 100 * w * .86 + shiftX;
      return { item, size, x,
        y: item.at[1] >= 50 ? hillY(x) - size * .44 : h * .16 + item.at[1] / 100 * h * .52 };
    });
    for (let iter = 0; iter < 32; iter++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i], b = placed[j];
        let dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
        const min = (a.size + b.size) * .54;
        if (dist < min) {
          if (dist < .001) { dx = 1; dy = 0; dist = 1; }
          const push = (min - dist) / 2, ux = dx / dist, uy = dy / dist;
          a.x -= ux * push; b.x += ux * push; a.y -= uy * push; b.y += uy * push;
          moved = true;
        }
      }
      for (const q of placed) {
        q.x = Math.max(q.size * .52, Math.min(w - q.size * .52, q.x));
        if (q.item.at[1] >= 50) q.y = hillY(q.x) - q.size * .44;
      }
      if (!moved) break;
    }
    placed.forEach(({ item, x, y, size }, i) => {
      const phase = K.easeInOut(K.stagger(pr, i, .12, .5));
      if (phase <= 0) return;
      const pts = samplePoints(K, item.kind);
      const color = P[item.tone] || P.main;
      const sr = K.rng(100 + i * 17);
      ctx.save();
      ctx.shadowColor = color; ctx.shadowBlur = st.u * .014;
      pts.forEach(([nx, ny, edge], j) => {
        const a = sr() * Math.PI * 2, dist = (0.28 + sr() * .75) * size;
        const sx = x + Math.cos(a) * dist, sy = y + Math.sin(a) * dist * .72 - size * .25;
        const tx = x + nx * size * 1.06, ty = y + ny * size * 1.06;
        const drift = (1 - phase) * st.u * .02;
        const px = K.lerp(sx, tx, phase) + Math.sin(t * 7 + j * .9) * (st.u * .0022 + drift * .3);
        const py = K.lerp(sy, ty, phase) + Math.cos(t * 6.1 + j * 1.3) * (st.u * .0022 + drift * .3);
        const tw = .62 + .38 * Math.sin(t * 5 + j * 2.39);
        /* interior fill stays dim and small; outline points are the form */
        ctx.globalAlpha = phase * tw * (edge ? 1 : .34);
        ctx.fillStyle = j % 9 ? color : '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1, size * (edge ? .017 : .0105)) * (j % 13 ? 1 : 1.5), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      if (phase > .9 && item.label) {
        ctx.save(); ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.shadowColor = '#ffd76a'; ctx.shadowBlur = st.u * .02;
        ctx.font = `600 ${st.u * .03}px Georgia, serif`;
        const ly = Math.min(y + size * .64, hillY(x) + st.u * .07);
        const tw2 = ctx.measureText(item.label).width;
        ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(2,8,6,.72)';
        ctx.beginPath(); ctx.ellipse(x, ly - st.u * .011, tw2 / 2 + st.u * .03, st.u * .03, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = P.ink;
        ctx.fillText(item.label, x, ly, st.u * .44);
        ctx.restore();
      }
    });
    /* a few wanderers crossing the frame */
    ctx.save(); ctx.shadowColor = '#ffd76a'; ctx.shadowBlur = st.u * .025; ctx.fillStyle = '#fff3c4';
    for (let i = 0; i < 7; i++) {
      const fx = ((i * .17 + t * .05 * (1 + i * .13)) % 1.1) * w;
      const fy = h * (.3 + .09 * i) + Math.sin(t * 8 + i * 2.2) * st.u * .025;
      ctx.globalAlpha = .5 + .5 * Math.sin(t * 11 + i * 3);
      ctx.beginPath(); ctx.arc(fx, fy, st.u * .005, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    K.vignette(ctx, w, h, .5);
    ctx.save(); ctx.shadowColor = 'rgba(255,214,106,.8)'; ctx.shadowBlur = st.u * .025;
    K.title(ctx, st, scene.title, P.ink, { weight: 600, font: 'Georgia, serif', size: .056 });
    ctx.restore();
    if (m.note) {
      ctx.save(); ctx.fillStyle = '#e8d9ae';
      ctx.font = `500 ${st.u * .033}px Georgia, serif`;
      ctx.fillText(m.note, st.mx, h * (st.vertical ? .84 : .9), st.mw);
      ctx.restore();
    }
  }});
})();
