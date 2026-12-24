/* Halftone dossier: cream case-file paper, Ben-Day dot shading, heavy
   misregistered headline, exhibit frame and a slamming rubber stamp. */
(() => {
  const P = { paper: '#f3ead8', ink: '#1d1a16', main: '#c1272d', accent: '#1f4e79',
              soft: '#e8b64c', deep: '#33302a' };
  VES.registerStyle('lemo:halftone-dossier', { draw(ctx, w, h, scene, t, progress) {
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
      window.__PREV_SCENE__.visualStyle === 'lemo:halftone-dossier';
    /* camera over the sheet: slow push + pan, direction from the seed,
       plus a barely-there handheld sway; never a locked frame */
    const camE = K.easeInOut(bp), camDir = seed % 2 ? 1 : -1;
    ctx.save();
    ctx.translate(w / 2 + camDir * (camE - .5) * st.u * 0.04,
      h * .46 + (camE - .5) * st.u * -0.015 +
      Math.sin(t * .45 + seed % 7) * st.u * .002);
    const camS = 1.025 + camE * 0.035;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .46);

    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    /* folder tab + ruled margin */
    ctx.fillStyle = [P.soft, '#a8c8a0', '#e8a0a0'][seed % 3];
    ctx.font = `800 ${st.u * .024}px sans-serif`;
    const tabW = ctx.measureText(m.caseLabel || 'CASE FILE').width + st.u * .07;
    ctx.fillRect(st.x, h * .024, tabW, st.u * .048);
    ctx.fillStyle = P.ink;
    ctx.fillText(m.caseLabel || 'CASE FILE', st.x + st.u * .02, h * .024 + st.u * .033);
    ctx.strokeStyle = 'rgba(193,39,45,.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(w * .045, 0); ctx.lineTo(w * .045, h); ctx.stroke();
    /* exhibit frame fills the stage; the halftone field is a uniform
       margin around it, sharing its edges on all four sides */
    const ex = st.x + st.width * .05;
    const ew = st.width * .9;
    const eh = Math.min(st.noteY - st.u * .085 - st.y, ew * (st.vertical ? .98 : .6));
    const ey = st.y + (st.noteY - st.u * .085 - st.y - eh) / 2;
    const hm = st.u * .038;
    K.halftone(ctx, ex - hm, ey - hm, ew + hm * 2, eh + hm * 2,
      ['rgba(31,78,121,.5)', 'rgba(193,39,45,.42)', 'rgba(46,111,94,.48)'][seed % 3], st.u * .02,
      (x, y) => st.u * .0075 * (0.35 + y));
    ctx.fillStyle = '#fbf7ec';
    ctx.fillRect(ex, ey, ew, eh);
    ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .006;
    ctx.strokeRect(ex, ey, ew, eh);
    const inner = { ...st, x: ex + ew * .05, y: ey + eh * .1,
                    width: ew * .9, height: eh * .72 };
    /* scale the exhibit contents up to fill the frame (the kit sizes
       elements off the stage's short side, which starves landscape) */
    const grow = st.vertical ? 1.55 : 2.1;
    const items = (m.elements || []).map(e => ({ ...e,
      at: [50 + (e.at[0] - 50) * 1.12, 50 + (e.at[1] - 50) * .92],
      size: (e.size || 26) * grow }));
    /* faint dot tint pooled at the exhibit floor, clear of the subjects */
    K.halftone(ctx, ex + st.u * .02, ey + eh * .8, ew - st.u * .04, eh * .17,
      'rgba(31,78,121,.16)', st.u * .018, () => st.u * .004);
    K.elements(ctx, inner, items, P, bp, { seconds: t, mode: 'pop', outline: P.ink, outlineWidth: .07,
      labelColor: P.ink, labelHalo: '#fbf7ec' });
    /* exhibit figure number, bottom-left inside the frame */
    ctx.save(); ctx.fillStyle = P.deep;
    ctx.font = `700 ${st.u * .022}px 'Courier New', monospace`;
    const figNo = (String(m.caseLabel || '').match(/\d+/) || [seed % 9 + 1])[0];
    ctx.fillText('FIG. ' + figNo, ex + st.u * .025, ey + eh - st.u * .025);
    ctx.restore();
    /* heavy headline with misregistered shadow */
    ctx.save();
    ctx.font = `900 ${st.u * .062}px sans-serif`;
    const lines = K.wrap(ctx, scene.title.toUpperCase(), st.mw, 2);
    lines.forEach((line, i) => {
      const y = Math.max(st.titleY, h * .024 + st.u * .115) + i * st.u * .072;
      ctx.fillStyle = P.main; ctx.fillText(line, st.mx + st.u * .004, y + st.u * .004);
      ctx.fillStyle = P.ink; ctx.fillText(line, st.mx, y);
    });
    ctx.restore();
    K.note(ctx, st, m.note, P.deep);
    /* rubber stamp slams in late */
    const slam = K.clamp((rp - .55) / .16);
    if (slam > 0) {
      ctx.save();
      /* stamp lands straddling the exhibit's bottom-right corner */
      ctx.translate(ex + ew - st.u * (.1 + (seed % 4) * .025), ey + eh + st.u * .012);
      ctx.rotate(-.16 + (seed % 5 - 2) * .045);
      const scale = 1.7 - .7 * K.easeOut(slam);
      ctx.scale(scale, scale);
      ctx.globalAlpha = .88 * slam;
      ctx.strokeStyle = P.main; ctx.lineWidth = st.u * .007;
      const label = (m.stamp || 'EXHIBIT A').toUpperCase();
      ctx.font = `900 ${st.u * .04}px sans-serif`;
      const tw = ctx.measureText(label).width + st.u * .07;
      /* paper backing so the stamp reads over the dot field it straddles */
      ctx.fillStyle = 'rgba(251,247,236,.92)';
      ctx.fillRect(-tw / 2, -st.u * .042, tw, st.u * .078);
      ctx.strokeRect(-tw / 2, -st.u * .042, tw, st.u * .078);
      ctx.lineWidth = st.u * .003;
      ctx.strokeRect(-tw / 2 + st.u * .008, -st.u * .034, tw - st.u * .016, st.u * .062);
      ctx.fillStyle = P.main; ctx.textAlign = 'center';
      ctx.fillText(label, 0, st.u * .016);
      ctx.restore();
    }
    K.grain(ctx, w, h, .8, seed % 89 + 5);
    ctx.restore(); /* camera */
    /* scene entrance: fade in from the material colour when the
       previous beat used this style (adapter-owned transition) */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.globalAlpha = (1 - bp / .14) * .88;
      ctx.fillStyle = '#f3ead8';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }});
})();
