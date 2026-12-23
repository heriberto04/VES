/* Hardcore info: white cutaway sheet, gray line-art elements with
   section hatching, red accent system, dimension callouts.
   With styleScene.components[] (scene.lemo.components) the subject is
   drawn as real schematic parts from shared/semantic-components.js —
   exploded by `layer` or placed by x/y — with section hatching, an
   A—A section line through the highlighted part and dimension lines.
   Without components the legacy authored-elements path runs.
   Timing: draw(ctx,w,h,scene,t,p) — t seconds (idle/cycles), p beat
   progress 0..1 (reveals spread to ~85%, labels at their cue). */
(() => {
  'use strict';
  const K = window.VESKit;
  const S = window.VESSemantic;
  const P = { main: '#3c4148', accent: '#e8321e', soft: '#8a9099' };
  const SEMANTIC = {
    ink: '#3c4148', fill: '#eef0f2', soft: '#c7ccd2', accent: '#e8321e',
    paper: '#ffffff', metal: '#d4d8dd', dark: '#6b7280',
    label: '#17191d', leader: 'rgba(60,65,72,.55)', halo: 'rgba(251,251,250,.92)',
  };
  const LINE = '#9aa0a8';
  VES.registerStyle('lemo:hardcore-info', { draw(ctx, w, h, scene, t, p) {
    if (p == null) { p = t <= 1 ? t : K.clamp(t / 6); if (t <= 1) t = p * 6; }
    t = t || 0; p = K.clamp(p);
    const st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#fbfbfa'; ctx.fillRect(0, 0, w, h);
    /* faint engineering grid */
    ctx.save(); ctx.strokeStyle = 'rgba(60,65,72,.07)'; ctx.lineWidth = 1;
    const step = st.u * .05;
    for (let x = step; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.restore();
    /* title block: black caps, red rule, spec microtype */
    K.title(ctx, st, String(scene.title || '').toUpperCase(), '#17191d',
            { weight: 800, size: .05 });
    ctx.save();
    ctx.fillStyle = P.accent;
    ctx.fillRect(st.mx, st.titleY + st.u * .028, st.u * .09 * K.easeOut(K.cuePhase(p, 0, .35)), st.u * .008);
    ctx.fillStyle = P.soft; ctx.textAlign = 'left';
    ctx.font = `600 ${st.u * .02}px 'Courier New', monospace`;
    ctx.fillText('SECTION A—A · SCALE 1:1 · SHEET 01', st.mx + st.u * .11, st.titleY + st.u * .036);
    ctx.restore();
    const components = S && S.extract(scene);
    if (components) {
      ctx.save();
      K.applyCamera(ctx, K.cameraDrift(t, p, 2), w / 2, st.y + st.height / 2, st.u);
      S.drawComponents(ctx, components, {
        st, t, progress: p, cues: m.cues, variant: 'hardcore', palette: SEMANTIC,
        dimensionLabel: m.dimensionLabel, widthLabel: m.widthLabel,
      });
      ctx.restore();
      K.note(ctx, st, m.note, P.main, { font: "'Courier New', monospace", weight: 700 });
      return;
    }
    /* exploded plate stack behind elements: offset line-art slabs */
    const base = Math.min(st.width, st.height);
    const items = m.elements || [];
    ctx.save();
    K.applyCamera(ctx, K.cameraDrift(t, p, 2), w / 2, st.y + st.height / 2, st.u);
    items.forEach((item, i) => {
      /* compress late cues so the last layer + label finish in-beat */
      const cue = S && S.compressCue ? S.compressCue(K.resolveCue(item, i, m))
                                     : K.resolveCue(item, i, m);
      const raw = cue != null ? K.cuePhase(p, cue, .16)
                              : K.spreadStagger(p, i, items.length);
      /* hero present from p≈0 instead of an empty sheet */
      const ph = Math.max(K.easeOut(K.clamp(raw * 1.5)), i === 0 ? .82 : 0);
      if (ph <= 0) return;
      const idl = ph > .4 ? K.idle(t, i * 1.37, st.u * .005 * ph) : { x: 0, y: 0 };
      const x = st.x + item.at[0] / 100 * st.width + idl.x;
      const y = st.y + item.at[1] / 100 * st.height + (1 - ph) * st.u * .05 + idl.y;
      const size = base * (item.size || 26) / 100 * (st.vertical ? .78 : 1.5);
      const isAccent = item.tone === 'accent';
      /* section hatch disc behind hero */
      if (i === 0) {
        ctx.save(); ctx.globalAlpha = .8 * ph;
        ctx.beginPath(); ctx.arc(x, y, size * .6, 0, Math.PI * 2); ctx.clip();
        ctx.strokeStyle = 'rgba(60,65,72,.45)'; ctx.lineWidth = 1;
        for (let d = -size; d < size; d += st.u * .018) {
          ctx.beginPath();
          ctx.moveTo(x + d, y - size * .7); ctx.lineTo(x + d + size * .7, y + size * .7);
          ctx.stroke();
        }
        ctx.restore();
        ctx.save(); ctx.strokeStyle = LINE; ctx.lineWidth = 1;
        ctx.setLineDash([st.u * .014, st.u * .008, st.u * .004, st.u * .008]);
        ctx.beginPath(); ctx.arc(x, y, size * .6, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      /* line-art: white fill, gray outline halo; accent stays red */
      K.element(ctx, item.kind, x, y, size,
        isAccent ? '#ffffff' : '#e9ebee',
        { alpha: ph, outline: isAccent ? P.accent : '#6b7280', outlineWidth: .07 });
      /* internal detail lines, hero only and kept inside its hatch disc so
         no stroke floats past the silhouette it describes */
      if (i === 0) {
        ctx.save(); ctx.globalAlpha = .55 * ph;
        ctx.strokeStyle = LINE; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, size * .05, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - size * .11, y); ctx.lineTo(x + size * .11, y);
        ctx.moveTo(x, y - size * .11); ctx.lineTo(x, y + size * .11);
        ctx.stroke(); ctx.restore();
      }
      /* dimension callout: leader + ticks + mono label */
      if (item.label) {
        const lp = K.easeOut(K.cuePhase(p, (cue != null ? cue : K.slotStart(i, items.length)) + .02, .09));
        if (lp > 0) {
          ctx.save(); ctx.globalAlpha = lp;
          ctx.font = `700 ${st.u * .024}px 'Courier New', monospace`;
          const label = item.label.toUpperCase();
          const tw = ctx.measureText(label).width;
          if (st.vertical) {
            /* portrait: callout rises above the element, label centered on
               it and clamped to the sheet — side labels collide here */
            const ly = y - size * .64;
            const sx = x + size * .12, sy = y - size * .3; /* on the fuselage */
            ctx.strokeStyle = P.main; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(sx, sy);
            ctx.lineTo(K.lerp(sx, x, lp), K.lerp(sy, ly, lp));
            ctx.lineTo(K.lerp(sx, x + st.u * .05, lp), ly);
            ctx.stroke();
            ctx.fillStyle = isAccent ? P.accent : P.main;
            ctx.beginPath(); ctx.arc(sx, sy, st.u * .007, 0, Math.PI * 2); ctx.fill();
            if (lp > .65) {
              ctx.textAlign = 'center';
              const tx = Math.max(st.mx + tw / 2, Math.min(x, w - st.mx - tw / 2));
              ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(251,251,250,.92)'; ctx.lineJoin = 'round';
              ctx.strokeText(label, tx, ly - st.u * .014);
              ctx.fillText(label, tx, ly - st.u * .014);
            }
            ctx.restore();
            return;
          }
          /* flip the callout to the left when the label would run off-sheet
             (never squeeze the type to fit) */
          const flip = x + size * .55 + st.u * .058 + tw > w - st.mx;
          const dir = flip ? -1 : 1;
          const lx = x + dir * size * .55, ly = y - size * .55;
          const sx = x + dir * size * .3, sy = y - size * .3;
          ctx.strokeStyle = P.main; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(sx, sy);
          ctx.lineTo(K.lerp(sx, lx, lp), K.lerp(sy, ly, lp));
          ctx.lineTo(K.lerp(sx, lx + dir * st.u * .05, lp), ly);
          ctx.stroke();
          ctx.fillStyle = isAccent ? P.accent : P.main;
          ctx.beginPath(); ctx.arc(sx, sy, st.u * .007, 0, Math.PI * 2); ctx.fill();
          if (lp > .65) {
            ctx.textAlign = flip ? 'right' : 'left';
            ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(251,251,250,.92)'; ctx.lineJoin = 'round';
            ctx.strokeText(label, lx + dir * st.u * .058, ly + st.u * .008);
            ctx.fillText(label, lx + dir * st.u * .058, ly + st.u * .008);
          }
          ctx.restore();
        }
      }
    });
    /* overall dimension line under the stage */
    ctx.save();
    const hero = items[0];
    const hx = hero ? st.x + hero.at[0] / 100 * st.width : w / 2;
    const hSize = hero ? base * (hero.size || 26) / 100 * (st.vertical ? .78 : 1.5) : st.u * .3;
    const dy = st.y + st.height * .97, dx0 = hx - hSize / 2, dx1 = hx + hSize / 2;
    ctx.strokeStyle = 'rgba(60,65,72,.45)'; ctx.lineWidth = 1;
    for (const dx of [dx0, dx1]) {
      ctx.beginPath();
      ctx.moveTo(dx, st.y + (hero ? hero.at[1] / 100 * st.height : 0) + hSize * .52);
      ctx.lineTo(dx, dy + st.u * .02); ctx.stroke();
    }
    const dp = K.easeInOut(K.cuePhase(p, .5, .35));
    ctx.strokeStyle = P.main; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(dx0, dy); ctx.lineTo(K.lerp(dx0, dx1, dp), dy); ctx.stroke();
    for (const dx of (dp >= 1 ? [dx0, dx1] : [dx0])) {
      ctx.beginPath(); ctx.moveTo(dx, dy - st.u * .018); ctx.lineTo(dx, dy + st.u * .018); ctx.stroke();
    }
    ctx.fillStyle = P.main; ctx.textAlign = 'center';
    ctx.font = `700 ${st.u * .022}px 'Courier New', monospace`;
    ctx.lineWidth = 4; ctx.strokeStyle = '#fbfbfa'; ctx.lineJoin = 'round';
    ctx.strokeText('◂ 100 ▸', hx, dy - st.u * .014);
    ctx.fillText('◂ 100 ▸', hx, dy - st.u * .014);
    ctx.restore();
    ctx.restore(); /* camera */
    K.note(ctx, st, m.note, P.main, { font: "'Courier New', monospace", weight: 700 });
  }});
})();
