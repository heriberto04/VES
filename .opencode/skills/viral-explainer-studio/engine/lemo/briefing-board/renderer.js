/* Engineering briefing board: enamel whiteboard wall, pinned cut-out cards
   with magnets and tape, marker arrows in three meaning colours. */
(() => {
  const P = { ink: '#23272e', main: '#3a3f45', accent: '#1f6fb2', soft: '#8b9097', deep: '#5a6270', red: '#c1272d' };
  VES.registerStyle('lemo:briefing-board', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    /* wall + board */
    ctx.fillStyle = '#d9d4c8'; ctx.fillRect(0, 0, w, h);
    const bx = w * .045, by = h * (st.vertical ? .125 : .04);
    const bw = w * (st.vertical ? .845 : .91), bh = h * (st.vertical ? .54 : .74);
    ctx.fillStyle = '#f7f8f6'; ctx.fillRect(bx, by, bw, bh);
    const windowX = bx + bw * (.48 + .18 * Math.sin(t * .62));
    const sheen = ctx.createLinearGradient(windowX - bw * .22, by, windowX + bw * .22, by + bh * .22);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(.5, 'rgba(255,255,255,.6)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen; ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#9aa0a3'; ctx.lineWidth = st.u * .008; ctx.strokeRect(bx, by, bw, bh);
    /* erased-marker ghosts */
    ctx.save(); ctx.globalAlpha = .045; ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .02;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(bx + bw * (.25 + i * .26), by + bh * (.3 + (i % 2) * .34), st.u * .16, st.u * .1, -.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    /* marker title + underline stroke */
    ctx.fillStyle = P.ink;
    ctx.font = `700 ${st.u * .05}px 'Segoe Print', 'Comic Sans MS', cursive, sans-serif`;
    ctx.fillText(scene.title, bx + bw * .05, by + bh * .11, bw * .88);
    ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .009; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + bw * .05, by + bh * .145);
    ctx.lineTo(bx + bw * (.05 + .5 * K.easeOut(K.clamp(rp / .3))), by + bh * .14);
    ctx.stroke();
    /* pinned cards with authored cut-outs */
    const items = m.elements || [];
    /* Portrait: two-column pinned grid so cards stay large; landscape:
       one row. Either way cards keep a photo-card aspect. */
    const cols = st.vertical && items.length > 2 ? 2 : Math.max(items.length, 1);
    const rows = Math.ceil(items.length / cols);
    const gapX = st.u * .055, gapY = st.u * .045;
    const cardW = Math.min((bw * .94 - gapX * (cols - 1)) / cols, st.u * .46);
    const cardH = Math.min(cardW * (rows > 1 ? 1.24 : 1.38), (bh * .68 - gapY * (rows - 1)) / rows);
    const gridH = cardH * rows + gapY * (rows - 1);
    const cardY = by + bh * .19 + (bh * .69 - gridH) / 2;
    const centers = [];
    ctx.save();
    const focus = bp;
    const zoom = 1 + .08 * focus;
    ctx.translate(bx + bw / 2, cardY + gridH / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-w / 2, -cardY - gridH / 2);
    items.forEach((item, i) => {
      const phase = K.easeOut(K.stagger(rp, i, .12, .4));
      if (phase <= 0) return;
      const col = i % cols, row = Math.floor(i / cols);
      const inRow = Math.min(cols, items.length - row * cols);
      const rowW = cardW * inRow + gapX * (inRow - 1);
      const x = w / 2 - rowW / 2 + col * (cardW + gapX);
      const y = cardY + row * (cardH + gapY) + (1 - phase) * st.u * .06;
      centers.push([x, y]);
      ctx.save(); ctx.globalAlpha = phase;
      ctx.translate(x + cardW / 2, y + cardH / 2);
      ctx.rotate((i % 2 ? 1 : -1) * .018);
      ctx.translate(-cardW / 2, -cardH / 2);
      ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(st.u * .008, st.u * .012, cardW, cardH);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cardW, cardH);
      ctx.strokeStyle = '#c9cdd1'; ctx.lineWidth = 1.5; ctx.strokeRect(0, 0, cardW, cardH);
      /* photo area */
      ctx.fillStyle = '#eceae4'; ctx.fillRect(cardW * .07, cardH * .07, cardW * .86, cardH * .68);
      K.element(ctx, item.kind, cardW / 2, cardH * .41, Math.min(cardW * .78, cardH * .6),
        item.tone === 'soft' ? P.soft : P.ink); /* blue is measurement ink, not fill */
      if (item.label) {
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.font = `600 ${st.u * .026}px 'Segoe Print', cursive, sans-serif`;
        ctx.fillText(item.label, cardW / 2, cardH * .875, cardW * .9);
        ctx.textAlign = 'left';
      }
      /* magnet: neutral props; a red magnet is a verdict, so only the
         last card (the decision) gets one */
      ctx.fillStyle = i === items.length - 1 ? P.red : '#6b7078';
      ctx.beginPath(); ctx.arc(cardW / 2, cardH * .045, st.u * .02, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.arc(cardW / 2 - st.u * .006, cardH * .045 - st.u * .006, st.u * .007, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    /* marker arrows fact -> fact */
    ctx.save();
    ctx.strokeStyle = P.accent; ctx.fillStyle = P.accent;
    ctx.lineWidth = st.u * .008; ctx.lineCap = 'round';
    for (let i = 0; i + 1 < centers.length; i++) {
      const phase = K.clamp((rp - .35 - i * .12) / .25);
      if (phase <= 0) continue;
      /* arrow runs edge to edge between consecutive cards, tip landing
         exactly on the next card's border */
      const [x1, y1] = centers[i], [x2, y2] = centers[i + 1];
      /* arc over the card tops: shaft stays visible in the gap and the
         head lands on the next card's top edge by its magnet */
      const sameRow = Math.abs(y2 - y1) < cardH * .5;
      const sx = x1 + cardW * .82, sy = y1 - st.u * .012;
      const ex = sameRow ? x2 + cardW * .18 : x2 + cardW * .5;
      const ey = y2 - st.u * .018;
      const mx = (sx + ex) / 2, my = Math.min(sy, ey) - st.u * .055;
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, sx + (ex - sx) * phase, sy + (ey - sy) * phase);
      ctx.stroke();
      if (phase >= 1) {
        const ang = Math.atan2(ey - my, ex - mx);
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(ang - .45) * st.u * .04, ey - Math.sin(ang - .45) * st.u * .04);
        ctx.lineTo(ex - Math.cos(ang + .45) * st.u * .04, ey - Math.sin(ang + .45) * st.u * .04);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    ctx.restore();
    /* tray bolted to the board's bottom edge, markers resting on it */
    const trayY = by + bh;
    ctx.fillStyle = '#b9bdc0'; ctx.fillRect(bx + bw * .08, trayY, bw * .84, st.u * .024);
    [P.ink, P.accent, P.red].forEach((color, i) => {
      /* marker lying on the tray: white barrel, colored cap + tip */
      const mx2 = bx + bw * (.58 + i * .11), my2 = trayY - st.u * .02;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(mx2, my2, bw * .085, st.u * .02);
      ctx.strokeStyle = '#b9bdc0'; ctx.lineWidth = 1; ctx.strokeRect(mx2, my2, bw * .085, st.u * .02);
      ctx.fillStyle = color; ctx.fillRect(mx2 + bw * .058, my2, bw * .027, st.u * .02);
    });
    if (m.note) {
      ctx.fillStyle = P.ink;
      ctx.font = `600 ${st.u * .028}px 'Segoe Print', cursive, sans-serif`;
      ctx.fillText(m.note, bx + bw * .05, by + bh - st.u * .035, bw * .55);
    }
  }});
})();
