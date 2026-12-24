/* Circuit Board: the subject as a printed circuit board seen straight
   from above — green solder mask, copper pour with clearances, traces
   routed at 0/45/90 degrees between real component bodies (chip,
   capacitor, LED, terminal block...), gold pads and vias, white
   silkscreen, and information travelling as amber light along the
   copper. The board fills the frame in both orientations; authored
   element positions are stretched to the board (grid fallback when
   they would overlap). Scene: lemo.elements[] or components[].
   t = seconds, p = beat progress. */
(() => {
  'use strict';
  const K = window.VESKit;
  const T3 = window.VESTech3D;
  const MONO = 'ui-monospace, Menlo, Consolas, monospace';
  const REFS = ['U1', 'R7', 'D3', 'C12', 'Q2', 'L5', 'J4', 'TP9'];

  VES.registerStyle('lemo:circuit-board', { draw(ctx, w, h, scene, t, progress) {
    const bp = progress == null
      ? K.clamp(t / Math.max(1, scene.durationSec || 6)) : K.clamp(progress);
    t = t || 0;
    const st = K.stage(w, h), m = scene.lemo || {}, u = st.u;
    const components = T3.extractComponents(scene);
    const items = components
      ? components.map(c => ({ kind: c.kind, label: c.label, tone: c.highlight ? 'accent' : 'main',
                               at: c.x != null ? [c.x, c.y] : null }))
      : (m.elements || []);
    const n = Math.max(items.length, 1);

    /* camera: slow top-down push + drift, board always fills frame */
    ctx.save();
    const zoom = 1 + .045 * bp + Math.sin(t * .3) * .006;
    ctx.translate(w / 2 + Math.sin(t * .22) * u * .008,
                  h / 2 + Math.cos(t * .18) * u * .006);
    ctx.scale(zoom, zoom);
    ctx.translate(-w / 2, -h / 2);

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#1c6a44'); bg.addColorStop(.55, '#14532f'); bg.addColorStop(1, '#0a3d24');
    ctx.fillStyle = bg; ctx.fillRect(-u * .1, -u * .1, w + u * .2, h + u * .2);
    /* solder-mask mottling + glass weave hint */
    const mott = K.rng(13);
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = `rgba(${mott() > .5 ? '255,255,255' : '0,40,20'},${.014 + mott() * .02})`;
      ctx.beginPath();
      ctx.ellipse(mott() * w, mott() * h, u * (.04 + mott() * .13),
                  u * (.02 + mott() * .05), mott() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.028)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < w; x += u * .018) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = 0; y < h; y += u * .018) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    ctx.restore();
    /* board edge, mounting holes, fiducials */
    ctx.strokeStyle = 'rgba(242,238,225,.35)'; ctx.lineWidth = Math.max(1.6, u * .0022);
    ctx.strokeRect(u * .028, u * .028, w - u * .056, h - u * .056);
    for (const [fx, fy] of [[.055, .05], [.945, .05], [.055, .95], [.945, .95]]) {
      ctx.fillStyle = '#05190f';
      ctx.beginPath(); ctx.arc(w * fx, h * fy, u * .017, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d9b25b'; ctx.lineWidth = u * .005; ctx.stroke();
    }
    /* stitching vias: fence along edge + sparse field */
    const via = (x, y, r) => {
      ctx.fillStyle = '#d9b25b';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0a3d24';
      ctx.beginPath(); ctx.arc(x, y, r * .45, 0, Math.PI * 2); ctx.fill();
    };
    const edge = u * .06, vstep = u * .075;
    for (let x = edge; x <= w - edge; x += vstep) { via(x, edge, u * .006); via(x, h - edge, u * .006); }
    for (let y = edge + vstep; y <= h - edge - vstep / 2; y += vstep) {
      via(edge, y, u * .006); via(w - edge, y, u * .006);
    }
    const vrand = K.rng(21);
    for (let i = 0; i < 54; i++)
      via(u * .09 + vrand() * (w - u * .18), u * .09 + vrand() * (h - u * .18), u * .0045);

    /* layout: stretch authored positions to fill, grid on overlap */
    const rect = st.vertical
      ? { x: w * .19, y: h * .20, w: w * .62, h: h * .46 }
      : { x: w * .14, y: h * .29, w: w * .72, h: h * .33 };
    let pos = null;
    if (items.every(it => it.at)) {
      const xs = items.map(it => it.at[0]), ys = items.map(it => it.at[1]);
      const span = (arr, lo, hi) => {
        const mn = Math.min(...arr), mx = Math.max(...arr);
        return v => mx - mn < 4 ? (lo + hi) / 2 : lo + (v - mn) / (mx - mn) * (hi - lo);
      };
      const fx2 = span(xs, rect.x, rect.x + rect.w);
      const fy2 = span(ys, rect.y, rect.y + rect.h);
      pos = items.map(it => [fx2(it.at[0]), fy2(it.at[1])]);
      const overlap = pos.some((a, i) => pos.some((b, j) =>
        j > i && Math.hypot(a[0] - b[0], a[1] - b[1]) < u * .3));
      if (overlap) pos = null;
    }
    if (!pos) {
      const cols = st.vertical ? Math.min(2, n) : Math.min(4, n);
      const rows = Math.ceil(n / cols);
      pos = items.map((it, i) => {
        const row = Math.floor(i / cols), col = i % cols;
        const inRow = Math.min(cols, n - row * cols);
        return [rect.x + rect.w * (inRow === 1 ? .5 : col / (inRow - 1 || 1)),
                rect.y + rect.h * (rows === 1 ? .5 : row / (rows - 1))];
      });
    }

    const minDist = pos.length > 1
      ? Math.min(...pos.flatMap((a, i) => pos.slice(i + 1)
          .map(b => Math.hypot(a[0] - b[0], a[1] - b[1]))))
      : u * .4;
    const compSize = Math.max(u * .16, Math.min(u * .28, minDist * .8));

    /* copper bus + routed traces (45-degree bends, clearance channel) */
    const busY = h * (st.vertical ? .845 : .815);
    const routes = [];
    for (let i = 0; i + 1 < pos.length; i++) {
      const [x1, y1] = pos[i], [x2, y2] = pos[i + 1];
      const midX = (x1 + x2) / 2;
      const bend = Math.min(Math.abs(y2 - y1), Math.abs(x2 - x1) * .45);
      const dirY = Math.sign(y2 - y1) || 1;
      routes.push([[x1, y1], [midX - bend / 2, y1],
                   [midX + bend / 2, y1 + dirY * bend], [midX + bend / 2, y2], [x2, y2]]);
    }
    pos.forEach(([x, y]) => routes.push([[x + compSize * .3, y + compSize * .42],
                                         [x + compSize * .3, busY]]));
    const drawRoute = (pts, style, width) => {
      ctx.strokeStyle = style; ctx.lineWidth = width;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.stroke();
    };
    routes.forEach(pts => {
      drawRoute(pts, 'rgba(5,25,15,.85)', u * .026);       /* clearance */
      drawRoute(pts, '#4aa977', u * .013);                  /* copper rim */
      drawRoute(pts, '#9fd8b4', u * .0075);                 /* copper fill */
    });
    /* bus bar: bare copper with sheen */
    ctx.save();
    ctx.fillStyle = 'rgba(5,25,15,.85)';
    ctx.fillRect(w * .07, busY - u * .02, w * .86, u * .04);
    const busGrad = ctx.createLinearGradient(0, busY - u * .013, 0, busY + u * .013);
    busGrad.addColorStop(0, '#e0a06a'); busGrad.addColorStop(.45, '#c97e4a');
    busGrad.addColorStop(1, '#9c5a2e');
    ctx.fillStyle = busGrad;
    ctx.fillRect(w * .075, busY - u * .013, w * .85, u * .026);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillRect(w * .075, busY - u * .013, w * .85, u * .006);
    ctx.restore();

    /* amber light travelling the copper, pads flash on arrival */
    const pointAt = (pts, f) => {
      let total = 0; const lens = [];
      for (let i = 1; i < pts.length; i++) {
        const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        lens.push(l); total += l;
      }
      let d = f * total;
      for (let i = 0; i < lens.length; i++) {
        if (d <= lens[i]) {
          const k = lens[i] ? d / lens[i] : 0;
          return [K.lerp(pts[i][0], pts[i + 1][0], k), K.lerp(pts[i][1], pts[i + 1][1], k)];
        }
        d -= lens[i];
      }
      return pts[pts.length - 1];
    };
    ctx.save();
    routes.forEach((pts, i) => {
      for (let p = 0; p < 2; p++) {
        const f = (t * .5 + i * .21 + p * .5) % 1;
        /* trail */
        for (let s = 0; s < 5; s++) {
          const tf = f - s * .035;
          if (tf < 0) continue;
          const [tx, ty] = pointAt(pts, tf);
          ctx.globalAlpha = .55 - s * .1;
          ctx.shadowColor = '#ffb347'; ctx.shadowBlur = u * .02;
          ctx.fillStyle = '#ffb347';
          ctx.beginPath(); ctx.arc(tx, ty, u * (.009 - s * .0012), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        const [x, y] = pointAt(pts, f);
        ctx.shadowColor = '#ffb347'; ctx.shadowBlur = u * .026;
        ctx.fillStyle = '#fff6dd';
        ctx.beginPath(); ctx.arc(x, y, u * .006, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.restore();

    /* component bodies with silkscreen + labels */
    items.forEach((item, i) => {
      const phase = Math.max(K.easeOut(K.spreadStagger(bp, i, n)), .9); /* board is populated; light arrives by pulse */
      if (phase <= 0) return;
      const [x, y] = pos[i];
      const lit = .8 + .2 * Math.sin(t * 5 + i * 2.4);
      ctx.save();
      ctx.globalAlpha = phase;
      ctx.translate(x, y + (1 - phase) * u * .04);
      drawComponent(ctx, item, compSize, u, t, lit);
      /* designator silk */
      ctx.fillStyle = 'rgba(242,238,225,.92)'; ctx.textAlign = 'left';
      ctx.font = `700 ${u * .025}px ${MONO}`;
      ctx.fillText(REFS[i % REFS.length], -compSize * .52, -compSize * .58);
      ctx.restore();
      if (item.label && phase > .6) {
        ctx.save();
        ctx.globalAlpha = phase;
        ctx.font = `700 ${u * .032}px ${MONO}`;
        const label = String(item.label).toUpperCase();
        const tw = ctx.measureText(label).width;
        const ly = y + compSize * .72;
        ctx.fillStyle = 'rgba(5,25,15,.88)';
        ctx.fillRect(x - tw / 2 - u * .018, ly - u * .033, tw + u * .036, u * .05);
        ctx.strokeStyle = 'rgba(242,238,225,.5)'; ctx.lineWidth = 1;
        ctx.strokeRect(x - tw / 2 - u * .018, ly - u * .033, tw + u * .036, u * .05);
        ctx.fillStyle = '#f2eee1'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, x, ly - u * .007);
        ctx.restore();
      }
    });
    ctx.restore(); /* camera */

    /* silkscreen title + board marks (screen space, readable) */
    ctx.save();
    ctx.fillStyle = '#f2eee1'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = `700 ${u * .042}px ${MONO}`;
    ctx.fillText(String(scene.title || '').toUpperCase(), w * .07,
                 h * (st.vertical ? .085 : .1), w * .72);
    ctx.font = `700 ${u * .024}px ${MONO}`;
    ctx.fillStyle = 'rgba(242,238,225,.8)'; ctx.textAlign = 'right';
    ctx.fillText('REV C · 94V-0', w * .93, h * (st.vertical ? .085 : .1));
    ctx.textAlign = 'left';
    ctx.fillText('GND', w * .075, busY - u * .032);
    if (m.note) {
      ctx.font = `700 ${u * .029}px ${MONO}`;
      ctx.fillStyle = '#c9f2da';
      ctx.fillText(m.note, w * .07, h * (st.vertical ? .9 : .905), w * .86);
    }
    ctx.restore();
  }});

  function drawComponent(ctx, item, size, u, t, lit) {
    const kind = String(item.kind || '').toLowerCase();
    const label = String(item.label || '').toLowerCase();
    const key = kind + ' ' + label;
    const cw = size * 1.08, ch = size * .92;
    /* silkscreen keep-out */
    ctx.strokeStyle = 'rgba(242,238,225,.55)'; ctx.lineWidth = Math.max(1.2, u * .0018);
    ctx.strokeRect(-cw / 2 - u * .022, -ch / 2 - u * .022, cw + u * .044, ch + u * .044);
    /* gold pads around the body */
    ctx.fillStyle = '#d9b25b';
    const pins = 6;
    for (let p = 0; p < pins; p++) {
      const px = -cw / 2 + cw * (p + .5) / pins;
      ctx.fillRect(px - u * .011, -ch / 2 - u * .032, u * .022, u * .034);
      ctx.fillRect(px - u * .011, ch / 2 - u * .002, u * .022, u * .034);
    }
    /* raised body: drop shadow, bevel highlight, dark package */
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = u * .03;
    ctx.shadowOffsetX = u * .012; ctx.shadowOffsetY = u * .016;
    const bodyGrad = ctx.createLinearGradient(-cw / 2, -ch / 2, cw / 2, ch / 2);
    bodyGrad.addColorStop(0, '#2a4a3a'); bodyGrad.addColorStop(.5, '#17352a');
    bodyGrad.addColorStop(1, '#0e241b');
    ctx.fillStyle = bodyGrad;
    roundRect(ctx, -cw / 2, -ch / 2, cw, ch, u * .02); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.2;
    roundRect(ctx, -cw / 2, -ch / 2, cw, ch, u * .02); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath();
    ctx.moveTo(-cw / 2 + u * .02, -ch / 2 + u * .012);
    ctx.lineTo(cw / 2 - u * .02, -ch / 2 + u * .012);
    ctx.stroke();
    /* pin-1 dot */
    ctx.fillStyle = '#d9b25b';
    ctx.beginPath(); ctx.arc(-cw / 2 + u * .032, -ch / 2 + u * .032, u * .01, 0, Math.PI * 2); ctx.fill();

    const s = size * .3;
    ctx.save();
    ctx.globalAlpha *= lit;
    if (/bolt|power|energ|bater|battery/.test(key)) {
      /* terminal block + bolt silk */
      ctx.fillStyle = '#ffb347';
      ctx.shadowColor = '#ffb347'; ctx.shadowBlur = u * .018;
      ctx.beginPath();
      ctx.moveTo(s * .25, -s * 1.15); ctx.lineTo(-s * .55, s * .25);
      ctx.lineTo(-s * .05, s * .25); ctx.lineTo(-s * .3, s * 1.15);
      ctx.lineTo(s * .6, -s * .3); ctx.lineTo(s * .08, -s * .3);
      ctx.closePath(); ctx.fill();
      for (const dx of [-.85, .85]) {
        ctx.beginPath(); ctx.arc(dx * s, -s * 1.05, s * .3, 0, Math.PI * 2);
        ctx.fillStyle = '#d9b25b'; ctx.fill();
        ctx.strokeStyle = '#7a5c1e'; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(dx * s - s * .18, -s * 1.05); ctx.lineTo(dx * s + s * .18, -s * 1.05);
        ctx.stroke();
      }
    } else if (/bulb|led|salida|output|lamp|foco/.test(key)) {
      /* LED dome with filament */
      const grad = ctx.createRadialGradient(-s * .3, -s * .5, s * .1, 0, 0, s * 1.1);
      grad.addColorStop(0, '#fff6dd'); grad.addColorStop(.55, '#ffb347');
      grad.addColorStop(1, 'rgba(255,140,40,.25)');
      ctx.fillStyle = grad;
      ctx.shadowColor = '#ffb347'; ctx.shadowBlur = u * .04;
      ctx.beginPath(); ctx.arc(0, -s * .15, s * .95, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = Math.max(1.6, u * .003);
      ctx.beginPath();
      ctx.moveTo(-s * .35, s * .75); ctx.lineTo(-s * .35, -s * .1);
      ctx.lineTo(-s * .15, -s * .45); ctx.lineTo(0, -s * .1);
      ctx.lineTo(s * .15, -s * .45); ctx.lineTo(s * .35, -s * .1);
      ctx.lineTo(s * .35, s * .75);
      ctx.stroke();
      ctx.fillStyle = '#d9b25b';
      ctx.fillRect(-s * .45, s * .85, s * .9, s * .22);
    } else if (/capacitor|condensador/.test(key)) {
      ctx.beginPath(); ctx.arc(0, 0, s * 1.05, 0, Math.PI * 2);
      ctx.fillStyle = '#22406e'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, s * .78, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke();
      ctx.strokeStyle = '#f2eee1'; ctx.lineWidth = Math.max(2, u * .004);
      ctx.beginPath();
      ctx.moveTo(-s * .55, 0); ctx.lineTo(s * .55, 0);
      ctx.moveTo(0, -s * .55); ctx.lineTo(0, s * .55);
      ctx.stroke();
    } else if (/check|inspect|test|prueba/.test(key)) {
      ctx.beginPath(); ctx.arc(0, 0, s * 1.0, 0, Math.PI * 2);
      ctx.strokeStyle = '#8fe3ff'; ctx.lineWidth = Math.max(2.4, u * .005);
      ctx.shadowColor = '#8fe3ff'; ctx.shadowBlur = u * .02;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * .55, 0); ctx.lineTo(-s * .15, s * .45); ctx.lineTo(s * .6, -s * .5);
      ctx.stroke();
    } else {
      /* processor / memory / generic QFP: die, bond wires, silk gear */
      ctx.fillStyle = '#0a1a12';
      ctx.fillRect(-s * .95, -s * .95, s * 1.9, s * 1.9);
      ctx.strokeStyle = 'rgba(143,227,255,.7)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(-s * .95, -s * .95, s * 1.9, s * 1.9);
      ctx.strokeStyle = 'rgba(217,178,91,.85)';
      for (let i = 0; i < 5; i++) {
        const d = -s * .8 + i * s * .4;
        ctx.beginPath(); ctx.moveTo(d, -s * .95); ctx.lineTo(d * .6, -s * .55); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(d, s * .95); ctx.lineTo(d * .6, s * .55); ctx.stroke();
      }
      /* rotating silk gear on the die */
      ctx.save();
      ctx.translate(0, 0); ctx.rotate(t * .9);
      ctx.strokeStyle = '#d7f5e3'; ctx.lineWidth = Math.max(2, u * .004);
      ctx.shadowColor = '#8fe3ff'; ctx.shadowBlur = u * .014;
      ctx.beginPath();
      const teeth = 9, r = s * .52;
      for (let i = 0; i < teeth; i++) {
        const a = i / teeth * Math.PI * 2, wd = Math.PI * 2 / teeth;
        for (const [da, rad] of [[0, r * .78], [wd * .3, r * .78], [wd * .45, r], [wd * .75, r], [wd * .9, r * .78]]) {
          const px = Math.cos(a + da) * rad, py = Math.sin(a + da) * rad;
          if (i === 0 && da === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
      }
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * .34, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
})();
