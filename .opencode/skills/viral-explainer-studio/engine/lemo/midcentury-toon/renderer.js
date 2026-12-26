/* Mid-century limited animation: cream held background, flat shapes,
   boomerang geometry, numbered step-circles with arrows, ribbon note.
   Flat UPA-style glyphs drawn in-scene so proportions stay correct. */
(() => {
  const P = { ink: '#293241', main: '#2a7f7f', accent: '#e4572e', soft: '#7a9e43', deep: '#293241' };
  const CREAM = '#f6ecd4';
  /* station wagon: long body, glasshouse, wheels on the ground line.
     Origin centre, wheels' bottom at +s. */
  function car(ctx, cx, cy, size, color) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.lineJoin = 'round';
    ctx.fillStyle = color;
    ctx.beginPath(); /* body + cabin in one flat silhouette */
    ctx.moveTo(-s * .98, s * .42);
    ctx.quadraticCurveTo(-s, s * .05, -s * .78, s * .02);
    ctx.lineTo(-s * .52, -s * .02);
    ctx.lineTo(-s * .34, -s * .52);
    ctx.quadraticCurveTo(-s * .3, -s * .62, -s * .18, -s * .62);
    ctx.lineTo(s * .42, -s * .62);
    ctx.quadraticCurveTo(s * .56, -s * .62, s * .64, -s * .4);
    ctx.lineTo(s * .78, -s * .02);
    ctx.quadraticCurveTo(s, s * .02, s * .98, s * .3);
    ctx.quadraticCurveTo(s * .97, s * .48, s * .84, s * .48);
    ctx.lineTo(-s * .84, s * .48);
    ctx.quadraticCurveTo(-s * .97, s * .48, -s * .98, s * .42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fdeeda'; /* glasshouse, pillars left in body colour */
    ctx.beginPath();
    ctx.moveTo(-s * .4, -s * .1); ctx.lineTo(-s * .26, -s * .5); ctx.lineTo(-s * .04, -s * .5);
    ctx.lineTo(-s * .04, -s * .1); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * .04, -s * .5); ctx.lineTo(s * .4, -s * .5);
    ctx.lineTo(s * .56, -s * .1); ctx.lineTo(s * .04, -s * .1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = CREAM; /* chrome side stripe + bumpers */
    ctx.fillRect(-s * .92, s * .18, s * 1.84, s * .09);
    ctx.fillRect(-s * 1.02, s * .36, s * .14, s * .12);
    ctx.fillRect(s * .88, s * .36, s * .14, s * .12);
    ctx.fillStyle = '#ffd23f'; /* headlight */
    ctx.beginPath(); ctx.arc(s * .9, s * .08, s * .075, 0, Math.PI * 2); ctx.fill();
    for (const wx of [-.58, .58]) { /* wheels: tyre, hubcap, arch cut */
      ctx.fillStyle = CREAM;
      ctx.beginPath(); ctx.arc(wx * s, s * .5, s * .27, Math.PI, 0); ctx.fill();
      ctx.fillStyle = P.ink;
      ctx.beginPath(); ctx.arc(wx * s, s * .52, s * .24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = CREAM;
      ctx.beginPath(); ctx.arc(wx * s, s * .52, s * .11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(wx * s, s * .52, s * .05, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function house(ctx, cx, cy, size, color) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.lineJoin = 'round';
    ctx.fillStyle = P.accent; /* chimney behind roof */
    ctx.fillRect(s * .38, -s * .92, s * .2, s * .42);
    ctx.fillStyle = color; /* walls */
    ctx.fillRect(-s * .62, -s * .18, s * 1.24, s * 1.08);
    ctx.fillStyle = P.ink; /* roof with overhang */
    ctx.beginPath();
    ctx.moveTo(-s * .82, -s * .14); ctx.lineTo(0, -s * .88); ctx.lineTo(s * .82, -s * .14);
    ctx.lineTo(s * .62, -s * .14); ctx.lineTo(0, -s * .66); ctx.lineTo(-s * .62, -s * .14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = CREAM; /* door + step */
    ctx.fillRect(-s * .15, s * .28, s * .3, s * .62);
    ctx.fillStyle = P.accent;
    ctx.beginPath(); ctx.arc(s * .08, s * .6, s * .04, 0, Math.PI * 2); ctx.fill();
    for (const wx of [-.42, .42]) { /* windows with cross frames */
      ctx.fillStyle = '#ffe9a8';
      ctx.fillRect(wx * s - s * .13, s * .02, s * .26, s * .3);
      ctx.strokeStyle = P.ink; ctx.lineWidth = s * .035;
      ctx.strokeRect(wx * s - s * .13, s * .02, s * .26, s * .3);
      ctx.beginPath();
      ctx.moveTo(wx * s, s * .02); ctx.lineTo(wx * s, s * .32);
      ctx.moveTo(wx * s - s * .13, s * .17); ctx.lineTo(wx * s + s * .13, s * .17);
      ctx.stroke();
    }
    ctx.restore();
  }
  function tree(ctx, cx, cy, size, color) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy);
    ctx.strokeStyle = '#6b4a2f'; ctx.lineCap = 'round';
    ctx.lineWidth = s * .16; /* trunk tapering into two branches */
    ctx.beginPath(); ctx.moveTo(0, s * .92); ctx.lineTo(0, s * .1); ctx.stroke();
    ctx.lineWidth = s * .1;
    ctx.beginPath(); ctx.moveTo(0, s * .25); ctx.lineTo(-s * .34, -s * .18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, s * .18); ctx.lineTo(s * .36, -s * .24); ctx.stroke();
    ctx.fillStyle = color; /* three-lobe flat canopy */
    for (const [dx, dy, r] of [[0, -.52, .52], [-.44, -.14, .4], [.44, -.14, .4], [0, -.1, .44]]) {
      ctx.beginPath(); ctx.arc(dx * s, dy * s, r * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(41,50,65,.18)'; /* one flat shade lobe */
    ctx.beginPath(); ctx.arc(s * .3, -s * .3, s * .42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.accent; /* fruit dots */
    for (const [dx, dy] of [[-.4, -.3], [.15, -.62], [.48, -.05], [-.1, -.08]]) {
      ctx.beginPath(); ctx.arc(dx * s, dy * s, s * .055, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  /* UPA figure: small head, trapezoid torso, jointed stride.
     Feet at cy + size/2. */
  function person(ctx, cx, cy, size, color, t) {
    const s = size / 2;
    const step = Math.sin(t * 6.28) * .12;
    ctx.save(); ctx.translate(cx, cy); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .17; /* legs, knee bend */
    for (const side of [-1, 1]) {
      const swing = side * step;
      ctx.beginPath();
      ctx.moveTo(side * s * .1, s * .18);
      ctx.lineTo(side * s * .16 + swing * s, s * .58);
      ctx.lineTo(side * s * .2 + swing * s * 1.7, s * .92);
      ctx.stroke();
      ctx.fillStyle = P.ink; /* shoe */
      ctx.beginPath();
      ctx.ellipse(side * s * .26 + swing * s * 1.7, s * .95, s * .15, s * .06, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = color; /* trapezoid torso, shoulders to waist */
    ctx.beginPath();
    ctx.moveTo(-s * .34, -s * .52); ctx.lineTo(s * .34, -s * .52);
    ctx.lineTo(s * .22, s * .24); ctx.lineTo(-s * .22, s * .24);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = s * .15; /* arms, elbow bend */
    for (const side of [-1, 1]) {
      const swing = -side * step;
      ctx.beginPath();
      ctx.moveTo(side * s * .3, -s * .46);
      ctx.lineTo(side * s * .48, -s * .08 + swing * s * .5);
      ctx.lineTo(side * s * .4 + swing * s, s * .26);
      ctx.stroke();
      ctx.fillStyle = '#f2c49b';
      ctx.beginPath(); ctx.arc(side * s * .4 + swing * s, s * .3, s * .085, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#f2c49b'; /* neck + head */
    ctx.fillRect(-s * .07, -s * .68, s * .14, s * .18);
    ctx.beginPath(); ctx.arc(0, -s * .82, s * .19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.ink; /* flat hair cap */
    ctx.beginPath(); ctx.arc(0, -s * .86, s * .19, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(0, -s * .98, -s * .185, -s * .86); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  VES.registerStyle('lemo:midcentury-toon', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress; reveals key off each
       element's narration cue, t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* cartoon staging: protagonist + narration subject + nearest step
       context, capped — earlier steps leave the shot instead of piling
       up. Title below the top player chrome, circles/labels/note above
       the burned-caption box (top ~.702h vertical, ~.833h horizontal). */
    const captionTop = h * (st.vertical ? .695 : .825);
    const titleY = st.vertical ? Math.max(st.titleY, h * .16) : st.titleY;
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
    const groundY = h * (st.vertical ? .645 : .725);
    ctx.fillStyle = CREAM; ctx.fillRect(0, 0, w, h);
    /* held background: sun disc clear of the steps, arch hill, boomerangs */
    const sunX = w * (st.vertical ? .84 : .9), sunY = h * (st.vertical ? .28 : .24);
    ctx.fillStyle = '#f2b705';
    ctx.beginPath(); ctx.arc(sunX, sunY, st.u * .085, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .006; ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + Math.floor(t * 2) * .04;
      ctx.beginPath();
      ctx.moveTo(sunX + Math.cos(a) * st.u * .1, sunY + Math.sin(a) * st.u * .1);
      ctx.lineTo(sunX + Math.cos(a) * st.u * .135, sunY + Math.sin(a) * st.u * .135);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(42,127,127,.15)'; /* arch hill behind left steps */
    ctx.beginPath();
    ctx.moveTo(w * .02, groundY);
    ctx.lineTo(w * .02, h * .38);
    ctx.quadraticCurveTo(w * .26, h * .24, w * .5, h * .38);
    ctx.lineTo(w * .5, groundY);
    ctx.closePath(); ctx.fill();
    const boomerang = (cx, cy, s, color, rot) => {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-s, s * .28);
      ctx.quadraticCurveTo(0, -s * .75, s, s * .28);
      ctx.quadraticCurveTo(0, -s * .18, -s, s * .28);
      ctx.fill(); ctx.restore();
    };
    boomerang(w * .13, h * .24, st.u * .06, P.accent, -.25);
    boomerang(w * .62, h * .3, st.u * .045, P.main, .35);
    /* ground band with quiet dash texture */
    ctx.fillStyle = P.soft; ctx.fillRect(0, groundY, w, h - groundY);
    ctx.fillStyle = 'rgba(246,236,212,.35)';
    ctx.fillRect(0, groundY, w, st.u * .012);
    ctx.fillStyle = 'rgba(41,50,65,.22)';
    for (let ry = groundY + st.u * .045, row = 0; ry < captionTop - st.u * .02; ry += st.u * .06, row++)
      for (let x = (row % 2) * st.u * .035; x < w; x += st.u * .07)
        ctx.fillRect(x, ry, st.u * .032, st.u * .008);
    /* step circles: separated, seated on the ground line, capped cast */
    const base = Math.min(st.width, st.height);
    const FLYING = ['music', 'bird', 'plane', 'rocket', 'star', 'sun', 'moon', 'cloud', 'planet', 'balloon'];
    const shotCx = w / 2, shotCy = h * .45;
    const centers = items.map((it, i) => {
      if (!visible.has(i)) return null;
      const emphasis = i === hero ? 1.16 : i === current ? 1.1 : .86;
      const size = Math.min(
        base * (it.size || 26) / 100 * (st.vertical ? .8 : 1.02) * emphasis,
        st.u * (st.vertical ? .42 : .5));
      const r = size * .66;
      const panAllowance = w * .035;
      const xLo = shotCx + (r + st.mx + panAllowance - shotCx) / shot;
      const xHi = shotCx + (st.mx + st.mw - r - panAllowance - shotCx) / shot;
      const yLo = shotCy + (titleY + st.u * .1 + r - shotCy) / shot;
      const floor = m.note ? noteY - st.u * .11 : captionTop - st.u * .03;
      const yHi = shotCy + (floor - r - shotCy) / shot;
      let x = st.x + (50 + (it.at[0] - 50) * (st.vertical ? 1.02 : 1.08)) / 100 * st.width;
      x = Math.max(xLo, Math.min(xHi, x));
      const y = FLYING.includes(it.kind)
        ? Math.max(yLo, Math.min(yHi, st.y + it.at[1] / 100 * st.height))
        : Math.min(yHi, groundY - r * .86);
      return { x, y, size, r, it, i, xLo, xHi, yLo, yHi };
    }).filter(Boolean);
    for (let iter = 0; iter < 24; iter++) {
      let moved = false;
      for (let a = 0; a < centers.length; a++) for (let b = a + 1; b < centers.length; b++) {
        const A = centers[a], B = centers[b];
        const dx = B.x - A.x, dy = B.y - A.y;
        const dist = Math.hypot(dx, dy) || .001;
        const min = (A.r + B.r) * 1.0;
        if (dist < min) {
          const push = Math.min((min - dist) / 2, st.u * .05);
          const ux = dx / dist, uy = dy / dist;
          A.x -= ux * push; B.x += ux * push;
          if (FLYING.includes(B.it.kind)) B.y += uy * push;
          if (FLYING.includes(A.it.kind)) A.y -= uy * push;
          moved = true;
        }
      }
      for (const c of centers) {
        c.x = Math.max(c.xLo, Math.min(c.xHi, c.x));
        c.y = Math.max(c.yLo, Math.min(c.yHi, c.y));
      }
      if (!moved) break;
    }
    ctx.save(); /* shot change: push in and pan toward the subject */
    const focusC = centers.find(c => c.i === current) || centers[0];
    ctx.translate(shotCx + (focusC ? Math.max(-w * .035, Math.min(w * .035,
      -(focusC.x - w / 2) * .14)) * shotBlend : 0), shotCy);
    ctx.scale(shot, shot); ctx.translate(-shotCx, -shotCy);
    /* dashed arrows arc above the visible circles, heads on the rim */
    ctx.save();
    ctx.strokeStyle = P.ink; ctx.fillStyle = P.ink; ctx.lineWidth = st.u * .006;
    ctx.setLineDash([st.u * .016, st.u * .012]);
    for (let i = 0; i + 1 < centers.length; i++) {
      const a = centers[i], b = centers[i + 1];
      if (b.i !== a.i + 1) continue; /* no arrow across a cut */
      const prog = K.easeOut(K.cuePhase(bp, cues[b.i], .18));
      if (prog <= 0) continue;
      const y0 = a.y - a.r * 1.02, y1 = b.y - b.r * 1.02;
      const mx = (a.x + b.x) / 2, my = Math.min(y0, y1) - st.u * .15;
      const ex = a.x + (b.x - a.x) * prog;
      const ey = (1 - prog) * (1 - prog) * y0 + 2 * (1 - prog) * prog * my + prog * prog * y1;
      ctx.beginPath();
      ctx.moveTo(a.x, y0);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();
      if (prog > .92) {
        const ang = Math.atan2(y1 - my, b.x - mx);
        ctx.save(); ctx.setLineDash([]); ctx.translate(b.x, y1); ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(-st.u * .034, -st.u * .017); ctx.lineTo(-st.u * .034, st.u * .017);
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
    centers.forEach(c => {
      const i = c.i;
      const cue = i === hero ? Math.min(cues[i], .03) : cues[i];
      const raw = K.cuePhase(bp, cue, .16);
      if (raw <= 0) return;
      const strength = (i === hero || i === current) ? 1 : .55;
      const stepped = Math.floor(K.easeOut(raw) * 6) / 6; /* held drawings */
      const dir = i % 2 ? 1 : -1;
      const x = Math.max(c.r * .8, Math.min(w - c.r * .8,
        c.x + dir * (1 - stepped) * st.width * .12));
      const bob = Math.floor(t * 8 + i) % 2 ? 0 : -st.u * .007;
      const cy = c.y + bob;
      ctx.save(); ctx.globalAlpha = strength;
      ctx.fillStyle = ['#fdeeda', '#e3f0ee', '#eef3df'][i % 3];
      ctx.strokeStyle = P[c.it.tone] || P.main; ctx.lineWidth = st.u * .008;
      ctx.beginPath(); ctx.arc(x, cy, c.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const gs = c.size * .94, col = P[c.it.tone] || P.main;
      if (c.it.kind === 'car') car(ctx, x, cy + gs * .06, gs, col);
      else if (c.it.kind === 'house') house(ctx, x, cy + gs * .04, gs, col);
      else if (c.it.kind === 'tree') tree(ctx, x, cy + gs * .03, gs, col);
      else if (c.it.kind === 'person') person(ctx, x, cy + gs * .03, gs, col, t + i);
      else K.element(ctx, c.it.kind, x, cy, gs, col, { alpha: 1 });
      const bx = x - c.r * .72, by = cy - c.r * .72; /* number badge on rim */
      const br = Math.max(st.u * .026, c.size * .13);
      ctx.fillStyle = P.ink;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = CREAM; ctx.lineWidth = st.u * .004; ctx.stroke();
      ctx.fillStyle = CREAM; ctx.font = `800 ${br * 1.15}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), bx, by + br * .42);
      ctx.restore();
      /* one label at a time: the step being named right now */
      if (i === current && raw > .35 && c.it.label) {
        ctx.save(); ctx.font = `700 ${st.u * .03}px Georgia, serif`;
        const lw = Math.min(st.mw, ctx.measureText(c.it.label).width + st.u * .045);
        const lx = Math.max(st.mx, Math.min(w - st.mx - lw, c.x - lw / 2));
        const labelSafeBottom = captionTop - (m.note ? st.u * .09 : st.u * .012);
        let ly = groundY - st.u * .078;
        if ((ly + st.u * .05 - shotCy) * shot + shotCy > labelSafeBottom)
          ly = cy - c.r - st.u * .062;
        ctx.fillStyle = 'rgba(253,238,218,.96)';
        ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .0035;
        K.rounded(ctx, lx, ly, lw, st.u * .05, st.u * .01);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(c.it.label, lx + lw / 2, ly + st.u * .035, lw - st.u * .03);
        ctx.restore();
      }
    });
    ctx.restore(); /* shot transform */
    ctx.fillStyle = P.soft; /* calm band behind the burned captions */
    ctx.fillRect(0, captionTop, w, h - captionTop);
    ctx.save(); ctx.textAlign = 'center'; /* headline + kicker rule */
    ctx.fillStyle = P.accent;
    ctx.fillRect(w / 2 - st.u * .05, titleY - st.u * .062, st.u * .1, st.u * .008);
    ctx.font = `700 ${st.u * .052}px Georgia, serif`;
    ctx.fillStyle = P.ink;
    K.wrap(ctx, scene.title, st.mw * .94, 2).forEach((line, i) =>
      ctx.fillText(line, w / 2, titleY + i * st.u * .062));
    ctx.restore();
    const noteP = K.easeOut(K.cuePhase(bp, .55, .3));
    if (m.note && noteP > 0) { /* ribbon banner, clear of captions */
      ctx.save(); ctx.globalAlpha = noteP;
      ctx.font = `700 ${st.u * .03}px Georgia, serif`;
      const tw = Math.min(st.mw * .9, ctx.measureText(m.note).width + st.u * .09);
      const rx = (w - tw) / 2, ry = noteY - st.u * .04, rh = st.u * .056;
      ctx.fillStyle = P.accent;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        const ex = side < 0 ? rx : rx + tw;
        ctx.moveTo(ex, ry + rh * .18);
        ctx.lineTo(ex + side * st.u * .05, ry + rh * .18);
        ctx.lineTo(ex + side * st.u * .035, ry + rh * .5);
        ctx.lineTo(ex + side * st.u * .05, ry + rh * .82);
        ctx.lineTo(ex, ry + rh * .82);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#fdeeda'; ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .004;
      ctx.fillRect(rx, ry, tw, rh); ctx.strokeRect(rx, ry, tw, rh);
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.fillText(m.note, w / 2, noteY, tw - st.u * .04);
      ctx.restore();
    }
  }});
})();
