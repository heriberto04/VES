/* Hard-cut character inserts against flat symbolic architecture. */
(() => {
  const red = '#d4162b', black = '#0a0a0c', white = '#f2efe8';
  const {get, place} = VES.localArtwork;

  function architecture(ctx, x, w, h, shot, tick) {
    ctx.fillStyle = '#202023';
    ctx.fillRect(x, 0, w, h);
    const u = Math.min(w, h);
    for (let i = 7; i >= 0; i--) {
      const depth = .18 + i * .115 + tick * .014;
      ctx.fillStyle = i === 4 ? red : i % 2 ? white : '#888580';
      if (shot === 'stairs') {
        /* stacked steps: each tread sits directly on the one below,
           widths growing toward the viewer, no floating bars */
        const stepH = h * .082;
        const top = h * .24 + i * stepH;
        ctx.fillRect(x + w * (1 - depth) / 2, top, w * depth, stepH);
        /* riser shadow under each tread edge */
        ctx.fillStyle = 'rgba(10,10,12,.45)';
        ctx.fillRect(x + w * (1 - depth) / 2, top + stepH * .78, w * depth, stepH * .22);
      } else {
        /* corridor frames inset by equal pixels on every side, so the
           tunnel spacing is uniform in both orientations */
        const inset = (1 - depth) * u * .5;
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = u * .028 * depth;
        ctx.strokeRect(x + inset, inset, w - inset * 2, h - inset * 2);
      }
    }
  }

  VES.registerStyle('lemo:text-flash-cuts', {draw(ctx, w, h, scene, t) {
    const {character, shot, flash, flashFrames, line} = scene.lemo;
    const u = Math.min(w,h);
    const portrait = h > w;
    /* rail width follows the short side, same proportion both ways */
    const rail = u * .24;
    const tick = Math.floor(t * 2.5) % 3;
    ctx.fillStyle = black;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rail, 0, w - rail, h);
    ctx.clip();
    if (shot !== 'fragment') architecture(ctx, rail, w - rail, h, shot, tick);
    const characterArt = get(character);
    if (!characterArt) {
      /* missing local art must never crash the frame: hold the
         architecture and the rail type on their own */
      ctx.fillStyle = red; ctx.fillRect(0, 0, rail, h);
      ctx.fillStyle = white; ctx.font = `900 ${u * .05}px Georgia, serif`;
      line.split(/\s+/).forEach((word, i) => ctx.fillText(word, rail * .12, h * .21 + i * u * .067));
      return;
    }
    const zoom = 1 + tick * .09;
    if (shot === 'fragment') {
      place(ctx, characterArt, rail - w * .22, -h * .28, w * 1.32, h * 1.3, true);
    } else {
      /* zoom cuts grow from the feet: the ground line never moves.
         Box height is the contained art height so feet land on it. */
      const groundY = h * (shot === 'stairs' ? .898 : .93);
      const boxW = (w - rail) * .92 * zoom;
      const boxH = h * .72 * zoom;
      const drawnH = characterArt.height
        * Math.min(boxW / characterArt.width, boxH / characterArt.height);
      ctx.fillStyle = 'rgba(10,10,12,.35)';
      ctx.beginPath();
      ctx.ellipse(rail + (w - rail) / 2, groundY + h * .006,
        boxW * .3, h * .016, 0, 0, Math.PI * 2);
      ctx.fill();
      place(ctx, characterArt, rail + (w - rail - boxW) / 2,
            groundY - drawnH, boxW, drawnH);
    }
    ctx.restore();
    ctx.fillStyle = red;
    ctx.fillRect(0, 0, rail, h);
    ctx.fillStyle = white;
    const words = line.split(/\s+/);
    const step = Math.min(u * .067, h * .46 / words.length);
    /* shrink the type to the rail; never squeeze words horizontally */
    let fontSize = step * .81;
    ctx.font = `900 ${fontSize}px Georgia, serif`;
    const longest = Math.max(...words.map(word => ctx.measureText(word).width));
    if (longest > rail * .78) {
      fontSize *= rail * .78 / longest;
      ctx.font = `900 ${fontSize}px Georgia, serif`;
    }
    /* rail type vertically centred on the frame, flash word underlined */
    let y = Math.max(h * .14, h / 2 - step * (words.length - 1) / 2);
    for (const word of words) {
      ctx.fillText(word, rail * .12, y);
      if (word.toUpperCase() === String(flash).toUpperCase()) {
        ctx.fillRect(rail * .12, y + fontSize * .14,
          Math.min(ctx.measureText(word).width, rail * .78), Math.max(2, u * .006));
      }
      y += step;
    }
    const fps = window.__CFG__?.fps || 24;
    if (Math.floor(t * fps + .001) < flashFrames) {
      ctx.fillStyle = red;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = black;
      let flashSize = u * .30;
      ctx.font = `900 ${flashSize}px Georgia, serif`;
      const flashText = flash.toUpperCase();
      const flashW = ctx.measureText(flashText).width;
      if (flashW > w * 1.02) {
        flashSize *= w * 1.02 / flashW;
        ctx.font = `900 ${flashSize}px Georgia, serif`;
      }
      ctx.fillText(flashText, Math.max(-u * .028, (w - flashW) / 2), h * (portrait ? .44 : .57));
    }
  }});
})();
