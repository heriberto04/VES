/* Low-poly isometric island: faceted terrain block, pastel sky, pieces
   landing with a springy bounce. Orthographic 2:1 isometric projection. */
(() => {
  const P = { ink: '#2f3e46', main: '#e76f51', accent: '#2a9d8f', soft: '#e9c46a', deep: '#264653' };
  VES.registerStyle('lemo:lowpoly-island', { draw(ctx, w, h, scene, t) {
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    const dusk = m.variant === 'dusk';
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (dusk) { grad.addColorStop(0, '#5b4a8a'); grad.addColorStop(.6, '#c86b98'); grad.addColorStop(1, '#f2a65a'); }
    else { grad.addColorStop(0, '#a8dadc'); grad.addColorStop(.6, '#d8f0ee'); grad.addColorStop(1, '#f7f3e3'); }
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    /* sun + drifting low-poly clouds */
    /* faceted sun: 12-gon core, triangular rays sharing its vertices */
    ctx.save(); ctx.translate(w * .82, h * .16);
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
      const cx = (.16 + ((i * .31 + t * .01) % .58)) * w;
      const cy2 = h * (.15 + i * .06), cs = st.u * (.075 + i * .013);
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
    const rand = K.rng(3);
    ctx.save(); ctx.globalAlpha = .35; ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) {
      const fx = rand() * w, fy = waterY + rand() * (h - waterY) * .8;
      ctx.beginPath();
      ctx.moveTo(fx, fy); ctx.lineTo(fx + st.u * .05, fy); ctx.lineTo(fx + st.u * .025, fy + st.u * .014);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* isometric island block: top diamond + two cliff faces. Width is
       capped by stage height in landscape so the diamond keeps 2:1 iso
       proportions instead of stretching across the frame, and the tip
       sits just under the waterline in both orientations. */
    const cx = w / 2;
    const iw = Math.min(st.width * .46, st.height * (st.vertical ? .52 : .8));
    const ih = iw * .5, depth = st.height * (st.vertical ? .24 : .3);
    const cy = waterY - ih - depth * .62;
    const bounce = K.backOut(K.clamp(t / .4));
    /* contact shadow + foam ring ground the floating chunk on the water */
    ctx.save();
    ctx.fillStyle = 'rgba(20,70,90,.28)';
    ctx.beginPath(); ctx.ellipse(cx, waterY + st.u * .05, iw * .72, st.u * .045, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1.6, st.u * .005);
    ctx.beginPath(); ctx.ellipse(cx, waterY + st.u * .05, iw * .8, st.u * .058, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(cx, cy + (1 - bounce) * st.u * .04);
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
    (m.elements || []).forEach((item, i) => {
      const phase = K.clamp((t - .18 - i * .1) / .4);
      if (phase <= 0) return;
      const size = Math.min(st.width, st.height) * (item.size || 24) / 100
        * (st.vertical ? .86 : 1.3);
      const bf = BOTTOM[item.kind] == null ? .5 : BOTTOM[item.kind];
      let x = onIsland.x + item.at[0] / 100 * onIsland.width;
      let y = onIsland.y + item.at[1] / 100 * onIsland.height;
      if (item.kind === 'boat') {
        x = cx + (item.at[0] >= 50 ? 1 : -1) * iw * .82;
        y = waterY + st.u * .035 - size * bf; /* hull sits in the water */
      } else {
        if (st.vertical) x = cx + (x - cx) * 1.16; /* un-crowd the diamond */
        /* clamp the piece's base onto the diamond at its x position */
        const half = ih * Math.max(0, 1 - Math.abs(x - cx) / iw);
        const baseY = Math.max(cy - half + size * .12,
                               Math.min(y + size * bf, cy + half - 2));
        y = baseY - size * bf;
      }
      const drop = (1 - K.easeOut(phase)) * st.u * .22;
      /* contact shadow at the landing spot (shrinks as the piece falls) */
      ctx.save();
      ctx.fillStyle = item.kind === 'boat' ? 'rgba(20,70,90,.35)' : 'rgba(35,80,40,.3)';
      const shScale = .55 + .45 * K.easeOut(phase);
      ctx.beginPath();
      ctx.ellipse(x + size * .06, y + size * bf + st.u * .008,
        size * .42 * shScale, size * .09 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
      if (item.kind === 'boat') {
        ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = Math.max(1.4, st.u * .004);
        ctx.beginPath();
        ctx.ellipse(x, y + size * bf + st.u * .01, size * .58, size * .13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      /* stretch while falling, settle round at touchdown */
      const stretch = phase >= 1 ? 1 : 1 + Math.sin(phase * Math.PI) * .07;
      ctx.save();
      ctx.translate(x, y - drop); ctx.scale(1 / stretch, stretch);
      ctx.translate(-x, -(y - drop));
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
