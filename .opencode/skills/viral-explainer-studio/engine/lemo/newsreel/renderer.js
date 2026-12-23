/* Newsreel: monochrome reported scene inside a sprocketed film frame,
   gate weave, scratches, a circled detail and a period intertitle card. */
(() => {
  const P = { ink: '#171410', main: '#2b2620', accent: '#4e4638', soft: '#a89a86',
              paper: '#e9e2d2' };
  VES.registerStyle('lemo:newsreel', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#0d0c0a'; ctx.fillRect(0, 0, w, h);
    /* sprocket holes marching down both edges */
    const holeW = w * .032, holeH = st.u * .045, gap = st.u * .085;
    const off = (t * gap * 2) % gap;
    ctx.fillStyle = 'rgba(207,199,180,.5)';
    for (const hx of [w * .016, w - w * .016 - holeW]) {
      for (let y = -gap + off; y < h; y += gap) {
        K.rounded(ctx, hx, y, holeW, holeH, holeW * .35); ctx.fill();
      }
    }
    /* headline as a theatre marquee line above the frame */
    ctx.save();
    ctx.fillStyle = P.paper; ctx.textAlign = 'center';
    ctx.font = `700 ${st.u * .052}px Georgia, 'Times New Roman', serif`;
    K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .92, 2)
      .forEach((line, i) => ctx.fillText(line, w / 2, st.titleY + i * st.u * .062));
    ctx.strokeStyle = 'rgba(233,226,210,.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w * .18, st.titleY + st.u * .028); ctx.lineTo(w * .82, st.titleY + st.u * .028);
    ctx.stroke(); ctx.restore();
    /* the film frame itself, with gate weave */
    const fx = w * .085, fw = w * .83, fy = st.y, fh = st.height;
    const weaveX = Math.sin(t * 37) * st.u * .0016, weaveY = Math.cos(t * 29) * st.u * .0016;
    ctx.save();
    K.rounded(ctx, fx, fy, fw, fh, st.u * .035); ctx.clip();
    const sky = ctx.createLinearGradient(0, fy, 0, fy + fh);
    sky.addColorStop(0, '#d8d0bd'); sky.addColorStop(.62, '#b3a98f'); sky.addColorStop(1, '#7d7461');
    ctx.fillStyle = sky; ctx.fillRect(fx, fy, fw, fh);
    /* distant rooftops + ground, the reported place */
    ctx.fillStyle = 'rgba(70,63,52,.55)';
    const rand = K.rng(41);
    for (let x = fx; x < fx + fw;) {
      const bw = fw * (.05 + rand() * .07), bh = fh * (.16 + rand() * .22);
      ctx.fillRect(x, fy + fh * .82 - bh, bw, bh); x += bw + fw * .008;
    }
    ctx.fillStyle = 'rgba(43,38,32,.75)';
    ctx.fillRect(fx, fy + fh * .82, fw, fh * .18);
    ctx.translate(weaveX, weaveY);
    const inner = { ...st, x: fx + fw * .05, y: fy + fh * .06, width: fw * .9, height: fh * .78 };
    /* subjects scaled to fill the frame (landscape short-side sizing
       shrinks them) and grounded on the street line at fh*.82 */
    const boost = st.vertical ? 1.14 : 1.86;
    const grounded = { crowd: .5, person: .5, building: .5, house: .45, factory: .45,
      castle: .47, car: .36, truck: .36, train: .46, tree: .5, flag: .5, chair: .48 };
    const ibase = Math.min(inner.width, inner.height);
    const groundY = fy + fh * .82;
    const items = (m.elements || []).map(e => {
      const size = ibase * (e.size || 26) / 100 * boost;
      return { ...e, size: (e.size || 26) * boost, label: undefined,
        at: [50 + (e.at[0] - 50) * (st.vertical ? 1.02 : .94),
             grounded[e.kind] != null
               ? (groundY - size * grounded[e.kind] - inner.y) / inner.height * 100
               : e.at[1]] };
    });
    /* a flag mounts on the building's roof, pole base on the roofline */
    const flagI = items.findIndex(e => e.kind === 'flag');
    const bldI = items.findIndex(e => e.kind === 'building');
    if (flagI >= 0 && bldI >= 0) {
      const bSize = ibase * items[bldI].size / 100;
      const fSize = ibase * items[flagI].size / 100;
      items[flagI].at = [
        items[bldI].at[0] - bSize * .3 / inner.width * 100 + fSize * .36 / inner.width * 100,
        (groundY - bSize - fSize / 2 - inner.y) / inner.height * 100];
    }
    K.elements(ctx, inner, items, P, bp,
      { seconds: t, mode: 'rise', allowOverlap: true, outline: 'rgba(233,226,210,.65)', outlineWidth: .045, labelColor: '#f2ecdc' });
    /* hero label in the street band under its subject, clear of the circle */
    const heroItem = items[0];
    if (heroItem && (m.elements || [])[0] && m.elements[0].label && rp > .5) {
      ctx.save(); ctx.textAlign = 'center';
      ctx.font = `italic 600 ${st.u * .03}px Georgia, serif`;
      const lx = inner.x + heroItem.at[0] / 100 * inner.width;
      const lw = Math.min(ctx.measureText(m.elements[0].label).width, inner.width * .5);
      ctx.fillStyle = 'rgba(20,17,13,.72)';
      ctx.fillRect(lx - lw / 2 - st.u * .018, groundY + fh * .055 - st.u * .034,
                   lw + st.u * .036, st.u * .046);
      ctx.fillStyle = '#f2ecdc';
      ctx.fillText(m.elements[0].label, lx, groundY + fh * .055, inner.width * .5);
      ctx.restore();
    }
    /* white grease-pencil circle around the hero detail, drawn on late */
    const hero = (m.elements || [])[0];
    const circ = K.clamp((rp - .45) / .3);
    if (hero && circ > 0) {
      const hx = inner.x + items[0].at[0] / 100 * inner.width;
      const hy = inner.y + items[0].at[1] / 100 * inner.height;
      const r = Math.min(inner.width, inner.height) * (items[0].size || 30) / 100;
      ctx.save();
      ctx.strokeStyle = 'rgba(250,247,238,.92)'; ctx.lineWidth = st.u * .006; ctx.lineCap = 'round';
      ctx.beginPath();
      /* ellipse matched to the subject's width/height, not a tall circle */
      ctx.ellipse(hx, hy - r * .06, r * .54, r * .38, -.1, -.4, -.4 + Math.PI * 2 * K.easeOut(circ));
      ctx.stroke(); ctx.restore();
    }
    /* scratches, dust, flicker */
    ctx.save();
    ctx.globalAlpha = .06 + .05 * Math.abs(Math.sin(t * 43));
    ctx.fillStyle = '#fff8e6'; ctx.fillRect(fx, fy, fw, fh);
    ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(20,17,13,.2)'; ctx.lineWidth = 1;
    const sr = K.rng(97);
    for (let i = 0; i < 5; i++) {
      const sx = fx + sr() * fw;
      ctx.beginPath(); ctx.moveTo(sx, fy + sr() * fh * .3);
      ctx.lineTo(sx + (sr() - .5) * 4, fy + fh * (.55 + sr() * .45)); ctx.stroke();
    }
    ctx.restore();
    K.vignette(ctx, w, h, .5);
    ctx.restore();
    ctx.strokeStyle = 'rgba(233,226,210,.35)'; ctx.lineWidth = 2;
    K.rounded(ctx, fx, fy, fw, fh, st.u * .035); ctx.stroke();
    /* intertitle card overlapping the frame's lower edge */
    const card = K.easeOut(K.clamp((bp - .5) / .35)); /* intertitle lands ~85% */
    if (m.intertitle && card > 0) {
      const cw = Math.min(fw * .86, st.u * .95), ch = st.u * .13;
      const cx = w / 2 - cw / 2, cy = fy + fh - ch * .72 + (1 - card) * st.u * .05;
      ctx.save(); ctx.globalAlpha = card;
      ctx.fillStyle = '#14110d'; ctx.fillRect(cx, cy, cw, ch);
      ctx.strokeStyle = P.paper; ctx.lineWidth = 2; ctx.strokeRect(cx + 5, cy + 5, cw - 10, ch - 10);
      ctx.lineWidth = 1; ctx.strokeRect(cx + 10, cy + 10, cw - 20, ch - 20);
      ctx.fillStyle = P.paper; ctx.textAlign = 'center';
      ctx.font = `700 ${st.u * .042}px Georgia, 'Times New Roman', serif`;
      ctx.fillText(String(m.intertitle).toUpperCase(), w / 2, cy + ch * .63, cw - st.u * .08);
      ctx.restore();
    }
    /* note on the standard note band: +.08u put it in the subtitle zone */
    K.note(ctx, st, m.note, P.paper,
      { align: 'center', font: "italic Georgia, 'Times New Roman', serif", weight: 400 });
    K.grain(ctx, w, h, 1.6, 23, '233,226,210');
  }});
})();
