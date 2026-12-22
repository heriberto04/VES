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
    const scale = documentView ? Math.min(w * .88 / mw, h * .58 / mh) :
      Math.max(w / mw, h / mh) * (moving ? 1 : 1 + .07 * progress);
    const left = (w - mw * scale) / 2;
    const top = (h - mh * scale) * (documentView ? .34 : .5);
    ctx.drawImage(element, left, top, mw * scale, mh * scale);
    if (documentView) {
      const [x, y, bw, bh] = model.highlight;
      ctx.strokeStyle = '#ffe052';
      ctx.lineWidth = unit * .006;
      ctx.strokeRect(left + mw * scale * x, top + mh * scale * y, mw * scale * bw, mh * scale * bh);
    }

    const fade = ctx.createLinearGradient(0, h * .42, 0, h);
    fade.addColorStop(0, 'rgba(9,14,21,0)');
    fade.addColorStop(.58, 'rgba(9,14,21,.79)');
    fade.addColorStop(1, '#090e15');
    ctx.fillStyle = fade;
    ctx.fillRect(0, h * .42, w, h * .58);
    const margin = w * .07;
    const available = w - 2 * margin;
    let size = unit * (portrait ? .073 : .095);
    ctx.textBaseline = 'alphabetic';
    ctx.font = `800 ${size}px sans-serif`;
    let lines = linesFor(ctx, model.caption, available);
    while ((lines.length > 3 || lines.some(line => ctx.measureText(line).width > available)) && size > unit * .02) {
      size *= .92;
      ctx.font = `800 ${size}px sans-serif`;
      lines = linesFor(ctx, model.caption, available);
    }
    const baseline = h * (window.__CFG__?.burnSubtitles ? (portrait ? .68 : .75) : (portrait ? .77 : .84));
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
          ctx.fillRect(x - size * .08, y - size * .82, width + size * .16, size * 1.01);
          highlighted = true;
        }
        ctx.fillStyle = highlight ? '#101218' : '#fff';
        ctx.fillText(word, x, y);
        x += ctx.measureText(`${word} `).width;
      }
    }
    ctx.globalAlpha = 1;
    ctx.font = `700 ${unit * .026}px sans-serif`;
    const source = `SOURCE  /  ${credit}`;
    const creditWidth = Math.min(ctx.measureText(source).width, available);
    ctx.fillStyle = '#101218';
    ctx.fillRect(margin - unit * .012, h * .10 - unit * .028,
      creditWidth + unit * .024, unit * .037);
    ctx.fillStyle = '#fff';
    ctx.fillText(source, margin, h * .10, available);
  }});
})();
