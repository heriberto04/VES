/* One-bit dither: the scene is rendered in grayscale to a small
   offscreen, Bayer ordered-dithered to pure ink / warm paper, then
   scaled up with hard pixels. Value order is deliberate: solid ink sky,
   mid-density only at the horizon, sparse paper ground, and every
   element rimmed in the opposite ink so nothing is swallowed. Text is
   set after the dither in exactly the same two inks — bold enough to
   survive, never grey. */
(() => {
  'use strict';
  const INK = '#0c0b09', PAPER = '#f2ead8';
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  let off = null;
  VES.registerStyle('lemo:one-bit-dither', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, m = scene.lemo || {};
    const p = rp;
    const scale = 3, ow = Math.max(90, Math.round(w / scale)), oh = Math.max(90, Math.round(h / scale));
    if (!off) off = document.createElement('canvas');
    if (off.width !== ow || off.height !== oh) { off.width = ow; off.height = oh; }
    const c = off.getContext('2d'), st = K.stage(ow, oh);
    const horizon = oh * (st.vertical ? .6 : .64);
    /* value-ordered backdrop: ink sky, narrow mid band, paper ground */
    const sky = c.createLinearGradient(0, 0, 0, oh);
    sky.addColorStop(0, '#030303');
    sky.addColorStop(.3, '#0a0a0a');
    sky.addColorStop(.46, '#2c2c2c');
    sky.addColorStop(.56, '#5f5f5f');
    sky.addColorStop(.615, '#a8a8a8');
    sky.addColorStop(.66, '#dedede');
    sky.addColorStop(1, '#f4f4f4');
    c.fillStyle = sky; c.fillRect(0, 0, ow, oh);
    /* sparse stars only in the solid-ink region */
    const rand = K.rng(5);
    c.fillStyle = '#e8e8e8';
    for (let i = 0; i < 55; i++) c.fillRect(rand() * ow, rand() * oh * .34, 1, 1);
    /* horizon glow: a pale disc of light behind the ground elements */
    const glow = c.createRadialGradient(ow * .5, horizon, 0, ow * .5, horizon, ow * .62);
    glow.addColorStop(0, 'rgba(255,255,255,.75)');
    glow.addColorStop(.55, 'rgba(255,255,255,.28)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow; c.fillRect(0, horizon - oh * .3, ow, oh * .42);
    /* ground strokes: few, short, dark — texture without noise */
    c.save(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1;
    const gr = K.rng(9);
    for (let i = 0; i < 34; i++) {
      const y = horizon + oh * .04 + gr() * (oh - horizon) * .8;
      const x = gr() * ow, len = 3 + gr() * ow * .05 * (y / oh);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y); c.stroke();
    }
    c.restore();
    /* layout with separation: authored stops, capped size, no stacking;
       sky elements stay in the sky, ground elements stand on the horizon */
    const items = m.elements || [];
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.2 : 1.62);
    const placed = items.map(item => {
      const size = Math.min(base * (item.size || 26) / 100, st.u * .58);
      const ground = item.at[1] >= 52;
      return { item, size, ground,
        x: ow * .07 + item.at[0] / 100 * ow * .86,
        y: ground ? horizon - size * .42 : oh * .14 + item.at[1] / 100 * oh * .4 };
    });
    const clampPlaced = q => {
      q.x = Math.max(q.size * .52, Math.min(ow - q.size * .52, q.x));
      if (q.ground) q.y = horizon - q.size * .42;
      else q.y = Math.max(oh * .2, Math.min(horizon - q.size * .62, q.y));
    };
    for (let iter = 0; iter < 40; iter++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i], b = placed[j];
        let dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
        const min = (a.size + b.size) * .52;
        if (dist < min) {
          if (dist < .001) { dx = 1; dy = 0; dist = 1; }
          const push = (min - dist) / 2, ux = dx / dist, uy = dy / dist;
          a.x -= ux * push; b.x += ux * push;
          if (!a.ground) a.y -= uy * push;
          if (!b.ground) b.y += uy * push;
          moved = true;
        }
      }
      placed.forEach(clampPlaced);
      if (!moved) break;
    }
    /* one joined shadow under ground pieces, clear of the label lane */
    const ground = placed.filter(q => q.ground);
    if (ground.length) {
      const gx = ground.reduce((a, q) => a + q.x, 0) / ground.length;
      const gw = Math.max(...ground.map(q => q.size)) * .72;
      c.save(); c.fillStyle = 'rgba(0,0,0,.42)';
      c.beginPath(); c.ellipse(gx + gw * .16, horizon + oh * .022, gw, oh * .018, -.03, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    const tones = { main: '#141414', accent: '#f4f4f4', soft: '#101010' };
    placed.forEach((q, i) => {
      const phase = K.easeOut(K.stagger(p, i, .1, .3));
      if (phase <= 0) return;
      const yy = q.y + (1 - phase) * st.u * .08;
      const fill = tones[q.item.tone] || tones.main;
      const light = fill === '#f4f4f4';
      /* opposite-ink rim, slightly larger behind, then the element */
      K.element(c, q.item.kind, q.x, yy, q.size * 1.045,
        light ? '#0a0a0a' : '#f6f6f6', { alpha: phase });
      K.element(c, q.item.kind, q.x, yy, q.size, fill, { alpha: phase });
      if (q.item.kind === 'mountain') {
        /* lit facet line down the ridge so the mass is not a flat blob */
        c.save(); c.globalAlpha = phase; c.strokeStyle = '#dcdcdc';
        c.lineWidth = Math.max(1, q.size * .02); c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(q.x - q.size * .13, yy - q.size * .36);
        c.lineTo(q.x + q.size * .02, yy - q.size * .02);
        c.lineTo(q.x - q.size * .1, yy + q.size * .34);
        c.stroke(); c.restore();
      }
      if (q.item.kind === 'tree') {
        /* paper flecks in the canopy: dither texture inside the ink mass */
        c.save(); c.globalAlpha = phase * .8; c.fillStyle = '#cfcfcf';
        const tr = K.rng(40 + i);
        for (let d = 0; d < 26; d++) {
          const a = tr() * Math.PI * 2, r = tr() * q.size * .3;
          c.fillRect(q.x + Math.cos(a) * r, yy - q.size * .22 + Math.sin(a) * r * .8, 1.4, 1.4);
        }
        c.restore();
      }
    });
    /* Bayer threshold to exactly two colors */
    const img = c.getImageData(0, 0, ow, oh), d = img.data;
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      const idx = (y * ow + x) * 4;
      const lum = (d[idx] * .299 + d[idx + 1] * .587 + d[idx + 2] * .114) / 255;
      const on = lum > (BAYER[y % 4][x % 4] + .5) / 16;
      d[idx] = on ? 242 : 12; d[idx + 1] = on ? 234 : 11; d[idx + 2] = on ? 216 : 9; d[idx + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, ow, oh, 0, 0, w, h);
    ctx.restore();
    /* text in the same two inks, hard-edged: title paper on ink sky */
    const stF = K.stage(w, h);
    ctx.save(); ctx.textAlign = 'left';
    ctx.font = `800 ${stF.u * .062}px monospace`;
    const titleLines = K.wrap(ctx, String(scene.title || '').toUpperCase(), stF.mw, 2);
    titleLines.forEach((line, i) => {
      const ty = stF.titleY + i * stF.u * .075;
      ctx.fillStyle = INK; ctx.fillText(line, stF.mx + 3, ty + 3);
      ctx.fillStyle = PAPER; ctx.fillText(line, stF.mx, ty);
    });
    ctx.restore();
    /* element labels on paper cards with ink borders, below the shadow */
    placed.forEach((q, i) => {
      const phase = K.easeOut(K.stagger(p, i, .1, .3));
      if (phase <= .85 || !q.item.label) return;
      const label = q.item.label.toUpperCase();
      ctx.save();
      ctx.font = `800 ${stF.u * .032}px monospace`;
      const tw = ctx.measureText(label).width;
      const lx = Math.max(8, Math.min(w - tw - stF.u * .05, q.x * scale - tw / 2 - stF.u * .025));
      const ly = Math.min(h * .79, horizon * scale + stF.u * .075);
      ctx.fillStyle = PAPER;
      ctx.fillRect(lx, ly, tw + stF.u * .05, stF.u * .058);
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, stF.u * .005);
      ctx.strokeRect(lx, ly, tw + stF.u * .05, stF.u * .058);
      ctx.fillStyle = INK; ctx.textAlign = 'left';
      ctx.fillText(label, lx + stF.u * .025, ly + stF.u * .042);
      ctx.restore();
    });
    /* note on a paper card in the ground's quiet lane */
    if (m.note) {
      ctx.save();
      ctx.font = `700 ${stF.u * .034}px monospace`;
      const lines = K.wrap(ctx, m.note, stF.mw - stF.u * .08, 2);
      const cardW = Math.max(...lines.map(l => ctx.measureText(l).width)) + stF.u * .07;
      const cardH = lines.length * stF.u * .048 + stF.u * .035;
      const cardY = h * (stF.vertical ? .715 : .805);
      ctx.fillStyle = PAPER; ctx.fillRect(stF.mx, cardY, cardW, cardH);
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, stF.u * .005);
      ctx.strokeRect(stF.mx, cardY, cardW, cardH);
      ctx.fillStyle = INK; ctx.textAlign = 'left';
      lines.forEach((line, i) =>
        ctx.fillText(line, stF.mx + stF.u * .035, cardY + stF.u * .052 + i * stF.u * .048));
      ctx.restore();
    }
    /* continuous motion: dither shimmer marching along the stage foot */
    ctx.save(); ctx.fillStyle = '#111111';
    const cell = stF.u * .014, shift = Math.floor(t * 6) % 2, slide = (t * 3 % 1) * cell;
    for (let i = 0; i < Math.floor(stF.width / cell); i++)
      if ((i + shift) % 2 === 0)
        ctx.fillRect(stF.x + i * cell + slide, stF.y + stF.height - cell * .6, cell * .8, cell * .6);
    ctx.restore();
  }});
})();
