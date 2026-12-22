/* Risograph print: translucent spot inks overprinted on warm paper,
   halftone fields, grain and deliberate misregistration. Focal elements
   get a paper knockout halo so they stay readable over the dot field. */
(() => {
  const P = { paper: '#f4eee2', ink: '#3d3a34', main: '#ff48b0', accent: '#00838a',
              soft: '#ffb511', deep: '#3d5588' };
  VES.registerStyle('lemo:risograph', { draw(ctx, w, h, scene, t) {
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    const groundY = st.y + st.height * .8;
    /* halftone sky band in teal, denser at top, dissolving before the
       horizon so standing figures sit against flat paper */
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .8;
    K.halftone(ctx, 0, st.y - st.u * .04, w, st.height * .58, P.accent, st.u * .022,
      (x, y) => Math.max(0, st.u * .0095 * (1 - y * 1.15)));
    ctx.restore();
    /* sun disc printed over the dots (source-over, near-opaque) so the
       teal screen does not speckle it black; yellow plate misregisters */
    const sunX = st.x + st.width * (st.vertical ? .83 : .875), sunY = st.y + st.height * .2;
    const sunR = st.u * (st.vertical ? .125 : .15);
    const grow = K.backOut(K.clamp(t / .35));
    ctx.save();
    ctx.globalAlpha = .8; ctx.fillStyle = P.soft;
    ctx.beginPath(); ctx.arc(sunX + st.u * .013, sunY + st.u * .011, sunR * grow, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = .94; ctx.fillStyle = '#ff6a3d';
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR * grow, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    /* ground band: its top edge is the horizon every standing element
       plants its feet on; it ends clear above the note line */
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = .5; ctx.fillStyle = P.deep;
    ctx.fillRect(0, groundY, w, st.noteY - st.u * .055 - groundY);
    ctx.globalAlpha = .85;
    ctx.fillRect(0, groundY, w, st.u * .008);
    ctx.restore();
    /* elements: paper knockout halo first (source-over), then the two
       misregistered plates in multiply. Standing kinds are grounded on
       the band; flying kinds keep authored height but are nudged clear
       of the sun disc so they never merge with it. */
    const base = Math.min(st.width, st.height);
    const scaleK = st.vertical ? 1.04 : 1.56;
    const BOTTOM = { car: .31, check: .32, chart: .44, arrow: .34, house: .45,
                     boat: .43, plane: .44, truck: .36, train: .47, screen: .44 };
    const FLYING = { bird: 1, plane: 1, star: 1, sun: 1, moon: 1, cloud: 1,
                     satellite: 1, rocket: 1, arrow: 1 };
    const plate2 = { ...P, main: P.accent, accent: P.main, soft: P.deep, deep: P.main };
    const placed = (m.elements || []).map((item, i) => {
      const phase = K.easeOut(K.stagger(t, i));
      let x = st.x + item.at[0] / 100 * st.width;
      const size = base * (item.size || 26) / 100 * scaleK;
      const bf = BOTTOM[item.kind] == null ? .5 : BOTTOM[item.kind];
      let y = (FLYING[item.kind]
        ? st.y + item.at[1] / 100 * st.height
        : groundY - size * bf) + (1 - phase) * st.u * .05;
      if (FLYING[item.kind] && item.kind !== 'sun') {
        const dx = x - sunX, dy = y - sunY, d = Math.hypot(dx, dy) || 1;
        const clear = sunR + size * .52;
        if (d < clear) { x = sunX + dx / d * clear; y = sunY + dy / d * clear; }
      }
      return { item, phase, x, y, size };
    });
    /* hand-printed bird: the kit bird's wing cutout reads as a hole */
    const bird = (x, y, size, color, alpha) => {
      const s2 = size / 2;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(-.14);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-s2 * .25, s2 * .1); ctx.lineTo(-s2 * 1.05, s2 * .48);
      ctx.lineTo(-s2 * .9, s2 * .05); ctx.lineTo(-s2 * 1.02, -s2 * .2);
      ctx.lineTo(-s2 * .3, -s2 * .22); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, s2 * .66, s2 * .42, -.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s2 * .55, -s2 * .36, s2 * .31, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s2 * .8, -s2 * .45); ctx.lineTo(s2 * 1.14, -s2 * .3);
      ctx.lineTo(s2 * .78, -s2 * .18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = P.paper; ctx.lineWidth = Math.max(1.6, s2 * .09); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(-s2 * .08, s2 * .04, s2 * .4, s2 * .2, -.3, .4, Math.PI * 1.1); ctx.stroke();
      ctx.fillStyle = P.paper;
      ctx.beginPath(); ctx.arc(s2 * .62, -s2 * .42, s2 * .075, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };
    const drawItem = (p, x, y, color, alpha, halo) => {
      if (p.item.kind === 'bird') bird(x, y, p.size * (halo ? 1.14 : 1), color, alpha);
      else K.element(ctx, p.item.kind, x, y, p.size, color,
        halo ? { alpha, outline: P.paper, outlineWidth: .075 } : { alpha });
    };
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, groundY + st.u * .004); ctx.clip();
    for (const p of placed) {
      if (p.phase <= 0) continue;
      drawItem(p, p.x, p.y, P.paper, .95 * p.phase, true);
    }
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    for (const p of placed) {
      if (p.phase <= 0) continue;
      drawItem(p, p.x + st.u * .008, p.y + st.u * .007,
        plate2[p.item.tone] || plate2.main, .5 * p.phase, false);
      drawItem(p, p.x, p.y, P[p.item.tone] || P.main, .92 * p.phase, false);
    }
    ctx.restore();
    /* label pills and note on knockout paper, source-over for contrast */
    for (const p of placed) {
      if (p.phase <= .85 || !p.item.label) continue;
      ctx.save();
      ctx.font = `700 ${st.u * .026}px sans-serif`;
      const tw = ctx.measureText(p.item.label).width + st.u * .036;
      const lx = Math.max(st.x, Math.min(p.x - tw / 2, st.x + st.width - tw));
      ctx.fillStyle = P.paper;
      K.rounded(ctx, lx, groundY + st.u * .026, tw, st.u * .044, st.u * .011);
      ctx.fill();
      ctx.strokeStyle = 'rgba(61,85,136,.6)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.fillText(p.item.label, lx + tw / 2, groundY + st.u * .057);
      ctx.restore();
    }
    K.title(ctx, st, scene.title, P.deep);
    if (m.note) {
      ctx.save();
      ctx.font = `600 ${st.u * .03}px sans-serif`;
      const nw = Math.min(ctx.measureText(m.note).width + st.u * .05, st.mw);
      ctx.fillStyle = P.paper;
      K.rounded(ctx, st.mx - st.u * .012, st.noteY - st.u * .04, nw, st.u * .058, st.u * .01);
      ctx.fill();
      ctx.restore();
    }
    K.note(ctx, st, m.note, P.ink);
    K.grain(ctx, w, h, 1.4, 11);
    /* feed streaks */
    ctx.save(); ctx.globalAlpha = .05; ctx.fillStyle = P.deep;
    for (let i = 0; i < 4; i++) ctx.fillRect(w * (.15 + i * .22), 0, st.u * .01, h);
    ctx.restore();
  }});
})();
