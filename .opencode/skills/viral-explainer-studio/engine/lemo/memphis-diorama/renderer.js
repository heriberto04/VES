/* Memphis diorama: pastel isometric town on a white stage, a blue river,
   confetti squiggles and bold-outlined playful objects on blocks. */
(() => {
  'use strict';
  const P = { main: '#00a8a8', accent: '#ff5d8f', soft: '#ffd23f', deep: '#2b2b3a', ink: '#2b2b3a' };
  VES.registerStyle('lemo:memphis-diorama', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress; elements reveal
       cue-aware (item.cueAt / lemo.cues) or spread so the last one
       lands at ~85% of the beat. t stays seconds and drives element
       idle/highlight + town life, so motion is on the subject, not
       only the peripheral confetti. */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const revealPhase = (item, i, count) => {
      const cue = K.resolveCue ? K.resolveCue(item, i, { cues: m.cues || m.words }) : null;
      return cue != null
        ? K.cuePhase(bp, cue, cue > .78 ? Math.max(.07, .92 - cue) : .16)
        : K.spreadStagger(bp, i, count, { start: .08, end: .85 });
    };
    ctx.fillStyle = '#fdfbf6'; ctx.fillRect(0, 0, w, h);
    /* dotted Memphis grid */
    ctx.save(); ctx.fillStyle = 'rgba(43,43,58,.13)';
    const gap = st.u * .055;
    for (let y = gap; y < h; y += gap) for (let x = gap; x < w; x += gap) {
      ctx.beginPath(); ctx.arc(x, y, st.u * .0035, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    /* diorama base: iso diamond slab with thickness */
    const cx = w / 2, cy = st.y + st.height * .56;
    /* slab sized to the stage height in landscape, not stretched to the
       full width (which flattened the diamond and shrank the town) */
    const iw = Math.min(st.width * .5, st.height * .98), ih = iw * .46, thick = st.u * .045;
    const top = [[cx, cy - ih], [cx + iw, cy], [cx, cy + ih], [cx - iw, cy]];
    const face = (pts, color) => {
      ctx.fillStyle = color; ctx.beginPath();
      pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = P.deep; ctx.lineWidth = Math.max(1.4, st.u * .0035); ctx.stroke();
    };
    ctx.save(); ctx.fillStyle = 'rgba(43,43,58,.12)';
    ctx.beginPath(); ctx.ellipse(cx, cy + ih + thick * 1.5, iw * .92, ih * .34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    face([top[3], top[2], [cx, cy + ih + thick], [cx - iw, cy + thick]], '#f2c6a0');
    face([top[2], top[1], [cx + iw, cy + thick], [cx, cy + ih + thick]], '#e0a878');
    face(top, '#cdeac0');
    /* clipped to the diamond: fields, river, road */
    ctx.save();
    ctx.beginPath(); top.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.clip();
    /* patchwork fields top-right */
    /* patchwork fields as true iso tiles sharing edges (two grid vectors) */
    const fieldCols = ['#f7d774', '#f2c14e', '#ffe29a', '#eec25e'];
    const ex = [iw * .24, ih * .24], ey = [-iw * .24, ih * .24];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      ctx.fillStyle = fieldCols[(r * 4 + c) % 4];
      const ox = cx + iw * .04 + ex[0] * c + ey[0] * r;
      const oy = cy - ih * .92 + ex[1] * c + ey[1] * r;
      ctx.beginPath();
      ctx.moveTo(ox, oy); ctx.lineTo(ox + ex[0], oy + ex[1]);
      ctx.lineTo(ox + ex[0] + ey[0], oy + ex[1] + ey[1]);
      ctx.lineTo(ox + ey[0], oy + ey[1]);
      ctx.closePath(); ctx.fill();
    }
    /* river sweeping down the left */
    ctx.strokeStyle = '#57b8e6'; ctx.lineCap = 'round'; ctx.lineWidth = iw * .17;
    ctx.beginPath();
    ctx.moveTo(cx - iw * .28, cy - ih * 1.05);
    ctx.quadraticCurveTo(cx - iw * .72, cy - ih * .1, cx - iw * .5, cy + ih * 1.05);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = Math.max(1.6, st.u * .005);
    ctx.setLineDash([st.u * .04, st.u * .035]); ctx.lineDashOffset = -t * st.u * .3;
    ctx.beginPath();
    ctx.moveTo(cx - iw * .28, cy - ih * 1.05);
    ctx.quadraticCurveTo(cx - iw * .72, cy - ih * .1, cx - iw * .5, cy + ih * 1.05);
    ctx.stroke(); ctx.setLineDash([]);
    /* sun-glint sweep travelling across the fields/river (clipped to
       the diamond, soft alpha, deterministic in t) */
    ctx.save();
    const sweepX = cx - iw * 1.2 + ((t * .14) % 1) * iw * 2.4;
    const sweep = ctx.createLinearGradient(sweepX - iw * .42, 0, sweepX + iw * .42, 0);
    sweep.addColorStop(0, 'rgba(255,255,255,0)');
    sweep.addColorStop(.5, 'rgba(255,255,255,.13)');
    sweep.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(cx - iw, cy - ih, iw * 2, ih * 2);
    ctx.restore();
    /* pastel rooftops row on a shared iso street strip joining their bases */
    const roofs = ['#ff8fab', '#7fc8e8', '#95d5b2', '#ffd166', '#c3aed6'];
    ctx.fillStyle = '#e8dcc8';
    ctx.beginPath();
    ctx.moveTo(cx - iw * .1, cy - ih * .12 + st.u * .075);
    ctx.lineTo(cx + iw * .86, cy + ih * .28 + st.u * .075);
    ctx.lineTo(cx + iw * .8, cy + ih * .42 + st.u * .075);
    ctx.lineTo(cx - iw * .16, cy + ih * .02 + st.u * .075);
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const hx = cx - iw * .05 + i * iw * .19, hy = cy - ih * .12 + i * ih * .1;
      const hw = iw * .16, hh = st.u * .075;
      ctx.fillStyle = '#fff6e8'; ctx.fillRect(hx, hy, hw, hh);
      ctx.strokeStyle = P.deep; ctx.lineWidth = Math.max(1.2, st.u * .003); ctx.strokeRect(hx, hy, hw, hh);
      ctx.fillStyle = roofs[i];
      ctx.beginPath();
      ctx.moveTo(hx - hw * .06, hy); ctx.lineTo(hx + hw * .5, hy - hh * .52); ctx.lineTo(hx + hw * 1.06, hy);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = P.deep; ctx.fillRect(hx + hw * .38, hy + hh * .42, hw * .24, hh * .58);
      /* chimney smoke puffs rising/drifting on seeded cycles */
      for (let s = 0; s < 3; s++) {
        const q = (t * .32 + i * .23 + s / 3) % 1;
        ctx.save();
        ctx.globalAlpha = Math.sin(Math.PI * q) * .5;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(hx + hw * .78 + Math.sin(t * 1.4 + i + s * 2) * st.u * .008 + q * st.u * .03,
          hy - hh * .5 - q * st.u * .09, st.u * (.008 + q * .016), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    /* tiny round trees, canopies swaying on seeded phases */
    const rand = K.rng(53);
    for (let i = 0; i < 8; i++) {
      const tx = cx - iw * .8 + rand() * iw * 1.6, ty = cy - ih * .5 + rand() * ih * 1.25;
      const sway = Math.sin(t * 1.6 + i * 1.93) * st.u * .009;
      ctx.strokeStyle = P.deep; ctx.lineWidth = Math.max(1.4, st.u * .004);
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + sway * .4, ty - st.u * .02, tx + sway, ty - st.u * .038);
      ctx.stroke();
      ctx.fillStyle = ['#ff8fab', '#ffd23f', '#95d5b2', '#ff9f68'][i % 4];
      ctx.beginPath();
      ctx.arc(tx + sway, ty - st.u * .055 + Math.cos(t * 1.3 + i) * st.u * .004,
        st.u * .032 * (1 + Math.sin(t * 1.9 + i * 2.4) * .06), 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    /* confetti shapes floating around the stage */
    const confetti = (x, y, s, kind, color, rot) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(2, st.u * .007); ctx.lineCap = 'round';
      if (kind === 0) { /* squiggle */
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const px = -s + 2 * s * i / 20, py = Math.sin(i / 20 * Math.PI * 3) * s * .32;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
      } else if (kind === 1) { ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s, s); ctx.lineTo(-s, s); ctx.closePath(); ctx.fill(); }
      else if (kind === 2) { ctx.beginPath(); ctx.arc(0, 0, s, Math.PI, 0); ctx.closePath(); ctx.fill(); }
      else if (kind === 3) {
        ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.moveTo(0, -s); ctx.lineTo(0, s); ctx.stroke();
      } else { ctx.beginPath(); ctx.arc(0, 0, s * .8, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    };
    const crand = K.rng(67);
    const cols = [P.accent, P.main, P.soft, '#7c5cff', '#ff9f68'];
    for (let i = 0; i < 16; i++) {
      const fx = .06 + crand() * .88, fy = crand();
      if (fx > .12 && fx < .88 && fy > .24 && fy < .72) continue;
      const confY = Math.min(fy * h, st.noteY - st.u * .09)
        + Math.sin(t * 4 + i * 1.9) * st.u * .012;
      if (confY < st.titleY + st.u * .09) continue; /* keep title clear */
      confetti(fx * w, confY,
        st.u * (.018 + crand() * .02), i % 5, cols[i % 5], t * .5 * (i % 2 ? 1 : -1) + i);
    }
    /* elements as bold objects on pastel blocks */
    const base = Math.min(st.width, st.height);
    const items = [...(m.elements || [])].sort((a, b) => a.at[1] - b.at[1]);
    const blockCols = ['#ffe5ec', '#d8f3dc', '#fff3b0', '#e0e7ff'];
    const boost = st.vertical ? .66 : 1.02;
    const bottoms = { chair: .5, triangle: .39, circle: .45, house: .45, tree: .5,
      person: .5, crowd: .5, building: .5, star: .5, heart: .43, gear: .5, bulb: .39,
      arrow: .34, target: .48, sun: .48, moon: .4, cloud: .28, wave: .45, boat: .43,
      car: .36, truck: .36, train: .46, castle: .47, factory: .45, door: .5 };
    const layout = items.map(item => ({
      x: cx + (item.at[0] - 50) / 100 * iw * 1.5,
      size: base * (item.size || 26) / 100 * boost,
    }));
    const byX = [...layout].sort((a, b) => a.x - b.x);
    for (let i = 1; i < byX.length; i++) {
      const need = (byX[i].size + byX[i - 1].size) * .5;
      if (byX[i].x - byX[i - 1].x < need) byX[i].x = byX[i - 1].x + need;
    }
    const over = byX.length ? byX[byX.length - 1].x + byX[byX.length - 1].size * .5 - (cx + iw * .98) : 0;
    if (over > 0) layout.forEach(q => { q.x -= over; });
    items.forEach((item, i) => {
      const rawPhase = revealPhase(item, i, items.length);
      const phase = K.easeOut(rawPhase);
      if (phase <= 0) return;
      /* objects placed on the slab itself, scaled to it in both orientations */
      const x = layout[i].x;
      const y = cy + (item.at[1] - 62) / 100 * ih * (st.vertical ? 1.55 : 1.3);
      const size = layout[i].size;
      const bw2 = size * 1.06, bh2 = size * .3;
      ctx.save(); ctx.globalAlpha = phase;
      /* iso block pedestal */
      const py = y + size * .52;
      face([[x - bw2 / 2, py], [x, py + bh2 * .42], [x, py + bh2], [x - bw2 / 2, py + bh2 * .58]], blockCols[i % 4]);
      face([[x, py + bh2 * .42], [x + bw2 / 2, py], [x + bw2 / 2, py + bh2 * .58], [x, py + bh2]], '#e8dcc8');
      face([[x, py - bh2 * .42], [x + bw2 / 2, py], [x, py + bh2 * .42], [x - bw2 / 2, py]], '#ffffff');
      /* settles so its own base registers on the block top face */
      const bounce = (1 - K.backOut(phase)) * st.u * .06;
      const elemY = py - bh2 * .12 - size * (bottoms[item.kind] ?? .45);
      /* element idle + travelling highlight: landed objects bob/rock/
         breathe on seeded phases and a dashed ring pulses around each
         in turn (flowPulse, brightest near its narration cue) — the
         subject moves, not just the confetti. Caption-safe: all of it
         stays on the slab, labels are drawn untransformed. */
      const idleAmp = K.easeOut(rawPhase);
      const idleX = Math.sin(t * 1.25 + i * 2.03) * st.u * .006 * idleAmp;
      const idleY = Math.sin(t * 1.7 + i * 1.71) * st.u * .009 * idleAmp;
      const pulse = Math.max(K.flowPulse(t, i, items.length),
        K.highlightTravel(bp, i, items.length, { start: .08, end: .85 }))
        * K.clamp((rawPhase - .65) / .35); /* only once nearly landed */
      /* contact shadow on the block top, breathing against the bob */
      ctx.save();
      ctx.fillStyle = 'rgba(43,43,58,.18)';
      const shScale = 1 - idleY / (st.u * .25);
      ctx.beginPath();
      ctx.ellipse(x + idleX * .5, py - bh2 * .05, size * .36 * shScale,
        size * .09 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
      if (pulse > .04) {
        ctx.strokeStyle = i % 2 ? P.main : P.accent;
        ctx.globalAlpha = phase * (.25 + .65 * pulse);
        ctx.lineWidth = Math.max(2, st.u * .007);
        ctx.setLineDash([st.u * .03, st.u * .022]);
        ctx.lineDashOffset = -t * st.u * .12;
        ctx.beginPath();
        ctx.arc(x + idleX, elemY + idleY, size * (.58 + pulse * .07), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        /* glow pool on the pedestal top */
        ctx.globalAlpha = phase * pulse * .35;
        ctx.fillStyle = i % 2 ? P.main : P.accent;
        ctx.beginPath();
        ctx.ellipse(x, py - bh2 * .05, size * .44, size * .12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.save();
      const baseY = py - bh2 * .12;
      ctx.translate(x + idleX, baseY + idleY);
      ctx.rotate(Math.sin(t * 1.05 + i * 2.29) * .02 * idleAmp);
      const breathe = 1 + Math.sin(t * 1.57 + i * 2.71) * .016 * idleAmp;
      ctx.scale(breathe, breathe);
      ctx.translate(-x, -baseY);
      if (item.kind === 'chair') {
        /* Memphis chair built from blocks: back slab, seat, two legs,
           round cushion — proportions of a real side chair */
        const s2 = size, top2 = elemY + bounce - s2 * .5;
        ctx.fillStyle = P[item.tone] || P.main; ctx.strokeStyle = P.deep;
        ctx.lineWidth = Math.max(1.6, st.u * .004); ctx.lineJoin = 'round';
        const part = (px, py2, pw, ph, color) => {
          ctx.fillStyle = color; ctx.beginPath(); ctx.rect(px, py2, pw, ph); ctx.fill(); ctx.stroke();
        };
        part(x - s2 * .34, top2, s2 * .16, s2 * .52, P[item.tone] || P.main); /* back post */
        part(x - s2 * .34, top2, s2 * .62, s2 * .15, '#ffd23f'); /* top rail */
        part(x - s2 * .34, top2 + s2 * .3, s2 * .56, s2 * .13, '#57b8e6'); /* mid slat */
        part(x - s2 * .4, top2 + s2 * .52, s2 * .82, s2 * .15, P[item.tone] || P.main); /* seat */
        part(x - s2 * .34, top2 + s2 * .67, s2 * .13, s2 * .33, P.deep);
        part(x + s2 * .26, top2 + s2 * .67, s2 * .13, s2 * .33, P.deep);
        ctx.fillStyle = '#fff6e8'; ctx.beginPath();
        ctx.arc(x + s2 * .02, top2 + s2 * .52, s2 * .13, Math.PI, 0); ctx.fill(); ctx.stroke();
      } else {
        K.element(ctx, item.kind, x, elemY + bounce, size, P[item.tone] || P.main,
          { outline: P.deep, outlineWidth: .06 });
      }
      ctx.restore(); /* idle transform */
      ctx.restore(); /* phase alpha */
      if (phase > .85 && item.label) K.elementLabel(ctx, x, Math.min(py + bh2 + st.u * .05, st.noteY - st.u * .012), item.label, P.ink, st.u, 'rgba(253,251,246,.92)');
    });
    /* arch backdrop accent: slowly rotating dashed arc */
    ctx.save(); ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .016; ctx.lineCap = 'round';
    ctx.setLineDash([st.u * .05, st.u * .03]); ctx.lineDashOffset = -t * st.u * .08;
    ctx.beginPath();
    ctx.arc(w * .16, st.y + st.height * .2,
      st.u * .07 * (1 + Math.sin(t * 1.2) * .05), Math.PI * .95, Math.PI * 2.0);
    ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    K.title(ctx, st, scene.title, P.ink, { weight: 900 });
    /* squiggle underline: draws in early, then the wave keeps
       travelling; sits below the last wrapped title line */
    ctx.save(); ctx.strokeStyle = P.accent; ctx.lineWidth = Math.max(2.5, st.u * .008); ctx.lineCap = 'round';
    ctx.font = `900 ${st.u * .058}px sans-serif`;
    const titleLines = K.wrap(ctx, scene.title, st.mw, 2).length;
    ctx.beginPath();
    const uw = st.u * .34 * K.easeOut(K.clamp(bp / .42));
    for (let i = 0; i <= 24; i++) {
      const px = st.mx + uw * i / 24;
      const py = st.titleY + (titleLines - 1) * st.u * .068 + st.u * .045
        + Math.sin(i / 24 * Math.PI * 4 - t * 3.2) * st.u * .008;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke(); ctx.restore();
    K.note(ctx, st, m.note, '#5a5a6e', { weight: 600 });
  }});
})();
