/* Isometric infographic: a diamond slab with iso grid and shaded sides,
   elements standing on it with callout labels and leader lines. */
(() => {
  'use strict';
  const K = window.VESKit;
  const P = { main: '#1d7a8c', accent: '#e4572e', soft: '#f2b705', deep: '#175263' };
  VES.registerStyle('lemo:iso-infographic', { draw(ctx, w, h, scene, t) {
    const st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#f6f1e3'; ctx.fillRect(0, 0, w, h);
    K.title(ctx, st, scene.title, '#22303a', { weight: 800 });
    /* slab geometry */
    const cx = w / 2;
    /* keep the 2:1 diamond inside the frame in both orientations:
       portrait is width-bound, landscape is height-bound */
    const rx = Math.min(st.width * .47, st.vertical ? st.height * 1.24 : h * .62);
    const ry = rx * .5, depth = st.u * .07;
    const cy = st.vertical ? st.y + st.height * .52 : h * .54;
    const rise = K.easeOut(K.clamp(t / .45));
    const top = cy - (1 - rise) * st.u * .06;
    const L = [cx - rx, top], T = [cx, top - ry], R = [cx + rx, top], B = [cx, top + ry];
    const poly = pts => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
      ctx.closePath();
    };
    /* sides */
    ctx.fillStyle = '#b8a888';
    poly([L, B, [B[0], B[1] + depth], [L[0], L[1] + depth]]); ctx.fill();
    ctx.fillStyle = '#97855f';
    poly([B, R, [R[0], R[1] + depth], [B[0], B[1] + depth]]); ctx.fill();
    /* top face in two-tone halves */
    ctx.fillStyle = '#7fb069'; poly([L, T, B]); ctx.fill();
    ctx.fillStyle = '#4d96c4'; poly([T, R, B]); ctx.fill();
    /* iso grid clipped to top */
    ctx.save(); poly([L, T, R, B]); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      ctx.beginPath();
      ctx.moveTo(K.lerp(L[0], T[0], f), K.lerp(L[1], T[1], f));
      ctx.lineTo(K.lerp(B[0], R[0], f), K.lerp(B[1], R[1], f)); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(K.lerp(T[0], R[0], f), K.lerp(T[1], R[1], f));
      ctx.lineTo(K.lerp(L[0], B[0], f), K.lerp(L[1], B[1], f)); ctx.stroke();
    }
    /* river band across the blue half */
    ctx.strokeStyle = 'rgba(220,240,255,.55)'; ctx.lineWidth = st.u * .014; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + rx * .02, top - ry * 1.15);
    ctx.quadraticCurveTo(cx + rx * .45, top - ry * .1, cx + rx * .22, top + ry * 1.15);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(34,48,58,.35)'; ctx.lineWidth = st.u * .004;
    poly([L, T, R, B]); ctx.stroke();
    /* elements stand on the slab; authored coords map into the diamond */
    const base = Math.min(st.width, st.height);
    const BOTTOM = { factory: .45, chart: .47, truck: .36, house: .45, tree: .5,
                     building: .5, person: .5, car: .36 };
    const TOP = { factory: .56, chart: .33, truck: .31, house: .45, tree: .5,
                  building: .5, person: .5, car: .28 };
    /* leader anchor x-offset: chimney / tallest bar, not empty air */
    const ANCHOR = { factory: .28, chart: .3, truck: .1 };
    const ordered = (m.elements || []).map((item, i) => ({ item, i }))
      .sort((a, b) => a.item.at[1] - b.item.at[1]);
    ordered.forEach(({ item, i }) => {
      const ph = K.easeOut(K.stagger(t, i, .13, .45));
      if (ph <= 0) return;
      const u = (item.at[0] - 50) / 50, v = (item.at[1] - 52) / 52;
      const x = cx + u * rx * .78;
      const groundY = top + v * ry * .72 + Math.abs(u) * ry * .18;
      const size = base * (item.size || 26) / 100 * (st.vertical ? .58 : .95);
      const bf = BOTTOM[item.kind] == null ? .48 : BOTTOM[item.kind];
      const y = groundY - size * bf - (1 - ph) * st.u * .09;
      ctx.save(); ctx.globalAlpha = ph;
      ctx.fillStyle = 'rgba(34,48,58,.28)';
      ctx.beginPath();
      ctx.ellipse(x, groundY + size * .035, size * .42, size * .11, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.restore();
      /* extruded shade copy for fake iso depth */
      K.element(ctx, item.kind, x + st.u * .008, y, size, P.deep,
        { alpha: .22 * ph });
      K.element(ctx, item.kind, x, y, size, P[item.tone] || P.main, { alpha: ph });
      /* callout: leader line up to a small label chip */
      if (item.label && ph > .6) {
        const topY = y - size * (TOP[item.kind] == null ? .5 : TOP[item.kind]);
        const ax = x + size * (ANCHOR[item.kind] || 0);
        const ly = topY - st.u * .055;
        ctx.save(); ctx.globalAlpha = K.clamp((ph - .6) / .4);
        ctx.strokeStyle = '#22303a'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(ax, topY); ctx.lineTo(ax, ly + st.u * .014); ctx.stroke();
        ctx.fillStyle = '#22303a';
        ctx.beginPath(); ctx.arc(ax, topY, st.u * .007, 0, Math.PI * 2); ctx.fill();
        ctx.font = `700 ${st.u * .024}px Arial, sans-serif`;
        const tw = ctx.measureText(item.label).width + st.u * .03;
        ctx.fillStyle = '#ffffff';
        K.rounded(ctx, ax - tw / 2, ly - st.u * .026, tw, st.u * .04, st.u * .008); ctx.fill();
        ctx.strokeStyle = 'rgba(34,48,58,.4)';
        K.rounded(ctx, ax - tw / 2, ly - st.u * .026, tw, st.u * .04, st.u * .008); ctx.stroke();
        ctx.fillStyle = '#22303a'; ctx.textAlign = 'center';
        ctx.fillText(item.label, ax, ly + st.u * .003);
        ctx.restore();
      }
    });
    /* info box, bottom-left above the note */
    ctx.save();
    const bw = st.u * .34, bh = st.u * .085;
    const bx = w - st.mx - bw;
    const by = st.vertical
      ? Math.min(st.noteY - bh - st.u * .035, top + ry + depth + st.u * .03)
      : st.titleY - st.u * .02; /* landscape: free corner, clear of the slab */
    ctx.fillStyle = '#ffffff';
    K.rounded(ctx, bx, by, bw, bh, st.u * .01); ctx.fill();
    ctx.strokeStyle = 'rgba(34,48,58,.35)'; ctx.lineWidth = 1;
    K.rounded(ctx, bx, by, bw, bh, st.u * .01); ctx.stroke();
    ctx.fillStyle = P.accent; ctx.fillRect(bx, by, st.u * .012, bh);
    ctx.fillStyle = '#22303a'; ctx.textAlign = 'left';
    ctx.font = `800 ${st.u * .022}px Arial, sans-serif`;
    ctx.fillText('AT A GLANCE', bx + st.u * .028, by + st.u * .032);
    ctx.fillStyle = 'rgba(34,48,58,.35)';
    [0.62, 0.45].forEach((f, i) =>
      ctx.fillRect(bx + st.u * .028, by + st.u * (.048 + i * .02), bw * f, st.u * .008));
    ctx.restore();
    K.note(ctx, st, m.note, '#44555f');
  }});
})();
