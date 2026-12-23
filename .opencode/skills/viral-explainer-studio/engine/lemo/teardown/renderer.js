/* Teardown: layers separate along one vertical axis over a dark stage,
   each on a floating plate with a leader line to its part label.
   With styleScene.components[] (scene.lemo.components) each layer is a
   real schematic part from shared/semantic-components.js, exploded by
   `layer`; without components the legacy authored-elements path runs.
   Timing: draw(ctx,w,h,scene,t,p) — t seconds (idle/cycles), p beat
   progress 0..1 (reveals spread to ~85%, labels at their cue). */
(() => {
  'use strict';
  const K = window.VESKit;
  const S = window.VESSemantic;
  const P = { main: '#e8e6df', accent: '#e4572e', soft: '#8fb8c9' };
  const SEMANTIC = {
    ink: '#e8e6df', fill: '#4a5058', soft: '#8fb8c9', accent: '#e4572e',
    paper: '#20232a', metal: '#8a929c', dark: '#2b2f36',
    label: '#f2f0e9', leader: 'rgba(232,230,223,.55)', halo: 'rgba(12,13,16,.85)',
  };
  VES.registerStyle('lemo:teardown', { draw(ctx, w, h, scene, t, p) {
    /* legacy harnesses pass progress as t (<=1) with no p */
    if (p == null) { p = t <= 1 ? t : K.clamp(t / 6); if (t <= 1) t = p * 6; }
    t = t || 0; p = K.clamp(p);
    const st = K.stage(w, h), m = scene.lemo || {};
    const g = ctx.createRadialGradient(w * .42, st.y + st.height * .5, st.u * .05,
                                       w * .5, h * .5, Math.max(w, h) * .75);
    g.addColorStop(0, '#2a2d33'); g.addColorStop(1, '#0c0d10');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    K.title(ctx, st, scene.title, '#f2f0e9', { weight: 800 });
    const components = S && S.extract(scene);
    if (components) {
      ctx.save();
      K.applyCamera(ctx, K.cameraDrift(t, p, 1), w / 2, st.y + st.height / 2, st.u);
      S.drawComponents(ctx, components,
        { st, t, progress: p, cues: m.cues, variant: 'teardown', palette: SEMANTIC });
      ctx.restore();
      K.note(ctx, st, m.note, '#b9bcc4');
      K.vignette(ctx, w, h, .45);
      return;
    }
    const items = [...(m.elements || [])].sort((a, b) => a.at[1] - b.at[1]);
    const n = Math.max(items.length, 1);
    const axisX = st.x + st.width * (st.vertical ? .34 : .37);
    const cy = st.y + st.height * .5;
    const explode = K.easeInOut(K.cuePhase(p, .02, .8));
    const spread = st.height * (st.vertical ? .66 : .84);
    /* central axis with tick marks */
    ctx.save();
    ctx.strokeStyle = 'rgba(232,230,223,.35)'; ctx.lineWidth = 1;
    ctx.setLineDash([st.u * .012, st.u * .012]);
    ctx.lineDashOffset = -t * st.u * .02;
    ctx.beginPath(); ctx.moveTo(axisX, cy - spread / 2 - st.u * .04);
    ctx.lineTo(axisX, cy + spread / 2 + st.u * .04); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    const base = Math.min(st.width, st.height);
    ctx.save();
    K.applyCamera(ctx, K.cameraDrift(t, p, 1), w / 2, st.y + st.height / 2, st.u);
    items.forEach((item, i) => {
      /* compress late cues so the last layer + label finish in-beat */
      const cue = S && S.compressCue ? S.compressCue(K.resolveCue(item, i, m))
                                     : K.resolveCue(item, i, m);
      const raw = cue != null ? K.cuePhase(p, cue, .16)
                              : K.spreadStagger(p, i, n);
      /* hero present from p≈0; the stack explodes from it */
      const ph = Math.max(K.easeOut(K.clamp(raw * 1.5)), i === 0 ? .82 : 0);
      if (ph <= 0) return;
      const itemExplode = K.easeInOut(raw);
      const slot = n === 1 ? 0 : (i / (n - 1) - .5);
      const labelX = st.x + st.width * (st.vertical ? .7 : .64);
      /* plate right vertex must stay left of the label column */
      const maxPw = (labelX - st.u * .07 - axisX) / .66;
      const size = Math.min(base * (item.size || 26) / 100 * (st.vertical ? 1.05 : 1.7),
        spread / Math.max(n - 1, 1) * .95, st.height * .38,
        maxPw / (st.vertical ? 1.9 : 2.1));
      const gap = spread / Math.max(n - 1, 1);
      const minFactor = n > 1 ? Math.min(1, size * 1.12 / gap) : 1;
      const idleY = ph > .4 ? Math.sin(t * 1.05 + i * 1.9) * st.u * .0045 * ph : 0;
      const y = cy + slot * spread *
        Math.max(0.18 + 0.82 * Math.max(explode * .55, itemExplode), minFactor) + idleY;
      const pw = size * (st.vertical ? 1.9 : 2.1), phh = size * .52;
      /* floating plate: iso-ish parallelogram with thickness */
      ctx.save(); ctx.globalAlpha = ph;
      const skew = pw * .16;
      const plate = (dy, col) => {
        ctx.fillStyle = col; ctx.beginPath();
        ctx.moveTo(axisX - pw / 2 + skew, y + size * .34 + dy);
        ctx.lineTo(axisX + pw / 2 + skew, y + size * .34 + dy);
        ctx.lineTo(axisX + pw / 2 - skew, y + size * .34 + phh * .55 + dy);
        ctx.lineTo(axisX - pw / 2 - skew, y + size * .34 + phh * .55 + dy);
        ctx.closePath(); ctx.fill();
      };
      plate(st.u * .016, '#3a3e46');
      plate(0, '#565c66');
      ctx.strokeStyle = 'rgba(232,230,223,.4)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(axisX - pw / 2 + skew, y + size * .34);
      ctx.lineTo(axisX + pw / 2 + skew, y + size * .34);
      ctx.lineTo(axisX + pw / 2 - skew, y + size * .34 + phh * .55);
      ctx.lineTo(axisX - pw / 2 - skew, y + size * .34 + phh * .55);
      ctx.closePath(); ctx.stroke();
      /* screw dots on plate corners */
      ctx.fillStyle = 'rgba(232,230,223,.7)';
      for (const dx of [-.42, .42]) {
        ctx.beginPath();
        ctx.arc(axisX + dx * pw, y + size * .34 + phh * .27, st.u * .006, 0, Math.PI * 2);
        ctx.fill();
      }
      /* contact shadow where the part meets its plate */
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath();
      ctx.ellipse(axisX, y + size * .4, size * .34, size * .06, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      /* glyph bottom rests on the plate's top face, never pierces it */
      K.element(ctx, item.kind, axisX, y - size * .1, size, P[item.tone] || P.main, { alpha: ph });
      /* leader line to label on the right */
      if (item.label) {
        /* leader starts on the plate's right vertex, label on that line */
        const lx = labelX;
        const ly = y + size * .34;
        const lp = K.easeOut(K.cuePhase(p, (cue != null ? cue : K.slotStart(i, n)) + .02, .09));
        if (lp > 0) {
          ctx.save(); ctx.globalAlpha = lp;
          ctx.strokeStyle = 'rgba(232,230,223,.55)'; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(axisX + pw / 2 + skew, ly);
          ctx.lineTo(K.lerp(axisX + pw / 2 + skew, lx - st.u * .02, lp), ly);
          ctx.stroke();
          ctx.fillStyle = P.accent;
          ctx.beginPath(); ctx.arc(axisX + pw / 2 + skew, ly, st.u * .008, 0, Math.PI * 2); ctx.fill();
          if (lp > .7) {
            ctx.fillStyle = '#f2f0e9'; ctx.textAlign = 'left';
            ctx.font = `700 ${st.u * .027}px Arial, sans-serif`;
            ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(12,13,16,.85)'; ctx.lineJoin = 'round';
            ctx.strokeText(item.label, lx, ly + st.u * .009);
            ctx.fillText(item.label, lx, ly + st.u * .009);
            ctx.fillStyle = 'rgba(232,230,223,.5)';
            ctx.font = `600 ${st.u * .02}px Arial, sans-serif`;
            ctx.fillText('LAYER ' + String(i + 1).padStart(2, '0'), lx, ly + st.u * .038);
          }
          ctx.restore();
        }
      }
    });
    ctx.restore();
    K.note(ctx, st, m.note, '#b9bcc4');
    K.vignette(ctx, w, h, .45);
  }});
})();
