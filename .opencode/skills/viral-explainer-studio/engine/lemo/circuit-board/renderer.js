/* Circuit board: deep-green PCB, mint/copper traces routed at 45 degrees
   between component elements, pulses traveling the paths, silkscreen. */
(() => {
  'use strict';
  const P = { main: '#d7f5e3', accent: '#ffb347', soft: '#8fe3ff', ink: '#eafff2' };
  const MONO = 'ui-monospace, Menlo, Consolas, monospace';
  VES.registerStyle('lemo:circuit-board', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const pr = rp;
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#1d7a4c'); bg.addColorStop(.6, '#14663e'); bg.addColorStop(1, '#0c4d2e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    /* board edge + mounting holes */
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2;
    ctx.strokeRect(st.u * .03, st.u * .03, w - st.u * .06, h - st.u * .06);
    for (const [fx, fy] of [[.055, .045], [.945, .045], [.055, .955], [.945, .955]]) {
      ctx.fillStyle = '#0a3d24'; ctx.beginPath(); ctx.arc(w * fx, h * fy, st.u * .016, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d8b25c'; ctx.lineWidth = st.u * .005; ctx.stroke();
    }
    ctx.restore();
    /* solder-mask mottling on the pour */
    const mott = K.rng(13);
    ctx.save();
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(${mott() > .5 ? '255,255,255' : '0,40,20'},${.012 + mott() * .018})`;
      ctx.beginPath();
      ctx.ellipse(mott() * w, mott() * h, st.u * (.04 + mott() * .12), st.u * (.02 + mott() * .05),
        mott() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    /* stitching vias along the board edge + a sparse field; gold ring,
       dark bore — texture boards really have, not decorative routing */
    const rand = K.rng(21);
    const via = (x, y, r) => {
      ctx.fillStyle = '#d8b25c';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0a3d24';
      ctx.beginPath(); ctx.arc(x, y, r * .45, 0, Math.PI * 2); ctx.fill();
    };
    ctx.save();
    const edge = st.u * .055, vstep = st.u * .085;
    for (let x = edge; x <= w - edge; x += vstep) { via(x, edge, st.u * .006); via(x, h - edge, st.u * .006); }
    for (let y = edge + vstep; y <= h - edge - vstep / 2; y += vstep) { via(edge, y, st.u * .006); via(w - edge, y, st.u * .006); }
    for (let i = 0; i < 42; i++) via(st.mx + rand() * st.mw, st.y + rand() * st.height * 1.25, st.u * .0045);
    ctx.restore();
    /* copper bus bar */
    const busY = h * (st.vertical ? .72 : .76);
    ctx.save();
    ctx.fillStyle = '#c97e4a'; ctx.fillRect(st.mx, busY, st.mw, st.u * .02);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(st.mx, busY, st.mw, st.u * .006);
    ctx.restore();
    const base = Math.min(st.width, st.height);
    const items = m.elements || [];
    const spread = st.vertical ? 1.22 : 1.04;
    const pos = items.map(item => [
      w / 2 + (st.x + item.at[0] / 100 * st.width - w / 2) * spread,
      st.y + st.height * .52 + (item.at[1] / 100 - .5) * st.height * .8]);
    /* routed traces between components: horizontal, 45-degree, horizontal */
    const routes = [];
    for (let i = 0; i + 1 < pos.length; i++) {
      const [x1, y1] = pos[i], [x2, y2] = pos[i + 1];
      const midX = (x1 + x2) / 2, bend = Math.min(Math.abs(y2 - y1), Math.abs(x2 - x1) * .4);
      const dirY = Math.sign(y2 - y1) || 1;
      routes.push([[x1, y1], [midX - bend / 2, y1], [midX + bend / 2, y1 + dirY * bend], [midX + bend / 2, y2], [x2, y2]]);
    }
    /* drop traces down to the copper bus */
    pos.forEach(([x, y], i) => {
      const size = base * (items[i].size || 26) / 100 * (st.vertical ? .56 : 1.42);
      const pinX = x + size * 1.42 * .44;
      routes.push([[pinX, y + size * 1.28 / 2], [pinX, busY]]);
    });
    const drawRoute = (pts, style, width) => {
      ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    };
    ctx.save();
    routes.forEach(pts => { drawRoute(pts, 'rgba(6,42,24,.8)', st.u * .02); drawRoute(pts, '#9fd8b4', st.u * .0075); });
    ctx.restore();
    /* traveling pulses along each route */
    const pointAt = (pts, f) => {
      let total = 0; const lens = [];
      for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); total += l; }
      let d = f * total;
      for (let i = 0; i < lens.length; i++) {
        if (d <= lens[i]) { const k = lens[i] ? d / lens[i] : 0;
          return [K.lerp(pts[i][0], pts[i + 1][0], k), K.lerp(pts[i][1], pts[i + 1][1], k)]; }
        d -= lens[i];
      }
      return pts[pts.length - 1];
    };
    ctx.save();
    routes.forEach((pts, i) => {
      for (let p = 0; p < 2; p++) {
        const f = (t * .55 + i * .23 + p * .5) % 1;
        const [x, y] = pointAt(pts, f);
        ctx.shadowColor = '#ffb347'; ctx.shadowBlur = st.u * .02;
        ctx.fillStyle = '#ffb347';
        ctx.beginPath(); ctx.arc(x, y, st.u * .009, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = '#fff6dd';
        ctx.beginPath(); ctx.arc(x, y, st.u * .004, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.restore();
    /* components: chip package with pins, element, silkscreen ref + label */
    const refs = ['U1', 'R7', 'D3', 'C12', 'Q2', 'L5'];
    items.forEach((item, i) => {
      const phase = K.easeOut(K.stagger(pr, i, .13, .42));
      if (phase <= 0) return;
      const [x, y] = pos[i];
      const size = base * (item.size || 26) / 100 * (st.vertical ? .56 : 1.42);
      const cw = size * 1.42, ch = size * 1.28;
      ctx.save(); ctx.globalAlpha = phase;
      ctx.translate(x, y + (1 - phase) * st.u * .05);
      /* pins */
      ctx.fillStyle = '#e8e2d2';
      const pins = 5;
      for (let p = 0; p < pins; p++) {
        const px = -cw / 2 + cw * (p + .5) / pins;
        ctx.fillRect(px - st.u * .008, -ch / 2 - st.u * .026, st.u * .016, st.u * .028);
        ctx.fillRect(px - st.u * .008, ch / 2 - st.u * .002, st.u * .016, st.u * .028);
      }
      /* silkscreen keep-out outline around the package */
      ctx.strokeStyle = 'rgba(242,238,225,.4)'; ctx.lineWidth = 1;
      ctx.strokeRect(-cw / 2 - st.u * .02, -ch / 2 - st.u * .04, cw + st.u * .04, ch + st.u * .08);
      ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = st.u * .025; ctx.shadowOffsetY = st.u * .012;
      ctx.fillStyle = '#17352a'; K.rounded(ctx, -cw / 2, -ch / 2, cw, ch, st.u * .018); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
      K.rounded(ctx, -cw / 2, -ch / 2, cw, ch, st.u * .018); ctx.stroke();
      /* pin-1 dot */
      ctx.fillStyle = '#d8b25c'; ctx.beginPath(); ctx.arc(-cw / 2 + st.u * .028, -ch / 2 + st.u * .028, st.u * .009, 0, Math.PI * 2); ctx.fill();
      const lit = .82 + .18 * Math.sin(t * 6 + i * 2.4);
      ctx.save(); ctx.globalAlpha = phase * lit;
      ctx.shadowColor = P[item.tone] || P.main; ctx.shadowBlur = st.u * .007;
      if (item.kind === 'bulb') {
        /* local bulb: glass envelope, filament, screw base. The kit bulb
           (ring + stem) reads as a key/lollipop at chip size. */
        const col = P[item.tone] || P.main, r = size * .3, cy = -ch * .1;
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.6, size * .035);
        ctx.beginPath(); ctx.arc(0, cy, r, Math.PI * .72, Math.PI * 2.28); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * .62, cy + r * .78); ctx.lineTo(-r * .34, cy + r * 1.18);
        ctx.lineTo(r * .34, cy + r * 1.18); ctx.lineTo(r * .62, cy + r * .78); ctx.stroke();
        /* filament W on two supports */
        ctx.lineWidth = Math.max(1.2, size * .024);
        ctx.beginPath();
        ctx.moveTo(-r * .3, cy + r * 1.15); ctx.lineTo(-r * .3, cy + r * .25);
        ctx.lineTo(-r * .14, cy - r * .12); ctx.lineTo(0, cy + r * .25);
        ctx.lineTo(r * .14, cy - r * .12); ctx.lineTo(r * .3, cy + r * .25);
        ctx.lineTo(r * .3, cy + r * 1.15); ctx.stroke();
        /* screw base */
        ctx.fillStyle = col;
        for (let b = 0; b < 3; b++)
          ctx.fillRect(-r * .34, cy + r * (1.24 + b * .17), r * .68, r * .1);
        ctx.beginPath();
        ctx.moveTo(-r * .18, cy + r * 1.78); ctx.lineTo(r * .18, cy + r * 1.78);
        ctx.lineTo(0, cy + r * 1.98); ctx.closePath(); ctx.fill();
      } else {
        K.element(ctx, item.kind, 0, -ch * .04, size * .86, P[item.tone] || P.main);
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(234,255,242,.85)'; ctx.textAlign = 'left';
      ctx.font = `700 ${st.u * .02}px ${MONO}`;
      ctx.fillText(refs[i % refs.length], -cw / 2 + st.u * .016, ch / 2 - st.u * .016);
      ctx.restore();
      if (phase > .85 && item.label) {
        const label = item.label.toUpperCase();
        ctx.save();
        ctx.font = `700 ${st.u * .025}px ${MONO}`;
        const tw = ctx.measureText(label).width;
        const ly = y + ch / 2 + st.u * .075;
        ctx.fillStyle = 'rgba(6,42,24,.82)';
        ctx.fillRect(x - tw / 2 - st.u * .02, ly - st.u * .032, tw + st.u * .04, st.u * .046);
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(label, x, ly);
        ctx.restore();
      }
    });
    K.title(ctx, st, scene.title, P.ink, { weight: 700, size: .05, font: MONO });
    ctx.save(); ctx.fillStyle = 'rgba(234,255,242,.8)'; ctx.textAlign = 'right';
    ctx.font = `600 ${st.u * .02}px ${MONO}`;
    ctx.fillText('REV C · 94V-0', w - st.mx, st.titleY - st.u * .01);
    ctx.restore();
    ctx.save(); ctx.fillStyle = 'rgba(242,238,225,.85)'; ctx.textAlign = 'left';
    ctx.font = `700 ${st.u * .02}px ${MONO}`;
    ctx.fillText('GND', st.mx, busY - st.u * .014);
    ctx.restore();
    if (m.note) {
      ctx.save(); ctx.fillStyle = '#c9f2da';
      ctx.font = `600 ${st.u * .028}px ${MONO}`;
      ctx.fillText(m.note, st.mx, busY + st.u * .062, st.mw);
      ctx.restore();
    }
  }});
})();
