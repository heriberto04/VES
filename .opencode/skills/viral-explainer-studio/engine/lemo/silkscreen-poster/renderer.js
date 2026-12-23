/* Silkscreen travel poster: deep navy, flat limited inks, huge yellow
   destination type, ringed sun, perspective path, landmark silhouettes. */
(() => {
  const P = { ink: '#f4ead2', main: '#1f8a9e', accent: '#e4572e', soft: '#f2b01e', deep: '#2c4a9e' };
  VES.registerStyle('lemo:silkscreen-poster', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    /* poster sheet with cream border */
    ctx.fillStyle = '#f4ead2'; ctx.fillRect(0, 0, w, h);
    const px = st.u * .035, py = st.u * .035, pw = w - px * 2, ph = h - py * 2;
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
    const navy = ctx.createLinearGradient(0, py, 0, py + ph);
    navy.addColorStop(0, '#16296b'); navy.addColorStop(.65, '#10215c'); navy.addColorStop(1, '#0a1844');
    ctx.fillStyle = navy; ctx.fillRect(px, py, pw, ph);
    /* flat sky bands */
    ctx.fillStyle = 'rgba(31,138,158,.35)';
    ctx.fillRect(px, py + ph * .34, pw, ph * .05);
    ctx.fillStyle = 'rgba(31,138,158,.2)';
    ctx.fillRect(px, py + ph * .42, pw, ph * .04);
    /* ringed sun, printed in two inks */
    const sunItem = (m.elements || []).find(e => e.kind === 'sun');
    const sunX = sunItem ? st.x + sunItem.at[0] / 100 * st.width : px + pw * .76;
    const sunY = sunItem ? st.y + sunItem.at[1] / 100 * st.height : st.y + st.height * .3;
    const sunR = st.u * (st.vertical ? .085 : .1);
    const sunIn = K.backOut(K.clamp(rp / .4));
    ctx.save(); ctx.translate(sunX, sunY); ctx.scale(sunIn, sunIn);
    ctx.strokeStyle = P.soft; ctx.lineWidth = st.u * .008;
    ctx.beginPath(); ctx.arc(0, 0, sunR * 1.35, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = st.u * .004;
    ctx.beginPath(); ctx.arc(0, 0, sunR * 1.62, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = P.soft;
    ctx.beginPath(); ctx.arc(0, 0, sunR, 0, Math.PI * 2); ctx.fill();
    /* second ink as an offset inner disc, not a bar across the sun */
    ctx.fillStyle = P.accent;
    ctx.beginPath(); ctx.arc(-sunR * .34, sunR * .3, sunR * .42, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    /* distant ridge + perspective path to the landmark */
    ctx.fillStyle = '#0d1c4e';
    ctx.beginPath();
    ctx.moveTo(px, st.y + st.height * .82);
    ctx.lineTo(px + pw * .22, st.y + st.height * .62);
    ctx.lineTo(px + pw * .42, st.y + st.height * .8);
    ctx.lineTo(px + pw * .66, st.y + st.height * .6);
    ctx.lineTo(px + pw, st.y + st.height * .8);
    ctx.lineTo(px + pw, py + ph); ctx.lineTo(px, py + ph);
    ctx.closePath(); ctx.fill();
    const heroItem = (m.elements || []).find(e => e.kind !== 'sun') || (m.elements || [])[0];
    const pathCx = heroItem ? st.x + heroItem.at[0] / 100 * st.width : w / 2;
    const pathTop = st.y + st.height * .74, pathBot = st.noteY - st.u * .05;
    const drawPath = K.easeOut(K.clamp((rp - .15) / .5));
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.moveTo(pathCx - w * .038, pathTop);
    ctx.lineTo(pathCx + w * .038, pathTop);
    ctx.lineTo(pathCx + w * (.038 + .13 * drawPath), pathTop + (pathBot - pathTop) * drawPath);
    ctx.lineTo(pathCx - w * (.038 + .13 * drawPath), pathTop + (pathBot - pathTop) * drawPath);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(14,30,74,.55)'; ctx.lineWidth = st.u * .005;
    for (let i = 1; i <= 4; i++) {
      const fy = i / 5 * drawPath;
      const y = pathTop + (pathBot - pathTop) * fy;
      const half = w * (.038 + .13 * fy);
      ctx.beginPath(); ctx.moveTo(pathCx - half, y); ctx.lineTo(pathCx + half, y); ctx.stroke();
    }
    /* tree silhouettes flanking the path */
    ctx.fillStyle = '#081233';
    const blobTree = (x, base, s) => {
      ctx.fillRect(x - s * .05, base - s * .5, s * .1, s * .5);
      for (const [dx, dy, r] of [[0, -.78, .42], [-.34, -.52, .3], [.34, -.52, .3]]) {
        ctx.beginPath(); ctx.arc(x + dx * s, base + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
      }
    };
    blobTree(px + pw * .14, py + ph * .965, st.u * .16);
    blobTree(px + pw * .86, py + ph * .965, st.u * .18);
    /* elements as flat poster landmarks. Mountain and boat are printed
       by hand: the kit mountain's snowcap cutout vanishes on navy and
       its boat sails merge into one triangle. */
    const inner = { ...st, height: st.height * .92 };
    const posterItems = (m.elements || []).filter(e => e.kind !== 'sun')
      .map(e => ({ ...e, size: (e.size || 26) * (st.vertical ? 1.24 : 1.72) }));
    const pxOf = e => inner.x + e.at[0] / 100 * inner.width;
    const pyOf = e => inner.y + e.at[1] / 100 * inner.height;
    const sizeOf = e => Math.min(inner.width, inner.height) * e.size / 100;
    posterItems.forEach((e, i) => {
      const x = pxOf(e), y = pyOf(e), size = sizeOf(e), s2 = size / 2;
      const cue = K.resolveCue(e, i, {});
      const raw = cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, posterItems.length);
      const phase = K.easeOut(raw);
      const rise = (1 - phase) * st.u * .16;
      const idl = K.idle(t, i * 1.37, st.u * .007 * phase);
      ctx.save(); ctx.globalAlpha = phase;
      ctx.translate(idl.x, rise + idl.y * (e.kind === 'mountain' ? .3 : 1));
      if (e.kind === 'mountain') {
        const baseY = y + s2 * .82;
        /* two peaks, lit facet left, shadow facet right, cream snowcaps */
        ctx.fillStyle = '#3f6fd8';
        ctx.beginPath();
        ctx.moveTo(x - s2 * 1.05, baseY); ctx.lineTo(x - s2 * .28, y - s2 * .92);
        ctx.lineTo(x + s2 * .18, y - s2 * .3); ctx.lineTo(x + s2 * .52, y - s2 * .72);
        ctx.lineTo(x + s2 * 1.05, baseY); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2c4a9e';
        ctx.beginPath();
        ctx.moveTo(x - s2 * .28, y - s2 * .92); ctx.lineTo(x + s2 * .18, y - s2 * .3);
        ctx.lineTo(x + s2 * .05, baseY); ctx.lineTo(x - s2 * .42, baseY);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = P.ink;
        for (const [peakX, peakY, pw2] of [[x - s2 * .28, y - s2 * .92, s2 * .3],
                                           [x + s2 * .52, y - s2 * .72, s2 * .22]]) {
          ctx.beginPath();
          ctx.moveTo(peakX - pw2, peakY + pw2 * 1.15);
          ctx.lineTo(peakX, peakY); ctx.lineTo(peakX + pw2, peakY + pw2 * 1.15);
          ctx.lineTo(peakX + pw2 * .45, peakY + pw2 * .82);
          ctx.lineTo(peakX, peakY + pw2 * 1.05);
          ctx.lineTo(peakX - pw2 * .45, peakY + pw2 * .82);
          ctx.closePath(); ctx.fill();
        }
      } else if (e.kind === 'boat') {
        const waterY = y + s2 * .78;
        ctx.fillStyle = 'rgba(31,138,158,.8)';
        ctx.beginPath(); ctx.ellipse(x, waterY + s2 * .3, s2 * 1.15, s2 * .17, 0, 0, Math.PI * 2); ctx.fill();
        /* hull, mast, main sail and jib in separate inks */
        ctx.fillStyle = P.accent;
        ctx.beginPath();
        ctx.moveTo(x - s2 * .95, waterY); ctx.lineTo(x + s2 * .95, waterY);
        ctx.lineTo(x + s2 * .62, waterY + s2 * .42); ctx.lineTo(x - s2 * .62, waterY + s2 * .42);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = P.ink;
        ctx.fillRect(x - s2 * .035, y - s2 * 1.05, s2 * .07, s2 * 1.85);
        ctx.fillStyle = '#f4ead2';
        ctx.beginPath();
        ctx.moveTo(x + s2 * .09, y - s2 * .98); ctx.lineTo(x + s2 * .09, waterY - s2 * .08);
        ctx.lineTo(x + s2 * .82, waterY - s2 * .08); ctx.closePath(); ctx.fill();
        ctx.fillStyle = P.soft;
        ctx.beginPath();
        ctx.moveTo(x - s2 * .09, y - s2 * .8); ctx.lineTo(x - s2 * .09, waterY - s2 * .08);
        ctx.lineTo(x - s2 * .66, waterY - s2 * .08); ctx.closePath(); ctx.fill();
      } else {
        K.element(ctx, e.kind, x, y, size, P[e.tone] || P.main, {});
      }
      ctx.restore();
    });
    posterItems.forEach((e, i) => {
      const cue = K.resolveCue(e, i, {});
      const raw = cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, posterItems.length);
      const la = K.clamp((raw - .55) / .3);
      if (!e.label || la <= 0) return;
      const x = inner.x + e.at[0] / 100 * inner.width;
      const size = Math.min(inner.width, inner.height) * e.size / 100;
      const y = inner.y + e.at[1] / 100 * inner.height + size * .56 + st.u * .028;
      ctx.save(); ctx.globalAlpha = la;
      ctx.font = `700 ${st.u * .026}px sans-serif`;
      const lw = ctx.measureText(e.label).width + st.u * .045;
      ctx.fillStyle = 'rgba(10,24,68,.88)';
      ctx.fillRect(x - lw / 2, y - st.u * .033, lw, st.u * .048);
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.fillText(e.label, x, y + st.u * .001);
      ctx.restore();
    });
    ctx.restore();
    ctx.strokeStyle = P.deep; ctx.lineWidth = st.u * .006;
    ctx.strokeRect(px, py, pw, ph);
    /* destination in huge condensed yellow type */
    const dest = String(m.destination || scene.title).toUpperCase();
    ctx.save();
    const slide = K.easeOut(K.clamp(rp / .35));
    ctx.translate(-(1 - slide) * st.u * .2, 0);
    ctx.globalAlpha = slide;
    ctx.fillStyle = P.soft;
    let size = st.u * .105;
    ctx.font = `900 ${size}px "Arial Narrow",Arial,sans-serif`;
    while (ctx.measureText(dest).width > pw * .8 && size > st.u * .04) {
      size *= .92;
      ctx.font = `900 ${size}px "Arial Narrow",Arial,sans-serif`;
    }
    ctx.fillText(dest, px + st.u * .04, py + size * 1.05);
    /* orange rule under destination */
    ctx.fillStyle = P.accent;
    ctx.fillRect(px + st.u * .04, py + size * 1.18, Math.min(ctx.measureText(dest).width, pw * .8) * slide, st.u * .012);
    ctx.restore();
    /* headline under the destination, note at the foot of the poster */
    ctx.save();
    ctx.fillStyle = P.ink;
    ctx.font = `700 ${st.u * .04}px "Arial Narrow",Arial,sans-serif`;
    K.wrap(ctx, scene.title, pw * .78, 2).forEach((line, i) =>
      ctx.fillText(line, px + st.u * .04, st.titleY + st.u * .115 + i * st.u * .048));
    ctx.restore();
    if (m.note) {
      ctx.save(); ctx.font = `700 ${st.u * .03}px sans-serif`;
      const nw = ctx.measureText(m.note).width + st.u * .06;
      ctx.fillStyle = 'rgba(10,24,68,.85)';
      ctx.fillRect(w / 2 - nw / 2, st.noteY - st.u * .038, nw, st.u * .056);
      ctx.restore();
    }
    K.note(ctx, st, m.note, P.ink, { align: 'center', weight: 700 });
    K.grain(ctx, w, h, .5, 37, '255,240,210');
    /* continuous motion: slow light sweep across the stage */
    ctx.save(); ctx.beginPath(); ctx.rect(st.x, st.y, st.width, st.height); ctx.clip();
    const sweepX = st.x + (((t * .07) % 1.4) - .2) * st.width;
    const sweepG = ctx.createLinearGradient(sweepX - st.u * .16, 0, sweepX + st.u * .16, 0);
    sweepG.addColorStop(0, 'rgba(0,0,0,0)'); sweepG.addColorStop(.5, 'rgba(255,240,210,.09)');
    sweepG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sweepG;
    ctx.fillRect(st.x, st.y, st.width, st.height);
    ctx.restore();
  }});
})();
