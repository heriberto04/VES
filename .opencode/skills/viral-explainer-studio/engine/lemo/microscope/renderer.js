/* Microscope: circular field, specimens drifting in medium, reticle
   and scale bar. Scale label quotes the script. */
(() => {
  const P = { ink: '#f4f1ec', main: '#6b5a8a', accent: '#b56a8a', soft: '#7a8a7d', mint: '#78f0cd' };
  VES.registerStyle('lemo:microscope', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    ctx.fillStyle = '#0b0d0f'; ctx.fillRect(0, 0, w, h); /* graphite bench */
    K.grain(ctx, w, h, .35, 5, '200,220,220');
    K.title(ctx, st, scene.title, P.ink, { weight: 600, size: .048, font: 'Georgia, "Times New Roman", serif' });
    ctx.fillStyle = '#9aa39d'; ctx.font = `600 ${st.u * .024}px monospace`;
    ctx.fillText('MICROSCOPE · LIVE FIELD', st.mx, st.titleY + st.u * .058, st.mw);
    /* circular field */
    const cx = w / 2, cy = st.y + st.height * .52;
    /* landscape field fills the frame height instead of shrinking to the
       stage's short side */
    const r = st.vertical ? Math.min(st.width * .48, st.height * .54)
                          : Math.min(st.width * .36, h * .355);
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    const med = ctx.createRadialGradient(cx - r * .3, cy - r * .35, r * .1, cx, cy, r * 1.15);
    med.addColorStop(0, '#f4f1df'); med.addColorStop(.65, '#e3e4c8'); med.addColorStop(1, '#b9c4a4');
    ctx.fillStyle = med; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    /* background cells and bubbles drifting in the medium */
    const rand = K.rng(53);
    for (let i = 0; i < 26; i++) {
      const bx = cx + (rand() - .5) * r * 1.9 + Math.sin(t * 3 + i) * st.u * .008;
      const by = cy + (rand() - .5) * r * 1.9 + Math.cos(t * 2.4 + i * 1.7) * st.u * .008;
      const br = r * (.03 + rand() * .09);
      ctx.fillStyle = `rgba(150,170,140,${.14 + rand() * .2})`;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(110,135,105,.35)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = 'rgba(110,135,105,.4)';
      ctx.beginPath(); ctx.arc(bx + br * .25, by - br * .2, br * .28, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(255,255,255,${.25 + rand() * .4})`;
      ctx.beginPath();
      ctx.arc(cx + (rand() - .5) * r * 1.95, cy + (rand() - .5) * r * 1.95,
        1 + rand() * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    /* specimens: authored elements mapped into the field, drifting */
    const base = r * 2;
    /* spread specimens apart inside the field so cell/nucleus/fish do
       not stack in one cluster; keep every halo inside the rim */
    const specLayout = (m.elements || []).map(item => ({
      x: cx + (item.at[0] / 100 - .5) * r * 1.7,
      y: cy + (item.at[1] / 100 - .5) * r * 1.7,
      size: base * (item.size || 26) / 100 * .68,
    }));
    for (let iter = 0; iter < 24; iter++) {
      for (let i = 0; i < specLayout.length; i++)
        for (let j = i + 1; j < specLayout.length; j++) {
          const a = specLayout[i], b = specLayout[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 1;
          const need = (a.size + b.size) * .52;
          if (dist < need) {
            const push = (need - dist) / 2;
            a.x -= dx / dist * push; a.y -= dy / dist * push;
            b.x += dx / dist * push; b.y += dy / dist * push;
          }
        }
      for (const q of specLayout) {
        const dx = q.x - cx, dy = q.y - cy;
        const dist = Math.hypot(dx, dy), maxD = r - q.size * .58;
        if (dist > maxD && dist > 0) { q.x = cx + dx / dist * maxD; q.y = cy + dy / dist * maxD; }
      }
    }
    (m.elements || []).forEach((item, i) => {
      const phase = K.easeOut(K.stagger(rp, i, .12, .45));
      if (phase <= 0) return;
      /* slow Brownian drift, never jitter */
      const x = specLayout[i].x + Math.sin(t * .7 + i * 2.3) * st.u * .008;
      const y = specLayout[i].y + Math.cos(t * .6 + i * 1.9) * st.u * .008;
      const size = specLayout[i].size;
      const color = P[item.tone] || P.main;
      /* membrane halo */
      ctx.save(); ctx.globalAlpha = .28 * phase;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, y, size * .54, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      K.element(ctx, item.kind, x, y, size, color,
        { alpha: .92 * phase, scale: .85 + .15 * phase, rotate: Math.sin(t * 2 + i) * .05 });
      /* organelle dots */
      const r2 = K.rng(200 + i * 31);
      ctx.fillStyle = 'rgba(255,255,255,.65)';
      for (let d = 0; d < 7; d++) {
        const a = r2() * Math.PI * 2, rr = Math.sqrt(r2()) * size * .36;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, size * .035, 0, Math.PI * 2); ctx.fill();
      }
      if (phase > .85 && item.label) {
        ctx.font = `700 ${st.u * .026}px sans-serif`;
        const tw = ctx.measureText(item.label).width + st.u * .028;
        const lx = Math.max(cx - r * .92, Math.min(x - tw / 2, cx + r * .92 - tw));
        const ly = Math.min(y + size * .56, cy + r * .86);
        ctx.fillStyle = 'rgba(16,21,26,.78)';
        K.rounded(ctx, lx, ly, tw, st.u * .042, st.u * .01); ctx.fill();
        ctx.fillStyle = '#f4f1df'; ctx.textAlign = 'center';
        ctx.fillText(item.label, lx + tw / 2, ly + st.u * .03);
        ctx.textAlign = 'left';
      }
    });
    /* reticle */
    ctx.strokeStyle = 'rgba(60,80,70,.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * .34, 0, Math.PI * 2); ctx.stroke();
    /* focal-plane sweep: a soft ring of focus travels the field */
    const focusR = r * (.25 + .6 * ((t * .12) % 1));
    ctx.strokeStyle = 'rgba(120,240,205,.28)'; ctx.lineWidth = st.u * .006;
    ctx.beginPath(); ctx.arc(cx, cy, focusR, 0, Math.PI * 2); ctx.stroke();
    /* scale bar: mint accent reserved for the measured reading */
    if (m.scaleLabel) {
      const bw = r * .42, bx = cx - r * .48, by = cy + r * .8;
      const barH = Math.max(3, st.u * .008);
      ctx.fillStyle = '#007a63'; ctx.fillRect(bx, by, bw, barH);
      /* end ticks share the bar's baseline */
      ctx.fillRect(bx, by - st.u * .014, 2.5, st.u * .014 + barH);
      ctx.fillRect(bx + bw - 2.5, by - st.u * .014, 2.5, st.u * .014 + barH);
      ctx.font = `700 ${st.u * .026}px monospace`;
      ctx.fillText(m.scaleLabel, bx, by - st.u * .028, r * .9);
    }
    /* inner shading at the rim */
    const shade = ctx.createRadialGradient(cx, cy, r * .78, cx, cy, r);
    shade.addColorStop(0, 'rgba(20,30,25,0)'); shade.addColorStop(1, 'rgba(20,30,25,.45)');
    ctx.fillStyle = shade; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    /* metal rim */
    ctx.strokeStyle = '#2b343c'; ctx.lineWidth = st.u * .03;
    ctx.beginPath(); ctx.arc(cx, cy, r + st.u * .012, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,235,235,.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r + st.u * .026, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
    K.note(ctx, st, m.note, P.ink, { size: .03 });
  }});
})();
