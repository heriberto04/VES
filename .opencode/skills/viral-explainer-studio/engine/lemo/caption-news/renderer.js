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
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const portrait = h > w;
    const unit = Math.min(w, h);
    const model = scene.lemo;
    const {element, credit, moving} = window.__VES_EVIDENCE__;
    const mw = element.naturalWidth;
    const mh = element.naturalHeight;
    ctx.fillStyle = '#0e0e0c';
    ctx.fillRect(0, 0, w, h);
    const documentView = Boolean(model.highlight);
    const margin = w * .07;
    /* document view: the evidence fills the caption column (same left edge
       and width as the text) so document and caption read as one block,
       instead of a small centered image floating over empty frame */
    const scale = documentView
      ? Math.min((w - 2 * margin) / mw, h * .5 / mh)
      : Math.max(w / mw, h / mh) * (moving ? 1 : 1 + .07 * bp);
    const left = documentView ? margin : (w - mw * scale) / 2;
    const top = documentView ? h * (portrait ? .15 : .13)
                             : (h - mh * scale) * .5;
    /* Layout bottom stays the un-zoomed plate bottom: the document
       Ken Burns below is clipped inside the plate, so the caption
       column never drifts toward the burned-subtitle zone. */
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
      /* Slow Ken Burns inside the fixed plate: zoom eases across the
         whole beat while the crop pans toward the highlighted passage,
         so the evidence plate is never a frozen still after the
         caption lands. Deterministic in bp; plate and caption stay put. */
      const [x, y, bw, bh] = model.highlight;
      const plateW = mw * scale, plateH = mh * scale;
      const push = bp * bp * (3 - 2 * bp); /* smoothstep */
      const zoom = 1 + .085 * push;
      const drawW = plateW * zoom, drawH = plateH * zoom;
      const focusX = Math.max(.15, Math.min(.85, x + bw / 2));
      const focusY = Math.max(.2, Math.min(.8, y + bh / 2));
      const cropX = .5 + (focusX - .5) * push;
      const cropY = .5 + (focusY - .5) * push;
      const drawLeft = left - (drawW - plateW) * cropX;
      const drawTop = top - (drawH - plateH) * cropY;
      ctx.save();
      ctx.beginPath(); ctx.rect(left, top, plateW, plateH); ctx.clip();
      ctx.drawImage(element, drawLeft, drawTop, drawW, drawH);
      /* highlight tracks the zoomed document, after (never under) any
         shading, so the box stays legible; a soft pulse plus a sweep
         band travelling the passage keep it alive in the tail */
      const hx = drawLeft + drawW * x, hy = drawTop + drawH * y;
      const hw = drawW * bw, hh = drawH * bh;
      const pulse = .5 + .5 * Math.sin(t * 2.2);
      ctx.fillStyle = `rgba(255,194,26,${.22 + .12 * pulse})`;
      ctx.fillRect(hx, hy, hw, hh);
      ctx.save();
      ctx.beginPath(); ctx.rect(hx, hy, hw, hh); ctx.clip();
      const sweep = (t % 2.6) / 2.6;
      const bandX = hx - hw * .3 + sweep * hw * 1.6;
      const band = ctx.createLinearGradient(bandX, hy, bandX + hw * .3, hy);
      band.addColorStop(0, 'rgba(255,255,255,0)');
      band.addColorStop(.5, `rgba(255,255,255,${.38 * Math.sin(Math.PI * sweep)})`);
      band.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = band;
      ctx.fillRect(bandX, hy, hw * .3, hh);
      ctx.restore();
      ctx.strokeStyle = `rgba(255,194,26,${.35 + .3 * pulse})`;
      ctx.lineWidth = Math.max(5, unit * .014);
      ctx.strokeRect(hx, hy, hw, hh);
      ctx.strokeStyle = '#ffc21a';
      ctx.lineWidth = Math.max(2.5, unit * .006 + unit * .002 * pulse);
      ctx.strokeRect(hx, hy, hw, hh);
      ctx.restore();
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
    /* Lines spread across the beat: first starts at 4%, the last
       finishes at 85% — never all landed in the first quarter. */
    const lineSpan = .16;
    const lineStart = i => lines.length === 1 ? .04
      : .04 + (.85 - lineSpan - .04) * (i / (lines.length - 1));
    for (const [i, line] of lines.entries()) {
      const raw = Math.min(1, Math.max(0, (bp - lineStart(i)) / lineSpan));
      const reveal = 1 - Math.pow(1 - raw, 3);
      if (!reveal) continue;
      let x = margin;
      const y = first + i * size * 1.1;
      /* chunk slam: scale 1.3 -> 1 with back overshoot, opacity fast */
      const slam = 1 + .3 * Math.pow(1 - raw, 2) - .06 * Math.sin(Math.PI * Math.min(1, raw * 1.15)) * raw;
      ctx.save();
      ctx.translate(margin, y); ctx.scale(slam, slam); ctx.translate(-margin, -y);
      ctx.globalAlpha = Math.min(1, raw * 4);
      for (const word of line.split(' ')) {
        const highlight = !highlighted && word === model.keyword;
        const width = ctx.measureText(word).width;
        if (highlight) {
          /* keyword block wipes left -> right behind the word */
          const wipe = Math.min(1, Math.max(0, (raw - .25) / .45));
          ctx.fillStyle = '#ffc21a';
          ctx.fillRect(x - size * .1, y - size * .88, (width + size * .2) * wipe, size * 1.2);
          highlighted = true;
        }
        ctx.fillStyle = highlight ? '#0e0e0c' : '#f7f5ef';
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
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    /* channel bug: yellow block top-left with the topic in small caps */
    ctx.save();
    ctx.font = `800 ${unit * .024}px sans-serif`;
    const bugText = String(scene.title || '').toUpperCase();
    const bugW = Math.min(ctx.measureText(bugText).width + unit * .045, w - 2 * margin);
    ctx.fillStyle = '#ffc21a';
    ctx.fillRect(margin, h * .026, bugW, unit * .046);
    ctx.fillStyle = '#0e0e0c';
    ctx.fillText(bugText, margin + unit * .022, h * .026 + unit * .033, bugW - unit * .04);
    ctx.restore();
    const source = `SOURCE  /  ${credit}`;
    /* shrink the chip type to fit instead of squashing it with maxWidth */
    let chipSize = unit * .027;
    ctx.font = `700 ${chipSize}px sans-serif`;
    while (ctx.measureText(source).width > available - unit * .03 && chipSize > unit * .016) {
      chipSize *= .92;
      ctx.font = `700 ${chipSize}px sans-serif`;
    }
    const creditWidth = ctx.measureText(source).width;
    /* source tag slides in from the left in the first fifth */
    const tagIn = Math.min(1, bp / .18), tagEase = 1 - Math.pow(1 - tagIn, 3);
    const tagX = margin - unit * .014 - (1 - tagEase) * (creditWidth + unit * .06);
    ctx.fillStyle = '#f7f5ef';
    ctx.fillRect(tagX, h * .10 - chipSize * 1.05,
      creditWidth + unit * .04, chipSize * 1.5);
    ctx.fillStyle = '#0e0e0c';
    ctx.fillText(source, tagX + unit * .02, h * .10);
  }});
})();
