/* Transit map: octilinear schematic on a physical sheet, river band,
   white stops, interchange capsules, lines drawn on by glowing pen tips.
   Coordinates are fitted isotropically so 45° stays 45° in both
   orientations; shared corridors are offset to parallel tracks. */
(() => {
  const P = { ink: '#1b1c1e', main: '#e3002b', accent: '#24346e', soft: '#009b77', deep: '#4a4740' };
  const LINE_COLORS = { main: '#e3002b', accent: '#24346e', soft: '#009b77', deep: '#f2a900', ink: '#7d3c98' };
  VES.registerStyle('lemo:transit-map', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress; line reveals are
       cue-aware and spread to 85%, t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    const lines = m.lines || [];
    /* table + sheet */
    ctx.fillStyle = '#8a8378'; ctx.fillRect(0, 0, w, h);
    /* portrait sheet ends above the caption zone so burned captions sit on the table */
    const sx = w * .05, sy = h * (st.vertical ? .04 : .05), sw = w * .9,
          sh = h * (st.vertical ? .66 : .82);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(sx + st.u * .012, sy + st.u * .016, sw, sh);
    ctx.fillStyle = '#f2eee5'; ctx.fillRect(sx, sy, sw, sh);
    /* portrait reserves a legend strip below the map, clear of captions */
    const rect = { x: sx + sw * .06, y: sy + sh * .19, width: sw * .88,
                   height: sh * (st.vertical ? .52 : .72) };
    /* isotropic fit of the authored network into the map rect */
    const allPts = lines.flatMap(l => l.points || []);
    const bx0 = Math.min(...allPts.map(p => p[0])) - 7, bx1 = Math.max(...allPts.map(p => p[0])) + 7;
    const by0 = Math.min(...allPts.map(p => p[1])) - 7, by1 = Math.max(...allPts.map(p => p[1])) + 7;
    const unit = Math.min(rect.width / (bx1 - bx0), rect.height / (by1 - by0));
    const ox = rect.x + (rect.width - (bx1 - bx0) * unit) / 2;
    const oy = rect.y + (rect.height - (by1 - by0) * unit) / 2;
    const px = p => ox + (p[0] - bx0) * unit;
    const py = p => oy + (p[1] - by0) * unit;
    const lineW = Math.max(5, st.u * .016);
    ctx.save();
    ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
    /* river: an octilinear band (horizontal / 45° only) with darker edges */
    const riverY = oy + (by1 - by0) * unit * .68;
    const river = [[sx - st.u * .05, riverY + st.u * .03],
      [sx + sw * .3, riverY + st.u * .03],
      [sx + sw * .42, riverY - st.u * .05],
      [sx + sw * .72, riverY - st.u * .05],
      [sx + sw * .84, riverY + st.u * .03],
      [sx + sw + st.u * .05, riverY + st.u * .03]];
    for (const [col, wid] of [['#8fb5d6', st.u * .082], ['#bcd6ea', st.u * .07]]) {
      ctx.strokeStyle = col; ctx.lineWidth = wid; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      river.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.stroke();
    }
    /* river current: pale dashes flow along the band all beat */
    ctx.save();
    ctx.strokeStyle = 'rgba(240,248,255,.8)'; ctx.lineWidth = st.u * .008;
    ctx.setLineDash([st.u * .04, st.u * .034]);
    ctx.lineDashOffset = -t * st.u * .09;
    ctx.beginPath();
    river.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#5f88ad'; ctx.font = `italic 600 ${st.u * .024}px sans-serif`;
    ctx.fillText('River', sx + sw * .15, riverY + st.u * .045);
    /* faint street grid */
    ctx.strokeStyle = 'rgba(74,71,64,.12)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      ctx.beginPath(); ctx.moveTo(rect.x + rect.width * i / 10, rect.y - sh * .06);
      ctx.lineTo(rect.x + rect.width * i / 10, rect.y + rect.height + sh * .08); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(rect.x - sw * .03, rect.y + rect.height * i / 10);
      ctx.lineTo(rect.x + rect.width + sw * .03, rect.y + rect.height * i / 10); ctx.stroke();
    }
    /* ---- geometry helpers ---- */
    const segLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const pathLen = pts => pts.reduce((s, p, i) => i ? s + segLen(pts[i - 1], p) : 0, 0);
    /* arc distance of a point projected on a polyline */
    const arcAt = (pts, q) => {
      let best = 0, bestD = 1e9, walked = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], len = segLen(a, b) || 1;
        const f = Math.max(0, Math.min(1,
          ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (len * len)));
        const d = Math.hypot(q[0] - (a[0] + (b[0] - a[0]) * f),
                             q[1] - (a[1] + (b[1] - a[1]) * f));
        if (d < bestD) { bestD = d; best = walked + len * f; }
        walked += len;
      }
      return best;
    };
    const pointAt = (pts, dist) => {
      let walked = 0;
      for (let i = 1; i < pts.length; i++) {
        const len = segLen(pts[i - 1], pts[i]);
        if (walked + len >= dist) {
          const f = len ? (dist - walked) / len : 0;
          return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f,
                  pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
        }
        walked += len;
      }
      return pts[pts.length - 1];
    };
    /* shared-corridor offsets: a segment collinear-overlapping another
       line's segment shifts to its own parallel track */
    const rawPts = lines.map(l => (l.points || []).map(p => [px(p), py(p)]));
    const sharedSegs = lines.map(() => new Set());
    const offsetPts = rawPts.map((pts, li) => {
      const offs = pts.map(() => [0, 0]);
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const d = [b[0] - a[0], b[1] - a[1]], len = Math.hypot(...d) || 1;
        const dir = [d[0] / len, d[1] / len];
        let shared = false;
        rawPts.forEach((other, oi) => {
          if (oi === li || shared) return;
          for (let j = 1; j < other.length; j++) {
            const c = other[j - 1], e = other[j];
            const od = [e[0] - c[0], e[1] - c[1]], olen = Math.hypot(...od) || 1;
            const cross = Math.abs(dir[0] * od[1] / olen - dir[1] * od[0] / olen);
            const distC = Math.abs((c[0] - a[0]) * dir[1] - (c[1] - a[1]) * dir[0]);
            const t0 = (c[0] - a[0]) * dir[0] + (c[1] - a[1]) * dir[1];
            const t1 = (e[0] - a[0]) * dir[0] + (e[1] - a[1]) * dir[1];
            if (cross < .01 && distC < 1 &&
                Math.min(Math.max(t0, t1), len) - Math.max(Math.min(t0, t1), 0) > 4)
              shared = true;
          }
        });
        if (shared) {
          sharedSegs[li].add(i);
          /* canonical direction so the two lines take opposite sides */
          const flip = (dir[0] < -0.01 || (Math.abs(dir[0]) <= 0.01 && dir[1] < 0)) ? -1 : 1;
          const n = [-dir[1] * flip, dir[0] * flip];
          const sign = li % 2 ? -1 : 1;
          const o = [n[0] * lineW * .62 * sign, n[1] * lineW * .62 * sign];
          offs[i - 1] = [offs[i - 1][0] + o[0], offs[i - 1][1] + o[1]];
          offs[i] = [offs[i][0] + o[0], offs[i][1] + o[1]];
        }
      }
      return pts.map((p, i) => [p[0] + offs[i][0], p[1] + offs[i][1]]);
    });
    /* filleted sampling: one corner radius everywhere */
    const fillet = pts => {
      if (pts.length < 3) return pts;
      const out = [pts[0]], r = lineW * 2.4;
      for (let i = 1; i < pts.length - 1; i++) {
        const a = pts[i - 1], b = pts[i], c = pts[i + 1];
        const d1 = Math.min(r, segLen(a, b) / 2), d2 = Math.min(r, segLen(b, c) / 2);
        const u1 = [(b[0] - a[0]) / (segLen(a, b) || 1), (b[1] - a[1]) / (segLen(a, b) || 1)];
        const u2 = [(c[0] - b[0]) / (segLen(b, c) || 1), (c[1] - b[1]) / (segLen(b, c) || 1)];
        const p1 = [b[0] - u1[0] * d1, b[1] - u1[1] * d1];
        const p2 = [b[0] + u2[0] * d2, b[1] + u2[1] * d2];
        out.push(p1);
        for (let k = 1; k < 6; k++) {
          const f = k / 6;
          out.push([(1 - f) * (1 - f) * p1[0] + 2 * (1 - f) * f * b[0] + f * f * p2[0],
                    (1 - f) * (1 - f) * p1[1] + 2 * (1 - f) * f * b[1] + f * f * p2[1]]);
        }
        out.push(p2);
      }
      out.push(pts[pts.length - 1]);
      return out;
    };
    /* each line draws across its own slot, last line done at 85%;
       a line's cueAt (or m.cues[li]) overrides its slot start */
    const linePhase = lines.map((l, li) => {
      const cue = K.resolveCue(l, li, m);
      if (cue != null) return K.easeInOut(K.cuePhase(bp, cue, .3));
      const span = lines.length === 1 ? .81 : .5;
      const start = lines.length === 1 ? .04
        : .04 + (.85 - span - .04) * li / (lines.length - 1);
      return K.easeInOut(K.cuePhase(bp, start, span));
    });
    const drawnLen = lines.map((l, li) =>
      pathLen(offsetPts[li]) * linePhase[li]);
    /* ---- lines ---- */
    lines.forEach((line, li) => {
      const pts = fillet(offsetPts[li]);
      if (pts.length < 2) return;
      const color = LINE_COLORS[line.tone] || P.main;
      const total = pathLen(pts), drawn = Math.min(drawnLen[li], total);
      const strokePartial = (style, width) => {
        ctx.strokeStyle = style; ctx.lineWidth = width;
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        let walked = 0;
        for (let i = 1; i < pts.length; i++) {
          const len = segLen(pts[i - 1], pts[i]);
          if (walked + len <= drawn) { ctx.lineTo(pts[i][0], pts[i][1]); walked += len; }
          else {
            const f = len ? (drawn - walked) / len : 0;
            ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f,
                       pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f);
            break;
          }
        }
        ctx.stroke();
      };
      strokePartial('rgba(242,238,229,.9)', lineW + st.u * .008);
      strokePartial(color, lineW);
      /* service flow: white dashes march along the drawn line */
      if (drawn > lineW) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,.55)';
        ctx.lineWidth = lineW * .34; ctx.lineCap = 'round';
        ctx.setLineDash([st.u * .026, st.u * .03]);
        ctx.lineDashOffset = -t * st.u * .11 - li * st.u * .02;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        let walkedF = 0;
        for (let i = 1; i < pts.length; i++) {
          const len = segLen(pts[i - 1], pts[i]);
          if (walkedF + len <= drawn) { ctx.lineTo(pts[i][0], pts[i][1]); walkedF += len; }
          else {
            const f = len ? (drawn - walkedF) / len : 0;
            ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f,
                       pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f);
            break;
          }
        }
        ctx.stroke(); ctx.restore();
      }
      /* train: a glowing three-car convoy ping-pongs along the drawn
         line for the whole beat, with a bright trail behind it */
      if (drawn > st.u * .12) {
        const cyc = (t * .13 + li * .37) % 1;
        const tri = cyc < .5 ? cyc * 2 : 2 - cyc * 2;
        const head = st.u * .05 + tri * Math.max(0, drawn - st.u * .1);
        const dirSign = cyc < .5 ? 1 : -1;
        ctx.save();
        ctx.shadowColor = color; ctx.shadowBlur = st.u * .026;
        ctx.strokeStyle = color; ctx.globalAlpha = .28;
        ctx.lineWidth = lineW * 1.3; ctx.lineCap = 'round';
        ctx.beginPath();
        const trailFrom = Math.max(0, Math.min(drawn, head - dirSign * st.u * .16));
        const trailTo = Math.max(0, Math.min(drawn, head));
        const lo = Math.min(trailFrom, trailTo), hi = Math.max(trailFrom, trailTo);
        for (let sIdx = 0; sIdx <= 8; sIdx++) {
          const [tx0, ty0] = pointAt(pts, lo + (hi - lo) * sIdx / 8);
          if (sIdx === 0) ctx.moveTo(tx0, ty0); else ctx.lineTo(tx0, ty0);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        for (let car = 0; car < 3; car++) {
          const at = Math.max(0, Math.min(drawn,
            head - dirSign * car * st.u * .042));
          const [cx2, cy2] = pointAt(pts, at);
          const r = st.u * (car === 0 ? .019 : .015)
            * (1 + .07 * Math.sin(t * 4 + car * 1.6 + li * 2));
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = color;
          ctx.lineWidth = st.u * .007;
          ctx.beginPath(); ctx.arc(cx2, cy2, r, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = color;
          ctx.beginPath(); ctx.arc(cx2, cy2, r * .42, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      if (drawn > 0 && drawn < total) {
        const tip = pointAt(pts, drawn);
        ctx.save();
        ctx.shadowColor = color; ctx.shadowBlur = st.u * .035;
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = color; ctx.lineWidth = st.u * .006;
        ctx.beginPath(); ctx.arc(tip[0], tip[1], st.u * .014, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      /* bullet beyond the terminus, clear of the stop itself */
      const a = offsetPts[li][0], b = offsetPts[li][1];
      const dl = segLen(a, b) || 1;
      const bx = a[0] - (b[0] - a[0]) / dl * st.u * .045;
      const by = a[1] - (b[1] - a[1]) / dl * st.u * .045;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(bx, by, st.u * .026, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f2eee5'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `800 ${st.u * .026}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(line.bullet || String(li + 1), bx, by + st.u * .009);
      ctx.textAlign = 'left';
    });
    /* ---- stations, by true arc-length arrival ---- */
    const stationMap = new Map();
    lines.forEach((line, li) => {
      (line.stations || []).forEach(station => {
        const key = station.at.join(',');
        if (!stationMap.has(key)) stationMap.set(key, { station, arrivals: [] });
        const q = [px(station.at), py(station.at)];
        const dist = arcAt(rawPts[li], q);
        const pos = pointAt(offsetPts[li], dist * pathLen(offsetPts[li]) / (pathLen(rawPts[li]) || 1));
        stationMap.get(key).arrivals.push({ li, dist, pos, arrived: drawnLen[li] >= dist - 1 });
      });
    });
    const placedLabels = [];
    const distToSegs = (x, y) => {
      let best = 1e9;
      rawPts.forEach(pts => {
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i], len = segLen(a, b) || 1;
          const f = Math.max(0, Math.min(1,
            ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (len * len)));
          best = Math.min(best, Math.hypot(x - (a[0] + (b[0] - a[0]) * f),
                                           y - (a[1] + (b[1] - a[1]) * f)));
        }
      });
      return best;
    };
    /* interchanges first so their labels win the clear space */
    const stationList = [...stationMap.values()]
      .sort((a, b) => b.arrivals.length - a.arrivals.length);
    stationList.forEach(({ station, arrivals }, si) => {
      const arrived = arrivals.filter(a => a.arrived);
      if (!arrived.length) return;
      const cx = arrived.reduce((s, a) => s + a.pos[0], 0) / arrived.length;
      const cy = arrived.reduce((s, a) => s + a.pos[1], 0) / arrived.length;
      /* station pulse rings out in sequence once the line arrives */
      const ring = (t * .55 + si / Math.max(1, stationList.length)) % 1;
      ctx.save();
      ctx.globalAlpha = .55 * (1 - ring);
      ctx.strokeStyle = LINE_COLORS[lines[arrived[0].li].tone] || P.main;
      ctx.lineWidth = st.u * .006;
      ctx.beginPath();
      ctx.arc(cx, cy, st.u * (.02 + ring * .045), 0, Math.PI * 2);
      ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = P.ink;
      if (arrived.length > 1) {
        /* interchange capsule: stadium over both tracks */
        const xs = arrived.map(a => a.pos[0]), ys = arrived.map(a => a.pos[1]);
        const pad = st.u * .02;
        const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad;
        const y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
        ctx.lineWidth = st.u * .007;
        K.rounded(ctx, x0, y0, x1 - x0, y1 - y0, Math.min(x1 - x0, y1 - y0) / 2);
        ctx.fill(); ctx.stroke();
      } else {
        ctx.lineWidth = st.u * .006;
        ctx.beginPath(); ctx.arc(cx, cy, st.u * .015, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
      if (!station.label) return;
      const interchange = arrivals.length > 1;
      ctx.font = `${interchange ? 700 : 600} ${st.u * .024}px sans-serif`;
      const lw = ctx.measureText(station.label).width, lh = st.u * .03;
      const gap = st.u * .026;
      const cands = [
        [gap, -lh * .3, 'left'], [-gap, -lh * .3, 'right'],
        [gap, -lh * 1.1, 'left'], [gap, lh * .7, 'left'],
        [-gap, -lh * 1.1, 'right'], [-gap, lh * .7, 'right'],
        [0, -lh * 1.25, 'center'], [0, lh * .95, 'center'],
      ];
      let best = null;
      for (const [dx, dy, align] of cands) {
        const tx = cx + dx, ty = cy + dy;
        const rx = align === 'left' ? tx : align === 'right' ? tx - lw : tx - lw / 2;
        const rectL = { x: rx, y: ty - lh * .8, w: lw, h: lh };
        let score = Math.min(distToSegs(rx + lw / 2, ty - lh * .3), st.u * .09);
        for (const other of placedLabels) {
          const overlapX = Math.min(rectL.x + rectL.w, other.x + other.w) - Math.max(rectL.x, other.x);
          const overlapY = Math.min(rectL.y + rectL.h, other.y + other.h) - Math.max(rectL.y, other.y);
          if (overlapX > 0 && overlapY > 0) score -= st.u * .2;
        }
        if (rectL.x < sx + 4 || rectL.x + rectL.w > sx + sw - 4 ||
            rectL.y < sy + sh * .17 || rectL.y + rectL.h > sy + sh - 4) score -= st.u * .2;
        if (!best || score > best.score) best = { tx, ty, align, rectL, score };
      }
      placedLabels.push(best.rectL);
      ctx.textAlign = best.align;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(242,238,229,.94)'; ctx.lineJoin = 'round';
      ctx.strokeText(station.label, best.tx, best.ty);
      ctx.fillStyle = P.ink;
      ctx.fillText(station.label, best.tx, best.ty);
      ctx.textAlign = 'left';
    });
    /* line labels along their longest segment, once the pen has passed */
    lines.forEach((line, li) => {
      if (!line.label) return;
      const pts = offsetPts[li];
      let bestI = 1, bestLen = 0, walked = 0, bestWalked = 0;
      for (let i = 1; i < pts.length; i++) {
        const len = segLen(pts[i - 1], pts[i]);
        /* prefer a segment this line owns outright: labels on a shared
           corridor collide with the other line's label */
        const score = len * (sharedSegs[li].has(i) ? .35 : 1);
        if (score > bestLen) { bestLen = score; bestI = i; bestWalked = walked; }
        walked += len;
      }
      bestLen = segLen(pts[bestI - 1], pts[bestI]);
      if (drawnLen[li] < bestWalked + bestLen * .5) return;
      const a = pts[bestI - 1], b = pts[bestI];
      const mxp = (a[0] + b[0]) / 2, myp = (a[1] + b[1]) / 2;
      const dl = segLen(a, b) || 1;
      const n = [-(b[1] - a[1]) / dl, (b[0] - a[0]) / dl];
      const lx = mxp + n[0] * st.u * .035, ly = myp + n[1] * st.u * .035;
      const color = LINE_COLORS[line.tone] || P.main;
      ctx.font = `700 ${st.u * .025}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(242,238,229,.94)'; ctx.lineJoin = 'round';
      ctx.strokeText(line.label, lx, ly);
      ctx.fillStyle = color;
      ctx.fillText(line.label, lx, ly);
      ctx.textAlign = 'left';
    });
    ctx.restore();
    /* legend in the sheet's free space (right in landscape, below in portrait) */
    const mapRight = ox + (bx1 - bx0) * unit, mapBottom = oy + (by1 - by0) * unit;
    const legendW = st.u * .52, legendH = st.u * (.055 + lines.length * .058);
    let legendX = null, legendY = null;
    if (sx + sw - mapRight > legendW + st.u * .06) {
      legendX = mapRight + st.u * .04; legendY = rect.y + st.u * .02;
    } else if (st.vertical) {
      /* reserved strip below the portrait map, above the caption zone */
      legendX = sx + sw * .06; legendY = rect.y + rect.height + st.u * .035;
    } else if (sy + sh - mapBottom > legendH + st.u * .04) {
      legendX = sx + sw * .06; legendY = mapBottom + st.u * .03;
    }
    if (legendX != null && lines.length) {
      ctx.fillStyle = P.paper || '#f2eee5';
      ctx.fillRect(legendX, legendY, legendW, legendH);
      ctx.strokeStyle = P.ink; ctx.lineWidth = 1.6;
      ctx.strokeRect(legendX, legendY, legendW, legendH);
      ctx.fillStyle = P.ink; ctx.font = `800 ${st.u * .024}px sans-serif`;
      ctx.fillText('LINES', legendX + st.u * .03, legendY + st.u * .04);
      lines.forEach((line, li) => {
        const y = legendY + st.u * (.088 + li * .058);
        const color = LINE_COLORS[line.tone] || P.main;
        ctx.save(); ctx.globalAlpha = .25 + .75 * linePhase[li];
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(legendX + st.u * .05, y - st.u * .008, st.u * .024, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `800 ${st.u * .024}px sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(line.bullet || String(li + 1), legendX + st.u * .05, y);
        ctx.textAlign = 'left';
        ctx.fillStyle = P.ink; ctx.font = `600 ${st.u * .026}px sans-serif`;
        ctx.fillText(line.label || '', legendX + st.u * .095, y);
        ctx.restore();
      });
    }
    /* cartouche sized to its title, with an ink bar */
    ctx.font = `800 ${st.u * .045}px sans-serif`;
    const titleW = ctx.measureText(scene.title).width;
    ctx.font = `600 ${st.u * .024}px sans-serif`;
    const noteW = ctx.measureText(m.note || 'Schematic — not to scale').width;
    const cartW = Math.min(sw * .91, Math.max(titleW, noteW) + sw * .09);
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2;
    ctx.strokeRect(sx + sw * .045, sy + sh * .045, cartW, sh * .13);
    ctx.fillStyle = P.ink;
    ctx.fillRect(sx + sw * .045, sy + sh * .045, st.u * .014, sh * .13);
    ctx.font = `800 ${st.u * .045}px sans-serif`;
    ctx.fillText(scene.title, sx + sw * .075, sy + sh * .1);
    ctx.fillStyle = P.deep; ctx.font = `600 ${st.u * .024}px sans-serif`;
    ctx.fillText(m.note || 'Schematic — not to scale', sx + sw * .075, sy + sh * .145);
    /* idle motion lives on the lines themselves (trains, flow dashes,
       station pulses, river current) — nothing drifts into the
       caption zone at the sheet's foot */
  }});
})();
