/* Assembly-line diagram: cream engineering sheet, navy/red linework,
   stations in sequence on a moving conveyor, product gaining parts. */
(() => {
  const P = { ink: '#1d3557', main: '#d94f30', accent: '#2a7f9e', soft: '#57a773' };
  VES.registerStyle('lemo:assembly-line-diagram', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#f4ecd9'; ctx.fillRect(0, 0, w, h);
    /* graph-paper grid */
    ctx.strokeStyle = 'rgba(29,53,87,.09)'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += st.u * .045) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += st.u * .045) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    /* title sign on scaffold legs, like a factory placard */
    ctx.save();
    ctx.font = `900 ${st.u * .052}px "Arial Narrow", sans-serif`;
    const lines = K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .94, 2);
    const signH = lines.length * st.u * .062 + st.u * .035;
    ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .006;
    ctx.fillStyle = '#fdf8ea';
    ctx.fillRect(st.mx - st.u * .015, st.titleY - st.u * .055, st.mw + st.u * .03, signH);
    ctx.strokeRect(st.mx - st.u * .015, st.titleY - st.u * .055, st.mw + st.u * .03, signH);
    ctx.strokeStyle = P.main; ctx.lineWidth = st.u * .004;
    ctx.strokeRect(st.mx - st.u * .006, st.titleY - st.u * .046, st.mw + st.u * .012, signH - st.u * .018);
    ctx.fillStyle = P.ink;
    lines.forEach((line, i) => ctx.fillText(line, st.mx + st.u * .01, st.titleY + i * st.u * .062));
    /* scaffold legs under sign, feet planted on the overhead rail */
    ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .005;
    const railY = st.y + st.u * .01;
    for (const fx of [.06, .94]) {
      const lx = st.mx + st.mw * fx, ly = st.titleY - st.u * .055 + signH;
      const foot = Math.max(railY, ly + st.u * .02), spread = st.u * .032;
      ctx.beginPath();
      ctx.moveTo(lx, ly); ctx.lineTo(lx - spread, foot);
      ctx.moveTo(lx, ly); ctx.lineTo(lx + spread, foot);
      const cy = ly + (foot - ly) * .62, cw = spread * .62;
      ctx.moveTo(lx - cw, cy); ctx.lineTo(lx + cw, cy);
      ctx.stroke();
    }
    ctx.restore();
    const items = m.elements || [];
    const beltY = st.y + st.height * .86, beltH = st.u * .055;
    /* overhead rail + hanging station gantries */
    ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .007;
    ctx.beginPath(); ctx.moveTo(st.x - st.u * .02, st.y + st.u * .01); ctx.lineTo(st.x + st.width + st.u * .02, st.y + st.u * .01); ctx.stroke();
    const base = Math.min(st.width, st.height);
    /* Station machinery sits on the belt line: authored x keeps the order,
       size is scaled to the frame (portrait stations are tightly spaced,
       landscape has width to fill), and every element's base registers on
       the same plinth just above its nameplate. */
    const scaleK = st.vertical ? .74 : 1.38;
    /* visual bottom of each kit silhouette, as a fraction of its size */
    const BOTTOM = { car: .31, check: .32, chart: .44, arrow: .34, house: .45,
                     boat: .43, plane: .44, truck: .36, train: .47, screen: .44 };
    /* portrait machinery rides a raised platform so the tall stage's
       middle is composition, not empty rod */
    /* plinth high enough that the crate passes under the nameplates */
    const plinthY = beltY - st.u * .145 - (st.vertical ? st.height * .1 : 0);
    const centers = items.map(it => {
      const size = base * (it.size || 26) / 100 * scaleK;
      const bf = BOTTOM[it.kind] == null ? .5 : BOTTOM[it.kind];
      return {
        x: st.x + it.at[0] / 100 * st.width,
        y: plinthY - size * bf,
        size, bf, it,
      };
    });
    /* frame width never overlaps the neighbouring station */
    centers.forEach((c, i) => {
      const prev = centers[i - 1], next = centers[i + 1];
      const room = Math.min(prev ? c.x - prev.x : st.width,
                            next ? next.x - c.x : st.width);
      c.frameW = Math.min(c.size * 1.24, room * .84); /* gap for the flow arrow */
      c.frameTop = c.y - c.size * .64;
    });
    centers.forEach((c, i) => {
      const phase = K.easeOut(K.stagger(rp, i));
      if (phase <= 0) return;
      ctx.save(); ctx.globalAlpha = phase;
      /* dashed station frame hugging the machinery, foot on the belt */
      ctx.strokeStyle = 'rgba(29,53,87,.55)'; ctx.lineWidth = st.u * .004;
      ctx.setLineDash([st.u * .014, st.u * .01]);
      ctx.strokeRect(c.x - c.frameW / 2, c.frameTop, c.frameW, beltY - c.frameTop);
      ctx.setLineDash([]);
      /* plinth the machinery stands on, spanning the frame */
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .005;
      ctx.beginPath();
      ctx.moveTo(c.x - c.frameW / 2, plinthY);
      ctx.lineTo(c.x + c.frameW / 2, plinthY);
      /* platform legs down to the belt */
      ctx.moveTo(c.x - c.frameW / 2 + st.u * .012, plinthY);
      ctx.lineTo(c.x - c.frameW / 2 + st.u * .012, beltY);
      ctx.moveTo(c.x + c.frameW / 2 - st.u * .012, plinthY);
      ctx.lineTo(c.x + c.frameW / 2 - st.u * .012, beltY);
      ctx.stroke();
      /* drop rod from rail to frame top + numbered disc on the rail */
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .005;
      ctx.beginPath(); ctx.moveTo(c.x, st.y + st.u * .01); ctx.lineTo(c.x, c.frameTop); ctx.stroke();
      ctx.fillStyle = P.main;
      ctx.beginPath(); ctx.arc(c.x, st.y + st.u * .01, st.u * .026, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `800 ${st.u * .03}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), c.x, st.y + st.u * .021);
      ctx.restore();
    });
    /* flow arrows joining frame edge to frame edge at machinery height */
    ctx.save(); ctx.strokeStyle = P.main; ctx.fillStyle = P.main; ctx.lineWidth = st.u * .007;
    for (let i = 0; i + 1 < centers.length; i++) {
      const a = centers[i], b = centers[i + 1];
      if (K.stagger(rp, i + 1) <= 0) continue;
      const y = (a.y + b.y) / 2;
      const x1 = a.x + a.frameW / 2, x2 = b.x - b.frameW / 2;
      if (x2 - x1 < st.u * .025) continue;
      const prog = K.easeOut(K.clamp((rp - .15 - i * .12) / .25));
      const xe = x1 + (x2 - x1) * prog;
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(xe, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(xe, y); ctx.lineTo(xe - st.u * .022, y - st.u * .014);
      ctx.lineTo(xe - st.u * .022, y + st.u * .014); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* elements as station machinery, nameplate riveted above the belt */
    centers.forEach((c, i) => {
      const phase = K.easeOut(K.stagger(rp, i));
      if (phase <= 0) return;
      const pop = K.backOut(phase);
      /* pop grows from the plinth so the base never leaves the belt line */
      const y = c.y + c.size * c.bf * (1 - pop);
      K.element(ctx, c.it.kind, c.x, y, c.size, P[c.it.tone] || P.main,
        { alpha: phase, scale: pop, outline: P.ink, outlineWidth: .07 });
      if (phase > .85 && c.it.label) {
        ctx.save();
        ctx.font = `700 ${st.u * .026}px sans-serif`;
        const tw = Math.min(c.frameW * .92, ctx.measureText(c.it.label).width + st.u * .024);
        ctx.fillStyle = '#fdf8ea'; ctx.strokeStyle = P.ink; ctx.lineWidth = 1.2;
        ctx.fillRect(c.x - tw / 2, plinthY + st.u * .01, tw, st.u * .036);
        ctx.strokeRect(c.x - tw / 2, plinthY + st.u * .01, tw, st.u * .036);
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(c.it.label, c.x, plinthY + st.u * .036, tw - st.u * .012);
        ctx.restore();
      }
    });
    /* conveyor belt with moving rollers + hazard ends */
    ctx.save();
    ctx.fillStyle = P.ink;
    ctx.fillRect(st.x - st.u * .03, beltY, st.width + st.u * .06, beltH);
    ctx.fillStyle = '#fdf8ea';
    const gap = st.u * .07, off = (t * gap * 3) % gap;
    ctx.save();
    ctx.beginPath();
    ctx.rect(st.x - st.u * .03, beltY, st.width + st.u * .06, beltH);
    ctx.clip(); /* rollers never spill past the belt ends */
    for (let x = st.x - gap + off; x < st.x + st.width + st.u * .03; x += gap) {
      ctx.beginPath(); ctx.arc(x, beltY + beltH / 2, beltH * .3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    for (const ex of [st.x - st.u * .03, st.x + st.width - st.u * .015]) {
      ctx.save(); ctx.beginPath(); ctx.rect(ex, beltY - st.u * .012, st.u * .045, st.u * .012); ctx.clip();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? P.ink : '#f2b705';
        ctx.beginPath();
        const hx = ex + i * st.u * .014;
        ctx.moveTo(hx, beltY); ctx.lineTo(hx + st.u * .008, beltY - st.u * .012);
        ctx.lineTo(hx + st.u * .016, beltY - st.u * .012); ctx.lineTo(hx + st.u * .008, beltY);
        ctx.fill();
      }
      ctx.restore();
    }
    /* product crate riding the belt, gaining a part at each station passed */
    const ride = K.easeInOut(K.clamp((rp - .08) / .8));
    const crate = st.u * .088;
    const px = st.x + st.width * (.06 + .84 * ride), py = beltY - crate / 2;
    ctx.fillStyle = '#fdf8ea'; ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .005;
    ctx.fillRect(px - crate / 2, py - crate / 2, crate, crate);
    ctx.strokeRect(px - crate / 2, py - crate / 2, crate, crate);
    const parts = [P.main, P.accent, P.soft, '#f2b705'];
    const cell = crate * .36, inset = crate * .1;
    centers.forEach((c, i) => {
      if (px < c.x - st.u * .01) return;
      ctx.fillStyle = parts[i % parts.length];
      ctx.fillRect(px - crate / 2 + inset + (i % 2) * (cell + inset * .8),
                   py - crate / 2 + inset + Math.floor(i / 2) * (cell + inset * .8),
                   cell, cell);
    });
    ctx.restore();
    /* spec-plate note */
    if (m.note) {
      ctx.save();
      ctx.font = `700 ${st.u * .028}px monospace`;
      const nw = Math.min(st.mw, ctx.measureText(m.note).width + st.u * .06);
      ctx.fillStyle = P.ink;
      ctx.fillRect(st.mx, st.noteY - st.u * .038, nw, st.u * .058);
      ctx.fillStyle = '#f4ecd9'; ctx.textAlign = 'left';
      ctx.fillText(m.note, st.mx + st.u * .03, st.noteY, nw - st.u * .05);
      ctx.restore();
    }
  }});
})();
