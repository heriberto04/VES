/* Archive light table: backlit slides and negatives on a cool table, a
   loupe that enlarges one object, catalogue numbers pinned beside it. */
(() => {
  const P = { ink: '#15171a', main: '#3a3f45', accent: '#ff5a1f', soft: '#8b9097', deep: '#4a4f57' };
  VES.registerStyle('lemo:archive-lighttable', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    /* cool backlit table */
    const grad = ctx.createRadialGradient(w / 2, h * .45, st.u * .1, w / 2, h * .5, Math.max(w, h) * .72);
    grad.addColorStop(0, '#f7f9fb'); grad.addColorStop(1, '#c7d2da');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(60,70,82,.25)'; ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(w * i / 6, 0); ctx.lineTo(w * i / 6, h); ctx.stroke();
    }
    K.title(ctx, st, scene.title, P.ink, { weight: 700, size: .05 });
    ctx.fillStyle = P.accent;
    ctx.fillRect(st.mx, st.titleY + st.u * .025, st.u * .09 * K.easeOut(K.clamp(rp / .35)), st.u * .007);
    /* slide strip: authored objects as archive frames */
    const items = m.elements || [];
    const gap = st.u * .022;
    const frameW = st.vertical ? Math.min((st.width - gap) / 2, st.u * .42)
      : Math.min((st.width - gap * (items.length - 1)) / Math.max(items.length, 1), st.u * .56);
    const frameH = frameW * .8;
    const totalW = frameW * items.length + gap * (items.length - 1);
    const stripY = st.vertical ? st.y + st.u * .03
      : st.y + st.height * .5 - frameH / 2;
    const midIdx = (items.length - 1) / 2;
    const centers = [];
    items.forEach((item, i) => {
      const phase = K.easeOut(K.stagger(rp, i, .1, .4));
      if (phase <= 0) return;
      /* portrait: two frames over one centered frame, all clear of the
         note band; landscape: single strip */
      const col = st.vertical ? i % 2 : i;
      const row = st.vertical ? Math.floor(i / 2) : 0;
      const inRow = st.vertical ? Math.min(2, items.length - row * 2) : items.length;
      const rowW = frameW * inRow + gap * (inRow - 1);
      const x = w / 2 - rowW / 2 + col * (frameW + gap);
      const y = stripY + row * (frameH + st.u * .085) + (1 - phase) * st.u * .04;
      centers.push([x + frameW / 2, y + frameH / 2]);
      ctx.save(); ctx.globalAlpha = phase;
      ctx.translate(x + frameW / 2, y + frameH / 2);
      ctx.rotate(st.vertical ? (i - midIdx) * .02 : (i % 2 ? 1 : -1) * .012);
      ctx.translate(-frameW / 2, -frameH / 2);
      /* mount + film */
      ctx.fillStyle = '#20242a'; ctx.fillRect(0, 0, frameW, frameH);
      const negative = i % 2 === 1;
      ctx.fillStyle = negative ? '#26292e' : '#eef0f2';
      ctx.fillRect(frameW * .07, frameH * .09, frameW * .86, frameH * .68);
      K.element(ctx, item.kind, frameW / 2, frameH * .43, Math.min(frameW, frameH) * .58,
        negative ? '#e8eaec' : (P[item.tone] || P.main));
      /* sprocket holes + catalogue number */
      ctx.fillStyle = 'rgba(247,249,251,.85)';
      for (let sIdx = 0; sIdx < 6; sIdx++) {
        const sx = frameW * (.055 + sIdx * .164);
        ctx.fillRect(sx, frameH * .025, frameW * .07, frameH * .04);
        ctx.fillRect(sx, frameH * .935, frameW * .07, frameH * .04);
      }
      ctx.fillStyle = '#f7f9fb'; ctx.textAlign = 'left'; ctx.font = `700 ${st.u * .022}px monospace`;
      ctx.fillText(`${m.catalog || 'ARC'}-${String(i + 1).padStart(3, '0')}`, frameW * .07, frameH * .9);
      if (item.label) {
        ctx.fillStyle = P.deep; ctx.textAlign = 'center';
        ctx.font = `600 ${st.u * .025}px sans-serif`;
        ctx.fillText(item.label, frameW / 2, frameH + st.u * .045);
        ctx.textAlign = 'left';
      }
      ctx.restore();
    });
    /* loupe descends onto the middle frame and enlarges it */
    if (centers.length) {
      const target = centers[Math.floor(centers.length / 2)];
      const descend = K.easeInOut(K.clamp((rp - .4) / .3));
      const lr = frameH * .44;
      /* loupe drops straight onto the object, never slides over empty table */
      const lx = target[0];
      const ly = Math.max(target[1] - (1 - descend) * st.u * .3, st.y + lr * .55);
      ctx.save();
      ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#26292e'; ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
      const mid = items[Math.floor(items.length / 2)];
      /* enlarged view keeps the negative's inverted tones + sprockets */
      ctx.fillStyle = 'rgba(247,249,251,.85)';
      for (let sIdx = 0; sIdx < 5; sIdx++) {
        ctx.fillRect(lx - lr * .85 + sIdx * lr * .38, ly - lr * .92, lr * .2, lr * .12);
        ctx.fillRect(lx - lr * .85 + sIdx * lr * .38, ly + lr * .8, lr * .2, lr * .12);
      }
      K.element(ctx, mid.kind, lx, ly, lr * 1.05, '#e8eaec');
      ctx.restore();
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .014;
      ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.stroke();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx + lr * .68, ly + lr * .68);
      ctx.lineTo(lx + lr * 1.18, ly + lr * 1.18);
      ctx.stroke();
      /* reading line pinned to the loupe */
      if (descend > .8 && m.reading) {
        ctx.font = `700 ${st.u * .027}px monospace`;
        const tw = ctx.measureText(m.reading).width + st.u * .04;
        const rx = Math.max(st.mx, Math.min(lx - tw / 2, w - st.mx - tw));
        const ry = Math.max(st.y - st.u * .02, ly - lr - st.u * .085);
        /* dark caption plate, signal edge, paper-white reading */
        ctx.fillStyle = 'rgba(14,15,17,.86)';
        K.rounded(ctx, rx, ry, tw, st.u * .05, st.u * .01); ctx.fill();
        ctx.fillStyle = P.accent; ctx.fillRect(rx, ry, st.u * .008, st.u * .05);
        ctx.fillStyle = '#f7f9fb';
        ctx.fillText(m.reading, rx + st.u * .02, ry + st.u * .035);
      }
    }
    K.note(ctx, st, m.note, P.deep);
    /* continuous motion: slow light sweep across the stage */
    ctx.save(); ctx.beginPath(); ctx.rect(st.x, st.y, st.width, st.height); ctx.clip();
    const sweepX = st.x + (((t * .07) % 1.4) - .2) * st.width;
    const sweepG = ctx.createLinearGradient(sweepX - st.u * .16, 0, sweepX + st.u * .16, 0);
    sweepG.addColorStop(0, 'rgba(0,0,0,0)'); sweepG.addColorStop(.5, 'rgba(210,228,244,.12)');
    sweepG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sweepG;
    ctx.fillRect(st.x, st.y, st.width, st.height);
    ctx.restore();
  }});
})();
