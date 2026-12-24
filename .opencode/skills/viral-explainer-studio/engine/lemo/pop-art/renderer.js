/* Pop art: every frame is one whole printed poster. Four plates
   (red, yellow, blue, black key) on paper, Ben-Day dots fixed to
   the page at 45 degrees, plates that never quite register, and
   repetition as meaning: the hero print repeats in a wall of tiles
   with one tile's colourway changed. No panels, no speech balloons,
   no onomatopoeia; information arrives as printed labels. */
(() => {
  'use strict';
  const K = window.VESKit;
  const P = { main: '#e8321e', accent: '#1555c0', soft: '#ffd21f', deep: '#111111' };
  const PAPER = '#f8f2e2';
  VES.registerStyle('lemo:pop-art', { draw(ctx, w, h, scene, t, progress) {
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const st = K.stage(w, h), m = scene.lemo || {};
    const items = m.elements || [];
    const seedStr = String(scene.title || '') + '|' + String(m.note || '') +
      '|' + items.map(e => e.kind).join(',');
    let seedH = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      seedH ^= seedStr.charCodeAt(i); seedH = Math.imul(seedH, 16777619);
    }
    const seed = seedH >>> 0;
    const prevSame = window.__PREV_SCENE__ &&
      window.__PREV_SCENE__.visualStyle === 'lemo:pop-art';
    /* colourway per print run: field / dot / hero plates rotate */
    const ways = [
      { field: P.accent, dot: P.soft, hero: P.main, band: P.soft },
      { field: P.soft, dot: P.main, hero: P.accent, band: P.main },
      { field: P.main, dot: P.accent, hero: P.soft, band: P.accent },
      { field: PAPER, dot: P.accent, hero: P.main, band: P.soft },
    ];
    const way = ways[seed % ways.length];
    const captionTop = h * (st.vertical ? .72 : .82);

    /* camera pushes into the dots: the whole poster scales, so the
       screen grows with it exactly as a printed sheet would */
    const camE = K.easeInOut(bp);
    ctx.save();
    ctx.translate(w / 2 + (seed % 2 ? 1 : -1) * (camE - .5) * st.u * .04, h * .44);
    const camS = 1.02 + camE * .07;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .44);

    /* full-bleed field + printed band at the foot */
    ctx.fillStyle = way.field; ctx.fillRect(-st.u * .1, -st.u * .1, w + st.u * .2, h + st.u * .2);
    ctx.fillStyle = way.band;
    ctx.fillRect(-st.u * .1, captionTop, w + st.u * .2, h - captionTop + st.u * .1);
    ctx.fillStyle = P.deep;
    ctx.fillRect(-st.u * .1, captionTop - st.u * .008, w + st.u * .2, st.u * .008);

    /* Ben-Day screen fixed to the page at 45 degrees; dot size is
       the middle tone, bigger toward the foot of the poster */
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, captionTop); ctx.clip();
    ctx.translate(w / 2, captionTop / 2); ctx.rotate(Math.PI / 4);
    ctx.translate(-w / 2, -captionTop / 2);
    ctx.fillStyle = way.dot;
    const step = st.u * .052;
    for (let gy = -h; gy < h * 1.6; gy += step) {
      const tone = .35 + .65 * K.clamp(gy / Math.max(1, captionTop));
      for (let gx = -w; gx < w * 1.6; gx += step) {
        ctx.globalAlpha = .5;
        ctx.beginPath();
        ctx.arc(gx + ((gy / step) % 2) * step / 2, gy, step * .3 * tone, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    /* repetition wall: the hero print tiled small across the upper
       field, one tile's colourway changed against the wall */
    const hero = items[0];
    if (hero) {
      const tile = st.u * (st.vertical ? .17 : .15);
      const rows = 2, cols = Math.ceil(w / tile) + 1;
      const changed = seed % (rows * cols);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, st.y + st.height * .34); ctx.clip();
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const x = c * tile + tile / 2 + (r % 2) * tile / 2 - tile / 2;
        const y = st.u * .1 + r * tile * .92 + tile / 2;
        const phase = K.easeOut(K.cuePhase(bp, .02 + idx * .012, .2));
        if (phase <= 0) continue;
        ctx.save(); ctx.globalAlpha = idx === changed ? .92 * phase : .34 * phase;
        ctx.fillStyle = idx === changed ? P.deep : PAPER;
        ctx.fillRect(x - tile * .46, y - tile * .46, tile * .92, tile * .92);
        ctx.restore();
        K.element(ctx, hero.kind, x, y, tile * .72,
          idx === changed ? way.band : way.hero,
          { alpha: .55 * phase, outline: P.deep, outlineWidth: .07 });
      }
      ctx.restore();
    }

    /* headline printed across the poster, misregistered red plate */
    ctx.save();
    ctx.font = `900 ${st.u * .068}px 'Arial Black', Arial, sans-serif`;
    const lines = K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .92, 2);
    const hy = st.y + st.height * .3;
    ctx.save(); ctx.globalAlpha = .88; ctx.fillStyle = way.field;
    ctx.fillRect(st.mx - st.u * .02, hy - st.u * .062, st.mw * .96,
      lines.length * st.u * .078 + st.u * .03);
    ctx.restore();
    lines.forEach((line, i) => {
      const y = hy + i * st.u * .078;
      ctx.fillStyle = P.main;
      ctx.fillText(line, st.mx + st.u * .006, y + st.u * .005, st.mw);
      ctx.fillStyle = way.field === PAPER ? P.deep : PAPER;
      ctx.fillText(line, st.mx, y, st.mw);
    });
    ctx.restore();

    /* elements printed large on the field: offset colour plates
       behind the black key line, pop entrance on their cue */
    const rawPhase = (item, i, n) => { const cue = K.resolveCue(item, i, { cues: m.cues });
      return cue != null ? K.cuePhase(bp, cue, .18) : K.spreadStagger(bp, i, n); };
    const stageY = st.y + st.height * .42, stageH = captionTop - stageY - st.u * .06;
    items.forEach((e, i) => {
      const phase = K.easeOut(rawPhase(e, i, items.length));
      if (phase <= 0) return;
      const idl = K.idle(t, i * 1.37, st.u * .006 * phase);
      const x = st.x + e.at[0] / 100 * st.width + idl.x;
      const y = stageY + (e.at[1] / 100) * stageH + idl.y;
      const size = Math.min(st.width, stageH) *
        (e.size || 26) / 100 * (i === 0 ? 2.1 : 1.45) * (st.vertical ? .9 : 1.15);
      const pop = K.backOut(phase) * idl.scale;
      const color = P[e.tone] || P.main; /* authored tone wins */
      /* misregistered plates: red and blue ghosts off the key */
      for (const [dx, dy, c] of [[.035, .02, P.main], [-.03, -.018, P.accent]]) {
        if (c === color) continue;
        K.element(ctx, e.kind, x + size * dx, y + size * dy, size, c,
          { alpha: .55 * phase, scale: pop });
      }
      K.element(ctx, e.kind, x, y, size, color,
        { alpha: phase, scale: pop, rotate: idl.rotate * 2,
          outline: P.deep, outlineWidth: .1 });
      const la = K.clamp((rawPhase(e, i, items.length) - .55) / .3);
      if (e.label && la > 0) {
        ctx.save(); ctx.globalAlpha = la;
        ctx.font = `800 ${st.u * .028}px Arial, sans-serif`;
        const lw = ctx.measureText(e.label.toUpperCase()).width + st.u * .05;
        const lx = Math.max(lw / 2 + 4, Math.min(x, w - lw / 2 - 4));
        const ly = Math.min(y + size * .58 + st.u * .035, captionTop - st.u * .04);
        ctx.fillStyle = PAPER; ctx.strokeStyle = P.deep; ctx.lineWidth = st.u * .006;
        ctx.fillRect(lx - lw / 2, ly - st.u * .036, lw, st.u * .052);
        ctx.strokeRect(lx - lw / 2, ly - st.u * .036, lw, st.u * .052);
        ctx.fillStyle = P.deep; ctx.textAlign = 'center';
        ctx.fillText(e.label.toUpperCase(), lx, ly + st.u * .002);
        ctx.restore();
      }
    });

    /* burst field becomes a printed price-tag label, not a balloon */
    if (m.burst) {
      const ph = K.backOut(K.cuePhase(bp, .5, .25));
      if (ph > 0) {
        ctx.save();
        ctx.translate(w - st.u * .2, stageY + st.u * .02);
        ctx.rotate(-.1 + Math.sin(t * 1.8) * .03);
        ctx.scale(ph, ph);
        ctx.fillStyle = P.deep;
        ctx.fillRect(-st.u * .105 + st.u * .012, -st.u * .042 + st.u * .012, st.u * .21, st.u * .084);
        ctx.fillStyle = PAPER;
        ctx.fillRect(-st.u * .105, -st.u * .042, st.u * .21, st.u * .084);
        ctx.strokeStyle = P.deep; ctx.lineWidth = st.u * .007;
        ctx.strokeRect(-st.u * .105, -st.u * .042, st.u * .21, st.u * .084);
        ctx.fillStyle = P.main; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `900 ${st.u * .042}px 'Arial Black', Arial, sans-serif`;
        ctx.fillText(String(m.burst).toUpperCase().replace(/!+$/, ''), 0, st.u * .002, st.u * .19);
        ctx.restore();
      }
    }
    ctx.restore(); /* camera */

    /* note printed on the foot band, above the caption zone */
    if (m.note) {
      ctx.save();
      ctx.font = `800 ${st.u * .032}px Arial, sans-serif`;
      ctx.fillStyle = P.deep; ctx.textAlign = 'left';
      K.wrap(ctx, m.note, st.mw, 1).forEach(line =>
        ctx.fillText(line, st.mx, captionTop + st.u * .055));
      ctx.restore();
    }
    /* scene entrance: the next print slides over the wall */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, w * (1 - bp / .14), h);
      ctx.fillStyle = P.deep;
      ctx.fillRect(w * (1 - bp / .14) - st.u * .008, 0, st.u * .008, h);
      ctx.restore();
    }
  }});
})();
