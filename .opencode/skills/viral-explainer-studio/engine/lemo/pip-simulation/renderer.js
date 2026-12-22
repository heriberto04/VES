/* Picture-in-picture simulation: main simulation window with a
   trajectory, an inset showing the same system at another scale,
   and the script's parameter readout. */
(() => {
  const P = { ink: '#e8f2ff', main: '#39d0ff', accent: '#ffb300', soft: '#7cfc9a' };
  VES.registerStyle('lemo:pip-simulation', { draw(ctx, w, h, scene, t) {
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0d1522'); bg.addColorStop(1, '#070b13');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    K.title(ctx, st, scene.title, P.ink, { weight: 700, size: .048 });
    /* main window */
    const wx = st.x - st.u * .02, wy = st.y - st.u * .01;
    const ww = st.width + st.u * .04, wh = st.height * 1.02;
    const chrome = st.u * .062;
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    K.rounded(ctx, wx + 6, wy + 8, ww, wh, st.u * .022); ctx.fill();
    ctx.fillStyle = '#0a1424';
    K.rounded(ctx, wx, wy, ww, wh, st.u * .022); ctx.fill();
    ctx.strokeStyle = 'rgba(110,180,255,.45)'; ctx.lineWidth = 1.6; ctx.stroke();
    /* chrome bar */
    ctx.save();
    K.rounded(ctx, wx, wy, ww, wh, st.u * .022); ctx.clip();
    ctx.fillStyle = '#13233c'; ctx.fillRect(wx, wy, ww, chrome);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(wx + st.u * .035 + i * st.u * .042, wy + chrome / 2, st.u * .013, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#bcd6f5'; ctx.font = `700 ${st.u * .024}px monospace`;
    ctx.fillText('SIMULATION — MAIN VIEW', wx + st.u * .17, wy + chrome / 2 + st.u * .009, ww * .55);
    if (m.readout) {
      ctx.fillStyle = P.accent; ctx.textAlign = 'right';
      ctx.font = `800 ${st.u * .03}px monospace`;
      const readout = String(m.readout).replace(/[\d.]+/,
        n => (parseFloat(n) * K.clamp(t)).toFixed(1));
      ctx.fillText(readout, wx + ww - st.u * .03, wy + chrome / 2 + st.u * .011);
      ctx.textAlign = 'left';
    }
    /* sim field: grid + orbit rings */
    const fx = wx, fy = wy + chrome, fw = ww, fh = wh - chrome;
    ctx.strokeStyle = 'rgba(80,140,220,.16)'; ctx.lineWidth = 1;
    const cell = Math.min(fw, fh) / 8;
    for (let gx = fx + cell; gx < fx + fw - 1; gx += cell) {
      ctx.beginPath(); ctx.moveTo(gx, fy); ctx.lineTo(gx, fy + fh); ctx.stroke();
    }
    for (let gy = fy + cell; gy < fy + fh - 1; gy += cell) {
      ctx.beginPath(); ctx.moveTo(fx, gy); ctx.lineTo(fx + fw, gy); ctx.stroke();
    }
    const items = m.elements || [];
    let orbitPt = null, orbitUpto = 0;
    const mapPt = item => [fx + item.at[0] / 100 * fw, fy + item.at[1] / 100 * fh];
    if (items.length) {
      const [hx, hy] = mapPt(items[0]);
      const orx = Math.min(hx - fx, fx + fw - hx) * .96;
      const ory = Math.min(hy - fy, fy + fh - hy) * .96;
      ctx.strokeStyle = 'rgba(255,179,0,.35)'; ctx.lineWidth = 1.4;
      for (const rr of [.42, .7, 1]) {
        ctx.beginPath();
        ctx.ellipse(hx, hy, orx * rr, ory * rr, -.12, 0, Math.PI * 2);
        ctx.stroke();
      }
      /* trajectory arc drawing itself, with a moving tracer */
      ctx.strokeStyle = P.main; ctx.lineWidth = Math.max(2, st.u * .006);
      ctx.setLineDash([st.u * .02, st.u * .014]);
      ctx.beginPath();
      const steps = 60, upto = Math.floor(steps * K.easeInOut(K.clamp(t / .8)));
      const trx = Math.min(hx - fx, fx + fw - hx) * .82;
      const tryy = Math.min(hy - fy, fy + fh - hy) * .82;
      /* same -.12 rotation as the orbit rings, so the tracer rides a ring */
      orbitPt = a => {
        const ex = Math.cos(a) * trx, ey = Math.sin(a) * tryy;
        return [hx + ex * Math.cos(-.12) - ey * Math.sin(-.12),
                hy + ex * Math.sin(-.12) + ey * Math.cos(-.12)];
      };
      orbitUpto = upto;
      for (let i = 0; i <= upto; i++) {
        const [px, py] = orbitPt(i / steps * Math.PI * 1.7);
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke(); ctx.setLineDash([]);
      if (upto > 0) {
        const [tx2, ty2] = orbitPt(upto / steps * Math.PI * 1.7);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(tx2, ty2, st.u * .012, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    /* elements in the main view */
    const base = Math.min(fw, fh);
    const insetW = ww * (st.vertical ? .44 : .3), insetH = insetW * .72;
    const insetX = wx + ww - insetW - st.u * .03, insetY = wy + wh - insetH - st.u * .03;
    items.forEach((item, i) => {
      const phase = K.easeOut(K.stagger(t, i, .12, .42));
      if (phase <= 0) return;
      let [x, y] = mapPt(item);
      const size = base * (item.size || 26) / 100 * (st.vertical ? .8 : 1.22);
      let drawSize = size;
      if (item.kind === 'satellite' && orbitPt && orbitUpto > 0) {
        drawSize = size * .72;
        /* the probe is the tracer: one object, on its orbit */
        [x, y] = orbitPt(orbitUpto / 60 * Math.PI * 1.7);
      }
      if (i > 0 && x + size * .4 > insetX && y + size * .4 > insetY) {
        /* relocate to the free lower-left of the field, clear of inset,
           hero and slider panel */
        x = fx + fw * .15;
        y = fy + fh * .62;
      }
      ctx.save(); ctx.globalAlpha = .3 * phase;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, size * .8);
      glow.addColorStop(0, P[item.tone] || P.main); glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, size * .8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      K.element(ctx, item.kind, x, y, drawSize, P[item.tone] || P.main,
        { alpha: phase, scale: K.backOut(phase), rotate: Math.sin(t * 3 + i * 2) * .03 });
      if (phase > .85 && item.label) {
        ctx.font = `700 ${st.u * .024}px monospace`;
        const tw = ctx.measureText(item.label).width + st.u * .026;
        const lx = Math.max(fx + 4, Math.min(x - tw / 2, fx + fw - tw - 4));
        const ly = Math.min(y + drawSize * .6, fy + fh - st.u * .13);
        ctx.fillStyle = 'rgba(7,11,19,.82)'; ctx.fillRect(lx, ly, tw, st.u * .04);
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(item.label, lx + tw / 2, ly + st.u * .028);
        ctx.textAlign = 'left';
      }
    });
    /* parameter sliders along the bottom of the main window */
    const sliderY = fy + fh - st.u * .055;
    ctx.fillStyle = 'rgba(10,20,36,.85)'; ctx.fillRect(fx, sliderY - st.u * .02, fw * .52, st.u * .075);
    for (let i = 0; i < 2; i++) {
      const sy = sliderY + i * st.u * .032;
      ctx.fillStyle = '#5f7fa8'; ctx.font = `600 ${st.u * .018}px monospace`;
      ctx.fillText(i ? 'SCALE' : 'SPEED', fx + st.u * .025, sy + st.u * .007);
      const trackX = fx + st.u * .13, trackW = fw * .32;
      ctx.fillStyle = 'rgba(110,180,255,.3)';
      K.rounded(ctx, trackX, sy - st.u * .006, trackW, st.u * .012, st.u * .006); ctx.fill();
      const frac = i ? .68 : .25 + .55 * K.easeInOut(K.clamp(t / .85));
      ctx.fillStyle = i ? P.soft : P.main;
      K.rounded(ctx, trackX, sy - st.u * .006, trackW * frac, st.u * .012, st.u * .006); ctx.fill();
      ctx.beginPath(); ctx.arc(trackX + trackW * frac, sy, st.u * .013, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    /* inset window: same system, hero magnified */
    const iw = insetW, ih = insetH;
    const ix = insetX, iy = insetY;
    const insetPhase = K.easeOut(K.clamp((t - .3) / .4));
    if (insetPhase > 0 && items.length) {
      ctx.save(); ctx.globalAlpha = insetPhase;
      ctx.translate(ix + iw / 2, iy + ih / 2);
      ctx.scale(.85 + .15 * insetPhase, .85 + .15 * insetPhase);
      ctx.translate(-iw / 2, -ih / 2);
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      K.rounded(ctx, 5, 7, iw, ih, st.u * .018); ctx.fill();
      ctx.fillStyle = '#0d1b30';
      K.rounded(ctx, 0, 0, iw, ih, st.u * .018); ctx.fill();
      ctx.strokeStyle = P.accent; ctx.lineWidth = 2; ctx.stroke();
      ctx.save();
      K.rounded(ctx, 0, 0, iw, ih, st.u * .018); ctx.clip();
      ctx.strokeStyle = 'rgba(80,140,220,.25)'; ctx.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        ctx.beginPath(); ctx.moveTo(iw * i / 6, 0); ctx.lineTo(iw * i / 6, ih); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, ih * i / 6); ctx.lineTo(iw, ih * i / 6); ctx.stroke();
      }
      const hero = items[0];
      ctx.strokeStyle = 'rgba(255,179,0,.5)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(iw / 2, ih * .56, iw * .4, ih * .3, -.25, 0, Math.PI * 2); ctx.stroke();
      K.element(ctx, hero.kind, iw / 2, ih * .56, ih * .62, P[hero.tone] || P.accent);
      items.slice(1).forEach((item, i) => {
        K.element(ctx, item.kind, iw * (.16 + i * .68), ih * .3, ih * .2,
          P[item.tone] || P.main, { alpha: .9 });
      });
      ctx.fillStyle = '#13233c'; ctx.fillRect(0, 0, iw, st.u * .045);
      ctx.fillStyle = P.accent; ctx.font = `800 ${st.u * .02}px monospace`;
      ctx.fillText('INSET · SAME SYSTEM, CLOSER', st.u * .02, st.u * .031, iw - st.u * .04);
      ctx.restore();
      ctx.restore();
    }
    K.note(ctx, st, m.note, P.ink, { font: 'monospace', size: .03 });
  }});
})();
