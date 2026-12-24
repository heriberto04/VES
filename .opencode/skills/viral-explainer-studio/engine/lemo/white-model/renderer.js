/* Projection-mapped model: a pure white massing model on a plinth
   in a dark room, and a projector paints data onto it as light.
   The model never changes; only the light on it does. Colour is
   never painted into the material: it brightens surfaces facing
   the projector, stops at the edge of the throw and spills a
   little past the plate. Layers arrive one at a time. */
(() => {
  const P = { ink: '#2c2c30', main: '#f8f6f0', accent: '#e4572e', soft: '#ddd9d0' };
  VES.registerStyle('lemo:white-model', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const items0 = m.elements || [];
    const seedStr = String(scene.title || '') + '|' + String(m.note || '') +
      '|' + items0.map(e => e.kind).join(',');
    let seedH = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      seedH ^= seedStr.charCodeAt(i); seedH = Math.imul(seedH, 16777619);
    }
    const seed = seedH >>> 0;
    const prevSame = window.__PREV_SCENE__ &&
      window.__PREV_SCENE__.visualStyle === 'lemo:white-model';
    /* house lights: bright at the top of the beat, dimming as the
       projector strikes; lights out is where the data starts */
    const house = 1 - K.easeInOut(K.cuePhase(bp, .02, .3)) * .82;
    const room = Math.round(24 + house * 90);
    ctx.fillStyle = `rgb(${room},${room - 2},${room + 4})`;
    ctx.fillRect(0, 0, w, h);
    /* camera: slow orbit, board parallaxes against the room */
    const camE = K.easeInOut(bp);
    ctx.save();
    ctx.translate(w / 2 + (seed % 2 ? 1 : -1) * (camE - .5) * st.u * .04, h * .48);
    const camS = 1.01 + camE * .04;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .48);
    K.title(ctx, st, scene.title, house > .6 ? P.ink : '#f2efe7',
      { weight: 700, size: .048 });
    ctx.fillStyle = house > .6 ? '#7a766c' : '#b8b2a4';
    ctx.font = `600 ${st.u * .024}px sans-serif`;
    ctx.fillText('WHITE MODEL · 1:' + (seed % 2 ? '2000' : '1000') + ' · PROJECTED DATA',
      st.mx, st.titleY + st.u * .058, st.mw);
    /* plinth in the dark room, then the base board on it */
    ctx.fillStyle = `rgba(0,0,0,${.35 + (1 - house) * .3})`;
    ctx.fillRect(st.x - st.u * .06, st.y + st.height * .97, st.width + st.u * .12, st.u * .09);
    /* base board in shallow perspective */
    const bx = st.x - st.u * .02, bw = st.width + st.u * .04;
    const by = st.y + st.height * .07, bh = st.height * .78;
    const inset = bw * .07;
    const board = [[bx + inset, by], [bx + bw - inset, by], [bx + bw, by + bh], [bx, by + bh]];
    ctx.save(); ctx.globalAlpha = .28; ctx.fillStyle = '#8f8a7d';
    ctx.beginPath();
    board.forEach(([x, y], i) => i ? ctx.lineTo(x + st.u * .02, y + st.u * .035) : ctx.moveTo(x + st.u * .02, y + st.u * .035));
    ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#f2efe7';
    ctx.beginPath();
    board.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b5b0a2'; ctx.lineWidth = 1.6; ctx.stroke();
    /* board edge thickness */
    ctx.fillStyle = '#cfcabd';
    ctx.beginPath();
    ctx.moveTo(bx, by + bh); ctx.lineTo(bx + bw, by + bh);
    ctx.lineTo(bx + bw, by + bh + st.u * .03); ctx.lineTo(bx, by + bh + st.u * .03);
    ctx.closePath(); ctx.fill();
    /* street grid etched on the board, converging with perspective */
    ctx.save();
    ctx.beginPath();
    board.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath(); ctx.clip();
    ctx.strokeStyle = 'rgba(150,145,130,.45)'; ctx.lineWidth = 1.2;
    for (let i = 1; i < 8; i++) {
      const f = i / 8;
      ctx.beginPath();
      ctx.moveTo(K.lerp(bx + inset, bx + bw - inset, f), by);
      ctx.lineTo(K.lerp(bx, bx + bw, f), by + bh); ctx.stroke();
      const y = by + bh * Math.pow(f, 1.35);
      ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + bw, y); ctx.stroke();
    }
    /* a pale park patch and road band */
    const boardPt = (fx, fy) => [
      K.lerp(K.lerp(bx + inset, bx + bw - inset, fx), K.lerp(bx, bx + bw, fx), fy),
      by + bh * fy];
    const boardQuad = (fx0, fy0, fx1, fy1, color) => {
      ctx.fillStyle = color; ctx.beginPath();
      [boardPt(fx0, fy0), boardPt(fx1, fy0), boardPt(fx1, fy1), boardPt(fx0, fy1)]
        .forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath(); ctx.fill();
    };
    boardQuad(.62, .55, .94, .89, 'rgba(190,205,175,.55)');
    boardQuad(0, .68, 1, .75, 'rgba(170,165,150,.5)');
    ctx.restore();
    /* background massing: a whole white city of small foam blocks */
    ctx.save();
    ctx.beginPath();
    board.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath(); ctx.clip();
    const cityRand = K.rng(seed % 997 + 71);
    for (let i = 0; i < 90; i++) {
      const gx = bx + bw * (.04 + cityRand() * .9);
      const gy = by + bh * (.08 + cityRand() * .84);
      const gw = st.u * (.03 + cityRand() * .055);
      const gh = st.u * (.025 + cityRand() * .11) * (0.5 + (gy - by) / bh);
      ctx.fillStyle = 'rgba(120,115,100,.28)';
      ctx.beginPath(); ctx.ellipse(gx + gw * .65, gy + gw * .12, gw * .85, gw * .22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c4bda9';
      ctx.beginPath();
      ctx.moveTo(gx + gw, gy - gh); ctx.lineTo(gx + gw * 1.35, gy - gh - gw * .3);
      ctx.lineTo(gx + gw * 1.35, gy - gw * .3); ctx.lineTo(gx + gw, gy);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = cityRand() < .12 ? '#dde2e4' : '#e6e1d3';
      ctx.fillRect(gx, gy - gh, gw, gh);
      ctx.fillStyle = '#fbf9f3';
      ctx.beginPath();
      ctx.moveTo(gx, gy - gh); ctx.lineTo(gx + gw * .35, gy - gh - gw * .3);
      ctx.lineTo(gx + gw * 1.35, gy - gh - gw * .3); ctx.lineTo(gx + gw, gy - gh);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(120,114,98,.55)'; ctx.lineWidth = .8;
      ctx.strokeRect(gx, gy - gh, gw, gh);
    }
    ctx.restore();
    /* foam elements: extruded side, white face, soft shadow */
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.08 : 1.42);
    (m.elements || []).forEach((item, i) => {
      const cue = K.resolveCue(item, i, { cues: m.cues });
      const phase = K.easeOut(cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, (m.elements || []).length, { end: .85 }));
      if (phase <= 0) return;
      const x = st.x + item.at[0] / 100 * st.width;
      const y = st.y + item.at[1] / 100 * st.height;
      const size = base * (item.size || 26) / 100 * (item.kind === 'tree' ? .8 : 1);
      const rise = (1 - phase) * st.u * .07;
      /* soft shadow */
      ctx.save(); ctx.globalAlpha = .22 * phase; ctx.fillStyle = '#6d685c';
      ctx.beginPath();
      ctx.ellipse(x + size * .24, y + size * .52, size * .52, size * .13, -.18, 0, Math.PI * 2);
      ctx.fill(); ctx.restore();
      const isAccent = item.tone === 'accent' || i === 0;
      /* the model is white; accent exists only as projected light */
      const face = item.tone === 'soft' ? P.soft : P.main;
      if (item.kind === 'building') {
        /* extruded foam block: front, side and roof share vertices;
           windows are printed panes, not holes to the city behind */
        const bw2 = size * .62, bh2 = size * .95, dx = size * .22, dy = -size * .11;
        const x0 = x - bw2 / 2, y1 = y - rise + size * .48, y0 = y1 - bh2;
        ctx.save(); ctx.globalAlpha = phase;
        ctx.fillStyle = '#c9c4b6';
        ctx.beginPath();
        ctx.moveTo(x0 + bw2, y0); ctx.lineTo(x0 + bw2 + dx, y0 + dy);
        ctx.lineTo(x0 + bw2 + dx, y1 + dy); ctx.lineTo(x0 + bw2, y1);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fbf9f3';
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(x0 + dx, y0 + dy);
        ctx.lineTo(x0 + bw2 + dx, y0 + dy); ctx.lineTo(x0 + bw2, y0);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = face; ctx.fillRect(x0, y0, bw2, bh2);
        ctx.strokeStyle = 'rgba(90,86,76,.6)'; ctx.lineWidth = 1.4;
        ctx.strokeRect(x0, y0, bw2, bh2);
        ctx.beginPath();
        ctx.moveTo(x0 + bw2, y0); ctx.lineTo(x0 + bw2 + dx, y0 + dy);
        ctx.lineTo(x0 + bw2 + dx, y1 + dy); ctx.lineTo(x0 + bw2, y1);
        ctx.moveTo(x0, y0); ctx.lineTo(x0 + dx, y0 + dy); ctx.lineTo(x0 + bw2 + dx, y0 + dy);
        ctx.stroke();
        ctx.fillStyle = 'rgba(150,146,134,.75)';
        for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
          if ((r * 3 + c) % 3 === 0) continue;
          ctx.fillRect(x0 + bw2 * (.14 + c * .3), y0 + bh2 * (.1 + r * .22),
                       bw2 * .18, bh2 * .13);
        }
        ctx.restore();
      } else {
        for (let d = 5; d >= 1; d--)
          K.element(ctx, item.kind, x + d * st.u * .005, y - rise + d * st.u * .004, size,
            '#c9c4b6', { alpha: phase });
        K.element(ctx, item.kind, x, y - rise, size, face,
          { alpha: phase, outline: 'rgba(90,86,76,.55)', outlineWidth: .045 });
      }
      /* projected light on the hero: a colour wash that lands on
         the surfaces facing the projector, arriving as its own
         layer once the house is dark */
      if (i === 0 && phase > .5) {
        const lightP = K.easeOut(K.cuePhase(bp, .34, .3));
        if (lightP > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'multiply';
          ctx.globalAlpha = .55 * lightP;
          K.element(ctx, item.kind, x, y - rise, size, P.accent, {});
          ctx.restore();
          /* contour rings of the data layer, spilling past the plate */
          ctx.save(); ctx.globalAlpha = .5 * lightP;
          ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .004;
          for (let ring = 1; ring <= 3; ring++) {
            const rr = size * (.55 + ring * .22) *
              (1 + .03 * Math.sin(t * 1.6 + ring));
            ctx.beginPath();
            ctx.ellipse(x, y + size * .5, rr, rr * .3, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      if (phase > .85 && item.label) {
        ctx.font = `700 ${st.u * .027}px sans-serif`;
        const tw = ctx.measureText(item.label).width + st.u * .03;
        const ly = y + size * .56 + st.u * .02;
        ctx.strokeStyle = 'rgba(44,44,48,.55)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, y + size * .5); ctx.lineTo(x, ly); ctx.stroke();
        ctx.fillStyle = 'rgba(251,249,243,.92)';
        K.rounded(ctx, x - tw / 2, ly, tw, st.u * .042, st.u * .008); ctx.fill();
        ctx.strokeStyle = 'rgba(90,86,76,.5)'; ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(item.label, x, ly + st.u * .03);
        ctx.textAlign = 'left';
      }
    });
    /* north arrow + scale ticks along the board edge */
    const nx = bx + bw - inset - st.u * .055, ny = by + st.u * .055;
    ctx.strokeStyle = P.ink; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(nx, ny, st.u * .032, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = P.ink;
    ctx.beginPath(); ctx.moveTo(nx, ny - st.u * .026);
    ctx.lineTo(nx - st.u * .011, ny + st.u * .012); ctx.lineTo(nx + st.u * .011, ny + st.u * .012);
    ctx.closePath(); ctx.fill();
    ctx.font = `700 ${st.u * .02}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('N', nx, ny + st.u * .055); ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(251,249,243,.85)';
    ctx.fillRect(bx + st.u * .02, by + bh + st.u * .004, st.u * .29, st.u * .03);
    for (let i = 0; i <= 5; i++) {
      ctx.fillStyle = i % 2 ? '#f8f6f0' : P.ink;
      ctx.fillRect(bx + st.u * .03 + i * st.u * .045, by + bh + st.u * .012, st.u * .045, st.u * .013);
    }
    ctx.strokeStyle = P.ink; ctx.lineWidth = 1.2;
    ctx.strokeRect(bx + st.u * .03, by + bh + st.u * .012, st.u * .27, st.u * .013);
    /* projector cone from the top corner once it strikes, with a
       strike flicker; the throw spills a little past the plate */
    const strike = K.easeOut(K.cuePhase(bp, .08, .22));
    if (strike > 0) {
      const flick = bp < .3 ? .75 + .25 * Math.sin(t * 47) : 1;
      const px2 = w * (seed % 2 ? .88 : .12), py2 = st.u * .03;
      ctx.save(); ctx.globalAlpha = .13 * strike * flick;
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.moveTo(px2, py2);
      ctx.lineTo(bx - st.u * .04, by + bh + st.u * .05);
      ctx.lineTo(bx + bw + st.u * .04, by + bh + st.u * .05);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.fillStyle = '#1c1c20';
      ctx.fillRect(px2 - st.u * .035, py2 - st.u * .02, st.u * .07, st.u * .045);
      ctx.fillStyle = `rgba(255,243,214,${.9 * strike * flick})`;
      ctx.beginPath(); ctx.arc(px2, py2 + st.u * .01, st.u * .014, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    /* second data layer: a rising projected level across the board */
    const levelP = K.easeInOut(K.cuePhase(bp, .55, .3));
    if (levelP > 0) {
      ctx.save();
      ctx.beginPath();
      board.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath(); ctx.clip();
      ctx.globalAlpha = .18 * levelP;
      ctx.fillStyle = '#2e8f86';
      const ly = by + bh * (1 - levelP * .55);
      ctx.fillRect(bx, ly, bw, by + bh - ly);
      ctx.globalAlpha = .7 * levelP;
      ctx.fillStyle = '#2e8f86';
      ctx.fillRect(bx, ly, bw, st.u * .006);
      ctx.restore();
    }
    ctx.restore(); /* camera */
    K.note(ctx, st, m.note, house > .6 ? '#4c4a44' : '#d8d2c4', { size: .03 });
    /* scene entrance: projector restrikes on the next model */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.fillStyle = '#0c0c10';
      ctx.globalAlpha = (1 - bp / .14) * .9;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }});
})();
