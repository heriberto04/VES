/* Data you can touch: stacked physical blocks on a table, elements
   standing on their columns, the script's stat given real weight. */
(() => {
  const P = { ink: '#26221c', main: '#2456a6', accent: '#e4572e', soft: '#f2b705', deep: '#2e9e5b' };
  const SHADE = { main: '#173a73', accent: '#a83a18', soft: '#c78f04', deep: '#1c6b3a' };
  VES.registerStyle('lemo:data-physical', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    /* tabletop */
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#e8dfcf'); bg.addColorStop(.62, '#d9c9a8'); bg.addColorStop(1, '#bfa87e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(120,95,60,.25)'; ctx.lineWidth = 1.4;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(0, h * (.55 + i * .1)); ctx.lineTo(w, h * (.55 + i * .1)); ctx.stroke();
    }
    K.grain(ctx, w, h, .4, 17, '120,95,60');
    K.title(ctx, st, scene.title, P.ink, { weight: 800, size: .05 });
    /* gridded cutting mat under the blocks */
    const matY = Math.min(st.y + st.height * .95, st.noteY - st.u * .17);
    ctx.fillStyle = 'rgba(46,90,80,.85)';
    ctx.beginPath();
    ctx.moveTo(st.x - st.u * .04, matY);
    ctx.lineTo(st.x + st.width + st.u * .04, matY);
    ctx.lineTo(st.x + st.width + st.u * .1, matY + st.u * .11);
    ctx.lineTo(st.x - st.u * .1, matY + st.u * .11);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1;
    for (let i = 1; i < 12; i++) {
      const x = st.x + st.width * i / 12;
      ctx.beginPath(); ctx.moveTo(x, matY); ctx.lineTo(x + (x - w / 2) * .06, matY + st.u * .11); ctx.stroke();
    }
    /* each element stands on a column of stacked blocks. Landscape gets a
       size boost (the kit base is the stage's short side, which leaves the
       columns lost on the wide mat) and every column is divided into whole
       blocks that exactly fill mat-to-element, so stacks register. */
    const base = Math.min(st.width, st.height);
    const scaleK = st.vertical ? 1.02 : 1.58;
    const BOTTOM = { car: .31, check: .32, chart: .44, arrow: .34, house: .45,
                     boat: .43, plane: .44, truck: .36, train: .47, screen: .44 };
    const cardW = st.u * .34, cardH = st.u * .25;
    const cardX = st.x + st.width - cardW, cardY = st.y - st.u * .06;
    const items = [...(m.elements || [])].sort((a, b) => a.at[1] - b.at[1]);
    items.forEach((item, i) => {
      /* the stat arrow arrives after the data it summarises */
      const phase = item.kind === 'arrow' && m.stat
        ? K.easeOut(K.clamp((rp - .52) / .33))
        : K.easeOut(K.stagger(rp, i, .13, .45));
      if (phase <= 0) return;
      let x = st.x + item.at[0] / 100 * st.width;
      let y = st.y + item.at[1] / 100 * st.height;
      const size = base * (item.size || 26) / 100 * scaleK;
      const color = P[item.tone] || P.main;
      const shade = SHADE[item.tone] || '#555';
      const bf = BOTTOM[item.kind] == null ? .5 : BOTTOM[item.kind];
      /* scaled-up elements lift so their column keeps real height */
      if (item.kind !== 'arrow' && y + size * bf > matY - st.u * .11)
        y = matY - st.u * .11 - size * bf;
      const colTop = y + size * bf;
      const blockW = size * .92;
      const floating = item.kind === 'arrow';
      if (!floating && colTop < matY - st.u * .02) {
        const blocks = Math.max(1, Math.round((matY - colTop) / (st.u * .075)));
        const blockH = (matY - colTop) / blocks; /* exact fit, no seam gap */
        const dx = st.u * .03, dy = st.u * .022;
        for (let bIdx = 0; bIdx < blocks; bIdx++) {
          const bPhase = K.easeOut(K.clamp((rp - i * .13 - bIdx * .05) / .35));
          if (bPhase <= 0) continue;
          const by = matY - (bIdx + 1) * blockH + (1 - bPhase) * st.u * .12;
          const bx = x - blockW / 2;
          ctx.save(); ctx.globalAlpha = bPhase;
          if (bIdx === blocks - 1) { /* only the topmost block shows its top */
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(bx, by); ctx.lineTo(bx + dx, by - dy);
            ctx.lineTo(bx + blockW + dx, by - dy); ctx.lineTo(bx + blockW, by);
            ctx.closePath(); ctx.fill();
          }
          /* front + side share the same vertical extent */
          ctx.fillStyle = shade;
          ctx.fillRect(bx, by, blockW, blockH);
          ctx.fillStyle = 'rgba(0,0,0,.28)';
          ctx.beginPath();
          ctx.moveTo(bx + blockW, by); ctx.lineTo(bx + blockW + dx, by - dy);
          ctx.lineTo(bx + blockW + dx, by + blockH - dy);
          ctx.lineTo(bx + blockW, by + blockH);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(38,34,28,.5)'; ctx.lineWidth = 1.2;
          ctx.strokeRect(bx, by, blockW, blockH);
          ctx.restore();
        }
        /* contact shadow where the column meets the mat */
        ctx.save(); ctx.globalAlpha = .25 * phase; ctx.fillStyle = '#4a3a20';
        ctx.beginPath();
        ctx.ellipse(x + dx / 2, matY + st.u * .012, blockW * .58, st.u * .02, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.restore();
      }
      if (floating && m.stat) {
        /* park the arrow against the stat card, tip touching its edge,
           raised clear of any element head below it */
        x = cardX - size * .52;
        y = cardY + cardH * .42;
        for (const other of items) {
          if (other === item) continue;
          const ox = st.x + other.at[0] / 100 * st.width;
          if (Math.abs(ox - x) > size * .8) continue;
          const oSize = base * (other.size || 26) / 100 * scaleK;
          let oy = st.y + other.at[1] / 100 * st.height;
          const obf = BOTTOM[other.kind] == null ? .5 : BOTTOM[other.kind];
          if (oy + oSize * obf > matY - st.u * .11) oy = matY - st.u * .11 - oSize * obf;
          y = Math.min(y, oy - oSize * .5 - size * .42);
        }
      }
      const pop = K.backOut(phase);
      /* element rides the top block down, so it never floats above
         a column that is still dropping */
      const blocksN = Math.max(1, Math.round((matY - colTop) / (st.u * .075)));
      const topPhase = floating ? 1
        : K.easeOut(K.clamp((rp - i * .13 - (blocksN - 1) * .05) / .35));
      const blockH = (matY - colTop) / blocksN;
      const ey = floating ? y
        : matY - blocksN * blockH + (1 - topPhase) * st.u * .12 - size * bf * pop;
      K.element(ctx, item.kind, x, ey, size, color,
        { alpha: phase, scale: pop, outline: 'rgba(38,34,28,.6)', outlineWidth: .05 });
      if (phase > .85 && item.label) {
        ctx.font = `700 ${st.u * .026}px sans-serif`;
        const tw = ctx.measureText(item.label).width + st.u * .03;
        const lx = Math.max(st.x, Math.min(x - tw / 2, st.x + st.width - tw));
        ctx.fillStyle = '#fffdf6';
        K.rounded(ctx, lx, matY + st.u * .045, tw, st.u * .042, st.u * .008); ctx.fill();
        ctx.strokeStyle = 'rgba(38,34,28,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(item.label, lx + tw / 2, matY + st.u * .075);
        ctx.textAlign = 'left';
      }
    });
    /* the stat, printed big on a standing card */
    if (m.stat) {
      const cardW = st.u * .34, cardH = st.u * .25;
      const cardX = st.x + st.width - cardW, cardY = st.y - st.u * .06;
      const pop = K.backOut(K.easeOut(K.clamp((rp - .5) / .38)));
      ctx.save();
      ctx.translate(cardX + cardW / 2, cardY + cardH / 2);
      ctx.rotate(.02); ctx.scale(pop, pop);
      ctx.fillStyle = 'rgba(60,45,25,.3)';
      K.rounded(ctx, -cardW / 2 + 6, -cardH / 2 + 8, cardW, cardH, st.u * .02); ctx.fill();
      ctx.fillStyle = '#fffdf6';
      K.rounded(ctx, -cardW / 2, -cardH / 2, cardW, cardH, st.u * .02); ctx.fill();
      ctx.strokeStyle = P.ink; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = P.accent; ctx.textAlign = 'center';
      ctx.font = `900 ${st.u * .105}px sans-serif`;
      ctx.fillText(m.stat, 0, st.u * .045, cardW * .9);
      if (m.statLabel) {
        ctx.fillStyle = P.ink; ctx.font = `700 ${st.u * .03}px sans-serif`;
        K.wrap(ctx, m.statLabel, cardW * .86, 2).forEach((line, i) =>
          ctx.fillText(line, 0, st.u * .095 + i * st.u * .04));
      }
      ctx.restore(); ctx.textAlign = 'left';
    }
    K.note(ctx, st, m.note, P.ink, { size: .031 });
  }});
})();
