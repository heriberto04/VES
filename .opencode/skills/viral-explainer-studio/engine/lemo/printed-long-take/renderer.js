/* Printed long take: scratchboard on black — horizontal white and gold
   scratched lines, redrawn contours, slow camera drift, one take. */
(() => {
  const P = { ink: '#f2ede2', main: '#f2ede2', accent: '#c9c2b2', soft: '#e0a83c' };
  VES.registerStyle('lemo:printed-long-take', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    ctx.fillStyle = '#0c0b09'; ctx.fillRect(0, 0, w, h);
    /* slow drift of the whole plate: the long take */
    const driftX = (bp - .5) * st.u * .045;
    const driftY = Math.sin(bp * Math.PI) * st.u * .012;
    ctx.save();
    ctx.translate(driftX, driftY);
    /* scratches stay inside the plate frame */
    ctx.beginPath();
    ctx.rect(st.u * .03, st.u * .03, w - st.u * .06, h - st.u * .06);
    ctx.clip();
    const horizon = h * (st.vertical ? .6 : .64);
    /* scratched sky: dense horizontal lines, gold near the horizon */
    const rand = K.rng(61);
    ctx.lineCap = 'round';
    for (let y = st.y - st.u * .06; y < horizon; y += st.u * .011) {
      const depth = (y - st.y) / Math.max(1, horizon - st.y);
      const goldMix = Math.pow(Math.max(0, depth), 2.2);
      const reveal = K.clamp(rp * 1.6 - depth * .35);
      if (reveal <= 0) continue;
      for (let x = -st.u * .08; x < w; x += st.u * (.09 + rand() * .14)) {
        if (rand() > .32 + depth * .68) continue;
        const len = st.u * (.05 + rand() * .13) * reveal;
        const warm = rand() < goldMix;
        ctx.strokeStyle = warm
          ? `rgba(224,168,60,${.25 + rand() * .55})`
          : `rgba(242,237,226,${.12 + rand() * .4})`;
        ctx.lineWidth = st.u * (.0028 + rand() * .003);
        ctx.beginPath();
        ctx.moveTo(x, y + (rand() - .5) * st.u * .004);
        ctx.lineTo(x + len, y + (rand() - .5) * st.u * .004);
        ctx.stroke();
      }
    }
    /* low sun glow scratched through */
    const sunX = w * .68, sunY = horizon - st.u * .02;
    const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, st.u * .34);
    glow.addColorStop(0, `rgba(224,168,60,${.5 * K.clamp(rp * 1.4)})`);
    glow.addColorStop(1, 'rgba(224,168,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - st.u * .34, sunY - st.u * .34, st.u * .68, st.u * .68);
    /* dark water / ground with reflection scratches */
    ctx.fillStyle = '#100e0b';
    ctx.fillRect(-st.u * .1, horizon, w + st.u * .2, h - horizon + st.u * .1);
    for (let y = horizon + st.u * .014; y < h * .93; y += st.u * .016) {
      const depth = (y - horizon) / Math.max(1, st.noteY - horizon);
      for (let x = -st.u * .05; x < w; x += st.u * (.07 + rand() * .12)) {
        if (rand() > .55) continue;
        const nearSun = Math.max(0, 1 - Math.abs(x - sunX) / (w * .4));
        ctx.strokeStyle = rand() < nearSun * .8
          ? `rgba(224,168,60,${.2 + rand() * .5})`
          : `rgba(242,237,226,${.08 + rand() * .26})`;
        ctx.lineWidth = st.u * .0035;
        const len = st.u * (.03 + rand() * .09) * (0.5 + depth);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
      }
    }
    /* far shore silhouette */
    ctx.fillStyle = '#060505';
    ctx.beginPath();
    ctx.moveTo(-st.u * .1, horizon);
    ctx.quadraticCurveTo(w * .25, horizon - st.u * .045, w * .5, horizon - st.u * .012);
    ctx.quadraticCurveTo(w * .78, horizon - st.u * .05, w + st.u * .1, horizon - st.u * .01);
    ctx.lineTo(w + st.u * .1, horizon + st.u * .012);
    ctx.lineTo(-st.u * .1, horizon + st.u * .012);
    ctx.closePath(); ctx.fill();
    /* elements scratched in: redrawn ghost contours, then the kept line.
       Each is revealed by a left-to-right scratch sweep. */
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.22 : 1.68);
    /* semantic scale: a walker must not stand as tall as the building */
    const KIND_SCALE = { person: .72, crowd: .8, building: 1.14, house: 1.05,
                         tree: 1.05, moon: .92, sun: .92 };
    const BOTTOM = { person: .5, crowd: .55, building: .5, house: .45, tree: .5,
                     car: .31, truck: .36, train: .47, castle: .47, chair: .48 };
    (m.elements || []).forEach((item, i) => {
      const phase = K.easeOut(K.stagger(rp, i, .14, .55));
      if (phase <= 0) return;
      const size = base * (item.size || 26) / 100 * (KIND_SCALE[item.kind] || 1);
      const x = w * .06 + item.at[0] / 100 * w * .88;
      let y = h * .16 + item.at[1] / 100 * h * .44;
      /* figures and buildings plant their bases on the shore line */
      if (item.at[1] >= 45) y = horizon - size * (BOTTOM[item.kind] == null ? .47 : BOTTOM[item.kind]);
      const jitter = Math.sin(t * 26 + i * 5) * st.u * .0016;
      /* dark backing so window/door cutouts read as unlit openings,
         not as sky scratches showing through the facade */
      if (['building', 'house', 'castle', 'factory'].includes(item.kind)) {
        ctx.save(); ctx.globalAlpha = .96 * phase; ctx.fillStyle = '#0c0b09';
        ctx.fillRect(x - size * .34, y - size * .52, size * .68, size * 1.04);
        ctx.restore();
      }
      for (const [ox, oy, a] of [[-.018, .012, .2], [.016, -.01, .26], [-.008, -.016, .16]]) {
        K.element(ctx, item.kind, x + size * ox + jitter, y + size * oy, size,
          'rgba(242,237,226,.9)', { alpha: a * phase });
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - size * .8, y - size * .9, size * 1.6 * phase, size * 1.8);
      ctx.clip();
      K.element(ctx, item.kind, x, y, size, P[item.tone] || P.main,
        { alpha: .96, outline: '#0c0b09', outlineWidth: .05 });
      /* scratch hatching across the kept silhouette, clipped to its box */
      ctx.strokeStyle = 'rgba(12,11,9,.2)'; ctx.lineWidth = Math.max(1, st.u * .0022);
      const sr = K.rng(300 + i * 31);
      for (let sy = y - size * .48; sy < y + size * .5; sy += st.u * .02) {
        let sx = x - size * .42 + sr() * size * .2;
        while (sx < x + size * .38) {
          const len = size * (.1 + sr() * .22);
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + len, sy); ctx.stroke();
          sx += len + size * (.06 + sr() * .14);
        }
      }
      ctx.restore();
      if (phase > .85 && item.label)
        K.elementLabel(ctx, x, Math.max(y + size * .62, horizon + st.u * .06),
          item.label, P.ink, st.u, 'rgba(12,11,9,.9)');
    });
    ctx.restore();
    /* title scratched in white, note below */
    K.title(ctx, st, scene.title, P.ink,
      { font: '"Segoe Print","Comic Sans MS",cursive', weight: 700 });
    K.note(ctx, st, m.note, P.accent,
      { font: '"Segoe Print","Comic Sans MS",cursive', weight: 600 });
    /* frame line + chalk dust */
    ctx.strokeStyle = 'rgba(242,237,226,.28)'; ctx.lineWidth = 1.6;
    ctx.strokeRect(st.u * .03, st.u * .03, w - st.u * .06, h - st.u * .06);
    K.grain(ctx, w, h, .9, 67, '242,237,226');
    K.vignette(ctx, w, h, .5);
  }});
})();
