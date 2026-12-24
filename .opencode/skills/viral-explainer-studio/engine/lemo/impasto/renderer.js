/* Impasto: thick palette-knife dabs, a swirling sunset sky, building
   walls either side and a wet street of reflected strokes. */
(() => {
  const P = { ink: '#fdf3da', main: '#d94f30', accent: '#2e7d5b', soft: '#f2c14e',
              deep: '#27436e' };
  function dab(ctx, x, y, len, wid, angle, color, alpha) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(0, 0, len / 2, wid / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = alpha * .55; ctx.fillStyle = 'rgba(255,250,235,.8)';
    ctx.beginPath(); ctx.ellipse(-len * .08, -wid * .22, len * .34, wid * .16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  VES.registerStyle('lemo:impasto', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* per-scene seed: consecutive scenes get a different palette /
       composition variant, camera direction and dressing layout */
    const seedStr = String(scene.title || '') + '|' + String(m.note || '') +
      '|' + (m.elements || []).map(e => e.kind).join(',');
    let seedH = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      seedH ^= seedStr.charCodeAt(i); seedH = Math.imul(seedH, 16777619);
    }
    const seed = seedH >>> 0;
    const prevSame = window.__PREV_SCENE__ &&
      window.__PREV_SCENE__.visualStyle === 'lemo:impasto';
    /* camera over the sheet: slow push + pan, direction from the seed,
       plus a barely-there handheld sway; never a locked frame */
    const camE = K.easeInOut(bp), camDir = seed % 2 ? 1 : -1;
    ctx.save();
    ctx.translate(w / 2 + camDir * (camE - .5) * st.u * 0.05,
      h * .46 + (camE - .5) * st.u * -0.025 +
      Math.sin(t * .45 + seed % 7) * st.u * .002);
    const camS = 1.035 + camE * 0.045;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .46);

    const horizon = st.y + st.height * .72;
    /* sunset sky laid on in horizontal knife strokes */
    /* light per canvas: sunset, teal dawn, or violet night */
    const skyCols = [
      ['#2c3e70', '#5a4a8a', '#b85c6e', '#e88a4e', '#f2c14e'],
      ['#1d4a56', '#2e7d7b', '#7fb894', '#e8d88a', '#f7e8b0'],
      ['#1c1c3e', '#3a2e63', '#6e3a6e', '#b85c6e', '#e8a04e'],
    ][seed % 3];
    ctx.fillStyle = skyCols[0]; ctx.fillRect(0, 0, w, h);
    const rand = K.rng(seed % 997 + 101);
    skyCols.forEach((col, band) => {
      const y0 = horizon * band / skyCols.length;
      for (let i = 0; i < 46; i++) {
        const x = rand() * w, y = y0 + rand() * horizon / skyCols.length;
        dab(ctx, x, y, st.u * (.1 + rand() * .12), st.u * .018,
          (rand() - .5) * .14 + Math.sin(t * 1.4 + i) * .02, col, .48);
      }
    });
    /* swirling arcs around the sun glow */
    const sunItem = (m.elements || []).find(e => e.kind === 'sun');
    const sunX = sunItem ? st.x + sunItem.at[0] / 100 * st.width : w * .26;
    const sunY = sunItem ? st.y + sunItem.at[1] / 100 * st.height : horizon - st.height * .4;
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = ['rgba(242,193,78,.42)', 'rgba(232,138,78,.36)', 'rgba(253,243,218,.3)'][i % 3];
      ctx.lineWidth = st.u * (.008 + i * .0025);
      const r = st.u * (.085 + i * .026), a0 = t * .25 + i * .8;
      ctx.beginPath(); ctx.arc(sunX, sunY, r, a0, a0 + Math.PI * 1.25); ctx.stroke();
    }
    ctx.restore();
    if (!sunItem) dab(ctx, sunX, sunY, st.u * .13, st.u * .12, 0, '#f7d774', .95);
    /* wet street: vertical reflection strokes */
    ctx.fillStyle = '#3a3f5c'; ctx.fillRect(0, horizon, w, h - horizon);
    const rr = K.rng(109);
    for (let i = 0; i < 90; i++) {
      const x = w * .14 + rr() * w * .72, y = horizon + rr() * (h - horizon) * .92;
      dab(ctx, x, y, st.u * (.04 + rr() * .07), st.u * .012, (rr() - .5) * .3,
        ['#f2c14e', '#e88a4e', '#7d94c4', '#fdf3da'][Math.floor(rr() * 4)], .38);
    }
    /* building walls closing in from both sides, windows as dabs */
    for (const side of (seed % 3 === 0 ? [0] : seed % 3 === 1 ? [1] : [0, 1])) {
      const bx = side ? w * .89 : 0, bw = w * .11;
      ctx.fillStyle = side ? '#4e3a44' : '#5c4450';
      ctx.beginPath();
      ctx.moveTo(side ? bx + bw : bx, horizon - st.height * .62);
      ctx.lineTo(side ? bx : bx + bw, horizon - st.height * .5);
      ctx.lineTo(bx + bw, h); ctx.lineTo(bx, h); ctx.closePath(); ctx.fill();
      const wr = K.rng(side ? 107 : 103);
      for (let i = 0; i < 34; i++) {
        const x = bx + wr() * bw, y = horizon - st.height * .55 + wr() * (h - horizon + st.height * .5);
        /* lit windows as short vertical knife strokes, not confetti dots */
        dab(ctx, x, y, st.u * .045, st.u * .016, Math.PI / 2 + (wr() - .5) * .25,
          wr() > .5 ? '#f2c14e' : '#382a33', .55);
      }
    }
    /* elements built from paint: shadow dab, silhouette, knife ridges */
    const items = m.elements || [], base = Math.min(st.width, st.height) * (st.vertical ? 1.14 : 1.55);
    /* separate overlapping motifs so silhouettes stay distinguishable */
    const placed = items.map(e => ({
      x: st.x + e.at[0] / 100 * st.width,
      y: st.y + e.at[1] / 100 * st.height,
      r: base * (e.size || 30) / 100 * .5,
    }));
    for (let iter = 0; iter < 20; iter++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i], b = placed[j];
        const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || .001;
        const min = (a.r + b.r) * .88;
        if (dist < min) {
          const push = Math.min((min - dist) / 2, st.u * .05);
          a.x -= dx / dist * push; a.y -= dy / dist * push;
          b.x += dx / dist * push; b.y += dy / dist * push;
          moved = true;
        }
      }
      if (!moved) break;
    }
    items.forEach((e, i) => {
      const phase = K.easeOut(K.stagger(rp, i));
      if (phase <= 0) return;
      const cx = placed[i].x, cy = placed[i].y;
      const size = base * (e.size || 30) / 100;
      const color = P[e.tone] || P.main;
      K.element(ctx, e.kind, cx + size * .05, cy + size * .06, size, 'rgba(20,16,30,.55)',
        { alpha: phase, scale: K.backOut(phase) });
      K.element(ctx, e.kind, cx, cy, size, color,
        { alpha: phase, scale: K.backOut(phase), outline: 'rgba(253,243,218,.85)', outlineWidth: .055 });
      const dr = K.rng(200 + i * 17);
      for (let d = 0; d < 8; d++) {
        const ang = dr() * Math.PI * 2, rad = dr() * size * .24;
        dab(ctx, cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * .8,
          size * (.12 + dr() * .14), size * .06, dr() * .9 - .45,
          dr() > .5 ? color : '#fdf3da', .2 * phase);
      }
      if (phase > .85 && e.label) {
        ctx.save();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(20,16,30,.8)'; ctx.shadowBlur = 6;
        ctx.font = `700 ${st.u * .03}px Georgia, serif`;
        ctx.fillText(e.label, cx, Math.min(cy + size * .66 + st.u * .03, st.noteY - st.u * .055), st.u * .45);
        ctx.restore();
      }
    });
    ctx.save();
    ctx.shadowColor = 'rgba(20,16,30,.75)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    K.title(ctx, st, scene.title, P.ink, { font: "Georgia, 'Times New Roman', serif", size: .058 });
    ctx.restore();
    ctx.save();
    ctx.shadowColor = 'rgba(20,16,30,.85)'; ctx.shadowBlur = 7; ctx.shadowOffsetY = 2;
    K.note(ctx, st, m.note, P.ink, { font: "italic Georgia, serif", weight: 600, size: .034 });
    ctx.restore();
    K.grain(ctx, w, h, 1.5, seed % 89 + 113);
    K.vignette(ctx, w, h, .3);
    ctx.restore(); /* camera */
    /* scene entrance: fade in from the material colour when the
       previous beat used this style (adapter-owned transition) */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.globalAlpha = (1 - bp / .14) * .88;
      ctx.fillStyle = '#2c3e70';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }});
})();
