/* Crayon world: waxy elements stood up on a paper landscape under a
   scribbled sky. Every fill is hatched, every edge wobbles. */
(() => {
  const P = { ink: '#3a2a1c', main: '#e4572e', accent: '#2e9e5b', soft: '#f2b705', deep: '#2456a6' };
  const SHADE = { main: '#a83a18', accent: '#1c6b3a', soft: '#c78f04', deep: '#173a73' };
  VES.registerStyle('lemo:crayon-world', { draw(ctx, w, h, scene, t) {
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    const rand = K.rng(41);
    /* paper */
    ctx.fillStyle = '#fdf6e0'; ctx.fillRect(0, 0, w, h);
    K.grain(ctx, w, h, .5, 9, '160,120,60');
    const horizon = st.y + st.height * .72;
    /* scribbled sky: short waxy strokes, denser near the top */
    ctx.lineCap = 'round';
    for (let i = 0; i < 520; i++) {
      const y = st.y + st.u * .02 + Math.pow(rand(), 1.4) * (horizon - st.y);
      const x = rand() * w, len = st.u * (.05 + rand() * .12);
      const edgeFade = Math.min(1, (y - st.y) / (st.u * .12))
        * Math.min(1, Math.max(0, (horizon - y) / (st.u * .16)));
      ctx.strokeStyle = `rgba(70,140,220,${(.22 + rand() * .38) * edgeFade})`;
      ctx.lineWidth = st.u * .008;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + (rand() - .5) * st.u * .02); ctx.stroke();
    }
    /* layered paper hills with crayon hatching */
    const hills = [
      ['#b7dd8e', .62, 14], ['#8fce62', .76, 22], ['#5db84a', .92, 30],
    ];
    hills.forEach(([color, frac, seed], hi) => {
      const baseY = st.y + st.height * frac;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += w / 24)
        ctx.lineTo(x, baseY + Math.sin(x / w * 5 + seed) * st.u * .035);
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      const r2 = K.rng(seed * 7);
      ctx.strokeStyle = 'rgba(30,90,30,.28)'; ctx.lineWidth = st.u * .006;
      for (let i = 0; i < 200; i++) {
        const x = r2() * w, y = baseY + st.u * .02 + r2() * (h - baseY) * .55;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.lineTo(x + st.u * (.04 + r2() * .07), y - st.u * .012); ctx.stroke();
      }
      void hi;
    });
    /* title in crayon, with a scribbled underline */
    K.title(ctx, st, scene.title, P.ink, { weight: 800, size: .052, font: '"Comic Sans MS","Chalkboard SE",cursive' });
    const uw = st.u * .34 * K.easeOut(K.clamp(t / .4));
    ctx.strokeStyle = P.main; ctx.lineWidth = st.u * .011;
    ctx.beginPath();
    for (let x = 0; x <= uw; x += 6)
      ctx.lineTo(st.mx + x, st.titleY + st.u * .038 + Math.sin(x * .35) * 2);
    ctx.stroke();
    /* waxy standing elements: extruded shade, body, wax speckle, shadow */
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.12 : 1.5);
    const fenceY = st.y + st.height * .99;
    /* hand-drawn sun and volcano: the kit sun's outline pass turns its
       rays into diamonds, and its volcano smoke is two red cherries */
    const crayonSun = (x, y, size, alpha, wob) => {
      const s2 = size / 2;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(wob);
      ctx.fillStyle = P.soft; ctx.strokeStyle = 'rgba(58,42,28,.55)';
      ctx.lineWidth = Math.max(1.6, s2 * .05); ctx.lineJoin = 'round';
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + .2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - .16) * s2 * .58, Math.sin(a - .16) * s2 * .58);
        ctx.lineTo(Math.cos(a) * s2 * 1.02, Math.sin(a) * s2 * 1.02);
        ctx.lineTo(Math.cos(a + .16) * s2 * .58, Math.sin(a + .16) * s2 * .58);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, s2 * .6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(199,143,4,.7)'; ctx.lineWidth = Math.max(1.4, s2 * .045);
      ctx.beginPath(); ctx.arc(0, 0, s2 * .42, .4, Math.PI * 1.3); ctx.stroke();
      ctx.restore();
    };
    const crayonVolcano = (x, y, size, alpha, wob) => {
      const s2 = size / 2, baseY = y + s2 * .92;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(wob);
      /* grey smoke puffs drifting off the crater */
      ctx.fillStyle = 'rgba(120,116,110,.85)';
      for (const [dx, dy, r] of [[.06, -1.02, .2], [.3, -1.18, .26], [.58, -1.3, .2]]) {
        ctx.beginPath(); ctx.arc(dx * s2, dy * s2, r * s2, 0, Math.PI * 2); ctx.fill();
      }
      /* cone with a flattened crater rim */
      ctx.fillStyle = P.main; ctx.strokeStyle = 'rgba(58,42,28,.55)';
      ctx.lineWidth = Math.max(1.6, s2 * .045); ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-s2 * 1.02, s2 * .92); ctx.lineTo(-s2 * .3, -s2 * .72);
      ctx.lineTo(s2 * .3, -s2 * .72); ctx.lineTo(s2 * 1.02, s2 * .92);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      /* shaded right flank + lava streak from the crater */
      ctx.fillStyle = SHADE.main;
      ctx.beginPath();
      ctx.moveTo(s2 * .08, -s2 * .72); ctx.lineTo(s2 * .3, -s2 * .72);
      ctx.lineTo(s2 * 1.02, s2 * .92); ctx.lineTo(s2 * .34, s2 * .92);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2b705';
      ctx.beginPath();
      ctx.moveTo(-s2 * .16, -s2 * .72); ctx.lineTo(s2 * .16, -s2 * .72);
      ctx.lineTo(s2 * .05, -s2 * .1); ctx.lineTo(s2 * .2, s2 * .34);
      ctx.lineTo(s2 * .02, s2 * .3); ctx.lineTo(-s2 * .1, -s2 * .12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7a2c12';
      ctx.beginPath(); ctx.ellipse(0, -s2 * .72, s2 * .3, s2 * .09, 0, 0, Math.PI * 2); ctx.fill();
      void baseY;
      ctx.restore();
    };
    (m.elements || []).forEach((item, i) => {
      const phase = K.easeOut(K.stagger(t, i, .11, .42));
      if (phase <= 0) return;
      const x = st.x + item.at[0] / 100 * st.width;
      const y = st.y + item.at[1] / 100 * st.height + (1 - phase) * st.u * .05;
      const size = base * (item.size || 26) / 100;
      const wob = Math.sin(t * 6.28 + i * 2.1) * .018 * phase;
      const skyKind = ['sun', 'moon', 'cloud', 'star', 'planet', 'bird', 'plane'].includes(item.kind);
      if (!skyKind) { ctx.save(); ctx.globalAlpha = .3 * phase; ctx.fillStyle = '#2c5a24';
      ctx.beginPath(); ctx.ellipse(x + size * .06, y + size * .5, size * .44, size * .085, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore(); }
      const tone = P[item.tone] || P.main;
      if (item.kind === 'sun') crayonSun(x, y, size, phase, wob);
      else if (item.kind === 'volcano') crayonVolcano(x, y, size, phase, wob);
      else {
        /* two-step paper extrusion, tight enough to read as thickness */
        for (let d = 2; d >= 1; d--)
          K.element(ctx, item.kind, x + d * st.u * .004, y + d * st.u * .005, size,
            SHADE[item.tone] || '#888', { alpha: phase, scale: K.backOut(phase), rotate: wob });
        K.element(ctx, item.kind, x, y, size, tone,
          { alpha: phase, scale: K.backOut(phase), rotate: wob, outline: 'rgba(58,42,28,.55)', outlineWidth: .04 });
      }
      /* wax flecks kept on the body, not snowing around it */
      const r3 = K.rng(100 + i * 17);
      ctx.save(); ctx.globalAlpha = .35 * phase; ctx.fillStyle = '#ffffff';
      for (let sIdx = 0; sIdx < 16; sIdx++) {
        const a = r3() * Math.PI * 2, rr = Math.sqrt(r3()) * size * .34;
        ctx.fillRect(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 2.4, 1.6);
      }
      ctx.restore();
      if (phase > .85 && item.label) {
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.font = `700 ${st.u * .03}px "Comic Sans MS","Chalkboard SE",cursive`;
        const ly = Math.min(y + size * .62 + st.u * .045, fenceY - st.u * .058);
        const lw = ctx.measureText(item.label).width + st.u * .05;
        const lx = Math.max(st.x + lw / 2, Math.min(x, st.x + st.width - lw / 2));
        ctx.fillStyle = 'rgba(255,252,240,.94)';
        ctx.fillRect(lx - lw / 2, ly - st.u * .038, lw, st.u * .052);
        ctx.fillStyle = P.ink;
        ctx.fillText(item.label, lx, ly);
        ctx.textAlign = 'left';
      }
    });
    /* crayon fence across the foreground hill */
    /* fence sits on the foreground hill, above the note strip */
    ctx.strokeStyle = 'rgba(110,72,40,.85)'; ctx.lineCap = 'round';
    for (const rail of [0, st.u * .045]) {
      ctx.lineWidth = st.u * .009; ctx.beginPath();
      for (let x = 0; x <= w; x += 14)
        ctx.lineTo(x, fenceY + rail + Math.sin(x * .05) * 1.6);
      ctx.stroke();
    }
    ctx.lineWidth = st.u * .011;
    for (let x = st.u * .03; x < w; x += st.u * .075) {
      ctx.beginPath(); ctx.moveTo(x, fenceY - st.u * .035);
      ctx.lineTo(x + (K.hash(x) - .5) * 4, fenceY + st.u * .07); ctx.stroke();
    }
    /* note on a torn paper strip */
    if (m.note) {
      ctx.save(); ctx.translate(st.mx, st.noteY - st.u * .012); ctx.rotate(-.006);
      ctx.fillStyle = 'rgba(255,252,240,.97)';
      ctx.fillRect(-st.u * .02, -st.u * .045, st.mw * .92, st.u * .085);
      ctx.strokeStyle = 'rgba(58,42,28,.35)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(-st.u * .02, -st.u * .045, st.mw * .92, st.u * .085);
      ctx.restore();
    }
    K.note(ctx, st, m.note, P.ink, { font: '"Comic Sans MS","Chalkboard SE",cursive', size: .032 });
  }});
})();
