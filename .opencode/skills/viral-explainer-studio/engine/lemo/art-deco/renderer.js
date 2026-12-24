/* Art deco facade: gold sunburst, stepped frame and arches on black,
   symmetrical gold elements, serif plaque title. */
(() => {
  'use strict';
  const K = window.VESKit;
  const P = { main: '#c9a227', accent: '#1f7a6d', soft: '#8a6d1c', ivory: '#f2ead8' };
  const GOLD = '#c9a227', PALE = '#e8cf7a';
  VES.registerStyle('lemo:art-deco', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#0a0906'; ctx.fillRect(0, 0, w, h);
    const cx = w / 2, cy = st.y + st.height * .98;
    /* sunburst rays fanning from low center, opening with t */
    const open = K.easeOut(K.cuePhase(bp, 0, .6));
    ctx.save();
    for (let i = 0; i < 25; i++) {
      const a = Math.PI + (i / 24) * Math.PI;
      const len = Math.max(w, h) * .95 * open * (1 + .018 * Math.sin(t * 1.3 + i * .5));
      const rayA = i % 2 ? .3 : .12; /* engraved line, not a light show */
      ctx.strokeStyle = `rgba(201,162,39,${rayA.toFixed(3)})`;
      ctx.lineWidth = st.u * (i % 2 ? .012 : .03);
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); ctx.stroke();
    }
    ctx.restore();
    /* concentric arches */
    ctx.save(); ctx.strokeStyle = GOLD;
    [.34, .42, .5].forEach((r, i) => {
      ctx.globalAlpha = .85 - i * .22;
      ctx.lineWidth = st.u * .004;
      ctx.beginPath();
      ctx.arc(cx, cy, st.u * r * 1.55 * open * (1 + .012 * Math.sin(t * 1.1 + i)), Math.PI, 0);
      ctx.stroke();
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
    ctx.fillStyle = P.ivory;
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
    const decoTower = (x, y, size, alpha, glow = 0) => {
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
      /* window light travels up the facade, brighter at its cue */
      ctx.fillStyle = PALE;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
        ctx.globalAlpha = alpha * (.12 + .55 * K.flowPulse(t, r + c * .4, 4)) * (.4 + glow);
        ctx.fillRect(x - s2 * .44 + c * s2 * .33, y + s2 * .02 + r * s2 * .24, s2 * .18, s2 * .15);
      }
      ctx.globalAlpha = alpha; ctx.fillStyle = '#0a0906';
      ctx.beginPath(); ctx.arc(x, baseY - s2 * .3, s2 * .14, Math.PI, 0); ctx.fill();
      ctx.fillRect(x - s2 * .14, baseY - s2 * .3, s2 * .28, s2 * .3);
      /* gold mullion lines over the dark windows' columns */
      ctx.strokeStyle = 'rgba(232,207,122,.8)'; ctx.lineWidth = Math.max(1, s2 * .02);
      ctx.beginPath(); ctx.moveTo(x, y - s2 * .44); ctx.lineTo(x, baseY - s2 * .44); ctx.stroke();
      ctx.restore();
    };
    const heroLabel = (items.find(e => e.label) || {}).label;
    const rawPhase = (item, i, n) => { const cue = K.resolveCue(item, i, {});
      return cue != null ? K.cuePhase(bp, cue, .18) : K.spreadStagger(bp, i, n); };
    items.forEach((e, i) => {
      const phase = K.easeOut(rawPhase(e, i, items.length));
      if (phase <= 0) return;
      const planted = e.kind === 'building';
      const idl = K.idle(t, i * 1.37, st.u * (planted ? .003 : .013) * phase);
      const x = st.x + e.at[0] / 100 * st.width + idl.x;
      const y = st.y + e.at[1] / 100 * st.height + (1 - phase) * st.u * .16
        + idl.y * (planted ? .3 : 1);
      const size = Math.min(st.width, st.height) * e.size / 100;
      const hl = K.highlightTravel(bp, i, items.length);
      if (planted) decoTower(x, y, size, phase, hl);
      else K.element(ctx, e.kind, x, y, size, P[e.tone] || P.main,
        { alpha: phase, rotate: idl.rotate * 2,
          scale: idl.scale * (1 + .05 * Math.sin(t * 2.4 + i * 2) + .06 * hl) });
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
    ctx.stroke();
    ctx.restore();
    /* bulbs switch on one by one along the arch, ignition overshoot */
    ctx.save();
    const bulbN = 17;
    for (let i = 0; i < bulbN; i++) {
      const a = Math.PI + (i / (bulbN - 1)) * Math.PI;
      const bx2 = cx + Math.cos(a) * archR * 1.06;
      const by2 = (cy - archR * .55) + Math.sin(a) * archR * 1.06;
      const on = K.clamp((rp - .15 - i * .035) / .06);
      if (on <= 0) continue;
      const flash = 1 + .6 * Math.exp(-on * 6) * Math.sin(on * Math.PI);
      ctx.globalAlpha = Math.min(1, on * 2);
      ctx.fillStyle = P.ivory;
      ctx.beginPath(); ctx.arc(bx2, by2, st.u * .009 * flash, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = .25 * on;
      ctx.fillStyle = PALE;
      ctx.beginPath(); ctx.arc(bx2, by2, st.u * .024 * flash, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (heroLabel) {
      ctx.save(); ctx.globalAlpha = K.cuePhase(bp, .55, .25);
      ctx.fillStyle = PALE; ctx.textAlign = 'center';
      ctx.font = `600 ${st.u * .026}px Georgia, 'Times New Roman', serif`;
      ctx.fillText(heroLabel, cx, fy2 + st.u * .042, st.mw);
      ctx.restore();
    }
    K.note(ctx, { ...st, noteY: fy2 + st.u * (heroLabel ? .088 : .05) }, m.note, PALE,
      { align: 'center', font: "Georgia, 'Times New Roman', serif", weight: 600 });
    K.vignette(ctx, w, h, .5);
    /* no twinkling sparkles: light arrives as bulbs, in order */
    if (false) {
    ctx.save(); ctx.fillStyle = P.accent;
    for (let i = 0; i < 16; i++) {
      const sx = st.x + K.hash(i * 4.3) * st.width;
      const sy = st.y + K.hash(i * 8.1) * st.height;
      const sr = st.u * .017 * (.4 + .6 * Math.abs(Math.sin(t * 2.2 + i * 1.7)));
      ctx.globalAlpha = .85 * Math.abs(Math.sin(t * 2.2 + i * 1.7));
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr); ctx.lineTo(sx + sr * .28, sy - sr * .28);
      ctx.lineTo(sx + sr, sy); ctx.lineTo(sx + sr * .28, sy + sr * .28);
      ctx.lineTo(sx, sy + sr); ctx.lineTo(sx - sr * .28, sy + sr * .28);
      ctx.lineTo(sx - sr, sy); ctx.lineTo(sx - sr * .28, sy - sr * .28);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    }
  }});
})();
