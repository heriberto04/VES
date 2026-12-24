/* Printed long take: a scratchboard world in ink and paper with
   ONE red, crossed by one unbroken camera move. Tone is cut, not
   shaded: sky is parallel horizontal cuts, hill shadows carry
   knife lines down the fall line, water is ink with cut ripples.
   At least three layers in every frame (sky / ridge / forest band /
   foreground posts) sliding past each other like a printed diorama.
   The red is reserved for one small subject: the hero element. */
(() => {
  'use strict';
  const INK = '#0c0b09', PAPER = '#f2ede2', RED = '#d92b1c', SUN = '#e0a83c';
  const P = { ink: PAPER, main: PAPER, accent: RED, soft: SUN };
  VES.registerStyle('lemo:printed-long-take', { draw(ctx, w, h, scene, t, progress) {
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const items = m.elements || [];
    const seedStr = String(scene.title || '') + '|' + String(m.note || '') +
      '|' + items.map(e => e.kind).join(',');
    let seedH = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      seedH ^= seedStr.charCodeAt(i); seedH = Math.imul(seedH, 16777619);
    }
    const seed = seedH >>> 0;
    const prevSame = window.__PREV_SCENE__ &&
      window.__PREV_SCENE__.visualStyle === 'lemo:printed-long-take';
    /* one continuous move: travel accumulates across the beat and,
       when the previous beat used this style, starts where it left
       off instead of cutting back */
    const dir = seed % 2 ? 1 : -1;
    const travel = (prevSame ? .55 : 0) + bp * .9;
    const horizon = h * (st.vertical ? .58 : .62);
    ctx.fillStyle = INK; ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round';

    /* sky: parallel horizontal cuts, width makes the light; the
       cut field itself travels slowly (far layer) */
    const skyRand = K.rng(seed % 997 + 61);
    const skyOff = (travel * st.u * .05 * dir) % (st.u * .3);
    for (let y = st.u * .04; y < horizon; y += st.u * .013) {
      const depth = y / horizon;
      const reveal = K.clamp(bp * 1.7 - depth * .3 + .25);
      if (reveal <= 0) continue;
      for (let x = -st.u * .3; x < w + st.u * .1; x += st.u * (.1 + skyRand() * .16)) {
        if (skyRand() > .25 + depth * .75) continue;
        const len = st.u * (.05 + skyRand() * .14) * reveal;
        const warm = skyRand() < Math.pow(depth, 3) * .8;
        ctx.strokeStyle = warm
          ? `rgba(224,168,60,${.3 + skyRand() * .5})`
          : `rgba(242,237,226,${.14 + skyRand() * .42})`;
        ctx.lineWidth = st.u * (.0028 + skyRand() * .0032);
        const xx = x - skyOff * dir;
        ctx.beginPath();
        ctx.moveTo(xx, y + (skyRand() - .5) * st.u * .004);
        ctx.lineTo(xx + len, y + (skyRand() - .5) * st.u * .004);
        ctx.stroke();
      }
    }
    /* low sun: a cut disc, the one warm yellow, travelling slowest */
    const sunX = w * (.3 + (seed % 40) / 100) - travel * st.u * .03 * dir;
    const sunY = horizon - st.u * .16;
    ctx.save();
    ctx.strokeStyle = SUN; ctx.globalAlpha = .9;
    for (let r = st.u * .012; r < st.u * .075; r += st.u * .011) {
      ctx.lineWidth = st.u * .005;
      ctx.beginPath(); ctx.arc(sunX, sunY, r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    /* far ridge: ink silhouette, knife lines down the fall line,
       mid-speed parallax, seeded peaks */
    const ridgeOff = travel * st.u * .16 * dir;
    const ridgeY = x => horizon - st.u * (.1 + .09 *
      Math.abs(Math.sin((x + ridgeOff) * .004 + seed % 7)) +
      .05 * Math.sin((x + ridgeOff) * .011 + seed % 13));
    ctx.fillStyle = '#171310';
    ctx.beginPath(); ctx.moveTo(-st.u * .1, horizon + 2);
    for (let x = -st.u * .1; x <= w + st.u * .1; x += st.u * .03) ctx.lineTo(x, ridgeY(x));
    ctx.lineTo(w + st.u * .1, horizon + 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(242,237,226,.75)'; ctx.lineWidth = st.u * .004;
    ctx.beginPath();
    for (let x = -st.u * .1; x <= w + st.u * .1; x += st.u * .03)
      x <= -st.u * .09 ? ctx.moveTo(x, ridgeY(x)) : ctx.lineTo(x, ridgeY(x));
    ctx.stroke();
    const fallRand = K.rng(seed % 499 + 17);
    ctx.strokeStyle = 'rgba(242,237,226,.4)';
    for (let i = 0; i < 90; i++) {
      const x = fallRand() * (w + st.u * .2) - st.u * .1;
      const y0 = ridgeY(x) + st.u * .012;
      const len = st.u * (.03 + fallRand() * .07);
      ctx.lineWidth = st.u * (.0025 + fallRand() * .0025);
      ctx.beginPath(); ctx.moveTo(x, y0);
      ctx.lineTo(x + len * .45 * dir, y0 + len); ctx.stroke();
    }

    /* water / ground: ink with cut ripples, faster parallax */
    ctx.fillStyle = '#100e0b'; ctx.fillRect(0, horizon, w, h - horizon);
    const ripRand = K.rng(seed % 331 + 41);
    const ripOff = (travel * st.u * .3 * dir) % (st.u * .24);
    for (let y = horizon + st.u * .016; y < h * .94; y += st.u * .017) {
      const depth = (y - horizon) / Math.max(1, h - horizon);
      for (let x = -st.u * .24; x < w + st.u * .1; x += st.u * (.08 + ripRand() * .13)) {
        if (ripRand() > .6) continue;
        const xx = x - ripOff * dir;
        const nearSun = Math.max(0, 1 - Math.abs(xx - sunX) / (w * .42));
        ctx.strokeStyle = ripRand() < nearSun * .75
          ? `rgba(224,168,60,${.25 + ripRand() * .5})`
          : `rgba(242,237,226,${.1 + ripRand() * .3})`;
        ctx.lineWidth = st.u * .0035;
        const len = st.u * (.03 + ripRand() * .1) * (.5 + depth);
        ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx + len, y); ctx.stroke();
      }
    }

    /* forest band: cut pines along the shore, wrapping with travel */
    const pine = (x, base, s, alpha) => {
      ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = INK;
      ctx.strokeStyle = 'rgba(242,237,226,.5)'; ctx.lineWidth = st.u * .003;
      ctx.beginPath();
      ctx.moveTo(x, base - s);
      ctx.lineTo(x + s * .3, base - s * .42); ctx.lineTo(x + s * .14, base - s * .42);
      ctx.lineTo(x + s * .38, base); ctx.lineTo(x - s * .38, base);
      ctx.lineTo(x - s * .14, base - s * .42); ctx.lineTo(x - s * .3, base - s * .42);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    };
    const forestOff = (travel * st.u * .42 * dir) % (st.u * .34);
    const forestRand = K.rng(seed % 211 + 7);
    for (let i = -1; i < Math.ceil(w / (st.u * .17)) + 1; i++) {
      const x = i * st.u * .17 + forestRand() * st.u * .05 - forestOff * dir;
      pine(x, horizon + st.u * .012, st.u * (.09 + forestRand() * .07), .95);
    }

    /* elements: the hero carries the one red; everything else is
       paper cut from ink. Planted on the shore, revealed on cue,
       travelling with the mid-ground so the take never parks. */
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.35 : 1.85);
    const BOTTOM = { person: .5, crowd: .55, building: .5, house: .45, tree: .5,
                     car: .31, truck: .36, train: .47, castle: .47, chair: .48,
                     boat: .42, wave: .45 };
    const rawPhase = (item, i, n) => { const cue = K.resolveCue(item, i, { cues: m.cues });
      return cue != null ? K.cuePhase(bp, cue, .18) : K.spreadStagger(bp, i, n); };
    items.forEach((item, i) => {
      const phase = K.easeOut(rawPhase(item, i, items.length));
      if (phase <= 0) return;
      const size = base * (item.size || 26) / 100 * (i === 0 ? 1.12 : .92);
      const drift = (bp - .5) * st.u * .05 * dir * (i === 0 ? .4 : 1);
      const x = w * .06 + item.at[0] / 100 * w * .88 - drift;
      const ground = item.at[1] >= 42;
      let y = ground ? horizon - size * (BOTTOM[item.kind] ?? .47)
                     : h * .15 + item.at[1] / 100 * h * .34;
      y += (1 - phase) * st.u * .05;
      const idl = K.idle(t, i * 1.7 + 2, st.u * .004 * phase);
      const color = i === 0 ? RED
        : (item.kind === 'sun' || item.kind === 'moon') ? SUN : PAPER;
      if (['building', 'house', 'castle', 'factory'].includes(item.kind)) {
        ctx.save(); ctx.globalAlpha = .95 * phase; ctx.fillStyle = INK;
        ctx.fillRect(x - size * .36, y - size * .54, size * .72, size * 1.08);
        ctx.restore();
      }
      /* redrawn ghost contour, then the kept cut */
      K.element(ctx, item.kind, x + size * .016 + idl.x, y - size * .012 + idl.y,
        size, PAPER, { alpha: .22 * phase });
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - size * .85, y - size * .95, size * 1.7 * phase, size * 1.9);
      ctx.clip();
      K.element(ctx, item.kind, x + idl.x, y + idl.y, size, color,
        { alpha: .97, outline: INK, outlineWidth: .05 });
      /* knife hatching across the silhouette, following the light */
      ctx.strokeStyle = 'rgba(12,11,9,.28)';
      ctx.lineWidth = Math.max(1, st.u * .0024);
      const sr = K.rng(seed % 101 + i * 31);
      for (let sy = y - size * .48; sy < y + size * .5; sy += st.u * .021) {
        let sx = x - size * .42 + sr() * size * .18;
        while (sx < x + size * .36) {
          const len = size * (.09 + sr() * .2);
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + len, sy + len * .12); ctx.stroke();
          sx += len + size * (.07 + sr() * .13);
        }
      }
      ctx.restore();
      const la = K.clamp((rawPhase(item, i, items.length) - .55) / .3);
      if (la > 0 && item.label) {
        ctx.save(); ctx.globalAlpha = la;
        K.elementLabel(ctx, x, Math.min(horizon + st.u * .075, h * .8),
          item.label, PAPER, st.u, 'rgba(12,11,9,.92)');
        ctx.restore();
      }
    });

    /* foreground: fence posts / branches sweeping past fastest,
       wrapping around the travelling camera */
    const fgOff = (travel * st.u * .85 * dir) % (st.u * .52);
    ctx.save();
    ctx.strokeStyle = 'rgba(242,237,226,.5)'; ctx.lineCap = 'round';
    for (let i = -1; i < Math.ceil(w / (st.u * .52)) + 1; i++) {
      const x = i * st.u * .52 - fgOff * dir;
      const baseY = h * (st.vertical ? .84 : .93);
      ctx.lineWidth = st.u * .014;
      ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x + st.u * .012, baseY - st.u * .17); ctx.stroke();
      ctx.lineWidth = st.u * .008;
      ctx.beginPath();
      ctx.moveTo(x - st.u * .2, baseY - st.u * .1);
      ctx.lineTo(x + st.u * .24, baseY - st.u * .125);
      ctx.stroke();
    }
    ctx.restore();

    /* title cut in paper, note below; no frame line, the print is
       the whole frame */
    K.title(ctx, st, scene.title, PAPER,
      { font: '"Segoe Print","Comic Sans MS",cursive', weight: 700 });
    K.note(ctx, st, m.note, 'rgba(242,237,226,.85)',
      { font: '"Segoe Print","Comic Sans MS",cursive', weight: 600 });
    K.grain(ctx, w, h, .8, seed % 89 + 67, '242,237,226');
    K.vignette(ctx, w, h, .45);
  }});
})();
