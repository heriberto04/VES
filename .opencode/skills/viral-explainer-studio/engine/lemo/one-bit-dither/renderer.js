/* One-bit dither: a world in exactly two inks. The scene renders
   grayscale to a small offscreen, Bayer ordered-dithered to pure
   ink / warm paper, scaled up with hard pixels. The camera dollies
   and pans through it, but the Bayer phase is anchored to the
   travelling surface so the dots ride the world and never swim.
   Value order is deliberate and varies per scene (night / day /
   dusk): the subject is the darkest or lightest mass, the backdrop
   sits in middle density, every element rimmed in opposite ink.
   Text is set in the same two inks, never grey. */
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
    const items0 = m.elements || [];
    const seedStr = String(scene.title || '') + '|' + String(m.note || '') +
      '|' + items0.map(e => e.kind).join(',');
    let seedH = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      seedH ^= seedStr.charCodeAt(i); seedH = Math.imul(seedH, 16777619);
    }
    const seed = seedH >>> 0;
    const prevSame = window.__PREV_SCENE__ &&
      window.__PREV_SCENE__.visualStyle === 'lemo:one-bit-dither';
    /* value-order variant per scene: 0 night, 1 day, 2 dusk */
    const variant = seed % 3;
    const horizon = oh * (st.vertical ? .58 : .62);
    /* camera travel in offscreen pixels; the Bayer phase below is
       offset by the same amount, anchoring dots to the surface */
    const camDir = seed % 2 ? 1 : -1;
    const camX = Math.round((bp - .5) * ow * .07 * camDir);
    const camY = Math.round(Math.sin(bp * Math.PI) * oh * .015);
    c.save(); c.translate(-camX, -camY);
    /* value-ordered backdrop: ink sky, narrow mid band, paper ground */
    const skies = [
      ['#030303', '#0a0a0a', '#2c2c2c', '#5f5f5f', '#a8a8a8', '#dedede', '#f4f4f4'],
      ['#f4f4f4', '#e2e2e2', '#b8b8b8', '#8a8a8a', '#555555', '#2c2c2c', '#0a0a0a'],
      ['#4a4a4a', '#3a3a3a', '#5f5f5f', '#8a8a8a', '#c8c8c8', '#e8e8e8', '#f4f4f4'],
    ][variant];
    const sky = c.createLinearGradient(0, 0, 0, oh);
    [0, .3, .46, .56, .615, .66, 1].forEach((stop, i) =>
      sky.addColorStop(stop, skies[i]));
    c.fillStyle = sky; c.fillRect(-ow * .12, -oh * .06, ow * 1.24, oh * 1.12);
    /* sparse stars only when the sky is ink */
    const rand = K.rng(seed % 997 + 5);
    if (variant !== 1) {
      c.fillStyle = '#e8e8e8';
      for (let i = 0; i < 55; i++) c.fillRect(rand() * ow, rand() * oh * .34, 1, 1);
    } else {
      /* day: cut cloud bands in ink density */
      c.fillStyle = 'rgba(0,0,0,.55)';
      for (let i = 0; i < 7; i++) {
        const cy = oh * (.1 + rand() * .3), cx = rand() * ow;
        c.beginPath(); c.ellipse(cx, cy, ow * (.06 + rand() * .08), oh * .018, 0, 0, Math.PI * 2); c.fill();
      }
    }
    /* horizon glow: a pale disc of light behind the ground elements */
    const glow = c.createRadialGradient(ow * .5, horizon, 0, ow * .5, horizon, ow * .62);
    glow.addColorStop(0, 'rgba(255,255,255,.75)');
    glow.addColorStop(.55, 'rgba(255,255,255,.28)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow; c.fillRect(0, horizon - oh * .3, ow, oh * .42);
    /* ground strokes: few, short, dark — texture without noise */
    c.save(); c.strokeStyle = variant === 1 ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.5)'; c.lineWidth = 1;
    const gr = K.rng(seed % 499 + 9);
    for (let i = 0; i < 34; i++) {
      const y = horizon + oh * .04 + gr() * (oh - horizon) * .8;
      const x = gr() * ow, len = 3 + gr() * ow * .05 * (y / oh);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y); c.stroke();
    }
    c.restore();
    /* layout with separation: authored stops, capped size, no stacking;
       sky elements stay in the sky, ground elements stand on the horizon */
    const items = m.elements || [];
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.45 : 1.95);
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
    /* hero is the extreme mass; companions sit in middle density so
       the dither texture lives inside them, not just behind them */
    const tones = variant === 1
      ? { main: '#141414', accent: '#f4f4f4', soft: '#7a7a7a' }
      : { main: '#141414', accent: '#f4f4f4', soft: '#6a6a6a' };
    placed.forEach((q, i) => {
      const cue = K.resolveCue(q.item, i, { cues: m.cues });
      const phase = K.easeOut(cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, placed.length, { end: .85 }));
      if (phase <= 0) return;
      const idl = K.idle(t, i * 1.7 + 1, st.u * .01 * phase);
      q.x += idl.x; /* quantized by the low-res offscreen: hard steps */
      const yy = q.y + (1 - phase) * st.u * .08 + idl.y;
      const fill = tones[q.item.tone] || tones.main;
      const light = fill === '#f4f4f4' || fill === '#7a7a7a';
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
    c.restore(); /* camera */
    /* Bayer threshold to exactly two colors; phase offset by the
       camera travel so the pattern is fixed to the surfaces */
    const img = c.getImageData(0, 0, ow, oh), d = img.data;
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      const idx = (y * ow + x) * 4;
      const lum = (d[idx] * .299 + d[idx + 1] * .587 + d[idx + 2] * .114) / 255;
      const on = lum > (BAYER[((y + camY) % 4 + 4) % 4][((x + camX) % 4 + 4) % 4] + .5) / 16;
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
      ctx.fillStyle = variant === 1 ? PAPER : INK;
      ctx.fillText(line, stF.mx + 3, ty + 3);
      ctx.fillStyle = variant === 1 ? INK : PAPER;
      ctx.fillText(line, stF.mx, ty);
    });
    ctx.restore();
    /* element labels on paper cards with ink borders, below the shadow */
    placed.forEach((q, i) => {
      const cue = K.resolveCue(q.item, i, { cues: m.cues });
      const phase = K.easeOut(cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, placed.length, { end: .85 }));
      if (phase <= .7 || !q.item.label) return;
      const label = q.item.label.toUpperCase();
      ctx.save();
      ctx.font = `800 ${stF.u * .032}px monospace`;
      const tw = ctx.measureText(label).width;
      const lx = Math.max(8, Math.min(w - tw - stF.u * .05, (q.x - camX) * scale - tw / 2 - stF.u * .025));
      const ly = Math.min(h * (stF.vertical ? .68 : .74), horizon * scale + stF.u * (.06 + (i % 2) * .07));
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
      const cardY = h * (stF.vertical ? .7 : .76);
      ctx.fillStyle = PAPER; ctx.fillRect(stF.mx, cardY, cardW, cardH);
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, stF.u * .005);
      ctx.strokeRect(stF.mx, cardY, cardW, cardH);
      ctx.fillStyle = INK; ctx.textAlign = 'left';
      lines.forEach((line, i) =>
        ctx.fillText(line, stF.mx + stF.u * .035, cardY + stF.u * .052 + i * stF.u * .048));
      ctx.restore();
    }
    /* scene entrance: block dissolve, whole cells swapping at once,
       two-ink on every frame of the transition */
    if (prevSame && bp < .16) {
      const cell = stF.u * .055, cover = 1 - bp / .16;
      ctx.save();
      for (let gy = 0; gy < h / cell; gy++) for (let gx = 0; gx < w / cell; gx++) {
        if (K.hash(gx * 13.7 + gy * 7.1 + seed % 31) < cover) {
          ctx.fillStyle = (gx + gy) % 2 ? INK : PAPER;
          ctx.fillRect(gx * cell, gy * cell, cell + 1, cell + 1);
        }
      }
      ctx.restore();
    }
  }});
})();
