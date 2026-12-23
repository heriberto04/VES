/* Marker on paper: white sheet, black fat-marker hand lettering and
   line drawing, one saturated accent, squeak-fast reveals. */
(() => {
  const P = { paper: '#fcfcfa', ink: '#16161a', main: '#16161a', accent: '#e63329', soft: '#f5b301' };
  VES.registerStyle('lemo:marker-paper', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    /* barely-there paper fibres */
    K.grain(ctx, w, h, .35, 9);
    /* hand-lettered title, marker underline drawn in */
    ctx.save();
    ctx.font = `italic 800 ${st.u * .058}px "Segoe Print","Comic Sans MS",cursive`;
    const lines = K.wrap(ctx, scene.title, st.mw * .88, 2);
    let lastW = 0, lastY = st.titleY;
    lines.forEach((line, i) => {
      lastY = st.titleY + i * st.u * .07;
      lastW = ctx.measureText(line).width;
      ctx.fillStyle = P.ink; ctx.fillText(line, st.mx, lastY);
    });
    const uw = K.easeOut(K.clamp((rp - .08) / .3));
    ctx.strokeStyle = P.ink; ctx.lineCap = 'round';
    ctx.lineWidth = st.u * .011;
    ctx.beginPath();
    const uy = lastY + st.u * .022;
    ctx.moveTo(st.mx, uy);
    ctx.quadraticCurveTo(st.mx + lastW * .5 * uw, uy + st.u * .008,
      st.mx + Math.min(lastW, st.mw) * uw, uy - st.u * .004);
    ctx.stroke();
    ctx.restore();
    /* circled info mark, top right, like a margin doodle */
    ctx.save(); ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .005;
    ctx.beginPath(); ctx.arc(w - st.mx, st.titleY - st.u * .02, st.u * .026, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = P.ink; ctx.textAlign = 'center';
    ctx.font = `italic 800 ${st.u * .034}px "Segoe Print",cursive`;
    ctx.fillText('i', w - st.mx, st.titleY - st.u * .008);
    ctx.restore();
    /* ground line the drawing stands on, sketched with a wobble */
    const boost = st.vertical ? 1.22 : 1.65;
    const base0 = Math.min(st.width, st.height) * boost;
    const gy = st.y + st.height * .94;
    const first = (m.elements || [])[0];
    const bottomFrac = first && ['car', 'truck', 'train'].includes(first.kind) ? .31 : .5;
    const shiftY = first ? gy - (st.y + first.at[1] / 100 * st.height +
      bottomFrac * base0 * (first.size || 26) / 100) : 0;
    ctx.save(); ctx.strokeStyle = P.ink; ctx.lineCap = 'round';
    ctx.lineWidth = st.u * .007;
    ctx.beginPath();
    const gw = K.easeOut(K.clamp(rp / .65));
    for (let i = 0; i <= 40; i++) {
      const fx = i / 40, x = st.x + fx * st.width * gw;
      const y = gy + Math.sin(fx * 22) * st.u * .0035;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    /* hatch ticks under the ground line */
    ctx.lineWidth = st.u * .0035;
    ctx.globalAlpha = .55;
    for (let i = 0; i < 26; i++) {
      const x = st.x + (i / 26) * st.width;
      if (x > st.x + st.width * gw) break;
      ctx.beginPath(); ctx.moveTo(x, gy + st.u * .005);
      ctx.lineTo(x - st.u * .01, gy + st.u * .018); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    /* elements: white fill, thick black marker contour, accent pops.
       Squeak reveal = quick squash-and-settle in speaking order. */
    const base = base0;
    /* separate overlapping motifs so labels stay readable */
    const placed = (m.elements || []).map((item, i) => ({
      x: st.x + item.at[0] / 100 * st.width,
      y: st.y + item.at[1] / 100 * st.height + shiftY * (i === 0 ? 1 : .72),
      r: base * (item.size || 26) / 100 * .5,
    }));
    for (let iter = 0; iter < 20; iter++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i], b = placed[j];
        const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || .001;
        const min = (a.r + b.r) * .9;
        if (dist < min) {
          const push = Math.min((min - dist) / 2, st.u * .05);
          a.x -= dx / dist * push; a.y -= dy / dist * push;
          b.x += dx / dist * push; b.y += dy / dist * push;
          moved = true;
        }
      }
      if (!moved) break;
    }
    (m.elements || []).forEach((item, i) => {
      const phase = K.stagger(rp, i, .16, .5);
      if (phase <= 0) return;
      const x = placed[i].x, y = placed[i].y;
      const size = base * (item.size || 26) / 100;
      const pop = K.backOut(K.easeOut(phase));
      const fill = P[item.tone] || P.ink;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(pop, pop * (1 - Math.sin(K.clamp(phase) * Math.PI) * .12));
      ctx.translate(-x, -y);
      K.element(ctx, item.kind, x, y, size, fill,
        { alpha: Math.min(1, phase * 2), outline: P.ink, outlineWidth: .085 });
      ctx.restore();
      /* marker streaks across coloured fills */
      if (item.tone !== 'main' && phase > .6) {
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.35)';
        ctx.lineWidth = st.u * .006; ctx.lineCap = 'round';
        for (let sLine = -1; sLine <= 1; sLine++) {
          ctx.beginPath();
          ctx.moveTo(x - size * .3, y + sLine * size * .18);
          ctx.lineTo(x + size * .28, y + sLine * size * .18 - size * .05);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (phase > .85 && item.label) {
        ctx.save(); ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.font = `italic 700 ${st.u * .03}px "Segoe Print","Comic Sans MS",cursive`;
        let ly = i === 0 ? y - size * .52 : item.kind === 'bolt' ? y - size * .58 : y + size * .62 + st.u * .032;
        if (ly > gy - st.u * .015) ly = y - size * .56; /* keep off the ground line */
        ctx.lineWidth = st.u * .008; ctx.strokeStyle = P.paper; ctx.lineJoin = 'round';
        ctx.strokeText(item.label, x, ly);
        ctx.fillText(item.label, x, ly);
        ctx.restore();
      }
    });
    /* a fat marker resting at the top-right margin */
    ctx.save();
    ctx.translate(w - st.u * .045, gy - st.u * .098 + Math.sin(t * 1.5) * st.u * .004); ctx.rotate(.62 + Math.sin(t * 1.5) * .03); ctx.scale(.8, .8); /* marker idle */
    ctx.fillStyle = P.accent;
    K.rounded(ctx, -st.u * .02, -st.u * .11, st.u * .04, st.u * .17, st.u * .012); ctx.fill();
    ctx.fillStyle = P.ink;
    ctx.beginPath();
    ctx.moveTo(-st.u * .02, st.u * .06); ctx.lineTo(st.u * .02, st.u * .06);
    ctx.lineTo(0, st.u * .115); ctx.closePath(); ctx.fill();
    ctx.restore();
    K.note(ctx, st, m.note, P.ink,
      { font: '"Segoe Print","Comic Sans MS",cursive', weight: 600, align: 'center' });
    /* continuous motion: slow light sweep across the stage */
    ctx.save(); ctx.beginPath(); ctx.rect(st.x, st.y, st.width, st.height); ctx.clip();
    const sweepX = st.x + (((t * .07) % 1.4) - .2) * st.width;
    const sweepG = ctx.createLinearGradient(sweepX - st.u * .16, 0, sweepX + st.u * .16, 0);
    sweepG.addColorStop(0, 'rgba(0,0,0,0)'); sweepG.addColorStop(.5, 'rgba(255,240,180,.13)');
    sweepG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sweepG;
    ctx.fillRect(st.x, st.y, st.width, st.height);
    ctx.restore();
  }});
})();
