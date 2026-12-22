/* Hard-cut character inserts against flat symbolic architecture. */
(() => {
  const red = '#d4162b', black = '#0a0a0c', white = '#f2efe8';
  const {get, place} = VES.localArtwork;

  function architecture(ctx, x, w, h, shot, tick) {
    ctx.fillStyle = '#202023';
    ctx.fillRect(x, 0, w, h);
    for (let i = 7; i >= 0; i--) {
      const depth = .18 + i * .115 + tick * .014;
      ctx.fillStyle = i === 4 ? red : i % 2 ? white : '#888580';
      if (shot === 'stairs') {
        ctx.fillRect(x + w * (1 - depth) / 2, h * (.25 + i * .086), w * depth, h * .035);
      } else {
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = w * .025 * depth;
        ctx.strokeRect(x + w * (1 - depth) / 2, h * (1 - depth) / 2, w * depth, h * depth);
      }
    }
  }

  VES.registerStyle('lemo:text-flash-cuts', {draw(ctx, w, h, scene, t) {
    const {character, shot, flash, flashFrames, line} = scene.lemo;
    const u = Math.min(w,h);
    const portrait = h > w;
    const rail = w * (portrait ? .24 : .28);
    const tick = Math.floor(t * 2.5) % 3;
    ctx.fillStyle = black;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rail, 0, w - rail, h);
    ctx.clip();
    if (shot !== 'fragment') architecture(ctx, rail, w - rail, h, shot, tick);
    const characterArt = get(character);
    const zoom = 1 + tick * .09;
    if (shot === 'fragment') {
      place(ctx, characterArt, rail - w * .22, -h * .28, w * 1.32, h * 1.3, true);
    } else {
      place(ctx, characterArt, rail + (w - rail) * .05, h * (.17 - tick * .009),
        (w - rail) * .92 * zoom, h * .69 * zoom);
    }
    ctx.restore();
    ctx.fillStyle = red;
    ctx.fillRect(0, 0, rail, h);
    ctx.fillStyle = white;
    const words = line.split(/\s+/);
    const step = Math.min(u * .067, h * .46 / words.length);
    ctx.font = `900 ${step * .81}px Georgia, serif`;
    let y = h * .21;
    for (const word of words) {
      ctx.fillText(word, rail * .12, y, rail * .76);
      y += step;
    }
    const fps = window.__CFG__?.fps || 30;
    if (Math.floor(t * fps + .001) < flashFrames) {
      ctx.fillStyle = red;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = black;
      ctx.font = `900 ${u * .30}px Georgia, serif`;
      ctx.fillText(flash.toUpperCase(), -u * .028, h * (portrait ? .44 : .57), w * 1.04);
    }
  }});
})();
