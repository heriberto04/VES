/* Kino montage: constructivist poster — huge black/red type, tilted
   photomontage panels, a red diagonal bar and bold silhouettes. */
(() => {
  const P = { ink: '#16130f', main: '#c8102e', accent: '#16130f', soft: '#5c5546',
              paper: '#efe7d6' };
  VES.registerStyle('lemo:kino-montage', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    /* halftone corner + registration marks */
    K.halftone(ctx, w * .62, 0, w * .38, h * .3, 'rgba(22,19,15,.34)', st.u * .02,
      (x, y) => st.u * .008 * x * (1 - y));
    ctx.save(); ctx.strokeStyle = P.ink; ctx.lineWidth = 2;
    for (const [mx, my] of [[w * .04, h * .04], [w * .96, h * .04]]) {
      ctx.beginPath();
      ctx.moveTo(mx - 12, my); ctx.lineTo(mx + 12, my);
      ctx.moveTo(mx, my - 12); ctx.lineTo(mx, my + 12); ctx.stroke();
    }
    ctx.restore();
    /* red disc behind the diagonal */
    const disc = K.backOut(K.clamp(rp / .4));
    ctx.fillStyle = P.main;
    ctx.beginPath();
    ctx.arc(w * .82, st.y + st.height * .26, st.u * .185 * disc, 0, Math.PI * 2); ctx.fill();
    /* black diagonal slab the elements stand on */
    ctx.save();
    ctx.translate(w / 2, st.y + st.height * .8); ctx.rotate(-.1);
    ctx.fillStyle = P.ink; ctx.fillRect(-w * .62, 0, w * 1.24, st.u * .05);
    ctx.fillStyle = P.main; ctx.fillRect(-w * .62, st.u * .05, w * 1.24, st.u * .018);
    ctx.restore();
    /* tilted photomontage panels framing the authored silhouettes */
    const slabY = st.y + st.height * .8;
    const base = Math.min(st.width, st.height) * (st.vertical ? .78 : 1.18);
    const items = (m.elements || []).map(e => {
      const size = base * (e.size || 30) / 100;
      const cx = st.x + st.width * .13 + e.at[0] / 100 * st.width * .82;
      const ph = size * 1.12;
      const cy = slabY - Math.tan(.1) * (cx - w / 2) - ph / 2 + st.u * .012;
      return { ...e, size: (e.size || 30) * (st.vertical ? .78 : 1.18),
        at: [(cx - st.x) / st.width * 100, (cy - st.y) / st.height * 100], _cx: cx, _cy: cy, _size: size };
    });
    items.forEach((e, i) => {
      const phase = K.easeOut(K.stagger(rp, i));
      if (phase <= 0) return;
      const cx = e._cx, cy = e._cy;
      const size = e._size;
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate((i % 2 ? -1 : 1) * .05);
      ctx.globalAlpha = .96 * phase;
      const pw = size * 1.2, ph = size * 1.12;
      ctx.fillStyle = i % 2 ? '#ddd3bc' : '#f6f0df';
      ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .007;
      ctx.strokeRect(-pw / 2, -ph / 2, pw, ph);
      K.halftone(ctx, -pw / 2, -ph / 2, pw, ph, 'rgba(22,19,15,.15)', st.u * .016,
        (x, y) => st.u * .005 * y);
      ctx.restore();
    });
    K.elements(ctx, st, items.map(({ _cx, _cy, _size, ...e }) => ({ ...e, label: undefined })), P, bp,
      { seconds: t, mode: 'pop', allowOverlap: true, outline: P.paper, outlineWidth: .05, labelColor: P.ink });
    items.forEach(e => {
      if (!e.label || rp < .7) return;
      ctx.save(); ctx.font = `800 ${st.u * .026}px Arial, sans-serif`;
      const lw = ctx.measureText(e.label.toUpperCase()).width + st.u * .04;
      const ly = e._cy + e._size * .5 - st.u * .01;
      ctx.fillStyle = P.paper;
      ctx.fillRect(e._cx - lw / 2, ly - st.u * .032, lw, st.u * .046);
      ctx.strokeStyle = P.ink; ctx.lineWidth = 1.6;
      ctx.strokeRect(e._cx - lw / 2, ly - st.u * .032, lw, st.u * .046);
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.fillText(e.label.toUpperCase(), e._cx, ly + st.u * .002);
      ctx.restore();
    });
    /* huge slogan, slammed in rotated along the left edge */
    const slam = K.clamp(rp / .3);
    if (m.slogan && slam > 0) {
      ctx.save();
      ctx.translate(w * .062, st.y + st.height * .52);
      ctx.rotate(-Math.PI / 2);
      const s = 1.5 - .5 * K.easeOut(slam);
      ctx.scale(s, s); ctx.globalAlpha = slam;
      ctx.fillStyle = P.main; ctx.textAlign = 'center';
      ctx.font = `900 ${st.u * .095}px 'Arial Black', Arial, sans-serif`;
      ctx.fillText(String(m.slogan).toUpperCase(), 0, st.u * .038);
      ctx.restore();
    }
    /* headline: first line black, second line red, poster-tight */
    ctx.save();
    ctx.font = `900 ${st.u * .062}px 'Arial Black', Arial, sans-serif`;
    K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .94, 2)
      .forEach((line, i) => {
        ctx.fillStyle = i ? P.main : P.ink;
        ctx.fillText(line, st.mx, st.titleY + i * st.u * .072);
      });
    ctx.restore();
    /* note set as a black caption bar, poster style */
    if (m.note) {
      ctx.save();
      ctx.font = `700 ${st.u * .03}px Arial, sans-serif`;
      const tw = Math.min(ctx.measureText(m.note.toUpperCase()).width + st.u * .05, st.mw);
      ctx.fillStyle = P.ink; ctx.fillRect(st.mx, st.noteY - st.u * .038, tw, st.u * .058);
      ctx.fillStyle = P.paper;
      ctx.fillText(m.note.toUpperCase(), st.mx + st.u * .025, st.noteY, tw - st.u * .04);
      ctx.restore();
    }
    K.grain(ctx, w, h, .8, 17);
  }});
})();
