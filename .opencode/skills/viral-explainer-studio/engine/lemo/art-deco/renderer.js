/* Art deco facade: gold sunburst, stepped frame and arches on black,
   symmetrical gold elements, serif plaque title. */
(() => {
  'use strict';
  const K = window.VESKit;
  const P = { main: '#c9a227', accent: '#e8cf7a', soft: '#8a6d1c' };
  const GOLD = '#c9a227', PALE = '#e8cf7a';
  VES.registerStyle('lemo:art-deco', { draw(ctx, w, h, scene, t) {
    const st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#0a0906'; ctx.fillRect(0, 0, w, h);
    const cx = w / 2, cy = st.y + st.height * .98;
    /* sunburst rays fanning from low center, opening with t */
    const open = K.easeOut(K.clamp(t / .55));
    ctx.save();
    for (let i = 0; i < 25; i++) {
      const a = Math.PI + (i / 24) * Math.PI;
      const len = Math.max(w, h) * .95 * open;
      ctx.strokeStyle = i % 2 ? 'rgba(201,162,39,.34)' : 'rgba(201,162,39,.13)';
      ctx.lineWidth = st.u * (i % 2 ? .012 : .03);
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); ctx.stroke();
    }
    ctx.restore();
    /* concentric arches */
    ctx.save(); ctx.strokeStyle = GOLD;
    [.34, .42, .5].forEach((r, i) => {
      ctx.globalAlpha = .85 - i * .22; ctx.lineWidth = st.u * .004;
      ctx.beginPath(); ctx.arc(cx, cy, st.u * r * 1.55 * open, Math.PI, 0); ctx.stroke();
    });
    ctx.restore();
    /* stepped frame corners */
    ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = st.u * .0045;
    const fx = st.mx * .55, fy = h * .035, fw = w - fx * 2, fh = st.noteY + st.u * .075 - fy;
    ctx.strokeRect(fx, fy, fw, fh);
    const step = st.u * .045;
    for (const [sx, sy, dx, dy] of [[fx, fy, 1, 1], [fx + fw, fy, -1, 1],
                                    [fx, fy + fh, 1, -1], [fx + fw, fy + fh, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(sx + dx * step * 2.2, sy + dy * step * .55);
      ctx.lineTo(sx + dx * step * 1.4, sy + dy * step * .55);
      ctx.lineTo(sx + dx * step * 1.4, sy + dy * step * 1.25);
      ctx.lineTo(sx + dx * step * .55, sy + dy * step * 1.25);
      ctx.lineTo(sx + dx * step * .55, sy + dy * step * 2.2);
      ctx.stroke();
    }
    /* diamond studs on the frame */
    ctx.fillStyle = PALE;
    for (const [dx, dy] of [[cx, fy], [cx, fy + fh], [fx, fy + fh / 2], [fx + fw, fy + fh / 2]]) {
      ctx.save(); ctx.translate(dx, dy); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-st.u * .011, -st.u * .011, st.u * .022, st.u * .022); ctx.restore();
    }
    ctx.restore();
    /* plaque title */
    ctx.save(); ctx.textAlign = 'center';
    ctx.font = `700 ${st.u * .05}px Georgia, 'Times New Roman', serif`;
    const lines = K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .9, 2);
    const pw = Math.max(...lines.map(l => ctx.measureText(l).width)) + st.u * .14;
    const phh = lines.length * st.u * .062 + st.u * .05;
    const px = cx - pw / 2, py = st.titleY - st.u * .055;
    ctx.fillStyle = '#0a0906'; ctx.fillRect(px, py, pw, phh);
    ctx.strokeStyle = GOLD; ctx.lineWidth = st.u * .004; ctx.strokeRect(px, py, pw, phh);
    ctx.strokeRect(px + st.u * .012, py + st.u * .012, pw - st.u * .024, phh - st.u * .024);
    ctx.fillStyle = PALE;
    lines.forEach((l, i) =>
      ctx.fillText(l.split('').join(' '), cx, py + st.u * .062 + i * st.u * .062, pw - st.u * .06));
    ctx.restore();
    /* elements rise in gold, symmetric staging respected. Element size is
       relative to the stage's short side, so landscape needs a larger
       factor or the facade shrinks inside its own sunburst; small motifs
       (sun, stars) grow less so the sun stays a finial on the roofline
       instead of swallowing the tower. */
    const boost = st.vertical ? 1.32 : 1.95;
    const floorY = st.y + st.height * .98;
    const items = (m.elements || []).map(e => {
      const k = (e.size || 26) >= 38 ? boost : 1 + (boost - 1) * .45;
      const size = (e.size || 26) * k;
      const px = Math.min(st.width, st.height) * size / 100;
      let atY = e.at[1] + (st.vertical ? 5 : 3);
      /* the tower's base plants on the chevron floor in both orientations */
      if (e.kind === 'building')
        atY = (floorY - px * .5 - st.y) / st.height * 100;
      /* sun finial: smaller and lifted clear of the roofline */
      if (e.kind === 'sun') { atY -= 12; }
      return { ...e, size: e.kind === 'sun' ? size * .68 : e.kind === 'star' ? size * .8 : size,
        at: [50 + (e.at[0] - 50) * (st.vertical ? .94 : .62), atY] };
    });
    /* dark arch backdrop: rays stop at the arch so they never show
       through window cutouts or fight the gold silhouettes */
    ctx.save();
    ctx.fillStyle = 'rgba(10,9,6,.88)';
    ctx.beginPath();
    const archR = st.u * (st.vertical ? .42 : .34);
    ctx.moveTo(cx - archR, floorY);
    ctx.lineTo(cx - archR, cy - archR * .55);
    ctx.arc(cx, cy - archR * .55, archR, Math.PI, 0);
    ctx.lineTo(cx + archR, floorY);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(201,162,39,.55)'; ctx.lineWidth = st.u * .0035; ctx.stroke();
    ctx.restore();
    /* stepped deco tower by hand: setbacks, spire and a window grid
       instead of the kit slab */
    const decoTower = (x, y, size, alpha) => {
      const s2 = size / 2, baseY = y + s2;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = GOLD;
      ctx.fillRect(x - s2 * .62, y - s2 * .1, s2 * 1.24, s2 * 1.1);
      ctx.fillRect(x - s2 * .46, y - s2 * .48, s2 * .92, s2 * .42);
      ctx.fillRect(x - s2 * .3, y - s2 * .78, s2 * .6, s2 * .34);
      ctx.beginPath();
      ctx.moveTo(x - s2 * .3, y - s2 * .78); ctx.lineTo(x, y - s2 * 1.12);
      ctx.lineTo(x + s2 * .3, y - s2 * .78); ctx.closePath(); ctx.fill();
      ctx.fillRect(x - s2 * .022, y - s2 * 1.3, s2 * .044, s2 * .2);
      ctx.beginPath(); ctx.arc(x, y - s2 * 1.34, s2 * .05, 0, Math.PI * 2); ctx.fill();
      /* window grid knocked to black, door arch at the base */
      ctx.fillStyle = '#0a0906';
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++)
        ctx.fillRect(x - s2 * .44 + c * s2 * .33, y + s2 * .02 + r * s2 * .24, s2 * .18, s2 * .15);
      for (let c = 0; c < 2; c++)
        ctx.fillRect(x - s2 * .28 + c * s2 * .36, y - s2 * .38, s2 * .16, s2 * .2);
      ctx.beginPath(); ctx.arc(x, baseY - s2 * .3, s2 * .14, Math.PI, 0); ctx.fill();
      ctx.fillRect(x - s2 * .14, baseY - s2 * .3, s2 * .28, s2 * .3);
      /* gold mullion lines over the dark windows' columns */
      ctx.strokeStyle = 'rgba(232,207,122,.8)'; ctx.lineWidth = Math.max(1, s2 * .02);
      ctx.beginPath(); ctx.moveTo(x, y - s2 * .44); ctx.lineTo(x, baseY - s2 * .44); ctx.stroke();
      ctx.restore();
    };
    const heroLabel = (items.find(e => e.label) || {}).label;
    items.forEach((e, i) => {
      const phase = K.easeOut(K.stagger(t, i, .09, .45));
      if (phase <= 0) return;
      const x = st.x + e.at[0] / 100 * st.width;
      const y = st.y + e.at[1] / 100 * st.height + (1 - phase) * st.u * .16;
      const size = Math.min(st.width, st.height) * e.size / 100;
      if (e.kind === 'building') decoTower(x, y, size, phase);
      else K.element(ctx, e.kind, x, y, size, P[e.tone] || P.main, { alpha: phase });
    });
    /* chevron floor line */
    ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = st.u * .004;
    const fy2 = st.y + st.height * .98;
    ctx.beginPath();
    const chevN = Math.max(6, Math.round((w - st.mx * 2) / (st.u * .05)));
    const chevW = (w - st.mx * 2) / chevN;
    for (let i = 0; i < chevN; i++) {
      const x = st.mx + i * chevW;
      ctx.moveTo(x, fy2); ctx.lineTo(x + chevW / 2, fy2 - st.u * .018);
      ctx.lineTo(x + chevW, fy2);
    }
    ctx.stroke(); ctx.restore();
    if (heroLabel) {
      ctx.save(); ctx.fillStyle = PALE; ctx.textAlign = 'center';
      ctx.font = `600 ${st.u * .026}px Georgia, 'Times New Roman', serif`;
      ctx.fillText(heroLabel, cx, fy2 + st.u * .042, st.mw);
      ctx.restore();
    }
    K.note(ctx, { ...st, noteY: fy2 + st.u * (heroLabel ? .088 : .05) }, m.note, PALE,
      { align: 'center', font: "Georgia, 'Times New Roman', serif", weight: 600 });
    K.vignette(ctx, w, h, .5);
  }});
})();
