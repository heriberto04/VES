/* Colored-pencil science plate: hatched specimen over soil strata,
   leader-line labels naming the parts, plate number in the corner. */
(() => {
  const P = { ink: '#3a3128', main: '#b5522e', accent: '#2e6f8e', soft: '#5d8a4a',
              deep: '#5b4636', paper: '#f6f1e3' };
  const SERIF = "Georgia, 'Times New Roman', serif";
  VES.registerStyle('lemo:colored-pencil', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* per-scene seed: consecutive scenes get a different palette /
       composition variant, camera direction and dressing layout */
    const seedStr = String(scene.title || '') + '|' + String(m.note || '') +
      '|' + (m.elements || []).map(e => e.kind).join(',');
    let seedH = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      seedH ^= seedStr.charCodeAt(i); seedH = Math.imul(seedH, 16777619);
    }
    const seed = seedH >>> 0;
    const prevSame = window.__PREV_SCENE__ &&
      window.__PREV_SCENE__.visualStyle === 'lemo:colored-pencil';
    /* camera over the sheet: slow push + pan, direction from the seed,
       plus a barely-there handheld sway; never a locked frame */
    const camE = bp, camDir = seed % 2 ? 1 : -1;
    ctx.save();
    ctx.translate(w / 2 + camDir * (camE - .5) * st.u * 0.04,
      h * .46 + (camE - .5) * st.u * -0.055 +
      Math.sin(t * .45 + seed % 7) * st.u * .002);
    const camS = 1.025 + camE * 0.04;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .46);

    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    /* pale sky hatching, diagonal pencil strokes */
    ctx.save(); ctx.lineCap = 'round';
    const sr = K.rng(127);
    for (let i = 0; i < 240; i++) {
      const x = sr() * w, y = sr() * (st.y + st.height * .8);
      ctx.strokeStyle = `rgba(${['120,165,195', '150,175,140', '195,160,120'][seed % 3]},${.1 + sr() * .16})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + st.u * .045, y - st.u * .02); ctx.stroke();
    }
    ctx.restore();
    /* plate frame: double rule */
    ctx.strokeStyle = P.ink; ctx.lineWidth = 2;
    ctx.strokeRect(w * .035, h * .03, w * .93, h * .94);
    ctx.lineWidth = .8;
    ctx.strokeRect(w * .045, h * .04, w * .91, h * .92);
    /* soil strata under the specimen, roots threading down. Adjacent
       layers share one wavy boundary so no gaps or overlaps open up. */
    /* the cutaway sinks at a different depth on every plate */
    const groundY = h * ((st.vertical ? .575 : .68) + ((seed >> 3) % 5 - 2) * .016);
    const strata = [
      [['#8a6a48', .05], ['#6e5136', .07], ['#54402e', .09], ['#7c7668', .12]],
      [['#a8875e', .05], ['#8a6a48', .07], ['#6e5136', .09], ['#5d6b5a', .12]],
      [['#7c6a58', .05], ['#5d4a3a', .07], ['#453528', .09], ['#8a7a5e', .12]],
    ][seed % 3];
    const strataBot = h * (st.vertical ? .695 : .83); /* strata clear the caption band */
    const boundY = (i, s) => {
      const top = groundY + (strataBot - groundY) *
        strata.slice(0, i).reduce((a, [, f]) => a + f, 0) / .33;
      return i === 0 ? groundY + Math.sin(s * 1.7) * 2.5
                     : top + Math.sin(s * 1.7 + i * 2.4) * 3.5;
    };
    let sy = groundY;
    strata.forEach(([col, frac], i) => {
      const sh = (strataBot - groundY) * frac / .33;
      ctx.fillStyle = col; ctx.globalAlpha = .88;
      ctx.beginPath(); ctx.moveTo(w * .045, boundY(i, 0));
      for (let s = 1; s <= 12; s++)
        ctx.lineTo(w * .045 + w * .91 * s / 12, boundY(i, s));
      for (let s = 12; s >= 0; s--)
        ctx.lineTo(w * .045 + w * .91 * s / 12, boundY(i + 1, s));
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      /* pebble + hatch texture in the layer */
      const pr = K.rng(130 + i);
      ctx.fillStyle = 'rgba(246,241,227,.35)';
      for (let p = 0; p < 26; p++) {
        ctx.beginPath();
        ctx.ellipse(w * .06 + pr() * w * .88, sy + pr() * sh, 2 + pr() * 4, 1.6 + pr() * 2.4, pr(), 0, Math.PI * 2);
        ctx.fill();
      }
      sy += sh;
    });
    ctx.save(); ctx.strokeStyle = 'rgba(246,241,227,.42)'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const rx = w * (.16 + i * .085);
      ctx.beginPath(); ctx.moveTo(rx, groundY);
      ctx.quadraticCurveTo(rx + (i % 2 ? 14 : -14), groundY + (strataBot - groundY) * .45,
        rx + (i % 2 ? 26 : -26), groundY + (strataBot - groundY) * .88);
      ctx.stroke();
    }
    ctx.restore();
    /* grass ticks along the ground line */
    ctx.save(); ctx.strokeStyle = P.soft; ctx.lineWidth = 2; ctx.lineCap = 'round';
    const gr = K.rng(139);
    for (let i = 0; i < 70; i++) {
      const gx = w * .06 + gr() * w * .88;
      ctx.beginPath(); ctx.moveTo(gx, groundY + 2);
      ctx.quadraticCurveTo(gx + 3, groundY - st.u * .02, gx + (gr() - .5) * 10, groundY - st.u * (.025 + gr() * .025));
      ctx.stroke();
    }
    ctx.restore();
    /* specimen elements: light fill, cross-hatching, leader labels */
    const items = m.elements || [];
    const base = Math.min(w * .91, groundY - h * .14) * (st.vertical ? 1.12 : 1.5);
    items.forEach((e, i) => {
      const phase = K.spreadStagger(bp, i, items.length, { end: 1 });
      if (phase <= 0) return;
      const size = base * (e.size || 30) / 100;
      let cx = w * .06 + e.at[0] / 100 * w * .88;
      if (e.at[1] < 40 && (e.size || 30) <= 24) cx += (cx > w / 2 ? 1 : -1) * size * .55;
      cx = Math.max(w * .14, Math.min(w * .86, cx));
      let cy = h * .15 + e.at[1] / 100 * (groundY - h * .17);
      /* ground specimens rest on the soil line */
      if (e.at[1] > 58) cy = Math.min(cy, groundY - size * .4);
      const color = P[e.tone] || P.main;
      /* specimen + hatching on an offscreen so hatch strokes stay inside
         the silhouette instead of spilling onto the paper */
      const box = Math.ceil(size * 1.5);
      const off = document.createElement('canvas'); off.width = off.height = box;
      const oc = off.getContext('2d');
      K.element(oc, e.kind, box / 2, box / 2, size, color,
        { outline: P.ink, outlineWidth: .035 });
      oc.save();
      oc.globalCompositeOperation = 'source-atop';
      oc.strokeStyle = color; oc.globalAlpha = .3; oc.lineWidth = 1.4;
      for (let hx = -size * .6; hx < size * .6; hx += size * .055) {
        oc.beginPath();
        oc.moveTo(box / 2 + hx, box / 2 + size * .5);
        oc.lineTo(box / 2 + hx + size * .34, box / 2 - size * .5);
        oc.stroke();
      }
      oc.restore();
      ctx.save();
      ctx.globalAlpha = .88 * phase;
      const sc = .92 + .08 * phase;
      ctx.translate(cx, cy); ctx.scale(sc, sc);
      ctx.drawImage(off, -box / 2, -box / 2);
      ctx.restore();
      /* small upper details get a magnified-inset ring so they read as
         part of the plate, not stray floating parts */
      const inset = e.at[1] < 40 && (e.size || 30) <= 24;
      if (inset && phase > .6) {
        ctx.save(); ctx.globalAlpha = .75 * phase;
        ctx.strokeStyle = P.ink; ctx.lineWidth = 1.3; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.arc(cx, cy, size * .62, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (e.label && phase > .6) {
        const left = e.at[0] < 52, dir = left ? -1 : 1;
        /* anchor dot sits on the element's own edge; the shelf line ends
           exactly under the centred label text */
        const ax = cx + dir * size * (inset ? .62 : .16), ay = cy - size * .12;
        const shelf = st.u * .13;
        const lx = Math.max(w * .1 + shelf / 2, Math.min(w * .9 - shelf / 2, ax + dir * st.u * .16));
        const ly = Math.max(h * .13, ay - st.u * .075);
        const draw = K.clamp((phase - .6) / .4);
        ctx.save(); ctx.globalAlpha = draw;
        ctx.strokeStyle = P.ink; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(ax, ay);
        ctx.lineTo(lx - dir * shelf / 2, ly); ctx.lineTo(lx + dir * shelf / 2, ly); ctx.stroke();
        ctx.fillStyle = P.ink;
        ctx.beginPath(); ctx.arc(ax, ay, 3, 0, Math.PI * 2); ctx.fill();
        ctx.font = `italic 600 ${st.u * .03}px ${SERIF}`;
        ctx.textAlign = 'center';
        ctx.fillText(e.label, lx, ly - st.u * .016, shelf + st.u * .06);
        ctx.restore();
      }
    });
    /* plate title + number, museum-label style */
    K.title(ctx, st, scene.title, P.ink, { font: SERIF, weight: 600, size: .054 });
    if (m.plate) {
      ctx.save();
      ctx.fillStyle = P.deep; ctx.textAlign = 'right';
      ctx.font = `600 ${st.u * .032}px ${SERIF}`;
      ctx.fillText(String(m.plate).toUpperCase(), w * .93, st.titleY - st.u * .01);
      ctx.strokeStyle = P.deep; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(w * .93 - st.u * .16, st.titleY + st.u * .012);
      ctx.lineTo(w * .93, st.titleY + st.u * .012); ctx.stroke();
      ctx.restore();
    }
    /* scale bar above the note */
    ctx.save();
    const sbY = strataBot + st.u * .035, sbW = st.u * .3;
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? P.paper : P.ink;
      ctx.fillRect(st.mx + i * sbW / 5, sbY, sbW / 5, st.u * .014);
    }
    ctx.strokeStyle = P.ink; ctx.lineWidth = 1; ctx.strokeRect(st.mx, sbY, sbW, st.u * .014);
    ctx.restore();
    if (m.note) {
      ctx.save(); ctx.fillStyle = P.deep;
      ctx.font = `italic 400 ${st.u * .032}px ${SERIF}`;
      ctx.fillText(m.note, st.mx, sbY + st.u * .055, st.vertical ? st.mw * .62 : st.mw);
      ctx.restore();
    }
    K.grain(ctx, w, h, .55, seed % 89 + 149);
    /* continuous motion: drifting dust in the stage light */
    ctx.save(); ctx.beginPath(); ctx.rect(st.x, st.y, st.width, st.height); ctx.clip();
    for (let i = 0; i < 14; i++) {
      const dx = st.x + ((K.hash(i * 3.7) + t * .008 * 1 * (1 + i % 3)) % 1) * st.width;
      const dy = st.y + (K.hash(i * 7.9) + Math.sin(t * .7 + i * 1.9) * .015) * st.height;
      ctx.globalAlpha = 0.2 * (.5 + .5 * Math.sin(t * 1.6 + i * 2.3));
      ctx.fillStyle = '#8a6a48';
      ctx.beginPath(); ctx.arc(dx, dy, st.u * .0035, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.restore(); /* camera */
    /* scene entrance: fade in from the material colour when the
       previous beat used this style (adapter-owned transition) */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.globalAlpha = (1 - bp / .14) * .88;
      ctx.fillStyle = '#f6f1e3';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }});
})();
