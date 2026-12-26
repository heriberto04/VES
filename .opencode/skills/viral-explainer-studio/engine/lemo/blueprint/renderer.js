/* Blueprint: white technical line work on a cyanotype sheet. Closed
   authored outlines extrude obliquely (depth factor animates 0 -> .5,
   paper fill occludes, side edges connect front/back) so the drawing
   gains volume without ever becoming a shaded 3D render; centre lines,
   detail, hatching and dimensions draw on in drafting order with a
   glowing nib. Numbered balloons, a general-notes column, a title
   block and one red stamp (the single non-blue colour) complete the
   sheet. With styleScene.components[] the subject is the exploded
   volumetric model from vendor/tech3d.js traced in white line work
   with balloon leaders. Scene: lemo {figure, note, paths[]} and/or
   components[]. t = seconds, p = beat progress. */
(() => {
  'use strict';
  const K = window.VESKit;
  const T3 = window.VESTech3D;
  const LAYERS = ['center', 'outline', 'detail', 'hatch', 'dimension'];
  const WEIGHTS = [1, 2.6, 1.7, .95, 1.2];

  VES.registerStyle('lemo:blueprint', { draw(ctx, w, h, scene, t, progress) {
    const bp = progress == null
      ? K.clamp(t / Math.max(1, scene.durationSec || 6)) : K.clamp(progress);
    t = t || 0;
    const m = scene.lemo || {};
    const vertical = h > w, u = Math.min(w, h);
    /* dark drafting table + cyanotype sheet */
    ctx.fillStyle = '#0d1116'; ctx.fillRect(0, 0, w, h);
    const edge = u * .022;
    const paper = ctx.createLinearGradient(0, 0, w, h);
    paper.addColorStop(0, '#2a58a6'); paper.addColorStop(.52, '#1d4076'); paper.addColorStop(1, '#132e5b');
    ctx.fillStyle = paper;
    ctx.fillRect(edge, edge, w - 2 * edge, h - 2 * edge);
    /* coating streaks + fibre specks, deterministic */
    ctx.save();
    ctx.beginPath(); ctx.rect(edge, edge, w - 2 * edge, h - 2 * edge); ctx.clip();
    const rand = K.rng(831);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = rand() > .5 ? 'rgba(180,214,255,.05)' : 'rgba(0,12,47,.09)';
      ctx.fillRect(edge + rand() * (w - 2 * edge), edge + rand() * (h - 2 * edge),
                   1 + rand() * u * .012, 1.4);
    }
    /* fold crease */
    ctx.strokeStyle = 'rgba(231,240,249,.10)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(w * .68, edge); ctx.lineTo(w * .64, h - edge); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,12,47,.22)';
    ctx.beginPath(); ctx.moveTo(w * .685, edge); ctx.lineTo(w * .645, h - edge); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(148,184,223,.75)'; ctx.lineWidth = Math.max(1, u * .0012);
    ctx.strokeRect(edge * 1.7, edge * 1.7, w - 3.4 * edge, h - 3.4 * edge);

    /* header */
    ctx.save();
    ctx.fillStyle = '#e7f0f9'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = `400 ${u * .045}px Architects, Arial, sans-serif`;
    const heading = T3.wrapText(ctx, scene.title || '', w * (vertical ? .86 : .6), 2);
    const top = h * (vertical ? .072 : .085);
    heading.forEach((line, i) => ctx.fillText(line, w * .055, top + i * u * .05));
    ctx.font = `700 ${u * .025}px B612Mono, ui-monospace, monospace`;
    ctx.fillStyle = 'rgba(231,240,249,.78)';
    ctx.fillText(`DRAFTING SHEET · FIG. ${m.figure || 1} · EXPLODED VIEW`,
                 w * .055, top + u * (.042 + .05 * Math.max(0, heading.length - 1)));
    ctx.restore();

    const figRect = vertical
      ? { x: w * .04, y: h * .125, w: w * .60, h: h * .68 }
      : { x: w * .035, y: h * .15, w: w * .605, h: h * .70 };
    const extraLine = heading.length > 1 ? .05 * u : 0;
    figRect.y += extraLine;
    figRect.h -= extraLine;
    const components = T3.extractComponents(scene);
    if (!components && vertical) { figRect.x = w * .055; figRect.w = w * .89; figRect.h = h * .64 - extraLine; }
    if (components) {
      T3.drawExploded(ctx, w, h, {
        mode: 'blueprint', components, t, p: bp,
        rect: vertical ? figRect : { x: w * .03, y: h * .14, w: w * .545, h: h * .72 },
        labelX: vertical ? w * .675 : w * .61,
      });
    } else {
      drawPaths(ctx, w, h, m, t, bp, figRect, u, vertical);
    }

    /* general notes + title block (right column landscape, bottom portrait) */
    const colX = vertical ? w * .055 : (components ? w * .83 : w * .705);
    const colW = vertical ? w * .89 : (components ? w * .135 : w * .255);
    const notesY = vertical ? h * .835 : h * .17;
    ctx.save();
    ctx.fillStyle = '#e7f0f9'; ctx.textAlign = 'left';
    ctx.font = `800 ${u * .027}px B612Mono, ui-monospace, monospace`;
    ctx.fillText('GENERAL NOTES', colX, notesY);
    ctx.strokeStyle = 'rgba(231,240,249,.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(colX, notesY + u * .014);
    ctx.lineTo(colX + colW, notesY + u * .014); ctx.stroke();
    ctx.font = `600 ${u * .026}px B612, Arial, sans-serif`;
    const noteP = K.clamp((bp - .45) / .4);
    const noteText = String(m.note || '');
    const shown = noteText.slice(0, Math.floor(noteText.length * noteP));
    T3.wrapText(ctx, shown, colW, vertical ? 2 : 4)
      .forEach((line, i) => ctx.fillText(line, colX, notesY + u * (.052 + i * .038)));
    if (!vertical && !components) {
      ctx.font = `600 ${u * .023}px B612Mono, ui-monospace, monospace`;
      ctx.fillStyle = 'rgba(231,240,249,.66)';
      ['1. CENTRE LINES FIRST', '2. OUTLINES EXTRUDED', '3. DIMENSIONS LAST']
        .forEach((line, i) => ctx.fillText(line, colX, notesY + u * (.24 + i * .04)));
      /* scale bar fills the column like a real sheet */
      const sbY = notesY + u * .42;
      ctx.fillStyle = 'rgba(231,240,249,.85)';
      ctx.font = `700 ${u * .023}px B612Mono, ui-monospace, monospace`;
      ctx.fillText('SCALE BAR', colX, sbY);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(231,240,249,.25)' : '#e7f0f9';
        ctx.fillRect(colX + i * colW / 5, sbY + u * .018, colW / 5, u * .02);
      }
      ctx.strokeStyle = 'rgba(231,240,249,.7)'; ctx.lineWidth = 1.2;
      ctx.strokeRect(colX, sbY + u * .018, colW, u * .02);
      ctx.fillStyle = 'rgba(231,240,249,.75)';
      ctx.fillText('0', colX, sbY + u * .068);
      ctx.textAlign = 'right';
      ctx.fillText('100', colX + colW, sbY + u * .068);
      ctx.textAlign = 'left';
    }
    /* title block */
    const tbY = vertical ? h * .905 : h * .70, tbH = u * (vertical ? .075 : .17);
    ctx.strokeStyle = '#e7f0f9'; ctx.lineWidth = 1.6;
    ctx.strokeRect(colX, tbY, colW, tbH);
    ctx.beginPath();
    ctx.moveTo(colX, tbY + tbH * .42); ctx.lineTo(colX + colW, tbY + tbH * .42);
    if (!vertical) {
      ctx.moveTo(colX, tbY + tbH * .72); ctx.lineTo(colX + colW, tbY + tbH * .72);
      ctx.moveTo(colX + colW * .55, tbY + tbH * .72);
      ctx.lineTo(colX + colW * .55, tbY + tbH);
    }
    ctx.stroke();
    ctx.fillStyle = '#e7f0f9';
    ctx.font = `800 ${u * .028}px B612, Arial, sans-serif`;
    ctx.fillText(String(scene.title || '').toUpperCase().slice(0, 26),
                 colX + u * .016, tbY + tbH * .30, colW - u * .03);
    ctx.font = `700 ${u * .023}px B612Mono, ui-monospace, monospace`;
    ctx.fillText(`FIG. ${m.figure || 1} · SHEET 1 OF 1`, colX + u * .016, tbY + tbH * .62, colW - u * .03);
    if (!vertical) {
      ctx.fillText('SCALE —', colX + u * .016, tbY + tbH * .90);
      ctx.fillText('REV. A', colX + colW * .58, tbY + tbH * .90);
    }
    ctx.restore();

    /* the one non-blue colour: red stamp, lands late */
    const stampP = K.backOut(K.clamp((bp - .78) / .16));
    if (stampP > 0) {
      ctx.save();
      ctx.translate(vertical ? w * .82 : (components ? w * .13 : w * .60),
                    vertical ? h * .78 : h * .86);
      ctx.rotate(-.21); ctx.scale(stampP, stampP);
      ctx.globalAlpha = .88;
      ctx.strokeStyle = '#d63a2a'; ctx.lineWidth = Math.max(2, u * .004);
      ctx.beginPath(); ctx.arc(0, 0, u * .052, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, u * .042, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#d63a2a'; ctx.textAlign = 'center';
      ctx.font = `800 ${u * .024}px B612Mono, ui-monospace, monospace`;
      ctx.fillText(`FIG. ${m.figure || 1}`, 0, u * .009);
      ctx.restore();
    }
  }});

  function drawPaths(ctx, w, h, m, t, bp, rect, u, vertical) {
    const paths = (m.paths || []).map(path => ({
      layer: path.layer, order: Math.max(0, LAYERS.indexOf(path.layer)),
      pts: path.points || [],
    })).sort((a, b) => a.order - b.order);
    if (!paths.length) return;
    const all = paths.flatMap(p => p.pts);
    const x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0]));
    const y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1]));
    const bw = Math.max(x1 - x0, 1), bh = Math.max(y1 - y0, 1);
    /* oblique depth eats into the rect: reserve its offset */
    const depth = (0.15 + 0.85 * K.easeInOut(K.clamp((bp - .12) / .6)))
      * (1 + Math.sin(t * .3) * .05);
    const dx = u * .052 * depth, dy = -u * .038 * depth;
    // Include the camera drift and stroke width in the fit at maximum zoom.
    const margin = u * .015;
    const scale = Math.min((rect.w - Math.abs(dx) - 2 * margin) / bw,
                           (rect.h - Math.abs(dy) - 2 * margin) / bh) * (.975 + .025 * bp);
    const ox = rect.x + (rect.w - bw * scale) / 2 - x0 * scale - dx / 2
      + Math.sin(t * .4) * u * .004;
    const oy = rect.y + (rect.h - bh * scale) / 2 - y0 * scale - dy / 2
      + Math.cos(t * .33) * u * .003;
    const P = ([x, y], back) => [ox + x * scale + (back ? dx : 0),
                                  oy + y * scale + (back ? dy : 0)];
    const lengths = paths.map(path => path.pts.slice(1)
      .reduce((s, pt, i) => s + Math.hypot(pt[0] - path.pts[i][0], pt[1] - path.pts[i][1]), 0));
    const total = lengths.reduce((s, n) => s + n, 0) || 1;
    const inkP = K.clamp((bp - .02) / .8);
    let remaining = total * inkP;
    const inked = lengths.map(len => {
      const amt = Math.max(0, Math.min(len, remaining));
      remaining -= len;
      return amt;
    });
    const isClosed = path => path.pts.length > 2 &&
      Math.hypot(path.pts[0][0] - path.pts[path.pts.length - 1][0],
                 path.pts[0][1] - path.pts[path.pts.length - 1][1]) < .6;
    const strokePartial = (pts, amt, back) => {
      if (amt <= 0) return null;
      let left = amt, head = P(pts[0], back);
      ctx.beginPath(); ctx.moveTo(...head);
      for (let i = 1; i < pts.length; i++) {
        const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (len > left) {
          const f = len ? left / len : 0;
          head = P([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f,
                    pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f], back);
          ctx.lineTo(...head);
          break;
        }
        head = P(pts[i], back);
        ctx.lineTo(...head);
        left -= len;
      }
      ctx.stroke();
      return head;
    };

    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    let balloon = 0;
    paths.forEach((path, pi) => {
      const amt = inked[pi], full = amt >= lengths[pi] - 1e-6;
      if (amt <= 0) return;
      const closed = isClosed(path);
      /* centre lines: long-short dash, marching */
      if (path.order === 0) {
        ctx.save();
        ctx.globalAlpha = .55; ctx.strokeStyle = '#e7f0f9';
        ctx.lineWidth = WEIGHTS[0] * u * .0016;
        ctx.setLineDash([u * .02, u * .008, u * .004, u * .008]);
        ctx.lineDashOffset = -t * u * .02;
        strokePartial(path.pts, amt, false);
        ctx.restore();
        return;
      }
      if (path.order === 1 && closed) {
        /* extruded solid: back face, side walls, paper-filled front */
        const front = path.pts.map(pt => P(pt, false));
        const back = path.pts.map(pt => P(pt, true));
        if (full) {
          ctx.save();
          ctx.beginPath();
          back.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
          ctx.closePath();
          ctx.fillStyle = '#173a6e'; ctx.fill();
          ctx.strokeStyle = 'rgba(231,240,249,.65)';
          ctx.lineWidth = WEIGHTS[1] * u * .0013; ctx.stroke();
          /* side walls */
          ctx.fillStyle = 'rgba(94,140,205,.34)';
          for (let i = 0; i < front.length - 1; i++) {
            ctx.beginPath();
            ctx.moveTo(...front[i]); ctx.lineTo(...front[i + 1]);
            ctx.lineTo(...back[i + 1]); ctx.lineTo(...back[i]);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(231,240,249,.5)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(...front[i]); ctx.lineTo(...back[i]); ctx.stroke();
          }
          ctx.beginPath();
          front.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
          ctx.closePath();
          ctx.fillStyle = pi % 2 ? '#24508f' : '#2a58a6'; ctx.fill();
          ctx.strokeStyle = '#e7f0f9';
          ctx.lineWidth = WEIGHTS[1] * u * .0018; ctx.stroke();
          ctx.restore();
          /* numbered balloon on a leader */
          balloon++;
          const cx = front.reduce((s, p) => s + p[0], 0) / front.length;
          const cy = front.reduce((s, p) => s + p[1], 0) / front.length;
          const bx = Math.min(rect.x + rect.w - u * .03, cx + u * .11);
          const by = Math.max(rect.y + u * .035, cy - u * .085);
          ctx.save();
          ctx.strokeStyle = 'rgba(231,240,249,.8)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(bx, by); ctx.stroke();
          ctx.beginPath(); ctx.arc(bx, by, u * .024, 0, Math.PI * 2);
          ctx.fillStyle = '#18336b'; ctx.fill();
          ctx.strokeStyle = '#e7f0f9'; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = '#e7f0f9'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `800 ${u * .026}px B612Mono, ui-monospace, monospace`;
          ctx.fillText(String(balloon), bx, by + 1);
          ctx.restore();
          return;
        }
      }
      /* detail / hatch / dimension / open outlines on the front face */
      ctx.save();
      ctx.globalAlpha = path.order === 3 ? .8 : .95;
      ctx.strokeStyle = '#e7f0f9';
      ctx.lineWidth = WEIGHTS[path.order] * u * .0017;
      if (path.order === 4) ctx.setLineDash([]);
      const head = strokePartial(path.pts, amt, false);
      ctx.setLineDash([]);
      if (path.order === 4 && full) {
        /* dimension end ticks, pulsing */
        const tick = u * .013 * (1 + .25 * Math.sin(t * 3 + pi));
        ctx.lineWidth = WEIGHTS[4] * u * .002;
        for (const [a, b] of [[path.pts[0], path.pts[1]],
                              [path.pts[path.pts.length - 1], path.pts[path.pts.length - 2]]]) {
          const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const nx = -(b[1] - a[1]) / d * tick, ny = (b[0] - a[0]) / d * tick;
          const [ax, ay] = P(a, false);
          ctx.beginPath(); ctx.moveTo(ax - nx, ay - ny); ctx.lineTo(ax + nx, ay + ny); ctx.stroke();
        }
      }
      if (inkP < 1 && !full && head) {
        ctx.shadowColor = '#bfe0ff'; ctx.shadowBlur = u * .02;
        ctx.fillStyle = '#f3fbff';
        ctx.beginPath(); ctx.arc(head[0], head[1], u * .007, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });
    /* inspection flow: glow dots travel finished outlines */
    const outlines = paths.filter((path, pi) => path.order === 1 && inked[pi] > 0);
    if (outlines.length) {
      ctx.save();
      for (let d = 0; d < 3; d++) {
        const path = outlines[d % outlines.length];
        const f = (t * .14 + d / 3) % 1;
        const idx = Math.min(path.pts.length - 2, Math.floor(f * (path.pts.length - 1)));
        const local = f * (path.pts.length - 1) - idx;
        const pt = [lerp2(path.pts[idx][0], path.pts[idx + 1][0], local),
                    lerp2(path.pts[idx][1], path.pts[idx + 1][1], local)];
        const [gx, gy] = P(pt, false);
        ctx.shadowColor = '#9fd0ff'; ctx.shadowBlur = u * .022;
        ctx.fillStyle = '#eaf6ff';
        ctx.beginPath(); ctx.arc(gx, gy, u * .008, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    function lerp2(a, b, f) { return a + (b - a) * f; }
  }
})();
