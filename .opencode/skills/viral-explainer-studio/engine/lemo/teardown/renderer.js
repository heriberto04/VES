/* Exploded Teardown: real parts with volume separate along one diagonal
   axis over a dark graphite studio sweep, camera orbiting/pushing in,
   leader labels (accent index + name + spec) in a right column.
   Geometry is TRUE WebGL 3D (shared/true3d.js VESTrue3D over vendored
   Three.js: volumetric solids, PBR, shadows, perspective camera); this
   adapter owns the stage: background, title, note, vignette.
   Scene: styleScene.components[] (layer 0 = top) or legacy elements[]
   (each element becomes one exploded layer). t = seconds, p = beat
   progress; layers separate top-first on cues spread to ~85%. */
(() => {
  'use strict';
  const K = window.VESKit;
  const T3 = window.VESTrue3D;
  VES.registerStyle('lemo:teardown', { draw(ctx, w, h, scene, t, p) {
    if (p == null) { p = t <= 1 ? t : K.clamp(t / 6); if (t <= 1) t = p * 6; }
    t = t || 0; p = K.clamp(p);
    const st = K.stage(w, h), m = scene.lemo || {};
    const g = ctx.createRadialGradient(w * .38, h * .46, st.u * .05,
                                       w * .5, h * .52, Math.max(w, h) * .78);
    g.addColorStop(0, '#34363a'); g.addColorStop(.55, '#1c1e22'); g.addColorStop(1, '#0c0d10');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    /* warm key glow upper-left, cool rim lower-right: studio sweep */
    const key = ctx.createRadialGradient(w * .3, h * .18, 0, w * .3, h * .18, st.u * .55);
    key.addColorStop(0, 'rgba(255,214,170,.13)'); key.addColorStop(1, 'rgba(255,214,170,0)');
    ctx.fillStyle = key; ctx.fillRect(0, 0, w, h);
    const rim = ctx.createRadialGradient(w * .78, h * .82, 0, w * .78, h * .82, st.u * .6);
    rim.addColorStop(0, 'rgba(140,180,220,.10)'); rim.addColorStop(1, 'rgba(140,180,220,0)');
    ctx.fillStyle = rim; ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.fillStyle = '#f2f0e9'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = `800 ${st.u * .046}px Arial, sans-serif`;
    T3.wrapText(ctx, scene.title || '', st.mw * .92, 2)
      .forEach((line, i) => ctx.fillText(line, st.mx, h * (st.vertical ? .075 : .085) + i * st.u * .055));
    ctx.restore();

    T3.drawExploded(ctx, w, h, scene, t, p, 'teardown');

    if (m.note) {
      ctx.save();
      ctx.fillStyle = 'rgba(242,240,233,.78)'; ctx.textAlign = 'left';
      ctx.font = `600 ${st.u * .03}px Arial, sans-serif`;
      ctx.fillText(m.note, st.mx, h * (st.vertical ? .895 : .9), st.mw);
      ctx.restore();
    }
    K.vignette(ctx, w, h, .4);
  }});
})();
