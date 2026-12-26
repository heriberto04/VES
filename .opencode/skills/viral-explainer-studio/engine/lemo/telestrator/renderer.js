/* Telestrator: frozen play on a striped pitch, split wide/zoom views,
   player markers and a thick yellow arrow drawn over the move. */
(() => {
  const P = { ink: '#f4f1e8', main: '#f4f1e8', accent: '#ffd400', soft: '#3fd8ff',
              yellow: '#ffd400', cyan: '#3fd8ff', red: '#ff3b30', chalk: '#f4f1e8' };
  function pitch(ctx, K, x, y, w, h, zoom) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#2c7531' : '#318238';
      ctx.fillRect(x + w * i / 8, y, w / 8 + 1, h);
    }
    const shade = ctx.createLinearGradient(0, y, 0, y + h);
    shade.addColorStop(0, 'rgba(0,0,0,.28)'); shade.addColorStop(.4, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,.3)');
    ctx.fillStyle = shade; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(244,247,240,.92)'; ctx.lineWidth = Math.max(2, w * .006);
    const m = w * .045;
    ctx.strokeRect(x + m, y + h * .06, w - m * 2, h * .88);
    ctx.beginPath(); ctx.moveTo(x + w / 2, y + h * .06); ctx.lineTo(x + w / 2, y + h * .94); ctx.stroke();
    /* centre circle stays a circle and boxes keep pitch proportions,
       whatever the view's aspect */
    const cr = h * (zoom ? .32 : .22);
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, cr, 0, Math.PI * 2);
    ctx.stroke();
    /* penalty box ~16.5m deep x 40m wide on a 68m pitch; six-yard inside */
    const boxW = h * .24, boxH = h * .58;
    ctx.strokeRect(x + m, y + (h - boxH) / 2, boxW, boxH);
    ctx.strokeRect(x + w - m - boxW, y + (h - boxH) / 2, boxW, boxH);
    const sixW = h * .08, sixH = h * .27;
    ctx.strokeRect(x + m, y + (h - sixH) / 2, sixW, sixH);
    ctx.strokeRect(x + w - m - sixW, y + (h - sixH) / 2, sixW, sixH);
    ctx.fillStyle = 'rgba(244,247,240,.92)';
    for (const px of [x + w / 2, x + m + h * .16, x + w - m - h * .16]) {
      ctx.beginPath(); ctx.arc(px, y + h / 2, Math.max(1.6, w * .004), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  VES.registerStyle('lemo:telestrator', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#0c1411'; ctx.fillRect(0, 0, w, h); /* show board ink */
    K.title(ctx, st, scene.title, P.ink, { size: .052 });
    /* freeze-frame bug */
    ctx.save();
    ctx.fillStyle = P.yellow;
    const bug = 'ANALYSIS ❚❚ FREEZE';
    ctx.font = `900 ${st.u * .026}px Arial, sans-serif`;
    const bw = ctx.measureText(bug).width + st.u * .04;
    ctx.fillRect(w - st.mx - bw, st.titleY - st.u * .045, bw, st.u * .052);
    ctx.fillStyle = '#161a12'; ctx.fillText(bug, w - st.mx - bw + st.u * .02, st.titleY - st.u * .009);
    ctx.restore();
    /* split views: wide left, zoom right (stacked in portrait) */
    const gap = st.u * .025;
    const stageH = st.noteY - st.u * .14 - st.y;
    const views = st.vertical
      ? [{ x: st.x, y: st.y, w: st.width, h: (stageH - gap) / 2, zoom: false },
         { x: st.x, y: st.y + (stageH + gap) / 2, w: st.width, h: (stageH - gap) / 2, zoom: true }]
      : [{ x: st.x, y: st.y, w: st.width * .58, h: stageH, zoom: false },
         { x: st.x + st.width * .58 + gap, y: st.y, w: st.width * .42 - gap, h: stageH, zoom: true }];
    views.forEach(v => pitch(ctx, K, v.x, v.y, v.w, v.h, v.zoom));
    const items = m.elements || [];
    /* zoom view crops in: positions spread from centre, players larger */
    const place = (v, e) => {
      const zoom = v.zoom;
      const at = zoom
        ? [Math.max(10, Math.min(90, 50 + (e.at[0] - 50) * 1.3)),
           Math.max(14, Math.min(86, 50 + (e.at[1] - 50) * 1.25))]
        : e.at;
      return {
        x: v.x + v.w * .07 + at[0] / 100 * v.w * .86,
        y: v.y + v.h * .1 + at[1] / 100 * v.h * .74,
        /* the ball is a ball, not a disc the size of a torso */
        size: Math.min(v.w, v.h) * (e.size || 24) / 100 * (zoom ? 1.1 : .95)
          * (e.kind === 'circle' ? .55 : 1),
      };
    };
    views.forEach((v, vi) => {
      items.forEach((e, i) => {
        const phase = K.spreadStagger(bp, i, items.length, { end: 1 });
        if (phase <= 0) return;
        const { x: cx, y: cy, size } = place(v, e);
        /* ring identity by tone, same in both views: yellow = followed,
           cyan = opponents, chalk = neutral marks */
        ctx.save(); ctx.globalAlpha = .95 * phase;
        ctx.strokeStyle = e.tone === 'accent' ? P.yellow
          : e.tone === 'soft' ? P.cyan : P.chalk;
        ctx.lineWidth = st.u * .007;
        ctx.beginPath();
        ctx.ellipse(cx, cy + size * .5, size * .44, size * .15, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        K.element(ctx, e.kind, cx, cy, size, P[e.tone] || P.main,
          { alpha: phase, scale: K.backOut(phase), outline: 'rgba(16,20,16,.75)', outlineWidth: .07 });
        if (phase > .85 && e.label) {
          ctx.save();
          ctx.font = `700 ${st.u * .024}px sans-serif`; ctx.textAlign = 'center';
          const tw = Math.min(st.u * .4, ctx.measureText(e.label).width);
          const ly = Math.min(cy + size * .8, v.y + v.h - st.u * .02);
          ctx.fillStyle = 'rgba(10,14,10,.72)';
          ctx.fillRect(cx - tw / 2 - 4, ly - st.u * .026, tw + 8, st.u * .036);
          ctx.fillStyle = P.ink;
          ctx.fillText(e.label, cx, ly, st.u * .4);
          ctx.restore();
        }
      });
      ctx.strokeStyle = 'rgba(244,247,240,.35)'; ctx.lineWidth = 2;
      ctx.strokeRect(v.x, v.y, v.w, v.h);
      /* camera label per view, broadcast grammar */
      ctx.save();
      ctx.font = `800 ${st.u * .021}px Arial, sans-serif`;
      const tag = v.zoom ? 'B  ZOOM' : 'A  WIDE';
      const tw2 = ctx.measureText(tag).width + st.u * .03;
      ctx.fillStyle = 'rgba(8,12,14,.82)';
      ctx.fillRect(v.x + st.u * .014, v.y + st.u * .014, tw2, st.u * .038);
      ctx.fillStyle = v.zoom ? P.yellow : P.ink;
      ctx.fillText(tag, v.x + st.u * .029, v.y + st.u * .041);
      ctx.restore();
    });
    /* red patch: the space nobody covered, dashed edge, fill .36 */
    if (items.length > 1) {
      const v0 = views[views.length - 1];
      const pa0 = place(v0, items[0]), pb0 = place(v0, items[items.length - 1]);
      const patchP = K.easeOut(K.clamp((rp - .5) / .3));
      if (patchP > 0) {
        ctx.save(); ctx.globalAlpha = patchP;
        ctx.fillStyle = 'rgba(255,59,48,.36)';
        ctx.strokeStyle = P.red; ctx.lineWidth = 2;
        ctx.setLineDash([st.u * .018, st.u * .012]);
        const px0 = Math.min(pa0.x, pb0.x), pw0 = Math.abs(pb0.x - pa0.x);
        ctx.beginPath();
        ctx.ellipse(px0 + pw0 / 2, Math.max(pa0.y, pb0.y) + st.u * .05,
          Math.max(st.u * .06, pw0 * .3), st.u * .045, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = P.ink; ctx.font = `800 ${st.u * .02}px Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('SPACE', px0 + pw0 / 2, Math.max(pa0.y, pb0.y) + st.u * .057);
        ctx.restore();
      }
    }
    /* marker arrow: dark outline + yellow core + white highlight */
    if (items.length > 1) {
      const v = views[views.length - 1];
      const pa = place(v, items[0]), pb = place(v, items[items.length - 1]);
      /* arrow starts at the first player's ring and its tip lands on the
         last player's ring, not through their bodies */
      const x1 = pa.x, y1 = pa.y + pa.size * .42;
      const x2 = pb.x - pb.size * .3, y2 = pb.y + pb.size * .42;
      const drawn = K.easeInOut(K.clamp((rp - .35) / .45));
      if (drawn > 0) {
        const mx = (x1 + x2) / 2, my = Math.max(v.y + st.u * .05, Math.min(y1, y2) - st.u * .15);
        ctx.save();
        ctx.lineCap = 'round';
        const drawArrow = (style, width) => {
          ctx.strokeStyle = style; ctx.lineWidth = width;
          ctx.beginPath(); ctx.moveTo(x1, y1);
          for (let s = 1; s <= 30 * drawn; s++) {
            const u = s / 30, A = (1 - u) * (1 - u), B = 2 * (1 - u) * u, C = u * u;
            ctx.lineTo(A * x1 + B * mx + C * x2, A * y1 + B * my + C * y2);
          }
          ctx.stroke();
        };
        drawArrow('rgba(0,0,0,.55)', st.u * .013 + 6);
        drawArrow(P.yellow, st.u * .013);
        drawArrow('rgba(255,255,255,.85)', st.u * .013 * .28);
        ctx.beginPath(); ctx.moveTo(x1, y1);
        let lx = x1, ly = y1, px = x1, py = y1;
        for (let s = 1; s <= 30 * drawn; s++) {
          const u = s / 30, A = (1 - u) * (1 - u), B = 2 * (1 - u) * u, C = u * u;
          px = lx; py = ly;
          lx = A * x1 + B * mx + C * x2; ly = A * y1 + B * my + C * y2;
          ctx.lineTo(lx, ly);
        }
        ctx.stroke(); ctx.setLineDash([]);
        if (drawn > .92) {
          const ang = Math.atan2(ly - py, lx - px);
          ctx.fillStyle = P.yellow;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx + Math.cos(ang + 2.55) * st.u * .04, ly + Math.sin(ang + 2.55) * st.u * .04);
          ctx.lineTo(lx + Math.cos(ang - 2.55) * st.u * .04, ly + Math.sin(ang - 2.55) * st.u * .04);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
    }
    /* play name as a broadcast lower-third chip */
    if (m.play) {
      const slide = K.easeOut(K.clamp((rp - .2) / .35));
      ctx.save(); ctx.globalAlpha = slide;
      ctx.font = `800 ${st.u * .034}px Arial, sans-serif`;
      const tw = Math.min(ctx.measureText(m.play).width + st.u * .09, st.mw);
      const cy = st.noteY - st.u * .095;
      ctx.fillStyle = 'rgba(10,14,10,.88)';
      ctx.fillRect(st.mx - (1 - slide) * st.u * .1, cy, tw, st.u * .062);
      ctx.fillStyle = P.yellow; ctx.fillRect(st.mx - (1 - slide) * st.u * .1, cy, st.u * .014, st.u * .062);
      ctx.fillStyle = P.ink;
      ctx.fillText(m.play, st.mx + st.u * .035 - (1 - slide) * st.u * .1, cy + st.u * .043, tw - st.u * .05);
      ctx.restore();
    }
    K.note(ctx, st, m.note, P.ink);
    K.scanlines(ctx, w, h, .04, 4);
    /* freeze creep: the marker tip re-traces the arrow, slow push feel */
    if (items.length > 1) {
      const v = views[views.length - 1];
      const pa = place(v, items[0]), pb = place(v, items[items.length - 1]);
      const x1 = pa.x, y1 = pa.y + pa.size * .42;
      const x2 = pb.x - pb.size * .3, y2 = pb.y + pb.size * .42;
      const mx = (x1 + x2) / 2, my = Math.max(v.y + st.u * .05, Math.min(y1, y2) - st.u * .15);
      const u = (t * .14) % 1, A = (1 - u) * (1 - u), Bq = 2 * (1 - u) * u, C = u * u;
      const tipX = A * x1 + Bq * mx + C * x2, tipY = A * y1 + Bq * my + C * y2;
      ctx.save();
      ctx.fillStyle = P.yellow;
      ctx.beginPath(); ctx.arc(tipX, tipY, st.u * .011, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    }
  }});
})();
