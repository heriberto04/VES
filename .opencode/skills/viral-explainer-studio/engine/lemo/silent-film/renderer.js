/* Silent film: an engraved-illustration print projected in a
   picture house. A 4:3 print flickers and weaves between velvet
   curtains; ink line and silver wash with hatching, never a sepia
   filter. Nobody speaks: beats are told by action in wide shots
   and by a full intertitle card that replaces the picture. */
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
    const items0 = m.elements || [];
    const seedStr = String(scene.title || '') + '|' + String(m.intertitle || '') +
      '|' + items0.map(e => e.kind).join(',');
    let seedH = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      seedH ^= seedStr.charCodeAt(i); seedH = Math.imul(seedH, 16777619);
    }
    const seed = seedH >>> 0;
    const prevSame = window.__PREV_SCENE__ &&
      window.__PREV_SCENE__.visualStyle === 'lemo:silent-film';
    const frame = Math.floor(t * 18);
    ctx.fillStyle = '#0a0a0a'; ctx.fillRect(0, 0, w, h);
    /* a true 4:3 print in the gate; the rest of the frame is the
       picture house. Portrait: print spans the width, valance and
       footlights above/below. Landscape: curtains either side. */
    const weaveX = (K.hash(frame * 1.7) - .5) * st.u * .006;
    const weaveY = (K.hash(frame * 2.9) - .5) * st.u * .005;
    let pw, ph;
    if (st.vertical) { pw = w * .94; ph = pw * .75; }
    else { ph = h * .72; pw = ph * 4 / 3; }
    const px = (w - pw) / 2 + weaveX;
    const py = (st.vertical ? h * .23 : h * .09) + weaveY;
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
    const g = ctx.createLinearGradient(0, py, 0, py + ph);
    g.addColorStop(0, '#cfcfcf'); g.addColorStop(.7, '#a9a9a9'); g.addColorStop(1, '#7d7d7d');
    ctx.fillStyle = g; ctx.fillRect(px, py, pw, ph);
    /* backdrop set per scene: 0 arched windows, 1 skyline, 2 hills */
    const setKind = seed % 3;
    if (setKind === 1) {
      ctx.fillStyle = '#9a9a9a';
      const sr = K.rng(seed % 997 + 3);
      for (let i = 0; i < 9; i++) {
        const bw2 = pw * (.07 + sr() * .08), bh2 = ph * (.3 + sr() * .42);
        const bx2 = px + i * pw / 8.4;
        ctx.fillRect(bx2, py + ph * .8 - bh2, bw2, bh2);
        ctx.fillStyle = '#e6e6e6';
        for (let wy2 = 0; wy2 < 4; wy2++) for (let wx2 = 0; wx2 < 2; wx2++)
          if (sr() > .4) ctx.fillRect(bx2 + bw2 * (.18 + wx2 * .42),
            py + ph * .8 - bh2 + bh2 * (.12 + wy2 * .22), bw2 * .2, bh2 * .12);
        ctx.fillStyle = '#9a9a9a';
      }
    } else if (setKind === 2) {
      ctx.fillStyle = '#a8a8a8';
      ctx.beginPath(); ctx.moveTo(px, py + ph * .8);
      for (let i = 0; i <= 6; i++)
        ctx.quadraticCurveTo(px + pw * (i + .5) / 6, py + ph * (.34 + K.hash(seed + i) * .2),
          px + pw * (i + 1) / 6, py + ph * .8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(60,60,60,.32)'; ctx.lineWidth = st.u * .003;
      for (let i = 0; i < 26; i++) { /* engraved slope hatching */
        const hx = px + K.hash(seed + i * 3) * pw;
        const hy = py + ph * (.5 + K.hash(seed + i * 7) * .28);
        ctx.beginPath(); ctx.moveTo(hx, hy);
        ctx.lineTo(hx + st.u * .03, hy + st.u * .035); ctx.stroke();
      }
    }
    /* backdrop: arched windows + floor boards */
    ctx.fillStyle = '#e6e6e6'; ctx.strokeStyle = '#555'; ctx.lineWidth = st.u * .005;
    for (let i = 0; i < (setKind === 0 ? 3 : 0); i++) {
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
      const sizePct = (it.size || 26) * (st.vertical ? 1.25 : 1.7);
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
    /* engraved hatching over the silver wash: diagonal ink lines,
       denser toward the floor, so the drawing itself is engraved */
    ctx.save();
    ctx.strokeStyle = 'rgba(30,30,30,.16)'; ctx.lineWidth = 1;
    for (let hx = px - ph; hx < px + pw; hx += st.u * .022) {
      ctx.beginPath(); ctx.moveTo(hx, py + ph); ctx.lineTo(hx + ph * .5, py + ph * .5); ctx.stroke();
    }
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
    /* velvet curtains either side of the print (valance in portrait) */
    if (st.vertical) {
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = i % 2 ? '#191919' : '#33302e';
        ctx.beginPath();
        const fx = i * w / 9;
        ctx.moveTo(fx, 0); ctx.lineTo(fx + w / 9, 0);
        ctx.quadraticCurveTo(fx + w / 18, h * .1, fx, h * .075);
        ctx.closePath(); ctx.fill();
      }
    }
    for (const side of [0, 1]) {
      const cw = Math.max(w * .04, (w - pw) / 2 + st.u * .01);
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
    ctx.font = `700 ${st.u * .042}px Georgia, serif`;
    ctx.fillStyle = '#e8e8e8';
    K.wrap(ctx, scene.title, st.mw * .9, 1).forEach((line, i) =>
      ctx.fillText(line, w / 2, (st.vertical ? h * .145 : h * .062) + i * st.u * .062));
    ctx.restore();
    /* intertitle card rises over the lower picture */
    const cardIn = K.easeInOut(K.clamp((bp - .58) / .27)); /* card lands ~85% */
    if (cardIn > 0 && m.intertitle) {
      /* the intertitle is a full card: it replaces the picture in
         the gate, same 4:3, instead of a banner over it */
      const cw = pw, ch = ph;
      const cx = px, cy = py;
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
      ctx.font = `italic 700 ${st.u * .052}px Georgia, serif`;
      /* small caps scene title on the card, so consecutive cards
         are distinct prints, not identical black */
      ctx.font = `700 ${st.u * .026}px Georgia, serif`;
      ctx.fillText(String(scene.title || '').toUpperCase(), w / 2, cy + ch * .16, cw * .8);
      ctx.font = `italic 700 ${st.u * .052}px Georgia, serif`;
      const lines = K.wrap(ctx, m.intertitle, cw * .72, 3);
      lines.forEach((line, i) =>
        ctx.fillText(line, w / 2, cy + ch / 2 + (i - (lines.length - 1) / 2) * st.u * .055 + st.u * .015));
      ctx.restore();
    }
    if (m.note) {
      ctx.save(); ctx.fillStyle = '#cfcfcf'; ctx.textAlign = 'center';
      ctx.font = `700 ${st.u * .03}px Georgia, serif`;
      K.wrap(ctx, m.note, st.mw, 1).forEach(line =>
        ctx.fillText(line, w / 2, Math.min(py + ph + st.u * .055, h * .88)));
      ctx.restore();
    }
    K.grain(ctx, w, h, 1.3, frame + 11, '255,255,255');
    /* scene entrance: iris opens on the new print */
    if (prevSame && bp < .16) {
      const open = K.easeOut(bp / .16);
      ctx.save();
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.arc(w / 2, py + ph / 2, Math.max(w, h) * .75 * open, 0, Math.PI * 2, true);
      ctx.fill();
      ctx.restore();
    }
  }});
})();
