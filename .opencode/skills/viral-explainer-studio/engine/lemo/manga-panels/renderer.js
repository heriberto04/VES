/* Manga print treatment and right-to-left panel timing. */
(() => {
  const paper = '#f3f0e8', ink = '#121212';
  const {get, place} = VES.localArtwork;
  const screened = new WeakMap();

  function print(image) {
    if (screened.has(image)) return screened.get(image);
    const canvas = document.createElement('canvas');
    const ratio = Math.min(1, 900 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const rgba = pixels.data;
    for (let y = 0, i = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++, i += 4) {
        const [r, g, b] = [rgba[i], rgba[i + 1], rgba[i + 2]];
        const isRed = r > 130 && r - Math.max(g, b) > 55;
        const luma = (r * .2126 + g * .7152 + b * .0722) / 255;
        const u = ((x + y) * .7071 % 6) - 3;
        const v = (((x - y) * .7071 % 6 + 6) % 6) - 3;
        const dot = u * u + v * v < 10 * (1 - luma);
        const dark = luma < .21 || (luma < .82 && dot);
        const c = isRed ? [240, 60, 30] : dark ? [18, 18, 18] : [243, 240, 232];
        rgba[i] = c[0];
        rgba[i + 1] = c[1];
        rgba[i + 2] = c[2];
      }
    }
    ctx.putImageData(pixels, 0, 0);
    screened.set(image, canvas);
    return canvas;
  }

  VES.registerStyle('lemo:manga-panels', {draw(ctx, w, h, scene, t, progress) {
    const {panels, line, impact} = scene.lemo;
    const u = Math.min(w,h), portrait = h > w;
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);
    const margin = u * .05, gap = u * .026;
    const panelW = (w - 2 * margin - (portrait ? 0 : (panels.length - 1) * gap)) / (portrait ? 1 : panels.length);
    const panelH = (h * .66 - (portrait ? (panels.length - 1) * gap : 0)) / (portrait ? panels.length : 1);
    for (const [i, id] of panels.entries()) {
      const reveal = Math.min(1, Math.max(0, (progress - i * .19) * 9));
      const x = portrait ? margin : w - margin - panelW - i * (panelW + gap);
      const y = h * .063 + (portrait ? i * (panelH + gap) : 0);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + u * .022, y);
      ctx.lineTo(x + panelW, y);
      ctx.lineTo(x + panelW - u * .018, y + panelH);
      ctx.lineTo(x, y + panelH);
      ctx.closePath();
      ctx.strokeStyle = ink;
      ctx.lineWidth = u * .009;
      ctx.setLineDash(reveal ? [] : [u * .018, u * .012]);
      ctx.stroke();
      ctx.clip();
      ctx.beginPath();
      ctx.rect(x + panelW * (1 - reveal), y, panelW * reveal, panelH);
      ctx.clip();
      place(ctx, print(get(id)), x - u * .055 * (1 - reveal), y, panelW + u * .055, panelH, true);
      ctx.restore();
    }
    ctx.font = `800 ${u * .036}px Georgia, serif`;
    const boxW = Math.min(w - 2 * margin, ctx.measureText(line).width + u * .075);
    const boxX = w - margin - boxW, boxY = h * (portrait ? .69 : .73);
    ctx.fillStyle = ink;
    ctx.fillRect(boxX + u * .007, boxY + u * .007, boxW, u * .069);
    ctx.fillStyle = paper;
    ctx.fillRect(boxX, boxY, boxW, u * .069);
    ctx.strokeStyle = ink;
    ctx.lineWidth = u * .004;
    ctx.strokeRect(boxX, boxY, boxW, u * .069);
    ctx.fillStyle = ink;
    ctx.fillText(line, boxX + u * .024, boxY + u * .048, boxW - u * .049);
    if (impact && t > .13 && progress < .7) {
      ctx.save();
      ctx.translate(w * .12, h * .52);
      ctx.rotate(-.12);
      ctx.font = `900 ${u * .11}px sans-serif`;
      ctx.lineWidth = u * .015;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = paper;
      const letters = [...impact].slice(0, Math.max(1, Math.floor((t - .08) / .05))).join('');
      ctx.strokeText(letters, 0, 0, w * .42);
      ctx.fillStyle = ink;
      ctx.fillText(letters, 0, 0, w * .42);
      ctx.restore();
    }
  }});
})();
