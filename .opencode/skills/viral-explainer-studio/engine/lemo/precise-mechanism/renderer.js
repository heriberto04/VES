/* Precise mechanism: color-coded gears meshing at size-true ratios on
   an off-white plate; motion is the explanation. */
(() => {
  'use strict';
  const K = window.VESKit;
  const P = { main: '#e8a812', accent: '#1d8a7a', soft: '#2b4acb', deep: '#5a5148' };
  function gear(ctx, x, y, r, teeth, angle, color, hole) {
    /* r = pitch radius. Module m = 2r/teeth; tip r+.85m, root r-1.05m,
       so a meshing tooth enters the mating gap instead of hovering. */
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = color; ctx.strokeStyle = color;
    ctx.beginPath();
    const mod = 2 * r / teeth, tip = r + mod * .85, root = r - mod * 1.05;
    for (let i = 0; i < teeth; i++) {
      const a = i / teeth * Math.PI * 2, seg = Math.PI * 2 / teeth;
      const pts = [[a, root], [a + seg * .18, root], [a + seg * .3, tip],
                   [a + seg * .7, tip], [a + seg * .82, root]];
      pts.forEach(([ang, rr], j) => {
        const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
        (i === 0 && j === 0) ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      });
    }
    ctx.closePath(); ctx.fill();
    /* face ring + spokes cut in plate color */
    ctx.fillStyle = hole;
    ctx.beginPath(); ctx.arc(0, 0, r * .72, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, r * .64, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hole;
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * .42, Math.sin(a) * r * .42, r * .14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, r * .14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, r * .07, 0, Math.PI * 2); ctx.fill();
    /* index mark so rotation reads */
    ctx.fillRect(r * .52, -r * .04, r * .18, r * .08);
    ctx.restore();
  }
  VES.registerStyle('lemo:precise-mechanism', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    /* progress guard: null/NaN/non-finite falls back to t/duration */
    const bp = Number.isFinite(progress)
      ? Math.max(0, Math.min(1, progress))
      : Math.max(0, Math.min(1, (Number.isFinite(t) ? t : 0) /
          Math.max(1, scene.durationSec || 5)));
    const rp = Math.min(1, bp / .85);
    const st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(0, 0, w, h);
    K.title(ctx, st, scene.title, '#26221c', { weight: 800 });
    /* mounting plate: rounded outline through the gear centers */
    const items = m.elements || [];
    const base = Math.min(st.width, st.height);
    const boost = st.vertical ? 1.05 : 1.45;
    const pos = items.map(item => ({
      item,
      x: st.x + item.at[0] / 100 * st.width,
      y: st.y + item.at[1] / 100 * st.height,
      size: base * (item.size || 26) / 100 * boost,
    }));
    /* tooth counts first: pitch radius is proportional to teeth, so mesh
       distance and angular speed both derive from the same numbers and
       teeth stay in phase instead of colliding */
    pos.forEach(p => {
      p.pitch = p.size * .46;
      p.teeth = Math.max(9, Math.round(p.pitch * 2 / (st.u * .026)));
      p.pitch = p.teeth * (st.u * .026) / 2; /* drawn pitch = mesh pitch */
    });
    const module_ = st.u * .026;
    for (let i = 1; i < pos.length; i++) {
      const prev = pos[i - 1], cur = pos[i];
      const dx = cur.x - prev.x, dy = cur.y - prev.y;
      const dist = Math.hypot(dx, dy) || 1;
      /* centre distance from the same module that sizes the teeth */
      const mesh = (prev.teeth + cur.teeth) * module_ / 2;
      cur.x = prev.x + dx / dist * mesh;
      cur.y = prev.y + dy / dist * mesh;
      cur.phi = Math.atan2(dy, dx);
    }
    /* centre the whole gear train (and its plate) in the stage */
    if (pos.length) {
      const bx0 = Math.min(...pos.map(p => p.x - p.size / 2));
      const bx1 = Math.max(...pos.map(p => p.x + p.size / 2));
      const by0 = Math.min(...pos.map(p => p.y - p.size / 2));
      const by1 = Math.max(...pos.map(p => p.y + p.size / 2));
      const shiftX = st.x + st.width / 2 - (bx0 + bx1) / 2;
      const shiftY = st.y + st.height * .48 - (by0 + by1) / 2;
      pos.forEach(p => { p.x += shiftX; p.y += shiftY; });
    }
    /* mesh phase: each gear's tooth gap faces the previous gear's tooth
       along the centre line at t=0; teeth-ratio speeds preserve it */
    pos.forEach((p, i) => {
      if (i === 0) { p.phase = 0; return; }
      const prev = pos[i - 1], segP = Math.PI * 2 / prev.teeth, segC = Math.PI * 2 / p.teeth;
      const uPrev = (((p.phi - prev.phase) / segP) % 1 + 1) % 1;
      const uCur = (.5 - uPrev + 1) % 1; /* tooth centre .5 <-> gap centre 0 */
      p.phase = (p.phi + Math.PI) - uCur * segC;
    });
    if (pos.length) {
      const pad = st.u * .075;
      const x0 = Math.min(...pos.map(p => p.x - p.size / 2)) - pad;
      const x1 = Math.max(...pos.map(p => p.x + p.size / 2)) + pad;
      const y0 = Math.min(...pos.map(p => p.y - p.size / 2)) - pad * 1.15;
      const y1 = Math.max(...pos.map(p => p.y + p.size / 2)) + pad * 1.25;
      ctx.save();
      ctx.fillStyle = '#ece7db';
      K.rounded(ctx, x0, y0, x1 - x0, y1 - y0, st.u * .06); ctx.fill();
      ctx.strokeStyle = '#b9b0a0'; ctx.lineWidth = st.u * .004;
      K.rounded(ctx, x0, y0, x1 - x0, y1 - y0, st.u * .06); ctx.stroke();
      /* plate screws */
      ctx.fillStyle = '#8d8474';
      for (const [sx, sy] of [[x0 + pad * .5, y0 + pad * .45], [x1 - pad * .5, y0 + pad * .45],
                              [x0 + pad * .5, y1 - pad * .45], [x1 - pad * .5, y1 - pad * .45]]) {
        ctx.beginPath(); ctx.arc(sx, sy, st.u * .011, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#f4f1ea'; ctx.lineWidth = st.u * .003;
        ctx.beginPath(); ctx.moveTo(sx - st.u * .007, sy); ctx.lineTo(sx + st.u * .007, sy); ctx.stroke();
      }
      ctx.restore();
    }
    /* gears: angular speed inversely proportional to radius, alternating
       direction down the chain — meshing ratios are honest */
    const driver = pos[0] ? pos[0].size : base * .4;
    const spin = t * Math.PI * 2.2;
    pos.forEach((p, i) => {
      /* reveal spread to 85% of the beat (was done by bp~.47), keyed to
         the narration cue when the element carries one */
      const cue = K.resolveCue(p.item, i, { cues: m.cues });
      const ph = K.easeOut(cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, pos.length, { end: .85 }));
      if (ph <= 0) return;
      /* travelling highlight: ring peaks as narration reaches this gear */
      const hl = K.highlightTravel(bp, i, pos.length, { end: .85 });
      if (hl > .02) {
        ctx.save();
        ctx.globalAlpha = ph * hl * .55;
        ctx.strokeStyle = P[p.item.tone] || P.main;
        ctx.lineWidth = st.u * .006;
        ctx.setLineDash([st.u * .018, st.u * .012]);
        ctx.lineDashOffset = -t * st.u * .04;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * .56, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      const col = P[p.item.tone] || P.main;
      ctx.save(); ctx.globalAlpha = ph;
      if (p.item.kind === 'gear' || p.item.kind === 'ring' || p.item.kind === 'circle') {
        const dir = i % 2 ? -1 : 1;
        const angle = dir * spin * (pos[0].teeth / p.teeth) + p.phase;
        gear(ctx, p.x, p.y, p.pitch * (0.7 + 0.3 * ph), p.teeth, angle, col, '#ece7db');
      } else {
        K.element(ctx, p.item.kind, p.x, p.y, p.size, col,
          { alpha: ph, rotate: (i % 2 ? -1 : 1) * spin * .25 * (driver / p.size) });
      }
      ctx.restore();
      if (ph > .7 && p.item.label) {
        ctx.save();
        ctx.globalAlpha = K.clamp((ph - .7) / .3);
        ctx.fillStyle = col; ctx.textAlign = 'center';
        ctx.font = `800 ${st.u * .026}px Arial, sans-serif`;
        /* labels on the outer side of each gear, clear of its neighbours */
        const above = p.y < st.y + st.height * .48 && i > 0;
        ctx.fillText(p.item.label.toUpperCase(), p.x, above
          ? p.y - p.size * .56 - st.u * .012
          : p.y + p.size * .58 + st.u * .026);
        ctx.restore();
      }
    });
    /* ratio readout under the plate */
    if (pos.length > 1) {
      const ratio = (pos[0].teeth / pos[pos.length - 1].teeth);
      ctx.save(); ctx.fillStyle = '#26221c'; ctx.textAlign = 'right';
      ctx.font = `800 ${st.u * .04}px Arial, sans-serif`;
      ctx.fillText(ratio.toFixed(1) + ' : 1', w - st.mx, st.titleY);
      ctx.fillStyle = '#8d8474';
      ctx.font = `600 ${st.u * .02}px Arial, sans-serif`;
      ctx.fillText('DRIVER → OUTPUT', w - st.mx, st.titleY + st.u * .032);
      ctx.restore();
    }
    K.note(ctx, st, m.note, '#5a5148');
  }});
})();
