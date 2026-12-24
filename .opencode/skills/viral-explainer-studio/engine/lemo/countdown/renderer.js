/* Countdown: mission-control split screen — main event window, stacked
   status panels, orange progress bars and a huge T-minus readout. */
(() => {
  const P = { ink: '#f2f5f7', main: '#ff5b1f', accent: '#7c878d', soft: '#f2f5f7',
              panel: '#0b0e11', line: '#2a3138' };
  VES.registerStyle('lemo:countdown', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const p = bp;
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#06080a'; ctx.fillRect(0, 0, w, h);
    /* header: title left, blinking LIVE bug right */
    K.title(ctx, st, scene.title, P.ink, { font: "'Arial Narrow', Arial, sans-serif", size: .05 });
    const blink = (t * 2 % 1) < .72;
    ctx.save();
    ctx.fillStyle = blink ? '#ff3b30' : '#5c1a16';
    ctx.beginPath(); ctx.arc(w * .845, st.titleY - st.u * .016, st.u * .013, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.ink; ctx.font = `800 ${st.u * .03}px Arial, sans-serif`;
    ctx.fillText('LIVE', w * .868, st.titleY - st.u * .005);
    ctx.restore();
    /* split: main window + right rail of status panels */
    const mainW = st.width * (st.vertical ? .66 : .7);
    const railX = st.x + mainW + st.u * .03, railW = st.x + st.width - railX;
    const win = { x: st.x, y: st.y, w: mainW, h: st.height * .86 };
    ctx.save();
    const sky = ctx.createLinearGradient(0, win.y, 0, win.y + win.h);
    sky.addColorStop(0, '#14181d'); sky.addColorStop(.7, '#0b0e11'); sky.addColorStop(1, '#06080a');
    ctx.fillStyle = sky; ctx.fillRect(win.x, win.y, win.w, win.h);
    /* starfield / sensor grid */
    const rand = K.rng(7);
    ctx.fillStyle = 'rgba(238,242,246,.75)';
    for (let i = 0; i < 70; i++) ctx.fillRect(win.x + rand() * win.w, win.y + rand() * win.h * .8, 1.6, 1.6);
    ctx.strokeStyle = 'rgba(124,135,141,.18)'; ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(win.x + win.w * i / 5, win.y);
      ctx.lineTo(win.x + win.w * i / 5, win.y + win.h); ctx.stroke();
    }
    /* pad silhouette along the window floor */
    ctx.fillStyle = '#05080c';
    ctx.fillRect(win.x, win.y + win.h * .88, win.w, win.h * .12);
    ctx.fillRect(win.x + win.w * .06, win.y + win.h * .6, win.w * .035, win.h * .28);
    ctx.restore();
    const inner = { ...st, x: win.x + win.w * .06, y: win.y + win.h * .07,
                    width: win.w * .88, height: win.h * .78 };
    /* ground shadows on the pad floor, registered under each element */
    (m.elements || []).forEach(it => {
      const ex = inner.x + it.at[0] / 100 * inner.width;
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.beginPath();
      ctx.ellipse(ex, win.y + win.h * .885, Math.min(inner.width, inner.height) * (it.size || 26) / 100 * (st.vertical ? .78 : 1.28) * .42,
        st.u * .012, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    /* stand each element on the pad floor instead of floating mid-window */
    const innerBase = Math.min(inner.width, inner.height);
    K.elements(ctx, inner, (m.elements || []).map(it => {
      const sizePct = (it.size || 26) * (st.vertical ? .78 : 1.28);
      const sizePx = innerBase * sizePct / 100;
      const cy = win.y + win.h * .87 - sizePx / 2;
      return { ...it, size: sizePct,
        at: [50 + (it.at[0] - 50) * (st.vertical ? 1.02 : 1.05),
             Math.max(18, Math.min(88, (cy - inner.y) / inner.height * 100))] };
    }), P, bp, { seconds: t, mode: 'pop', allowOverlap: true, labelColor: P.ink, labelHalo: 'rgba(5,8,12,.9)' });
    ctx.strokeStyle = P.line; ctx.lineWidth = 2; ctx.strokeRect(win.x, win.y, win.w, win.h);
    /* camera chip + sync dot, broadcast grammar */
    ctx.save();
    ctx.fillStyle = 'rgba(6,8,10,.85)';
    ctx.fillRect(win.x + st.u * .018, win.y + st.u * .018, st.u * .17, st.u * .05);
    ctx.fillStyle = P.main;
    ctx.fillRect(win.x + st.u * .032, win.y + st.u * .034, st.u * .018, st.u * .018);
    ctx.fillStyle = P.ink; ctx.font = `700 ${st.u * .026}px monospace`;
    ctx.fillText('CAM 1 SYNC', win.x + st.u * .062, win.y + st.u * .052);
    ctx.restore();
    /* right rail: mini replays of the elements + telemetry bars */
    const railH = win.h / 3;
    for (let i = 0; i < 3; i++) {
      const py = win.y + i * railH;
      ctx.fillStyle = P.panel; ctx.fillRect(railX, py, railW, railH - st.u * .018);
      ctx.strokeStyle = P.line; ctx.lineWidth = 1.5;
      ctx.strokeRect(railX, py, railW, railH - st.u * .018);
      const item = (m.elements || [])[i % Math.max(1, (m.elements || []).length)];
      if (item) {
        const ph = K.easeOut(K.stagger(rp, i));
        if (ph > 0) K.element(ctx, item.kind, railX + railW / 2, py + railH * .38,
          Math.min(railW * .8, railH * .62), P[item.tone] || P.main, { alpha: ph, scale: K.backOut(ph) });
      }
      /* orange telemetry bar filling with t */
      ctx.save();
      ctx.fillStyle = 'rgba(6,8,10,.8)';
      ctx.fillRect(railX + st.u * .014, py + st.u * .012, st.u * .11, st.u * .04);
      ctx.fillStyle = P.main;
      ctx.fillRect(railX + st.u * .024, py + st.u * .024, st.u * .014, st.u * .014);
      ctx.fillStyle = P.ink; ctx.font = `700 ${st.u * .022}px monospace`;
      ctx.fillText('CAM ' + (i + 2), railX + st.u * .048, py + st.u * .041);
      ctx.restore();
      const bw = railW * .8, fill = K.clamp(p * 1.15 - i * .12);
      ctx.fillStyle = '#232a30'; ctx.fillRect(railX + railW * .1, py + railH * .8, bw, st.u * .016);
      ctx.fillStyle = P.main; ctx.fillRect(railX + railW * .1, py + railH * .8, bw * fill, st.u * .016);
    }
    /* status strip: segments light up as the count falls */
    const stripY = win.y + win.h + st.u * .028, segs = 12;
    for (let i = 0; i < segs; i++) {
      ctx.fillStyle = (i / segs) < p ? P.main : '#232a30';
      ctx.fillRect(st.x + i * (st.width / segs), stripY, st.width / segs - 4, st.u * .02);
    }
    /* huge T-minus readout, ticking down from the authored count */
    const count = Math.max(1, Math.round(m.count || 10));
    const remain = Math.max(0, Math.ceil(count * (1 - p)));
    const frac = (count * (1 - p)) % 1;
    const pulse = 1 + .06 * Math.pow(frac, 3);
    ctx.save();
    ctx.translate(st.mx, st.noteY + st.u * .005); ctx.scale(pulse, pulse);
    /* fixed-width digit slots so the clock never jitters; orange is
       reserved for the T- sign, digits stay main text white */
    ctx.font = `700 ${st.u * .085}px 'Arial Narrow', Arial, sans-serif`;
    const digits = String(Math.floor(remain / 60)).padStart(2, '0') + ':' +
                   String(remain % 60).padStart(2, '0');
    const slot = ctx.measureText('0').width * 1.06;
    ctx.fillStyle = P.main;
    ctx.fillText('T-', 0, 0);
    const signW = ctx.measureText('T-').width;
    ctx.fillStyle = P.ink;
    [...digits].forEach((ch, i) => {
      const drop = ch === ':' ? 0 : Math.max(0, 1 - frac * 6) * st.u * .012;
      ctx.fillText(ch, signW + i * slot, drop);
    });
    const tenths = Math.floor(frac * 10);
    ctx.font = `700 ${st.u * .035}px 'Arial Narrow', Arial, sans-serif`;
    ctx.fillStyle = '#7c878d';
    ctx.fillText('.' + tenths, signW + digits.length * slot + st.u * .008, 0);
    /* ten-segment sub-second bar empties one segment per 0.1 s */
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i < 10 - tenths ? P.main : '#232a30';
      ctx.fillRect(signW + i * slot * .62, st.u * .014, slot * .5, st.u * .01);
    }
    const tw = signW + digits.length * slot + st.u * .07;
    ctx.font = `700 ${st.u * .03}px Arial, sans-serif`; ctx.fillStyle = P.ink;
    ctx.fillText(String(m.unit || '').toUpperCase(), tw + st.u * .035, 0, st.mw - tw - st.u * .05);
    ctx.restore();
    if (m.note) {
      ctx.save(); ctx.fillStyle = 'rgba(238,242,246,.82)';
      ctx.font = `600 ${st.u * .028}px Arial, sans-serif`;
      ctx.fillText(m.note, st.mx, st.noteY + st.u * .052, st.mw);
      ctx.restore();
    }
    K.scanlines(ctx, w, h, .05, 4);
  }});
})();
