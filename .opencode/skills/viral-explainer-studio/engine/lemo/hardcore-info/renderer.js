/* Line-Art Cutaway (hardcore-info): the same volumetric model traced as
   black line art on warm white paper — grey value tiers, thick ink
   edges, one accent colour for the explained path (highlighted part,
   travelling pulse, A—A section line), hatched section disc, dimension
   line, leader labels with index + name + mono spec.
   Geometry is TRUE WebGL 3D (shared/true3d.js over vendored Three.js)
   rendered as ink line-art over paper materials; this
   adapter owns the sheet: paper grid, title, spec line, note.
   Scene: styleScene.components[] (layer 0 = top) or legacy elements[]. */
(() => {
  'use strict';
  const K = window.VESKit;
  const T3 = window.VESTrue3D;
  VES.registerStyle('lemo:hardcore-info', { draw(ctx, w, h, scene, t, p) {
    if (p == null) { p = t <= 1 ? t : K.clamp(t / 6); if (t <= 1) t = p * 6; }
    t = t || 0; p = K.clamp(p);
    const st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#f6f5f0'; ctx.fillRect(0, 0, w, h);
    /* faint paper grid + registration crosses (never moves) */
    ctx.save();
    const step = st.u * .037;
    ctx.strokeStyle = 'rgba(20,20,20,.045)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = step; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,20,20,.16)';
    const cross = st.u * .008;
    ctx.beginPath();
    for (let x = step * 5; x < w; x += step * 5)
      for (let y = step * 5; y < h; y += step * 5) {
        ctx.moveTo(x - cross, y); ctx.lineTo(x + cross, y);
        ctx.moveTo(x, y - cross); ctx.lineTo(x, y + cross);
      }
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#141414'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = `800 ${st.u * .046}px Arial, sans-serif`;
    const titleLines = T3.wrapText(ctx, String(scene.title || '').toUpperCase(), st.mw * .92, 2);
    titleLines.forEach((line, i) =>
      ctx.fillText(line, st.mx, h * (st.vertical ? .068 : .078) + i * st.u * .055));
    const ruleY = h * (st.vertical ? .068 : .078) + (titleLines.length - 1) * st.u * .055 + st.u * .026;
    ctx.fillStyle = '#ff4d1a';
    ctx.fillRect(st.mx, ruleY, st.u * .085 * K.easeOut(K.cuePhase(p, 0, .35)), st.u * .008);
    ctx.fillStyle = '#5a5955';
    ctx.font = `700 ${st.u * .025}px ui-monospace, monospace`;
    ctx.fillText('SECTION A—A · SCALE 1:1 · SHEET 01', st.mx + st.u * .105, ruleY + st.u * .009);
    ctx.restore();

    T3.drawExploded(ctx, w, h, scene, t, p, 'hardcore');
    /* section line A—A with arrows, clear of the label column */
    ctx.save();
    ctx.strokeStyle = '#ff4d1a'; ctx.lineWidth = Math.max(2, st.u * .0035);
    ctx.setLineDash([st.u * .03, st.u * .014, st.u * .01, st.u * .014]);
    const ax = w * (st.vertical ? .13 : .16);
    ctx.beginPath(); ctx.moveTo(ax, h * .2); ctx.lineTo(ax, h * .8); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ff4d1a'; ctx.font = `800 ${st.u * .03}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('A', ax, h * .185); ctx.fillText('A', ax, h * .835);
    ctx.restore();

    if (m.note) {
      ctx.save();
      ctx.strokeStyle = '#141414'; ctx.lineWidth = Math.max(2, st.u * .003);
      ctx.beginPath();
      ctx.moveTo(st.mx, h * (st.vertical ? .862 : .862));
      ctx.lineTo(st.mx, h * (st.vertical ? .905 : .912));
      ctx.stroke();
      ctx.fillStyle = '#141414'; ctx.textAlign = 'left';
      ctx.font = `700 ${st.u * .029}px Arial, sans-serif`;
      ctx.fillText(m.note, st.mx + st.u * .022, h * (st.vertical ? .898 : .905), st.mw * .8);
      ctx.restore();
    }
  }});
})();
