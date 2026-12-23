/* Glass product shot: hero element in a refractive glass slab on a dark
   studio sweep, iridescent rim, caustics, slow turntable, reflection. */
(() => {
  'use strict';
  const P = { main: '#cfe4ff', accent: '#8ab6ff', soft: '#e3ccff', ink: '#f2f6ff' };
  VES.registerStyle('lemo:glass-product', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const bg = ctx.createRadialGradient(w / 2, h * .42, st.u * .06, w / 2, h * .5, Math.max(w, h) * .8);
    bg.addColorStop(0, '#232c3d'); bg.addColorStop(.55, '#0d1220'); bg.addColorStop(1, '#04060c');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    /* spotlight cone */
    const cone = ctx.createLinearGradient(0, 0, 0, st.y + st.height);
    cone.addColorStop(0, 'rgba(190,215,255,.16)'); cone.addColorStop(1, 'rgba(190,215,255,0)');
    ctx.fillStyle = cone;
    ctx.beginPath(); ctx.moveTo(w * .42, 0); ctx.lineTo(w * .58, 0);
    ctx.lineTo(w * .82, st.y + st.height * 1.05); ctx.lineTo(w * .18, st.y + st.height * 1.05);
    ctx.closePath(); ctx.fill();
    const items = m.elements || [];
    const hero = items[0] || { kind: 'circle', at: [50, 52], size: 40, tone: 'main' };
    const base = Math.min(st.width, st.height);
    const hx = st.x + hero.at[0] / 100 * st.width;
    const hy = st.y + hero.at[1] / 100 * st.height;
    /* size off the frame's short side, capped by stage height, so the slab
       fills the stage in landscape instead of shrinking to a thumbnail */
    const hsize = Math.min(st.u * (hero.size || 40) / 100 * 1.08, st.height * .64);
    const slabW = hsize * 1.22, slabH = hsize * 1.34;
    /* pedestal dish meets the slab's bottom edge (slab rests in the dish) */
    const floorY = hy + slabH * .52;
    /* caustic light pool on the floor */
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const g = ctx.createRadialGradient(hx, floorY + st.u * .02, 0, hx, floorY + st.u * .02, slabW * (.55 + i * .22));
      g.addColorStop(0, `rgba(${i ? '150,170,255' : '200,230,255'},${.2 - i * .05})`);
      g.addColorStop(1, 'rgba(150,170,255,0)');
      ctx.fillStyle = g;
      ctx.save(); ctx.translate(hx, floorY); ctx.scale(1, .24); ctx.translate(-hx, -floorY);
      ctx.beginPath(); ctx.arc(hx, floorY, slabW * (.55 + i * .22), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    /* wavy caustic filaments */
    ctx.strokeStyle = 'rgba(190,225,255,.35)'; ctx.lineWidth = Math.max(1, st.u * .003);
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      for (let x = hx - slabW * .52; x <= hx + slabW * .52; x += slabW / 24) {
        const y = floorY + st.u * .015 + i * st.u * .016 +
          Math.sin(x / st.u * 9 + t * 4 + i * 1.6) * st.u * .006;
        x === hx - slabW * .52 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    /* glass pedestal dish */
    ctx.save();
    ctx.fillStyle = 'rgba(170,200,240,.14)';
    ctx.beginPath(); ctx.ellipse(hx, floorY, slabW * .56, st.u * .042, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(210,235,255,.55)'; ctx.lineWidth = Math.max(1.2, st.u * .0035);
    ctx.beginPath(); ctx.ellipse(hx, floorY, slabW * .56, st.u * .042, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(hx, floorY + st.u * .028, slabW * .4, st.u * .032, 0, 0, Math.PI); ctx.stroke();
    ctx.restore();
    const phase = K.easeOut(K.clamp(rp / .55));
    const turn = Math.cos(t * Math.PI * 1.1) * .045; /* gentle, no aspect squash */
    /* reflection of the hero below the pedestal */
    ctx.save(); ctx.globalAlpha = .16 * phase;
    ctx.translate(hx, floorY * 2 + st.u * .05); ctx.scale(1 + turn, -.55); ctx.translate(-hx, -hy);
    K.element(ctx, hero.kind, hx, hy, hsize, P[hero.tone] || P.main);
    ctx.restore();
    /* hero with chromatic refraction offsets, slow turntable squash */
    ctx.save(); ctx.globalAlpha = phase;
    ctx.translate(hx, hy - (1 - phase) * st.u * .04); ctx.scale(1 + turn, 1); ctx.translate(-hx, -hy);
    ctx.shadowColor = 'rgba(140,180,255,.75)'; ctx.shadowBlur = st.u * .05;
    K.element(ctx, hero.kind, hx - st.u * .0035, hy, hsize, '#5fd4ff', { alpha: .5 });
    K.element(ctx, hero.kind, hx + st.u * .0035, hy, hsize, '#c99aff', { alpha: .5 });
    ctx.shadowBlur = st.u * .03;
    const heroGrad = P[hero.tone] || P.main;
    K.element(ctx, hero.kind, hx, hy, hsize, heroGrad, { alpha: .96 });
    /* glassy sheen clipped to a diagonal band over the hero */
    /* diagonal glass streak across the hero, soft-edged, no clip shape */
    ctx.save(); ctx.globalAlpha = .5;
    const sheenX = hx - hsize * .5 + ((t * .3) % 1.2) * hsize;
    const sheen = ctx.createLinearGradient(sheenX - hsize * .18, hy, sheenX + hsize * .18, hy);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(.5, 'rgba(255,255,255,.13)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(.5); ctx.translate(-hx, -hy);
    ctx.fillRect(sheenX - hsize * .18, hy - hsize * .7, hsize * .36, hsize * 1.4);
    ctx.restore(); ctx.restore();
    ctx.restore();
    /* the glass slab around the hero */
    ctx.save(); ctx.globalAlpha = phase;
    const sx = hx - slabW / 2, sy = hy - slabH / 2;
    const glass = ctx.createLinearGradient(sx, sy, sx + slabW, sy + slabH);
    glass.addColorStop(0, 'rgba(210,235,255,.16)'); glass.addColorStop(.45, 'rgba(210,235,255,.03)');
    glass.addColorStop(.75, 'rgba(190,170,255,.1)'); glass.addColorStop(1, 'rgba(210,235,255,.14)');
    ctx.fillStyle = glass; K.rounded(ctx, sx, sy, slabW, slabH, st.u * .045); ctx.fill();
    /* iridescent edge */
    const edge = ctx.createLinearGradient(sx, sy, sx + slabW, sy + slabH);
    edge.addColorStop(0, '#7fe7ff'); edge.addColorStop(.5, '#c99aff'); edge.addColorStop(1, '#5fd4ff');
    ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1.6, st.u * .0045);
    ctx.shadowColor = 'rgba(140,200,255,.8)'; ctx.shadowBlur = st.u * .02;
    K.rounded(ctx, sx, sy, slabW, slabH, st.u * .045); ctx.stroke();
    ctx.shadowBlur = 0;
    /* slab thickness: offset back edge */
    ctx.strokeStyle = 'rgba(190,225,255,.35)'; ctx.lineWidth = 1;
    K.rounded(ctx, sx + st.u * .014, sy - st.u * .014, slabW, slabH, st.u * .045); ctx.stroke();
    /* corner glints */
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (const [gx, gy] of [[sx + st.u * .03, sy + st.u * .03], [sx + slabW - st.u * .03, sy + slabH - st.u * .03]]) {
      ctx.beginPath(); ctx.arc(gx, gy, st.u * .006, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (hero.label && phase > .85) {
      ctx.save(); ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.font = `500 ${st.u * .028}px sans-serif`;
      ctx.fillText(hero.label, hx, hy + slabH / 2 - st.u * .035, st.u * .5);
      ctx.restore();
    }
    /* satellite elements in floating glass orbs */
    items.slice(1).forEach((item, i) => {
      const ph = K.easeOut(K.stagger(rp, i + 1, .15, .45));
      if (ph <= 0) return;
      /* satellites straddle the slab corners in their authored quadrant */
      const qx = item.at[0] >= 50 ? 1 : -1, qy = item.at[1] >= 50 ? 1 : -1;
      const size = base * (item.size || 22) / 100 * (st.vertical ? .8 : 1.3);
      const x = Math.max(size * .85, Math.min(hx + qx * (slabW * .5 + size * .55), w - size * .85));
      const y = Math.max(st.y + size * .4, Math.min(
        hy + qy * (slabH * .42 + size * .3) + Math.sin(t * 5 + i * 2.2) * st.u * .008,
        st.noteY - size * .95));
      ctx.save(); ctx.globalAlpha = ph;
      const orb = ctx.createRadialGradient(x - size * .25, y - size * .3, size * .08, x, y, size * .78);
      orb.addColorStop(0, 'rgba(235,248,255,.4)'); orb.addColorStop(.7, 'rgba(180,210,255,.1)'); orb.addColorStop(1, 'rgba(160,190,255,.22)');
      ctx.fillStyle = orb;
      ctx.beginPath(); ctx.arc(x, y, size * .78, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(210,235,255,.6)'; ctx.lineWidth = Math.max(1.2, st.u * .003);
      ctx.stroke();
      ctx.shadowColor = P[item.tone] || P.accent; ctx.shadowBlur = st.u * .025;
      K.element(ctx, item.kind, x, y, size * .92, P[item.tone] || P.accent);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.ellipse(x - size * .3, y - size * .38, size * .16, size * .08, -.7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (ph > .85 && item.label) K.elementLabel(ctx, x, y + size * .95, item.label, P.ink, st.u);
    });
    K.vignette(ctx, w, h, .5);
    /* letterspaced thin title */
    ctx.save(); ctx.fillStyle = P.ink; ctx.textAlign = 'center';
    ctx.font = `300 ${st.u * .06}px sans-serif`;
    const spaced = String(scene.title || '').toUpperCase().split(' ')
      .map(word => word.split('').join('\u200a\u200a')).join('   ');
    ctx.fillText(spaced, w / 2, st.titleY, st.mw);
    ctx.restore();
    K.note(ctx, st, m.note, '#aebfd8', { align: 'center', weight: 500 });
  }});
})();
