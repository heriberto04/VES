/* Neon tubes: hollow glowing tube outlines on a dark sign panel over a
   brick wall, one tube flickering, reflections on wet ground. */
(() => {
  'use strict';
  const P = { main: '#4dd8ff', accent: '#ff5d8f', soft: '#ffe14d', ink: '#eaf6ff' };
  VES.registerStyle('lemo:neon-tubes', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* dark wall with brick courses */
    const wall = ctx.createRadialGradient(w / 2, h * .42, st.u * .1, w / 2, h * .5, Math.max(w, h) * .8);
    wall.addColorStop(0, '#2a2430'); wall.addColorStop(1, '#0d0b12');
    ctx.fillStyle = wall; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = Math.max(1, st.u * .003);
    const bh = st.u * .055, bw = st.u * .16;
    for (let y = 0, row = 0; y < h; y += bh, row++) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      for (let x = (row % 2) * bw / 2; x < w; x += bw) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + bh); ctx.stroke();
      }
    }
    ctx.restore();
    /* sign panel */
    const panel = { x: st.mx * .7, y: st.y - st.u * .03, w: w - st.mx * 1.4, h: st.height + st.u * (st.vertical ? .16 : .07) };
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = st.u * .05; ctx.shadowOffsetY = st.u * .02;
    ctx.fillStyle = '#11141d'; K.rounded(ctx, panel.x, panel.y, panel.w, panel.h, st.u * .02); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(140,170,220,.22)'; ctx.lineWidth = 1;
    K.rounded(ctx, panel.x, panel.y, panel.w, panel.h, st.u * .02); ctx.stroke();
    /* mounting screws */
    ctx.fillStyle = '#3a4152';
    for (const [fx, fy] of [[.03, .06], [.97, .06], [.03, .94], [.97, .94]]) {
      ctx.beginPath(); ctx.arc(panel.x + panel.w * fx, panel.y + panel.h * fy, st.u * .008, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    const groundY = panel.y + panel.h + st.u * .045;
    /* wet asphalt below the sign: dark plane, kerb line, puddles */
    ctx.save();
    const asphalt = ctx.createLinearGradient(0, groundY, 0, h);
    asphalt.addColorStop(0, '#17141f'); asphalt.addColorStop(1, '#0a0910');
    ctx.fillStyle = asphalt; ctx.fillRect(0, groundY, w, h - groundY);
    ctx.fillStyle = 'rgba(200,190,220,.16)'; ctx.fillRect(0, groundY, w, 2);
    const pud = K.rng(17);
    for (let i = 0; i < 7; i++) {
      const px2 = pud() * w, py2 = groundY + st.u * (.05 + pud() * .16);
      ctx.fillStyle = 'rgba(90,110,160,.08)';
      ctx.beginPath(); ctx.ellipse(px2, py2, st.u * (.06 + pud() * .1), st.u * .014, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.18 : 1.85);
    const items = m.elements || [];
    const placed = items.map(item => {
      const size = Math.min(base * (item.size || 26) / 100, st.u * .4);
      return { item, size,
        x: panel.x + item.at[0] / 100 * panel.w,
        y: panel.y + item.at[1] / 100 * panel.h };
    });
    for (let iter = 0; iter < 40; iter++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i], b = placed[j];
        let dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
        const min = (a.size + b.size) * .56;
        if (dist < min) {
          if (dist < .001) { dx = 1; dy = 0; dist = 1; }
          const push = (min - dist) / 2, ux = dx / dist, uy = dy / dist;
          a.x -= ux * push; b.x += ux * push; a.y -= uy * push; b.y += uy * push;
          moved = true;
        }
      }
      for (const q of placed) {
        q.x = Math.max(panel.x + q.size * .55, Math.min(panel.x + panel.w - q.size * .55, q.x));
        q.y = Math.max(panel.y + q.size * .58, Math.min(panel.y + panel.h - q.size * .62, q.y));
      }
      if (!moved) break;
    }
    /* one bent tube: saturated rim, thin white-hot core line just inside,
       dark bore. The bore is always opaque, so a flickering tube dims to
       milky glass outline instead of collapsing into a filled blob. */
    const tube = (item, x, y, size, lit, flip) => {
      const color = P[item.tone] || P.main;
      ctx.save();
      if (flip) { ctx.translate(0, groundY * 1.42); ctx.scale(1, -.42); }
      if (lit > .04) {
        ctx.shadowColor = color; ctx.shadowBlur = st.u * .04 * lit;
        K.element(ctx, item.kind, x, y, size, color, { alpha: Math.min(1, lit) });
        ctx.shadowBlur = st.u * .016 * lit;
        K.element(ctx, item.kind, x, y, size * .985, color, { alpha: Math.min(1, lit) });
      }
      /* milky unlit glass, visible whenever the gas is off */
      if (lit < .96) {
        ctx.shadowBlur = 0;
        K.element(ctx, item.kind, x, y, size, '#cfc8b8', { alpha: (1 - lit) * .55 });
      }
      ctx.shadowBlur = 0;
      K.element(ctx, item.kind, x, y, size * .865, flip ? '#12101a' : '#11141d', { alpha: 1 });
      if (lit > .04) {
        K.element(ctx, item.kind, x, y, size * .925, '#ffffff', { alpha: lit * .5 });
        K.element(ctx, item.kind, x, y, size * .885, flip ? '#12101a' : '#11141d', { alpha: 1 });
      }
      ctx.restore();
    };
    /* continuous idle: a glow pulse travels tube to tube (flowPulse keys
       off seconds), so the sign keeps breathing after the last reveal —
       amplitude is deliberately visible, not a sub-threshold flicker */
    const litAt = (i, phase) => {
      const glow = phase * (.78 + .42 * K.flowPulse(t, i, Math.max(placed.length, 1)));
      if (i !== 1) return glow;
      /* strike/flicker on top of the travelling glow */
      const buzz = K.hash(Math.floor(t * 14) + 7);
      return glow * (buzz < .16 ? .08 : .92 + .08 * Math.sin(t * 47));
    };
    /* reflections clipped to the wet ground, smeared and dim */
    ctx.save();
    ctx.beginPath(); ctx.rect(0, groundY, w, h - groundY); ctx.clip();
    placed.forEach((q, i) => {
      const phase = K.easeOut(K.spreadStagger(bp, i, placed.length, { end: .85 }));
      if (phase <= 0) return;
      ctx.save(); ctx.globalAlpha = .3;
      tube(q.item, q.x, q.y, q.size, litAt(i, phase) * .34, true);
      ctx.restore();
      /* vertical smear streaks under each tube, shimmering on wet ground:
         width, alpha and sideways drift all move with t */
      ctx.save();
      ctx.fillStyle = P[q.item.tone] || P.main;
      for (let sIdx = 0; sIdx < 5; sIdx++) {
        const shim = .5 + .5 * Math.sin(t * 2.7 + i * 2.1 + sIdx * 1.35);
        ctx.globalAlpha = Math.max(.015, .035 + .085 * shim - sIdx * .011) * phase;
        const sw = q.size * (.66 - sIdx * .11) * (.82 + .34 * shim);
        const drift = Math.sin(t * 1.9 + i + sIdx * .9) * st.u * .009;
        ctx.fillRect(q.x - sw / 2 + drift, groundY + st.u * (.02 + sIdx * .026), sw, st.u * .007);
      }
      ctx.restore();
    });
    ctx.restore();
    /* the tubes themselves, on support wires with insulator dots */
    placed.forEach((q, i) => {
      const { item, x, y, size } = q;
      const phase = K.easeOut(K.spreadStagger(bp, i, placed.length, { end: .85 }));
      if (phase <= 0) return;
      ctx.save(); ctx.strokeStyle = 'rgba(160,175,200,.4)'; ctx.lineWidth = Math.max(1, st.u * .003);
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + dir * size * .2, y - size * .58);
        ctx.lineTo(x + dir * size * .17, y - size * .4); ctx.stroke();
        ctx.fillStyle = 'rgba(200,210,230,.75)';
        ctx.beginPath(); ctx.arc(x + dir * size * .17, y - size * .4, st.u * .006, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      /* travelling halo behind the tube, in step with its glow pulse */
      ctx.save();
      const pulse = K.flowPulse(t, i, Math.max(placed.length, 1));
      const halo = ctx.createRadialGradient(x, y, size * .1, x, y, size * .92);
      halo.addColorStop(0, P[item.tone] || P.main);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = .17 * pulse * phase;
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(x, y, size * .92, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      tube(item, x, y, size, litAt(i, phase), false);
      if (phase > .85 && item.label) {
        ctx.save(); ctx.textAlign = 'center';
        ctx.shadowColor = P[item.tone] || P.main; ctx.shadowBlur = st.u * .022;
        ctx.fillStyle = '#ffffff';
        ctx.font = `600 ${st.u * .034}px Georgia, serif`;
        ctx.fillText(item.label, x, Math.min(y + size * .64, panel.y + panel.h - st.u * .035), st.u * .46);
        ctx.restore();
      }
    });
    /* power cable drooping from the panel */
    ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.lineWidth = Math.max(2, st.u * .006); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(panel.x + panel.w * .86, panel.y + panel.h);
    ctx.quadraticCurveTo(panel.x + panel.w * .9, groundY + st.u * .07, panel.x + panel.w * .8, groundY + st.u * .075);
    ctx.stroke();
    /* transformer box sitting on the asphalt where the cable lands */
    ctx.fillStyle = '#1d1a26';
    ctx.fillRect(panel.x + panel.w * .8 - st.u * .045, groundY + st.u * .055, st.u * .09, st.u * .062);
    ctx.strokeStyle = 'rgba(180,190,220,.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(panel.x + panel.w * .8 - st.u * .045, groundY + st.u * .055, st.u * .09, st.u * .062);
    ctx.fillStyle = '#ffb547';
    ctx.globalAlpha = .55 + .45 * Math.sin(t * 3.1);
    ctx.beginPath(); ctx.arc(panel.x + panel.w * .8, groundY + st.u * .078,
      st.u * (.006 + .002 * K.flowPulse(t, 0, 1)), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
    K.vignette(ctx, w, h, .45);
    ctx.save(); ctx.shadowColor = P.accent; ctx.shadowBlur = st.u * .03;
    K.title(ctx, st, scene.title, '#fff0f6', { weight: 700 });
    ctx.restore();
    if (m.note) {
      ctx.save();
      ctx.font = `600 ${st.u * .03}px sans-serif`;
      const tw = ctx.measureText(m.note).width;
      const ny = panel.y + panel.h - st.u * .032;
      ctx.fillStyle = 'rgba(8,7,14,.78)';
      ctx.fillRect(st.mx - st.u * .02, ny - st.u * .036, tw + st.u * .04, st.u * .052);
      ctx.shadowColor = P.main; ctx.shadowBlur = st.u * .014;
      ctx.fillStyle = '#bfe9ff'; ctx.textAlign = 'left';
      ctx.fillText(m.note, st.mx, ny, st.mw);
      ctx.restore();
    }
  }});
})();
