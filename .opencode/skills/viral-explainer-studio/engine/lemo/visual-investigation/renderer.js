/* Visual investigation: dark evidence wall — pinned monochrome exhibit
   cards joined by red string, one highlighted reading with a red bar. */
(() => {
  const P = { ink: '#f2efe8', main: '#2a2a2e', accent: '#2e3440', soft: '#3d3d45',
              red: '#d92b2b', board: '#17181c' };
  VES.registerStyle('lemo:visual-investigation', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = P.board; ctx.fillRect(0, 0, w, h);
    /* faint board grid + pinned scraps in the corners */
    ctx.strokeStyle = 'rgba(242,239,232,.05)'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += st.u * .09) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += st.u * .09) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    /* case header: small red kicker over a bold white title */
    ctx.save();
    ctx.fillStyle = P.red; ctx.font = `800 ${st.u * .026}px Arial, sans-serif`;
    ctx.fillText('■  EVIDENCE WALL', st.mx, st.titleY - st.u * .052);
    ctx.restore();
    K.title(ctx, st, scene.title, P.ink, { size: .056 });
    const items = m.elements || [];
    const base = Math.min(st.width, st.height);
    /* idle sway lives in centers so cards and string pins move together */
    const centers = items.map((e, i) => {
      const idl = K.idle(t, i * 1.37, st.u * .006);
      return [
        st.x + (50 + (e.at[0] - 50) * (st.vertical ? 1.02 : 1.18)) / 100 * st.width + idl.x,
        st.y + e.at[1] * (st.vertical ? 1.06 : 1) / 100 * st.height + idl.y];
    });
    const cardSize = e => base * (e.size || 28) / 100 * (st.vertical ? .66 : 1.24);
    /* each exhibit: a tilted grainy photo card with a pin */
    items.forEach((e, i) => {
      const phase = K.easeOut(K.spreadStagger(bp, i, items.length)); /* last card lands ~85% */
      if (phase <= 0) return;
      const [cx, cy] = centers[i];
      const size = cardSize(e);
      const cw = size * 1.14, ch = size * 1.24;
      ctx.save();
      ctx.translate(cx, cy + (1 - phase) * st.u * .05);
      ctx.rotate((i % 2 ? 1 : -1) * .045 * phase);
      ctx.globalAlpha = phase;
      ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7;
      ctx.fillStyle = '#ece7da'; ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
      ctx.shadowColor = 'transparent';
      const photo = ctx.createLinearGradient(0, -ch / 2, 0, ch / 2);
      photo.addColorStop(0, '#b9b4a8'); photo.addColorStop(1, '#6e6a60');
      ctx.fillStyle = photo;
      ctx.fillRect(-cw / 2 + cw * .07, -ch / 2 + ch * .06, cw * .86, ch * .68);
      ctx.save();
      ctx.beginPath(); ctx.rect(-cw / 2 + cw * .07, -ch / 2 + ch * .06, cw * .86, ch * .68); ctx.clip();
      K.element(ctx, e.kind, 0, -ch * .12, size * .76, P[e.tone] || P.main,
        { scale: K.backOut(phase), outline: 'rgba(236,231,218,.55)', outlineWidth: .04 });
      ctx.restore();
      if (e.label) {
        ctx.fillStyle = '#26241f'; ctx.textAlign = 'center';
        ctx.font = `700 ${Math.min(st.u * .027, cw * .125)}px 'Courier New', monospace`;
        ctx.fillText(e.label.toUpperCase(), 0, ch * .42, cw * .88);
      }
      /* pin */
      ctx.fillStyle = P.red;
      ctx.beginPath(); ctx.arc(0, -ch / 2 + ch * .045, st.u * .014, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath(); ctx.arc(-st.u * .005, -ch / 2 + ch * .038, st.u * .005, 0, Math.PI * 2); ctx.fill();
      /* continuous pin pulse so the wall never sits frozen */
      ctx.save(); ctx.globalAlpha = .22 + .16 * Math.sin(t * 2.6 + i * 2.1);
      ctx.strokeStyle = P.red; ctx.lineWidth = st.u * .003;
      ctx.beginPath();
      ctx.arc(0, -ch / 2 + ch * .045, st.u * (.024 + .006 * Math.sin(t * 2.6 + i * 2.1)), 0, Math.PI * 2);
      ctx.stroke(); ctx.restore();
      ctx.restore();
    });
    /* string over the cards, pin to pin, so the connection reads */
    ctx.save();
    ctx.strokeStyle = P.red; ctx.lineWidth = st.u * .0045; ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 2;
    for (let i = 0; i + 1 < centers.length; i++) {
      const drawn = K.spreadStagger(bp, i, Math.max(2, centers.length - 1), { start: .3, end: .85 });
      if (drawn <= 0) continue;
      const pinAt = j => {
        const sz = cardSize(items[j]), chh = sz * 1.24;
        const rot = (j % 2 ? 1 : -1) * .045;
        const dy = -chh / 2 + chh * .045;
        return [centers[j][0] - Math.sin(rot) * dy, centers[j][1] + Math.cos(rot) * dy];
      };
      const p1 = pinAt(i), p2 = pinAt(i + 1);
      const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2 + st.u * .04;
      ctx.beginPath(); ctx.moveTo(p1[0], p1[1]);
      for (let q = 1; q <= 24 * drawn; q++) {
        const u = q / 24, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
        ctx.lineTo(a * p1[0] + b * mx + c * p2[0], a * p1[1] + b * my + c * p2[1]);
      }
      ctx.stroke();
    }
    ctx.restore();
    /* highlighted reading: red bar + bold line, wipes in late */
    const read = K.easeOut(K.clamp((bp - .62) / .23)); /* caption lands ~85% */
    if (m.reading && read > 0) {
      ctx.save(); ctx.globalAlpha = read;
      const ry = st.noteY - st.u * .055;
      ctx.fillStyle = P.red; ctx.fillRect(st.mx, ry - st.u * .034, st.u * .012, st.u * .05);
      ctx.fillStyle = 'rgba(217,43,43,.34)';
      ctx.font = `800 ${st.u * .036}px Arial, sans-serif`;
      const tw = Math.min(ctx.measureText(m.reading).width, st.mw - st.u * .05);
      ctx.fillRect(st.mx + st.u * .012, ry - st.u * .036, tw * read + st.u * .028, st.u * .052);
      ctx.fillStyle = P.ink;
      ctx.fillText(m.reading, st.mx + st.u * .032, ry, st.mw - st.u * .05);
      ctx.restore();
    }
    K.note(ctx, st, m.note, 'rgba(242,239,232,.85)',
      { font: "'Courier New', monospace", size: .028 });
    K.grain(ctx, w, h, 1.1, 53, '242,239,232');
    /* continuous motion: slow investigator spotlight sweep */
    ctx.save(); ctx.beginPath(); ctx.rect(st.x, st.y, st.width, st.height); ctx.clip();
    const sweepX = st.x + (((t * .06) % 1.4) - .2) * st.width;
    const sweepG = ctx.createLinearGradient(sweepX - st.u * .18, 0, sweepX + st.u * .18, 0);
    sweepG.addColorStop(0, 'rgba(0,0,0,0)'); sweepG.addColorStop(.5, 'rgba(255,240,210,.07)');
    sweepG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sweepG; ctx.fillRect(st.x, st.y, st.width, st.height);
    ctx.restore();
    K.vignette(ctx, w, h, .42);
  }});
})();
