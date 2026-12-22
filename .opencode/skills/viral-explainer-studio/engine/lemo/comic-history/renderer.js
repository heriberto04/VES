/* A paper-map panel with credited artwork and 12 fps cutout acting. */
(() => {
  const {get, place} = VES.localArtwork;
  const paper = '#f1e8d2', ink = '#2b2219';
  const grain = document.createElement('canvas');
  grain.width = grain.height = 128;
  const paint = grain.getContext('2d');
  for (let i = 0; i < 720; i++) {
    paint.fillStyle = i % 2 ? 'rgba(76,48,29,.13)' : 'rgba(255,253,229,.23)';
    paint.fillRect(i * 53 % 127, i * i * 79 % 127, i % 6 + 1, 1);
  }

  VES.registerStyle('lemo:comic-history', {draw(ctx, w, h, scene, t, progress) {
    const model = scene.lemo, portrait = h > w;
    const u = Math.min(w,h);
    const margin = u * .047;
    /* panel leaves room for the caption strip below it in both
       orientations (portrait caption used to land inside the panel) */
    const top = h * (portrait ? .05 : .055);
    const panelH = h * (portrait ? .655 : .67);
    const panelW = w - 2 * margin;
    ctx.fillStyle = '#796755';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = paper;
    ctx.fillRect(margin * .45, margin * .55, w - margin * .9, h - margin * 1.1);
    ctx.fillStyle = ctx.createPattern(grain, 'repeat');
    ctx.fillRect(margin * .45, margin * .55, w - margin * .9, h - margin * 1.1);
    ctx.fillStyle = '#b6c7c6';
    ctx.fillRect(margin, top, panelW, panelH);
    ctx.save();
    ctx.beginPath();
    ctx.rect(margin, top, panelW, panelH);
    ctx.clip();
    const map = get(model.map);
    const scale = Math.max(panelW / map.width, panelH / map.height);
    const mapW = map.width * scale, mapH = map.height * scale;
    const mapX = margin + (panelW - mapW) / 2, mapY = top + (panelH - mapH) / 2;
    if (model.tone === 'quiet') ctx.filter = 'saturate(.58) brightness(.91)';
    ctx.drawImage(map, mapX, mapY, mapW, mapH);
    ctx.filter = 'none';
    if (model.patch && progress > .34) {
      const fall = Math.max(0, 1 - (progress - .34) * 11);
      ctx.save();
      ctx.translate(fall * u * .12, -fall * u * .16);
      ctx.beginPath();
      for (const [x, y] of model.patch) ctx.lineTo(mapX + x * mapW, mapY + y * mapH);
      ctx.closePath();
      ctx.shadowColor = '#31251d99';
      ctx.shadowBlur = u * (.008 + fall * .026);
      ctx.shadowOffsetY = u * (.005 + fall * .034);
      ctx.fillStyle = model.tone === 'quiet' ? '#9c7e72' : '#ce916c';
      ctx.strokeStyle = paper;
      ctx.lineWidth = u * .009;
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(43,34,25,.55)';
      ctx.lineWidth = u * .0035;
      ctx.setLineDash([u * .014, u * .01]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    for (const [i, id] of model.puppets.entries()) {
      const stepped = Math.floor(t * 12) / 12;
      const entry = Math.min(1, Math.max(0, (stepped - i * .13) * 3));
      const hop = model.tone === 'playful' ? Math.sin(entry * Math.PI) * u * .05 : 0;
      const x = panelW * (model.puppets.length === 1 ? .48 : i ? .69 : .27);
      /* puppet box sized to the panel; feet planted on a ground line
         inside the panel instead of clipping through its bottom edge */
      const size = Math.min(u * .52, panelH * .8);
      const groundY = top + panelH * .95;
      ctx.save();
      ctx.translate(x + margin + (i ? 1 : -1) * (1 - entry) * panelW * .3,
                    groundY - hop);
      ctx.rotate((i ? .1 : -.1) * (1 - entry));
      ctx.shadowColor = '#382618aa';
      ctx.shadowBlur = u * .014;
      ctx.shadowOffsetY = u * .011;
      /* box height = contained art height, so feet land on the ground
         line whatever the cutout's aspect */
      const art = get(id);
      const drawnH = art.height * Math.min(size / art.width, size / art.height);
      const drawnW = art.width * Math.min(size / art.width, size / art.height);
      /* contact shadow on the ground line, shrinking with the hop */
      ctx.save();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = 'rgba(43,34,25,.28)';
      ctx.beginPath();
      ctx.ellipse(0, u * .012 + hop, drawnW * .42 * (1 - hop / (u * .3)), u * .014, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      /* white cutout edge: silhouette pass offset around the art */
      ctx.save();
      ctx.shadowColor = 'transparent';
      ctx.filter = 'brightness(0) invert(1)';
      const edge = Math.max(1.5, u * .004);
      for (const [ox, oy] of [[-edge, 0], [edge, 0], [0, -edge], [0, edge]])
        place(ctx, art, -size / 2 + ox, -drawnH + oy, size, drawnH);
      ctx.restore();
      place(ctx, art, -size / 2, -drawnH, size, drawnH);
      ctx.restore();
    }
    ctx.restore();
    ctx.strokeStyle = ink;
    ctx.lineWidth = u * .007;
    ctx.strokeRect(margin, top, panelW, panelH);
    /* shrink type to fit its strip; never squeeze it horizontally */
    const fitFont = (text, maxW) => {
      let fs = u * .037;
      ctx.font = `700 ${fs}px Georgia, serif`;
      while (ctx.measureText(text).width > maxW && fs > u * .018) {
        fs *= .94;
        ctx.font = `700 ${fs}px Georgia, serif`;
      }
      return fs;
    };
    fitFont(model.date, panelW * .5);
    const dateWidth = ctx.measureText(model.date).width + u * .042;
    ctx.fillStyle = paper;
    ctx.fillRect(margin * 1.25, top + u * .018, dateWidth, u * .062);
    ctx.strokeStyle = ink; ctx.lineWidth = u * .004;
    ctx.strokeRect(margin * 1.25, top + u * .018, dateWidth, u * .062);
    ctx.fillStyle = ink;
    ctx.fillText(model.date, margin * 1.25 + u * .021, top + u * .060);
    ctx.save();
    ctx.fillStyle = 'rgba(232,214,160,.75)';
    for (const [tx, ty, rot] of [[margin, top, -.6], [margin + panelW, top, .6]]) {
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(rot);
      ctx.fillRect(-u * .055, -u * .016, u * .11, u * .032);
      ctx.restore();
    }
    ctx.restore();
    const captionY = top + panelH + u * .035;
    ctx.fillStyle = '#f5e9c4';
    ctx.fillRect(margin * 1.5, captionY, w - margin * 3, u * .066);
    ctx.strokeRect(margin * 1.5, captionY, w - margin * 3, u * .066);
    ctx.fillStyle = ink;
    fitFont(model.line, w - margin * 3.8);
    ctx.fillText(model.line, margin * 1.9, captionY + u * .045);
  }});
})();
