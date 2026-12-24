/* Gilded illumination: ultramarine miniature with gold suns and stars,
   green hills, patterned border, one gold-leaf dropped initial. */
(() => {
  const P = { ink: '#f3e3b3', main: '#c8433c', accent: '#e8b64c', soft: '#3f7d4e' };
  VES.registerStyle('lemo:gilded-illumination', { draw(ctx, w, h, scene, t, progress) {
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
      window.__PREV_SCENE__.visualStyle === 'lemo:gilded-illumination';
    /* camera over the sheet: slow push + pan, direction from the seed,
       plus a barely-there handheld sway; never a locked frame */
    const camE = K.easeInOut(bp), camDir = seed % 2 ? 1 : -1;
    ctx.save();
    ctx.translate(w / 2 + camDir * (camE - .5) * st.u * 0.035,
      h * .46 + (camE - .5) * st.u * -0.02 +
      Math.sin(t * .45 + seed % 7) * st.u * .002);
    const camS = 1.02 + camE * 0.03;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .46);

    /* miniature panel inside a patterned border */
    const bx = st.u * .045, by = st.u * .045, bw = w - bx * 2, bh = h - by * 2;
    const borderCol = ['#7a1f1f', '#1d3a5f', '#2e5a3e'][seed % 3];
    ctx.fillStyle = borderCol; ctx.fillRect(0, 0, w, h);
    /* border pattern: alternating gold diamonds and dots */
    ctx.fillStyle = P.accent;
    const step = st.u * .055;
    const diamond = (x, y, s) => {
      ctx.beginPath();
      ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y);
      ctx.closePath(); ctx.fill();
    };
    for (let x = step / 2; x < w; x += step) { diamond(x, by / 2, st.u * .013); diamond(x, h - by / 2, st.u * .013); }
    for (let y = step / 2; y < h; y += step) { diamond(bx / 2, y, st.u * .013); diamond(w - bx / 2, y, st.u * .013); }
    ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .006;
    ctx.strokeRect(bx, by, bw, bh);
    /* ultramarine sky */
    /* ground per miniature: ultramarine, deep teal, or punched gold leaf */
    const goldGround = seed % 3 === 2;
    const sky = ctx.createLinearGradient(0, by, 0, by + bh);
    if (goldGround) {
      sky.addColorStop(0, '#d9a83c'); sky.addColorStop(.62, '#c9962e'); sky.addColorStop(1, '#b57f16');
    } else if (seed % 3 === 1) {
      sky.addColorStop(0, '#14424a'); sky.addColorStop(.62, '#1d5560'); sky.addColorStop(1, '#256873');
    } else {
      sky.addColorStop(0, '#1b2a7a'); sky.addColorStop(.62, '#27399b'); sky.addColorStop(1, '#31479e');
    }
    ctx.fillStyle = sky; ctx.fillRect(bx, by, bw, bh);
    ctx.save();
    ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
    /* gold stars, twinkling */
    const rand = K.rng(13);
    for (let i = 0; i < 90; i++) {
      const x = bx + rand() * bw, y = by + rand() * bh * .62;
      ctx.globalAlpha = .35 + .6 * Math.abs(Math.sin(t * 4 + i * 1.9));
      ctx.fillStyle = goldGround ? 'rgba(122,84,16,.55)' : '#f3d67c';
      const s = st.u * (.004 + rand() * .005);
      ctx.fillRect(x - s, y - 1, s * 2, 2); ctx.fillRect(x - 1, y - s, 2, s * 2);
    }
    ctx.globalAlpha = 1;
    /* flat white clouds */
    ctx.fillStyle = 'rgba(243,227,179,.92)';
    [[.42, .2], [.62, .15], [.3, .3]].forEach(([fx, fy], i) => {
      const cx = bx + bw * fx + Math.sin(t * 2.4 + i * 2) * st.u * .008;
      const cy = by + bh * fy;
      ctx.beginPath(); ctx.ellipse(cx, cy, st.u * .055, st.u * .02, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + st.u * .03, cy - st.u * .016, st.u * .034, st.u * .017, 0, 0, Math.PI * 2); ctx.fill();
    });
    /* great gold sun with ray halo, top right of the miniature */
    const sunX = bx + bw * (seed % 2 ? .82 : .68), sunY = by + bh * (st.vertical ? .17 : .2), sunR = st.u * .062;
    const sunIn = K.backOut(K.clamp(rp / .4));
    ctx.save(); ctx.translate(sunX, sunY); ctx.scale(sunIn, sunIn);
    ctx.strokeStyle = P.accent; ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8 + t * .12;
      ctx.lineWidth = st.u * (i % 2 ? .004 : .007);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * sunR * 1.12, Math.sin(a) * sunR * 1.12);
      ctx.lineTo(Math.cos(a) * sunR * (i % 2 ? 1.45 : 1.7), Math.sin(a) * sunR * (i % 2 ? 1.45 : 1.7));
      ctx.stroke();
    }
    const gold = ctx.createRadialGradient(-sunR * .3, -sunR * .3, sunR * .1, 0, 0, sunR);
    gold.addColorStop(0, '#ffe9a3'); gold.addColorStop(.7, '#e8b64c'); gold.addColorStop(1, '#c08a1e');
    ctx.fillStyle = gold;
    ctx.beginPath(); ctx.arc(0, 0, sunR, 0, Math.PI * 2); ctx.fill();
    /* gold leaf is laid in squares: seams across the disc */
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, sunR, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(138,95,16,.4)'; ctx.lineWidth = Math.max(1, st.u * .002);
    for (let gx = -sunR; gx <= sunR; gx += sunR * .5) {
      ctx.beginPath(); ctx.moveTo(gx, -sunR); ctx.lineTo(gx, sunR); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-sunR, gx); ctx.lineTo(sunR, gx); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#8a5f10'; ctx.lineWidth = st.u * .004; ctx.stroke();
    ctx.restore();
    /* green hills with a winding path */
    const hillY = by + bh * .78;
    ctx.fillStyle = '#2e6b3e';
    ctx.beginPath();
    ctx.moveTo(bx, hillY + bh * .06);
    ctx.quadraticCurveTo(bx + bw * .3, hillY - bh * .1, bx + bw * .55, hillY);
    ctx.quadraticCurveTo(bx + bw * .8, hillY + bh * .07, bx + bw, hillY - bh * .02);
    ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx, by + bh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3f7d4e';
    ctx.beginPath();
    ctx.moveTo(bx, hillY + bh * .12);
    ctx.quadraticCurveTo(bx + bw * .45, hillY + bh * .02, bx + bw, hillY + bh * .1);
    ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx, by + bh);
    ctx.closePath(); ctx.fill();
    /* dotted gold flowers on the hills */
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = i % 3 ? '#f3d67c' : '#e88ca0';
      ctx.beginPath();
      ctx.arc(bx + K.hash(i * 19) * bw, hillY + K.hash(i * 23) * bh * .17, st.u * .005, 0, Math.PI * 2);
      ctx.fill();
    }
    /* elements as flat miniature figures with gold halos */
    const gildedItems = m.elements || [];
    gildedItems.forEach((item, i) => {
      const cue = K.resolveCue(item, i, {});
      const raw = cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, gildedItems.length);
      const phase = K.easeOut(raw);
      if (phase <= 0) return;
      const idl = K.idle(t, i * 1.37, st.u * .007 * phase);
      const x = st.x + item.at[0] / 100 * st.width + idl.x;
      const size = Math.min(st.width, st.height) * (item.size || 26) / 100 * (st.vertical ? 1.3 : 1.55);
      const FOOT = {castle:.475, house:.45, building:.5, tree:.5, factory:.475,
        person:.5, crowd:.5, mountain:.425, car:.36, truck:.36, train:.455,
        island:.475, volcano:.45, bridge:.5, chair:.48, door:.475, flag:.5, pin:.5};
      let y = st.y + item.at[1] / 100 * st.height;
      if (FOOT[item.kind] != null) y = hillY + bh * .035 - size * FOOT[item.kind];
      else if (item.kind === 'leaf' || item.kind === 'flower') y = hillY + bh * .1;
      y += (1 - phase) * st.u * .04 + idl.y * (FOOT[item.kind] != null ? .35 : 1);
      K.element(ctx, item.kind, x, y, size, P[item.tone] || P.main,
        { alpha: phase, outline: 'rgba(232,182,76,.9)', outlineWidth: .045 });
      const la = K.clamp((raw - .55) / .3);
      if (la > 0 && item.label) {
        ctx.save(); ctx.globalAlpha = la;
        K.elementLabel(ctx, x, y + size * .62 + st.u * .03, item.label, P.ink, st.u,
          'rgba(20,32,79,.85)');
        ctx.restore();
      }
    });
    ctx.restore();
    /* gold-leaf dropped initial in a decorated square */
    const initial = String(m.initial || scene.title.trim().charAt(0) || 'A').toUpperCase().slice(0, 2);
    const isz = st.u * .145;
    const ix = bx + st.u * .035, iy = st.titleY + st.u * .045;
    const pop = K.backOut(K.clamp(rp / .35));
    ctx.save();
    ctx.translate(ix + isz / 2, iy + isz / 2); ctx.scale(pop, pop);
    ctx.fillStyle = borderCol; ctx.fillRect(-isz / 2, -isz / 2, isz, isz);
    ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .007;
    ctx.strokeRect(-isz / 2, -isz / 2, isz, isz);
    ctx.strokeStyle = 'rgba(232,182,76,.6)'; ctx.lineWidth = st.u * .003;
    ctx.strokeRect(-isz / 2 + st.u * .012, -isz / 2 + st.u * .012, isz - st.u * .024, isz - st.u * .024);
    /* vine curls in the corners */
    ctx.strokeStyle = '#7fae5a'; ctx.lineWidth = st.u * .005; ctx.lineCap = 'round';
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.arc(sx * isz * .36, sy * isz * .36, isz * .11, 0, Math.PI * 1.6);
      ctx.stroke();
    }
    const gold2 = ctx.createLinearGradient(0, -isz / 2, 0, isz / 2);
    gold2.addColorStop(0, '#ffe9a3'); gold2.addColorStop(.55, '#e8b64c'); gold2.addColorStop(1, '#b57f16');
    ctx.fillStyle = gold2; ctx.textAlign = 'center';
    ctx.font = `700 ${isz * .72}px Georgia,"Times New Roman",serif`;
    ctx.fillText(initial, 0, isz * .27);
    ctx.restore();
    /* title beside the initial, note in gold italic */
    ctx.save();
    ctx.fillStyle = P.ink;
    ctx.font = `700 ${st.u * (st.vertical ? .042 : .05)}px Georgia,"Times New Roman",serif`;
    const tx = ix + isz + st.u * .04;
    K.wrap(ctx, scene.title, w - tx - bx - st.u * .03, 2).forEach((line, i) =>
      ctx.fillText(line, tx, st.titleY + st.u * .01 + i * st.u * .06));
    ctx.restore();
    K.note(ctx, { ...st, noteY: hillY + bh * .16 }, m.note, '#f3e3b3',
      { font: 'Georgia,serif', weight: 600, align: 'center' });
    K.grain(ctx, w, h, .45, seed % 89 + 17, '255,230,160');
    ctx.restore(); /* camera */
    /* scene entrance: fade in from the material colour when the
       previous beat used this style (adapter-owned transition) */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.globalAlpha = (1 - bp / .14) * .88;
      ctx.fillStyle = '#7a1f1f';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }});
})();
