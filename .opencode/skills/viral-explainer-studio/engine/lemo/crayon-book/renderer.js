/* Crayon picture book: waxy scribble sky pressed hard in dark blue,
   wobbly outlines, elements colored in like a child meant it. */
(() => {
  const P = { ink: '#fdf6df', main: '#e2483d', accent: '#58b368', soft: '#ffc93c',
              deep: '#4a90d9' };
  const HAND = "'Comic Sans MS', 'Chalkboard SE', 'Segoe Print', sans-serif";
  function scribble(ctx, K, x, y, w, h, color, seed, rows) {
    const rand = K.rng(seed);
    ctx.save(); ctx.strokeStyle = color; ctx.lineCap = 'round';
    for (let r = 0; r < rows; r++) {
      const yy = y + (r + .5) * h / rows;
      ctx.globalAlpha = .38 + rand() * .45;
      ctx.lineWidth = h / rows * 1.45;
      ctx.beginPath();
      const x0 = x + rand() * w * .04, x1 = x + w * (.94 + rand() * .05);
      ctx.moveTo(x0, yy + (rand() - .5) * 4);
      for (let s = 1; s <= 8; s++)
        ctx.lineTo(x0 + (x1 - x0) * s / 8, yy + (rand() - .5) * h / rows * .5);
      ctx.stroke();
    }
    ctx.restore();
  }
  VES.registerStyle('lemo:crayon-book', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* the whole page is colored in: dark-blue crayon night */
    ctx.fillStyle = '#2c4a8a'; ctx.fillRect(0, 0, w, h);
    scribble(ctx, K, -w * .02, -h * .01, w * 1.04, h * .86, '#24407c', 61, 34);
    scribble(ctx, K, -w * .02, -h * .01, w * 1.04, h * .86, '#3a63b8', 67, 26);
    /* crayon stars + a ground strip scribbled green */
    const groundY = st.y + st.height * (st.vertical ? 1.04 : .9);
    const rand = K.rng(71);
    ctx.save(); ctx.fillStyle = '#fdf6df';
    for (let i = 0; i < 90; i++) {
      const sx = rand() * w, sy = rand() * (groundY - st.u * .06), r = 1.4 + rand() * 2.6;
      ctx.globalAlpha = .45 + rand() * .55;
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 1.7); ctx.lineTo(sx + r * .45, sy - r * .45);
      ctx.lineTo(sx + r * 1.7, sy); ctx.lineTo(sx + r * .45, sy + r * .45);
      ctx.lineTo(sx, sy + r * 1.7); ctx.lineTo(sx - r * .45, sy + r * .45);
      ctx.lineTo(sx - r * 1.7, sy); ctx.lineTo(sx - r * .45, sy - r * .45);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    scribble(ctx, K, -w * .02, groundY, w * 1.04, h - groundY + h * .02, '#3f8f4f', 73, 6);
    /* elements: pressed-hard fill, jittered double outline, wax strokes */
    const items = m.elements || [];
    /* landscape stage is short: size off the frame, not the stage min,
       or the scene shrinks into the middle of the page */
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.32 : 1.68);
    const SKY = {sun:1, moon:1, star:1, cloud:1, music:1, question:1, satellite:1, planet:1, bird:1, plane:1, rocket:1};
    const FOOT = {house:.45, tree:.5, person:.5, crowd:.5, building:.5, car:.36, train:.455, truck:.36, mountain:.425, castle:.475, factory:.475, bridge:.5, island:.475, volcano:.45, door:.475, chair:.48, flag:.5, pin:.5};
    /* grounded motifs pushed apart along the grass so canopies and
       rooftops don't swallow each other */
    const groundX = items.map(e => st.x + e.at[0] / 100 * st.width);
    for (let iter = 0; iter < 16; iter++) {
      let moved = false;
      for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
        if (SKY[items[i].kind] || SKY[items[j].kind]) continue;
        const ri = base * (items[i].size || 28) / 100 * .42;
        const rj = base * (items[j].size || 28) / 100 * .42;
        const dx = groundX[j] - groundX[i], min = ri + rj;
        if (Math.abs(dx) < min) {
          const push = (min - Math.abs(dx)) / 2 * Math.sign(dx || 1);
          groundX[i] -= push; groundX[j] += push; moved = true;
        }
      }
      if (!moved) break;
    }
    items.forEach((e, i) => {
      const phase = K.easeOut(K.stagger(rp, i));
      if (phase <= 0) return;
      const size = base * (e.size || 28) / 100 * (SKY[e.kind] ? .82 : 1);
      const cx = SKY[e.kind] ? st.x + e.at[0] / 100 * st.width
        : Math.max(st.x + size * .42, Math.min(st.x + st.width - size * .42, groundX[i]));
      /* grounded kinds stand ON the grass line, bottoms registered to it;
         sky kinds keep their authored height */
      const cy = SKY[e.kind]
        ? st.y + Math.min(e.at[1], 34) / 100 * st.height
        : groundY - size * (FOOT[e.kind] == null ? .45 : FOOT[e.kind]);
      const color = P[e.tone] || P.main;
      const wob = Math.sin(t * 6.28 + i * 2.2) * .012;
      for (const [dx, dy, alpha] of [[-2.5, 1.5, .45], [2.5, -1.5, .45], [0, 0, 1]]) {
        K.element(ctx, e.kind, cx + dx, cy + dy, size, color,
          { alpha: alpha * phase, scale: K.backOut(phase), rotate: wob,
            outline: dx === 0 ? 'rgba(24,20,40,.85)' : undefined, outlineWidth: .055 });
      }
      /* wax hatch strokes across the shape */
      ctx.save(); ctx.globalAlpha = .16 * phase;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, size * .05); ctx.lineCap = 'round';
      const hr = K.rng(100 + i * 13);
      for (let s = 0; s < 6; s++) {
        const yy = cy - size * .3 + s * size * .13;
        const taper = .16 + .14 * Math.sin(s / 5 * Math.PI);
        ctx.beginPath();
        ctx.moveTo(cx - size * taper * (.7 + hr() * .3), yy);
        ctx.lineTo(cx + size * taper * (.7 + hr() * .3), yy + (hr() - .5) * 6);
        ctx.stroke();
      }
      ctx.restore();
      if (phase > .85 && e.label) {
        ctx.save();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.font = `700 ${st.u * .032}px ${HAND}`;
        ctx.fillText(e.label, cx,
          SKY[e.kind] ? cy + size * .6 + st.u * .03 : groundY + st.u * .048, st.u * .45);
        ctx.restore();
      }
    });
    /* hand-lettered title, each line slightly crooked, yellow crayon */
    ctx.save();
    ctx.font = `700 ${st.u * .062}px ${HAND}`;
    K.wrap(ctx, scene.title, st.mw * .92, 2).forEach((line, i) => {
      ctx.save();
      ctx.translate(st.mx, st.titleY + i * st.u * .078);
      ctx.rotate(i ? .012 : -.014);
      ctx.fillStyle = 'rgba(24,20,40,.55)'; ctx.fillText(line, 2.5, 2.5);
      ctx.fillStyle = P.soft; ctx.fillText(line, 0, 0);
      ctx.restore();
    });
    ctx.restore();
    /* wobbly crayon frame around the page */
    ctx.save();
    ctx.strokeStyle = 'rgba(253,246,223,.8)'; ctx.lineWidth = st.u * .008; ctx.lineCap = 'round';
    const fr = K.rng(83), inset = st.u * .035;
    ctx.beginPath();
    const pts = [];
    for (let s = 0; s <= 10; s++) pts.push([inset + (w - inset * 2) * s / 10, inset + (fr() - .5) * 5]);
    for (let s = 1; s <= 10; s++) pts.push([w - inset + (fr() - .5) * 5, inset + (h - inset * 2) * s / 10]);
    for (let s = 1; s <= 10; s++) pts.push([w - inset - (w - inset * 2) * s / 10, h - inset + (fr() - .5) * 5]);
    for (let s = 1; s < 10; s++) pts.push([inset + (fr() - .5) * 5, h - inset - (h - inset * 2) * s / 10]);
    pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.closePath(); ctx.stroke(); ctx.restore();
    K.note(ctx, st.vertical ? { ...st, noteY: groundY + st.u * .115 } : st,
      m.note, P.ink, { font: HAND, size: .034 });
    K.grain(ctx, w, h, 1.2, 89, '253,246,223');
  }});
})();
