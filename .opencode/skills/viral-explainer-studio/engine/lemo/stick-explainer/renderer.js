/* Stick explainer: one red hero stick figure acts the beat out against
   authored props on a plain stage — timing does the comedy. */
(() => {
  const P = { ink: '#1c1a17', main: '#d92b2b', accent: '#1c1a17', soft: '#655e50',
              paper: '#f7f3ea' };
  /* Jointed stick figure: head ~1/5.5 of height, neck, torso,
     upper/forearm with elbow, thigh/shin with knee, foot ticks.
     Anatomically placed joints keep the pose readable at any size. */
  function stick(ctx, K, x, groundY, height, color, t, opts = {}) {
    const bob = Math.abs(Math.sin(t * 9.4)) * height * .03;
    const hipY = groundY - height * .48 - bob;
    const shY = groundY - height * .8 - bob;
    const lean = (opts.lean || 0) + Math.sin(t * 4.7) * .035;
    const shX = x + lean * height * .24;
    const headR = height * .092;
    const headX = shX + lean * height * .08, headY = shY - headR * 1.55;
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color;
    ctx.lineWidth = Math.max(3, height * .042); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    /* shadow ellipse glued to the ground */
    ctx.fillStyle = 'rgba(28,26,23,.14)';
    ctx.beginPath();
    ctx.ellipse(x, groundY + height * .015, height * .24, height * .032, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    /* legs: hip -> knee (forward) -> ankle -> foot */
    const stepPhase = t * 9.4;
    for (const side of [1, -1]) {
      const swing = Math.sin(stepPhase) * side;
      const lift = Math.max(0, Math.cos(stepPhase) * side) * height * .07;
      const footX = x + swing * height * .19;
      const footY = groundY - lift;
      const kneeX = (x + footX) / 2 + height * .055;
      const kneeY = (hipY + footY) / 2;
      ctx.beginPath();
      ctx.moveTo(x, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY - height * .015);
      ctx.stroke();
      ctx.beginPath(); /* foot tick pointing forward */
      ctx.moveTo(footX - height * .02, footY);
      ctx.lineTo(footX + height * .085, footY);
      ctx.stroke();
    }
    /* torso + neck */
    ctx.beginPath();
    ctx.moveTo(x, hipY); ctx.lineTo(shX, shY);
    ctx.lineTo(headX, headY + headR * .8);
    ctx.stroke();
    /* pointing arm: shoulder -> elbow (slight droop) -> hand */
    const armX = shX, armY = shY + height * .035;
    const point = opts.point == null ? .7 : opts.point;
    const wave = Math.sin(t * 12.6) * .5;
    let handX = armX + Math.cos(-.5 * point) * height * .36;
    let handY = armY + Math.sin(-.5 * point) * height * .36;
    if (opts.target) {
      const dx = opts.target[0] - armX, dy = opts.target[1] - armY;
      const dist = Math.hypot(dx, dy) || 1;
      const reach = Math.min(height * .42, dist) * point;
      handX = armX + dx / dist * (height * .16 + reach * .84);
      handY = armY + dy / dist * (height * .16 + reach * .84);
    }
    const elbowX = (armX + handX) / 2 + height * .015;
    const elbowY = (armY + handY) / 2 + height * .075 * (1 - point * .6);
    ctx.beginPath();
    ctx.moveTo(armX, armY); ctx.lineTo(elbowX, elbowY); ctx.lineTo(handX, handY);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(handX, handY, height * .028, 0, Math.PI * 2); ctx.fill();
    /* free arm waving: shoulder -> elbow -> hand up */
    const freeHandX = armX - height * .27;
    const freeHandY = shY - height * .2 + wave * height * .09;
    const freeElbowX = armX - height * .24;
    const freeElbowY = shY - height * .01 + wave * height * .04;
    ctx.beginPath();
    ctx.moveTo(armX, armY); ctx.lineTo(freeElbowX, freeElbowY); ctx.lineTo(freeHandX, freeHandY);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(freeHandX, freeHandY, height * .028, 0, Math.PI * 2); ctx.fill();
    /* head */
    ctx.beginPath(); ctx.arc(headX, headY, headR, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return [headX, headY];
  }
  VES.registerStyle('lemo:stick-explainer', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress; reveals key off each
       element's narration cue, t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* cartoon staging: the red protagonist + the prop the narration is
       on + nearest context, capped; older props leave the stage. Title
       below the top player chrome, cast/labels/note above the burned-
       caption box (top ~.702h vertical, ~.833h horizontal). */
    const captionTop = h * (st.vertical ? .695 : .825);
    const titleY = st.vertical ? Math.max(st.titleY, h * .155) : st.titleY;
    const noteY = Math.min(st.noteY, captionTop - st.u * .028);
    const items = m.elements || [];
    const cues = items.map((it, i) => { const c = K.resolveCue(it, i, m);
      return c != null ? c : K.slotStart(i, items.length); });
    let current = 0; cues.forEach((c, i) => { if (bp >= c) current = i; });
    const heroI = items.findIndex(it => it.kind === 'person');
    const MAX_ON_SCREEN = st.vertical ? 3 : 4;
    const visible = new Set([current]);
    if (heroI >= 0) visible.add(heroI);
    for (let d = 1; visible.size < Math.min(MAX_ON_SCREEN, items.length); d++) {
      if (current - d >= 0 && cues[current - d] <= bp) visible.add(current - d);
      if (visible.size >= MAX_ON_SCREEN) break;
      if (current + d < items.length && cues[current + d] <= bp) visible.add(current + d);
      if (current - d < 0 && current + d >= items.length) break;
    }
    const SHOTS = [1, 1.05, 1.09]; /* wide / medium / close, per subject */
    const shotBlend = K.easeOut(K.cuePhase(bp, cues[current] || 0, .12));
    const shot = SHOTS[Math.max(0, current - 1) % 3] +
      (SHOTS[current % 3] - SHOTS[Math.max(0, current - 1) % 3]) * shotBlend;
    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    /* title with the last word in red, like the reference */
    ctx.save();
    ctx.font = `800 ${st.u * .056}px Arial, sans-serif`;
    const lines = K.wrap(ctx, scene.title, st.mw * .94, 2);
    lines.forEach((line, i) => {
      const y = titleY + i * st.u * .07;
      if (i === lines.length - 1 && line.includes(' ')) {
        const cut = line.lastIndexOf(' ');
        const head = line.slice(0, cut + 1), tail = line.slice(cut + 1);
        ctx.fillStyle = P.ink; ctx.fillText(head, st.mx, y);
        ctx.fillStyle = P.main;
        ctx.fillText(tail, st.mx + ctx.measureText(head).width, y);
      } else {
        ctx.fillStyle = P.ink; ctx.fillText(line, st.mx, y);
      }
    });
    ctx.restore();
    const groundY = Math.min(st.y + st.height * .92, captionTop - st.u * .09);
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.28 : 1.6);
    const heroIdx = heroI;
    const hero = heroIdx >= 0 ? items[heroIdx] : { at: [15, 58], size: 40, tone: 'main' };
    const heroX = Math.max(st.u * .16,
      Math.min(w - st.u * .16, st.x + hero.at[0] / 100 * st.width));
    const shotCx = w / 2, shotCy = groundY - st.u * .18;
    ctx.save(); /* shot change: push in and pan toward the subject */
    const focusItem = items[current];
    const focusX = focusItem ? st.x + focusItem.at[0] / 100 * st.width : heroX;
    ctx.translate(shotCx + Math.max(-w * .035, Math.min(w * .035,
      -(focusX - w / 2) * .14)) * shotBlend, shotCy);
    ctx.scale(shot, shot); ctx.translate(-shotCx, -shotCy);
    /* props first, cue-timed pops; person elements become stick figures.
       Pre-place the capped cast so props separate instead of stacking. */
    const SKY0 = {question:1, sun:1, moon:1, star:1, music:1, heart:1, bolt:1, cloud:1, bird:1};
    const placedProps = items.map((e, i) => {
      if (i === heroIdx || !visible.has(i)) return null;
      const size = Math.min(
        base * (e.size || 28) / 100 * (i === current ? 1.1 : .86),
        st.u * (st.vertical ? .44 : .52));
      let cx = st.x + e.at[0] / 100 * st.width;
      if (Math.abs(cx - heroX) < size * .75)
        cx = heroX + size * .85 + st.u * .08; /* clear of hero's stride */
      cx = Math.max(size * .58 + w * .035, Math.min(w - size * .58 - w * .035, cx));
      const cy = SKY0[e.kind]
        ? Math.max(titleY + st.u * .12 + size * .55,
            Math.min(captionTop - size * .6, st.y + e.at[1] / 100 * st.height))
        : groundY - size * .45;
      return { e, i, size, cx, cy };
    }).filter(Boolean);
    for (let iter = 0; iter < 20; iter++) {
      let moved = false;
      for (let a = 0; a < placedProps.length; a++)
        for (let b = a + 1; b < placedProps.length; b++) {
          const A = placedProps[a], B = placedProps[b];
          const min = (A.size + B.size) * .56;
          const dx = B.cx - A.cx, dy = B.cy - A.cy;
          const dist = Math.hypot(dx, dy) || .001;
          if (dist < min) {
            const push = Math.min((min - dist) / 2, st.u * .05);
            A.cx -= dx / dist * push; B.cx += dx / dist * push;
            if (SKY0[A.e.kind]) A.cy -= dy / dist * push;
            if (SKY0[B.e.kind]) B.cy += dy / dist * push;
            moved = true;
          }
        }
      for (const q of placedProps) {
        q.cx = Math.max(q.size * .58 + w * .035, Math.min(w - q.size * .58 - w * .035, q.cx));
        q.cy = Math.max(titleY + st.u * .12 + q.size * .55,
          Math.min(captionTop - q.size * .6, q.cy));
      }
      if (!moved) break;
    }
    const propXByIndex = new Map(placedProps.map(q => [q.i, q]));
    items.forEach((e, i) => {
      if (i === heroIdx || !visible.has(i)) return;
      const phase = K.easeOut(K.cuePhase(bp, cues[i], .16));
      if (phase <= 0) return;
      const strength = i === current ? 1 : .5;
      const size = propXByIndex.get(i).size;
      let cx = propXByIndex.get(i).cx;
      const SKY = {question:1, sun:1, moon:1, star:1, music:1, heart:1, bolt:1, cloud:1, bird:1};
      const FOOT = {gear:.525, house:.45, tree:.5, building:.5, castle:.475, car:.36, train:.455, truck:.36, mountain:.425, door:.475, chair:.48, flag:.5, pin:.5, bridge:.5, island:.475, volcano:.45, target:.475, trophy:.385, book:.4, document:.46, screen:.44, phone:.475, clock:.46, bulb:.39, flask:.4, camera:.375, key:.25, lock:.41, shield:.5, eye:.475, speech:.475, arrow:.34, chart:.47, check:.31, cross:.325, flower:.5, leaf:.425, drop:.44, planet:.31, satellite:.5, atom:.475, fish:.275, train2:.455};
      const cy = SKY[e.kind] ? propXByIndex.get(i).cy
        : groundY - size * (FOOT[e.kind] == null ? .45 : FOOT[e.kind]);
      if (e.kind === 'person' || e.kind === 'crowd') {
        const n = e.kind === 'crowd' ? 3 : 1;
        ctx.save(); ctx.globalAlpha = phase * strength;
        for (let k = 0; k < n; k++)
          stick(ctx, K, cx + (k - (n - 1) / 2) * size * .55, groundY, size * .95,
            P.ink, t + k * .13, { point: .2 });
        ctx.restore();
      } else {
        /* no cast shadows: figures and props are line on paper */
        const bobY = e.kind === 'question' ? Math.sin(t * 7.5) * st.u * .014 : 0;
        K.element(ctx, e.kind, cx, cy + bobY, size, P.ink, /* ink props; accent is the hero alone */
          { alpha: phase * strength, scale: K.backOut(phase), rotate: (1 - phase) * .25 });
      }
      if (i === current && e.label && phase > .35) { /* one label: current prop */
        ctx.save();
        ctx.font = `700 ${st.u * .03}px Arial, sans-serif`;
        const lw = Math.min(st.mw, ctx.measureText(e.label).width + st.u * .04);
        const lx = Math.max(st.mx, Math.min(w - st.mx - lw, cx - lw / 2));
        const labelSafeBottom = captionTop - (m.note ? st.u * .09 : st.u * .012);
        let ly = SKY[e.kind] ? cy + size * .6 + st.u * .015 : groundY + st.u * .03;
        if ((ly + st.u * .046 - shotCy) * shot + shotCy > labelSafeBottom)
          ly = cy - size * .62 - st.u * .058;
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.strokeStyle = 'rgba(28,26,23,.35)'; ctx.lineWidth = 1.2;
        K.rounded(ctx, lx, ly, lw, st.u * .046, st.u * .01); ctx.fill(); ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(e.label, lx + lw / 2, ly + st.u * .033, lw - st.u * .03);
        ctx.restore();
      }
    });
    /* ground line with numbered ticks, a nod to the hand-chain diagram */
    ctx.save();
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(st.x, groundY); ctx.lineTo(st.x + st.width, groundY); ctx.stroke();
    ctx.fillStyle = P.soft; ctx.font = `600 ${st.u * .024}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    for (let i = 0; i < 6; i++) {
      const tx = st.x + st.width * (.08 + i * .168);
      ctx.strokeStyle = 'rgba(28,26,23,.4)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(tx, groundY); ctx.lineTo(tx, groundY + st.u * .022); ctx.stroke();
      if (bp < .5) ctx.fillText(String(i + 1), tx, groundY + st.u * .062);
    }
    ctx.restore();
    /* the hero, entering with a hop and pointing at the subject the
       narration is on right now */
    const enter = K.easeOut(K.cuePhase(bp, 0, .18));
    const hx = K.lerp(st.x - st.u * .1, heroX, enter);
    const heroH = Math.min(base * (hero.size || 40) / 100 * 1.32,
      groundY - titleY - st.u * .18);
    const propQ = current !== heroIdx ? propXByIndex.get(current) : null;
    const target = propQ
      ? [propQ.cx - propQ.size * .42, groundY - propQ.size * .45] : null;
    const pointP = K.clamp(K.cuePhase(bp, cues[current] || 0, .2));
    const [headX, headY] = stick(ctx, K, hx, groundY, heroH, P.main, t,
      { lean: .3 * pointP, point: pointP, target });
    if (hero.label && current === heroIdx) {
      ctx.save();
      ctx.font = `800 ${st.u * .032}px Arial, sans-serif`;
      const lw = ctx.measureText(hero.label).width + st.u * .04;
      const lx = headX - heroH * .42, ly = headY - heroH * .13;
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.strokeStyle = P.main; ctx.lineWidth = 1.6;
      K.rounded(ctx, lx - lw / 2, ly, lw, st.u * .048, st.u * .01); ctx.fill(); ctx.stroke();
      ctx.fillStyle = P.main; ctx.textAlign = 'center';
      ctx.fillText(hero.label, lx, ly + st.u * .034);
      ctx.restore();
    }
    /* exclamation pops over the hero's head late — the punchline beat */
    const pop = K.clamp(K.cuePhase(bp, .82, .14));
    if (pop > 0) {
      ctx.save();
      ctx.translate(headX + heroH * .24, headY - heroH * .3);
      ctx.scale(K.backOut(pop), K.backOut(pop)); ctx.rotate(.18);
      ctx.fillStyle = P.main; ctx.textAlign = 'center';
      ctx.font = `900 ${st.u * .085}px Arial, sans-serif`;
      ctx.fillText('!', 0, 0);
      ctx.restore();
    }
    ctx.restore(); /* shot transform */
    ctx.fillStyle = P.paper; /* calm band behind the burned captions */
    ctx.fillRect(0, captionTop, w, h - captionTop);
    const noteP = K.easeOut(K.cuePhase(bp, .55, .3));
    if (m.note && noteP > 0) {
      ctx.save(); ctx.globalAlpha = noteP;
      ctx.font = `700 ${st.u * .034}px Arial, sans-serif`;
      const nw = Math.min(st.mw, ctx.measureText(m.note).width + st.u * .05);
      const ny = noteY;
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.strokeStyle = 'rgba(28,26,23,.35)'; ctx.lineWidth = 1.2;
      K.rounded(ctx, st.mx, ny - st.u * .037, nw, st.u * .056, st.u * .012); ctx.fill(); ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.fillText(m.note, st.mx + st.u * .025, ny, nw - st.u * .04);
      ctx.restore();
    }
    K.grain(ctx, w, h, .35, 163);
  }});
})();
