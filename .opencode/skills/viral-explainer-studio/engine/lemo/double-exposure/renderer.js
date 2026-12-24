/* Double exposure: a dark silhouette is a window holding a second place.
   The landscape inside parallaxes against the outline; warm lamps are the
   only colour in a monochrome frame. */
(() => {
  const P = { ink: '#e8e4da', main: '#f5f1e6', accent: '#ffb25e', soft: '#b9b3a4', deep: '#2a2a2e' };
  let maskCanvas = null;
  VES.registerStyle('lemo:double-exposure', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    /* outside world: pale monochrome dusk */
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#cfc9ba'); grad.addColorStop(.6, '#a49c8a'); grad.addColorStop(1, '#6f6a5e');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.globalAlpha = .2;
    K.element(ctx, 'mountain', w * .14, st.y + st.height * .9, st.u * .4, '#8d8674');
    K.element(ctx, 'mountain', w * .88, st.y + st.height * .92, st.u * .34, '#7d7666');
    ctx.restore();
    /* silhouette window */
    const cx = w / 2, cy = st.y + st.height * .5, size = Math.min(st.width * (st.vertical ? 1.02 : .74), st.height * (st.vertical ? 1.04 : 1.52));
    const silhouette = m.silhouette || 'bird';
    const grow = K.easeOut(K.clamp(rp / .3));
    /* dark shape first, with a soft rim so it is a window, not a sticker */
    K.element(ctx, silhouette, cx, cy, size, '#17171b',
      { scale: grow, outline: 'rgba(23,23,27,.32)', outlineWidth: .035 });
    /* landscape printed only inside the shape, sliding at its own speed,
       composited through an offscreen mask */
    const box = Math.ceil(size * 1.28);
    if (!maskCanvas) maskCanvas = document.createElement('canvas');
    const mask = maskCanvas;
    if (mask.width !== box || mask.height !== box) { mask.width = box; mask.height = box; }
    const mc = mask.getContext('2d');
    mc.clearRect(0, 0, box, box);
    const innerGrad = mc.createLinearGradient(0, 0, 0, box);
    innerGrad.addColorStop(0, '#7a766c'); innerGrad.addColorStop(.55, '#55524a'); innerGrad.addColorStop(1, '#33312c');
    mc.fillStyle = innerGrad; mc.fillRect(0, 0, box, box);
    const drift = (bp - .5) * box * .14; /* Ken Burns across the beat */
    const innerStage = { ...st, x: box * .04 - drift, y: box * .3, width: box * .92, height: box * .44, u: box };
    /* sun sits in the body's sky, never on the head where it reads as an eye */
    K.element(mc, 'sun', box * .46 - drift * .6, box * .45, box * .14, '#e9e2cf');
    K.elements(mc, innerStage,
      /* no labels inside the window: the belly clips them */
      (m.elements || []).map(e => ({ ...e, size: (e.size || 26) * 1.4, label: undefined })),
      { main: '#23221f', accent: '#3d3a34', soft: '#56534b', deep: '#17171b', ink: '#e8e4da' },
      bp, { seconds: t, mode: 'rise', allowOverlap: true });
    /* warm lamps: the only colour */
    const rand = K.rng(42);
    for (let i = 0; i < 10; i++) {
      const lx = box * (.3 + rand() * .42), ly = box * (.58 + rand() * .14);
      /* lamps light in a direction, each with a small swell, then hold */
      const litAt = K.clamp((rp - .3 - i * .045) / .12);
      const flicker = litAt * (.9 + .1 * Math.sin(t * 2 + i * 2.4));
      mc.save(); mc.globalAlpha = flicker;
      mc.fillStyle = P.accent;
      mc.beginPath(); mc.arc(lx, ly, box * .012, 0, Math.PI * 2); mc.fill();
      mc.globalAlpha = flicker * .25;
      mc.beginPath(); mc.arc(lx, ly, box * .035, 0, Math.PI * 2); mc.fill();
      mc.restore();
    }
    mc.globalCompositeOperation = 'destination-in';
    K.element(mc, silhouette, box / 2, box / 2, size, '#000');
    mc.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.globalAlpha = K.easeOut(K.clamp((rp - .15) / .4));
    /* the fill grows with the outline, never ahead of it */
    ctx.translate(cx, cy); ctx.scale(grow, grow);
    ctx.drawImage(mask, -box / 2, -box / 2);
    ctx.restore();
    /* wing shading over the fill, translucent so the place shows through */
    if (silhouette === 'bird') {
      /* fill the wing cutout with the inner sky tone, then shade it */
      ctx.save(); ctx.globalAlpha = .96 * grow; ctx.fillStyle = '#4a4740';
      ctx.beginPath();
      ctx.ellipse(cx - size * .08 * grow, cy + size * .09 * grow,
                  size * .17 * grow, size * .075 * grow, -.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = .35 * grow; ctx.fillStyle = '#14161c';
      ctx.beginPath();
      ctx.ellipse(cx - size * .08 * grow, cy + size * .1 * grow,
                  size * .15 * grow, size * .06 * grow, -.4, 0, Math.PI * 2);
      ctx.fill(); ctx.restore();
    }
    /* very little type, quiet serif, in the empty part of the world */
    K.title(ctx, st, scene.title, '#2a2a2e',
      { weight: 600, size: .046, font: 'Georgia, "Times New Roman", serif' });
    K.note(ctx, st, m.note, '#33302a',
      { font: 'italic Georgia, "Times New Roman", serif' });
    K.grain(ctx, w, h, 1.1, 9);
    K.vignette(ctx, w, h, .35);
  }});
})();
