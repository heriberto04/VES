/* Five-second microgame: purple stage, framed game screen, one huge
   instruction word, draining timer bar, OK! stamp on success. */
(() => {
  const P = { ink: '#2b1055', main: '#2ec4b6', accent: '#ff3860', soft: '#ffd23f' };
  /* Catcher: arms raised to catch, jointed legs in a ready stance,
     face looking up. Feet at feetY, height = size. */
  function catcher(ctx, cx, feetY, size, color, t, panic) {
    const s = size / 2;
    const squash = 1 - Math.abs(Math.sin(t * 12.56 * panic)) * .06;
    ctx.save(); ctx.translate(cx, feetY); ctx.scale(1, squash);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .2; /* legs, knee bend */
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * s * .14, -s * .72);
      ctx.lineTo(side * s * .34, -s * .38);
      ctx.lineTo(side * s * .3, -s * .08);
      ctx.stroke();
      ctx.fillStyle = '#ff3860'; /* shoe */
      ctx.beginPath();
      ctx.ellipse(side * s * .36, -s * .05, s * .2, s * .09, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = P.ink; ctx.lineWidth = s * .05; ctx.stroke();
      ctx.lineWidth = s * .2;
    }
    ctx.fillStyle = color; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .07;
    ctx.beginPath(); /* torso: shoulders tapering to waist */
    ctx.moveTo(-s * .4, -s * 1.42); ctx.lineTo(s * .4, -s * 1.42);
    ctx.lineTo(s * .3, -s * .66); ctx.lineTo(-s * .3, -s * .66);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; /* chest stripe */
    ctx.fillRect(-s * .37, -s * 1.18, s * .74, s * .16);
    const reach = Math.sin(t * 12.56 * panic) * s * .07;
    for (const side of [-1, 1]) { /* arms up, elbows bent, hands open */
      ctx.strokeStyle = color; ctx.lineWidth = s * .19;
      ctx.beginPath();
      ctx.moveTo(side * s * .36, -s * 1.36);
      ctx.lineTo(side * s * .66, -s * 1.62 + reach * side);
      ctx.lineTo(side * s * .52, -s * 2.02 + reach * side);
      ctx.stroke();
      ctx.fillStyle = '#f2c49b'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .05;
      ctx.beginPath(); ctx.arc(side * s * .52, -s * 2.06 + reach * side, s * .14, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#f2c49b'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .06;
    ctx.beginPath(); ctx.arc(0, -s * 1.72, s * .31, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.ink; /* hair tuft */
    ctx.beginPath(); ctx.arc(0, -s * 1.86, s * .3, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(0, -s * 2.02, -s * .29, -s * 1.86); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.ink; /* eyes looking up + open mouth */
    ctx.beginPath(); ctx.arc(-s * .12, -s * 1.8, s * .045, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * .12, -s * 1.8, s * .045, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -s * 1.58, s * .09, s * .12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function starPiece(ctx, cx, cy, size, color, t) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(t * 6.28) * .08);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * .52 : s;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .09; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.beginPath(); ctx.ellipse(-s * .24, -s * .34, s * .2, s * .11, -.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.ink; /* face */
    ctx.beginPath(); ctx.arc(-s * .17, -s * .02, s * .06, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * .17, -s * .02, s * .06, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .06; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, s * .1, s * .18, Math.PI * .15, Math.PI * .85); ctx.stroke();
    ctx.restore();
  }
  function heartPiece(ctx, cx, cy, size, color) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, s * .88);
    ctx.bezierCurveTo(-s * 1.18, s * .05, -s * .74, -s * .98, 0, -s * .34);
    ctx.bezierCurveTo(s * .74, -s * .98, s * 1.18, s * .05, 0, s * .88);
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .09; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.ellipse(-s * .42, -s * .42, s * .2, s * .12, -.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  VES.registerStyle('lemo:microgame', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* purple stage with radiating wedges */
    ctx.fillStyle = '#5b1e9e'; ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, st.y + st.height * .5);
    ctx.rotate(t * .1);
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,56,150,.16)' : 'rgba(80,40,200,.25)';
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, Math.max(w, h), i * Math.PI / 8, (i + 1) * Math.PI / 8);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* game screen frame */
    const fx = st.x, fy = h * (st.vertical ? .2 : .24);
    const fw = st.width, fh = h * (st.vertical ? .52 : .52);
    /* stage floor ellipse, its top tucked under the frame's bottom edge */
    ctx.fillStyle = '#e83e9b';
    ctx.beginPath();
    ctx.ellipse(w / 2, fy + fh + st.u * .045, w * .46, st.u * .055, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .008;
    K.rounded(ctx, fx - st.u * .018, fy - st.u * .018, fw + st.u * .036, fh + st.u * .036, st.u * .035);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d8f3e8';
    K.rounded(ctx, fx, fy, fw, fh, st.u * .025); ctx.fill();
    ctx.save();
    K.rounded(ctx, fx, fy, fw, fh, st.u * .025); ctx.clip();
    /* checker ground inside screen: tiles stay near-square and the
       grid ends exactly on the frame's inner edges */
    const gy = fy + fh * .78;
    const rowsG = 2, rowH = (fy + fh - gy) / rowsG;
    const colsG = Math.max(8, Math.round(fw / rowH)), tile = fw / colsG;
    for (let r = 0; r < rowsG; r++) for (let c = 0; c < colsG; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#7bc96f' : '#94d98a';
      ctx.fillRect(fx + c * tile, gy + r * rowH, tile + 1, rowH + 1);
    }
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < 3; i++) {
      const cx = fx + fw * ((.18 + i * .32 + t * .03) % 1.1);
      const cy = fy + fh * (.14 + (i % 2) * .12);
      ctx.beginPath();
      ctx.ellipse(cx, cy, st.u * .055, st.u * .024, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + st.u * .04, cy + st.u * .008, st.u * .04, st.u * .02, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    /* game pieces react: bounce harder as time runs out. Drawn manually
       so ground pieces stand on the checker ground and labels sit clear
       of the piece below them. */
    const panic = 1 + K.clamp((rp - .55) / .4) * 1.6;
    const bounce = Math.abs(Math.sin(t * 12.56 * panic)) * st.u * .012 * panic;
    const base = Math.min(fw, fh) * (st.vertical ? 1.02 : 1.02);
    const placed = (m.elements || []).map((item, i) => {
      const size = base * (item.size || 26) / 100;
      const grounded = item.at[1] >= 62;
      let x = fx + fw * .06 + item.at[0] / 100 * fw * .88;
      x = Math.max(fx + size * .55, Math.min(fx + fw - size * .55, x));
      let y = fy + fh * .08 + item.at[1] / 100 * fh * .62;
      if (grounded) y = gy - size * .5;
      return { item, i, size, x, y, grounded };
    });
    /* flying pieces keep a clear gap above the catcher's raised hands */
    for (const p of placed) if (!p.grounded) {
      for (const q of placed) if (q.grounded && Math.abs(p.x - q.x) < (p.size + q.size) * .55)
        p.y = Math.min(p.y, gy - q.size * 1.12 - p.size * .52);
      p.y = Math.max(fy + p.size * .58, p.y);
    }
    for (const { item, i, size, x, y, grounded } of placed) {
      const phase = K.easeOut(K.stagger(rp, i, .09, .45));
      if (phase <= 0) continue;
      const pop = Math.max(.05, K.backOut(phase));
      ctx.save(); ctx.globalAlpha = phase;
      if (item.kind === 'person') catcher(ctx, x, gy, size * pop, P[item.tone] || P.main, t, panic);
      else if (item.kind === 'star') starPiece(ctx, x, y - bounce, size * pop, P[item.tone] || P.soft, t);
      else if (item.kind === 'heart') heartPiece(ctx, x, y - bounce, size * pop, P[item.tone] || P.accent);
      else K.element(ctx, item.kind, x, y - bounce, size, P[item.tone] || P.main,
        { alpha: 1, scale: pop, outline: P.ink, outlineWidth: .09 });
      ctx.restore();
      if (phase > .85 && item.label) {
        ctx.save(); ctx.font = `800 ${st.u * .028}px sans-serif`;
        const lw = ctx.measureText(item.label).width + st.u * .04;
        let ly = grounded ? gy + rowH * .34 : y - size * .62 - st.u * .05;
        let lx = x;
        if (ly < fy + st.u * .045) { /* beside the piece, clear of hands/head */
          ly = y - st.u * .02;
          lx = Math.max(fx + lw / 2 + st.u * .02, x - size * .78);
        }
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .0035;
        K.rounded(ctx, lx - lw / 2, ly, lw, st.u * .046, st.u * .01); ctx.fill(); ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(item.label, lx, ly + st.u * .033);
        ctx.restore();
      }
    }
    /* confetti burst on success */
    if (rp > .72) {
      const cols = [P.accent, P.soft, P.main, '#ff8a3d', '#7b61c9'];
      for (let i = 0; i < 42; i++) {
        const a = K.hash(i * 3.3) * Math.PI * 2;
        const dist = K.easeOut(K.clamp((rp - .72) / .22)) * st.u * (.12 + K.hash(i * 7.1) * .3);
        const px = w / 2 + Math.cos(a) * dist;
        const py = fy + fh * .45 + Math.sin(a) * dist * .7 + (t - .72) * st.u * .25;
        ctx.save(); ctx.translate(px, py); ctx.rotate(t * 9 + i);
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(-st.u * .011, -st.u * .006, st.u * .022, st.u * .012);
        ctx.restore();
      }
    }
    ctx.restore();
    /* lives icons inside the frame's top-right corner */
    for (let i = 0; i < 3; i++) {
      const lx = fx + fw - st.u * (.05 + i * .075), ly = fy + st.u * .05;
      ctx.fillStyle = '#3d1470'; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = st.u * .004;
      ctx.beginPath(); ctx.arc(lx, ly, st.u * .03, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      K.element(ctx, 'heart', lx, ly, st.u * .038, i === 2 && rp > .8 ? '#6e5a8a' : P.accent);
    }
    /* instruction marquee */
    const word = String(m.instruction || 'GO!').toUpperCase();
    const inPhase = K.backOut(K.clamp(rp / .16));
    ctx.save();
    ctx.translate(w / 2, fy - st.u * .035);
    ctx.scale(inPhase, inPhase);
    ctx.rotate(Math.sin(t * 6.28) * .02);
    ctx.font = `900 ${st.u * .075}px sans-serif`;
    const tw = Math.min(st.mw * .92, ctx.measureText(word).width + st.u * .12);
    ctx.fillStyle = P.ink;
    K.rounded(ctx, -tw / 2, -st.u * .062, tw, st.u * .124, st.u * .03); ctx.fill();
    ctx.strokeStyle = '#ff71ce'; ctx.lineWidth = st.u * .007;
    K.rounded(ctx, -tw / 2, -st.u * .062, tw, st.u * .124, st.u * .03); ctx.stroke();
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ff2e9a'; ctx.lineWidth = st.u * .012;
    ctx.strokeText(word, 0, st.u * .028, tw - st.u * .06);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(word, 0, st.u * .028, tw - st.u * .06);
    ctx.restore();
    /* OK! stamp */
    const ok = K.clamp((rp - .74) / .12);
    if (ok > 0) {
      ctx.save();
      ctx.translate(fx + fw - st.u * .09, fy + fh - st.u * .09);
      ctx.rotate(-.18);
      const s = K.backOut(ok);
      ctx.scale(s, s);
      ctx.fillStyle = '#2fbf71'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = st.u * .008;
      ctx.beginPath(); ctx.arc(0, 0, st.u * .062, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `900 ${st.u * .052}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('OK!', 0, st.u * .019);
      ctx.restore();
    }
    /* timer bar: drains across the scene, flashes red when low */
    const remain = 1 - bp;
    const barY = fy + fh + st.u * .13, barH = st.u * .032;
    ctx.fillStyle = 'rgba(20,6,48,.85)';
    K.rounded(ctx, st.mx, barY, st.mw, barH, barH / 2); ctx.fill();
    const low = remain < .25;
    ctx.fillStyle = low ? (Math.floor(t * 10) % 2 ? '#ff3860' : '#ff8a3d') : '#2fbf71';
    if (remain > .01) {
      K.rounded(ctx, st.mx + 3, barY + 3, Math.max(barH, (st.mw - 6) * remain), barH - 6, (barH - 6) / 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      const sx = st.mx + st.mw * i / 5;
      ctx.beginPath(); ctx.moveTo(sx, barY + 3); ctx.lineTo(sx, barY + barH - 3); ctx.stroke();
    }
    /* scene title small at top, note under timer */
    K.title(ctx, st, scene.title, '#ffffff', { align: 'center', size: .04 });
    if (m.note) {
      ctx.save(); ctx.fillStyle = '#ffe3f4'; ctx.textAlign = 'center';
      ctx.font = `800 ${st.u * .03}px sans-serif`;
      ctx.fillText(m.note, w / 2, barY + barH + st.u * .055, st.mw);
      ctx.restore();
    }
  }});
})();
