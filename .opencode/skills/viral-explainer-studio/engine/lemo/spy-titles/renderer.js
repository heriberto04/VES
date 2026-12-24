/* 60s spy titles: flat red split-screen, black silhouettes sliding along
   a wire, huge condensed type in a black band. */
(() => {
  'use strict';
  const K = window.VESKit;
  const P = { main: '#1b1714', accent: '#efe4c9', soft: '#7d0d08', hot: '#d23a22', warm: '#e2a52a' };
  VES.registerStyle('lemo:spy-titles', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#d23a22'; ctx.fillRect(0, 0, w, h);
    /* split-screen panels sliding in */
    const panels = ['#b8301c', '#d23a22', '#a31408', '#c93a24'];
    panels.forEach((c, i) => {
      const ph = K.easeInOut(K.stagger(rp, i, .07, .4));
      const pw = w / panels.length;
      ctx.fillStyle = c;
      ctx.fillRect(i * pw, (i % 2 ? -1 : 1) * (1 - ph) * h * .5, pw + 1, h);
    });
    /* giant flat disc in shadow paper (no gun-barrel, no soft glow) */
    ctx.save(); ctx.globalAlpha = .5; ctx.fillStyle = '#b8301c';
    ctx.beginPath();
    ctx.arc(w * .78, st.y + st.height * .34, st.u * .3 * K.easeOut(K.clamp(rp / .5)), 0, Math.PI * 2);
    ctx.fill(); ctx.restore();
    /* rooftops / wire line the silhouettes travel on */
    const wireY = st.y + st.height * .82;
    ctx.save(); ctx.strokeStyle = P.main; ctx.lineWidth = st.u * .005;
    ctx.beginPath(); ctx.moveTo(0, wireY);
    ctx.quadraticCurveTo(w / 2, wireY + st.u * (.03 + Math.sin(t * 1.8) * .006), w, wireY); ctx.stroke(); /* wire breathe idle */
    ctx.restore();
    /* rooftop skyline under the wire, so figures travel a roofline */
    ctx.save(); ctx.fillStyle = 'rgba(20,20,20,.32)';
    const roofs = [.05, .1, .04, .13, .07, .11, .05, .09];
    roofs.forEach((rh, i) => {
      const rw = w / roofs.length;
      ctx.fillRect(i * rw, wireY + st.u * .012, rw + 1, st.u * rh);
    });
    ctx.restore();
    /* huge cropped condensed title across the lower stage */
    /* credits live in the set: the title as architecture, fully readable,
       in shadow paper behind the figures */
    ctx.save(); ctx.globalAlpha = .55; ctx.fillStyle = P.soft; ctx.textAlign = 'left';
    let ghostSize = st.u * .145;
    ctx.font = `900 ${ghostSize}px 'Arial Narrow', Arial, sans-serif`;
    while (ctx.measureText(String(scene.title || '').toUpperCase()).width * .72 > w * .96
           && ghostSize > st.u * .05) {
      ghostSize *= .92;
      ctx.font = `900 ${ghostSize}px 'Arial Narrow', Arial, sans-serif`;
    }
    ctx.save(); ctx.translate(w * .02, st.noteY - st.u * .075); ctx.scale(.72, 1);
    ctx.fillText(String(scene.title || '').toUpperCase(), 0, 0); ctx.restore();
    ctx.restore();
    /* silhouettes slide in from alternating sides; standing figures settle
       with their feet exactly on the sagging wire */
    const base = Math.min(st.width, st.height);
    const BOTTOM = { car: .31, check: .32, chart: .44, arrow: .34, house: .45,
                     boat: .43, plane: .44, truck: .36, train: .47, screen: .44,
                     key: .26, eye: .3, person: .5, crowd: .55 };
    const STANDING = { person: 1, crowd: 1, house: 1, building: 1, tree: 1, car: 1 };
    (m.elements || []).forEach((item, i) => {
      const ph = K.easeInOut(K.stagger(rp, i, .16, .52));
      if (ph <= 0) return;
      const tx = st.x + item.at[0] / 100 * st.width;
      const size = base * (item.size || 26) / 100 * (st.vertical ? 1.1 : 1.7);
      const bf = BOTTOM[item.kind] == null ? .5 : BOTTOM[item.kind];
      /* wire height at tx, matching the quadratic sag drawn above */
      const wireAt = wireY + st.u * .06 * (tx / w) * (1 - tx / w);
      const ty = STANDING[item.kind]
        ? wireAt - size * bf
        : st.y + item.at[1] / 100 * st.height;
      const fromX = i % 2 ? w + st.u * .2 : -st.u * .2;
      /* puppets on twos: positions step at 12 fps, camera stays on ones */
      const phQ = Math.floor(ph * 24) / 24;
      const x = K.lerp(fromX, tx, phQ);
      /* four inks: cream figures, mustard marks the object of the chase */
      const col = item.tone === 'accent' ? P.warm
        : item.tone === 'soft' ? P.accent : P.main;
      const bobY = Math.sin(Math.floor(t * 12) / 12 * 2 + i * 1.7) * st.u * .006 * ph;
      K.element(ctx, item.kind, x, ty + bobY, size, col, { alpha: Math.min(1, ph * 2) });
      if (item.kind === 'person') {
        /* fedora on the kit head (centre ty-.385*size, r .11*size):
           crown + brim turn the pictogram into the agent */
        ctx.save(); ctx.globalAlpha = Math.min(1, ph * 2); ctx.fillStyle = col;
        const hy = ty + bobY - size * .385;
        ctx.beginPath();
        ctx.ellipse(x, hy - size * .055, size * .21, size * .038, -.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x - size * .115, hy - size * .05);
        ctx.lineTo(x - size * .095, hy - size * .19);
        ctx.quadraticCurveTo(x, hy - size * .24, x + size * .095, hy - size * .19);
        ctx.lineTo(x + size * .115, hy - size * .05);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      if (ph > .9 && item.label) {
        if (STANDING[item.kind]) {
          /* caption beside the feet, clear of the cropped title below */
          ctx.save();
          ctx.font = `700 ${st.u * .026}px sans-serif`;
          const lw = ctx.measureText(item.label).width + st.u * .04;
          const lx = Math.min(tx + size * .2, w - lw - st.u * .02);
          ctx.fillStyle = P.main;
          ctx.fillRect(lx, wireAt - st.u * .052, lw, st.u * .044);
          ctx.fillStyle = P.accent; ctx.textAlign = 'left';
          ctx.fillText(item.label, lx + st.u * .02, wireAt - st.u * .02);
          ctx.restore();
        } else {
          K.elementLabel(ctx, tx, ty + size * bf + st.u * .034, item.label,
            P.accent, st.u, 'rgba(20,20,20,.85)');
        }
      }
    });
    /* huge condensed title, cream, top-left, letterfit by squeeze */
    ctx.save();
    ctx.fillStyle = P.accent; ctx.textAlign = 'left';
    ctx.font = `900 ${st.u * .082}px 'Arial Narrow', Arial, sans-serif`;
    const lines = K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * 1.25, 2);
    lines.forEach((l, i) => {
      ctx.save(); ctx.translate(st.mx, st.titleY + i * st.u * .085); ctx.scale(.78, 1);
      ctx.fillText(l, 0, 0); ctx.restore();
    });
    ctx.fillStyle = P.main;
    ctx.fillRect(st.mx, st.titleY + lines.length * st.u * .085 - st.u * .055,
                 st.u * .16 * K.easeOut(K.clamp(rp / .4)), st.u * .012);
    ctx.restore();
    /* black band with the note in spaced caps */
    ctx.fillStyle = P.main;
    ctx.fillRect(0, st.noteY - st.u * .055, w, st.u * .1);
    if (m.note) {
      ctx.save(); ctx.fillStyle = P.accent; ctx.textAlign = 'center';
      ctx.font = `700 ${st.u * .028}px 'Arial Narrow', Arial, sans-serif`;
      ctx.fillText(String(m.note).toUpperCase().split('').join(' '), w / 2,
                   st.noteY + st.u * .012, st.mw);
      ctx.restore();
    }
    K.grain(ctx, w, h, .7, 5);
  }});
})();
