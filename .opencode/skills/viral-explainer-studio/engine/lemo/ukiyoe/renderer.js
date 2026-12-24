/* Ukiyo-e woodblock: aged paper, bokashi sky bands, seigaiha sea,
   flat colour planes with key-block outlines, cartouche and seal. */
(() => {
  const P = { paper: '#e9dcbc', ink: '#26324a', main: '#b5502e', accent: '#2e5a88',
              soft: '#7fa3a1', deep: '#1d3a5f' };
  VES.registerStyle('lemo:ukiyoe', { draw(ctx, w, h, scene, t, progress) {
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
      window.__PREV_SCENE__.visualStyle === 'lemo:ukiyoe';
    /* camera over the sheet: slow push + pan, direction from the seed,
       plus a barely-there handheld sway; never a locked frame */
    const camE = K.easeInOut(bp), camDir = seed % 2 ? 1 : -1;
    ctx.save();
    ctx.translate(w / 2 + camDir * (camE - .5) * st.u * 0.06,
      h * .46 + (camE - .5) * st.u * -0.015 +
      Math.sin(t * .45 + seed % 7) * st.u * .002);
    const camS = 1.03 + camE * 0.035;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .46);

    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    const px = st.x, py = st.y - st.u * .015, pw = st.width,
      ph = st.height * (st.vertical ? 1.12 : 1.04); /* plate clears the caption band */
    /* print plate */
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
    /* bokashi sky: indigo bands dissolving downward */
    /* bokashi family per print: indigo dawn, teal noon, plum dusk */
    const bands = [
      ['#33587e', '#4a7196', '#7595ad', '#a8b8ac', '#d8cfae'],
      ['#1f5a63', '#3d7f83', '#6fa39b', '#a8bfa4', '#ddd2ac'],
      ['#4a3566', '#6e4f7d', '#96748c', '#c2a08e', '#e2d2ae'],
    ][seed % 3];
    bands.forEach((c, i) => {
      ctx.globalAlpha = .92 - i * .06; ctx.fillStyle = c;
      ctx.fillRect(px, py + ph * .62 * i / bands.length, pw, ph * .62 / bands.length + 2);
    });
    ctx.globalAlpha = 1;
    /* kasumi cloud bands */
    ctx.fillStyle = 'rgba(233,220,188,.92)';
    [[.06, .16, .5], [.55, .3, .42], [.12, .44, .34]].forEach(([fx0, fy, fw], i) => {
      const fx = fx0 + (((seed >> (i * 3 + 2)) % 10) / 10 - .5) * .14;
      const cx = px + pw * fx + Math.sin(t * 3 + i * 2) * st.u * .006;
      const cy = py + ph * fy, cw = Math.min(pw * fw, st.u * .58), chh = st.u * .034;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + cw * .82, cy);
      ctx.quadraticCurveTo(cx + cw, cy + chh * .5, cx + cw * .82, cy + chh);
      ctx.lineTo(cx + cw * .16, cy + chh);
      ctx.quadraticCurveTo(cx - cw * .04, cy + chh * .5, cx, cy);
      ctx.fill();
    });
    /* distant shore band */
    ctx.fillStyle = P.soft;
    ctx.beginPath();
    ctx.moveTo(px, py + ph * .66);
    ctx.quadraticCurveTo(px + pw * .3, py + ph * .6, px + pw * .55, py + ph * .65);
    ctx.quadraticCurveTo(px + pw * .8, py + ph * .69, px + pw, py + ph * .64);
    ctx.lineTo(px + pw, py + ph * .7); ctx.lineTo(px, py + ph * .7);
    ctx.closePath(); ctx.fill();
    /* sea with seigaiha wave arcs */
    ctx.fillStyle = P.accent;
    ctx.fillRect(px, py + ph * .7, pw, ph * .3);
    ctx.strokeStyle = 'rgba(233,220,188,.75)'; ctx.lineWidth = Math.max(1.4, st.u * .0035);
    const r = st.u * .032, drift = (t * st.u * .05) % (r * 2);
    const rows = Math.ceil(ph * .29 / (r * .92));
    for (let row = 0; row < rows; row++) {
      const yy = py + ph * .715 + row * r * .92;
      for (let xx = px - r * 2 + (row % 2) * r + drift; xx < px + pw + r; xx += r * 2) {
        for (const k of [1, .68, .38]) {
          ctx.beginPath(); ctx.arc(xx, yy, r * k, Math.PI, 0); ctx.stroke();
        }
      }
    }
    /* motifs scaled to fill the plate and registered on one waterline;
       labels above their motif, clear of the seigaiha pattern */
    const boost = st.vertical ? 1.18 : 1.78;
    const bottoms = { wave: .45, mountain: .43, boat: .43, house: .45, tree: .5,
      person: .5, building: .5, castle: .47, car: .36, train: .46, chair: .48, island: .48 };
    const waterY = py + ph * .88;
    const ubase = Math.min(st.width, st.height);
    const items = (m.elements || []).map(e => {
      const size = ubase * (e.size || 26) / 100 * boost;
      return { ...e, size: (e.size || 26) * boost, label: undefined,
        at: [50 + (e.at[0] - 50) * (st.vertical ? 1.05 : .95),
             bottoms[e.kind] != null
               ? (waterY - size * bottoms[e.kind] - st.y) / st.height * 100
               : e.at[1]] };
    });
    K.elements(ctx, st, items, P, bp,
      { seconds: t, mode: 'rise', outline: '#f2e8ce', outlineWidth: .075, labelColor: P.paper });
    if (rp > .5) {
      ctx.save(); ctx.textAlign = 'center';
      ctx.font = `italic 700 ${st.u * .026}px Georgia, serif`;
      items.forEach((e, i) => {
        const label = (m.elements || [])[i] && m.elements[i].label;
        if (!label) return;
        const size = ubase * e.size / 100;
        const lx = st.x + e.at[0] / 100 * st.width;
        const ly = Math.max(py + st.u * .045, st.y + e.at[1] / 100 * st.height - size * .52);
        ctx.fillStyle = 'rgba(242,232,206,.85)';
        const tw = ctx.measureText(label).width;
        ctx.fillRect(lx - tw / 2 - 5, ly - st.u * .026, tw + 10, st.u * .036);
        ctx.fillStyle = P.ink;
        ctx.fillText(label, lx, ly, st.u * .44);
      });
      ctx.restore();
    }
    ctx.restore();
    /* key-block plate border */
    ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .007;
    ctx.strokeRect(px, py, pw, ph);
    /* thin inner key-block rule: the double border of a real print */
    ctx.lineWidth = Math.max(1, st.u * .0022);
    ctx.strokeRect(px + st.u * .013, py + st.u * .013, pw - st.u * .026, ph - st.u * .026);
    /* cartouche: vertical title block at left of the plate */
    const cw2 = st.u * .105, ch2 = ph * .52;
    const cx2 = seed % 2 ? px + pw - cw2 - st.u * .02 : px + st.u * .02, cy2 = py + st.u * .02;
    const slide = K.easeOut(K.clamp(rp / .35));
    ctx.save();
    ctx.translate(0, -(1 - slide) * ch2 * .4);
    ctx.globalAlpha = slide;
    ctx.fillStyle = '#f2e8ce'; ctx.fillRect(cx2, cy2, cw2, ch2);
    ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .005;
    ctx.strokeRect(cx2, cy2, cw2, ch2);
    ctx.fillStyle = P.main; ctx.fillRect(cx2, cy2, cw2, st.u * .03);
    /* vertical glyph cells: structured horizontal/vertical brush strokes
       with tapered ends, standing in for calligraphy */
    ctx.strokeStyle = P.ink; ctx.lineCap = 'round';
    const rand = K.rng(42);
    for (let g = 0; g < 5; g++) {
      const gy = cy2 + st.u * .06 + g * (ch2 - st.u * .085) / 5;
      const cellH = (ch2 - st.u * .085) / 5, gx = cx2 + cw2 * .5;
      ctx.lineWidth = st.u * .008;
      const bars = 2 + Math.floor(rand() * 2);
      for (let bI = 0; bI < bars; bI++) {
        const byy = gy + cellH * (.18 + bI * .3), half = cw2 * (.2 + rand() * .14);
        ctx.beginPath(); ctx.moveTo(gx - half, byy); ctx.lineTo(gx + half, byy); ctx.stroke();
      }
      if (g % 3 !== 1) {
        ctx.beginPath();
        ctx.moveTo(gx + (rand() - .5) * cw2 * .2, gy + cellH * .08);
        ctx.lineTo(gx + (rand() - .5) * cw2 * .2, gy + cellH * .82);
        ctx.stroke();
      }
      ctx.lineWidth = st.u * .006;
      ctx.beginPath();
      if (g % 2) {
        ctx.moveTo(gx + cw2 * .26, gy + cellH * .5);
        ctx.quadraticCurveTo(gx + cw2 * .3, gy + cellH * .78, gx + cw2 * .1, gy + cellH * .9);
      } else {
        ctx.moveTo(gx - cw2 * .26, gy + cellH * .55);
        ctx.quadraticCurveTo(gx - cw2 * .3, gy + cellH * .8, gx - cw2 * .12, gy + cellH * .9);
      }
      ctx.stroke();
      if (g % 3 === 1) { /* enclosed box radical */
        ctx.strokeRect(gx - cw2 * .24, gy + cellH * .34, cw2 * .48, cellH * .42);
      }
    }
    ctx.restore();
    /* artist seal */
    const seal = st.u * .052;
    ctx.fillStyle = '#b3372a';
    const sealX = seed % 2 ? px + st.u * .025 : px + pw - seal - st.u * .025;
    ctx.fillRect(sealX, py + ph - seal - st.u * .025, seal, seal);
    ctx.strokeStyle = '#f2e8ce'; ctx.lineWidth = st.u * .006; ctx.lineCap = 'round';
    const sx0 = sealX, sy0 = py + ph - seal - st.u * .025;
    ctx.beginPath();
    ctx.moveTo(sx0 + seal * .25, sy0 + seal * .3); ctx.lineTo(sx0 + seal * .75, sy0 + seal * .3);
    ctx.moveTo(sx0 + seal * .5, sy0 + seal * .18); ctx.lineTo(sx0 + seal * .5, sy0 + seal * .82);
    ctx.moveTo(sx0 + seal * .28, sy0 + seal * .68); ctx.lineTo(sx0 + seal * .72, sy0 + seal * .68);
    ctx.stroke();
    /* title in ink serif, note beneath the plate */
    K.title(ctx, st, scene.title, P.ink, { font: 'Georgia,"Times New Roman",serif', weight: 700 });
    K.note(ctx, { ...st, noteY: Math.max(st.noteY, py + ph + st.u * .055) },
      m.note, P.deep, { font: 'Georgia,serif', weight: 600 });
    K.grain(ctx, w, h, .8, seed % 89 + 14);
    ctx.restore(); /* camera */
    /* scene entrance: fade in from the material colour when the
       previous beat used this style (adapter-owned transition) */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.globalAlpha = (1 - bp / .14) * .88;
      ctx.fillStyle = '#e9dcbc';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }});
})();
