/* Assembly-Line Diagram: a process as a TRUE WebGL 3D factory line
   (shared/true3d.js VESTrue3D over vendored Three.js): perspective
   conveyor with turning rollers, volumetric station machines (press,
   robot arm, scanner arch, packer), workers, colour-coded pipes
   overhead, and a crate that rides the belt gaining a part at every
   station. Never flat front elevation. This adapter owns the sheet:
   paper, title sign, work-ticket note. Scene: lemo.elements[]
   (stations left to right) or components[] labels.
   t = seconds, p = beat progress. */
(() => {
  'use strict';
  const K = window.VESKit;
  const T3 = window.VESTrue3D;
  const P = { paper: '#f2ece0', ink: '#1d2030', wall: '#fbf7ee',
              red: '#e04a2f' };
  VES.registerStyle('lemo:assembly-line-diagram', { draw(ctx, w, h, scene, t, progress) {
    const bp = progress == null
      ? K.clamp(t / Math.max(1, scene.durationSec || 6)) : K.clamp(progress);
    t = t || 0;
    const st = K.stage(w, h), m = scene.lemo || {}, u = st.u;
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#f7f1e3'); bg.addColorStop(.72, P.paper);
    bg.addColorStop(1, '#e3d9c6');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.globalAlpha = .5;
    const rand = K.rng(7);
    ctx.fillStyle = 'rgba(29,32,48,.05)';
    for (let i = 0; i < 220; i++) ctx.fillRect(rand() * w, rand() * h, 2, 1.4);
    ctx.restore();

    T3.drawAssembly(ctx, w, h, scene, t, bp);

    /* title sign hung over the infeed */
    ctx.save();
    ctx.font = `900 ${u * .05}px "Arial Narrow", Arial, sans-serif`;
    const titleLines = T3.wrapText(ctx, String(scene.title || '').toUpperCase(), w * .62, 2);
    const signW = Math.min(w * .7,
      Math.max(...titleLines.map(l => ctx.measureText(l).width), 0) + u * .07);
    const signH = titleLines.length * u * .058 + u * .04;
    const signX = w * .045, signY = h * (st.vertical ? .14 : .035);
    ctx.strokeStyle = P.ink; ctx.lineWidth = Math.max(2, u * .004);
    for (const fx of [.08, .92]) {
      ctx.beginPath();
      ctx.moveTo(signX + signW * fx, signY);
      ctx.lineTo(signX + signW * fx, signY - h * .02);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(29,32,48,.18)';
    ctx.fillRect(signX + u * .012, signY + u * .012, signW, signH);
    ctx.fillStyle = P.wall; ctx.fillRect(signX, signY, signW, signH);
    ctx.strokeRect(signX, signY, signW, signH);
    ctx.strokeStyle = P.red; ctx.lineWidth = Math.max(1.6, u * .003);
    ctx.strokeRect(signX + u * .01, signY + u * .01, signW - u * .02, signH - u * .02);
    ctx.fillStyle = P.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    titleLines.forEach((line, i) =>
      ctx.fillText(line, signX + u * .035, signY + u * .062 + i * u * .058));
    ctx.restore();

    if (m.note) {
      ctx.save();
      ctx.font = `800 ${u * .028}px Arial, sans-serif`;
      const nw = Math.min(w * .8, ctx.measureText(m.note).width + u * .07);
      const ny = st.noteY - u * .03;
      ctx.fillStyle = 'rgba(29,32,48,.18)';
      ctx.fillRect(w * .045 + u * .008, ny + u * .008, nw, u * .058);
      ctx.fillStyle = P.wall; ctx.fillRect(w * .045, ny, nw, u * .058);
      ctx.strokeStyle = P.ink; ctx.lineWidth = Math.max(1.8, u * .0034);
      ctx.strokeRect(w * .045, ny, nw, u * .058);
      ctx.fillStyle = P.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(m.note, w * .045 + u * .035, ny + u * .031, nw - u * .05);
      ctx.restore();
    }
  }});
})();
