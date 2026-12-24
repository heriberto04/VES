/* Retro sci-fi cartoon: mint lab interior, bold ink outlines, shelves of
   flasks, a swirling portal, orbit-ring title badge. 1950s shapes:
   cream hull, red fins, bubble porthole, ringed planet, atom orbits. */
(() => {
  const P = { ink: '#17301f', main: '#ff6b35', accent: '#ffd23f', soft: '#2ec4b6' };
  function rocket(ctx, cx, cy, size, t) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.lineJoin = 'round';
    const flick = .85 + .3 * Math.abs(Math.sin(t * 18));
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .07;
    ctx.beginPath(); /* flame rooted in the nozzle */
    ctx.moveTo(-s * .2, s * .66);
    ctx.quadraticCurveTo(-s * .1, s * .98, 0, s * (.92 + .38 * flick));
    ctx.quadraticCurveTo(s * .1, s * .98, s * .2, s * .66);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.moveTo(-s * .09, s * .68);
    ctx.quadraticCurveTo(0, s * (.82 + .26 * flick), s * .09, s * .68);
    ctx.closePath(); ctx.fill();
    for (const side of [-1, 1]) { /* fins: root buried, tip swept down */
      ctx.fillStyle = '#e63946'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .07;
      ctx.beginPath();
      ctx.moveTo(side * s * .3, -s * .02);
      ctx.quadraticCurveTo(side * s * .82, s * .38, side * s * .86, s * .82);
      ctx.lineTo(side * s * .34, s * .7);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#fff8e7'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .075;
    ctx.beginPath(); /* hull */
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * .36, -s * .7, s * .44, -s * .28, s * .44, s * .22);
    ctx.lineTo(s * .37, s * .68); ctx.lineTo(-s * .37, s * .68); ctx.lineTo(-s * .44, s * .22);
    ctx.bezierCurveTo(-s * .44, -s * .28, -s * .36, -s * .7, 0, -s);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#ff6b35'; ctx.fillRect(-s * .5, -s, s, s * .34); /* nose cone */
    ctx.fillStyle = 'rgba(23,48,31,.14)'; ctx.fillRect(s * .16, -s, s * .3, s * 1.7);
    ctx.fillStyle = '#2ec4b6'; ctx.fillRect(-s * .5, s * .42, s, s * .13); /* stripe */
    ctx.restore();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .055;
    ctx.beginPath(); ctx.moveTo(-s * .33, -s * .62);
    ctx.quadraticCurveTo(0, -s * .52, s * .33, -s * .62); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; /* porthole */
    ctx.beginPath(); ctx.arc(0, -s * .14, s * .22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7fd8e8';
    ctx.beginPath(); ctx.arc(0, -s * .14, s * .155, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.ellipse(-s * .055, -s * .2, s * .055, s * .032, -.6, 0, Math.PI * 2); ctx.fill();
    for (const rx of [-.28, 0, .28]) { /* rivets */
      ctx.fillStyle = P.ink;
      ctx.beginPath(); ctx.arc(rx * s, s * .62, s * .032, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function planet(ctx, cx, cy, size, color) {
    const s = size / 2, r = s * .56;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-.24);
    const ring = (a0, a1) => {
      ctx.strokeStyle = P.ink; ctx.lineWidth = s * .17;
      ctx.beginPath(); ctx.ellipse(0, 0, s * 1.04, s * .3, 0, a0, a1); ctx.stroke();
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = s * .11;
      ctx.beginPath(); ctx.ellipse(0, 0, s * 1.04, s * .3, 0, a0, a1); ctx.stroke();
    };
    ring(Math.PI, Math.PI * 2); /* far half behind the sphere */
    ctx.fillStyle = color; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .07;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(190,90,20,.4)';
    ctx.fillRect(-r, -r * .42, r * 2, r * .28);
    ctx.fillRect(-r, r * .28, r * 2, r * .24);
    ctx.fillStyle = 'rgba(23,48,31,.16)'; ctx.fillRect(r * .38, -r, r * .65, r * 2);
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    ctx.beginPath(); ctx.ellipse(-r * .4, -r * .46, r * .3, r * .15, -.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ring(0, Math.PI); /* near half in front */
    ctx.restore();
  }
  function atom(ctx, cx, cy, size, color, t) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy);
    for (let k = 0; k < 3; k++) {
      ctx.save(); ctx.rotate(k * Math.PI / 3);
      ctx.strokeStyle = color; ctx.lineWidth = s * .11;
      ctx.beginPath(); ctx.ellipse(0, 0, s * .95, s * .36, 0, 0, Math.PI * 2); ctx.stroke();
      const a = t * 2.6 + k * 2.1; /* electron riding its orbit */
      ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .045;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * s * .95, Math.sin(a) * s * .36, s * .13, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#ff6b35'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .06;
    ctx.beginPath(); ctx.arc(0, 0, s * .24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath(); ctx.arc(-s * .08, -s * .08, s * .07, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  VES.registerStyle('lemo:scifi-toon', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress; reveals key off each
       element's narration cue, t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* cartoon staging: protagonist (in the portal) + narration subject
       + nearest context, capped; older props leave the shot. Title below
       the top player chrome, cast/labels/note above the burned-caption
       box (top ~.702h vertical, ~.833h horizontal), calm band behind it. */
    const captionTop = h * (st.vertical ? .695 : .825);
    const titleY = st.vertical ? Math.max(st.titleY, h * .17) : st.titleY;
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
    const floorY = h * (st.vertical ? .645 : .74);
    ctx.fillStyle = '#c4ecd2'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(23,48,31,.13)'; ctx.lineWidth = st.u * .004;
    for (let x = st.u * .12; x < w; x += st.u * .24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, floorY); ctx.stroke();
    }
    ctx.fillStyle = '#8fd0a8'; ctx.fillRect(0, floorY, w, h - floorY);
    ctx.strokeStyle = 'rgba(23,48,31,.2)';
    for (let x = -st.u * .2; x < w + st.u * .2; x += st.u * .16) {
      ctx.beginPath(); ctx.moveTo(x, floorY);
      ctx.lineTo(x - st.u * .06 * (captionTop - floorY) / Math.max(1, h - floorY),
                 captionTop); ctx.stroke();
    }
    ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .006;
    ctx.beginPath(); ctx.moveTo(0, floorY); ctx.lineTo(w, floorY); ctx.stroke();
    /* shelves of Erlenmeyer flasks: neck, cone, liquid, bubbles */
    const flaskCols = ['#ff6b35', '#2ec4b6', '#ffd23f', '#7b61c9', '#ff5d8f'];
    for (const side of [0, 1]) {
      const sx = side ? w - st.u * .17 : st.u * .03;
      for (let shelf = 0; shelf < (st.vertical ? 1 : 2); shelf++) {
        const sy = h * (st.vertical ? .34 : .3 + shelf * .26);
        ctx.fillStyle = '#5b8a6a'; ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .0035;
        ctx.fillRect(sx - st.u * .012, sy, st.u * .155, st.u * .016);
        ctx.strokeRect(sx - st.u * .012, sy, st.u * .155, st.u * .016);
        for (let i = 0; i < 2; i++) {
          const fx = sx + st.u * (.04 + i * .07), fh = st.u * .085;
          const col = flaskCols[(i + shelf * 2 + side * 3) % flaskCols.length];
          ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .004;
          ctx.beginPath(); /* glass: neck into cone, flat base on shelf */
          ctx.moveTo(fx - st.u * .009, sy - fh);
          ctx.lineTo(fx + st.u * .009, sy - fh);
          ctx.lineTo(fx + st.u * .009, sy - fh * .62);
          ctx.lineTo(fx + st.u * .026, sy - st.u * .002);
          ctx.lineTo(fx - st.u * .026, sy - st.u * .002);
          ctx.lineTo(fx - st.u * .009, sy - fh * .62);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = col; /* liquid in the cone only */
          ctx.beginPath();
          ctx.moveTo(fx - st.u * .017, sy - fh * .34);
          ctx.lineTo(fx + st.u * .017, sy - fh * .34);
          ctx.lineTo(fx + st.u * .024, sy - st.u * .004);
          ctx.lineTo(fx - st.u * .024, sy - st.u * .004);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.85)';
          for (let b = 0; b < 2; b++) {
            const by = sy - fh * (.12 + .16 * ((t * .7 + i * .3 + b * .5) % 1));
            ctx.beginPath(); ctx.arc(fx + (b ? 1 : -1) * st.u * .007, by, st.u * .0045, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    }
    /* staging: protagonist in the portal, capped cast separated and
       clamped inside the safe box even at the closest shot scale */
    const base = Math.min(st.width, st.height);
    const boost = st.vertical ? 1.06 : 1.3;
    const shotCx = w / 2, shotCy = h * .45;
    const placed = items.map((it, i) => {
      if (!visible.has(i)) return null;
      const emphasis = i === hero ? 1.16 : i === current ? 1.1 : .86;
      const size = Math.min(
        base * (it.size || 26) / 100 * boost * emphasis,
        st.u * (st.vertical ? .44 : .52));
      const xLo = shotCx + (size * .62 + w * .035 - shotCx) / shot;
      const xHi = shotCx + (w - size * .62 - w * .035 - shotCx) / shot;
      const yLo = shotCy + (titleY + st.u * .12 + size * .58 - shotCy) / shot;
      const yHi = shotCy + (captionTop - size * .62 - shotCy) / shot;
      let cx = st.x + it.at[0] / 100 * st.width;
      cx = Math.max(xLo, Math.min(xHi, cx));
      let cy = st.y + it.at[1] / 100 * st.height * (st.vertical ? 1.12 : 1);
      cy = Math.max(yLo, Math.min(yHi, Math.min(cy, floorY - size * .42)));
      return { it, i, size, cx, cy, xLo, xHi, yLo, yHi };
    }).filter(Boolean);
    for (let iter = 0; iter < 20; iter++) {
      let moved = false;
      for (let a = 0; a < placed.length; a++) for (let b = a + 1; b < placed.length; b++) {
        const A = placed[a], B = placed[b];
        const dx = B.cx - A.cx, dy = B.cy - A.cy;
        const dist = Math.hypot(dx, dy) || .001;
        const min = (A.size + B.size) * .58;
        if (dist < min) {
          const push = Math.min((min - dist) / 2, st.u * .05);
          const ux = dx / dist, uy = dy / dist;
          if (A.i !== hero) { A.cx -= ux * push; A.cy -= uy * push; }
          if (B.i !== hero) { B.cx += ux * push; B.cy += uy * push; }
          if (A.i === hero && B.i === hero) { A.cx -= ux * push; B.cx += ux * push; }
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
    const heroP = placed.find(p => p.i === hero);
    if (heroP) { /* portal: concentric swirl, smaller than the hero */
      const hero = heroP;
      const hr = hero.size * .54;
      const open = K.easeOut(K.cuePhase(bp, Math.min(cues[hero.i], .03), .22));
      ctx.save();
      ctx.translate(hero.cx, hero.cy); ctx.scale(open, open);
      for (let ring = 5; ring >= 1; ring--) {
        ctx.fillStyle = ring % 2 ? '#63dd6b' : '#25b558';
        ctx.beginPath();
        ctx.ellipse(0, 0, hr * ring / 5, hr * 1.04 * ring / 5, Math.sin(t * 2 + ring) * .07, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .005;
      ctx.beginPath(); ctx.ellipse(0, 0, hr, hr * 1.04, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = st.u * .006; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const a0 = t * 3.2 + i * 2.1;
        ctx.beginPath(); ctx.ellipse(0, 0, hr * .66, hr * .7, 0, a0, a0 + 1.5); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.fillStyle = P.accent; ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .004;
    for (let i = 0; i < 3; i++) { /* starbursts in the wall band */
      const sx = w * (.16 + K.hash(i * 4.1) * .68);
      const sy = h * (.28 + K.hash(i * 8.7) * .22);
      const r = st.u * .026 * (0.7 + 0.5 * Math.abs(Math.sin(t * 4 + i * 1.8)));
      ctx.beginPath();
      for (let p = 0; p < 8; p++) {
        const a = p * Math.PI / 4 + t * .6, rr = p % 2 ? r * .38 : r;
        const px = sx + Math.cos(a) * rr, py = sy + Math.sin(a) * rr;
        p ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    for (const { it, i, size, cx, cy } of placed) {
      const cue = i === hero ? Math.min(cues[i], .03) : cues[i];
      const phase = K.easeOut(K.cuePhase(bp, cue, .16));
      if (phase <= 0) continue;
      const strength = (i === hero || i === current) ? 1 : .5;
      const bob = Math.sin(t * 3.14 + i * 2) * size * .03;
      ctx.save(); ctx.globalAlpha = phase * strength;
      const pop = K.backOut(phase);
      if (it.kind === 'rocket') rocket(ctx, cx, cy + bob, size * pop, t);
      else if (it.kind === 'planet') planet(ctx, cx, cy + bob, size * pop, P[it.tone] || P.accent);
      else if (it.kind === 'atom') atom(ctx, cx, cy + bob, size * pop, P[it.tone] || P.soft, t);
      else K.element(ctx, it.kind, cx, cy + bob, size, P[it.tone] || P.main,
        { alpha: 1, scale: pop, outline: P.ink, outlineWidth: .08 });
      ctx.restore();
      /* one label at a time: the subject being named right now */
      if (i === current && phase > .35 && it.label) {
        ctx.save(); ctx.font = `800 ${st.u * .03}px sans-serif`;
        const lw = Math.min(st.mw, ctx.measureText(it.label).width + st.u * .045);
        const lx = Math.max(st.mx, Math.min(w - st.mx - lw, cx - lw / 2));
        const labelSafeBottom = captionTop - (m.note ? st.u * .09 : st.u * .012);
        let ly = cy + size * .6 + st.u * .008;
        const hitsOther = placed.some(q => q.i !== i &&
          Math.abs(q.cx - cx) < (q.size + lw) / 2 &&
          ly < q.cy + q.size * .5 && ly + st.u * .05 > q.cy - q.size * .5);
        if (hitsOther ||
            (ly + st.u * .05 - shotCy) * shot + shotCy > labelSafeBottom)
          ly = cy - size * .62 - st.u * .058;
        ctx.fillStyle = 'rgba(255,248,231,.95)';
        ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .004;
        K.rounded(ctx, lx, ly, lw, st.u * .05, st.u * .012); ctx.fill(); ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(it.label, lx + lw / 2, ly + st.u * .035, lw - st.u * .03);
        ctx.restore();
      }
    }
    ctx.restore(); /* shot transform */
    ctx.fillStyle = '#8fd0a8'; /* calm band behind the burned captions */
    ctx.fillRect(0, captionTop, w, h - captionTop);
    /* orbit-ring title badge; ring clears the letters */
    ctx.save();
    ctx.font = `900 ${st.u * .052}px sans-serif`;
    const lines = K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .8, 2);
    const tw = Math.max(...lines.map(l => ctx.measureText(l).width));
    const cx = w / 2, cy = titleY - st.u * .018 + (lines.length - 1) * st.u * .031;
    const orbRx = tw / 2 + st.u * .075, orbRy = st.u * .072 + (lines.length - 1) * st.u * .031;
    ctx.strokeStyle = '#2a7f9e'; ctx.lineWidth = st.u * .009;
    ctx.beginPath(); ctx.ellipse(cx, cy, orbRx, orbRy, -.07, 0, Math.PI * 2); ctx.stroke();
    const oa = t * 2.4;
    const ox = Math.cos(oa) * orbRx, oy = Math.sin(oa) * orbRy;
    ctx.fillStyle = P.main; ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .004;
    ctx.beginPath();
    ctx.arc(cx + ox * Math.cos(-.07) - oy * Math.sin(-.07),
            cy + ox * Math.sin(-.07) + oy * Math.cos(-.07), st.u * .016, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    lines.forEach((line, i) => {
      const y = titleY + i * st.u * .062;
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .011;
      ctx.strokeText(line, cx, y);
      ctx.fillStyle = '#ffffff'; ctx.fillText(line, cx, y);
    });
    ctx.restore();
    const noteP = K.easeOut(K.cuePhase(bp, .55, .3));
    if (m.note && noteP > 0) {
      ctx.save(); ctx.globalAlpha = noteP;
      ctx.font = `800 ${st.u * .032}px sans-serif`;
      const nw = Math.min(st.mw, ctx.measureText(m.note).width + st.u * .07);
      ctx.fillStyle = 'rgba(255,248,231,.95)';
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .004;
      K.rounded(ctx, (w - nw) / 2, noteY - st.u * .037, nw, st.u * .056, st.u * .012);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.fillText(m.note, w / 2, noteY, nw - st.u * .04);
      ctx.restore();
    }
  }});
})();
