/* Pen plotter: sepia contour field on graph paper, elements revealed
   stroke by stroke behind a traveling red pen. */
(() => {
  'use strict';
  const K = window.VESKit;
  const P = { main: '#5a3a22', accent: '#8a5a33', soft: '#b07a45' };
  const INK = '#4a2f1c';
  VES.registerStyle('lemo:pen-plotter', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#efe6d4'; ctx.fillRect(0, 0, w, h);
    /* graph paper */
    ctx.save(); ctx.lineWidth = 1;
    const minor = st.u * .032, major = minor * 5;
    ctx.strokeStyle = 'rgba(138,90,51,.14)';
    for (let x = 0; x < w; x += minor) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += minor) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(138,90,51,.3)';
    for (let x = 0; x < w; x += major) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += major) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.restore();
    /* topographic contours, drawn progressively with t, clipped inside
       the registration frame so they never cross title or note */
    const frame = { x: st.mx * .6, y: st.y - st.u * .06,
                    w: w - st.mx * 1.2, h: st.noteY - st.u * .025 - (st.y - st.u * .06) };
    const cx = w * .62, cy = frame.y + frame.h * .52;
    ctx.save();
    ctx.beginPath(); ctx.rect(frame.x, frame.y, frame.w, frame.h); ctx.clip();
    ctx.strokeStyle = 'rgba(110,68,34,.42)'; ctx.lineWidth = 1.1;
    const rings = 20, drawn = Math.max(2, Math.floor(rings * K.clamp(rp * 1.15)));
    for (let i = 1; i <= drawn; i++) {
      const r = i * st.u * .02;
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + .1; a += .12) {
        const wob = 1 + .06 * Math.sin(a * 3 + i * .7) + .03 * Math.sin(a * 5 - i);
        const px = cx + Math.cos(a) * r * 1.12 * wob;
        const py = cy + Math.sin(a) * r * .92 * wob;
        a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
    }
    /* second hill, lower left, inside the frame */
    ctx.strokeStyle = 'rgba(122,79,43,.38)';
    for (let i = 1; i <= Math.floor(drawn * .55); i++) {
      const r = i * st.u * .032;
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + .1; a += .14) {
        const wob = 1 + .12 * Math.sin(a * 2 + i);
        const px = frame.x + frame.w * .16 + Math.cos(a) * r * 1.15 * wob;
        const py = frame.y + frame.h * .86 + Math.sin(a) * r * .85 * wob;
        a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
    /* hairline joining the four registration marks */
    ctx.save(); ctx.strokeStyle = 'rgba(74,47,28,.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(frame.x, frame.y, frame.w, frame.h);
    ctx.restore();
    /* registration marks */
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    for (const [rx, ry] of [[st.mx * .6, st.y - st.u * .06], [w - st.mx * .6, st.y - st.u * .06],
                            [st.mx * .6, st.noteY - st.u * .025], [w - st.mx * .6, st.noteY - st.u * .025]]) {
      ctx.beginPath(); ctx.arc(rx, ry, st.u * .016, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rx - st.u * .026, ry); ctx.lineTo(rx + st.u * .026, ry);
      ctx.moveTo(rx, ry - st.u * .026); ctx.lineTo(rx, ry + st.u * .026);
      ctx.stroke();
    }
    ctx.restore();
    K.title(ctx, st, scene.title, INK,
            { font: "'Courier New', monospace", weight: 700, size: .05 });
    /* elements hatched in behind a left-to-right pen sweep */
    const base = Math.min(st.width, st.height);
    let penX = null, penY = null, restX = w * .8, restY = frame.y + frame.h * .2;
    (m.elements || []).forEach((item, i) => {
      const ph = K.spreadStagger(bp, i, m.elements.length, { end: 1 });
      if (ph <= 0) return;
      const x = st.x + item.at[0] / 100 * st.width;
      const y = frame.y + frame.h * .08 + item.at[1] / 100 * frame.h * .8;
      const size = base * (item.size || 26) / 100 * (st.vertical ? 1.18 : 1.5);
      const col = P[item.tone] || P.main;
      /* paper mask clears contours under the element so it sits on clean
         paper; it is clipped to the reveal so no blank silhouette is
         erased ahead of the pen. Hatch stays inside the outline. */
      const box = Math.ceil(size * 1.5);
      const off = document.createElement('canvas'); off.width = off.height = box;
      const oc = off.getContext('2d');
      K.element(oc, item.kind, box / 2, box / 2, size, col);
      K.element(oc, item.kind, box / 2, box / 2, size * .93, '#efe6d4');
      oc.save();
      oc.globalCompositeOperation = 'source-atop';
      oc.strokeStyle = col; oc.lineWidth = 1.2; oc.globalAlpha = .65;
      for (let d = -size * .55; d < size * .55; d += st.u * .016) {
        oc.beginPath();
        oc.moveTo(box / 2 + d, box / 2 + size * .42);
        oc.lineTo(box / 2 + d + size * .38, box / 2 - size * .42);
        oc.stroke();
      }
      oc.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - size * .58, y - size * .8, size * 1.16 * ph, size * 1.6);
      ctx.clip();
      K.element(ctx, item.kind, x, y, size * 1.06, '#efe6d4', { alpha: .96 });
      ctx.globalAlpha = .96;
      ctx.drawImage(off, x - box / 2, y - box / 2);
      ctx.restore();
      /* pen tip rides the reveal frontier at the element's mid-height,
         exactly where new ink is appearing */
      if (ph < 1) { penX = x - size * .58 + size * 1.16 * ph; penY = y + size * .05; }
      restX = x + size * .55; restY = y + size * .05;
      if (ph > .9 && item.label) {
        ctx.save();
        ctx.font = `700 ${st.u * .026}px sans-serif`; ctx.textAlign = 'center';
        const tw = Math.min(st.u * .42, ctx.measureText(item.label).width);
        ctx.fillStyle = 'rgba(239,230,212,.92)';
        ctx.fillRect(x - tw / 2 - 5, y + size * .6, tw + 10, st.u * .042);
        ctx.fillStyle = INK;
        ctx.fillText(item.label, x, y + size * .6 + st.u * .031, st.u * .42);
        ctx.restore();
      }
    });
    /* the pen: black holder, red tip, at the drawing frontier; when the
       drawing is done it rests on the last element's outline */
    const px = penX != null ? penX : restX;
    const py = penY != null ? penY : restY;
    /* the machine is in the shot: gantry beam + carriage over the pen */
    ctx.save();
    ctx.fillStyle = '#3a3a3e';
    ctx.fillRect(frame.x - st.u*.02, py - st.u*.19, frame.w + st.u*.04, st.u*.018);
    ctx.fillStyle = '#55555a';
    ctx.fillRect(frame.x - st.u*.02, py - st.u*.19, frame.w + st.u*.04, st.u*.005);
    ctx.fillStyle = '#26262a';
    K.rounded(ctx, px - st.u*.04, py - st.u*.2, st.u*.08, st.u*.04, st.u*.008); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(px, py);
    ctx.fillStyle = 'rgba(74,47,28,.25)';
    ctx.beginPath(); ctx.ellipse(st.u * .02, st.u * .012, st.u * .045, st.u * .012, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1c1e';
    ctx.beginPath();
    ctx.moveTo(-st.u * .024, -st.u * .17); ctx.lineTo(st.u * .024, -st.u * .17);
    ctx.lineTo(st.u * .015, -st.u * .05); ctx.lineTo(-st.u * .015, -st.u * .05);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d92315';
    ctx.beginPath();
    ctx.moveTo(-st.u * .015, -st.u * .05); ctx.lineTo(st.u * .015, -st.u * .05);
    ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
    K.note(ctx, st, m.note, INK, { font: "'Courier New', monospace", weight: 700 });
    K.grain(ctx, w, h, .8, 31);
  }});
})();
