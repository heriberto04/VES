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
    /* beat progress: bp = narration progress; reveals key off each
       element's narration cue, t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* cartoon staging: protagonist + narration subject + nearest
       context, capped; older props leave the page. Title below the top
       player chrome, cast/labels/note above the burned-caption box
       (top ~.702h vertical, ~.833h horizontal), calm band behind it. */
    const captionTop = h * (st.vertical ? .695 : .825);
    const titleY = st.vertical ? Math.max(st.titleY, h * .155) : st.titleY;
    const noteY = Math.min(st.noteY, captionTop - st.u * .045);
    const items = m.elements || [];
    const cues = items.map((it, i) => { const c = K.resolveCue(it, i, m);
      return c != null ? c : K.slotStart(i, items.length); });
    let current = 0; cues.forEach((c, i) => { if (bp >= c) current = i; });
    const heroIdx = items.findIndex(it => it.kind === 'person');
    const hero = heroIdx >= 0 ? heroIdx : 0;
    const MAX_ON_SCREEN = st.vertical ? 3 : 4;
    const visible = new Set([hero, current]);
    for (let d = 1; visible.size < Math.min(MAX_ON_SCREEN, items.length); d++) {
      if (current - d >= 0 && cues[current - d] <= bp) visible.add(current - d);
      if (visible.size >= MAX_ON_SCREEN) break;
      if (current + d < items.length && cues[current + d] <= bp) visible.add(current + d);
      if (current - d < 0 && current + d >= items.length) break;
    }
    const SHOTS = [1, 1.05, 1.09]; /* wide / medium / close, per subject */
    const shotBlend = K.easeOut(K.cuePhase(bp, cues[current] || 0, .12));
    const shot = .045 * bp + SHOTS[Math.max(0, current - 1) % 3] +
      (SHOTS[current % 3] - SHOTS[Math.max(0, current - 1) % 3]) * shotBlend;
    /* the whole page is colored in: dark-blue crayon night */
    ctx.fillStyle = '#2c4a8a'; ctx.fillRect(0, 0, w, h);
    scribble(ctx, K, -w * .02, -h * .01, w * 1.04, captionTop, '#24407c', 61, 30);
    scribble(ctx, K, -w * .02, -h * .01, w * 1.04, captionTop, '#3a63b8', 67, 22);
    /* crayon stars + a ground strip scribbled green */
    const groundY = st.y + st.height * .9; /* grass line above captions */
    const rand = K.rng(71);
    ctx.save(); ctx.fillStyle = '#fdf6df';
    for (let i = 0; i < 40; i++) {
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
    scribble(ctx, K, -w * .02, groundY, w * 1.04, captionTop - groundY, '#3f8f4f', 73, 5);
    /* elements: pressed-hard fill, jittered double outline, wax strokes.
       Capped cast, separated, clamped inside the safe box at any shot. */
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.32 : 1.68);
    const SKY = {sun:1, moon:1, star:1, cloud:1, music:1, question:1, satellite:1, planet:1, bird:1, plane:1, rocket:1};
    const FOOT = {house:.45, tree:.5, person:.5, crowd:.5, building:.5, car:.36, train:.455, truck:.36, mountain:.425, castle:.475, factory:.475, bridge:.5, island:.475, volcano:.45, door:.475, chair:.48, flag:.5, pin:.5};
    const shotCx = w / 2, shotCy = h * .45;
    const placed = items.map((e, i) => {
      if (!visible.has(i)) return null;
      const emphasis = i === hero ? 1.16 : i === current ? 1.1 : .86;
      const size = Math.min(
        base * (e.size || 28) / 100 * (SKY[e.kind] ? .82 : 1) * emphasis,
        st.u * (st.vertical ? .44 : .52));
      const xLo = shotCx + (size * .55 + w * .035 - shotCx) / shot;
      const xHi = shotCx + (w - size * .55 - w * .035 - shotCx) / shot;
      const yLo = shotCy + (titleY + st.u * .12 + size * .55 - shotCy) / shot;
      const yHi = shotCy + (captionTop - size * .58 - shotCy) / shot;
      const cx = Math.max(xLo, Math.min(xHi, st.x + e.at[0] / 100 * st.width));
      const cy = SKY[e.kind]
        ? Math.max(yLo, Math.min(yHi, st.y + Math.min(e.at[1], 34) / 100 * st.height))
        : Math.min(yHi, groundY - size * (FOOT[e.kind] == null ? .45 : FOOT[e.kind]));
      return { e, i, size, cx, cy, xLo, xHi, yLo, yHi };
    }).filter(Boolean);
    for (let iter = 0; iter < 24; iter++) {
      let moved = false;
      for (let a = 0; a < placed.length; a++) for (let b = a + 1; b < placed.length; b++) {
        const A = placed[a], B = placed[b];
        const dx = B.cx - A.cx, dy = B.cy - A.cy;
        const dist = Math.hypot(dx, dy) || .001;
        const min = (A.size + B.size) * .56;
        if (dist < min) {
          const push = Math.min((min - dist) / 2, st.u * .05);
          A.cx -= dx / dist * push; B.cx += dx / dist * push;
          if (SKY[A.e.kind]) A.cy -= dy / dist * push;
          if (SKY[B.e.kind]) B.cy += dy / dist * push;
          moved = true;
        }
      }
      for (const p of placed) {
        p.cx = Math.max(p.xLo, Math.min(p.xHi, p.cx));
        p.cy = Math.max(p.yLo, Math.min(p.yHi, p.cy));
      }
      if (!moved) break;
    }
    ctx.save(); /* shot change: push in and pan toward the subject */
    const focusP = placed.find(p => p.i === current) || placed[0];
    ctx.translate(shotCx + (focusP ? Math.max(-w * .035, Math.min(w * .035,
      -(focusP.cx - w / 2) * .14)) * shotBlend : 0), shotCy);
    ctx.scale(shot, shot); ctx.translate(-shotCx, -shotCy);
    for (const { e, i, size, cx, cy } of placed) {
      const cue = i === hero ? Math.min(cues[i], .03) : cues[i];
      const phase = K.easeOut(K.cuePhase(bp, cue, .16));
      if (phase <= 0) continue;
      const strength = (i === hero || i === current) ? 1 : .5;
      const color = P[e.tone] || P.main;
      const wob = Math.sin(t * 6.28 + i * 2.2) * .012;
      for (const [dx, dy, alpha] of [[-2.5, 1.5, .45], [2.5, -1.5, .45], [0, 0, 1]]) {
        K.element(ctx, e.kind, cx + dx, cy + dy, size, color,
          { alpha: alpha * phase * strength, scale: K.backOut(phase), rotate: wob,
            outline: dx === 0 ? 'rgba(24,20,40,.85)' : undefined, outlineWidth: .055 });
      }
      /* wax hatch strokes across the shape */
      ctx.save(); ctx.globalAlpha = .16 * phase * strength;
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
      /* one label at a time: the subject being named right now */
      if (i === current && phase > .35 && e.label) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = `700 ${st.u * .032}px ${HAND}`;
        const labelSafeBottom = captionTop - (m.note ? st.u * .075 : st.u * .012);
        let ly = SKY[e.kind] ? cy + size * .6 + st.u * .03 : groundY + st.u * .048;
        if ((ly - shotCy) * shot + shotCy > labelSafeBottom)
          ly = cy - size * .6 - st.u * .02;
        const lx = Math.max(st.mx + st.u * .1,
          Math.min(w - st.mx - st.u * .1, cx));
        ctx.lineWidth = st.u * .008; ctx.strokeStyle = 'rgba(24,20,40,.85)';
        ctx.lineJoin = 'round';
        ctx.strokeText(e.label, lx, ly, st.u * .45);
        ctx.fillStyle = P.ink;
        ctx.fillText(e.label, lx, ly, st.u * .45);
        ctx.restore();
      }
    }
    ctx.restore(); /* shot transform */
    ctx.fillStyle = '#2c4a8a'; /* calm band behind the burned captions */
    ctx.fillRect(0, captionTop, w, h - captionTop);
    /* hand-lettered title, each line slightly crooked, yellow crayon */
    ctx.save();
    ctx.font = `700 ${st.u * .062}px ${HAND}`;
    K.wrap(ctx, scene.title, st.mw * .92, 2).forEach((line, i) => {
      ctx.save();
      ctx.translate(st.mx, titleY + i * st.u * .078);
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
    const frameBot = captionTop - inset * .4;
    for (let s = 1; s <= 10; s++) pts.push([w - inset + (fr() - .5) * 5, inset + (frameBot - inset) * s / 10]);
    for (let s = 1; s <= 10; s++) pts.push([w - inset - (w - inset * 2) * s / 10, frameBot + (fr() - .5) * 5]);
    for (let s = 1; s < 10; s++) pts.push([inset + (fr() - .5) * 5, frameBot - (frameBot - inset) * s / 10]);
    pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.closePath(); ctx.stroke(); ctx.restore();
    const noteP = K.easeOut(K.cuePhase(bp, .55, .3));
    if (m.note && noteP > 0) {
      ctx.save(); ctx.globalAlpha = noteP;
      K.note(ctx, { ...st, noteY }, m.note, P.ink, { font: HAND, size: .034 });
      ctx.restore();
    }
    K.grain(ctx, w, h, 1.2, 89, '253,246,223');
  }});
})();
