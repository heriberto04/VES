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
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    /* title with the last word in red, like the reference */
    ctx.save();
    ctx.font = `800 ${st.u * .056}px Arial, sans-serif`;
    const lines = K.wrap(ctx, scene.title, st.mw * .94, 2);
    lines.forEach((line, i) => {
      const y = st.titleY + i * st.u * .07;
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
    const groundY = st.y + st.height * .92;
    const items = m.elements || [];
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.28 : 1.6);
    const heroIdx = items.findIndex(e => e.kind === 'person');
    const hero = heroIdx >= 0 ? items[heroIdx] : { at: [26, 58], size: 40, tone: 'main' };
    const heroX = st.x + hero.at[0] / 100 * st.width;
    /* props first, staggered pops; person elements become stick figures */
    items.forEach((e, i) => {
      if (i === heroIdx) return;
      const phase = K.easeOut(K.stagger(rp, i));
      if (phase <= 0) return;
      const size = base * (e.size || 28) / 100;
      let cx = st.x + e.at[0] / 100 * st.width;
      /* grounded props keep clear of the hero's stride */
      if (e.at[0] > hero.at[0])
        cx = Math.min(w - size * .48, Math.max(cx, heroX + size * .62 + st.u * .1));
      const SKY = {question:1, sun:1, moon:1, star:1, music:1, heart:1, bolt:1, cloud:1, bird:1};
      const FOOT = {gear:.525, house:.45, tree:.5, building:.5, castle:.475, car:.36, train:.455, truck:.36, mountain:.425, door:.475, chair:.48, flag:.5, pin:.5, bridge:.5, island:.475, volcano:.45, target:.475, trophy:.385, book:.4, document:.46, screen:.44, phone:.475, clock:.46, bulb:.39, flask:.4, camera:.375, key:.25, lock:.41, shield:.5, eye:.475, speech:.475, arrow:.34, chart:.47, check:.31, cross:.325, flower:.5, leaf:.425, drop:.44, planet:.31, satellite:.5, atom:.475, fish:.275, train2:.455};
      const cy = SKY[e.kind] ? st.y + e.at[1] / 100 * st.height
        : groundY - size * (FOOT[e.kind] == null ? .45 : FOOT[e.kind]);
      if (e.kind === 'person' || e.kind === 'crowd') {
        const n = e.kind === 'crowd' ? 3 : 1;
        for (let k = 0; k < n; k++)
          stick(ctx, K, cx + (k - (n - 1) / 2) * size * .55, groundY, size * .95,
            P.ink, t + k * .13, { point: .2 });
      } else {
        if (!SKY[e.kind]) {
          ctx.fillStyle = 'rgba(28,26,23,.14)';
          ctx.beginPath();
          ctx.ellipse(cx, groundY + st.u * .012, size * .4, size * .055, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        const bobY = e.kind === 'question' ? Math.sin(t * 7.5) * st.u * .014 : 0;
        K.element(ctx, e.kind, cx, cy + bobY, size, P[e.tone] || P.accent,
          { alpha: phase, scale: K.backOut(phase), rotate: (1 - phase) * .25 });
      }
      if (e.label && phase > .85) {
        ctx.save();
        ctx.font = `700 ${st.u * .03}px Arial, sans-serif`;
        const lw = ctx.measureText(e.label).width + st.u * .04;
        const ly = SKY[e.kind] ? cy + size * .6 + st.u * .015 : groundY + st.u * .03;
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.strokeStyle = 'rgba(28,26,23,.35)'; ctx.lineWidth = 1.2;
        K.rounded(ctx, cx - lw / 2, ly, lw, st.u * .046, st.u * .01); ctx.fill(); ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(e.label, cx, ly + st.u * .033);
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
      ctx.fillText(String(i + 1), tx, groundY + st.u * .062);
    }
    ctx.restore();
    /* the hero, entering with a hop and pointing at the problem */
    const enter = K.easeOut(K.clamp(rp / .3));
    const hx = K.lerp(st.x - st.u * .1, heroX, enter);
    const heroH = base * (hero.size || 40) / 100 * 1.32;
    const prop = items.find((e, i) => i !== heroIdx && e.kind !== 'question');
    const propSize = prop ? base * (prop.size || 28) / 100 : 0;
    const propX = prop ? Math.min(w - propSize * .48,
      Math.max(st.x + prop.at[0] / 100 * st.width, heroX + propSize * .62 + st.u * .1)) : 0;
    const target = prop ? [propX - propSize * .42, groundY - propSize * .45] : null;
    const [headX, headY] = stick(ctx, K, hx, groundY, heroH, P.main, t,
      { lean: .3 * K.clamp((rp - .3) / .3), point: K.clamp((rp - .3) / .3), target });
    if (hero.label) {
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
    const pop = K.clamp((rp - .68) / .18);
    if (pop > 0) {
      ctx.save();
      ctx.translate(headX + heroH * .24, headY - heroH * .3);
      ctx.scale(K.backOut(pop), K.backOut(pop)); ctx.rotate(.18);
      ctx.fillStyle = P.main; ctx.textAlign = 'center';
      ctx.font = `900 ${st.u * .085}px Arial, sans-serif`;
      ctx.fillText('!', 0, 0);
      ctx.restore();
    }
    if (m.note) {
      ctx.save();
      ctx.font = `700 ${st.u * .034}px Arial, sans-serif`;
      const nw = Math.min(st.mw, ctx.measureText(m.note).width + st.u * .05);
      const ny = Math.min(st.noteY, groundY + st.u * .13);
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
