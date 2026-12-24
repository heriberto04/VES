/* Paper-cut lightbox: layered blue silhouettes backlit warm, lit
   windows in a row, moon, dark pine foreground. */
(() => {
  const P = { ink: '#f3e5c3', main: '#101a3d', accent: '#ffb84d', soft: '#f7ead0' };
  VES.registerStyle('lemo:paper-lantern', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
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
      window.__PREV_SCENE__.visualStyle === 'lemo:paper-lantern';
    /* camera over the sheet: slow push + pan, direction from the seed,
       plus a barely-there handheld sway; never a locked frame */
    const camE = K.easeInOut(bp), camDir = seed % 2 ? 1 : -1;
    ctx.save();
    ctx.translate(w / 2 + camDir * (camE - .5) * st.u * 0.045,
      h * .46 + (camE - .5) * st.u * -0.018 +
      Math.sin(t * .45 + seed % 7) * st.u * .002);
    const camS = 1.035 + camE * 0.04;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .46);

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0a1230'); sky.addColorStop(.6, '#1c2c63'); sky.addColorStop(1, '#2c3f7d');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    /* stars + moon with halo */
    const rand = K.rng(5);
    ctx.fillStyle = '#f7ead0';
    for (let i = 0; i < 80; i++) {
      ctx.globalAlpha = .25 + .65 * Math.abs(Math.sin(t * 3 + i * 1.7));
      ctx.fillRect(rand() * w, rand() * h * .5, 2, 2);
    }
    ctx.globalAlpha = 1;
    const hasMoon = (m.elements || []).some(e => e.kind === 'moon');
    const mx = w * .84, my = st.y + st.height * .02, mr = hasMoon ? 0 : st.u * .045;
    const halo = ctx.createRadialGradient(mx, my, mr * .4, mx, my, mr * 3.4);
    halo.addColorStop(0, 'rgba(247,234,208,.55)'); halo.addColorStop(1, 'rgba(247,234,208,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(mx, my, mr * 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.soft;
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    /* backlit glow at the heart of the box */
    const gx = w * (.38 + ((seed >> 4) % 10) / 10 * .24), gy = st.y + st.height * .52;
    const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, st.u * .62);
    const flicker = .92 + Math.sin(t * 9) * .03 + Math.sin(t * 23) * .02;
    glow.addColorStop(0, `rgba(255,184,77,${.34 * flicker})`);
    glow.addColorStop(.55, `rgba(255,150,60,${.14 * flicker})`);
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
    /* layered mountain planes, pale at back to dark in front */
    const ridge = (baseY, amp, color, seed) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(0, baseY);
      const n = 7;
      for (let i = 0; i <= n; i++) {
        const x = w * i / n;
        const peak = baseY - amp * (.45 + K.hash(seed + i * 13) * .75);
        ctx.lineTo(x - w / n * .5, baseY - amp * .18);
        ctx.lineTo(x, peak);
      }
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    };
    ridge(st.y + st.height * .58, st.height * .34, '#42579c', seed % 89 + 3);
    ridge(st.y + st.height * .72, st.height * .3, '#2a3a75', seed % 71 + 17);
    /* a row of lit windows crossing the middle plane, like a night train */
    const groundY = st.y + st.height * (st.vertical ? .94 : .8);
    const wy = groundY - st.u * .04;
    ctx.fillStyle = '#16224f';
    ctx.fillRect(0, wy - st.u * .014, w, groundY - wy + st.u * .014);
    const slide = K.easeOut(K.clamp(rp / .8));
    const pitch = w / 18;
    for (let i = 0; i < 18; i++) {
      const x = i * pitch + pitch * (.28 + ((seed >> 6) % 5) * .09) + slide * st.u * .012;
      const lit = K.hash(i * 31) > .18;
      ctx.fillStyle = lit ? `rgba(255,196,92,${.62 + Math.sin(t * 7 + i) * .08})` : '#232f5e';
      ctx.fillRect(x, wy, pitch * .44, st.u * .026);
    }
    /* dark foreground plane below the ground line */
    ctx.fillStyle = '#101c46';
    ctx.fillRect(0, groundY, w, h - groundY);
    /* elements in depth planes: dark silhouettes rimmed by the light */
    const lanternItems = m.elements || [];
    lanternItems.forEach((item, i) => {
      const cue = K.resolveCue(item, i, {});
      const raw = cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, lanternItems.length);
      const phase = K.easeOut(raw);
      if (phase <= 0) return;
      const idl = K.idle(t, i * 1.37, st.u * .008 * phase);
      const x = st.x + item.at[0] / 100 * st.width + idl.x;
      const size = Math.min(st.width, st.height) * (st.vertical ? 1.24 : 1.58)
        * (item.size || 26) / 100;
      const SKY = {moon:1, sun:1, star:1, cloud:1, bird:1, plane:1, satellite:1, planet:1};
      const FOOT = {tree:.5, house:.45, person:.5, building:.5, castle:.475, mountain:.425, car:.36, train:.455, bridge:.5, door:.475, flag:.5};
      const y = (SKY[item.kind]
        ? st.y + Math.min(item.at[1], 36) / 100 * st.height
        : groundY - size * (FOOT[item.kind] == null ? .45 : FOOT[item.kind]))
        + (1 - phase) * st.u * .05 + idl.y * (SKY[item.kind] ? 1 : .35);
      /* warm halo behind each plane */
      const hg = ctx.createRadialGradient(x, y, 0, x, y, size * .95);
      hg.addColorStop(0, `rgba(255,184,77,${.3 * phase * flicker})`);
      hg.addColorStop(1, 'rgba(255,184,77,0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(x, y, size * .95, 0, Math.PI * 2); ctx.fill();
      K.element(ctx, item.kind, x, y, size, P[item.tone] || P.main,
        { alpha: phase,
          outline: item.tone === 'accent' ? 'rgba(247,234,208,.9)' : 'rgba(255,196,92,.85)',
          outlineWidth: .04 });
      const la = K.clamp((raw - .55) / .3);
      if (la > 0 && item.label) {
        ctx.save(); ctx.globalAlpha = la;
        K.elementLabel(ctx, x, SKY[item.kind] ? y + size * .62 + st.u * .03
          : groundY + st.u * .052, item.label, P.ink, st.u);
        ctx.restore();
      }
    });
    /* foreground pine silhouettes along the bottom of the box */
    ctx.fillStyle = '#070d26';
    const pine = (x, base, s) => {
      ctx.beginPath();
      ctx.moveTo(x, base - s);
      ctx.lineTo(x + s * .3, base - s * .45); ctx.lineTo(x + s * .14, base - s * .45);
      ctx.lineTo(x + s * .38, base); ctx.lineTo(x - s * .38, base);
      ctx.lineTo(x - s * .14, base - s * .45); ctx.lineTo(x - s * .3, base - s * .45);
      ctx.closePath(); ctx.fill();
    };
    const floorY = h * .985;
    for (let i = 0; i < 15; i++) {
      const x = (i + .5) / 15 * w + (K.hash(i * 7) - .5) * st.u * .03;
      pine(x, floorY, st.u * (.075 + K.hash(i * 11) * .06));
    }
    ctx.fillRect(0, floorY - 2, w, h - floorY + 2);
    /* fireflies drifting in the warm layer */
    for (let i = 0; i < 12; i++) {
      const fx = (K.hash(i * 41) + Math.sin(t * 2 + i * 2.4) * .02) * w;
      const fy = st.y + (K.hash(i * 53) * .8 + Math.cos(t * 2.6 + i) * .02) * st.height;
      ctx.fillStyle = `rgba(255,214,130,${.35 + .5 * Math.abs(Math.sin(t * 5 + i * 2))})`;
      ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    /* the shallow wooden box the sheets live in */
    ctx.save();
    ctx.strokeStyle = '#241407'; ctx.lineWidth = st.u * .03;
    ctx.strokeRect(st.u * .03, st.u * .03, w - st.u * .06, h - st.u * .06);
    ctx.strokeStyle = 'rgba(255,196,92,.35)'; ctx.lineWidth = Math.max(1.2, st.u * .003);
    ctx.strokeRect(st.u * .048, st.u * .048, w - st.u * .096, h - st.u * .096);
    ctx.restore();
    K.title(ctx, st, scene.title, P.ink, { font: 'Georgia,serif', weight: 700 });
    K.note(ctx, st, m.note, P.soft, { font: 'Georgia,serif', weight: 600 });
    K.vignette(ctx, w, h, .5);
    ctx.restore(); /* camera */
    /* scene entrance: fade in from the material colour when the
       previous beat used this style (adapter-owned transition) */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.globalAlpha = (1 - bp / .14) * .88;
      ctx.fillStyle = '#101a3d';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }});
})();
