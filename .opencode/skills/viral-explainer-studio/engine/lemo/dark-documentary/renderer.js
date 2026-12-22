/* Dark documentary: near-black frame, one pool of light, archival
   caption. Somber and restrained; the light breathes, dust drifts. */
(() => {
  const P = { ink: '#e9e2d2', main: '#e8dcc3', accent: '#8a9a7b', soft: '#cfd8e3' };
  VES.registerStyle('lemo:dark-documentary', { draw(ctx, w, h, scene, t) {
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    ctx.fillStyle = '#060605'; ctx.fillRect(0, 0, w, h);
    /* letterbox bars */
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h * .045); ctx.fillRect(0, h * .955, w, h * .045);
    const cx = w / 2, cy = st.y + st.height * .55;
    const flicker = .96 + .04 * Math.sin(t * 23) * Math.sin(t * 7.3);
    /* pool of light */
    const pool = ctx.createRadialGradient(cx, cy, st.u * .04, cx, cy, st.u * .72);
    pool.addColorStop(0, `rgba(255,238,200,${.34 * flicker})`);
    pool.addColorStop(.55, `rgba(230,205,160,${.14 * flicker})`);
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    if (!st.vertical) { ctx.translate(cx, cy); ctx.scale(1.65, 1); ctx.translate(-cx, -cy); }
    ctx.fillStyle = pool; ctx.fillRect(0, 0, w, h);
    ctx.restore();
    /* light cone from above */
    ctx.save(); ctx.globalAlpha = .07 * flicker;
    const cone = ctx.createLinearGradient(0, st.y - st.u * .1, 0, cy + st.u * .2);
    cone.addColorStop(0, '#ffedb8'); cone.addColorStop(1, 'rgba(255,237,184,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(cx - st.u * .05, st.y - st.u * .12);
    ctx.lineTo(cx + st.u * .05, st.y - st.u * .12);
    ctx.lineTo(cx + st.u * (st.vertical ? .52 : .8), cy + st.height * .34);
    ctx.lineTo(cx - st.u * (st.vertical ? .52 : .8), cy + st.height * .34);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    /* faint stars above the pool of light */
    const starRand = K.rng(29);
    ctx.fillStyle = '#e9e2d2';
    for (let i = 0; i < 110; i++) {
      ctx.globalAlpha = .08 + starRand() * .4;
      ctx.fillRect(starRand() * w, starRand() * st.height * .8, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    /* floor line where the light lands */
    const floorY = st.y + st.height * .9;
    ctx.strokeStyle = 'rgba(233,226,210,.28)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(st.x, floorY); ctx.lineTo(st.x + st.width, floorY); ctx.stroke();
    /* title, quiet serif */
    K.title(ctx, st, scene.title, P.ink,
      { weight: 600, size: .05, font: 'Georgia,"Times New Roman",serif' });
    ctx.fillStyle = 'rgba(233,226,210,.55)';
    ctx.fillRect(st.mx, st.titleY + st.u * .032, st.u * .07 * K.easeOut(K.clamp(t / .5)), 1.6);
    /* subjects in the light, long shadows */
    const base = Math.min(st.width, st.height);
    const boost = st.vertical ? 1.05 : 1.8;
    const grounded = { house: .45, tree: .5, person: .5, crowd: .5, building: .5,
      factory: .45, castle: .47, car: .36, truck: .36, train: .46, chair: .48, door: .5 };
    const layout = (m.elements || []).map(item => ({
      x: st.x + item.at[0] / 100 * st.width,
      size: base * (item.size || 26) / 100 * boost,
    }));
    for (let i = 0; i < layout.length; i++)
      for (let j = i + 1; j < layout.length; j++) {
        const a = layout[i], b = layout[j];
        const need = (a.size + b.size) * .6;
        if (Math.abs(b.x - a.x) < need) {
          const push = (need - Math.abs(b.x - a.x)) / 2;
          a.x -= push; b.x += push;
        }
      }
    (m.elements || []).forEach((item, i) => {
      const phase = K.easeOut(K.stagger(t, i, .16, .55));
      if (phase <= 0) return;
      const x = layout[i].x;
      const size = layout[i].size;
      /* subjects stand on the floor line; sky motifs keep authored height */
      const y = grounded[item.kind] != null
        ? floorY - size * grounded[item.kind]
        : st.y + item.at[1] / 100 * st.height;
      const dist = Math.hypot(x - cx, y - cy) / (st.u * .72);
      const lit = Math.max(.25, 1 - dist * .75);
      /* long shadow away from the light */
      if (grounded[item.kind] != null) {
        ctx.save(); ctx.globalAlpha = .5 * phase;
        ctx.translate(x, floorY); ctx.scale(1, .16);
        ctx.translate(-x, -floorY);
        K.element(ctx, item.kind, x + (x - cx) * .07, floorY, size, '#000', { alpha: .55 });
        ctx.restore();
      }
      K.element(ctx, item.kind, x, y, size, P[item.tone] || P.main,
        { alpha: phase * lit, outline: 'rgba(0,0,0,.6)', outlineWidth: .04 });
      if (phase > .85 && item.label) {
        ctx.font = `italic 600 ${st.u * .027}px Georgia,serif`;
        ctx.textAlign = 'center';
        const ly = grounded[item.kind] != null
          ? floorY + st.u * .04 : y + size * .56 + st.u * .035;
        const tw = ctx.measureText(item.label).width + st.u * .04;
        ctx.fillStyle = 'rgba(6,6,5,.72)';
        K.rounded(ctx, x - tw / 2, ly - st.u * .03, tw, st.u * .042, st.u * .01); ctx.fill();
        ctx.fillStyle = `rgba(233,226,210,${.95 * lit})`;
        ctx.fillText(item.label, x, ly, st.u * .44);
        ctx.textAlign = 'left';
      }
    });
    /* dust motes in the beam */
    const rand = K.rng(61);
    ctx.fillStyle = '#ffedb8';
    for (let i = 0; i < 70; i++) {
      const dx = cx + (rand() - .5) * st.u * .85;
      const dy = st.y + rand() * st.height * .85 + Math.sin(t * 2 + i * 1.3) * st.u * .01;
      ctx.globalAlpha = .05 + rand() * .22;
      ctx.beginPath(); ctx.arc(dx, dy, .8 + rand() * 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    K.grain(ctx, w, h, .8, 13, '230,220,200');
    K.vignette(ctx, w, h, .65);
    /* archival caption, then the note */
    if (m.caption) {
      ctx.fillStyle = 'rgba(233,226,210,.72)';
      ctx.font = `italic 500 ${st.u * .026}px Georgia,serif`;
      ctx.fillText(m.caption, st.mx, st.noteY - st.u * .045, st.mw);
    }
    K.note(ctx, st, m.note, P.ink, { font: 'Georgia,serif', size: .032, weight: 600 });
  }});
})();
