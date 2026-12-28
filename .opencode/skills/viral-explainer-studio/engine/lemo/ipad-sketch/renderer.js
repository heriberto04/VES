/* iPad sketch: cream tablet canvas, delicate ink-and-wash drawing,
   swatches and toolbar chrome, elements sketched in with undo ghosts. */
(() => {
  const P = { paper: '#f6f0e2', ink: '#3a3428', main: '#b5502e', accent: '#5d7d4f', soft: '#d9a441' };
  VES.registerStyle('lemo:ipad-sketch', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    /* faint dotted sketch grid */
    ctx.fillStyle = 'rgba(58,52,40,.13)';
    const gap = st.u * .045;
    for (let x = gap; x < w; x += gap) for (let y = gap; y < h; y += gap) ctx.fillRect(x, y, 2, 2);
    /* toolbar chrome: slim top bar with tool dots */
    ctx.fillStyle = 'rgba(58,52,40,.88)'; ctx.fillRect(0, 0, w, st.u * .052);
    const tools = ['#f6f0e2', P.main, P.accent, P.soft, '#7a9bb5'];
    tools.forEach((c, i) => {
      ctx.fillStyle = c; ctx.beginPath();
      ctx.arc(st.u * (.05 + i * .055), st.u * .026, st.u * .013, 0, Math.PI * 2); ctx.fill();
    });
    ctx.strokeStyle = 'rgba(246,240,226,.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); /* undo arrow */
    ctx.arc(w - st.u * .09, st.u * .026, st.u * .014, Math.PI * .4, Math.PI * 1.7); ctx.stroke();
    /* chevron tip lands exactly on the arc's start point */
    const ux = w - st.u * .09 + Math.cos(Math.PI * .4) * st.u * .014;
    const uy = st.u * .026 + Math.sin(Math.PI * .4) * st.u * .014;
    ctx.beginPath();
    ctx.moveTo(ux - st.u * .013, uy - st.u * .004); ctx.lineTo(ux, uy);
    ctx.lineTo(ux - st.u * .002, uy + st.u * .013); ctx.stroke();
    /* layer panel, right edge */
    const lpw = st.u * .068, lpy = st.y + st.height * .08;
    ctx.fillStyle = 'rgba(255,252,244,.75)';
    K.rounded(ctx, w - lpw - st.u * .018, lpy, lpw, st.height * .42, st.u * .012); ctx.fill();
    ctx.strokeStyle = 'rgba(58,52,40,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const ly = lpy + st.u * .02 + i * st.height * .1;
      ctx.fillStyle = i === 1 ? 'rgba(181,80,46,.25)' : 'rgba(58,52,40,.08)';
      K.rounded(ctx, w - lpw - st.u * .008, ly, lpw - st.u * .02, st.height * .078, st.u * .008); ctx.fill();
      ctx.fillStyle = tools[(i + 1) % tools.length];
      ctx.beginPath(); ctx.arc(w - lpw + st.u * .014, ly + st.height * .039, st.u * .009, 0, Math.PI * 2); ctx.fill();
    }
    /* colour swatches under the toolbar, top right */
    const swX = w - st.u * .055 - 4 * st.u * .052;
    [P.accent, P.soft, P.main, '#8a5a33'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(swX + i * st.u * .052, st.u * .07, st.u * .04, st.u * .04);
      ctx.strokeStyle = 'rgba(58,52,40,.4)'; ctx.lineWidth = 1;
      ctx.strokeRect(swX + i * st.u * .052, st.u * .07, st.u * .04, st.u * .04);
    });
    /* hand-lettered title with highlighter swipe */
    const swipe = K.easeOut(K.clamp(rp / .45));
    ctx.save();
    ctx.font = `italic 700 ${st.u * .052}px "Segoe Print","Comic Sans MS",cursive`;
    const lines = K.wrap(ctx, scene.title, st.mw * .72, 2);
    lines.forEach((line, i) => {
      const y = st.titleY + st.u * .02 + i * st.u * .062;
      const tw = ctx.measureText(line).width;
      ctx.fillStyle = 'rgba(217,164,65,.45)';
      ctx.fillRect(st.mx - 4, y - st.u * .046, (tw + 10) * swipe, st.u * .06);
      ctx.fillStyle = P.ink; ctx.fillText(line, st.mx, y);
    });
    ctx.restore();
    /* elements sketched stroke by stroke: undo ghost, wash, ink contour */
    const inner = { ...st, width: st.width * .84 };
    const base = Math.min(inner.width, inner.height);
    const sizeOf = item => base * (item.size || 26) / 100 * (st.vertical ? 1.12 : 1.62);
    const placed = (m.elements || []).map(item => ({
      x: inner.x + item.at[0] / 100 * inner.width,
      y: inner.y + item.at[1] / 100 * inner.height,
      r: sizeOf(item) * .5,
    }));
    for (let iter = 0; iter < 20; iter++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i], b = placed[j];
        const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || .001;
        const min = (a.r + b.r) * .92;
        if (dist < min) {
          const push = Math.min((min - dist) / 2, st.u * .05);
          a.x -= dx / dist * push; a.y -= dy / dist * push;
          b.x += dx / dist * push; b.y += dy / dist * push;
          moved = true;
        }
      }
      if (!moved) break;
    }
    (m.elements || []).forEach((item, i) => {
      const phase = K.easeOut(K.stagger(rp, i, .16, .52));
      if (phase <= 0) return;
      const x = placed[i].x, y = placed[i].y + Math.sin(t * 1.3 + i * 1.9) * st.u * .005 * phase; /* idle bob */
      const size = sizeOf(item);
      /* undo ghost: earlier attempt, offset and pale, gone once settled
         so it never reads as a misregistered double edge */
      if (phase < 1)
        K.element(ctx, item.kind, x - size * .045, y + size * .03, size, 'rgba(120,110,90,.35)',
          { alpha: .34 * (1 - phase) });
      /* wash fill revealed left-to-right like a drawn stroke; diagonal
         pencil hatching kept inside the silhouette via source-atop */
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - size * .58, y - size * .62, size * 1.16 * phase, size * 1.24);
      ctx.clip();
      const box = Math.ceil(size * 1.5);
      const off = document.createElement('canvas'); off.width = off.height = box;
      const oc = off.getContext('2d');
      K.element(oc, item.kind, box / 2, box / 2, size, P[item.tone] || P.main,
        { outline: P.ink, outlineWidth: .045 });
      oc.save();
      oc.globalCompositeOperation = 'source-atop';
      oc.strokeStyle = 'rgba(246,240,226,.5)'; oc.lineWidth = Math.max(1.2, size * .012);
      for (let hx = -size * .7; hx < size * .7; hx += size * .09) {
        oc.beginPath();
        oc.moveTo(box / 2 + hx, box / 2 + size * .55);
        oc.lineTo(box / 2 + hx + size * .3, box / 2 - size * .55);
        oc.stroke();
      }
      oc.restore();
      ctx.globalAlpha = .88;
      ctx.drawImage(off, x - box / 2, y - box / 2);
      ctx.restore();
      /* pencil construction circle while drawing */
      if (phase < 1) {
        ctx.save(); ctx.strokeStyle = 'rgba(58,52,40,.45)'; ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 6]); ctx.lineDashOffset = -t * 40;
        ctx.beginPath(); ctx.arc(x, y, size * .62, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (phase > .85 && item.label) {
        ctx.save(); ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.font = `italic 600 ${st.u * .027}px "Segoe Print","Comic Sans MS",cursive`;
        ctx.fillText(item.label, x, y + size * .58 + st.u * .026);
        ctx.restore();
      }
    });
    /* annotation arrow + note in handwriting */
    ctx.save();
    ctx.strokeStyle = P.main; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.setLineDash([7, 5]); ctx.lineDashOffset = -t * 24; /* annotation dash idle */
    /* hand-drawn underline arrow registered under the note's first line */
    const ax = st.mx, ay = st.noteY + st.u * .024;
    ctx.beginPath(); ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(ax + st.u * .09, ay + st.u * .012, ax + st.u * .17, ay);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax + st.u * .17, ay);
    ctx.lineTo(ax + st.u * .145, ay - st.u * .013);
    ctx.moveTo(ax + st.u * .17, ay);
    ctx.lineTo(ax + st.u * .148, ay + st.u * .014); ctx.stroke();
    ctx.restore();
    K.note(ctx, st, m.note, P.ink, { font: '"Segoe Print","Comic Sans MS",cursive', weight: 600 });
    K.grain(ctx, w, h, .5, 3);
  }});
})();
