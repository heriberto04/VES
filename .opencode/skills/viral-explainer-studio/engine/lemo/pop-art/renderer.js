/* Pop art: split saturated field, repeating Ben-Day motif, thick ink
   outlines, white title box and a starburst exclamation. */
(() => {
  'use strict';
  const K = window.VESKit;
  const P = { main: '#e8321e', accent: '#1555c0', soft: '#ffd21f', deep: '#111111' };
  VES.registerStyle('lemo:pop-art', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const st = K.stage(w, h), m = scene.lemo || {};
    const split = st.y + st.height * .42;
    /* caption zone stays calm: motif stops above the note strip */
    const captionTop = st.noteY - st.u * .06;
    ctx.fillStyle = P.accent; ctx.fillRect(0, 0, w, split);
    ctx.fillStyle = P.soft; ctx.fillRect(0, split, w, h - split);
    /* repeating motif: white discs with a colored wedge, offset rows */
    const cell = w / Math.max(4, Math.round(w / (st.u * .185))), r = cell * .42;
    const row0 = split - cell / 2 - Math.ceil((split - cell / 2) / cell) * cell;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, captionTop); ctx.clip();
    for (let row = 0, y = row0; y < h + cell; row++, y += cell) {
      for (let x = cell / 2 + (row % 2) * cell / 2 - (row % 2) * cell; x < w + cell; x += cell) {
        ctx.save();
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.lineWidth = st.u * .006; ctx.strokeStyle = P.deep; ctx.stroke();
        ctx.clip();
        ctx.fillStyle = y < split ? P.main : P.accent;
        ctx.beginPath(); ctx.arc(x, y, r * .62, Math.PI * .15, Math.PI * .95); ctx.fill();
        ctx.fillStyle = y < split ? P.soft : P.main;
        ctx.beginPath(); ctx.arc(x, y, r * .62, Math.PI * 1.1, Math.PI * 1.75); ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
    /* Ben-Day dot veil over the lower field, clear of the caption zone */
    ctx.save(); ctx.globalAlpha = .35;
    K.halftone(ctx, 0, split, w, Math.max(0, captionTop - split), P.main, st.u * .028, () => st.u * .006);
    ctx.restore();
    /* title in a white box with hard offset shadow, top-left */
    ctx.save();
    ctx.font = `900 ${st.u * .052}px 'Arial Black', Arial, sans-serif`;
    const lines = K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .78, 2);
    const boxW = Math.max(...lines.map(l => ctx.measureText(l).width), st.u * .2) + st.u * .07;
    const boxH = lines.length * st.u * .064 + st.u * .045;
    const bx = st.mx * .7, by = st.titleY - st.u * .052;
    ctx.fillStyle = P.deep; ctx.fillRect(bx + st.u * .014, by + st.u * .014, boxW, boxH);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, boxW, boxH);
    ctx.lineWidth = st.u * .007; ctx.strokeStyle = P.deep; ctx.strokeRect(bx, by, boxW, boxH);
    ctx.textAlign = 'left'; ctx.fillStyle = P.main;
    lines.forEach((l, i) => ctx.fillText(l, bx + st.u * .035, by + st.u * .058 + i * st.u * .064));
    ctx.restore();
    /* the print itself: a paper sheet with a hard key line laid over
       the repeating motif, so focal elements never fight the discs.
       Ben-Day dots continue inside the sheet at a lighter tint. */
    const sheet = { x: st.x - st.u * .035, y: st.y + st.height * .04,
                    w: st.width + st.u * .07, h: st.noteY - st.u * .075 - (st.y + st.height * .04) };
    ctx.save();
    ctx.fillStyle = P.deep;
    ctx.fillRect(sheet.x + st.u * .016, sheet.y + st.u * .016, sheet.w, sheet.h);
    ctx.fillStyle = '#f8f2e2';
    ctx.fillRect(sheet.x, sheet.y, sheet.w, sheet.h);
    ctx.lineWidth = st.u * .008; ctx.strokeStyle = P.deep;
    ctx.strokeRect(sheet.x, sheet.y, sheet.w, sheet.h);
    ctx.beginPath(); ctx.rect(sheet.x, sheet.y, sheet.w, sheet.h); ctx.clip();
    ctx.globalAlpha = .3;
    K.halftone(ctx, sheet.x, sheet.y + sheet.h * .45, sheet.w, sheet.h * .55,
      P.main, st.u * .03, () => st.u * .0055);
    ctx.globalAlpha = .22;
    K.halftone(ctx, sheet.x, sheet.y, sheet.w, sheet.h * .45,
      P.accent, st.u * .03, () => st.u * .005);
    ctx.restore();
    /* elements as printed icons on the sheet: black key outline, pop
       entrance. The car is drawn by hand: kit wheels detach from the
       body and its window shows the motif through. */
    const boost = st.vertical ? 1.3 : 1.78;
    const big = (m.elements || []).map((e, i) => ({ ...e,
      size: (e.size || 26) * boost * (i === 0 ? 1 : .82), label: undefined }));
    const inner = { ...st, y: sheet.y + sheet.h * .06, height: sheet.h * .82 };
    const drawCar = (x, y, size, color, alpha, scale) => {
      const s2 = size / 2;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.scale(scale, scale);
      ctx.lineJoin = 'round';
      /* body with a proper cabin, hood and trunk */
      ctx.fillStyle = color; ctx.strokeStyle = P.deep; ctx.lineWidth = s2 * .09;
      ctx.beginPath();
      ctx.moveTo(-s2 * 1.02, s2 * .34);
      ctx.lineTo(-s2 * 1.02, s2 * .02); ctx.lineTo(-s2 * .62, -s2 * .08);
      ctx.lineTo(-s2 * .34, -s2 * .52); ctx.lineTo(s2 * .34, -s2 * .52);
      ctx.lineTo(s2 * .58, -s2 * .08); ctx.lineTo(s2 * 1.0, s2 * .04);
      ctx.lineTo(s2 * 1.02, s2 * .34); ctx.closePath();
      ctx.fill(); ctx.stroke();
      /* windows knocked out to paper, split by a pillar */
      ctx.fillStyle = '#f8f2e2';
      ctx.beginPath();
      ctx.moveTo(-s2 * .26, -s2 * .42); ctx.lineTo(-s2 * .04, -s2 * .42);
      ctx.lineTo(-s2 * .04, -s2 * .14); ctx.lineTo(-s2 * .44, -s2 * .14);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s2 * .06, -s2 * .42); ctx.lineTo(s2 * .28, -s2 * .42);
      ctx.lineTo(s2 * .46, -s2 * .14); ctx.lineTo(s2 * .06, -s2 * .14);
      ctx.closePath(); ctx.fill();
      /* door line + handle */
      ctx.strokeStyle = P.deep; ctx.lineWidth = s2 * .045;
      ctx.beginPath(); ctx.moveTo(-s2 * .02, -s2 * .1); ctx.lineTo(-s2 * .02, s2 * .3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s2 * .08, s2 * .02); ctx.lineTo(s2 * .3, s2 * .02); ctx.stroke();
      /* wheels seated in arches: black tyre, paper hub */
      for (const wx of [-s2 * .62, s2 * .62]) {
        ctx.fillStyle = '#f8f2e2';
        ctx.beginPath(); ctx.arc(wx, s2 * .36, s2 * .27, Math.PI, 0); ctx.fill();
        ctx.fillStyle = P.deep;
        ctx.beginPath(); ctx.arc(wx, s2 * .36, s2 * .24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f8f2e2';
        ctx.beginPath(); ctx.arc(wx, s2 * .36, s2 * .1, 0, Math.PI * 2); ctx.fill();
      }
      /* ground key line */
      ctx.strokeStyle = P.deep; ctx.lineWidth = s2 * .06; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-s2 * 1.08, s2 * .62); ctx.lineTo(s2 * 1.08, s2 * .62); ctx.stroke();
      ctx.restore();
    };
    const rawPhase = (item, i, n) => { const cue = K.resolveCue(item, i, {});
      return cue != null ? K.cuePhase(bp, cue, .18) : K.spreadStagger(bp, i, n); };
    big.forEach((e, i) => {
      const phase = K.easeOut(rawPhase(e, i, big.length));
      if (phase <= 0) return;
      const idl = K.idle(t, i * 1.37, st.u * .011 * phase);
      const hl = K.highlightTravel(bp, i, big.length);
      const x = inner.x + e.at[0] / 100 * inner.width + idl.x;
      const y = inner.y + e.at[1] / 100 * inner.height + idl.y;
      const size = Math.min(inner.width, inner.height) * e.size / 100;
      const pop = K.backOut(phase) * idl.scale * (1 + .04 * hl);
      if (e.kind === 'car') drawCar(x, y, size, P[e.tone] || P.main, phase, pop);
      else K.element(ctx, e.kind, x, y, size, P[e.tone] || P.main,
        { alpha: phase, scale: pop, rotate: idl.rotate * 2.5,
          outline: P.deep, outlineWidth: .09 });
    });
    (m.elements || []).forEach((e, i) => {
      /* each label pops at its own element's cue, not in a batch */
      const la = K.clamp((rawPhase(e, i, (m.elements || []).length) - .55) / .3);
      if (!e.label || la <= 0) return;
      const x = inner.x + e.at[0] / 100 * inner.width;
      const size = Math.min(inner.width, inner.height) * big[i].size / 100;
      const y = Math.min(inner.y + e.at[1] / 100 * inner.height + size * .56 + st.u * .03,
                         sheet.y + sheet.h - st.u * .045);
      ctx.font = `800 ${st.u * .027}px Arial, sans-serif`;
      const lw = ctx.measureText(e.label).width + st.u * .045;
      const lx = Math.max(sheet.x + lw / 2 + 4, Math.min(x, sheet.x + sheet.w - lw / 2 - 4));
      ctx.save(); ctx.globalAlpha = la;
      ctx.translate(lx, y); ctx.scale(K.backOut(la), K.backOut(la));
      ctx.translate(-lx, -y);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = P.deep; ctx.lineWidth = st.u * .005;
      ctx.fillRect(lx - lw / 2, y - st.u * .034, lw, st.u * .05);
      ctx.strokeRect(lx - lw / 2, y - st.u * .034, lw, st.u * .05);
      ctx.fillStyle = P.deep; ctx.textAlign = 'center';
      ctx.fillText(e.label, lx, y + st.u * .002);
      ctx.restore();
    });
    /* starburst with the exclamation */
    if (m.burst) {
      const ph = K.backOut(K.cuePhase(bp, .5, .25)) * (1 + .03 * Math.sin(t * 2.2));
      if (ph > 0) {
        const cx = w - st.u * .16, cy = st.y + st.height * .07, R = st.u * .13 * ph;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(-.12 + Math.sin(t * 1.8) * .045);
        ctx.beginPath();
        for (let i = 0; i < 24; i++) {
          const a = i * Math.PI / 12, rr = i % 2 ? R * .72 : R;
          const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#ffffff'; ctx.fill();
        ctx.lineWidth = st.u * .008; ctx.strokeStyle = P.deep; ctx.stroke();
        ctx.fillStyle = P.main; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `900 ${st.u * .045}px 'Arial Black', Arial, sans-serif`;
        ctx.fillText(String(m.burst).toUpperCase(), 0, 0, R * 1.35);
        ctx.restore();
      }
    }
    /* note on a black caption strip */
    if (m.note) {
      ctx.save();
      ctx.font = `800 ${st.u * .03}px Arial, sans-serif`;
      const nw = Math.min(ctx.measureText(m.note).width + st.u * .06, st.mw);
      ctx.fillStyle = P.deep;
      ctx.fillRect(st.mx * .7, st.noteY - st.u * .042, nw, st.u * .062);
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
      ctx.fillText(m.note, st.mx * .7 + st.u * .03, st.noteY, nw - st.u * .05);
      ctx.restore();
    }
    /* continuous motion: halftone dots breathing over the panel */
    ctx.save(); ctx.beginPath(); ctx.rect(sheet.x, sheet.y, sheet.w, sheet.h); ctx.clip();
    ctx.fillStyle = P.accent;
    const stepD = st.u * .055;
    for (let gy = 0; gy < sheet.h / stepD; gy++)
      for (let gx = 0; gx < sheet.w / stepD; gx++) {
        const pulse = .5 + .5 * Math.sin(t * 2.4 + (gx + gy) * .55);
        ctx.globalAlpha = .07 + .12 * pulse;
        ctx.beginPath();
        ctx.arc(sheet.x + gx * stepD, sheet.y + gy * stepD, stepD * .2 * (.6 + .4 * pulse), 0, Math.PI * 2);
        ctx.fill();
      }
    ctx.restore();
  }});
})();
