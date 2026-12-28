/* Broadcast news package: bug, headline strap, ticker and a framed graphic
   panel carrying the authored evidence elements. Original VES composition. */
(() => {
  const P = { ink: '#0d1b2e', panel: '#132a45', red: '#d7263d', amber: '#f2b705',
              paper: '#f4f1e8', sky: '#7fb2d9', main: '#f4f1e8', accent: '#f2b705', soft: '#9fc3e0' };
  VES.registerStyle('lemo:news-package', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    const slide = K.easeOut(K.clamp(rp / .18));
    ctx.fillStyle = P.ink; ctx.fillRect(0, 0, w, h);
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, 'rgba(38,84,140,.55)'); grad.addColorStop(1, 'rgba(13,27,46,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    /* diagonal package bars */
    ctx.save(); ctx.globalAlpha = .16; ctx.fillStyle = P.sky;
    for (let i = 0; i < 5; i++) {
      ctx.save(); ctx.translate(w * (.55 + i * .13), 0); ctx.rotate(.5);
      ctx.fillRect(0, -h * .2, w * .035, h * .75); ctx.restore();
    }
    ctx.restore();
    /* top bug + live pill */
    ctx.font = `800 ${st.u * .03}px sans-serif`;
    const kickerW = ctx.measureText(m.kicker || 'LIVE').width + w * .05;
    ctx.fillStyle = P.red;
    ctx.fillRect(st.mx * .6, h * .035, kickerW * slide, h * .045);
    ctx.fillStyle = '#fff';
    ctx.fillText(m.kicker || 'LIVE', st.mx * .6 + w * .025, h * .035 + h * .033);
    ctx.textAlign = 'right'; ctx.fillStyle = P.soft;
    ctx.font = `700 ${st.u * .026}px sans-serif`;
    ctx.fillText('VES BULLETIN', w * .93, h * .068); ctx.textAlign = 'left';
    /* Caption-safe strap/ticker: burned subtitles occupy from .75h
       (landscape) / .67h (portrait) down, so with burnSubtitles the
       whole strap+ticker block (0.177u tall) shifts above that zone
       in both orientations and the panel shortens to clear it.
       Without burned subtitles the broadcast bottom-third stays. */
    const burn = Boolean(window.__CFG__?.burnSubtitles);
    const captionTop = h * (st.vertical ? .67 : .75);
    const strapY = burn
      ? captionTop - st.u * .177 - st.u * .018
      : st.noteY - st.u * .02;
    /* graphic panel with authored elements */
    const px = st.x, py = st.y, pw = st.width;
    const ph = (burn ? strapY - st.u * .03 : st.noteY - st.u * .05) - py;
    ctx.fillStyle = P.panel; ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(159,195,224,.5)'; ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);
    ctx.fillStyle = P.red; ctx.fillRect(px, py, pw * K.easeOut(K.clamp(rp / .3)), st.u * .008);
    const inner = { ...st, x: px + pw * .04, y: py + ph * .06, width: pw * .92, height: ph * .84 };
    /* panel furniture: eyebrow + source line, package grammar */
    ctx.save();
    ctx.fillStyle = P.soft; ctx.font = `700 ${st.u * .022}px monospace`;
    ctx.fillText('GRAPHIC', px + pw * .04, Math.max(py + st.u * .035, py + ph * .055));
    ctx.textAlign = 'right';
    ctx.fillText('SOURCE: SCRIPT', px + pw * .96, py + ph * .955);
    ctx.restore();
    /* elements share one baseline inside the panel instead of floating */
    const baseline = py + ph * .76;
    const ibase = Math.min(inner.width, inner.height);
    const bottoms = { chart: .47, building: .5, house: .45, factory: .45,
      castle: .47, person: .5, crowd: .5, train: .46, car: .36, tree: .5, chair: .48 };
    const boosted = (m.elements || []).map(e => {
      const sizePct = (e.size || 26) * (st.vertical ? 1.18 : 1.5);
      const sizePx = ibase * sizePct / 100;
      const cy = bottoms[e.kind] != null
        ? baseline - sizePx * bottoms[e.kind]
        : inner.y + e.at[1] / 100 * inner.height;
      return { ...e, size: sizePct,
        at: [50 + (e.at[0] - 50) * 1.14, (cy - inner.y) / inner.height * 100] };
    });
    ctx.strokeStyle = 'rgba(159,195,224,.45)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + pw * .06, baseline + 2); ctx.lineTo(px + pw * .94, baseline + 2);
    ctx.stroke();
    /* clip to the panel: rising elements never spill into the
       strap/ticker block (or the caption zone below it) */
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
    K.elements(ctx, inner, boosted, P, bp,
      { seconds: t, mode: 'rise', allowOverlap: true, labelColor: P.paper, labelHalo: 'rgba(13,27,46,.9)' });
    ctx.restore();
    /* headline strap (strapY is caption-safe when burning subtitles) */
    const sy = strapY;
    ctx.fillStyle = P.paper;
    ctx.fillRect(0, sy, w * slide, st.u * .105);
    ctx.fillStyle = P.red; ctx.fillRect(0, sy, w * .018, st.u * .105);
    ctx.fillStyle = P.ink;
    let titleSize = st.u * .042;
    ctx.font = `800 ${titleSize}px sans-serif`;
    while (ctx.measureText(scene.title).width > w * .9 && titleSize > st.u * .024) {
      titleSize *= .92; ctx.font = `800 ${titleSize}px sans-serif`;
    }
    ctx.fillText(scene.title, w * .045, sy + st.u * .068);
    /* ticker */
    const ty = sy + st.u * .125;
    ctx.fillStyle = P.ink; ctx.fillRect(0, ty, w, st.u * .052);
    ctx.fillStyle = P.amber; ctx.font = `800 ${st.u * .026}px sans-serif`;
    const updateW = ctx.measureText('UPDATE').width;
    const tickX = Math.max(w * .16, w * .03 + updateW + st.u * .035);
    ctx.fillStyle = P.red; ctx.fillRect(tickX, ty, st.u * .006, st.u * .052);
    ctx.fillStyle = P.amber;
    ctx.fillText('UPDATE', w * .03, ty + st.u * .037);
    ctx.fillStyle = P.paper; ctx.font = `600 ${st.u * .026}px sans-serif`;
    const ticker = (m.ticker || m.note || '') + '   •   ';
    const tw = Math.max(ctx.measureText(ticker).width, 1);
    const offset = (t * w * .16) % tw;
    ctx.save();
    ctx.beginPath(); ctx.rect(tickX + st.u * .012, ty, w - tickX, st.u * .052); ctx.clip();
    for (let x = tickX + st.u * .03 - offset; x < w; x += tw) ctx.fillText(ticker, x, ty + st.u * .037);
    ctx.restore();
  }});
})();
