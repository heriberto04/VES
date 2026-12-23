/* Low-poly isometric island: faceted terrain block, pastel sky, pieces
   landing with a springy bounce. Orthographic 2:1 isometric projection. */
(() => {
  const P = { ink: '#2f3e46', main: '#e76f51', accent: '#2a9d8f', soft: '#e9c46a', deep: '#264653' };
  VES.registerStyle('lemo:lowpoly-island', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress; authored reveals are
       cue-aware (item.cueAt / lemo.cues) or spread so the last piece
       finishes landing at ~85% of the beat. t stays seconds and drives
       the idle life (island sway, boat bob, water shimmer) so the
       subject itself never freezes in the last third. */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    const items = m.elements || [];
    const revealPhase = (item, i) => {
      const cue = K.resolveCue ? K.resolveCue(item, i, { cues: m.cues || m.words }) : null;
      return cue != null
        ? K.cuePhase(bp, cue, cue > .78 ? Math.max(.07, .92 - cue) : .16)
        : K.spreadStagger(bp, i, items.length, { start: .12, end: .85 });
    };
    const dusk = m.variant === 'dusk';
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (dusk) { grad.addColorStop(0, '#5b4a8a'); grad.addColorStop(.6, '#c86b98'); grad.addColorStop(1, '#f2a65a'); }
    else { grad.addColorStop(0, '#a8dadc'); grad.addColorStop(.6, '#d8f0ee'); grad.addColorStop(1, '#f7f3e3'); }
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    /* sun + drifting low-poly clouds */
    /* faceted sun: 12-gon core, triangular rays sharing its vertices;
       rays turn slowly and the core breathes so the sky stays alive */
    ctx.save(); ctx.translate(w * .82, h * .16 + Math.sin(t * .6) * st.u * .006);
    ctx.rotate(t * .045);
    const sunPulse = 1 + Math.sin(t * 1.4) * .035; ctx.scale(sunPulse, sunPulse);
    ctx.fillStyle = dusk ? '#ffd9a0' : '#f6d860';
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, r1 = st.u * .052, r2 = st.u * .085;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - .16) * r1, Math.sin(a - .16) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.lineTo(Math.cos(a + .16) * r1, Math.sin(a + .16) * r1);
      ctx.closePath(); ctx.fill();
    }
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      i ? ctx.lineTo(Math.cos(a) * st.u * .05, Math.sin(a) * st.u * .05)
        : ctx.moveTo(st.u * .05, 0);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
    for (let i = 0; i < 3; i++) {
      const cx = (.16 + ((i * .31 + t * .02) % .58)) * w;
      const cy2 = h * (.15 + i * .06) + Math.sin(t * .8 + i * 2.1) * st.u * .008;
      const cs = st.u * (.075 + i * .013);
      ctx.save(); ctx.globalAlpha = .92;
      const bumps = [[-1, .25, .55], [-.35, -.3, .8], [.45, -.18, .68], [1, .25, .5]];
      bumps.forEach(([dx, dy, r], bi) => {
        ctx.fillStyle = bi % 2 ? '#eef6f4' : '#ffffff';
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = k * Math.PI * 2 / 7;
          const px = cx + dx * cs + Math.cos(a) * r * cs;
          const py = cy2 + dy * cs + Math.sin(a) * r * cs * .72;
          k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath(); ctx.fill();
      });
      ctx.restore();
    }
    /* water facets */
    const waterY = st.y + st.height * .86;
    ctx.fillStyle = dusk ? '#7a5c9e' : '#5db8c4';
    ctx.fillRect(0, waterY, w, h - waterY);
    /* water shimmer: seeded facets drift sideways and twinkle on
       de-synced phases, plus two slow highlight rows travelling the
       surface — deterministic in t, kept below the note band */
    const rand = K.rng(3);
    ctx.save(); ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 34; i++) {
      const baseX = rand() * w, fy = waterY + rand() * (h - waterY) * .8;
      const fx = baseX + Math.sin(t * .9 + i * 1.7) * st.u * .016;
      ctx.globalAlpha = .14 + .34 * (.5 + .5 * Math.sin(t * 2.1 + i * 2.39));
      ctx.beginPath();
      ctx.moveTo(fx, fy); ctx.lineTo(fx + st.u * .055, fy); ctx.lineTo(fx + st.u * .027, fy + st.u * .015);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineCap = 'round';
    for (let r = 0; r < 2; r++) {
      const ry = waterY + (h - waterY) * (.3 + r * .34);
      ctx.globalAlpha = .32 + .2 * Math.sin(t * 1.3 + r * 2.4);
      ctx.lineWidth = Math.max(1.4, st.u * .004);
      ctx.setLineDash([st.u * .07, st.u * .09]);
      ctx.lineDashOffset = -t * st.u * (.06 + r * .03);
      ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(w, ry); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
    /* isometric island block: top diamond + two cliff faces. Width is
       capped by stage height in landscape so the diamond keeps 2:1 iso
       proportions instead of stretching across the frame, and the tip
       sits just under the waterline in both orientations. */
    const cx = w / 2;
    const iw = Math.min(st.width * .46, st.height * (st.vertical ? .52 : .8));
    const ih = iw * .5, depth = st.height * (st.vertical ? .24 : .3);
    const cy = waterY - ih - depth * .62;
    const bounce = K.backOut(K.clamp(bp / .26));
    /* idle island sway: the whole chunk (and every piece riding it)
       bobs and tilts gently forever, amplitude caption-safe */
    const swayX = Math.sin(t * .47) * st.u * .007;
    const swayY = (Math.sin(t * 1.08) * .62 + Math.sin(t * .53 + 1.3) * .38) * st.u * .011;
    const swayRot = Math.sin(t * .71) * .005;
    /* contact shadow + foam ring ground the floating chunk on the
       water; both breathe against the bob and the foam ring ripples */
    ctx.save();
    const shadowScale = 1 - swayY / (st.u * .3);
    ctx.fillStyle = 'rgba(20,70,90,.28)';
    ctx.beginPath(); ctx.ellipse(cx + swayX * .6, waterY + st.u * .05, iw * .72 * shadowScale, st.u * .045 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();
    for (let r = 0; r < 2; r++) {
      const ripple = ((t * .22 + r * .5) % 1);
      ctx.strokeStyle = `rgba(255,255,255,${(.55 * (1 - ripple)).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.6, st.u * .005);
      ctx.beginPath();
      ctx.ellipse(cx + swayX * .6, waterY + st.u * .05,
        iw * (.78 + ripple * .16), st.u * (.056 + ripple * .03), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.translate(cx + swayX, cy + swayY + (1 - bounce) * st.u * .04);
    ctx.rotate(swayRot);
    const top = [[0, -ih], [iw, 0], [0, ih], [-iw, 0]];
    const face = (pts, color) => {
      ctx.fillStyle = color; ctx.beginPath();
      pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
      ctx.closePath(); ctx.fill();
    };
    /* cliff facets: subdivided quads sharing vertices, alternating tones
       so the underside reads as rock, not a smooth kite */
    const cliffL = dusk ? ['#8a5a44', '#7c4f3a', '#96644c'] : ['#b07d4f', '#a06c40', '#bd8a5c'];
    const cliffR = dusk ? ['#6f4636', '#5f3b2e', '#7d5040'] : ['#8f6238', '#7d532e', '#9c6f42'];
    const midL = [-iw * .5, ih * .55], midR = [iw * .5, ih * .55];
    const lowL = [-iw * .34, ih + depth * .55], lowR = [iw * .34, ih + depth * .55];
    face([top[3], midL, lowL, [-iw * .55, depth * .72]], cliffL[0]);
    face([midL, top[2], [0, ih + depth], lowL], cliffL[1]);
    face([top[3], [-iw * .55, depth * .72], lowL], cliffL[2]);
    face([top[2], midR, lowR, [0, ih + depth]], cliffR[0]);
    face([midR, top[1], [iw * .55, depth * .72], lowR], cliffR[1]);
    face([top[1], [iw * .55, depth * .72], lowR], cliffR[2]);
    /* sand rim peeking under the grass diamond */
    face([[0, -ih * 1.04], [iw * 1.03, ih * .04], [0, ih * 1.08], [-iw * 1.03, ih * .04]],
      dusk ? '#c9a06a' : '#ecd9a0');
    /* grass top triangulated around an off-center hub: seams follow iso
       axes, no hard horizontal line through the pieces */
    const hub = [-iw * .12, -ih * .08];
    const greens = dusk ? ['#7fae6d', '#74a262', '#8ab877', '#6c975c']
                        : ['#8fce6e', '#84c464', '#9ad97c', '#7ab95e'];
    face([top[0], top[1], hub], greens[0]);
    face([top[1], top[2], hub], greens[1]);
    face([top[2], top[3], hub], greens[2]);
    face([top[3], top[0], hub], greens[3]);
    ctx.restore();
    /* pieces land on the island top with bounce; boats ride the water */
    const onIsland = { x: cx - iw * .78, y: cy - ih * .95, width: iw * 1.56, height: ih * 1.7 };
    const BOTTOM = { car: .31, check: .32, chart: .44, arrow: .34, house: .45,
                     boat: .43, plane: .44, truck: .36, train: .47, screen: .44 };
    items.forEach((item, i) => {
      const phase = revealPhase(item, i);
      if (phase <= 0) return;
      const size = Math.min(st.width, st.height) * (item.size || 24) / 100
        * (st.vertical ? .86 : 1.3);
      const bf = BOTTOM[item.kind] == null ? .5 : BOTTOM[item.kind];
      let x = onIsland.x + item.at[0] / 100 * onIsland.width;
      let y = onIsland.y + item.at[1] / 100 * onIsland.height;
      /* idle life once landed: boats bob/rock on the water, island
         pieces ride the island sway plus a small seeded breathing */
      const idleAmp = K.easeOut(phase);
      const boatBob = item.kind === 'boat'
        ? Math.sin(t * 1.7 + i * 2.1) * st.u * .013 * idleAmp : 0;
      if (item.kind === 'boat') {
        x = cx + (item.at[0] >= 50 ? 1 : -1) * iw * .82
          + Math.sin(t * .6 + i * 1.7) * st.u * .012 * idleAmp;
        y = waterY + st.u * .035 - size * bf + boatBob; /* hull sits in the water */
      } else {
        if (st.vertical) x = cx + (x - cx) * 1.16; /* un-crowd the diamond */
        /* clamp the piece's base onto the diamond at its x position */
        const half = ih * Math.max(0, 1 - Math.abs(x - cx) / iw);
        const baseY = Math.max(cy - half + size * .12,
                               Math.min(y + size * bf, cy + half - 2));
        y = baseY - size * bf;
        /* ride the island sway so pieces stay planted on the grass */
        x += swayX + Math.sin(t * .9 + i * 2.3) * st.u * .003 * idleAmp;
        y += swayY + (1 - bounce) * st.u * .04;
      }
      /* drop-in, capped so a falling piece never crosses the title
         band (title-safe) and boats settle from just above the water */
      let drop = (1 - K.easeOut(phase)) * st.u * (item.kind === 'boat' ? .07 : .22);
      const titleClear = st.titleY + st.u * .055;
      drop = Math.min(drop, Math.max(0, (y - size * .52) - titleClear));
      /* contact shadow at the landing spot (shrinks as the piece falls) */
      ctx.save();
      ctx.fillStyle = item.kind === 'boat' ? 'rgba(20,70,90,.35)' : 'rgba(35,80,40,.3)';
      const shScale = .55 + .45 * K.easeOut(phase);
      ctx.beginPath();
      ctx.ellipse(x + size * .06, y + size * bf + st.u * .008,
        size * .42 * shScale, size * .09 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
      if (item.kind === 'boat') {
        /* wake ring expands/fades on the bob cycle */
        const wake = ((t * .45 + i * .37) % 1);
        ctx.strokeStyle = `rgba(255,255,255,${(.65 * (1 - wake)).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.4, st.u * .004);
        ctx.beginPath();
        ctx.ellipse(x, y - boatBob + size * bf + st.u * .01,
          size * (.5 + wake * .3), size * (.11 + wake * .07), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      /* travelling highlight: a soft ring pulses at each landed
         piece's base in turn (flowPulse), brightest near its cue */
      const pulse = Math.max(K.flowPulse(t, i, items.length) * .8,
        K.highlightTravel(bp, i, items.length, { start: .12, end: .85 }))
        * K.clamp((phase - .7) / .3); /* only once nearly landed */
      if (pulse > .04) {
        ctx.strokeStyle = dusk ? `rgba(255,217,160,${(.75 * pulse).toFixed(3)})`
                               : `rgba(255,255,255,${(.8 * pulse).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.8, st.u * .006);
        ctx.beginPath();
        ctx.ellipse(x, y + size * bf + st.u * .008,
          size * (.46 + pulse * .12), size * (.1 + pulse * .03), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      /* stretch while falling, settle round at touchdown; landed
         pieces keep a gentle seeded rock/breathing around their base */
      const stretch = phase >= 1 ? 1 : 1 + Math.sin(phase * Math.PI) * .07;
      const rock = item.kind === 'boat'
        ? Math.sin(t * 1.3 + i * 2.1) * .035 * idleAmp
        : Math.sin(t * 1.05 + i * 1.9) * .012 * idleAmp;
      const breathe = 1 + Math.sin(t * 1.57 + i * 2.7) * .014 * idleAmp;
      ctx.save();
      ctx.translate(x, y - drop + size * bf); ctx.rotate(rock);
      ctx.scale(breathe / stretch, breathe * stretch);
      ctx.translate(-x, -(y - drop + size * bf));
      if (['house', 'building', 'castle', 'factory'].includes(item.kind))
        K.element(ctx, item.kind, x + size * .08, y - drop - size * .045, size,
          'rgba(38,70,83,.35)');
      K.element(ctx, item.kind, x, y - drop, size, P[item.tone] || P.main);
      ctx.restore();
      if (phase > .9 && item.label)
        K.elementLabel(ctx, x, y + size * bf + st.u * .04, item.label, P.ink, st.u,
          item.kind === 'boat' ? 'rgba(240,250,250,.85)' : 'rgba(240,250,230,.8)');
    });
    K.title(ctx, st, scene.title, dusk ? '#fff6e8' : P.deep, { align: 'center' });
    K.note(ctx, st, m.note, dusk ? '#ffe9d2' : P.ink, { align: 'center' });
  }});
})();
