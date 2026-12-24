/* Blob simulation: a crowd of small flocked Pips runs a deterministic
   simulation on a warm paper lab board. One Pip is one individual:
   the authored elements are the props/resources on the board, the
   crowd gathers, feeds and lines up in printed distribution bars,
   and the camera drops to one hero Pip before rising to the board.
   Everything lives on the physical board; type is printed on it. */
(() => {
  'use strict';
  const P = { ink: '#3a2c1e', paper: '#f3e7cd', board: '#e9d9b8',
              main: '#2e8f86', accent: '#e4572e', soft: '#e9a13b' };
  const PIP_COLORS = ['#2e8f86', '#e4572e', '#e9a13b', '#5b7fb8', '#8a6fb8', '#c94f6d'];
  VES.registerStyle('lemo:pip-simulation', { draw(ctx, w, h, scene, t, progress) {
    const bp = Number.isFinite(progress)
      ? Math.max(0, Math.min(1, progress))
      : Math.max(0, Math.min(1, (Number.isFinite(t) ? t : 0) /
          Math.max(1, scene.durationSec || 5)));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const items = m.elements || [];
    /* per-scene seed: board dressing, crowd layout and which resource
       each Pip seeks change between consecutive scenes */
    const seedStr = String(scene.title || '') + '|' + String(m.note || '') +
      '|' + items.map(e => e.kind).join(',');
    let seedH = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      seedH ^= seedStr.charCodeAt(i); seedH = Math.imul(seedH, 16777619);
    }
    const seed = seedH >>> 0;
    const prevSame = window.__PREV_SCENE__ &&
      window.__PREV_SCENE__.visualStyle === 'lemo:pip-simulation';
    const rand = K.rng(seed || 7);

    /* warm room, then the board itself with a wooden edge */
    ctx.fillStyle = '#2b2118'; ctx.fillRect(0, 0, w, h);
    const bx = st.u * .045, by = st.u * .04;
    const bw = w - bx * 2, bh = st.noteY + st.u * .075 - by;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    K.rounded(ctx, bx + st.u * .012, by + st.u * .02, bw, bh, st.u * .03); ctx.fill();
    ctx.fillStyle = '#8a6a44';
    K.rounded(ctx, bx, by, bw, bh, st.u * .03); ctx.fill();
    ctx.fillStyle = P.paper;
    K.rounded(ctx, bx + st.u * .018, by + st.u * .018, bw - st.u * .036,
      bh - st.u * .036, st.u * .022); ctx.fill();
    ctx.restore();
    const ix = bx + st.u * .05, iy = by + st.u * .13;
    const iw = bw - st.u * .1, ih = bh - st.u * .24;

    /* printed title + readout stamp on the board margin */
    ctx.save();
    ctx.fillStyle = P.ink; ctx.textAlign = 'left';
    ctx.font = `800 ${st.u * .046}px Georgia, serif`;
    K.wrap(ctx, scene.title || '', iw * .68, 1).forEach(line =>
      ctx.fillText(line, ix, by + st.u * .082));
    if (m.readout) {
      const readout = String(m.readout).replace(/[\d.]+/,
        n => (parseFloat(n) * K.clamp(bp)).toFixed(1));
      ctx.font = `700 ${st.u * .03}px monospace`;
      const tw = ctx.measureText(readout).width + st.u * .05;
      ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .004;
      ctx.strokeRect(bx + bw - st.u * .05 - tw, by + st.u * .038, tw, st.u * .052);
      ctx.fillStyle = P.accent; ctx.textAlign = 'center';
      ctx.fillText(readout, bx + bw - st.u * .05 - tw / 2, by + st.u * .074);
    }
    ctx.restore();

    /* camera: drop to the hero Pip mid-beat, rise back to the board */
    const propPt = e => [ix + e.at[0] / 100 * iw, iy + e.at[1] / 100 * ih * .82];
    const heroHome = items.length ? propPt(items[0]) : [w / 2, iy + ih * .4];
    const drop = Math.sin(Math.PI * K.clamp((bp - .04) / .82));
    const camS = 1 + (st.vertical ? .16 : .3) * drop;
    ctx.save();
    ctx.beginPath();
    K.rounded(ctx, bx + st.u * .018, by + st.u * .018, bw - st.u * .036,
      bh - st.u * .036, st.u * .022); ctx.clip();
    ctx.translate(heroHome[0], heroHome[1] + st.u * .05);
    ctx.scale(camS, camS);
    ctx.translate(-heroHome[0] + (seed % 2 ? 1 : -1) * (bp - .5) * st.u * .03,
      -heroHome[1] - st.u * .05);

    /* printed grid + zone rings on the paper */
    ctx.save();
    ctx.strokeStyle = 'rgba(120,92,54,.22)'; ctx.lineWidth = 1;
    const cell = st.u * .075;
    for (let gx = ix; gx <= ix + iw; gx += cell) {
      ctx.beginPath(); ctx.moveTo(gx, iy); ctx.lineTo(gx, iy + ih); ctx.stroke();
    }
    for (let gy = iy; gy <= iy + ih; gy += cell) {
      ctx.beginPath(); ctx.moveTo(ix, gy); ctx.lineTo(ix + iw, gy); ctx.stroke();
    }
    items.forEach((e, i) => {
      const [px, py] = propPt(e);
      ctx.strokeStyle = 'rgba(120,92,54,.4)';
      ctx.setLineDash([st.u * .012, st.u * .01]);
      ctx.beginPath();
      ctx.ellipse(px, py + st.u * .035, st.u * .13, st.u * .045, 0, 0, Math.PI * 2);
      ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(58,44,30,.65)';
      ctx.font = `700 ${st.u * .02}px monospace`; ctx.textAlign = 'left';
      ctx.fillText('ZONE ' + (i + 1), px - st.u * .125, py - st.u * .085);
    });
    ctx.restore();

    /* props: the authored elements stand on the board as resources */
    const propSize = Math.min(iw, ih) * (st.vertical ? .3 : .42);
    items.forEach((e, i) => {
      const cue = K.resolveCue(e, i, { cues: m.cues });
      const phase = K.easeOut(cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, items.length, { end: .85 }));
      if (phase <= 0) return;
      const [px, py] = propPt(e);
      const size = propSize * (e.size || 26) / 34 * K.backOut(phase);
      ctx.save(); ctx.globalAlpha = phase;
      ctx.fillStyle = 'rgba(90,64,34,.28)';
      ctx.beginPath();
      ctx.ellipse(px + size * .08, py + size * .46, size * .42, size * .1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      K.element(ctx, e.kind, px, py, size, P[e.tone] || P.main,
        { alpha: phase, outline: 'rgba(58,44,30,.55)', outlineWidth: .05 });
      if (phase > .7 && e.label) {
        ctx.save(); ctx.globalAlpha = K.clamp((phase - .7) / .3);
        ctx.font = `700 ${st.u * .024}px Georgia, serif`; ctx.textAlign = 'center';
        const tw = ctx.measureText(e.label).width + st.u * .04;
        ctx.fillStyle = 'rgba(243,231,205,.92)';
        ctx.fillRect(px - tw / 2, py + size * .52, tw, st.u * .04);
        ctx.strokeStyle = 'rgba(120,92,54,.6)'; ctx.lineWidth = 1;
        ctx.strokeRect(px - tw / 2, py + size * .52, tw, st.u * .04);
        ctx.fillStyle = P.ink;
        ctx.fillText(e.label, px, py + size * .52 + st.u * .029);
        ctx.restore();
      }
    });

    /* the crowd: deterministic run, fixed seed. Each Pip starts
       scattered, seeks its zone, hops, and its energy (belly light)
       rises when it arrives; late in the beat they line up in the
       printed distribution bars along the board foot. */
    const N = 44;
    const barY = iy + ih * .88, barH = ih * .17;
    const counts = items.map(() => 0);
    const pips = [];
    for (let i = 0; i < N; i++) {
      const zone = items.length ? Math.floor(rand() * items.length) : 0;
      counts[zone] = (counts[zone] || 0) + 1;
      pips.push({ zone, sx: ix + rand() * iw, sy: iy + rand() * ih * .7,
        a: rand() * Math.PI * 2, r: st.u * (.05 + rand() * .1),
        c: PIP_COLORS[i % PIP_COLORS.length], ph: rand() * 9,
        speed: .75 + rand() * .5 });
    }
    /* printed bars the crowd will stand in */
    const barW = iw / Math.max(1, items.length);
    items.forEach((e, i) => {
      const x0 = ix + i * barW + barW * .12, x1 = ix + (i + 1) * barW - barW * .12;
      ctx.save();
      ctx.strokeStyle = 'rgba(120,92,54,.55)'; ctx.lineWidth = st.u * .0035;
      ctx.strokeRect(x0, barY - barH, x1 - x0, barH);
      ctx.fillStyle = P[e.tone] || P.main; ctx.globalAlpha = .16;
      const fillH = barH * Math.min(1, counts[i] / (N / Math.max(1, items.length)) * .8);
      ctx.fillRect(x0, barY - fillH * K.easeOut(K.cuePhase(bp, .55, .3)), x1 - x0,
        fillH * K.easeOut(K.cuePhase(bp, .55, .3)));
      ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(58,44,30,.7)';
      ctx.font = `700 ${st.u * .019}px monospace`; ctx.textAlign = 'center';
      ctx.fillText(String(Math.round(counts[i] * K.clamp(bp))), (x0 + x1) / 2, barY + st.u * .032);
      ctx.restore();
    });

    const drawPip = (x, y, s, color, hop, hero) => {
      ctx.save(); ctx.translate(x, y - hop);
      ctx.fillStyle = 'rgba(90,64,34,.3)';
      ctx.beginPath(); ctx.ellipse(0, s * .52 + hop, s * .42, s * .13, 0, 0, Math.PI * 2); ctx.fill();
      /* flocked body: soft blob with speckle, belly, face, feet */
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * .42, s * .5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      for (let d = 0; d < 7; d++) {
        const a = d * 2.4 + s, rr = s * (.14 + (d % 3) * .09);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr * 1.15 - s * .06, s * .045, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,248,232,.85)';
      ctx.beginPath(); ctx.ellipse(0, s * .2, s * .24, s * .27, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2b2118';
      for (const ex of [-1, 1]) {
        ctx.beginPath(); ctx.arc(ex * s * .15, -s * .18, s * .055, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(ex * s * .15 + s * .02, -s * .2, s * .02, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2b2118';
      }
      ctx.strokeStyle = '#2b2118'; ctx.lineWidth = Math.max(1, s * .035); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, -s * .04, s * .1, .25, Math.PI - .25); ctx.stroke();
      ctx.fillStyle = '#2b2118';
      for (const fx of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(fx * s * .18, s * .52, s * .13, s * .06, 0, 0, Math.PI * 2); ctx.fill();
      }
      if (hero) {
        ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .005;
        ctx.setLineDash([st.u * .014, st.u * .01]);
        ctx.beginPath(); ctx.arc(0, 0, s * .72, t * .8, t * .8 + Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    };

    const lineup = K.easeInOut(K.cuePhase(bp, .58, .3));
    const slotInZone = items.map(() => 0);
    const ordered = pips.map((p, i) => [p, i]).sort((a, b) => a[0].sy - b[0].sy);
    ordered.forEach(([p, i]) => {
      const arrive = K.easeInOut(K.clamp(bp * p.speed * 1.5));
      let tx, ty;
      if (items.length) {
        const [px, py] = propPt(items[p.zone]);
        tx = px + Math.cos(p.a) * p.r * 1.6;
        ty = py + st.u * .06 + Math.abs(Math.sin(p.a)) * p.r * .55;
      } else { tx = p.sx; ty = p.sy; }
      let x = K.lerp(p.sx, tx, arrive), y = K.lerp(p.sy, ty, arrive);
      /* wander + hop while travelling, settle bounce on arrival */
      const moving = arrive > 0 && arrive < 1 ? 1 : .25;
      x += Math.sin(t * 1.7 + p.ph) * st.u * .008 * moving;
      const hop = Math.abs(Math.sin(t * 5.2 * p.speed + p.ph)) * st.u * .016 * moving;
      if (lineup > 0 && items.length) {
        const slot = slotInZone[p.zone]++;
        const cols = Math.max(2, Math.floor(barW * .76 / (st.u * .046)));
        const lx = ix + p.zone * barW + barW * .16 + (slot % cols) * st.u * .046;
        const ly = barY - st.u * .026 - Math.floor(slot / cols) * st.u * .046;
        x = K.lerp(x, lx, lineup); y = K.lerp(y, ly, lineup);
      }
      const hero = i === 0;
      const s = st.u * (hero ? .085 : .052) * (0.85 + (y - iy) / Math.max(1, ih) * .35);
      drawPip(x, y, s, hero ? P.accent : p.c, hop * (1 - lineup * .7), hero);
    });
    ctx.restore(); /* camera + board clip */

    /* note printed on the board foot, clear of the caption zone */
    if (m.note) {
      ctx.save();
      ctx.fillStyle = P.ink; ctx.textAlign = 'left';
      ctx.font = `italic 600 ${st.u * .03}px Georgia, serif`;
      K.wrap(ctx, m.note, iw, 1).forEach(line =>
        ctx.fillText(line, ix, by + bh - st.u * .045));
      ctx.restore();
    }
    /* scene entrance: the next board slides in over the bench */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.globalAlpha = (1 - bp / .14) * .9;
      ctx.fillStyle = '#2b2118';
      ctx.fillRect(0, 0, w * (1 - bp / .14), h);
      ctx.restore();
    }
  }});
})();
