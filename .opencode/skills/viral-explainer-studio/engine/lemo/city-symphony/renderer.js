/* City symphony: layered skyline bands panning at different speeds under
   a pale sky, motifs repeated like musical phrases, counter-type title. */
(() => {
  const P = { ink: '#ede8df', main: '#1a1712', accent: '#d9772f', soft: '#b0aaa0' };
  function skyline(ctx, K, x, baseY, width, maxH, color, seed, pan, winAlpha = .85) {
    const rand = K.rng(seed), blocks = [];
    let total = 0;
    while (total < width * 1.6) {
      const bw = width * (.035 + rand() * .06);
      blocks.push([bw, maxH * (.35 + rand() * .65), rand()]);
      total += bw + width * .006;
    }
    ctx.save(); ctx.fillStyle = color;
    let bx = x - (pan % (total / 1.6));
    for (let pass = 0; pass < 2; pass++) {
      for (const [bw, bh, winSeed] of blocks) {
        if (bx + bw > x - width * .1 && bx < x + width * 1.05) {
          ctx.fillRect(bx, baseY - bh, bw, bh);
          /* lit windows */
          ctx.save(); ctx.fillStyle = `rgba(255,214,140,${winAlpha})`;
          const wr = K.rng(Math.floor(winSeed * 1e6) + seed);
          for (let wy = baseY - bh + 7; wy < baseY - 9; wy += 13)
            for (let wx = bx + 5; wx < bx + bw - 6; wx += 11)
              if (wr() > .68) ctx.fillRect(wx, wy, 3.2, 4.4);
          ctx.restore(); ctx.fillStyle = color;
        }
        bx += bw + width * .002;
      }
    }
    ctx.restore();
  }
  VES.registerStyle('lemo:city-symphony', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    /* warm grade: matte black up top, sodium glow at the horizon */
    sky.addColorStop(0, '#0d0b09'); sky.addColorStop(.45, '#2e2620');
    sky.addColorStop(.75, '#6b4a2e'); sky.addColorStop(1, '#241c14');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    /* time-lapse cloud streaks: long-exposure smears, not cartoon puffs */
    ctx.save(); ctx.fillStyle = 'rgba(237,232,223,.16)';
    for (let i = 0; i < 6; i++) {
      const cx = ((K.hash(i * 3.1) * 1.3 + t * .012 * (1 + i % 3)) % 1.25 - .12) * w;
      const cy = h * (.14 + K.hash(i * 7.7) * .13), r = st.u * (.034 + K.hash(i) * .034);
      for (const [dx, dy, k] of [[0, 0, 1], [.8, .18, .7], [-.8, .2, .65]]) {
        ctx.beginPath(); ctx.ellipse(cx + dx * r * 2.4, cy + dy * r * .3, r * k * 3.2, r * k * .16, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    /* three monochrome bands, nearer = darker + faster pan */
    const horizon = st.y + st.height;
    skyline(ctx, K, 0, horizon - st.height * .34, w, st.height * .42, 'rgba(74,64,54,.6)', 11, t * w * .012, .4);
    skyline(ctx, K, 0, horizon - st.height * .16, w, st.height * .5, 'rgba(38,32,26,.85)', 23, t * w * .03, .55);
    skyline(ctx, K, 0, horizon + st.height * .04, w, st.height * .46, '#100e0b', 37, t * w * .06, .5);
    /* sodium platform rule the motifs stand on */
    ctx.fillStyle = 'rgba(217,119,47,.85)';
    ctx.fillRect(0, horizon, w, Math.max(2, st.u * .005));
    /* street band with traffic light-trails on marked lanes, kept above
       the note band instead of trailing into the caption zone */
    ctx.fillStyle = '#141518'; ctx.fillRect(0, horizon + st.height * .04, w, h);
    let laneTop = horizon + st.height * .06;
    let laneBot = st.noteY - st.u * .04;
    if (laneBot - laneTop < st.u * .035) { /* portrait: street runs below the note */
      laneTop = st.noteY + st.u * .065; laneBot = h * .85;
    }
    ctx.save(); ctx.strokeStyle = 'rgba(247,244,236,.22)'; ctx.lineWidth = 1.4;
    ctx.setLineDash([st.u * .035, st.u * .028]);
    for (let lane = 0; lane < 3; lane++) {
      const ly = laneTop + (laneBot - laneTop) * (lane + .5) / 3;
      ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(w, ly); ctx.stroke();
    }
    ctx.restore();
    for (let i = 0; i < 30; i++) {
      const speed = .14 + K.hash(i * 5) * .2, dir = i % 2 ? 1 : -1;
      let px = (K.hash(i * 9) + dir * t * speed) % 1.15; if (px < 0) px += 1.15;
      const py = laneTop + (laneBot - laneTop) * ((i % 3) + .5) / 3
        + (K.hash(i * 3) - .5) * st.u * .012;
      ctx.save();
      ctx.strokeStyle = i % 2 ? 'rgba(255,190,90,.9)' : 'rgba(217,119,47,.9)';
      ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px * w, py); ctx.lineTo(px * w - dir * st.u * .07, py); ctx.stroke();
      ctx.restore();
    }
    /* authored motifs, echoed left/right like repeated phrases */
    /* motifs scaled up (landscape short-side sizing shrinks them) and
       dropped so their bases land on the horizon/street line; echoes are
       smaller and fainter so they read as repeats, not extra buildings
       colliding with the main motif */
    const boost = st.vertical ? .94 : 1.38;
    const bottoms = { building: .5, house: .45, factory: .45, castle: .47,
      train: .46, car: .36, truck: .36, crowd: .5, person: .5, tree: .5, chair: .48 };
    for (const [dx, alpha, scale] of [[-.36, .07, .46], [.36, .07, .46], [0, 1, 1]]) {
      const echo = { ...st, x: st.x + dx * st.width, y: st.y + st.height * .1,
                     height: st.height * .82 };
      const ebase = Math.min(echo.width, echo.height);
      ctx.save(); ctx.globalAlpha = alpha;
      const placed = [];
      const items = (m.elements || []).map(e => {
        const sizePct = (e.size || 26) * scale * boost;
        const sizePx = ebase * sizePct / 100;
        /* ground motifs stand on the horizon line; others keep height */
        const cy = bottoms[e.kind] != null
          ? horizon - sizePx * bottoms[e.kind]
          : echo.y + Math.min(88, e.at[1] + 13) / 100 * echo.height;
        const atX = 50 + (e.at[0] - 50) * (st.vertical ? 1.08 : .94);
        placed.push({ label: e.label, cx: echo.x + atX / 100 * echo.width,
                      top: cy - sizePx * .5 });
        return { ...e, size: sizePct,
          at: [atX, (cy - echo.y) / echo.height * 100], label: undefined };
      });
      K.elements(ctx, echo, items, { ...P, main: '#14110d', accent: '#241c14', soft: '#3a2e20' },
        bp, { seconds: t, mode: 'rise', allowOverlap: true, outline: 'rgba(217,119,47,.5)', outlineWidth: .035 });
      /* few words, each earned: no label chips over the city */
      if (false) {
        for (const pl of placed) {
          if (!pl.label) continue;
          ctx.save();
          ctx.font = `700 ${st.u * .026}px sans-serif`; ctx.textAlign = 'center';
          const lw = ctx.measureText(pl.label).width + st.u * .036;
          const ly = pl.top - st.u * .045;
          ctx.fillStyle = 'rgba(10,11,14,.78)';
          ctx.fillRect(pl.cx - lw / 2, ly - st.u * .03, lw, st.u * .044);
          ctx.fillStyle = '#f5f2ea';
          ctx.fillText(pl.label, pl.cx, ly + st.u * .002);
          ctx.restore();
        }
      }
      ctx.restore();
    }
    /* counter-style title low-left, note beneath it */
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 2;
    /* warm-white type, left-aligned, never on a box */
    ctx.fillStyle = '#ede8df'; ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.font = `800 ${st.u * .06}px 'Arial Narrow', Arial, sans-serif`;
    K.wrap(ctx, scene.title, st.mw * .9, 2)
      .forEach((line, i) => ctx.fillText(line, st.mx, st.titleY + i * st.u * .07));
    ctx.restore();
    K.note(ctx, st, m.note, '#b0aaa0', { font: "'Arial Narrow', Arial, sans-serif" });
    K.grain(ctx, w, h, .7, 31);
  }});
})();
