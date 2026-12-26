/* Dark tech keynote: near-black stage, hairline grid, one accent, a giant
   counting number and snap-grid UI cards. The accent is spent on the
   number alone; cards stay neutral so the focal point never splits. */
(() => {
  const P = { ink: '#f4f6fb', main: '#f4f6fb', accent: '#ff7a1a', soft: '#a7adba', deep: '#3a3f4a' };
  const MONO = 'ui-monospace, Menlo, Consolas, monospace';
  VES.registerStyle('lemo:dark-keynote', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const p = rp;
    const accent = m.accentColor || P.accent;
    const grad = ctx.createRadialGradient(w / 2, h * .34, st.u * .1, w / 2, h * .52, Math.max(w, h) * .78);
    grad.addColorStop(0, '#1d1d24'); grad.addColorStop(.55, '#0b0b0f'); grad.addColorStop(1, '#050506');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    /* hairline grid on a fixed module, every 4th line a step brighter,
       fading out toward the caption zone */
    const step = st.u * .09;
    const gridTop = st.titleY + st.u * .06, gridBot = h * (st.vertical ? .78 : .86);
    ctx.save(); ctx.lineWidth = 1;
    let gi = 0;
    for (let x = st.mx; x <= w - st.mx + 1; x += step, gi++) {
      ctx.strokeStyle = gi % 4 === 0 ? 'rgba(255,255,255,.075)' : 'rgba(255,255,255,.035)';
      ctx.beginPath(); ctx.moveTo(x, gridTop); ctx.lineTo(x, gridBot); ctx.stroke();
    }
    gi = 0;
    for (let y = gridTop; y <= gridBot + 1; y += step, gi++) {
      ctx.strokeStyle = gi % 4 === 0 ? 'rgba(255,255,255,.075)' : 'rgba(255,255,255,.035)';
      ctx.beginPath(); ctx.moveTo(st.mx, y); ctx.lineTo(w - st.mx, y); ctx.stroke();
    }
    ctx.restore();
    /* one soft diagonal light sweep early on; it never sits as a band */
    const sweep = K.easeInOut(K.clamp(p / .45));
    if (sweep < 1) {
      ctx.save(); ctx.translate(w * (sweep * 1.7 - .55), 0); ctx.rotate(-.32);
      const sg = ctx.createLinearGradient(-w * .22, 0, w * .22, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(.5, 'rgba(210,225,255,.032)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(-w * .22, -h * .3, w * .44, h * 1.6);
      ctx.restore();
    }
    K.title(ctx, st, scene.title, P.ink, { align: 'center', weight: 700, size: .052 });
    /* giant number counts up, with a restrained accent glow */
    const statY = h * (st.vertical ? .395 : .375);
    if (m.stat) {
      const numeric = parseFloat(String(m.stat).replace(/[^0-9.]/g, ''));
      const suffix = String(m.stat).replace(/[0-9.,\s]/g, '');
      const shown = Number.isFinite(numeric)
        ? (numeric % 1 ? (numeric * K.easeOut(K.clamp(p / .55))).toFixed(1)
                       : Math.round(numeric * K.easeOut(K.clamp(p / .55))).toLocaleString('en-US')) + suffix
        : m.stat;
      ctx.save(); ctx.textAlign = 'center';
      ctx.shadowColor = accent; ctx.shadowBlur = st.u * .035;
      ctx.fillStyle = P.soft; /* accent already spent on the number */
      ctx.font = `800 ${st.u * (st.vertical ? .26 : .20)}px sans-serif`;
      ctx.fillText(shown, w / 2, statY, st.mw);
      ctx.shadowBlur = 0;
      if (m.statLabel) {
        ctx.fillStyle = P.soft; ctx.font = `600 ${st.u * .032}px sans-serif`;
        ctx.fillText(m.statLabel, w / 2, statY + st.u * .062, st.mw);
      }
      ctx.restore();
    }
    /* snap-grid cards: every slot is reserved from frame one (faint ghost
       outline) so the row is always centred and never jumps as cards land */
    const cards = m.elements || [];
    const gap = st.u * .03;
    const cardW = cards.length
      ? Math.min((st.width - gap * (cards.length - 1)) / cards.length, st.u * .42) : 0;
    const totalW = cardW * cards.length + gap * Math.max(0, cards.length - 1);
    const cardY = h * (m.stat ? (st.vertical ? .50 : .475) : .30);
    const cardH = Math.min(cardW * 1.18, h * (st.vertical ? .665 : .70) - cardY);
    cards.forEach((item, i) => {
      const x = w / 2 - totalW / 2 + i * (cardW + gap);
      const phase = K.spreadStagger(bp, i, cards.length, { end: 1 });
      /* reserved slot */
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 1;
      ctx.setLineDash([st.u * .012, st.u * .012]);
      K.rounded(ctx, x, cardY, cardW, cardH, st.u * .025); ctx.stroke();
      ctx.restore();
      if (phase <= 0) return;
      const y = cardY + (1 - phase) * st.u * .045;
      ctx.save(); ctx.globalAlpha = phase;
      ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = st.u * .03; ctx.shadowOffsetY = st.u * .014;
      ctx.fillStyle = '#17171d';
      K.rounded(ctx, x, y, cardW, cardH, st.u * .025); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 1;
      K.rounded(ctx, x, y, cardW, cardH, st.u * .025); ctx.stroke();
      /* 1px inner top highlight */
      ctx.strokeStyle = 'rgba(255,255,255,.20)';
      ctx.beginPath(); ctx.moveTo(x + st.u * .03, y + 1.5); ctx.lineTo(x + cardW - st.u * .03, y + 1.5); ctx.stroke();
      /* mono slot index, top-left, aligned across cards */
      ctx.fillStyle = 'rgba(182,182,192,.75)'; ctx.textAlign = 'left';
      ctx.font = `600 ${st.u * .021}px ${MONO}`;
      ctx.fillText(String(i + 1).padStart(2, '0'), x + st.u * .024, y + st.u * .042);
      /* neutral icon: the accent belongs to the number only. Icon box is
         normalised so bolt/shield/clock share one optical size. */
      K.element(ctx, item.kind, x + cardW / 2, y + cardH * .44,
        Math.min(cardW, cardH) * .52, P.ink);
      if (item.label) {
        ctx.fillStyle = P.soft; ctx.textAlign = 'center';
        ctx.font = `600 ${st.u * .028}px sans-serif`;
        ctx.fillText(item.label, x + cardW / 2, y + cardH * .86, cardW * .88);
      }
      ctx.restore();
    });
    /* note as a caption toast: dark pill, hairline border, accent dot —
       lifted clear of the subtitle zone */
    if (m.note) {
      const rise = K.easeOut(K.clamp((p - .3) / .25));
      ctx.save(); ctx.globalAlpha = rise;
      ctx.font = `600 ${st.u * .031}px sans-serif`;
      const tw = Math.min(ctx.measureText(m.note).width, st.mw - st.u * .16);
      const pillW = tw + st.u * .15, pillH = st.u * .082;
      const pillX = w / 2 - pillW / 2;
      const pillY = h * (st.vertical ? .695 : .735) + (1 - rise) * st.u * .03;
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = st.u * .025; ctx.shadowOffsetY = st.u * .01;
      ctx.fillStyle = 'rgba(22,22,28,.92)';
      K.rounded(ctx, pillX, pillY, pillW, pillH, pillH / 2); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1;
      K.rounded(ctx, pillX, pillY, pillW, pillH, pillH / 2); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(pillX + st.u * .045, pillY + pillH / 2, st.u * .011, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = P.ink; ctx.textAlign = 'left';
      ctx.fillText(m.note, pillX + st.u * .078, pillY + pillH * .63, tw);
      ctx.restore();
    }
    /* continuous motion: drifting dust in the stage light */
    ctx.save(); ctx.beginPath(); ctx.rect(st.x, st.y, st.width, st.height); ctx.clip();
    for (let i = 0; i < 18; i++) {
      const dx = st.x + ((K.hash(i * 3.7) + t * .008 * 0.7 * (1 + i % 3)) % 1) * st.width;
      const dy = st.y + (K.hash(i * 7.9) + Math.sin(t * .7 + i * 1.9) * .015) * st.height;
      ctx.globalAlpha = 0.3 * (.5 + .5 * Math.sin(t * 1.6 + i * 2.3));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(dx, dy, st.u * .0035, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }});
})();
