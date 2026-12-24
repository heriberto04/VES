/* Dark documentary: black until a scan plane passes; what it touched
   lights cold blue-white, then settles into fading echoes (range rings,
   contour edges). Facts arrive as instrument readings in mono. */
(() => {
  const P = { ink: '#eef2f6', main: '#b3dbff', accent: '#c4ced8', soft: '#96a2b0', warm: '#f2c48d' };
  VES.registerStyle('lemo:dark-documentary', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, w, h);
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
    /* scan plane: surges across the beat (ease-out push + steady drift,
       never stops dead), white front, cold echo trail behind it */
    const scanP = Math.min(1, .25 * bp + .75 * K.easeOut(bp));
    const cx = st.x + scanP * st.width;
    const cy = st.y + st.height * .55;
    const trail = ctx.createLinearGradient(cx - st.u * .55, 0, cx, 0);
    trail.addColorStop(0, 'rgba(179,219,255,0)');
    trail.addColorStop(.82, 'rgba(179,219,255,.10)');
    trail.addColorStop(1, 'rgba(238,242,246,.20)');
    ctx.fillStyle = trail;
    ctx.fillRect(Math.max(0, cx - st.u * .55), st.y, Math.min(cx, st.u * .55), st.height);
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.fillRect(cx - 1, st.y, 2, st.height);
    /* range rings centred on the scan's ground point */
    ctx.strokeStyle = 'rgba(179,219,255,.16)'; ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, floorY, st.u * .16 * i, st.u * .045 * i, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    /* stars never move or twinkle: fixed points, camera translates only */
    const starRand = K.rng(29);
    ctx.fillStyle = '#c4ced8';
    for (let i = 0; i < 110; i++) {
      ctx.globalAlpha = .08 + starRand() * .35;
      ctx.fillRect(starRand() * w, starRand() * st.height * .8, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    /* floor line where the light lands */
    ctx.strokeStyle = 'rgba(179,219,255,.30)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(st.x, floorY); ctx.lineTo(st.x + st.width, floorY); ctx.stroke();
    /* title: thin humanist sans, sentence case, never centred */
    K.title(ctx, st, scene.title, P.ink, { weight: 300, size: .05 });
    ctx.fillStyle = 'rgba(179,219,255,.6)';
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
      /* brightness belongs to what the scan just touched: bright at the
         front, echo decay behind it, near-black ahead of it */
      const behind = (cx - x) / (st.u * .8);
      const lit = behind < -.06 ? .12
        : Math.max(.34, Math.exp(-Math.max(0, behind) * 1.5));
      /* travelling highlight halo: peaks as the narration reaches
         each subject, in step with the pool of light above */
      const travel = K.highlightTravel(bp, i, (m.elements || []).length, { width: .24 });
      if (travel > 0) {
        const halo = ctx.createRadialGradient(x, y, size * .1, x, y, size * .85);
        halo.addColorStop(0, `rgba(179,219,255,${.22 * travel * phase})`);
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
        /* instrument label: mono caps beside the object, thin leader */
        ctx.font = `300 ${st.u * .024}px monospace`;
        ctx.textAlign = 'center';
        const ly = grounded[item.kind] != null
          ? floorY + st.u * .04 : y + size * .56 + st.u * .035;
        ctx.strokeStyle = `rgba(150,162,176,${.7 * lit})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, ly - st.u * .032); ctx.lineTo(x, ly - st.u * .012); ctx.stroke();
        ctx.fillStyle = `rgba(196,206,216,${.95 * lit})`;
        ctx.fillText(item.label.toUpperCase(), x, ly, st.u * .44);
        ctx.textAlign = 'left';
      }
    });
    /* dust motes in the beam: denser, brighter, slowly falling and
       drifting with the travelling light (deterministic wrap) */
    const rand = K.rng(61);
    ctx.fillStyle = '#b3dbff';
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
    K.grain(ctx, w, h, .8, 13, '179,219,255');
    K.vignette(ctx, w, h, .65);
    /* archival caption, then the note */
    if (m.caption) {
      ctx.fillStyle = 'rgba(150,162,176,.9)';
      ctx.font = `300 ${st.u * .024}px monospace`;
      ctx.fillText(m.caption, st.mx, st.noteY - st.u * .045, st.mw);
    }
    K.note(ctx, st, m.note, P.ink, { size: .032, weight: 300 });
  }});
})();
