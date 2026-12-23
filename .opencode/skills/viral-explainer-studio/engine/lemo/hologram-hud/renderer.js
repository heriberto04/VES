/* Hologram HUD: cyan wireframe elements projected over a dark volume,
   elliptical emitter disc, target brackets and mono data readouts.
   Elements are hollow line-work (never solid fills), laid out with a
   separation pass so brackets, labels and the disc never stack. */
(() => {
  'use strict';
  const P = { main: '#7fe7ff', accent: '#2fd8f2', soft: '#b8f4ff', ink: '#dff8ff', warm: '#ffb547' };
  const MONO = 'ui-monospace, Menlo, Consolas, monospace';
  VES.registerStyle('lemo:hologram-hud', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const p = bp;
    const bg = ctx.createRadialGradient(w / 2, h * .42, st.u * .08, w / 2, h * .5, Math.max(w, h) * .78);
    bg.addColorStop(0, '#07242e'); bg.addColorStop(.55, '#03141b'); bg.addColorStop(1, '#010608');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    /* background dot grid (parallax layer), not ruled lines */
    ctx.save(); ctx.fillStyle = 'rgba(110,220,250,.16)';
    const step = st.u * .062;
    for (let x = st.mx; x < w - st.mx; x += step)
      for (let y = st.y - st.u * .04; y < st.noteY - st.u * .05; y += step) {
        ctx.beginPath(); ctx.arc(x, y, Math.max(1, st.u * .0022), 0, Math.PI * 2); ctx.fill();
      }
    ctx.restore();
    /* corner brackets */
    ctx.save(); ctx.strokeStyle = 'rgba(127,231,255,.55)'; ctx.lineWidth = Math.max(1.5, st.u * .003);
    const bx = st.mx * .55, by = h * .035, bl = st.u * .045;
    for (const [cx, cy, sx, sy] of [[bx, by, 1, 1], [w - bx, by, -1, 1], [bx, st.noteY + h * .055, 1, -1], [w - bx, st.noteY + h * .055, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + sx * bl, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * bl); ctx.stroke();
    }
    ctx.restore();
    /* emitter disc low in the frame but clear of the note band: the note
       sits above st.noteY, so the disc must end above that too */
    const discY = h * (st.vertical ? .645 : .685);
    const discRx = Math.min(st.width * .36, st.u * .4);
    const discRy = Math.min(discRx * .19, st.u * .055);
    const cone = ctx.createLinearGradient(0, st.y, 0, discY);
    cone.addColorStop(0, 'rgba(47,216,242,0)'); cone.addColorStop(1, 'rgba(47,216,242,.10)');
    ctx.fillStyle = cone;
    ctx.beginPath(); ctx.moveTo(w / 2 - discRx * .5, st.y + st.height * .1);
    ctx.lineTo(w / 2 + discRx * .5, st.y + st.height * .1);
    ctx.lineTo(w / 2 + discRx, discY); ctx.lineTo(w / 2 - discRx, discY); ctx.closePath(); ctx.fill();
    /* layout: authored positions, sizes capped, then pairwise separation
       so target brackets never overlap each other or the disc */
    const items = m.elements || [];
    const base = Math.min(st.width, st.height) * (st.vertical ? .84 : 1.14);
    const placed = items.map(item => {
      const size = Math.min(base * (item.size || 26) / 100, st.u * .37);
      return {
        item, size, rr: size * .6,
        x: st.x + item.at[0] / 100 * st.width,
        y: st.y + item.at[1] / 100 * st.height * (st.vertical ? 1.08 : 1),
      };
    });
    const clampPlaced = q => {
      q.x = Math.max(st.mx + q.rr * .8, Math.min(w - st.mx - q.rr * .8, q.x));
      q.y = Math.max(st.y + q.rr * .55, Math.min(discY - discRy - q.rr - st.u * .055, q.y));
    };
    for (let iter = 0; iter < 40; iter++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i], b = placed[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        const min = a.rr + b.rr + st.u * .035;
        if (dist < min) {
          if (dist < .001) { dx = 1; dy = .4; dist = Math.hypot(dx, dy); }
          const push = (min - dist) / 2, ux = dx / dist, uy = dy / dist;
          a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
          moved = true;
        }
      }
      placed.forEach(clampPlaced);
      if (!moved) break;
    }
    /* beams from disc to each projection */
    placed.forEach((q, i) => {
      const phase = K.easeOut(K.spreadStagger(p, i, placed.length, { end: .85 }));
      if (phase <= 0) return;
      ctx.save();
      ctx.globalAlpha = phase * (.2 + .28 * K.flowPulse(t, i, Math.max(placed.length, 1)));
      ctx.strokeStyle = P[q.item.tone] || P.main;
      ctx.lineWidth = Math.max(1, st.u * .002); ctx.setLineDash([st.u * .01, st.u * .014]);
      ctx.lineDashOffset = -t * st.u * .06;
      ctx.beginPath(); ctx.moveTo(w / 2, discY - discRy * .4);
      ctx.lineTo(q.x, q.y + q.size * .4); ctx.stroke(); ctx.restore();
    });
    /* disc drawn over beam roots */
    ctx.save();
    ctx.fillStyle = 'rgba(8,42,54,.9)';
    ctx.beginPath(); ctx.ellipse(w / 2, discY, discRx, discRy, 0, 0, Math.PI * 2); ctx.fill();
    for (const [r, a, dash] of [[1, .85, null], [.78, .45, [st.u * .02, st.u * .014]], [.5, .3, null]]) {
      ctx.strokeStyle = `rgba(127,231,255,${a})`; ctx.lineWidth = Math.max(1, st.u * .0025);
      ctx.setLineDash(dash || []);
      ctx.beginPath(); ctx.ellipse(w / 2, discY, discRx * r, discRy * r, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(184,244,255,.7)';
    for (let i = 0; i < 36; i++) {
      const a = i / 36 * Math.PI * 2 + t * .8, r1 = i % 3 ? .96 : 1.04;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * discRx * .9, discY + Math.sin(a) * discRy * .9);
      ctx.lineTo(w / 2 + Math.cos(a) * discRx * r1, discY + Math.sin(a) * discRy * r1);
      ctx.stroke();
    }
    ctx.restore();
    const flicker = .94 + .06 * Math.sin(t * 31);
    /* custom wireframe satellite: connected body, panel grids, dish —
       the kit silhouette's panels float and its arcs detach */
    const drawSatellite = (x, y, size, color, alpha) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(-.5);
      ctx.globalAlpha = alpha; ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.2, size * .022); ctx.lineJoin = 'round';
      ctx.fillStyle = 'rgba(47,216,242,.10)';
      const panel = dir => {
        const px = dir * size * .18, pw = size * .34, ph = size * .3;
        const x0 = dir > 0 ? px : px - pw;
        ctx.beginPath(); ctx.rect(x0, -ph / 2, pw, ph); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        for (let i = 1; i < 3; i++) {
          ctx.moveTo(x0 + pw * i / 3, -ph / 2); ctx.lineTo(x0 + pw * i / 3, ph / 2);
        }
        ctx.moveTo(x0, 0); ctx.lineTo(x0 + pw, 0); ctx.stroke();
        /* boom joining panel to body */
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dir > 0 ? x0 : x0 + pw, 0); ctx.stroke();
      };
      panel(-1); panel(1);
      ctx.beginPath(); ctx.rect(-size * .13, -size * .2, size * .26, size * .4); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-size * .13, -size * .07); ctx.lineTo(size * .13, -size * .07);
      ctx.moveTo(-size * .13, size * .07); ctx.lineTo(size * .13, size * .07); ctx.stroke();
      ctx.restore();
      /* dish + signal arcs attached under the body */
      ctx.save(); ctx.translate(x, y); ctx.globalAlpha = alpha;
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.2, size * .022); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(size * .1, size * .3, size * .13, Math.PI * .15, Math.PI * .95); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(size * .04, size * .18); ctx.lineTo(size * .1, size * .3); ctx.stroke();
      for (const r of [.2, .3]) {
        ctx.beginPath(); ctx.arc(size * .1, size * .34, size * r, Math.PI * .25, Math.PI * .75); ctx.stroke();
      }
      ctx.restore();
    };
    const drawTarget = (x, y, size, color, alpha) => {
      ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.2, size * .03);
      for (const r of [.46, .32, .18]) {
        ctx.beginPath(); ctx.arc(x, y, size * r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, y, size * .055, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = Math.max(1, size * .02);
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * size * .5, y + Math.sin(a) * size * .5);
        ctx.lineTo(x + Math.cos(a) * size * .58, y + Math.sin(a) * size * .58); ctx.stroke();
      }
      ctx.restore();
    };
    placed.forEach((q, i) => {
      const { item, size, rr } = q;
      const phase = K.easeOut(K.spreadStagger(p, i, placed.length, { end: .85 }));
      if (phase <= 0) return;
      const idl = K.idle(t, i * 1.7 + 2, st.u * .008);
      const x = q.x + idl.x * .6, y = q.y + idl.y;
      const color = P[item.tone] || P.main;
      /* scan reveal clip */
      ctx.save();
      ctx.beginPath(); ctx.rect(x - size, y - size, size * 2, size * 2 * phase); ctx.clip();
      ctx.shadowColor = color; ctx.shadowBlur = st.u * .02;
      if (item.kind === 'satellite') drawSatellite(x, y, size, color, phase * flicker);
      else if (item.kind === 'target') drawTarget(x, y, size, color, phase * flicker);
      else {
        /* hollow wireframe: faint fill, bright rim, dark core */
        K.element(ctx, item.kind, x, y, size, color, { alpha: phase * flicker * .9 });
        ctx.shadowBlur = 0;
        K.element(ctx, item.kind, x, y, size * .9, '#04202b', { alpha: phase * .94 });
        K.element(ctx, item.kind, x, y, size, color, { alpha: phase * .14 });
        if (item.kind === 'planet') {
          /* latitude / longitude wireframe over the disc */
          ctx.save(); ctx.globalAlpha = phase * .55; ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(1, st.u * .002);
          for (const f of [-.55, 0, .55]) {
            ctx.beginPath();
            ctx.ellipse(x, y + size * .31 * f, size * .31 * Math.sqrt(1 - f * f), size * .085, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          for (const f of [.35, .75]) {
            ctx.beginPath(); ctx.ellipse(x, y, size * .31 * f, size * .31, 0, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.restore();
        }
      }
      ctx.restore();
      /* target brackets (square, HUD grammar) instead of a dashed ring
         that swallows neighbouring elements */
      ctx.save(); ctx.globalAlpha = phase * (.62 + .38 * K.flowPulse(t, i, Math.max(placed.length, 1)));
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.2, st.u * .0028); ctx.lineCap = 'round';
      const bl2 = rr * .34, lock = 1 + (1 - phase) * .35;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cx = x + sx * rr * lock, cy = y + sy * rr * lock;
        ctx.beginPath();
        ctx.moveTo(cx - sx * bl2, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy - sy * bl2);
        ctx.stroke();
      }
      ctx.restore();
      if (phase > .85 && item.label) {
        /* label on its own dark plate, below the bracket, clear of disc */
        const label = item.label.toUpperCase();
        ctx.save();
        ctx.font = `700 ${st.u * .024}px ${MONO}`;
        const tw = ctx.measureText(label).width;
        const ly = Math.min(y + rr + st.u * .045, discY - discRy - st.u * .02);
        ctx.fillStyle = 'rgba(3,20,27,.88)';
        ctx.fillRect(x - tw / 2 - st.u * .018, ly - st.u * .03, tw + st.u * .036, st.u * .042);
        ctx.strokeStyle = 'rgba(127,231,255,.45)'; ctx.lineWidth = 1;
        ctx.strokeRect(x - tw / 2 - st.u * .018, ly - st.u * .03, tw + st.u * .036, st.u * .042);
        ctx.fillStyle = P.soft; ctx.textAlign = 'center';
        ctx.fillText(label, x, ly);
        ctx.restore();
      }
    });
    /* thin scan line cycling on seconds, not a washing band */
    const sweepY = st.y + ((t * .16) % 1) * Math.max(1, discY - discRy - st.u * .09 - st.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(184,244,255,.5)'; ctx.lineWidth = Math.max(1, st.u * .0025);
    ctx.shadowColor = P.accent; ctx.shadowBlur = st.u * .018;
    ctx.beginPath(); ctx.moveTo(st.mx, sweepY); ctx.lineTo(w - st.mx, sweepY); ctx.stroke();
    ctx.restore();
    K.title(ctx, st, scene.title, P.ink, { weight: 300, size: .058, font: MONO });
    if (m.readout) {
      const rw = st.u * .27, rx = w - st.mx - rw, ry = st.titleY - st.u * .048;
      ctx.save();
      ctx.fillStyle = 'rgba(6,40,52,.78)'; ctx.fillRect(rx, ry, rw, st.u * .088);
      ctx.strokeStyle = 'rgba(127,231,255,.6)'; ctx.lineWidth = 1; ctx.strokeRect(rx, ry, rw, st.u * .088);
      /* warm accent is spent only once the value locks */
      ctx.fillStyle = p > .8 ? P.warm : P.accent; ctx.textAlign = 'right';
      ctx.font = `700 ${st.u * .035}px ${MONO}`;
      ctx.fillText(m.readout, rx + rw - st.u * .018, ry + st.u * .053, rw - st.u * .03);
      ctx.fillStyle = 'rgba(184,244,255,.8)'; ctx.font = `600 ${st.u * .017}px ${MONO}`;
      ctx.fillText(p > .8 ? 'LOCKED · TELEMETRY' : 'TELEMETRY', rx + rw - st.u * .018, ry + st.u * .076);
      ctx.restore();
    }
    if (m.note) {
      /* caption-safe: baseline above st.noteY (was discY + discRy + .055u
         = .885h in landscape, inside the subtitle zone) */
      ctx.save(); ctx.fillStyle = P.soft;
      ctx.font = `500 ${st.u * .028}px ${MONO}`;
      ctx.fillText(m.note, st.mx, st.noteY - st.u * .008, st.mw);
      ctx.restore();
    }
  }});
})();
