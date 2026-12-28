/* Silent film: monochrome scene behind dark curtains, iris vignette,
   flicker and scratches, then an ornate intertitle card carries the line. */
(() => {
  const P = { ink: '#141414', main: '#1e1e1e', accent: '#3d3d3d', soft: '#4f4f4f' };
  VES.registerStyle('lemo:silent-film', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const frame = Math.floor(t * 18);
    ctx.fillStyle = '#0a0a0a'; ctx.fillRect(0, 0, w, h);
    /* projected picture area with gate weave */
    const weaveX = (K.hash(frame * 1.7) - .5) * st.u * .006;
    const weaveY = (K.hash(frame * 2.9) - .5) * st.u * .005;
    const px = w * .09 + weaveX, py = st.y - st.height * .04 + weaveY;
    const pw = w * .82, ph = st.height * (st.vertical ? .86 : .82);
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
    const g = ctx.createLinearGradient(0, py, 0, py + ph);
    g.addColorStop(0, '#cfcfcf'); g.addColorStop(.7, '#a9a9a9'); g.addColorStop(1, '#7d7d7d');
    ctx.fillStyle = g; ctx.fillRect(px, py, pw, ph);
    /* backdrop: arched windows + floor boards */
    ctx.fillStyle = '#e6e6e6'; ctx.strokeStyle = '#555'; ctx.lineWidth = st.u * .005;
    for (let i = 0; i < 3; i++) {
      const ww = Math.min(pw * .17, ph * .3), wh = ph * .44;
      const wx = px + pw * (.2 + i * .3) - ww / 2, wy = py + ph * .08;
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh); ctx.lineTo(wx, wy + ww / 2);
      ctx.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0);
      ctx.lineTo(wx + ww, wy + wh); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.moveTo(wx, wy + wh * .38); ctx.lineTo(wx + ww, wy + wh * .38);
      ctx.moveTo(wx, wy + wh * .68); ctx.lineTo(wx + ww, wy + wh * .68);
      ctx.stroke();
      /* sill */
      ctx.fillStyle = '#6f6f6f';
      ctx.fillRect(wx - ww * .08, wy + wh, ww * 1.16, ph * .018);
      ctx.fillStyle = '#e6e6e6';
    }
    const floorY = py + ph * .8;
    ctx.fillStyle = '#8a8a8a'; ctx.fillRect(px, floorY, pw, py + ph - floorY);
    ctx.strokeStyle = 'rgba(40,40,40,.32)'; ctx.lineWidth = st.u * .003;
    for (let i = 0; i < 9; i++) {
      const topX = px + pw * i / 8;
      ctx.beginPath();
      ctx.moveTo(topX, floorY);
      ctx.lineTo(px + pw / 2 + (topX - px - pw / 2) * 1.3, py + ph);
      ctx.stroke();
    }
    /* track line the elements stand on */
    ctx.strokeStyle = 'rgba(30,30,30,.75)'; ctx.lineWidth = st.u * .006;
    ctx.beginPath(); ctx.moveTo(px, py + ph * .84); ctx.lineTo(px + pw, py + ph * .84); ctx.stroke();
    /* elements in monochrome, slight speed-up bob (undercranked) */
    const inner = { ...st, x: px + pw * .05, y: py + ph * .12, width: pw * .9, height: ph * .72 };
    ctx.save();
    ctx.translate(0, Math.abs(Math.sin(t * 18.8)) * -st.u * .006);
    const innerBase = Math.min(inner.width, inner.height);
    const hanging = ['clock', 'sun', 'moon', 'star', 'bird', 'plane', 'rocket', 'cloud'];
    K.elements(ctx, inner, (m.elements || []).map(it => {
      const sizePct = (it.size || 26) * (st.vertical ? .95 : 1.5);
      const sizePx = innerBase * sizePct / 100;
      /* standing elements rest on the track line by their own base;
         hanging ones keep height */
      const bottoms = { train: .46, car: .36, truck: .36, person: .5,
        crowd: .5, building: .5, house: .45, chair: .48, tree: .5 };
      const cy = py + ph * .84 - sizePx * (bottoms[it.kind] ?? .5);
      const atY = hanging.includes(it.kind) ? it.at[1]
        : Math.max(15, Math.min(92, (cy - inner.y) / inner.height * 100));
      return { ...it, size: sizePct,
        at: [50 + (it.at[0] - 50) * (st.vertical ? .9 : 1.08), atY] };
    }), P, bp, { seconds: t, mode: 'rise', allowOverlap: true, outline: 'rgba(240,240,240,.85)', outlineWidth: .035, labelColor: P.ink, labelHalo: 'rgba(230,230,230,.85)' });
    ctx.restore();
    /* flicker */
    ctx.fillStyle = `rgba(255,255,255,${K.hash(frame * 4.3) * .09})`;
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = `rgba(0,0,0,${K.hash(frame * 6.1) * .12})`;
    ctx.fillRect(px, py, pw, ph);
    /* vertical scratches + dust */
    ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const sx = px + K.hash(i * 13.7 + Math.floor(frame / 6)) * pw;
      const sy0 = py + K.hash(i * 7.1 + frame) * ph * .4;
      ctx.beginPath(); ctx.moveTo(sx, sy0);
      ctx.lineTo(sx + (K.hash(i) - .5) * 6, sy0 + ph * (.3 + K.hash(i * 3) * .3)); ctx.stroke();
    }
    ctx.restore();
    /* curtains either side */
    for (const side of [0, 1]) {
      const cw = w * .1;
      const cx0 = side ? w - cw : 0;
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#191919' : '#33302e';
        ctx.beginPath();
        const fx = cx0 + i * cw / 5;
        ctx.moveTo(fx, 0);
        ctx.quadraticCurveTo(fx + cw / 10, h / 2, fx, h);
        ctx.lineTo(fx + cw / 5, h);
        ctx.quadraticCurveTo(fx + cw / 5 + cw / 10, h / 2, fx + cw / 5, 0);
        ctx.closePath(); ctx.fill();
      }
    }
    /* iris vignette closing in a touch at the end */
    const iris = K.clamp((rp - .88) / .12) * .25;
    const rg = ctx.createRadialGradient(w / 2, h * .46, Math.min(w, h) * (.42 - iris), w / 2, h * .46, Math.max(w, h) * .72);
    rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,.92)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
    /* title in period serif */
    ctx.save(); ctx.textAlign = 'center';
    ctx.font = `700 ${st.u * .05}px Georgia, serif`;
    ctx.fillStyle = '#e8e8e8';
    K.wrap(ctx, scene.title, st.mw * .9, 2).forEach((line, i) =>
      ctx.fillText(line, w / 2, st.titleY + i * st.u * .062));
    ctx.restore();
    /* intertitle card rises over the lower picture */
    const cardIn = K.easeInOut(K.clamp((bp - .55) / .3)); /* intertitle lands ~85% */
    if (cardIn > 0 && m.intertitle) {
      const cw = Math.min(st.mw * .92, w * .74), ch = st.u * (st.vertical ? .175 : .135);
      const cx = (w - cw) / 2;
      const cy = Math.min(py + ph + st.u * .025, st.noteY - ch - st.u * .045) + (1 - cardIn) * st.u * .05; /* small rise: .3u dropped the card into the caption zone */
      ctx.save(); ctx.globalAlpha = cardIn;
      ctx.fillStyle = '#101010';
      ctx.fillRect(cx, cy, cw, ch);
      ctx.strokeStyle = '#d8d8d8'; ctx.lineWidth = st.u * .005;
      ctx.strokeRect(cx + st.u * .014, cy + st.u * .014, cw - st.u * .028, ch - st.u * .028);
      ctx.lineWidth = st.u * .0025;
      ctx.strokeRect(cx + st.u * .026, cy + st.u * .026, cw - st.u * .052, ch - st.u * .052);
      /* corner flourishes */
      ctx.fillStyle = '#d8d8d8'; ctx.font = `${st.u * .04}px Georgia, serif`; ctx.textAlign = 'center';
      for (const [fx, fy] of [[cx + st.u * .05, cy + st.u * .062], [cx + cw - st.u * .05, cy + st.u * .062],
                              [cx + st.u * .05, cy + ch - st.u * .03], [cx + cw - st.u * .05, cy + ch - st.u * .03]])
        ctx.fillText('❦', fx, fy);
      ctx.font = `italic 700 ${st.u * .042}px Georgia, serif`;
      const lines = K.wrap(ctx, m.intertitle, cw * .78, 2);
      lines.forEach((line, i) =>
        ctx.fillText(line, w / 2, cy + ch / 2 + (i - (lines.length - 1) / 2) * st.u * .055 + st.u * .015));
      ctx.restore();
    }
    K.note(ctx, st, m.note, '#cfcfcf', { align: 'center', font: 'Georgia, serif', weight: 700 });
    K.grain(ctx, w, h, 1.3, frame + 11, '255,255,255');
  }});
})();
