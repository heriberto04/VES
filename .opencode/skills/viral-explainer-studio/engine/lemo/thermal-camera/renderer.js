/* Thermal camera: false-color heat, cold blue ground to white-hot
   cores, crosshair locked on the subject with the script's readout. */
(() => {
  const P = { ink: '#ffffff', main: '#ff7b1c', accent: '#ffe93c', soft: '#ff4d1c' };
  VES.registerStyle('lemo:thermal-camera', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    /* cold field: deep blue to violet, blotchy */
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#12082e'); bg.addColorStop(.6, '#1d0f4a'); bg.addColorStop(1, '#2a1160');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    const rand = K.rng(83);
    const cold = ['#1b2a8f', '#3b1470', '#0d1b5e', '#4a1a7a', '#16257a'];
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = cold[i % cold.length];
      ctx.globalAlpha = .07 + rand() * .16;
      ctx.beginPath();
      ctx.ellipse(rand() * w, rand() * h, st.u * (.025 + rand() * .09),
        st.u * (.018 + rand() * .05), rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* warmer ground band */
    const groundY = st.y + st.height * .86;
    const gg = ctx.createLinearGradient(0, groundY - st.u * .1, 0, h);
    gg.addColorStop(0, 'rgba(120,20,90,0)'); gg.addColorStop(1, 'rgba(160,30,80,.55)');
    ctx.fillStyle = gg; ctx.fillRect(0, groundY - st.u * .1, w, h - groundY + st.u * .1);
    K.title(ctx, st, scene.title, P.ink, { weight: 700, size: .048, font: 'monospace' });
    ctx.fillStyle = '#ffb37a'; ctx.font = `600 ${st.u * .024}px monospace`;
    ctx.fillText('THERMAL · FALSE COLOR', st.mx, st.titleY + st.u * .058, st.mw);
    /* heat signatures: layered glow from red rim to white core */
    const base = Math.min(st.width, st.height);
    let hero = null;
    (m.elements || []).forEach((item, i) => {
      const phase = K.easeOut(K.stagger(rp, i, .13, .45));
      if (phase <= 0) return;
      const ax = 50 + (item.at[0] - 50) * (st.vertical ? .84 : 1.24);
      const size = base * (item.size || 26) / 100 * (st.vertical ? .8 : 1.28);
      /* keep heat signatures clear of the temperature scale bar */
      const barLimit = w - st.mx - st.u * .11 - size * .64;
      const x = Math.min(st.x + ax / 100 * st.width, barLimit);
      const groundedKind = ['person', 'house', 'building', 'tree', 'car', 'crowd'].includes(item.kind);
      const y = groundedKind
        ? groundY - size * (item.kind === 'house' ? .45 : .5)
        : st.y + item.at[1] / 100 * st.height;
      if (groundedKind) { /* heat pool where the signature meets ground */
        ctx.save(); ctx.fillStyle = 'rgba(255,90,40,.28)';
        ctx.beginPath(); ctx.ellipse(x, groundY + st.u * .012, size * .46, size * .08, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.restore();
      }
      if (i === 0) hero = [x, y, size];
      const pulse = 1 + Math.sin(t * 9 + i * 2) * .02;
      const layers = [
        [1.28, '#7a0d6e', .4], [1.16, '#c81e5b', .5], [1.07, '#ff4d1c', .65],
        [1.0, P[item.tone] || P.main, .95], [.8, '#fff3b0', .55],
      ];
      layers.forEach(([grow, color, alpha]) =>
        K.element(ctx, item.kind, x, y, size * grow * pulse, color, { alpha: alpha * phase }));
      if (phase > .85 && item.label) {
        ctx.fillStyle = '#fff'; ctx.font = `700 ${st.u * .026}px monospace`; ctx.textAlign = 'center';
        ctx.shadowColor = '#000'; ctx.shadowBlur = 6;
        const labelY = item.at[1] < 40 ? y - size * .72 - st.u * .02 : y + size * .72 + st.u * .04;
        ctx.fillText(item.label.toUpperCase(), x, labelY, st.u * .44);
        ctx.shadowBlur = 0; ctx.textAlign = 'left';
      }
    });
    /* crosshair + readout locked on the hero */
    if (hero) {
      const [x, y, size] = hero;
      const r = size * .64, gap = r * .35;
      ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = Math.max(2, st.u * .005);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        ctx.beginPath();
        ctx.moveTo(x + dx * gap, y + dy * gap);
        ctx.lineTo(x + dx * r, y + dy * r); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(x, y, r * .62, 0, Math.PI * 2); ctx.stroke();
      if (m.readout) {
        ctx.font = `800 ${st.u * .04}px monospace`;
        const tw = ctx.measureText(m.readout).width + st.u * .04;
        const lx = Math.max(st.u * .02, x - r - tw - st.u * .04);
        const ly = Math.max(st.y - st.u * .01, y - r - st.u * .09);
        ctx.fillStyle = 'rgba(10,4,30,.85)';
        K.rounded(ctx, lx, ly, tw, st.u * .065, st.u * .01); ctx.fill();
        ctx.strokeStyle = '#ffe93c'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#ffe93c';
        ctx.fillText(m.readout, lx + st.u * .02, ly + st.u * .047);
        ctx.strokeStyle = 'rgba(255,233,60,.8)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(lx + tw, ly + st.u * .065); ctx.lineTo(x - r * .3, y - r * .3); ctx.stroke();
      }
    }
    /* temperature scale bar, hot to cold */
    const barX = w - st.mx - st.u * .035, barY = st.y + st.height * .06, barH = st.height * .72;
    const scale = ctx.createLinearGradient(0, barY, 0, barY + barH);
    scale.addColorStop(0, '#ffffff'); scale.addColorStop(.25, '#ffe93c');
    scale.addColorStop(.5, '#ff7b1c'); scale.addColorStop(.75, '#c81e5b');
    scale.addColorStop(1, '#1b2a8f');
    ctx.fillStyle = scale; ctx.fillRect(barX, barY, st.u * .035, barH);
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.4;
    ctx.strokeRect(barX, barY, st.u * .035, barH);
    ctx.fillStyle = '#fff'; ctx.font = `700 ${st.u * .02}px monospace`; ctx.textAlign = 'right';
    ctx.fillText('HOT', barX - st.u * .012, barY + st.u * .02);
    ctx.fillText('COLD', barX - st.u * .012, barY + barH);
    ctx.textAlign = 'left';
    /* HUD corners */
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
    const cl = st.u * .045;
    for (const [cx2, cy2, sx, sy] of [
      [st.x - st.u * .035, st.y - st.u * .035, 1, 1],
      [st.x + st.width + st.u * .035, st.y - st.u * .035, -1, 1],
      [st.x - st.u * .035, st.y + st.height + st.u * .035, 1, -1],
      [st.x + st.width + st.u * .035, st.y + st.height + st.u * .035, -1, -1],
    ]) {
      ctx.beginPath(); ctx.moveTo(cx2 + sx * cl, cy2); ctx.lineTo(cx2, cy2);
      ctx.lineTo(cx2, cy2 + sy * cl); ctx.stroke();
    }
    K.scanlines(ctx, w, h, .08, 4);
    K.grain(ctx, w, h, .5, 21, '255,200,220');
    K.note(ctx, st, m.note, P.ink, { font: 'monospace', size: .03 });
  }});
})();
