/* Lidar survey: a sweeping laser paints point-cloud forms out of
   darkness. Points are sampled from each element's silhouette and
   revealed as the scan plane passes. Illustrative scan only. */
(() => {
  const P = { ink: '#dff4ff', main: '#39d0ff', accent: '#ffd23f', soft: '#7cfc9a' };
  const cache = {};
  function pointsFor(K, kind, size) {
    const key = kind + ':' + Math.round(size);
    if (cache[key]) return cache[key];
    const box = Math.ceil(size * 1.5);
    const off = document.createElement('canvas');
    off.width = box; off.height = box;
    const octx = off.getContext('2d');
    K.element(octx, kind, box / 2, box / 2, size, '#ffffff');
    const data = octx.getImageData(0, 0, box, box).data;
    const pts = [], step = Math.max(3, Math.round(size / 48));
    for (let y = 0; y < box; y += step)
      for (let x = 0; x < box; x += step)
        if (data[(y * box + x) * 4 + 3] > 40)
          pts.push([x - box / 2 + (K.hash(x * 3 + y) - .5) * step,
                    y - box / 2 + (K.hash(y * 5 + x) - .5) * step]);
    cache[key] = pts;
    return pts;
  }
  VES.registerStyle('lemo:lidar-survey', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    const bg = ctx.createRadialGradient(w / 2, h * .42, st.u * .08, w / 2, h * .5, Math.max(w, h) * .75);
    bg.addColorStop(0, '#0a1622'); bg.addColorStop(1, '#02060b');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    /* ground plane grid, receding */
    const groundY = st.y + st.height * .94;
    const gridTop = groundY - st.height * .34, gridBot = groundY + st.u * .1;
    ctx.strokeStyle = 'rgba(57,208,255,.22)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 12; i++) {
      const x = st.x + st.width * i / 12;
      ctx.beginPath(); ctx.moveTo(w / 2 + (x - w / 2) * .45, gridTop);
      ctx.lineTo(x, gridBot); ctx.stroke();
    }
    /* horizontal grid lines end exactly on the outer fan lines */
    for (let i = 0; i < 6; i++) {
      const y = gridTop + Math.pow(i / 5, 1.7) * (gridBot - gridTop);
      const k = .45 + .55 * (y - gridTop) / (gridBot - gridTop);
      ctx.beginPath();
      ctx.moveTo(w / 2 + (st.x - w / 2) * k, y);
      ctx.lineTo(w / 2 + (st.x + st.width - w / 2) * k, y); ctx.stroke();
    }
    K.title(ctx, st, scene.title, P.ink, { weight: 700, size: .048, font: 'monospace' });
    ctx.fillStyle = P.main; ctx.font = `600 ${st.u * .024}px monospace`;
    ctx.fillText('LIDAR SURVEY · ILLUSTRATIVE SCAN', st.mx, st.titleY + st.u * .058, st.mw);
    /* scan plane sweeps left to right, then holds */
    const sweep = K.lerp(st.x - st.u * .06, st.x + st.width + st.u * .06,
      K.easeInOut(K.clamp(rp / .65)));
    const base = Math.min(st.width, st.height);
    const boost = st.vertical ? 1.12 : 1.8;
    const grounded = { building: .5, tree: .5, house: .45, person: .5, crowd: .5,
      factory: .45, castle: .47, car: .36, truck: .36, train: .46, chair: .48, door: .5 };
    (m.elements || []).forEach((item, i) => {
      let size = base * (item.size || 26) / 100 * boost;
      let x = st.x + (50 + (item.at[0] - 50) * (st.vertical ? 1.14 : .92)) / 100 * st.width;
      /* vehicles park in front, smaller, clear of the building cloud */
      if (item.kind === 'car' || item.kind === 'truck') { size *= .92; x += size * (st.vertical ? -.55 : .3); }
      const y = grounded[item.kind] != null
        ? groundY - size * grounded[item.kind] +
          (['car', 'truck'].includes(item.kind) ? size * .16 : 0)
        : st.y + item.at[1] / 100 * st.height;
      const color = P[item.tone] || P.main;
      /* faint un-scanned ghost */
      K.element(ctx, item.kind, x, y, size, color, { alpha: .07 });
      /* ground contact ellipse seats the cloud on the grid */
      if (grounded[item.kind] != null) {
        ctx.save(); ctx.fillStyle = 'rgba(57,208,255,.14)';
        ctx.beginPath(); ctx.ellipse(x, groundY + st.u * .006, size * .44, size * .07, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.restore();
      }
      /* point cloud, revealed behind the sweep, hot at the plane */
      const pts = pointsFor(K, item.kind, size);
      pts.forEach(([dx, dy], pi) => {
        /* depth echo: same returns offset up-right, fainter, so flat
           silhouettes gain volume in the scan */
        if (grounded[item.kind] != null && pi % 2 === 0) {
          const ex = x + dx + size * .1, ey = y + dy - size * .055;
          if (ex <= sweep) {
            ctx.globalAlpha = .3;
            ctx.fillStyle = color;
            ctx.beginPath(); ctx.arc(ex, ey, st.u * .0038, 0, Math.PI * 2); ctx.fill();
          }
        }
        const px = x + dx, py = y + dy;
        if (px > sweep) return;
        const near = Math.max(0, 1 - (sweep - px) / (st.u * .16));
        const twinkle = .75 + .25 * Math.sin(t * 14 + pi * 1.3);
        ctx.globalAlpha = (.45 + .55 * near) * twinkle;
        ctx.fillStyle = near > .72 || K.hash(pi * 3.7 + i) < .22 ? '#eafff2' : color;
        const r = st.u * (.0045 + near * .004);
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
      if (sweep > x + size * .3 && item.label) {
        ctx.font = `700 ${st.u * .026}px monospace`; ctx.textAlign = 'center';
        const labelY = Math.min(groundY + st.u * .055, st.noteY - st.u * .04);
        const tw = ctx.measureText(item.label.toUpperCase()).width + st.u * .036;
        ctx.fillStyle = 'rgba(4,14,24,.85)';
        K.rounded(ctx, x - tw / 2, labelY - st.u * .032, tw, st.u * .044, st.u * .008); ctx.fill();
        ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = P.ink;
        ctx.fillText(item.label.toUpperCase(), x, labelY, st.u * .44);
        ctx.textAlign = 'left';
        ctx.strokeStyle = color; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, groundY); ctx.lineTo(x, labelY - st.u * .032); ctx.stroke();
      }
    });
    /* sparse ambient returns on the ground */
    const rand = K.rng(31);
    ctx.fillStyle = P.main;
    for (let i = 0; i < 620; i++) {
      const x = rand() * w, y = gridTop + rand() * (gridBot - gridTop);
      if (x > sweep) continue;
      ctx.globalAlpha = .1 + rand() * .42;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
    /* laser fan from a scanner head, top right */
    if (rp < .72) {
      const ox = w - st.mx, oy = st.y - st.u * .02;
      ctx.strokeStyle = 'rgba(57,208,255,.3)'; ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath(); ctx.moveTo(ox, oy);
        ctx.lineTo(sweep, st.y + st.height * (i / 4)); ctx.stroke();
      }
      ctx.fillStyle = '#12344a';
      K.rounded(ctx, ox - st.u * .032, oy - st.u * .02, st.u * .064, st.u * .04, st.u * .008); ctx.fill();
      ctx.strokeStyle = P.main; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = P.main;
      ctx.beginPath(); ctx.arc(ox, oy, st.u * .011, 0, Math.PI * 2); ctx.fill();
      const grad = ctx.createLinearGradient(sweep - st.u * .1, 0, sweep, 0);
      grad.addColorStop(0, 'rgba(57,208,255,0)');
      grad.addColorStop(1, 'rgba(57,208,255,.35)');
      ctx.fillStyle = grad;
      ctx.fillRect(sweep - st.u * .1, st.y - st.u * .05, st.u * .1, st.height + st.u * .12);
      ctx.fillStyle = 'rgba(190,240,255,.95)';
      ctx.fillRect(sweep - 1, st.y - st.u * .05, 2, st.height + st.u * .12);
    }
    K.note(ctx, st, m.note, P.ink, { font: 'monospace', size: .03 });
    /* continuous motion: radar sweep + pulse rings keep scanning */
    ctx.save(); ctx.beginPath(); ctx.rect(st.x, st.y, st.width, st.height); ctx.clip();
    const cxr = st.x + st.width / 2, cyr = st.y + st.height / 2;
    const ang = t * .55;
    const sweepG = ctx.createLinearGradient(cxr, cyr,
      cxr + Math.cos(ang) * st.width * .6, cyr + Math.sin(ang) * st.width * .6);
    sweepG.addColorStop(0, 'rgba(57,208,255,.16)'); sweepG.addColorStop(1, 'rgba(57,208,255,0)');
    ctx.fillStyle = sweepG;
    ctx.beginPath(); ctx.moveTo(cxr, cyr);
    ctx.arc(cxr, cyr, st.width * .6, ang - .5, ang); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(57,208,255,.35)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 2; i++) {
      const rr = ((t * .14 + i * .5) % 1) * st.width * .42;
      ctx.globalAlpha = .5 * (1 - rr / (st.width * .42));
      ctx.beginPath(); ctx.arc(cxr, cyr, rr, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }});
})();
