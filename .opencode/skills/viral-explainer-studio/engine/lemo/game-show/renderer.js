/* Rhythm game show: candy sunburst set, beat-locked mascot bounces,
   falling note lanes and a judgement word on the hit. */
(() => {
  const P = { ink: '#26221f', main: '#ff5d8f', accent: '#ffb703', soft: '#4cc9f0', deep: '#7209b7' };
  /* Contestant mid-dance: one arm up, one out, stepping legs, face.
     Feet at feetY, height = size, bounces with `bounce`. */
  function contestant(ctx, cx, feetY, size, color, t, bounce) {
    const s = size / 2;
    const step = Math.sin(t * 12.56) * .14;
    ctx.save(); ctx.translate(cx, feetY - bounce); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .2; /* legs with knees */
    for (const side of [-1, 1]) {
      const swing = side * step;
      ctx.beginPath();
      ctx.moveTo(side * s * .13, -s * .78);
      ctx.lineTo(side * s * .3 + swing * s, -s * .42);
      ctx.lineTo(side * s * .34 + swing * s * 1.6, -s * .09);
      ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .05;
      ctx.beginPath();
      ctx.ellipse(side * s * .4 + swing * s * 1.6, -s * .055, s * .21, s * .09, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.lineWidth = s * .2;
    }
    ctx.fillStyle = color; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .07;
    ctx.beginPath(); /* jacket torso */
    ctx.moveTo(-s * .42, -s * 1.5); ctx.lineTo(s * .42, -s * 1.5);
    ctx.lineTo(s * .32, -s * .7); ctx.lineTo(-s * .32, -s * .7);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; /* shirt V + bow tie */
    ctx.beginPath();
    ctx.moveTo(-s * .2, -s * 1.5); ctx.lineTo(s * .2, -s * 1.5); ctx.lineTo(0, -s * .95);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.deep;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.42); ctx.lineTo(-s * .2, -s * 1.54); ctx.lineTo(-s * .2, -s * 1.3);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.42); ctx.lineTo(s * .2, -s * 1.54); ctx.lineTo(s * .2, -s * 1.3);
    ctx.closePath(); ctx.fill();
    const wave = Math.sin(t * 12.56) * s * .08;
    ctx.strokeStyle = color; ctx.lineWidth = s * .19;
    ctx.beginPath(); /* right arm up, waving */
    ctx.moveTo(s * .38, -s * 1.42);
    ctx.lineTo(s * .68, -s * 1.7 + wave);
    ctx.lineTo(s * .58, -s * 2.08 + wave);
    ctx.stroke();
    ctx.beginPath(); /* left arm out to the side */
    ctx.moveTo(-s * .38, -s * 1.42);
    ctx.lineTo(-s * .72, -s * 1.22 - wave);
    ctx.lineTo(-s * .88, -s * 1.44 - wave);
    ctx.stroke();
    ctx.fillStyle = '#f2c49b'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .05;
    for (const [hx, hy] of [[.58, -2.12], [-.9, -1.48]]) {
      ctx.beginPath(); ctx.arc(hx * s, hy * s + (hx > 0 ? wave : -wave), s * .13, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#f2c49b'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .06;
    ctx.beginPath(); ctx.arc(0, -s * 1.82, s * .32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2a1a'; /* hair sweep */
    ctx.beginPath(); ctx.arc(0, -s * 1.94, s * .32, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(s * .1, -s * 2.02, -s * .31, -s * 1.94); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.ink; /* eyes + grin */
    ctx.beginPath(); ctx.arc(-s * .12, -s * 1.82, s * .045, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * .12, -s * 1.82, s * .045, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .055;
    ctx.beginPath(); ctx.arc(0, -s * 1.7, s * .16, Math.PI * .15, Math.PI * .85); ctx.stroke();
    ctx.restore();
  }
  function starPiece(ctx, cx, cy, size, color, t) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(t * 6.28) * .1); ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * .52 : s;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .09; ctx.stroke();
    ctx.fillStyle = P.ink;
    ctx.beginPath(); ctx.arc(-s * .17, -s * .02, s * .06, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * .17, -s * .02, s * .06, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .06; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, s * .1, s * .18, Math.PI * .15, Math.PI * .85); ctx.stroke();
    ctx.restore();
  }
  function notePiece(ctx, cx, cy, size, color, t) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy + Math.sin(t * 6.28) * s * .08);
    ctx.rotate(Math.sin(t * 3.14) * .07); ctx.lineJoin = 'round';
    ctx.fillStyle = color; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .08;
    ctx.beginPath(); /* beam */
    ctx.moveTo(-s * .28, -s * .95); ctx.lineTo(s * .78, -s * 1.08);
    ctx.lineTo(s * .78, -s * .68); ctx.lineTo(-s * .28, -s * .55);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillRect(-s * .28, -s * .95, s * .16, s * 1.5); ctx.strokeRect(-s * .28, -s * .95, s * .16, s * 1.5);
    ctx.fillRect(s * .62, -s * 1.08, s * .16, s * 1.5); ctx.strokeRect(s * .62, -s * 1.08, s * .16, s * 1.5);
    for (const [nx, ny] of [[-.42, .62], [.48, .48]]) { /* note heads */
      ctx.beginPath(); ctx.ellipse(nx * s, ny * s, s * .36, s * .27, -.35, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.ellipse((nx - .1) * s, (ny - .08) * s, s * .13, s * .07, -.35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color;
    }
    ctx.restore();
  }
  VES.registerStyle('lemo:game-show', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    /* rotating sunburst */
    ctx.fillStyle = '#fff3d6'; ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, st.y + st.height * .52);
    ctx.rotate(t * .12);
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,183,3,.26)' : 'rgba(255,93,143,.15)';
      ctx.beginPath(); ctx.moveTo(0, 0);
      const a = i * Math.PI / 12;
      ctx.arc(0, 0, Math.max(w, h), a, a + Math.PI / 12);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* stage floor stripes */
    const floorY = h * (st.vertical ? .68 : .76);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? P.main : P.accent;
      ctx.fillRect(i * w / 10, floorY, w / 10, st.u * .05);
    }
    /* note lanes on the right of the stage */
    const lanes = 4, laneW = st.u * (st.vertical ? .084 : .096);
    const laneX = st.x + st.width - lanes * laneW - st.u * .02;
    const laneTop = h * (st.vertical ? .17 : .2), laneH = floorY - laneTop;
    const hitY = laneTop + laneH * .86;
    ctx.fillStyle = 'rgba(38,34,31,.88)';
    K.rounded(ctx, laneX - st.u * .015, laneTop - st.u * .015, lanes * laneW + st.u * .03, laneH + st.u * .03, st.u * .03);
    ctx.fill();
    const laneColors = [P.main, P.accent, P.soft, '#80ed99'];
    for (let lane = 0; lane < lanes; lane++) {
      const cx = laneX + lane * laneW + laneW / 2;
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, laneTop); ctx.lineTo(cx, laneTop + laneH); ctx.stroke();
      /* receptor */
      ctx.strokeStyle = laneColors[lane]; ctx.lineWidth = st.u * .008;
      ctx.beginPath(); ctx.arc(cx, hitY, laneW * .36, 0, Math.PI * 2); ctx.stroke();
      /* falling notes on a fixed tempo grid */
      const notes = (m.notes && m.notes[lane]) || [0, 2, 4, 6].map(k => (k + lane) % 8);
      for (const beat of notes) {
        const pos = ((t * 8 - beat) % 8 + 8) % 8 / 8; /* 0 top -> 1 past hit line */
        const y = laneTop + pos * (hitY - laneTop + laneH * .1);
        if (y > laneTop + laneH) continue;
        const hit = Math.abs(y - hitY) < laneW * .3;
        ctx.fillStyle = laneColors[lane];
        ctx.beginPath(); ctx.arc(cx, y, laneW * (hit ? .42 : .34), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = P.ink; ctx.lineWidth = 3; ctx.stroke();
      }
    }
    /* mascots bounce on the beat (quantized to the tempo grid) */
    const beatPhase = (t * 8) % 1;
    const bounce = Math.abs(Math.sin(beatPhase * Math.PI)) * st.u * .03;
    const castW = laneX - st.x - st.u * .04;
    const castBase = st.u * (st.vertical ? .84 : .82);
    const SKY = {music:1, sun:1, moon:1, question:1, heart:1, bolt:1};
    const placed = (m.elements || []).map((item, i) => {
      const size = castBase * (item.size || 26) / 100 * 1.12;
      let x = st.x + Math.min(item.at[0] / 74, 1) * castW;
      x = Math.max(st.x + size * .5, Math.min(laneX - size * .55, x));
      const sky = SKY[item.kind];
      let cy = sky ? h * (st.vertical ? .3 : .34) + (item.at[1] - 38) / 100 * st.height
                   : floorY - size * .5;
      return { item, i, size, x, cy, sky };
    });
    for (let iter = 0; iter < 16; iter++) { /* keep cast pieces apart */
      let moved = false;
      for (let a = 0; a < placed.length; a++) for (let b = a + 1; b < placed.length; b++) {
        const A = placed[a], B = placed[b];
        const dx = B.x - A.x, dy = B.cy - A.cy;
        const dist = Math.hypot(dx, dy) || .001;
        const min = (A.size + B.size) * .52;
        if (dist < min) {
          const push = Math.min((min - dist) / 2, st.u * .045);
          const ux = dx / dist, uy = dy / dist;
          A.x -= ux * push; B.x += ux * push;
          if (B.sky) B.cy += uy * push;
          if (A.sky) A.cy -= uy * push;
          moved = true;
        }
      }
      for (const p of placed)
        p.x = Math.max(st.x + p.size * .5, Math.min(laneX - p.size * .55, p.x));
      if (!moved) break;
    }
    for (const { item, i, size, x, cy, sky } of placed) {
      const phase = K.easeOut(K.stagger(rp, i, .09, .45));
      if (phase <= 0) continue;
      const pop = Math.max(.05, K.backOut(phase));
      const color = P[item.tone] || P.main;
      if (!sky) { /* podium disc + contact shadow */
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath(); ctx.ellipse(x, floorY + st.u * .012, size * .52, size * .11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .004; ctx.stroke();
      }
      ctx.save(); ctx.globalAlpha = phase;
      if (item.kind === 'person') contestant(ctx, x, floorY, size * pop, color, t, bounce);
      else if (item.kind === 'star') starPiece(ctx, x, cy - bounce, size * pop, color, t);
      else if (item.kind === 'music') notePiece(ctx, x, cy - bounce, size * pop, color, t);
      else K.element(ctx, item.kind, x, cy - bounce, size, color,
        { alpha: 1, scale: pop, outline: P.ink, outlineWidth: .09 });
      ctx.restore();
      if (phase > .85 && item.label) {
        ctx.save(); ctx.font = `800 ${st.u * .028}px sans-serif`;
        const lw = ctx.measureText(item.label).width + st.u * .04;
        const ly = sky ? cy + size * .58 : floorY + st.u * .055;
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .0035;
        K.rounded(ctx, x - lw / 2, ly, lw, st.u * .046, st.u * .01); ctx.fill(); ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(item.label, x, ly + st.u * .033);
        ctx.restore();
      }
    }
    /* telop title with thick outline */
    ctx.save();
    ctx.font = `900 ${st.u * .06}px sans-serif`;
    ctx.lineJoin = 'round';
    const lines = K.wrap(ctx, scene.title, st.vertical ? st.mw * .66 : st.mw * .6, 2);
    lines.forEach((line, i) => {
      const y = st.titleY + i * st.u * .072;
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .014;
      ctx.strokeText(line, st.mx, y);
      ctx.fillStyle = '#ffffff'; ctx.fillText(line, st.mx, y);
    });
    ctx.restore();
    /* judgement word pops on the final hits */
    const judge = K.clamp((rp - .62) / .14);
    if (judge > 0) {
      ctx.save();
      ctx.translate(st.x + castW * (st.vertical ? .36 : .42), h * (st.vertical ? .235 : .27));
      ctx.rotate(-.06);
      const scale = K.backOut(judge);
      ctx.scale(scale, scale);
      ctx.font = `900 ${st.u * .068}px sans-serif`;
      ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .016;
      const word = (m.judgement || 'PERFECT!').toUpperCase();
      ctx.strokeText(word, 0, 0);
      ctx.fillStyle = P.accent; ctx.fillText(word, 0, 0);
      ctx.restore();
    }
    if (m.note) {
      ctx.save(); ctx.font = `800 ${st.u * .03}px sans-serif`;
      const nw = Math.min(st.mw, ctx.measureText(m.note).width + st.u * .06);
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .0035;
      const ny = h * (st.vertical ? .795 : .885);
      K.rounded(ctx, st.mx, ny - st.u * .036, nw, st.u * .054, st.u * .012);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.fillText(m.note, st.mx + st.u * .03, ny, nw - st.u * .05);
      ctx.restore();
    }
  }});
})();
