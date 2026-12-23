/* Copperplate engraving: ivory plate with plate mark, fine cross-
   hatching builds tone, circular detail insets, serif caption line. */
(() => {
  const P = { paper: '#efe6cf', ink: '#2e2620', main: '#453626', accent: '#6b543a', soft: '#9a8468' };
  VES.registerStyle('lemo:engraving', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    ctx.fillStyle = '#e4d9bd'; ctx.fillRect(0, 0, w, h);
    /* plate mark: embossed double border */
    const px = st.u * .055, py = st.u * .055, pw = w - px * 2, ph = h - py * 2;
    ctx.fillStyle = P.paper; ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(46,38,32,.55)'; ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(255,252,240,.9)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 3, py + 3, pw - 6, ph - 6);
    ctx.strokeStyle = 'rgba(46,38,32,.8)'; ctx.lineWidth = 1.4;
    ctx.strokeRect(px + st.u * .018, py + st.u * .018, pw - st.u * .036, ph - st.u * .036);
    /* title in spaced serif capitals */
    ctx.save();
    ctx.fillStyle = P.ink; ctx.textAlign = 'center';
    ctx.font = `700 ${st.u * .042}px Georgia,"Times New Roman",serif`;
    const spaced = scene.title.toUpperCase().split('').join(' ');
    K.wrap(ctx, spaced, pw * .86, 2).forEach((line, i) =>
      ctx.fillText(line, w / 2, py + st.u * .085 + i * st.u * .052));
    /* rule with centre diamond */
    const ry = py + st.u * .115 + (K.wrap(ctx, spaced, pw * .86, 2).length - 1) * st.u * .052;
    ctx.strokeStyle = P.ink; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(w * .3, ry); ctx.lineTo(w * .47, ry);
    ctx.moveTo(w * .53, ry); ctx.lineTo(w * .7, ry); ctx.stroke();
    ctx.save(); ctx.translate(w / 2, ry); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = P.ink; ctx.fillRect(-4, -4, 8, 8); ctx.restore();
    ctx.restore();
    /* hatched field inside the plate, denser toward the edges */
    const fx = px + st.u * .04, fy = st.y - st.u * .01;
    const fw = pw - st.u * .08, fh = st.height * .99;
    ctx.save();
    ctx.beginPath(); ctx.rect(fx, fy, fw, fh); ctx.clip();
    const hatch = (angle, gap, alpha, delay = 0) => {
      ctx.save();
      ctx.translate(fx + fw / 2, fy + fh / 2); ctx.rotate(angle);
      ctx.strokeStyle = `rgba(46,38,32,${alpha})`; ctx.lineWidth = 1.1;
      const diag = Math.hypot(fw, fh);
      const reveal = K.easeOut(K.cuePhase(bp, delay, .55));
      for (let x = -diag / 2; x < diag / 2; x += gap) {
        /* tone swells away from centre: skip lines near the middle */
        const edge = Math.abs(x) / (diag / 2);
        if (K.hash(x * 1.7) > .25 + edge * .75) continue;
        ctx.beginPath();
        ctx.moveTo(x, -diag / 2);
        ctx.lineTo(x, -diag / 2 + diag * reveal);
        ctx.stroke();
      }
      ctx.restore();
    };
    hatch(.6, st.u * .016, .34, 0);
    hatch(-.6, st.u * .02, .22, .18);
    /* ground line the subjects stand on, with shadow hatching under it */
    const groundY = fy + fh * .93;
    ctx.strokeStyle = 'rgba(46,38,32,.65)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(fx + fw * .04, groundY); ctx.lineTo(fx + fw * .96, groundY); ctx.stroke();
    ctx.strokeStyle = 'rgba(46,38,32,.5)'; ctx.lineWidth = 1.3;
    for (let i = 0; i < 30; i++) {
      const x = fx + fw * .08 + i * fw * .028;
      const len = st.u * .05 * (1 - Math.abs(i - 15) / 18);
      ctx.beginPath();
      ctx.moveTo(x, groundY + st.u * .012);
      ctx.lineTo(x + len, groundY + st.u * .004);
      ctx.stroke();
    }
    /* elements etched in ink tones, hatched over; scaled to fill the plate
       (landscape short-side sizing shrinks them) and grounded kinds are
       dropped so their bases register on the ground line */
    const boost = st.vertical ? 1.24 : 1.78;
    const grounded = { castle: .47, tree: .5, house: .45, person: .5, crowd: .5,
      building: .5, factory: .45, car: .36, truck: .36, train: .46, chair: .48 };
    const base = Math.min(st.width, st.height);
    const items = (m.elements || []).map(e => {
      const size = base * (e.size || 26) / 100 * boost;
      const at = [e.at[0] + (!st.vertical && grounded[e.kind] == null ? 5 : 0),
        grounded[e.kind] != null
        ? (groundY - size * grounded[e.kind] - st.y) / st.height * 100
        : e.at[1] * (st.vertical ? 1 : .72)];
      return { ...e, size: (e.size || 26) * boost, at, px: size };
    });
    /* castle and bird are engraved by hand: the kit castle merges its
       crenellations into the roofs and the kit bird's wing cutout reads
       as a hole through the body. */
    const engravedCastle = (x, y, size, alpha) => {
      const s = size / 2, baseY = y + s * .94;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = P.main;
      /* curtain wall between the towers */
      ctx.fillRect(x - s * .62, y - s * .08, s * 1.24, s * 1.02);
      for (const dir of [-1, 1]) {
        const tx = x + dir * s * .62;
        ctx.fillRect(tx - s * .27, y - s * .52, s * .54, s * 1.46);
        /* conical cap with finial, clear of the crenellation band */
        ctx.beginPath();
        ctx.moveTo(tx - s * .36, y - s * .52); ctx.lineTo(tx, y - s * 1.06);
        ctx.lineTo(tx + s * .36, y - s * .52); ctx.closePath(); ctx.fill();
        ctx.fillRect(tx - s * .025, y - s * 1.18, s * .05, s * .14);
        for (let i = -1; i <= 1; i++)
          ctx.fillRect(tx + i * s * .17 - s * .05, y - s * .66, s * .1, s * .15);
      }
      /* wall crenellations */
      for (let i = 0; i < 5; i++)
        ctx.fillRect(x - s * .5 + i * s * .25, y - s * .22, s * .13, s * .14);
      /* arched gate + arrow slits cut back to paper */
      ctx.fillStyle = P.paper;
      ctx.beginPath(); ctx.arc(x, baseY - s * .42, s * .17, Math.PI, 0); ctx.fill();
      ctx.fillRect(x - s * .17, baseY - s * .42, s * .34, s * .42);
      for (const dir of [-1, 1]) {
        ctx.fillRect(x + dir * s * .62 - s * .035, y - s * .3, s * .07, s * .3);
        ctx.fillRect(x + dir * s * .34 - s * .03, y + s * .18, s * .06, s * .22);
      }
      /* white burin hatching on the lit faces */
      ctx.strokeStyle = 'rgba(239,230,207,.38)'; ctx.lineWidth = Math.max(1, s * .022);
      for (let i = 0; i < 9; i++) {
        const hy = y - s * .3 + i * s * .14;
        ctx.beginPath(); ctx.moveTo(x - s * .58, hy); ctx.lineTo(x - s * .2, hy - s * .07); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + s * .38, hy); ctx.lineTo(x + s * .82, hy - s * .07); ctx.stroke();
      }
      ctx.restore();
    };
    const engravedBird = (x, y, size, color, alpha) => {
      const s = size / 2;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(-.12);
      ctx.fillStyle = color;
      /* tail fan, body, head, beak as joined masses */
      ctx.beginPath();
      ctx.moveTo(-s * .3, s * .05); ctx.lineTo(-s * 1.02, s * .42);
      ctx.lineTo(-s * .88, s * .08); ctx.lineTo(-s * 1.05, -s * .12);
      ctx.lineTo(-s * .38, -s * .18); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, s * .62, s * .4, -.18, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * .52, -s * .34, s * .3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * .76, -s * .42); ctx.lineTo(s * 1.08, -s * .28);
      ctx.lineTo(s * .74, -s * .18); ctx.closePath(); ctx.fill();
      /* wing as engraved arcs, eye as a paper dot */
      ctx.strokeStyle = 'rgba(46,38,32,.65)'; ctx.lineWidth = Math.max(1.2, s * .045);
      for (const r of [.34, .24]) {
        ctx.beginPath(); ctx.ellipse(-s * .05, s * .02, s * r * 1.5, s * r, -.25, .3, Math.PI * 1.15); ctx.stroke();
      }
      ctx.fillStyle = P.paper;
      ctx.beginPath(); ctx.arc(s * .58, -s * .4, s * .07, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };
    const rawPhase = (item, i, n) => { const cue = K.resolveCue(item, i, {});
      return cue != null ? K.cuePhase(bp, cue, .18) : K.spreadStagger(bp, i, n); };
    const centres = items.map((item, i) => {
      const raw = rawPhase(item, i, items.length);
      const phase = K.easeOut(raw);
      const idl = K.idle(t, i * 1.37,
        st.u * (grounded[item.kind] != null ? .004 : .013) * phase);
      const x = st.x + item.at[0] / 100 * st.width + idl.x;
      const y = st.y + item.at[1] / 100 * st.height + (1 - phase) * st.u * .16
        + idl.y * (grounded[item.kind] != null ? .3 : 1);
      if (phase > 0) {
        if (item.kind === 'castle') engravedCastle(x, y, item.px, phase);
        else if (item.kind === 'bird') engravedBird(x, y, item.px, P[item.tone] || P.soft, phase);
        else K.element(ctx, item.kind, x, y, item.px, P[item.tone] || P.main,
          { alpha: phase, outline: P.paper, outlineWidth: .045 });
      }
      return { item, x, y: st.y + item.at[1] / 100 * st.height, phase, raw,
        hl: K.highlightTravel(bp, i, items.length) };
    });
    ctx.globalCompositeOperation = 'multiply';
    hatch(.6, st.u * .013, .13, .3);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    /* labels on paper pills just under each subject's base, drawn after
       the field clip so the ground line never eats them */
    for (const c of centres) {
      const la = K.clamp((c.raw - .55) / .3);
      if (la <= 0 || !c.item.label) continue;
      const bf = grounded[c.item.kind] != null ? grounded[c.item.kind] : .5;
      const ly = Math.min(c.y + c.item.px * bf + st.u * .034, fy + fh + st.u * .026);
      ctx.save(); ctx.globalAlpha = la;
      ctx.translate(0, (1 - la) * st.u * .018);
      ctx.font = `italic 700 ${st.u * .026}px Georgia, serif`;
      const tw = ctx.measureText(c.item.label).width + st.u * .04;
      const lx = Math.max(fx + tw / 2, Math.min(c.x, fx + fw - tw / 2));
      ctx.fillStyle = 'rgba(239,230,207,.94)';
      K.rounded(ctx, lx - tw / 2, ly - st.u * .032, tw, st.u * .046, st.u * .01);
      ctx.fill();
      ctx.strokeStyle = 'rgba(46,38,32,.5)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.fillText(c.item.label, lx, ly);
      ctx.restore();
    }
    /* circular detail insets: one in the field's top-left, one in the
       plate margin below the field so it never covers a subject */
    const inset = (cx, cy, r, seed) => {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#e9dec2'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.strokeStyle = 'rgba(46,38,32,.65)'; ctx.lineWidth = 1.1;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(cx - r, cy + i * r * .16 + seed);
        ctx.quadraticCurveTo(cx, cy + i * r * .16 - r * .3, cx + r, cy + i * r * .16 + seed);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = P.ink; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = .8;
      ctx.beginPath(); ctx.arc(cx, cy, r * .92, 0, Math.PI * 2); ctx.stroke();
    };
    const ir = st.u * .068;
    const in1 = [fx + ir + st.u * .012, fy + ir + st.u * .012];
    const in2 = [fx + fw - ir - st.u * .012, fy + fh + ir * .92];
    inset(in1[0], in1[1], ir, Math.sin(t * .7) * 2.5);
    inset(in2[0], in2[1], ir * .85, 4 + Math.cos(t * .6) * 2.5);
    /* leader lines from each inset's rim to the edge of its subject */
    ctx.strokeStyle = 'rgba(46,38,32,.55)'; ctx.lineWidth = 1.1;
    const leader = (ix, iy, r, c) => {
      if (!c) return;
      const d = Math.hypot(c.x - ix, c.y - iy) || 1;
      const edge = Math.max(0, d - c.item.px * .42);
      const tx = ix + (c.x - ix) / d * edge, ty = iy + (c.y - iy) / d * edge;
      ctx.beginPath();
      ctx.moveTo(ix + (c.x - ix) / d * r, iy + (c.y - iy) / d * r);
      ctx.lineTo(tx, ty); ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.beginPath(); ctx.arc(tx, ty, 2.4 + 1.3 * Math.sin(t * 2.4), 0, Math.PI * 2); ctx.fill();
    };
    leader(in1[0], in1[1], ir, centres[0]);
    leader(in2[0], in2[1], ir * .85, centres[1] || centres[centres.length - 1]);
    /* caption line, then the note */
    if (m.caption) {
      ctx.save();
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.font = `italic 600 ${st.u * .027}px Georgia,serif`;
      const capIn = K.cuePhase(bp, .55, .25);
      ctx.globalAlpha = capIn;
      ctx.fillText(m.caption, w / 2, st.noteY - st.u * .045, pw * .85);
      ctx.restore();
    }
    K.note(ctx, st, m.note, P.accent,
      { font: 'Georgia,serif', weight: 600, align: 'center' });
    K.grain(ctx, w, h, .55, 29);
    /* continuous motion: slow light sweep across the stage */
    ctx.save(); ctx.beginPath(); ctx.rect(st.x, st.y, st.width, st.height); ctx.clip();
    /* burin-light sweep: warm core flanked by ink shade so it reads
       on ivory paper, plus a travelling highlight ring per subject */
    for (const c of centres) {
      if (c.hl <= .02 || c.phase <= 0) continue;
      ctx.save(); ctx.globalAlpha = c.hl * .5;
      ctx.strokeStyle = P.ink; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.item.px * .58 * (1 + .04 * Math.sin(t * 3)),
        c.item.px * .52, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    const sweepX = st.x + (((t * .09) % 1.3) - .15) * st.width;
    const sweepG = ctx.createLinearGradient(sweepX - st.u * .22, 0, sweepX + st.u * .22, 0);
    sweepG.addColorStop(0, 'rgba(46,38,32,0)');
    sweepG.addColorStop(.38, 'rgba(46,38,32,.08)');
    sweepG.addColorStop(.5, 'rgba(255,244,214,.26)');
    sweepG.addColorStop(.62, 'rgba(46,38,32,.08)');
    sweepG.addColorStop(1, 'rgba(46,38,32,0)');
    ctx.fillStyle = sweepG;
    ctx.fillRect(st.x, st.y, st.width, st.height);
    ctx.restore();
  }});
})();
