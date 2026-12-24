/* Flat space explainer: deep navy field, spiral galaxy, nested scale
   rings and a dotted leader to the scale label; one slow push-in. */
(() => {
  'use strict';
  const K = window.VESKit;
  const P = { main: '#ffc84a', accent: '#3fd8ae', soft: '#ff6b5e', cream: '#fff4e2', blue: '#4d7cfe' };
  VES.registerStyle('lemo:flat-space-explainer', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const st = K.stage(w, h), m = scene.lemo || {};
    const g = ctx.createRadialGradient(w * .62, st.y + st.height * .45, st.u * .05,
                                       w * .5, h * .45, Math.max(w, h) * .8);
    g.addColorStop(0, '#30367c'); g.addColorStop(.55, '#252a63'); g.addColorStop(1, '#1d2052');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    /* starfield, two depths, gentle twinkle by t */
    const rand = K.rng(42);
    for (let i = 0; i < 150; i++) {
      const x = rand() * w, y = rand() * (st.noteY + st.u * .04);
      const r = rand() * 1.7 + .4, tw = .45 + .55 * Math.abs(Math.sin(t * 3 + i * 1.3));
      ctx.fillStyle = `rgba(255,244,226,${(0.25 + rand() * .65) * tw})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      if (r > 1.8) {
        ctx.strokeStyle = 'rgba(146,152,212,.5)'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - r * 3, y); ctx.lineTo(x + r * 3, y);
        ctx.moveTo(x, y - r * 3); ctx.lineTo(x, y + r * 3); ctx.stroke();
      }
    }
    /* spiral galaxy behind the hero, rotating slowly. Galaxy, scale rings
       and hero share one center so the composition reads as one object. */
    const hero0 = (m.elements || [])[0] || { at: [50, 52] };
    const gx = st.x + hero0.at[0] / 100 * st.width;
    const gy = st.y + hero0.at[1] / 100 * st.height;
    const push = 1 + K.easeInOut(rp) * .12;
    ctx.save(); ctx.translate(gx, gy); ctx.scale(push, push * .62); ctx.rotate(-.35 + bp * .25);
    const gr = st.u * (st.vertical ? .4 : .47);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, gr);
    glow.addColorStop(0, 'rgba(90,140,255,.5)'); glow.addColorStop(.6, 'rgba(60,90,220,.22)');
    glow.addColorStop(1, 'rgba(60,90,220,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, gr, 0, Math.PI * 2); ctx.fill();
    for (let arm = 0; arm < 2; arm++) {
      for (let i = 0; i < 150; i++) {
        const f = i / 150, a = arm * Math.PI + f * 2.7, r = gr * (.06 + f * .94);
        const jx = (K.hash(i * 3 + arm * 91) - .5) * st.u * .05 * f;
        const jy = (K.hash(i * 5 + arm * 57) - .5) * st.u * .05 * f;
        ctx.fillStyle = f < .25 ? 'rgba(255,209,102,.55)'
          : f < .6 ? 'rgba(140,180,255,.45)' : 'rgba(76,201,240,.3)';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r + jx, Math.sin(a) * r + jy,
                st.u * .008 * (1 - f * .6) + .6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, st.u * .09);
    core.addColorStop(0, 'rgba(255,240,200,1)'); core.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(0, 0, st.u * .09, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    /* nested scale rings around stage center, expanding with push-in */
    ctx.save(); ctx.strokeStyle = 'rgba(140,180,255,.4)'; ctx.lineWidth = 1;
    ctx.setLineDash([st.u * .012, st.u * .012]);
    [.16, .26, .37].forEach((r, i) => {
      ctx.globalAlpha = .75 - i * .2;
      ctx.beginPath();
      ctx.ellipse(gx, gy,
                  st.u * r * push, st.u * r * .72 * push, -.2, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();
    K.title(ctx, st, scene.title, '#ffffff', { weight: 800, size: .056 });
    /* elements pop in, scaled by the push-in */
    const base = Math.min(st.width, st.height);
    const scaleK = st.vertical ? 1 : 1.62; /* landscape: fill the wide field */
    /* dark halo behind the hero so galaxy beads never cross its silhouette */
    ctx.save();
    const halo = ctx.createRadialGradient(gx, gy, 0, gx, gy, st.u * .3);
    halo.addColorStop(0, 'rgba(29,32,82,.82)');
    halo.addColorStop(.75, 'rgba(29,32,82,.55)');
    halo.addColorStop(1, 'rgba(29,32,82,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(gx, gy, st.u * .3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    (m.elements || []).forEach((item, i) => {
      const ph = K.easeOut(K.stagger(rp, i, .12, .45));
      if (ph <= 0) return;
      const x = st.x + item.at[0] / 100 * st.width;
      const y = st.y + item.at[1] / 100 * st.height;
      /* a same-centre secondary (nucleus) shrinks so orbits stay visible */
      const concentric = i > 0 && Math.abs(item.at[0] - hero0.at[0]) < 4
        && Math.abs(item.at[1] - hero0.at[1]) < 4;
      const size = base * (item.size || 26) / 100 * scaleK * (concentric ? .52 : 1);
      ctx.save();
      ctx.shadowBlur = 0; /* hard-edged ring glows, never soft shadow */
      K.element(ctx, item.kind, x, y, size, item.kind === 'sun' ? P.main : (P[item.tone] || P.main),
        { alpha: ph, scale: K.backOut(ph) * push });
      ctx.restore();
      if (ph > .85 && item.label)
        K.elementLabel(ctx, x, y + size * .58 + st.u * .02, item.label, '#dbe7ff', st.u, 'rgba(7,13,46,.9)');
    });
    /* scale label chip with dotted leader from hero */
    if (m.scaleLabel) {
      const ph = K.easeOut(K.clamp((rp - .4) / .35));
      if (ph > 0) {
        const hero = (m.elements || [])[0] || { at: [50, 50], size: 26 };
        const hx = st.x + hero.at[0] / 100 * st.width;
        const hy = st.y + hero.at[1] / 100 * st.height;
        const chipX = st.mx, chipY = st.noteY - st.u * .085;
        /* leader runs from the hero's edge to the label underline's start */
        const ex = chipX, ey = chipY + st.u * .028;
        const heroR = base * (hero.size || 26) / 100 * scaleK * .52;
        const ang = Math.atan2(ey - hy, ex - hx);
        const sx = hx + Math.cos(ang) * heroR, sy = hy + Math.sin(ang) * heroR;
        ctx.save(); ctx.globalAlpha = ph;
        ctx.strokeStyle = P.main; ctx.lineWidth = st.u * .004;
        ctx.setLineDash([st.u * .01, st.u * .01]);
        ctx.beginPath(); ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = P.main;
        ctx.beginPath(); ctx.arc(sx, sy, st.u * .011, 0, Math.PI * 2); ctx.fill();
        ctx.font = `800 ${st.u * .034}px Arial, sans-serif`;
        const tw = ctx.measureText(m.scaleLabel).width;
        ctx.fillStyle = 'rgba(29,32,82,.85)';
        ctx.fillRect(chipX - st.u * .014, chipY - st.u * .032, tw + st.u * .045, st.u * .068);
        ctx.strokeStyle = 'rgba(255,244,226,.55)'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(chipX, chipY + st.u * .028); ctx.lineTo(chipX + tw + st.u * .02, chipY + st.u * .028);
        ctx.stroke();
        ctx.fillStyle = '#fff4e2'; ctx.textAlign = 'left';
        ctx.fillText(m.scaleLabel, chipX, chipY + st.u * .012);
        ctx.restore();
      }
    }
    K.note(ctx, st, m.note, '#a9bde8');
  }});
})();
