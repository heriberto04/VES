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
        const dot = u * u + v * v < 7.5 * (1 - luma);
        const dark = luma < .2 || (luma < .78 && dot);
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
    const panelTop = h * .045;
    const panelH = (h * (portrait ? .685 : .7) - (portrait ? (panels.length - 1) * gap : 0)) / (portrait ? panels.length : 1);
    const panelsBottom = panelTop + (portrait ? panels.length * panelH + (panels.length - 1) * gap : panelH);
    for (const [i, id] of panels.entries()) {
      const reveal = Math.min(1, Math.max(0, (progress - i * .19) * 9));
      const x = portrait ? margin : w - margin - panelW - i * (panelW + gap);
      const y = panelTop + (portrait ? i * (panelH + gap) : 0);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + u * .02, y);
      ctx.lineTo(x + panelW, y);
      ctx.lineTo(x + panelW - u * .02, y + panelH);
      ctx.lineTo(x, y + panelH);
      ctx.closePath();
      ctx.strokeStyle = ink;
      ctx.lineWidth = u * .009;
      ctx.setLineDash(reveal ? [] : [u * .018, u * .012]);
      ctx.stroke();
      ctx.clip();
      ctx.fillStyle = '#e9e4d6'; /* blank toned panel waiting its turn */
      ctx.fillRect(x, y, panelW, panelH);
      ctx.beginPath();
      ctx.rect(x + panelW * (1 - reveal), y, panelW * reveal, panelH);
      ctx.clip();
      /* cover-crop anchored to the top of the art so heads/faces are
         never decapitated by a wide, short panel */
      const art = print(get(id));
      const scale = Math.max(panelW / art.width, panelH / art.height);
      const dw = art.width * scale, dh = art.height * scale;
      const slide = u * .04 * (1 - reveal);
      ctx.drawImage(art, x + (panelW - dw) / 2 + slide, y, dw, dh);
      ctx.restore();
    }
    let capSize = u * .036;
    ctx.font = `800 ${capSize}px Georgia, serif`;
    const maxBoxW = w - 2 * margin;
    while (ctx.measureText(line).width + u * .075 > maxBoxW && capSize > u * .024) {
      capSize *= .94;
      ctx.font = `800 ${capSize}px Georgia, serif`;
    }
    const words = String(line).split(' ');
    const capLines = [''];
    for (const word of words) {
      const test = capLines[capLines.length - 1] ? capLines[capLines.length - 1] + ' ' + word : word;
      if (ctx.measureText(test).width > maxBoxW - u * .06 && capLines.length < 2) capLines.push(word);
      else capLines[capLines.length - 1] = test;
    }
    const boxW = Math.min(maxBoxW,
      Math.max(...capLines.map(l => ctx.measureText(l).width)) + u * .07);
    const boxH = capLines.length * capSize * 1.35 + u * .028;
    const boxX = w - margin - boxW, boxY = panelsBottom + h * .022;
    ctx.fillStyle = ink;
    ctx.fillRect(boxX + u * .007, boxY + u * .007, boxW, boxH);
    ctx.fillStyle = paper;
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = ink;
    ctx.lineWidth = u * .004;
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = ink;
    capLines.forEach((l, i) =>
      ctx.fillText(l, boxX + u * .028, boxY + u * .02 + capSize * (i * 1.35 + .95)));
    if (impact && t > .13 && progress < .7) {
      ctx.save();
      ctx.translate(margin + u * .02, panelsBottom - u * .035);
      ctx.rotate(-.1);
      let impactSize = u * .105;
      ctx.font = `900 ${impactSize}px sans-serif`;
      while (ctx.measureText(impact).width > w * .52 && impactSize > u * .04) {
        impactSize *= .92;
        ctx.font = `900 ${impactSize}px sans-serif`;
      }
      ctx.lineWidth = impactSize * .16;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = paper;
      const letters = [...impact].slice(0, Math.max(1, Math.floor((t - .08) / .05))).join('');
      ctx.strokeText(letters, 0, 0);
      ctx.fillStyle = ink;
      ctx.fillText(letters, 0, 0);
      ctx.restore();
    }
  }});
})();
