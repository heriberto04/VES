/* Sketchnote: live visual notes — banner title, boxed doodle steps in
   speaking order joined by marker arrows, yellow highlighter accents. */
(() => {
  const P = { ink: '#23211d', main: '#23211d', accent: '#6b6b66', soft: '#9a9a94', /* grey marker only */
              paper: '#fbf8ef', hi: '#ffe45e' };
  const HAND = "'Comic Sans MS', 'Chalkboard SE', 'Segoe Print', sans-serif";
  function wobblyRect(ctx, K, x, y, w, h, seed) {
    const rand = K.rng(seed), pts = [];
    for (let s = 0; s <= 6; s++) pts.push([x + w * s / 6, y + (rand() - .5) * 4]);
    for (let s = 1; s <= 6; s++) pts.push([x + w + (rand() - .5) * 4, y + h * s / 6]);
    for (let s = 1; s <= 6; s++) pts.push([x + w - w * s / 6, y + h + (rand() - .5) * 4]);
    for (let s = 1; s < 6; s++) pts.push([x + (rand() - .5) * 4, y + h - h * s / 6]);
    ctx.beginPath();
    pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.closePath();
  }
  VES.registerStyle('lemo:sketchnote', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    /* dot-grid notebook paper */
    ctx.fillStyle = 'rgba(35,33,29,.14)';
    for (let x = st.u * .06; x < w; x += st.u * .075)
      for (let y = st.u * .06; y < h; y += st.u * .075) {
        ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    /* banner title with ribbon tails, highlighted */
    ctx.save();
    ctx.font = `700 ${st.u * .052}px ${HAND}`;
    const lines = K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .8, 2);
    const tw = Math.max(...lines.map(l => ctx.measureText(l).width), st.u * .3);
    const bw = tw + st.u * .14, bh = lines.length * st.u * .068 + st.u * .045;
    const bx = w / 2 - bw / 2, by = st.titleY - st.u * .062;
    ctx.fillStyle = '#e8e2d2';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      const tx = dir < 0 ? bx : bx + bw;
      ctx.moveTo(tx, by + bh * .22); ctx.lineTo(tx + dir * st.u * .075, by + bh * .3);
      ctx.lineTo(tx + dir * st.u * .05, by + bh * .5); ctx.lineTo(tx + dir * st.u * .075, by + bh * .72);
      ctx.lineTo(tx, by + bh * .8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = P.ink; ctx.lineWidth = 2.2; ctx.stroke();
    }
    ctx.fillStyle = '#fffdf6';
    wobblyRect(ctx, K, bx, by, bw, bh, 151); ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = P.hi; ctx.globalAlpha = .75;
    const lastTw = ctx.measureText(lines[lines.length - 1]).width;
    const lastBase = by + st.u * .062 + (lines.length - 1) * st.u * .068;
    ctx.fillRect(w / 2 - lastTw / 2 - 4, lastBase - st.u * .042, lastTw + 8, st.u * .05);
    ctx.globalAlpha = 1; ctx.fillStyle = P.ink; ctx.textAlign = 'center';
    lines.forEach((line, i) =>
      ctx.fillText(line, w / 2, by + st.u * .062 + i * st.u * .068));
    ctx.restore();
    const items = m.elements || [], base = Math.min(st.width, st.height);
    /* layout fills the stage: a column of steps in portrait, a row in
       landscape, instead of authored centres that overlap in one
       orientation and strand the boxes in the other */
    const centers = items.map((e, i) => {
      if (items.length < 2)
        return [st.x + e.at[0] / 100 * st.width, st.y + e.at[1] / 100 * st.height];
      const f = i / (items.length - 1);
      return st.vertical
        ? [st.x + st.width * (i % 2 ? .6 : .4), st.y + st.height * (.14 + f * .74)]
        : [st.x + st.width * (.17 + f * .66), st.y + st.height * (i % 2 ? .56 : .44)];
    });
    const boxSize = e => {
      const spacing = items.length > 1
        ? Math.hypot(centers[1][0] - centers[0][0], centers[1][1] - centers[0][1])
        : base;
      return Math.min(base * (e.size || 28) / 100 * (st.vertical ? 1.3 : 1.6),
        spacing * (st.vertical ? .58 : .72));
    };
    /* marker arrows between steps, drawn as the speaker moves on */
    ctx.save();
    ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .008; ctx.lineCap = 'round';
    for (let i = 0; i + 1 < centers.length; i++) {
      const drawn = K.easeInOut(K.clamp((rp - .25 - i * .2) / .3));
      if (drawn <= 0) continue;
      /* arrow runs box-edge to box-edge so its head lands on the next box */
      const [cx1, cy1] = centers[i], [cx2, cy2] = centers[i + 1];
      const ddx = cx2 - cx1, ddy = cy2 - cy1, dd = Math.hypot(ddx, ddy) || 1;
      const s1 = boxSize(items[i]) * .62, s2 = boxSize(items[i + 1]) * .62;
      const x1 = cx1 + ddx / dd * s1, y1 = cy1 + ddy / dd * s1;
      const x2 = cx2 - ddx / dd * (s2 + st.u * .012), y2 = cy2 - ddy / dd * (s2 + st.u * .012);
      const mx = (x1 + x2) / 2 - ddy / dd * st.u * .045;
      const my = (y1 + y2) / 2 + ddx / dd * st.u * .045;
      ctx.beginPath(); ctx.moveTo(x1, y1);
      let lx = x1, ly = y1, px = x1, py = y1;
      for (let s = 1; s <= 24 * drawn; s++) {
        const u = s / 24, A = (1 - u) * (1 - u), B = 2 * (1 - u) * u, C = u * u;
        px = lx; py = ly;
        lx = A * x1 + B * mx + C * x2; ly = A * y1 + B * my + C * y2;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
      if (drawn > .9) {
        const ang = Math.atan2(ly - py, lx - px);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + Math.cos(ang + 2.7) * st.u * .04, ly + Math.sin(ang + 2.7) * st.u * .04);
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + Math.cos(ang - 2.7) * st.u * .04, ly + Math.sin(ang - 2.7) * st.u * .04);
        ctx.stroke();
      }
    }
    ctx.restore();
    /* each step: numbered doodle box, element, handwritten label */
    items.forEach((e, i) => {
      const phase = K.spreadStagger(bp, i, items.length, { end: 1 });
      if (phase <= 0) return;
      const [cx, cy0] = centers[i];
      const cy = cy0; /* anchored to the page: no bob, no boil of boxes */
      const size = boxSize(e);
      const bw2 = size * (st.vertical ? 1.6 : 1.14), bh2 = size * 1.3;
      ctx.save();
      ctx.translate(cx, cy); /* drawn, never faded in */
      ctx.fillStyle = '#fffdf6';
      wobblyRect(ctx, K, -bw2 / 2, -bh2 / 2, bw2, bh2, 160 + i * 7); ctx.fill();
      ctx.strokeStyle = P.ink; ctx.lineWidth = 2.6; ctx.stroke();
      /* step number tab */
      ctx.fillStyle = '#e3e0d4'; /* grey tab: yellow is reserved for the one thing */
      ctx.fillRect(-bw2 / 2 + 6, -bh2 / 2 + 6, st.u * .115, st.u * .04);
      ctx.strokeStyle = P.ink; ctx.lineWidth = 1.8;
      ctx.strokeRect(-bw2 / 2 + 6, -bh2 / 2 + 6, st.u * .115, st.u * .04);
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.font = `700 ${st.u * .023}px ${HAND}`;
      ctx.fillText('STEP ' + (i + 1), -bw2 / 2 + 6 + st.u * .0575, -bh2 / 2 + 6 + st.u * .03);
      ctx.restore();
      K.element(ctx, e.kind, cx, cy - bh2 * .04, size * .82, P[e.tone] || P.main,
        { alpha: 1, scale: K.backOut(phase) });
      if (e.label && phase > .8) {
        ctx.save();
        ctx.fillStyle = 'rgba(154,154,148,.35)'; /* grey marker under label */
        ctx.font = `700 ${st.u * .032}px ${HAND}`;
        const lw = Math.min(ctx.measureText(e.label.toUpperCase()).width, bw2 * .9);
        ctx.fillRect(cx - lw / 2 - 4, cy + bh2 * .3, lw + 8, st.u * .04);
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(e.label.toUpperCase(), cx, cy + bh2 * .3 + st.u * .032, bw2 * .92);
        ctx.restore();
      }
    });
    /* margin doodles: star, check, squiggle underline for the note */
    ctx.save();
    ctx.strokeStyle = P.soft; ctx.lineWidth = st.u * .007; ctx.lineCap = 'round';
    const starPh = K.clamp((bp - .7) / .3);
    if (starPh > 0) {
      K.element(ctx, 'star', w * .9, st.y + st.height * .06, st.u * .07, P.soft,
        { alpha: starPh, scale: K.backOut(starPh) * (1 + Math.sin(t * 2.2) * .08), rotate: (1 - starPh) * .8 + Math.sin(t * 1.3) * .15 }); /* star twinkle idle */
    }
    ctx.restore();
    if (m.note) {
      ctx.save();
      ctx.font = `700 ${st.u * .036}px ${HAND}`;
      ctx.fillStyle = 'rgba(154,154,148,.35)';
      const nw = Math.min(ctx.measureText(m.note).width, st.mw);
      ctx.fillRect(st.mx - 4, st.noteY - st.u * .036, nw + 10, st.u * .05);
      ctx.globalAlpha = 1; ctx.fillStyle = P.ink;
      ctx.fillText(m.note, st.mx, st.noteY, st.mw);
      ctx.restore();
    }
    K.grain(ctx, w, h, .5, 157);
  }});
})();
