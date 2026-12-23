/* Dark documentary: near-black frame, one pool of light, archival
   caption. Somber and restrained; the light breathes, dust drifts. */
(() => {
  const P = { ink: '#e9e2d2', main: '#e8dcc3', accent: '#8a9a7b', soft: '#cfd8e3' };
  VES.registerStyle('lemo:dark-documentary', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    ctx.fillStyle = '#060605'; ctx.fillRect(0, 0, w, h);
    /* letterbox bars */
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h * .045); ctx.fillRect(0, h * .955, w, h * .045);
    /* Subject layout first: the pool of light travels subject to
       subject across the beat (ping-pong, still moving in the tail)
       instead of only flickering in place. */
    const floorY = st.y + st.height * .9;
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
    const lightPts = layout
      .filter((_, i) => grounded[(m.elements || [])[i].kind] != null)
      .map(p => w / 2 + (p.x - w / 2) * .55);
    let lightX = w / 2;
    if (lightPts.length > 1) {
      const legs = 2 * (lightPts.length - 1);
      const pos = Math.min(legs - 1e-6, bp * legs);
      const seg = Math.floor(pos), raw = K.clamp(pos - seg);
      const f = .35 * raw + .65 * K.easeInOut(raw);
      const idx = k => k < lightPts.length ? k : legs - k;
      lightX = K.lerp(lightPts[idx(seg)], lightPts[idx(seg + 1)], f);
    } else if (lightPts.length === 1) {
      lightX = lightPts[0];
    }
    const cx = lightX + Math.sin(t * .45) * st.u * .012;
    const cy = st.y + st.height * .55 + Math.sin(t * .6) * st.u * .01;
    const flicker = .97 + .03 * Math.sin(t * 23) * Math.sin(t * 7.3);
    /* pool of light, breathing as it travels */
    const pool = ctx.createRadialGradient(cx, cy, st.u * .04, cx, cy,
      st.u * .72 * (1 + .035 * Math.sin(t * 1.3)));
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
      const twinkle = .55 + .45 * Math.sin(t * 1.7 + i * 2.39);
      ctx.globalAlpha = (.08 + starRand() * .4) * twinkle;
      ctx.fillRect(starRand() * w, starRand() * st.height * .8, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    /* floor line where the light lands */
    ctx.strokeStyle = 'rgba(233,226,210,.28)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(st.x, floorY); ctx.lineTo(st.x + st.width, floorY); ctx.stroke();
    /* title, quiet serif */
    K.title(ctx, st, scene.title, P.ink,
      { weight: 600, size: .05, font: 'Georgia,"Times New Roman",serif' });
    ctx.fillStyle = 'rgba(233,226,210,.55)';
    ctx.fillRect(st.mx, st.titleY + st.u * .032, st.u * .07 * K.easeOut(K.clamp(rp / .5)), 1.6);
    /* subjects in the light, long shadows; deterministic idle sway /
       breathing per subject so the tail is alive, not just flicker */
    (m.elements || []).forEach((item, i) => {
      const phase = K.easeOut(K.stagger(rp, i, .16, .55));
      if (phase <= 0) return;
      const size = layout[i].size;
      const isGrounded = grounded[item.kind] != null;
      const idl = K.idle(t, i * 1.37 + 2.1, st.u * (isGrounded ? .006 : .013));
      const x = layout[i].x + idl.x * phase;
      /* subjects stand on the floor line (idle mostly horizontal);
         sky motifs keep authored height and drift more freely */
      const y = (isGrounded
        ? floorY - size * grounded[item.kind]
        : st.y + item.at[1] / 100 * st.height) + idl.y * (isGrounded ? .3 : 1) * phase;
      const dist = Math.hypot(x - cx, y - cy) / (st.u * .72);
      const lit = Math.max(.3, 1 - dist * .7);
      /* travelling highlight halo: peaks as the narration reaches
         each subject, in step with the pool of light above */
      const travel = K.highlightTravel(bp, i, (m.elements || []).length, { width: .24 });
      if (travel > 0) {
        const halo = ctx.createRadialGradient(x, y, size * .1, x, y, size * .85);
        halo.addColorStop(0, `rgba(255,238,200,${.22 * travel * phase})`);
        halo.addColorStop(1, 'rgba(255,238,200,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(x, y, size * .85, 0, Math.PI * 2); ctx.fill();
      }
      /* long shadow away from the light */
      if (grounded[item.kind] != null) {
        ctx.save(); ctx.globalAlpha = .5 * phase;
        ctx.translate(x, floorY); ctx.scale(1, .16);
        ctx.translate(-x, -floorY);
        K.element(ctx, item.kind, x + (x - cx) * .07, floorY, size, '#000', { alpha: .55 });
        ctx.restore();
      }
      K.element(ctx, item.kind, x, y, size, P[item.tone] || P.main,
        { alpha: phase * lit, outline: 'rgba(0,0,0,.6)', outlineWidth: .04,
          scale: 1 + (idl.scale - 1) * 1.8 * phase,
          rotate: idl.rotate * (item.kind === 'tree' ? 2.2 : .6) * phase });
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
    /* dust motes in the beam: denser, brighter, slowly falling and
       drifting with the travelling light (deterministic wrap) */
    const rand = K.rng(61);
    ctx.fillStyle = '#ffedb8';
    for (let i = 0; i < 120; i++) {
      const bx = rand(), by = rand();
      const speed = .008 + rand() * .016;
      const alpha = .09 + rand() * .34;
      const radius = .9 + rand() * 2.6;
      const fall = (by + t * speed) % 1;
      const dx = cx + (bx - .5) * st.u * 1.05
        + Math.sin(t * .7 + i * 1.3) * st.u * .014;
      const dy = st.y + fall * st.height * .85;
      ctx.globalAlpha = alpha * Math.sqrt(Math.sin(Math.PI * fall));
      ctx.beginPath(); ctx.arc(dx, dy, radius, 0, Math.PI * 2); ctx.fill();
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
