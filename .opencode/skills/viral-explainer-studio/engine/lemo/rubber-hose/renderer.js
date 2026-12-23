/* 1930s rubber-hose cartoon: grayscale kitchen set, pie-eyed elements
   with bendy hose limbs, white four-finger gloves and huge shoes,
   everything swaying on the beat. Medium shot: characters own the
   black/white extremes, the painted set stays in the middle greys. */
(() => {
  const P = { ink: '#161616', main: '#262626', accent: '#4d4d4d', soft: '#767676' };
  const FLYING = ['music', 'bird', 'plane', 'rocket', 'star', 'sun', 'moon',
                  'cloud', 'satellite', 'balloon', 'planet'];
  /* white glove: palm, three fat fingers, thumb, flared cuff.
     Drawn pointing up, rotated by `tilt`; r = palm radius. */
  function glove(ctx, x, y, r, tilt) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.lineCap = 'round';
    const finger = (x0, y0, x1, y1) => {
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      ctx.lineWidth = r * .54; ctx.strokeStyle = P.ink; ctx.stroke();
      ctx.lineWidth = r * .34; ctx.strokeStyle = '#fff'; ctx.stroke();
    };
    for (const [fx, len] of [[-.62, .95], [0, 1.15], [.62, .95]])
      finger(fx * r, -r * .3, fx * r * 1.1, -r * (.3 + len));
    finger(r * .75, r * .3, r * 1.35, -r * .2); /* thumb */
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * .92, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.lineWidth = r * .2; ctx.strokeStyle = P.ink; ctx.stroke();
    ctx.beginPath(); /* cuff */
    ctx.moveTo(-r * .72, r * .92); ctx.lineTo(r * .72, r * .92);
    ctx.lineTo(r * .5, r * 1.45); ctx.lineTo(-r * .5, r * 1.45); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  /* pie eyes centred (cx, cy); eyeW = one eye's width */
  function pieEyes(ctx, cx, cy, eyeW, look, blink) {
    for (const side of [-1, 1]) {
      const ex = cx + side * eyeW * .58;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = P.ink; ctx.lineWidth = eyeW * .14;
      ctx.beginPath();
      ctx.ellipse(ex, cy, eyeW * .5, eyeW * .72 * (blink ? .12 : 1), 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      if (!blink) {
        ctx.fillStyle = P.ink;
        ctx.beginPath();
        ctx.moveTo(ex + look, cy - eyeW * .62);
        ctx.arc(ex + look, cy, eyeW * .44, -Math.PI * .74, -Math.PI * .16);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  /* The star: round white face, ink hair cap, oval ink body, hose
     arms/legs (constant-width tubes, no joints), huge shoes.
     Feet on floorY, total height = size. */
  function star(ctx, cx, floorY, size, t, i) {
    const beat = Math.sin(t * 12.56 + i * 1.7);
    const squash = 1 - Math.abs(beat) * .05;
    const hop = Math.abs(Math.sin(t * 6.28 + i * 1.7)) * size * .05;
    const hipY = floorY - size * .3 * squash - hop;
    const headR = size * .21;
    const headY = floorY - size * squash + headR - hop;
    ctx.strokeStyle = P.ink; ctx.lineCap = 'round';
    for (const side of [-1, 1]) { /* hose legs + huge shoes */
      const step = Math.sin(t * 12.56 + i * 1.7 + (side > 0 ? 0 : Math.PI));
      const footX = cx + side * size * .17 + step * size * .05;
      const footY = floorY - Math.max(0, step) * size * .07 - hop * .4;
      ctx.lineWidth = size * .055;
      ctx.beginPath();
      ctx.moveTo(cx + side * size * .09, hipY);
      ctx.quadraticCurveTo(cx + side * size * .2, (hipY + footY) / 2, footX, footY - size * .05);
      ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.beginPath();
      ctx.ellipse(footX + side * size * .05, footY - size * .035, size * .13, size * .055, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(footX + side * size * .11, footY - size * .055, size * .035, size * .018, -.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save(); /* oval body breathing around the hip line */
    ctx.translate(cx, hipY); ctx.rotate(beat * .04); ctx.scale(1.04, squash);
    ctx.fillStyle = P.ink;
    ctx.beginPath(); ctx.ellipse(0, -size * .17, size * .185, size * .24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4f4f4';
    ctx.beginPath(); ctx.ellipse(0, -size * .1, size * .115, size * .15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    for (const side of [-1, 1]) { /* hose arms + gloves */
      const wave = Math.sin(t * 12.56 + i * 1.7 + (side > 0 ? 0 : Math.PI));
      const hx = cx + side * size * .46, hy = headY + size * .16 + wave * size * .11;
      ctx.strokeStyle = P.ink; ctx.lineWidth = size * .055;
      ctx.beginPath();
      ctx.moveTo(cx + side * size * .15, hipY - size * .3);
      ctx.quadraticCurveTo(cx + side * size * .42, hipY - size * .08 + wave * size * .06, hx, hy + size * .07);
      ctx.stroke();
      glove(ctx, hx, hy, size * .085, side * .35 + wave * .18);
    }
    ctx.fillStyle = '#fff'; ctx.strokeStyle = P.ink; ctx.lineWidth = size * .022;
    ctx.beginPath(); ctx.arc(cx, headY, headR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.ink; /* hair cap */
    ctx.beginPath(); ctx.arc(cx, headY - headR * .18, headR * .96, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(cx, headY - headR * .52, cx - headR * .96, headY - headR * .18);
    ctx.closePath(); ctx.fill();
    pieEyes(ctx, cx, headY + headR * .08, headR * .62,
            Math.sin(t * 3.14 + i) * headR * .12, (t * 1.4 + i * .37) % 1 > .96);
    ctx.strokeStyle = P.ink; ctx.lineWidth = size * .02; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, headY + headR * .34, headR * .52, Math.PI * .15, Math.PI * .85); ctx.stroke();
    for (const side of [-1, 1]) { /* cheek ticks */
      ctx.beginPath();
      ctx.moveTo(cx + side * headR * .58, headY + headR * .52);
      ctx.lineTo(cx + side * headR * .72, headY + headR * .4); ctx.stroke();
    }
  }

  VES.registerStyle('lemo:rubber-hose', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress; authored reveals spread
       across ~85% of the beat, t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const frame = Math.floor(t * 24);
    const jitter = (K.hash(frame) - .5) * st.u * .003;
    const floorY = h * (st.vertical ? .625 : .66);
    ctx.fillStyle = '#b4b4b4'; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.translate(jitter, 0);
    /* slow camera push/sway over set + cast; title/note plates and the
       caption zone stay put, set pieces overscan the frame edges */
    const cam = K.cameraDrift(t, bp, 4);
    K.applyCamera(ctx, {x: cam.x * .7, y: cam.y * .7,
      scale: 1 + (cam.scale - 1) * .7}, w / 2, floorY - st.u * .18, st.u);
    const wallRand = K.rng(17); /* painted wall blotches, mid greys */
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = `rgba(${i % 2 ? '255,255,255' : '70,70,70'},.028)`;
      ctx.beginPath();
      ctx.ellipse(wallRand() * w, wallRand() * floorY, st.u * (.06 + wallRand() * .16),
                  st.u * (.04 + wallRand() * .08), wallRand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    const shelfY = h * (st.vertical ? .185 : .21); /* shelf + jars */
    ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .007;
    ctx.beginPath(); ctx.moveTo(-w * .03, shelfY); ctx.lineTo(w * 1.03, shelfY); ctx.stroke();
    const rand = K.rng(31);
    for (let i = 0; i < 9; i++) {
      const jx = w * (.045 + i * .108), jh = st.u * (.05 + rand() * .045), jw = st.u * .04;
      ctx.fillStyle = i % 2 ? '#e2e2e2' : '#8c8c8c';
      K.rounded(ctx, jx, shelfY - jh, jw, jh, st.u * .009); ctx.fill();
      ctx.lineWidth = st.u * .0045; ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.fillRect(jx + jw * .18, shelfY - jh - st.u * .013, jw * .64, st.u * .013);
    }
    const tile = st.u * .085; /* checker floor off the extremes */
    for (let r = 0; floorY + r * tile * .5 < h + tile; r++)
      for (let c = -1; c * tile < w + tile; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#969696' : '#dcdcdc';
      ctx.fillRect(c * tile, floorY + r * tile * .5, tile, tile * .5);
    }
    ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .007;
    ctx.beginPath(); ctx.moveTo(-w * .03, floorY); ctx.lineTo(w * 1.03, floorY); ctx.stroke();
    ctx.fillStyle = P.ink; ctx.font = `${st.u * .062}px serif`; ctx.textAlign = 'center';
    for (let i = 0; i < 4; i++) { /* notes in the wall band */
      const nx = w * (.13 + i * .25) + Math.sin(t * 6.28 + i * 1.9) * st.u * .018;
      const ny = shelfY + st.u * (.09 + (i % 2) * .07) + Math.cos(t * 6.28 + i) * st.u * .02;
      ctx.globalAlpha = .5;
      ctx.fillText(i % 2 ? '♪' : '♫', nx, ny);
    }
    ctx.globalAlpha = 1;
    /* medium-shot staging with separation; feet on the floor line */
    const base = Math.min(st.width, st.height);
    const placed = (m.elements || []).map((it, i) => {
      const size = base * (it.size || 26) / 100 * (st.vertical ? 1.02 : 1.18);
      const flying = FLYING.includes(it.kind);
      let cx = st.x + it.at[0] / 100 * st.width;
      cx = Math.max(size * .62, Math.min(w - size * .62, cx));
      const cy = flying
        ? Math.max(shelfY + size * .62, st.y + it.at[1] / 100 * st.height)
        : floorY - size / 2;
      return { it, i, size, flying, cx, cy };
    });
    for (let iter = 0; iter < 20; iter++) {
      let moved = false;
      for (let a = 0; a < placed.length; a++) for (let b = a + 1; b < placed.length; b++) {
        const A = placed[a], B = placed[b];
        const dx = B.cx - A.cx, dy = B.cy - A.cy;
        const dist = Math.hypot(dx, dy) || .001;
        const min = (A.size + B.size) * .52;
        if (dist < min) {
          const push = Math.min((min - dist) / 2, st.u * .05);
          const ux = dx / dist, uy = dy / dist;
          if (A.flying) { A.cx -= ux * push; A.cy -= uy * push; }
          if (B.flying) { B.cx += ux * push; B.cy += uy * push; }
          if (!A.flying && !B.flying) { A.cx -= ux * push; B.cx += ux * push; }
          moved = true;
        }
      }
      if (!moved) break;
    }
    for (const { it, i, size, flying, cx: placedX, cy } of placed) {
      /* authored reveals spread to 85% of the beat (or narration cue);
         the dance is idle, not a substitute for late authored beats */
      const cue = K.resolveCue(it, i, m);
      const raw = cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, placed.length);
      const phase = K.easeOut(raw);
      if (phase <= 0) continue;
      const idl = K.idle(t, i * 1.37 + 6, st.u * (flying ? .01 : .003) * phase);
      const cx = placedX + idl.x;
      const beat = Math.sin(t * 12.56 + i * 1.7);
      const bob = (flying ? Math.sin(t * 6.28 + i * 2.1) * size * .05 : 0) + idl.y;
      ctx.fillStyle = 'rgba(0,0,0,.2)'; /* shadow glued under feet */
      ctx.beginPath();
      ctx.ellipse(cx, floorY + st.u * .018, size * (flying ? .3 : .42), st.u * .015, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save(); ctx.globalAlpha = phase;
      if (it.kind === 'person') {
        star(ctx, cx, floorY, size * K.backOut(phase), t, i);
      } else {
        const pop = Math.max(.05, K.backOut(phase));
        ctx.save();
        ctx.translate(cx, cy + bob); ctx.scale(pop, pop); ctx.translate(-cx, -(cy + bob));
        ctx.strokeStyle = P.ink; ctx.lineWidth = size * .06; ctx.lineCap = 'round';
        for (const side of [-1, 1]) {
          const wave = Math.sin(t * 12.56 + i * 1.7 + (side > 0 ? 0 : Math.PI));
          const hx = cx + side * size * .68, hy = cy + bob - size * .14 + wave * size * .15;
          ctx.beginPath();
          ctx.moveTo(cx + side * size * .3, cy + bob + size * .12);
          ctx.quadraticCurveTo(cx + side * size * .6, cy + bob + size * .36 + wave * size * .08,
                               hx, hy + size * .08);
          ctx.stroke();
          glove(ctx, hx, hy, size * .1, side * .4 + wave * .2);
        }
        ctx.save(); /* squash around the base, feet stay planted */
        ctx.translate(cx, cy + bob + size / 2); ctx.rotate(beat * .04);
        ctx.scale(1 + beat * .025, 1 - beat * .035);
        ctx.translate(-cx, -(cy + bob + size / 2));
        K.element(ctx, it.kind, cx, cy + bob, size, P[it.tone] || P.main,
          { alpha: 1, scale: 1, outline: P.ink, outlineWidth: .055 });
        ctx.restore();
        const faceY = cy + bob - size * (it.kind === 'house' ? .02 : .24);
        pieEyes(ctx, cx, faceY, size * .17, Math.sin(t * 3.14 + i) * size * .025,
                (t * 1.4 + i * .37) % 1 > .96);
        ctx.strokeStyle = it.tone === 'soft' ? '#fff' : P.ink;
        ctx.lineWidth = size * .032; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, faceY + size * .13, size * .15, Math.PI * .18, Math.PI * .82);
        ctx.stroke();
        if (!flying) for (const side of [-1, 1]) { /* huge shoes */
          const step = Math.sin(t * 12.56 + i * 1.7 + (side > 0 ? 0 : Math.PI));
          ctx.fillStyle = P.ink;
          ctx.beginPath();
          ctx.ellipse(cx + side * size * .3, floorY - size * .035 - Math.max(0, step) * size * .05,
                      size * .15, size * .06, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
      const labelP = K.easeOut(K.cuePhase(bp,
        (cue != null ? cue : K.slotStart(i, placed.length)) + .06, .14));
      if (labelP > 0 && it.label) {
        ctx.save(); ctx.globalAlpha = labelP;
        ctx.translate(0, (1 - labelP) * st.u * .014);
        ctx.font = `700 ${st.u * .03}px Georgia, serif`;
        const lw = ctx.measureText(it.label).width + st.u * .05;
        ctx.fillStyle = 'rgba(244,244,244,.94)';
        ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .004;
        K.rounded(ctx, cx - lw / 2, floorY + st.u * .032, lw, st.u * .05, st.u * .012);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(it.label, cx, floorY + st.u * .066);
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.save(); /* title card plate, settling in over the first beat */
    const titleP = K.easeOut(K.cuePhase(bp, 0, .18));
    ctx.globalAlpha = titleP;
    ctx.translate(0, (1 - titleP) * -st.u * .02);
    ctx.font = `700 ${st.u * .052}px Georgia, serif`;
    const lines = K.wrap(ctx, scene.title, st.mw * .86, 2);
    const pw = Math.min(st.mw, Math.max(...lines.map(l => ctx.measureText(l).width)) + st.u * .11);
    const ph = lines.length * st.u * .064 + st.u * .042;
    const px = (w - pw) / 2, py = st.titleY - st.u * .057;
    ctx.fillStyle = P.ink; K.rounded(ctx, px, py, pw, ph, st.u * .02); ctx.fill();
    ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = st.u * .004;
    K.rounded(ctx, px + st.u * .012, py + st.u * .012, pw - st.u * .024, ph - st.u * .024, st.u * .014); ctx.stroke();
    ctx.fillStyle = '#f2f2f2'; ctx.textAlign = 'center';
    lines.forEach((line, i) => ctx.fillText(line, w / 2, st.titleY + i * st.u * .064));
    ctx.restore();
    const noteP = K.easeOut(K.cuePhase(bp, .55, .3));
    if (m.note && noteP > 0) {
      ctx.save(); ctx.globalAlpha = noteP;
      ctx.translate(0, (1 - noteP) * st.u * .018);
      ctx.font = `700 ${st.u * .032}px Georgia, serif`;
      const nw = Math.min(st.mw, ctx.measureText(m.note).width + st.u * .07);
      ctx.fillStyle = 'rgba(244,244,244,.94)';
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .004;
      K.rounded(ctx, (w - nw) / 2, st.noteY - st.u * .037, nw, st.u * .056, st.u * .012);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.fillText(m.note, w / 2, st.noteY, nw - st.u * .04);
      ctx.restore();
    }
    K.grain(ctx, w, h, .8, frame + 3);
    K.vignette(ctx, w, h, .42);
  }});
})();
