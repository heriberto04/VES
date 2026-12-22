/* Caption-led evidence edit. Media is supplied by the offline render host. */
(() => {
  function linesFor(ctx, text, width) {
    const lines = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    return [...lines, line];
  }

  VES.registerStyle('lemo:caption-news', {draw(ctx, w, h, scene, t, progress) {
    const portrait = h > w;
    const unit = Math.min(w, h);
    const model = scene.lemo;
    const {element, credit, moving} = window.__VES_EVIDENCE__;
    const mw = element.naturalWidth;
    const mh = element.naturalHeight;
    ctx.fillStyle = '#17202a';
    ctx.fillRect(0, 0, w, h);
    const documentView = Boolean(model.highlight);
    const margin = w * .07;
    /* document view: the evidence fills the caption column (same left edge
       and width as the text) so document and caption read as one block,
       instead of a small centered image floating over empty frame */
    const scale = documentView
      ? Math.min((w - 2 * margin) / mw, h * .5 / mh)
      : Math.max(w / mw, h / mh) * (moving ? 1 : 1 + .07 * progress);
    const left = documentView ? margin : (w - mw * scale) / 2;
    const top = documentView ? h * (portrait ? .15 : .13)
                             : (h - mh * scale) * .5;
    const docBottom = top + mh * scale;
    if (!documentView) {
      ctx.drawImage(element, left, top, mw * scale, mh * scale);
      /* top shade so the source chip reads over bright sky/footage */
      const shade = ctx.createLinearGradient(0, 0, 0, h * .2);
      shade.addColorStop(0, 'rgba(9,14,21,.42)');
      shade.addColorStop(1, 'rgba(9,14,21,0)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h * .2);
      const fade = ctx.createLinearGradient(0, h * .38, 0, h);
      fade.addColorStop(0, 'rgba(9,14,21,0)');
      fade.addColorStop(.58, 'rgba(9,14,21,.79)');
      fade.addColorStop(1, '#090e15');
      ctx.fillStyle = fade;
      ctx.fillRect(0, h * .42, w, h * .58);
    } else {
      /* paper shadow + edge so the document separates from the ground */
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.55)';
      ctx.shadowBlur = unit * .03;
      ctx.shadowOffsetY = unit * .012;
      ctx.fillStyle = '#f4f1e8';
      ctx.fillRect(left - unit * .008, top - unit * .008,
                   mw * scale + unit * .016, mh * scale + unit * .016);
      ctx.restore();
      ctx.drawImage(element, left, top, mw * scale, mh * scale);
      /* highlight after (never under) any shading, so the box stays legible */
      const [x, y, bw, bh] = model.highlight;
      ctx.fillStyle = 'rgba(255,224,82,.28)';
      ctx.fillRect(left + mw * scale * x, top + mh * scale * y,
                   mw * scale * bw, mh * scale * bh);
      ctx.strokeStyle = '#ffe052';
      ctx.lineWidth = Math.max(2.5, unit * .007);
      ctx.strokeRect(left + mw * scale * x, top + mh * scale * y,
                     mw * scale * bw, mh * scale * bh);
    }
    const available = w - 2 * margin;
    let size = unit * (portrait ? .073 : documentView ? .08 : .095);
    ctx.textBaseline = 'alphabetic';
    ctx.font = `800 ${size}px sans-serif`;
    let lines = linesFor(ctx, model.caption, available);
    while ((lines.length > 3 || lines.some(line => ctx.measureText(line).width > available)) && size > unit * .02) {
      size *= .92;
      ctx.font = `800 ${size}px sans-serif`;
      lines = linesFor(ctx, model.caption, available);
    }
    const defaultBaseline = h * (window.__CFG__?.burnSubtitles ? (portrait ? .68 : .75) : (portrait ? .77 : .84));
    /* in document view the caption hangs directly under the evidence */
    const baseline = documentView
      ? Math.min(defaultBaseline,
                 docBottom + unit * .08 + size * .85 + (lines.length - 1) * size * 1.1)
      : defaultBaseline;
    const first = baseline - (lines.length - 1) * size * 1.1;
    let highlighted = false;
    for (const [i, line] of lines.entries()) {
      const reveal = Math.min(1, Math.max(0, (t - i * .10) / .13));
      if (!reveal) continue;
      let x = margin + (1 - reveal) * size * .33;
      const y = first + i * size * 1.1;
      ctx.globalAlpha = reveal;
      for (const word of line.split(' ')) {
        const highlight = !highlighted && word === model.keyword;
        const width = ctx.measureText(word).width;
        if (highlight) {
          ctx.fillStyle = '#ffe052';
          ctx.fillRect(x - size * .1, y - size * .88, width + size * .2, size * 1.2);
          highlighted = true;
        }
        ctx.fillStyle = highlight ? '#101218' : '#fff';
        if (!highlight) {
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,.65)';
          ctx.shadowBlur = size * .12;
          ctx.shadowOffsetY = size * .03;
          ctx.fillText(word, x, y);
          ctx.restore();
        } else {
          ctx.fillText(word, x, y);
        }
        x += ctx.measureText(`${word} `).width;
      }
    }
    ctx.globalAlpha = 1;
    const source = `SOURCE  /  ${credit}`;
    /* shrink the chip type to fit instead of squashing it with maxWidth */
    let chipSize = unit * .027;
    ctx.font = `700 ${chipSize}px sans-serif`;
    while (ctx.measureText(source).width > available - unit * .03 && chipSize > unit * .016) {
      chipSize *= .92;
      ctx.font = `700 ${chipSize}px sans-serif`;
    }
    const creditWidth = ctx.measureText(source).width;
    ctx.fillStyle = '#101218';
    ctx.fillRect(margin - unit * .014, h * .10 - chipSize * 1.05,
      creditWidth + unit * .04, chipSize * 1.5);
    ctx.fillStyle = '#ffe052';
    ctx.fillRect(margin - unit * .014, h * .10 - chipSize * 1.05,
      unit * .008, chipSize * 1.5);
    ctx.fillStyle = '#fff';
    ctx.fillText(source, margin + unit * .006, h * .10);
  }});
})();
