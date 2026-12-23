/* Tilt-shift miniature: saturated toy city, a sharp band of elements
   between blurred foreground/background, aerial model colors. */
(() => {
  'use strict';
  const P = { main: '#ff7a45', accent: '#ffd23f', soft: '#4ecdc4', ink: '#22304a' };
  VES.registerStyle('lemo:tilt-shift', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#8ec9e8'); sky.addColorStop(.45, '#cfe8f2'); sky.addColorStop(1, '#f2e3c2');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const roofColors = ['#e4572e', '#2a9d8f', '#e9c46a', '#7c5cff', '#ef476f', '#118ab2'];
    const block = (x, y, bw2, bh2, depth, color, roof) => {
      /* iso-ish toy block: front face, side face, roof */
      ctx.fillStyle = color; ctx.fillRect(x, y, bw2, bh2);
      ctx.fillStyle = 'rgba(0,0,0,.34)';
      ctx.beginPath(); ctx.moveTo(x + bw2, y); ctx.lineTo(x + bw2 + depth, y - depth * .55);
      ctx.lineTo(x + bw2 + depth, y + bh2 - depth * .55); ctx.lineTo(x + bw2, y + bh2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = roof;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + depth, y - depth * .55);
      ctx.lineTo(x + bw2 + depth, y - depth * .55); ctx.lineTo(x + bw2, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      const cols = Math.max(2, Math.floor(bw2 / (st.u * .035))), rows = Math.max(2, Math.floor(bh2 / (st.u * .045)));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
        if ((r * 7 + c * 3) % 4) ctx.fillRect(x + bw2 * (c + .25) / cols, y + bh2 * (r + .22) / rows, bw2 / cols * .45, bh2 / rows * .42);
    };
    /* blurred background skyline */
    ctx.save(); ctx.filter = `blur(${Math.max(3, st.u * .012)}px)`; ctx.globalAlpha = .9;
    const rand = K.rng(41);
    const depth = st.u * .075;
    let bx = -st.u * .03;
    for (let i = 0; bx < w; i++) {
      const bw2 = st.u * (.1 + rand() * .07);
      const bh2 = st.height * (.3 + rand() * .3);
      block(bx, st.y + st.height * .52 - bh2, bw2, bh2, depth,
        roofColors[i % roofColors.length], roofColors[(i + 2) % roofColors.length]);
      bx += bw2 + depth; /* next block's front shares this side face edge */
    }
    ctx.restore();
    /* ground plane + road through the sharp band */
    const groundY = st.y + st.height * .52;
    ctx.fillStyle = '#8fb573'; ctx.fillRect(0, groundY, w, h - groundY);
    ctx.fillStyle = '#c9cfd4'; ctx.fillRect(0, groundY, w, st.u * .05);
    ctx.fillStyle = 'rgba(34,48,74,.18)'; ctx.fillRect(0, groundY + st.u * .05, w, st.u * .012);
    ctx.save();
    ctx.fillStyle = '#5a6a84';
    ctx.beginPath();
    ctx.moveTo(0, st.y + st.height * .86); ctx.lineTo(w, st.y + st.height * .68);
    ctx.lineTo(w, st.y + st.height * 1.04); ctx.lineTo(0, st.y + st.height * 1.22);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = Math.max(2, st.u * .006);
    ctx.setLineDash([st.u * .05, st.u * .04]); ctx.lineDashOffset = -t * st.u * .5;
    ctx.beginPath(); ctx.moveTo(0, st.y + st.height * 1.04); ctx.lineTo(w, st.y + st.height * .86); ctx.stroke();
    ctx.restore();
    /* sharp band: authored elements as saturated models */
    const base = Math.min(st.width, st.height) * (st.vertical ? .96 : 1.5);
    const items = [...(m.elements || [])].sort((a, b) => a.at[0] - b.at[0]);
    /* spread pieces along the road so a train cannot hide the car behind
       it in portrait; shrink the row if it would leave the frame */
    const roadAngle = Math.atan2(-st.height * .18, w);
    const layout = items.map(item => ({
      x: st.x + item.at[0] / 100 * st.width,
      size: base * (item.size || 26) / 100 *
        (['car', 'truck'].includes(item.kind) ? .82 : item.kind === 'train' ? .88 : 1),
    }));
    for (let i = 1; i < layout.length; i++) {
      const need = (layout[i].size + layout[i - 1].size) * .52;
      if (layout[i].x - layout[i - 1].x < need) layout[i].x = layout[i - 1].x + need;
    }
    const overflow = layout.length
      ? layout[layout.length - 1].x + layout[layout.length - 1].size * .5 - (w - st.u * .03) : 0;
    if (overflow > 0) layout.forEach(q => { q.x -= overflow; });
    items.forEach((item, i) => {
      const phase = K.easeOut(K.stagger(rp, i, .13, .45));
      if (phase <= 0) return;
      const x = layout[i].x;
      const size = layout[i].size;
      const FOOT = {building:.5, train:.455, car:.36, truck:.36, house:.45, tree:.5, person:.5, castle:.475, factory:.475, bridge:.5, mountain:.425, door:.475, flag:.5, pin:.5};
      const foot = FOOT[item.kind] == null ? .45 : FOOT[item.kind];
      /* road surface line (matches the dashed centreline slope) */
      const roadY = st.y + st.height * (1.0 - .18 * (x / w));
      const seatY = item.kind === 'building' || item.kind === 'house' || item.kind === 'tree'
        ? roadY - st.u * .055 : roadY;
      const y = seatY - size * foot;
      ctx.save(); ctx.globalAlpha = phase;
      ctx.fillStyle = 'rgba(34,48,74,.28)';
      ctx.beginPath(); ctx.ellipse(x + size * .08, seatY + size * .03, size * .5, size * .09, 0, 0, Math.PI * 2); ctx.fill();
      const drop = (1 - K.backOut(phase)) * st.u * .05;
      const vehicle = ['car', 'truck', 'train'].includes(item.kind);
      ctx.save();
      ctx.translate(x, seatY); ctx.rotate(vehicle ? roadAngle * .55 : 0); ctx.translate(-x, -seatY);
      if (!vehicle) { /* iso side face: offset silhouette in shade */
        K.element(ctx, item.kind, x + size * .09, y + drop - size * .05, size,
          'rgba(34,48,74,.38)');
      }
      K.element(ctx, item.kind, x, y + drop, size, P[item.tone] || P.main,
        { outline: 'rgba(34,48,74,.85)', outlineWidth: .045 });
      ctx.restore();
      ctx.restore();
      if (phase > .85 && item.label) {
        ctx.save(); ctx.font = `700 ${st.u * .026}px sans-serif`;
        const tw = ctx.measureText(item.label).width + st.u * .036;
        ctx.fillStyle = 'rgba(255,248,230,.92)';
        K.rounded(ctx, x - tw / 2, seatY + st.u * .018, tw, st.u * .042, st.u * .01); ctx.fill();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(item.label, x, seatY + st.u * .048);
        ctx.restore();
      }
    });
    /* blurred foreground rooftops framing the bottom */
    ctx.save(); ctx.filter = `blur(${Math.max(5, st.u * .02)}px)`;
    block(-st.u * .08, h * .9, st.u * .4, h * .3, st.u * .1, '#e4572e', '#33415c');
    block(w - st.u * .36, h * .93, st.u * .44, h * .3, st.u * .1, '#118ab2', '#2a9d8f');
    ctx.restore();
    /* tilt-shift blur gradients top and bottom */
    for (const [y0, y1] of [[0, st.y + st.height * .16], [h, st.y + st.height * 1.18]]) {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, 'rgba(220,238,248,.5)'); g.addColorStop(1, 'rgba(220,238,248,0)');
      ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0));
    }
    K.vignette(ctx, w, h, .3);
    /* dark sign title, like the poster */
    ctx.save();
    ctx.font = `800 ${st.u * .052}px sans-serif`;
    const lines = K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .82, 2);
    const bw2 = Math.min(st.mw, Math.max(...lines.map(l => ctx.measureText(l).width)) + st.u * .1);
    const bh2 = st.u * (.07 + lines.length * .062);
    ctx.translate(w / 2, st.titleY + bh2 * .1); ctx.rotate(-.025);
    ctx.shadowColor = 'rgba(20,30,50,.45)'; ctx.shadowBlur = st.u * .03; ctx.shadowOffsetY = st.u * .012;
    ctx.fillStyle = '#2b2118'; K.rounded(ctx, -bw2 / 2, -bh2 / 2, bw2, bh2, st.u * .014); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.textAlign = 'center';
    lines.forEach((line, i) => {
      ctx.fillStyle = i ? '#7fe7d2' : '#ffb3a0';
      ctx.fillText(line, 0, -bh2 / 2 + st.u * (.075 + i * .062));
    });
    ctx.restore();
    /* note on a small cream tag so it survives the blur */
    if (m.note) {
      ctx.save();
      ctx.font = `700 ${st.u * .03}px sans-serif`;
      const lines = K.wrap(ctx, m.note, st.mw * .86, 2);
      const tw = Math.max(...lines.map(l => ctx.measureText(l).width)) + st.u * .07;
      const th = st.u * (.05 + lines.length * .04);
      ctx.fillStyle = 'rgba(255,248,230,.94)';
      K.rounded(ctx, w / 2 - tw / 2, st.noteY - st.u * .038, tw, th, st.u * .014); ctx.fill();
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      lines.forEach((line, i) => ctx.fillText(line, w / 2, st.noteY + i * st.u * .04));
      ctx.restore();
    }
  }});
})();
