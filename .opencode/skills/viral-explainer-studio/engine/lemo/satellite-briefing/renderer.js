/* Satellite briefing: procedural terrain from orbit, bracket-marked
   sites, coordinate readout and a scanning reticle. Illustrative only. */
(() => {
  const P = { ink: '#f2f5f6', main: '#f2f5f6', accent: '#ffbe55', soft: '#a1a7a9' };
  VES.registerStyle('lemo:satellite-briefing', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    const rand = K.rng(77);
    /* terrain graded down to analyst grey (3-65% value) */
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#3c4145'); g.addColorStop(.55, '#5a6064'); g.addColorStop(1, '#7d8387');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const patch = ['#2e3337', '#6b7175', '#8a9094', '#464c50', '#767c80', '#383e42'];
    for (let i = 0; i < 340; i++) {
      ctx.fillStyle = patch[i % patch.length];
      ctx.globalAlpha = .08 + rand() * .18;
      ctx.beginPath();
      ctx.ellipse(rand() * w, rand() * h, st.u * (.03 + rand() * .13),
        st.u * (.02 + rand() * .07), rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* contour rings on a rise, lower left */
    ctx.strokeStyle = 'rgba(242,245,246,.28)'; ctx.lineWidth = 1.4;
    for (let i = 1; i <= 5; i++) {
      ctx.beginPath();
      ctx.ellipse(w * .16, h * .78, st.u * .09 * i, st.u * .055 * i, -.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    /* river + road routed through the authored sites: the road joins
       site to site, the river passes under the last ground site */
    const sitePts = (m.elements || [])
      .filter(e => e.kind !== 'satellite' && e.kind !== 'planet')
      .map(e => [st.x + e.at[0] / 100 * st.width, st.y + e.at[1] / 100 * st.height]);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const riverPt = sitePts.length ? sitePts[sitePts.length - 1] : [w * .6, h * .6];
    ctx.strokeStyle = 'rgba(46,112,206,.55)'; /* claim blue, never measured */ ctx.lineWidth = st.u * .035;
    ctx.beginPath(); ctx.moveTo(-st.u * .05, riverPt[1] - h * .3);
    ctx.bezierCurveTo(w * .3, riverPt[1] - h * .12, riverPt[0] - w * .18, riverPt[1] + h * .04,
      riverPt[0], riverPt[1]);
    ctx.bezierCurveTo(riverPt[0] + w * .2, riverPt[1] + h * .02, w * .85, riverPt[1] + h * .1,
      w + st.u * .05, riverPt[1] + h * .16);
    ctx.stroke();
    if (sitePts.length) {
      ctx.strokeStyle = 'rgba(242,245,246,.8)'; ctx.lineWidth = st.u * .013;
      ctx.beginPath();
      ctx.moveTo(sitePts[0][0] - w * .34, h + st.u * .03);
      sitePts.forEach(([x, y]) => ctx.lineTo(x - st.u * .09, y + st.u * .1));
      ctx.lineTo(w + st.u * .03, sitePts[sitePts.length - 1][1] - h * .42);
      ctx.stroke();
    }
    /* lat/long graticule */
    ctx.strokeStyle = 'rgba(242,245,246,.16)'; ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(w * i / 6, 0); ctx.lineTo(w * i / 6, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, h * i / 6); ctx.lineTo(w, h * i / 6); ctx.stroke();
    }
    const limb = ctx.createLinearGradient(0, 0, 0, h * .3);
    limb.addColorStop(0, 'rgba(2,6,14,.72)'); limb.addColorStop(1, 'rgba(2,6,14,0)');
    ctx.fillStyle = limb; ctx.fillRect(0, 0, w, h * .3);
    K.vignette(ctx, w, h, .45);
    /* HUD title panel */
    ctx.fillStyle = 'rgba(7,11,14,.78)';
    K.rounded(ctx, st.mx - st.u * .025, st.titleY - st.u * .075, st.mw + st.u * .05, st.u * .17, st.u * .018); ctx.fill();
    ctx.strokeStyle = 'rgba(242,245,246,.4)'; ctx.lineWidth = 1.5; ctx.stroke();
    K.title(ctx, st, scene.title, P.ink, { weight: 700, size: .046, font: 'monospace' });
    ctx.fillStyle = P.accent; /* amber: the one reading */ ctx.font = `600 ${st.u * .026}px monospace`;
    ctx.fillText((m.coords || 'ILLUSTRATIVE VIEW') + '   ·   ORBITAL BRIEF', st.mx, st.titleY + st.u * .062, st.mw);
    /* bracket-marked sites */
    const base = Math.min(st.width, st.height) * (st.vertical ? .94 : 1.38);
    (m.elements || []).forEach((item, i) => {
      const phase = K.spreadStagger(bp, i, m.elements.length, { end: 1 });
      if (phase <= 0) return;
      const x = st.x + item.at[0] / 100 * st.width;
      const y = st.y + item.at[1] / 100 * st.height;
      const size = base * (item.size || 26) / 100 * .82;
      ctx.save(); ctx.globalAlpha = .35 * phase; ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.ellipse(x + size * .14, y + size * .42, size * .42, size * .13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      /* footprint pad seats ground structures on the terrain */
      if (item.kind !== 'satellite' && item.kind !== 'planet') {
        ctx.save(); ctx.globalAlpha = .5 * phase; ctx.fillStyle = '#2c3033';
        ctx.beginPath();
        ctx.moveTo(x - size * .52, y + size * .42); ctx.lineTo(x - size * .3, y + size * .56);
        ctx.lineTo(x + size * .52, y + size * .56); ctx.lineTo(x + size * .34, y + size * .42);
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
      if (item.kind === 'building') {
        /* top-down roof footprint: parapet, roof plane, HVAC boxes */
        ctx.save(); ctx.globalAlpha = phase;
        const bw2 = size * 1.15, bh2 = size * .85;
        ctx.fillStyle = '#6e7377'; ctx.fillRect(x - bw2 / 2, y - bh2 / 2, bw2, bh2);
        ctx.fillStyle = '#868c90';
        ctx.fillRect(x - bw2 / 2 + size * .07, y - bh2 / 2 + size * .07, bw2 - size * .14, bh2 - size * .14);
        ctx.strokeStyle = 'rgba(7,11,14,.85)'; ctx.lineWidth = Math.max(1.6, st.u * .004);
        ctx.strokeRect(x - bw2 / 2, y - bh2 / 2, bw2, bh2);
        ctx.fillStyle = 'rgba(242,245,246,.9)';
        ctx.fillRect(x - bw2 * .32, y - bh2 * .28, size * .3, size * .22);
        ctx.fillRect(x + bw2 * .08, y + bh2 * .05, size * .36, size * .26);
        ctx.fillStyle = 'rgba(7,11,14,.55)';
        ctx.beginPath(); ctx.arc(x + bw2 * .3, y - bh2 * .26, size * .09, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (item.kind === 'bridge') {
        /* bridge deck seen from above, crossing the river: deck, rails,
           lane dashes, piers in the water */
        ctx.save(); ctx.globalAlpha = phase;
        ctx.translate(x, y); ctx.rotate(-.55);
        const bw2 = size * 1.2, bh2 = size * .36;
        ctx.fillStyle = 'rgba(7,11,14,.5)';
        ctx.fillRect(-bw2 * .32, -bh2 * .8, size * .16, bh2 * 1.6);
        ctx.fillRect(bw2 * .2, -bh2 * .8, size * .16, bh2 * 1.6);
        ctx.fillStyle = '#b9c2c7'; ctx.fillRect(-bw2 / 2, -bh2 / 2, bw2, bh2);
        ctx.strokeStyle = P[item.tone] || P.main; ctx.lineWidth = Math.max(2, st.u * .006);
        ctx.beginPath();
        ctx.moveTo(-bw2 / 2, -bh2 / 2); ctx.lineTo(bw2 / 2, -bh2 / 2);
        ctx.moveTo(-bw2 / 2, bh2 / 2); ctx.lineTo(bw2 / 2, bh2 / 2); ctx.stroke();
        ctx.strokeStyle = '#f2f5f6'; ctx.lineWidth = Math.max(1.6, st.u * .004);
        ctx.setLineDash([size * .14, size * .1]);
        ctx.beginPath(); ctx.moveTo(-bw2 / 2, 0); ctx.lineTo(bw2 / 2, 0); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (item.kind === 'satellite') { /* bridge floating solar panels */
        ctx.save(); ctx.globalAlpha = phase; ctx.strokeStyle = P[item.tone] || P.main;
        ctx.lineWidth = size * .07; ctx.lineCap = 'round';
        const a = -.6, dx = Math.cos(a) * size * .52, dy2 = Math.sin(a) * size * .52;
        ctx.beginPath(); ctx.moveTo(x - dx, y - dy2); ctx.lineTo(x + dx, y + dy2); ctx.stroke();
        ctx.restore();
      }
      if (!['building', 'bridge'].includes(item.kind))
        K.element(ctx, item.kind, x, y, item.kind === 'satellite' ? size * .8 : size,
          P[item.tone] || P.main,
          { alpha: phase, outline: 'rgba(7,11,14,.8)', outlineWidth: .07 });
      /* corner brackets that close in */
      const r = size * (.68 - .12 * phase), bl = size * .24;
      ctx.strokeStyle = P[item.tone] || P.main; ctx.lineWidth = Math.max(2, st.u * .006);
      ctx.globalAlpha = phase;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(x + sx * r, y + sy * r - sy * bl);
        ctx.lineTo(x + sx * r, y + sy * r);
        ctx.lineTo(x + sx * r - sx * bl, y + sy * r);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (phase > .8 && item.label) {
        ctx.font = `700 ${st.u * .026}px monospace`;
        const tw = ctx.measureText(item.label).width + st.u * .03;
        const lx = Math.max(st.u * .02, Math.min(x - tw / 2, w - tw - st.u * .02)), ly = y - r - st.u * .06;
        ctx.fillStyle = 'rgba(7,11,14,.85)'; ctx.fillRect(lx, ly, tw, st.u * .042);
        ctx.fillStyle = P.ink; ctx.fillText(item.label, lx + st.u * .015, ly + st.u * .03);
        ctx.strokeStyle = 'rgba(242,245,246,.7)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(lx + tw / 2, ly + st.u * .042); ctx.lineTo(x, y - r); ctx.stroke();
      }
    });
    /* Scanning reticle cycling the sites for the full beat: ping-pong
       site -> ... -> last -> ... -> first across bp 0..1, so it is
       still travelling in the final third instead of parking on the
       last site. Positions come from every authored element (not only
       revealed ones) so the path never jumps as brackets appear. */
    const reticlePts = (m.elements || []).map(e =>
      [st.x + e.at[0] / 100 * st.width, st.y + e.at[1] / 100 * st.height]);
    if (reticlePts.length) {
      let rx, ry;
      if (reticlePts.length === 1) {
        /* single site: slow orbit, never parked on the marker */
        rx = reticlePts[0][0] + Math.cos(t * .9) * st.u * .045;
        ry = reticlePts[0][1] + Math.sin(t * .9) * st.u * .032;
      } else {
        const legs = 2 * (reticlePts.length - 1);
        const pos = Math.min(legs - 1e-6, bp * legs);
        const seg = Math.floor(pos);
        const raw = K.clamp(pos - seg);
        /* mostly eased, but keep some linear velocity through each
           site so arrivals read as a scan pass, not a stop */
        const f = .35 * raw + .65 * K.easeInOut(raw);
        const idx = k => k < reticlePts.length ? k : legs - k;
        const a = reticlePts[idx(seg)], b = reticlePts[idx(seg + 1)];
        rx = K.lerp(a[0], b[0], f); ry = K.lerp(a[1], b[1], f);
      }
      /* caption-safe: ring + ticks stay above the note/subtitle bands */
      rx = Math.max(st.mx, Math.min(w - st.mx, rx));
      ry = Math.max(st.y, Math.min(st.noteY - st.u * .14, ry));
      const rr = st.u * .085 * (1 + Math.sin(t * 3.1) * .07);
      ctx.strokeStyle = 'rgba(242,245,246,.95)'; /* white means measured */ ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.stroke();
      /* rotating ticks + a trailing arc: motion even at a site pass */
      const spin = t * .8;
      for (let k = 0; k < 4; k++) {
        const dx = Math.cos(spin + k * Math.PI / 2);
        const dy = Math.sin(spin + k * Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(rx + dx * rr * .98, ry + dy * rr * .98);
        ctx.lineTo(rx + dx * rr * 1.45, ry + dy * rr * 1.45); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,190,85,.6)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(rx, ry, rr * 1.18, spin * 1.7, spin * 1.7 + 1.1); ctx.stroke();
      ctx.fillStyle = P.accent;
      ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.fill();
    }
    /* north arrow + scale bar */
    const nx = w - st.mx, ny = st.y + st.u * .02;
    ctx.fillStyle = P.ink; ctx.font = `700 ${st.u * .03}px monospace`; ctx.textAlign = 'center';
    ctx.fillText('N', nx, ny);
    ctx.strokeStyle = P.ink; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(nx, ny + st.u * .008); ctx.lineTo(nx, ny + st.u * .02); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(nx, ny + st.u * .018); ctx.lineTo(nx - st.u * .016, ny + st.u * .058);
    ctx.lineTo(nx + st.u * .016, ny + st.u * .058); ctx.closePath(); ctx.fill();
    ctx.textAlign = 'left';
    const sbY = st.noteY - st.u * .095;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(242,245,246,.85)' : 'rgba(7,11,14,.85)';
      ctx.fillRect(st.mx + i * st.u * .07, sbY, st.u * .07, st.u * .016);
    }
    ctx.fillStyle = P.ink; ctx.font = `600 ${st.u * .021}px monospace`;
    ctx.fillText('ILLUSTRATIVE — NOT REAL IMAGERY', st.mx + st.u * .3, sbY + st.u * .016, st.mw * .6);
    K.note(ctx, st, m.note, P.ink, { font: 'monospace', size: .03 });
  }});
})();
