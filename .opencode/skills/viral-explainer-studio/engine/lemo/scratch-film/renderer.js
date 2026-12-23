/* Scratch film: colored scratches and painted marks over black,
   elements as scratched silhouettes jittering frame to frame. */
(() => {
  const P = { ink: '#0a0a12', main: '#1fb39a', accent: '#ffc81c', soft: '#2f86ff' };
  VES.registerStyle('lemo:scratch-film', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const frame = Math.floor(t * 12); /* jittery 12fps hand-made feel */
    /* warm black emulsion, mottled — the whole frame is the drawing,
       no film-strip furniture */
    ctx.fillStyle = '#050403'; ctx.fillRect(0, 0, w, h);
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
    const swarmCols = [P.main, '#7ef0ff', P.soft, '#46d65a'];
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
    const boost = st.vertical ? 1.16 : 1.74;
    const bottoms = { wave: .45, boat: .43, house: .45, tree: .5, person: .5,
      building: .5, castle: .47, car: .36, train: .46, chair: .48 };
    (m.elements || []).forEach((it, i) => {
      const phase = K.easeOut(K.stagger(rp, i));
      if (phase <= 0) return;
      const size = base * (it.size || 26) / 100 * boost;
      const cx = st.x + it.at[0] / 100 * st.width + (K.hash(frame * 7 + i * 13) - .5) * st.u * .01;
      /* ground motifs sit on the scratched horizon; sky motifs fly */
      const cy = (bottoms[it.kind] != null
        ? horizonY - size * bottoms[it.kind]
        : st.y + it.at[1] / 100 * st.height)
        + (K.hash(frame * 11 + i * 17) - .5) * st.u * .01;
      /* cream cut showing at the edge, dye laid inside it */
      K.element(ctx, it.kind, cx, cy, size, '#fff4dc',
        { alpha: phase * .5, scale: K.backOut(phase) * 1.035 });
      K.element(ctx, it.kind, cx, cy, size, P[it.tone] || P.main,
        { alpha: phase * .92, scale: K.backOut(phase) });
      /* wing cutout in the shared bird reads as a hole; dye it darker */
      if (it.kind === 'bird') {
        ctx.save(); ctx.globalAlpha = phase * .6;
        ctx.fillStyle = '#0d5c4c';
        ctx.beginPath();
        ctx.ellipse(cx - size * .08, cy + size * .09, size * .16, size * .07, -.4, 0, Math.PI * 2);
        ctx.fill(); ctx.restore();
      }
      /* scratch hatching over the silhouette */
      ctx.save();
      ctx.strokeStyle = 'rgba(6,6,12,.34)'; ctx.lineWidth = st.u * .0035;
      for (let sLine = 0; sLine < 6; sLine++) {
        const yy = cy - size * .4 + sLine * size * .15 + (K.hash(frame + sLine * 7 + i) - .5) * st.u * .01;
        ctx.beginPath();
        ctx.moveTo(cx - size * .22, yy);
        ctx.lineTo(cx + size * .22, yy + (K.hash(sLine * 3 + frame) - .5) * st.u * .02);
        ctx.stroke();
      }
      ctx.restore();
      if (phase > .85 && it.label)
        K.elementLabel(ctx, cx, bottoms[it.kind] != null
          ? Math.min(cy + size * .58 + st.u * .03, st.noteY - st.u * .04)
          : cy - size * .42, it.label, '#fff4dc', st.u, 'rgba(5,4,3,.92)');
    });
    /* long colored scratches raining down the frame */
    const scratchCols = ['rgba(53,211,232,.7)', 'rgba(255,89,100,.65)', 'rgba(255,231,76,.6)', 'rgba(255,255,255,.75)'];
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
      ctx.globalAlpha = .8;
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
      ctx.fillStyle = '#ff3220'; ctx.fillText(line, w / 2 + jx + 1.5, y + 1.5);
      ctx.fillStyle = '#fff4dc'; ctx.fillText(line, w / 2 + jx, y);
    });
    ctx.restore();
    K.note(ctx, st, m.note, P.accent, { align: 'center', weight: 800 });
    K.grain(ctx, w, h, .7, frame + 4, '255,255,255');
  }});
})();
