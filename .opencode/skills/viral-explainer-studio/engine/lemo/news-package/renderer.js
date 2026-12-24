/* Broadcast news package: bug, headline strap, ticker and a framed graphic
   panel carrying the authored evidence elements. Original VES composition. */
(() => {
  const P = { ink: '#121417', panel: '#1b1e23', red: '#fe6b3d', amber: '#f2cf1d',
              gold: '#d4b064', paper: '#f4f1e8', main: '#f4f1e8', accent: '#f2cf1d', soft: '#a8adb5' };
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
    grad.addColorStop(0, 'rgba(34,38,44,.6)'); grad.addColorStop(1, 'rgba(18,20,23,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    /* diagonal package bars */
    ctx.save(); ctx.globalAlpha = .12; ctx.fillStyle = P.gold;
    for (let i = 0; i < 5; i++) {
      ctx.save(); ctx.translate(w * (.55 + i * .13), 0); ctx.rotate(.5);
      ctx.fillRect(0, -h * .2, w * .035, h * .75); ctx.restore();
    }
    ctx.restore();
    /* channel bug: lemon plate top-right, ink text (the sting object) */
    ctx.font = `800 ${st.u * .03}px sans-serif`;
    const bugText = m.kicker || 'EXPLAINER';
    const kickerW = ctx.measureText(bugText).width + w * .05;
    ctx.fillStyle = P.amber;
    ctx.fillRect(w * .95 - kickerW * slide, h * .035, kickerW * slide, h * .045);
    ctx.fillStyle = P.ink;
    ctx.fillText(bugText, w * .95 - kickerW + w * .025, h * .035 + h * .033);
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
    ctx.strokeStyle = 'rgba(212,176,100,.45)'; ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);
    ctx.fillStyle = P.amber; ctx.fillRect(px, py, pw * K.easeOut(K.clamp(rp / .3)), st.u * .008);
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
    ctx.strokeStyle = 'rgba(244,241,232,.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + pw * .06, baseline + 2); ctx.lineTo(px + pw * .94, baseline + 2);
    ctx.stroke();
    /* clip to the panel: rising elements never spill into the
       strap/ticker block (or the caption zone below it) */
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
    K.elements(ctx, inner, boosted, P, bp,
      { seconds: t, mode: 'rise', allowOverlap: true, labelColor: P.paper, labelHalo: 'rgba(18,20,23,.9)' });
    ctx.restore();
    /* headline strap: inset paper strap, category tab above its left
       end, ink end block at its right (never full-bleed) */
    const sy = strapY;
    const strapX = w * .05, strapW = w * .78;
    ctx.fillStyle = P.amber;
    ctx.fillRect(strapX, sy - st.u * .042, st.u * .3 * slide, st.u * .042);
    ctx.fillStyle = P.ink; ctx.font = `800 ${st.u * .024}px sans-serif`;
    if (slide > .6) ctx.fillText(m.kicker || 'EXPLAINER', strapX + st.u * .02, sy - st.u * .013);
    ctx.fillStyle = P.paper;
    ctx.fillRect(strapX, sy, strapW * slide, st.u * .105);
    ctx.fillStyle = P.ink;
    ctx.fillRect(strapX + strapW * slide, sy, w * .1 * slide, st.u * .105);
    ctx.fillStyle = P.ink;
    let titleSize = st.u * .042;
    ctx.font = `800 ${titleSize}px sans-serif`;
    while (ctx.measureText(scene.title).width > w * .9 && titleSize > st.u * .024) {
      titleSize *= .92; ctx.font = `800 ${titleSize}px sans-serif`;
    }
    ctx.fillText(scene.title, strapX + w * .025, sy + st.u * .068);
    /* no crawl in this package: the key fact sits as a static source
       line, right-aligned mono under the strap, gold rule above it */
    const ty = sy + st.u * .125;
    ctx.fillStyle = P.gold;
    ctx.fillRect(strapX, ty, (strapW + w * .1) * slide, Math.max(1.5, st.u * .003));
    ctx.font = `600 ${st.u * .024}px monospace`;
    ctx.fillStyle = 'rgba(244,241,232,.85)';
    ctx.textAlign = 'right';
    ctx.fillText('SOURCE: ' + (m.ticker || m.note || ''),
      strapX + strapW + w * .1, ty + st.u * .04, strapW + w * .1);
    ctx.textAlign = 'left';
  }});
})();
