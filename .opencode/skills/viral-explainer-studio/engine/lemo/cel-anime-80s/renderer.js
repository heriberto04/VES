/* 80s cel anime / city-pop frame: indigo night, neon-glow title,
   airbrushed sky, skyline silhouette, speed lines, bold cel elements. */
(() => {
  const P = { ink: '#160a2e', main: '#ff5d73', accent: '#ffd166', soft: '#7ee0ff', deep: '#5a3fd4' };
  /* Cel rocket: tapered hull, swept fins joined to the body, rimmed
     porthole, hard shadow band, held-frame exhaust flame.
     Origin centre, nose at -size/2, flame below +size/2. */
  function rocket(ctx, cx, cy, size, color, held) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy);
    ctx.lineJoin = 'round';
    const flick = .85 + .3 * Math.abs(Math.sin(held * 25));
    ctx.fillStyle = '#ffb347'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .07;
    ctx.beginPath(); /* outer flame, rooted in the nozzle */
    ctx.moveTo(-s * .2, s * .62);
    ctx.quadraticCurveTo(-s * .12, s * .95, 0, s * (0.95 + .35 * flick));
    ctx.quadraticCurveTo(s * .12, s * .95, s * .2, s * .62);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(-s * .1, s * .64);
    ctx.quadraticCurveTo(0, s * (0.8 + .25 * flick), s * .1, s * .64);
    ctx.closePath(); ctx.fill();
    for (const side of [-1, 1]) { /* swept fins, root buried in hull */
      ctx.fillStyle = '#e83e5f'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .07;
      ctx.beginPath();
      ctx.moveTo(side * s * .3, s * .05);
      ctx.quadraticCurveTo(side * s * .78, s * .42, side * s * .82, s * .78);
      ctx.lineTo(side * s * .34, s * .68);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = color; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .075;
    ctx.beginPath(); /* hull: pointed nose, parallel midsection */
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * .34, -s * .72, s * .42, -s * .3, s * .42, s * .2);
    ctx.lineTo(s * .36, s * .66); ctx.lineTo(-s * .36, s * .66); ctx.lineTo(-s * .42, s * .2);
    ctx.bezierCurveTo(-s * .42, -s * .3, -s * .34, -s * .72, 0, -s);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.clip(); /* one hard cel shadow band, right side */
    ctx.fillStyle = 'rgba(90,20,80,.35)';
    ctx.fillRect(s * .14, -s, s * .3, s * 1.7);
    ctx.fillStyle = 'rgba(255,255,255,.5)'; /* rim light, left edge */
    ctx.fillRect(-s * .42, -s, s * .09, s * 1.7);
    ctx.restore();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .06; /* nose band */
    ctx.beginPath(); ctx.moveTo(-s * .3, -s * .52);
    ctx.quadraticCurveTo(0, -s * .42, s * .3, -s * .52); ctx.stroke();
    ctx.fillStyle = '#ffd166'; /* porthole rim + glass + glint */
    ctx.beginPath(); ctx.arc(0, -s * .08, s * .21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#274b8f';
    ctx.beginPath(); ctx.arc(0, -s * .08, s * .145, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.ellipse(-s * .05, -s * .14, s * .05, s * .03, -.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.ink; /* nozzle */
    ctx.beginPath();
    ctx.moveTo(-s * .24, s * .66); ctx.lineTo(s * .24, s * .66);
    ctx.lineTo(s * .18, s * .8); ctx.lineTo(-s * .18, s * .8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  /* Ringed planet: sphere with cel bands, ring split behind/in front. */
  function planet(ctx, cx, cy, size, color) {
    const s = size / 2, r = s * .58;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-.28);
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .16;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 1.02, s * .3, 0, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = s * .1;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 1.02, s * .3, 0, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = color; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .07;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(190,90,20,.45)';
    ctx.fillRect(-r, -r * .45, r * 2, r * .3);
    ctx.fillRect(-r, r * .25, r * 2, r * .26);
    ctx.fillStyle = 'rgba(90,40,120,.35)';
    ctx.fillRect(r * .35, -r, r * .7, r * 2);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.ellipse(-r * .42, -r * .48, r * .3, r * .16, -.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .16;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 1.02, s * .3, 0, 0, Math.PI); ctx.stroke();
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = s * .1;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 1.02, s * .3, 0, 0, Math.PI); ctx.stroke();
    ctx.restore();
  }
  VES.registerStyle('lemo:cel-anime-80s', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress; reveals key off each
       element's narration cue, t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* cartoon staging: protagonist + narration subject + nearest
       context, capped; older props leave the shot. Title below the top
       player chrome, cast/labels/note above the burned-caption box
       (top ~.702h vertical, ~.833h horizontal), calm band behind it. */
    const captionTop = h * (st.vertical ? .695 : .825);
    const titleY = st.vertical ? Math.max(st.titleY, h * .165) : st.titleY;
    const noteY = Math.min(st.noteY, captionTop - st.u * .028);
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
    const shot = SHOTS[Math.max(0, current - 1) % 3] +
      (SHOTS[current % 3] - SHOTS[Math.max(0, current - 1) % 3]) * shotBlend;
    /* airbrushed dusk gradient */
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#12082e'); g.addColorStop(.42, '#3b1d6e');
    g.addColorStop(.68, '#8e2a72'); g.addColorStop(.86, '#e85d75'); g.addColorStop(1, '#2a1052');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    /* stars + big low moon */
    const rand = K.rng(87);
    for (let i = 0; i < 40; i++) {
      const sx = rand() * w, sy = rand() * h * .62;
      ctx.globalAlpha = .25 + .75 * Math.abs(Math.sin(t * 3 + i));
      ctx.fillStyle = i % 5 ? '#fff' : P.soft;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    const moonX = w * .87, moonY = h * (st.vertical ? .215 : .17), moonR = st.u * .062;
    ctx.save();
    ctx.shadowColor = '#ffd9ec'; ctx.shadowBlur = st.u * .06;
    ctx.fillStyle = '#ffeef7';
    ctx.beginPath(); ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(232,93,117,.35)';
    ctx.beginPath(); ctx.arc(moonX - moonR * .3, moonY + moonR * .2, moonR * .18, 0, Math.PI * 2); ctx.fill();
    /* airbrush cloud bands */
    for (let i = 0; i < 3; i++) {
      const cy = st.y + st.height * (.14 + i * .2);
      const cx = ((i * .37 + t * .015) % 1.3 - .15) * w;
      ctx.fillStyle = i % 2 ? 'rgba(255,150,190,.16)' : 'rgba(126,224,255,.13)';
      for (const [dx, dy, r] of [[0, 0, .16], [.13, .015, .11], [-.13, .02, .1]]) {
        ctx.beginPath();
        ctx.ellipse(cx + dx * w, cy + dy * h, r * w, st.u * .026, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    /* speed lines streaking past */
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const ly = st.y + K.hash(i * 3.7) * st.height * .8;
      const speed = .5 + K.hash(i * 9.1) * .8;
      const lx = w - ((t * speed + K.hash(i * 5.3)) % 1.25) * w * 1.25;
      const len = st.u * (.1 + K.hash(i) * .22);
      ctx.strokeStyle = i % 3 ? 'rgba(255,255,255,.5)' : 'rgba(126,224,255,.65)';
      ctx.lineWidth = st.u * .004;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + len, ly); ctx.stroke();
    }
    ctx.restore();
    /* cel elements: bold outline, held-frame bob (on twos). Capped cast
       staged in the sky band, separated, inside the safe box even at the
       closest shot scale. */
    const held = Math.floor(t * 12) / 12;
    const base = Math.min(st.width, st.height);
    const skyY = Math.min(h * (st.vertical ? .7 : .76), captionTop);
    const shotCx = w / 2, shotCy = h * .45;
    const placed = items.map((it, i) => {
      if (!visible.has(i)) return null;
      const emphasis = i === hero ? 1.16 : i === current ? 1.1 : .86;
      const size = Math.min(
        base * (it.size || 26) / 100 * (st.vertical ? .98 : 1.22) * emphasis,
        st.u * (st.vertical ? .44 : .52));
      const ax = 50 + (it.at[0] - 50) * (st.vertical ? .9 : 1.1);
      const xLo = shotCx + (size * .62 + w * .035 - shotCx) / shot;
      const xHi = shotCx + (w - size * .62 - w * .035 - shotCx) / shot;
      const yLo = shotCy + (titleY + st.u * .1 + size * .55 - shotCy) / shot;
      const yHi = shotCy + (captionTop - size * .68 - shotCy) / shot;
      const cx = Math.max(xLo, Math.min(xHi, st.x + ax / 100 * st.width));
      const authoredY = st.y + it.at[1] * .78 / 100 * st.height;
      const cy = Math.max(yLo, Math.min(yHi, Math.min(authoredY, skyY - size * .62)));
      return { it, i, size, cx, cy, xLo, xHi, yLo, yHi };
    }).filter(Boolean);
    for (let iter = 0; iter < 24; iter++) {
      let moved = false;
      for (let a = 0; a < placed.length; a++) for (let b = a + 1; b < placed.length; b++) {
        const A = placed[a], B = placed[b];
        const dx = B.cx - A.cx, dy = B.cy - A.cy;
        const dist = Math.hypot(dx, dy) || .001;
        const min = (A.size + B.size) * .58;
        if (dist < min) {
          const push = Math.min((min - dist) / 2, st.u * .05);
          A.cx -= dx / dist * push; A.cy -= dy / dist * push;
          B.cx += dx / dist * push; B.cy += dy / dist * push;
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
    const focusX = placed.length
      ? (placed.find(p => p.i === current) || placed[0]).cx : w / 2;
    ctx.translate(shotCx + Math.max(-w * .035, Math.min(w * .035,
      -(focusX - w / 2) * .14)) * shotBlend, shotCy);
    ctx.scale(shot, shot); ctx.translate(-shotCx, -shotCy);
    for (const { it, i, size, cx, cy: placedY } of placed) {
      const cue = i === hero ? Math.min(cues[i], .03) : cues[i];
      const phase = K.easeOut(K.cuePhase(bp, cue, .16));
      if (phase <= 0) continue;
      const strength = (i === hero || i === current) ? 1 : .5;
      const cy = placedY + Math.sin(held * 6.28 + i * 2) * st.u * .008;
      ctx.save(); ctx.globalAlpha = phase * strength;
      const pop = K.backOut(phase);
      if (it.kind === 'rocket') rocket(ctx, cx, cy, size * pop, P[it.tone] || P.main, held);
      else if (it.kind === 'planet') planet(ctx, cx, cy, size * pop, P[it.tone] || P.accent);
      else {
        K.element(ctx, it.kind, cx - size * .03, cy - size * .03, size, P.soft,
          { alpha: .75, scale: pop });
        K.element(ctx, it.kind, cx, cy, size, P[it.tone] || P.main,
          { alpha: 1, scale: pop, outline: P.ink, outlineWidth: .08 });
      }
      ctx.restore();
      /* one label at a time: the subject being named right now */
      if (i === current && phase > .35 && it.label) {
        ctx.save(); ctx.font = `700 ${st.u * .03}px sans-serif`;
        const lw = Math.min(st.mw, ctx.measureText(it.label).width + st.u * .045);
        const lx = Math.max(st.mx, Math.min(w - st.mx - lw, cx - lw / 2));
        const labelSafeBottom = captionTop - (m.note ? st.u * .09 : st.u * .012);
        let ly = cy + size * .56;
        const hitsOther = placed.some(q => q.i !== i &&
          Math.abs(q.cx - cx) < (q.size + lw) / 2 &&
          ly < q.cy + q.size * .5 && ly + st.u * .05 > q.cy - q.size * .5);
        if (hitsOther ||
            (ly + st.u * .05 - shotCy) * shot + shotCy > labelSafeBottom)
          ly = cy - size * .62 - st.u * .058;
        ctx.fillStyle = 'rgba(16,6,40,.78)';
        K.rounded(ctx, lx, ly, lw, st.u * .05, st.u * .012); ctx.fill();
        ctx.fillStyle = '#ffeef7'; ctx.textAlign = 'center';
        ctx.fillText(it.label, lx + lw / 2, ly + st.u * .035, lw - st.u * .03);
        ctx.restore();
      }
    }
    ctx.restore();
    /* skyline silhouette with lit windows */
    ctx.fillStyle = '#150830';
    const rand2 = K.rng(19);
    let bx = -st.u * .02;
    const wins = [];
    while (bx < w) {
      const bw = st.u * (.07 + rand2() * .1), bh = st.u * (.05 + rand2() * .1);
      ctx.fillRect(bx, skyY - bh, bw, bh + h - skyY);
      for (let wy = skyY - bh + st.u * .018; wy < captionTop - st.u * .02; wy += st.u * .026)
        for (let wx = bx + st.u * .012; wx < bx + bw - st.u * .012; wx += st.u * .024)
          if (rand2() > (wy > skyY ? .72 : .45)) wins.push([wx, wy, wy > skyY ? .4 : 1]);
      bx += bw;
    }
    ctx.fillStyle = '#ffd166';
    wins.forEach(([wx, wy, dim], i) => {
      ctx.globalAlpha = (.45 + .55 * Math.abs(Math.sin(t * 2 + i * 1.3))) * dim;
      ctx.fillRect(wx, wy, st.u * .011, st.u * .014);
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#150830'; /* calm band behind the burned captions */
    ctx.fillRect(0, captionTop, w, h - captionTop);
    /* neon title: cyan kicker line, pink glow headline */
    ctx.save(); ctx.textAlign = 'center';
    ctx.font = `700 ${st.u * .026}px sans-serif`;
    ctx.shadowColor = P.soft; ctx.shadowBlur = st.u * .02;
    ctx.fillStyle = P.soft;
    ctx.fillText('★ 1 9 8 7 ★', w / 2, titleY - st.u * .052);
    ctx.font = `italic 900 ${st.u * .062}px sans-serif`;
    const lines = K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .96, 2);
    lines.forEach((line, i) => {
      const y = titleY + i * st.u * .07;
      ctx.shadowColor = '#ff2e9a'; ctx.shadowBlur = st.u * .045;
      ctx.fillStyle = '#ff71ce'; ctx.fillText(line, w / 2, y);
      ctx.shadowBlur = st.u * .018;
      ctx.fillStyle = '#ffe3f4'; ctx.fillText(line, w / 2, y);
    });
    ctx.restore();
    const noteP = K.easeOut(K.cuePhase(bp, .55, .3));
    if (m.note && noteP > 0) {
      ctx.save(); ctx.globalAlpha = noteP;
      ctx.font = `600 ${st.u * .028}px sans-serif`;
      const nw = Math.min(st.mw, ctx.measureText(m.note).width + st.u * .06);
      ctx.fillStyle = 'rgba(16,6,40,.88)';
      K.rounded(ctx, (w - nw) / 2, noteY - st.u * .034, nw, st.u * .052, st.u * .012); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.globalAlpha = noteP;
      K.note(ctx, { ...st, noteY }, m.note, '#ffd9ec', { align: 'center', size: .028 });
      ctx.restore();
    }
    K.grain(ctx, w, h, .45, 5, '255,255,255');
    K.vignette(ctx, w, h, .38);
  }});
})();
