/* Visual investigation: dark evidence wall — pinned monochrome exhibit
   cards joined by red string, one highlighted reading with a red bar. */
(() => {
  const P = { ink: '#eceae4', main: '#2a2c30', accent: '#3a3e45', soft: '#4a4f57',
              red: '#ff4a2e', board: '#0b0c0e', panel: '#141619', hair: '#2e3238' };
  VES.registerStyle('lemo:visual-investigation', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = P.board; ctx.fillRect(0, 0, w, h);
    /* cold desk: hairline panel grid, sources greyscale */
    ctx.strokeStyle = 'rgba(46,50,56,.5)'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += st.u * .09) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += st.u * .09) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    /* case header: small red kicker over a bold white title */
    ctx.save();
    ctx.fillStyle = P.red; ctx.font = `800 ${st.u * .026}px Arial, sans-serif`;
    ctx.fillText('■  VISUAL INVESTIGATION', st.mx, st.titleY - st.u * .052);
    ctx.restore();
    K.title(ctx, st, scene.title, P.ink, { size: .056 });
    const items = m.elements || [];
    const base = Math.min(st.width, st.height);
    /* layouts change on cuts; the camera itself never moves */
    const centers = items.map(e => [
      st.x + (50 + (e.at[0] - 50) * (st.vertical ? 1.02 : 1.18)) / 100 * st.width,
      st.y + e.at[1] * (st.vertical ? 1.06 : 1) / 100 * st.height]);
    const cardSize = e => base * (e.size || 28) / 100 * (st.vertical ? .66 : 1.24);
    /* each exhibit: a tilted grainy photo card with a pin */
    items.forEach((e, i) => {
      /* elements cut in with a short flash; nothing flies or bounces */
      const cutAt = .08 + i * (.62 / Math.max(1, items.length));
      const phase = bp >= cutAt ? 1 : 0;
      if (phase <= 0) return;
      const flash = Math.max(0, 1 - (bp - cutAt) / .04);
      const [cx, cy] = centers[i];
      const size = cardSize(e);
      const cw = size * 1.14, ch = size * 1.24;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = 1;
      ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7;
      ctx.fillStyle = '#e4e0d4'; ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
      ctx.shadowColor = 'transparent';
      const photo = ctx.createLinearGradient(0, -ch / 2, 0, ch / 2);
      photo.addColorStop(0, '#b9b4a8'); photo.addColorStop(1, '#6e6a60');
      ctx.fillStyle = photo;
      ctx.fillRect(-cw / 2 + cw * .07, -ch / 2 + ch * .06, cw * .86, ch * .68);
      ctx.save();
      ctx.beginPath(); ctx.rect(-cw / 2 + cw * .07, -ch / 2 + ch * .06, cw * .86, ch * .68); ctx.clip();
      K.element(ctx, e.kind, 0, -ch * .12, size * .76, P[e.tone] || P.main,
        { outline: 'rgba(228,224,212,.55)', outlineWidth: .04 });
      if (flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${.35 * flash})`;
        ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
      }
      ctx.restore();
      if (e.label) {
        ctx.fillStyle = '#26241f'; ctx.textAlign = 'center';
        ctx.font = `700 ${Math.min(st.u * .027, cw * .125)}px 'Courier New', monospace`;
        ctx.fillText(e.label.toUpperCase(), 0, ch * .42, cw * .88);
      }
      /* source tag: mono timecode, one per piece of evidence */
      ctx.fillStyle = '#8b9097'; ctx.textAlign = 'left';
      ctx.font = `600 ${st.u * .02}px monospace`;
      ctx.fillText('SRC ' + String(i + 1).padStart(2, '0'), -cw / 2 + cw * .07, -ch / 2 + ch * .045);
      ctx.restore();
    });
    /* red only points: a circle drawn clockwise around the decisive
       exhibit, plus the shared-clock playhead under the evidence */
    if (centers.length) {
      const target = centers[centers.length - 1];
      const tSize = cardSize(items[items.length - 1]);
      const circleP = K.easeOut(K.clamp((bp - .55) / .2));
      if (circleP > 0) {
        ctx.save();
        ctx.strokeStyle = P.red; ctx.lineWidth = Math.max(2.5, st.u * .006);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(target[0], target[1], tSize * .72, tSize * .8, 0,
          -Math.PI / 2, -Math.PI / 2 + circleP * Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      /* shared clock: tick ruler + red playhead easing across the beat */
      const clockY = st.noteY - st.u * .11;
      ctx.save();
      ctx.strokeStyle = P.hair; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(st.mx, clockY); ctx.lineTo(st.mx + st.mw, clockY); ctx.stroke();
      ctx.fillStyle = P.soft;
      for (let i = 0; i <= 20; i++) {
        const tx = st.mx + st.mw * i / 20;
        ctx.fillRect(tx, clockY - (i % 5 === 0 ? st.u * .018 : st.u * .01), 1,
          i % 5 === 0 ? st.u * .018 : st.u * .01);
      }
      const headX = st.mx + st.mw * K.easeInOut(bp);
      ctx.fillStyle = P.red;
      ctx.fillRect(headX - 1, clockY - st.u * .03, 2.5, st.u * .045);
      ctx.font = `600 ${st.u * .02}px monospace`; ctx.textAlign = 'left';
      const secs = Math.floor(bp * (scene.durationSec || 6));
      ctx.fillText('T+' + String(Math.floor(secs / 60)).padStart(2, '0') + ':' +
        String(secs % 60).padStart(2, '0'), Math.min(headX + st.u * .015, st.mx + st.mw - st.u * .11),
        clockY - st.u * .036);
      ctx.restore();
    }
    /* highlighted reading: red bar + bold line, wipes in late */
    const read = K.easeOut(K.clamp((bp - .62) / .23)); /* caption lands ~85% */
    if (m.reading && read > 0) {
      ctx.save(); ctx.globalAlpha = read;
      const ry = st.noteY - st.u * .055;
      ctx.fillStyle = P.red; ctx.fillRect(st.mx, ry - st.u * .034, st.u * .012, st.u * .05);
      ctx.fillStyle = 'rgba(255,74,46,.34)';
      ctx.font = `800 ${st.u * .036}px Arial, sans-serif`;
      const tw = Math.min(ctx.measureText(m.reading).width, st.mw - st.u * .05);
      ctx.fillRect(st.mx + st.u * .012, ry - st.u * .036, tw * read + st.u * .028, st.u * .052);
      ctx.fillStyle = P.ink;
      ctx.fillText(m.reading, st.mx + st.u * .032, ry, st.mw - st.u * .05);
      ctx.restore();
    }
    K.note(ctx, st, m.note, 'rgba(236,234,228,.85)',
      { font: "'Courier New', monospace", size: .028 });
    K.grain(ctx, w, h, 1.1, 53, '236,234,228');
    K.vignette(ctx, w, h, .42);
  }});
})();
