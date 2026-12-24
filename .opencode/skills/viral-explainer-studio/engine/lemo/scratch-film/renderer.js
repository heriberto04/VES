/* Scratch film: direct animation scratched through black emulsion.
   Black is the ground, everything bright is a cut in one cream,
   colour is transparent dye laid inside the cuts. The line boils:
   redrawn with a new hand tremble at 15 drawings a second, several
   near-parallel passes per line. Marks appear behind a hot point.
   The whole frame is the drawing; no film-strip furniture. */
(() => {
  const P = { ink: '#0a0a12', main: '#1fb39a', accent: '#ffc81c', soft: '#2f86ff' };
  let offCanvas = null;
  VES.registerStyle('lemo:scratch-film', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const frame = Math.floor(t * 15); /* redrawn 15x a second: the boil */
    const items0 = m.elements || [];
    const seedStr = String(scene.title || '') + '|' + String(m.note || '') +
      '|' + items0.map(e => e.kind).join(',');
    let seedH = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      seedH ^= seedStr.charCodeAt(i); seedH = Math.imul(seedH, 16777619);
    }
    const seed = seedH >>> 0;
    const prevSame = window.__PREV_SCENE__ &&
      window.__PREV_SCENE__.visualStyle === 'lemo:scratch-film';
    /* dye palette per reel: two transparent dyes + the cream cut */
    const dyeSets = [
      { main: '#1fb39a', accent: '#ffc81c', soft: '#2f86ff' },
      { main: '#ff5a3c', accent: '#ffd23c', soft: '#3cc8b4' },
      { main: '#b46fe8', accent: '#ff8ab0', soft: '#4cc8ff' },
    ];
    Object.assign(P, dyeSets[seed % dyeSets.length]);
    /* warm black emulsion, mottled — the whole frame is the drawing,
       no film-strip furniture */
    ctx.fillStyle = '#050403'; ctx.fillRect(0, 0, w, h);
    ctx.save();
    const camE = K.easeInOut(bp);
    ctx.translate(w / 2 + (seed % 2 ? 1 : -1) * (camE - .5) * st.u * .035, h * .45);
    const camS = 1.02 + camE * .05;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .45);
    for (let i = 0; i < 7; i++) {
      const bx = K.hash(i * 3.3 + Math.floor(frame / 4)) * w;
      const by = K.hash(i * 7.9) * h;
      const br = st.u * (.18 + K.hash(i) * .3);
      const mottle = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      mottle.addColorStop(0, i % 2 ? 'rgba(70,48,28,.16)' : 'rgba(30,42,66,.15)');
      mottle.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mottle;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    }
    /* scratched horizon wave + painted moon */
    const horizonY = st.y + st.height * .8;
    ctx.strokeStyle = 'rgba(240,248,255,.85)'; ctx.lineWidth = st.u * .005; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = st.u * .03; x <= w - st.u * .03; x += 8) {
      const y = horizonY + Math.sin(x * .03 + frame * 1.7) * st.u * .012
        + (K.hash(Math.floor(x / 24) + frame * 31) - .5) * st.u * .01;
      x === st.u * .03 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.lineTo(w - st.u * .03, horizonY);
    ctx.stroke();
    /* swarm of small scratched marks drifting (painted frames) */
    const swarmCols = [P.main, '#fff4dc', P.soft, P.accent];
    for (let i = 0; i < 40; i++) {
      const sx = st.u * .08 + ((K.hash(i * 3.7) + t * .05 * (1 + K.hash(i))) % 1) * (w - st.u * .16);
      const sy = st.y + st.height * (.14 + K.hash(i * 8.3) * .6)
        + Math.sin(frame * 1.3 + i) * st.u * .008;
      const s = st.u * (.012 + K.hash(i * 5.9) * .02);
      ctx.strokeStyle = swarmCols[i % swarmCols.length];
      ctx.globalAlpha = .28 + K.hash(i * 2.2) * .38;
      ctx.lineWidth = st.u * .004;
      ctx.beginPath();
      ctx.moveTo(sx - s, sy + (K.hash(i + frame) - .5) * s);
      ctx.quadraticCurveTo(sx, sy - s * .8, sx + s, sy + (K.hash(i * 3 + frame) - .5) * s);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    /* elements: layered offset copies = scratched, re-inked each frame */
    const base = Math.min(st.width, st.height);
    const boost = st.vertical ? 1.35 : 2.0;
    const bottoms = { wave: .45, boat: .43, house: .45, tree: .5, person: .5,
      building: .5, castle: .47, car: .36, train: .46, chair: .48 };
    (m.elements || []).forEach((it, i) => {
      const cue = K.resolveCue(it, i, { cues: m.cues });
      const phase = K.easeOut(cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, (m.elements || []).length, { end: .85 }));
      if (phase <= 0) return;
      const size = base * (it.size || 26) / 100 * boost;
      const cx = st.x + it.at[0] / 100 * st.width + (K.hash(frame * 7 + i * 13) - .5) * st.u * .01;
      /* ground motifs sit on the scratched horizon; sky motifs fly */
      const cy = (bottoms[it.kind] != null
        ? horizonY - size * bottoms[it.kind]
        : st.y + it.at[1] / 100 * st.height)
        + (K.hash(frame * 11 + i * 17) - .5) * st.u * .01;
      /* the cut is cream; dye is laid inside it, never a flat fill.
         Rendered offscreen so the dye hatching clips to the actual
         silhouette; several boiling passes per drawing. */
      if (!offCanvas) offCanvas = document.createElement('canvas');
      const off = offCanvas, os = Math.max(8, Math.ceil(size * 1.24));
      if (off.width !== os || off.height !== os) { off.width = os; off.height = os; }
      const oc = off.getContext('2d');
      oc.clearRect(0, 0, os, os);
      for (let pass = 0; pass < 3; pass++) {
        const jx = (K.hash(frame * 3 + i * 17 + pass * 7) - .5) * st.u * .008;
        const jy = (K.hash(frame * 5 + i * 11 + pass * 3) - .5) * st.u * .008;
        K.element(oc, it.kind, os / 2 + jx, os / 2 + jy, size,
          pass === 0 ? '#fff4dc' : (P[it.tone] || P.main),
          { alpha: pass === 0 ? .95 : .55,
            scale: K.backOut(phase) * (pass === 0 ? 1.03 : 1) });
      }
      oc.save();
      oc.globalCompositeOperation = 'source-atop';
      oc.strokeStyle = P[it.tone] || P.main; oc.lineCap = 'round';
      for (let hl = 0; hl < 16; hl++) {
        const yy = os / 2 - size * .5 + hl * size * .066 +
          (K.hash(frame + hl * 7 + i) - .5) * st.u * .006;
        oc.globalAlpha = .3 + .45 * K.hash(hl * 3 + i);
        oc.lineWidth = st.u * (.004 + K.hash(hl + i) * .005);
        oc.beginPath();
        oc.moveTo(os / 2 - size * .55, yy);
        oc.lineTo(os / 2 + size * .55, yy + (K.hash(hl * 5 + frame) - .5) * st.u * .015);
        oc.stroke();
      }
      /* cream cuts re-scratched through the dye */
      oc.strokeStyle = '#fff4dc';
      for (let hl = 0; hl < 7; hl++) {
        const yy = os / 2 - size * .42 + hl * size * .14 +
          (K.hash(frame * 2 + hl * 11 + i) - .5) * st.u * .008;
        oc.globalAlpha = .35 + .3 * K.hash(hl + i * 3);
        oc.lineWidth = st.u * .0035;
        oc.beginPath();
        oc.moveTo(os / 2 - size * .4, yy);
        oc.lineTo(os / 2 + size * .4, yy + (K.hash(hl * 7 + frame) - .5) * st.u * .012);
        oc.stroke();
      }
      oc.restore();
      ctx.save(); ctx.globalAlpha = phase;
      ctx.drawImage(off, cx - os / 2, cy - os / 2);
      ctx.restore();
      /* wing cutout in the shared bird reads as a hole; dye it darker */
      if (it.kind === 'bird') {
        ctx.save(); ctx.globalAlpha = phase * .6;
        ctx.fillStyle = '#0d5c4c';
        ctx.beginPath();
        ctx.ellipse(cx - size * .08, cy + size * .09, size * .16, size * .07, -.4, 0, Math.PI * 2);
        ctx.fill(); ctx.restore();
      }
      if (phase > .85 && it.label)
        K.elementLabel(ctx, cx, bottoms[it.kind] != null
          ? Math.min(cy + size * .58 + st.u * .03, st.noteY - st.u * .04)
          : cy - size * .42, it.label, '#fff4dc', st.u, 'rgba(5,4,3,.92)');
    });
    /* long colored scratches raining down the frame */
    const scratchCols = [P.main, P.accent, P.soft, 'rgba(255,244,220,.8)'];
    for (let i = 0; i < 12; i++) {
      const sx = st.u * .07 + K.hash(i * 6.1 + Math.floor(frame / 3)) * (w - st.u * .14);
      const sy = K.hash(i * 9.4 + frame) * (st.noteY - st.u * .12);
      const len = st.u * (.04 + K.hash(i * 4.3) * .13);
      ctx.strokeStyle = scratchCols[i % scratchCols.length];
      ctx.lineWidth = 1 + K.hash(i) * 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (K.hash(i * 2 + frame) - .5) * st.u * .03, sy + len);
      ctx.stroke();
    }
    /* painted paint-blob accents */
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = swarmCols[i % swarmCols.length];
      ctx.globalAlpha = .45;
      const bx = st.u * .09 + K.hash(i * 12.7 + Math.floor(frame / 4)) * (w - st.u * .18);
      const by = K.hash(i * 5.3) * (st.noteY - st.u * .1);
      ctx.beginPath();
      ctx.ellipse(bx, by, st.u * .012, st.u * .02, K.hash(i) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* hand-scratched title, jittering */
    ctx.save(); ctx.textAlign = 'center';
    ctx.font = `900 ${st.u * .055}px sans-serif`;
    const jx = (K.hash(frame * 5.7) - .5) * st.u * .003;
    K.wrap(ctx, scene.title, st.mw * .88, 2).forEach((line, i) => {
      const y = st.titleY + i * st.u * .068;
      ctx.fillStyle = P.main; ctx.fillText(line, w / 2 + jx + 1.5, y + 1.5);
      ctx.fillStyle = '#fff4dc'; ctx.fillText(line, w / 2 + jx, y);
    });
    ctx.restore();
    /* the hot point: marks appear behind a white core with glow
       and chips flying, travelling the horizon as the beat plays */
    const hotP = K.clamp(bp / .85);
    if (hotP > 0 && hotP < 1) {
      const hx = st.u * .06 + hotP * (w - st.u * .12);
      const hy = horizonY + Math.sin(hx * .03 + frame * 1.7) * st.u * .012;
      const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, st.u * .07);
      glow.addColorStop(0, 'rgba(255,252,240,.95)');
      glow.addColorStop(.35, 'rgba(255,220,160,.45)');
      glow.addColorStop(1, 'rgba(255,220,160,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(hx, hy, st.u * .07, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fffcf0';
      ctx.beginPath(); ctx.arc(hx, hy, st.u * .008, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff4dc';
      for (let chip = 0; chip < 6; chip++) {
        const a = K.hash(frame * 3 + chip * 7) * Math.PI * 2;
        const rr = st.u * (.02 + K.hash(chip + frame) * .045);
        ctx.fillRect(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr - st.u * .02,
          st.u * .006, st.u * .006);
      }
    }
    ctx.restore(); /* camera */
    K.note(ctx, st, m.note, P.accent, { align: 'center', weight: 800 });
    K.grain(ctx, w, h, .7, frame + 4, '255,255,255');
    /* scene entrance: the emulsion burns/scratched wipe from black */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.fillStyle = '#050403';
      ctx.globalAlpha = (1 - bp / .14) * .92;
      ctx.fillRect(0, 0, w * (1 - bp / .14), h);
      ctx.restore();
    }
  }});
})();
