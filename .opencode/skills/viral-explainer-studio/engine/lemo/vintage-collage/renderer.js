/* Vintage collage: torn paper scraps, a perforated stamp for the hero,
   faded map lines, tape and postmark over sepia elements. */
(() => {
  'use strict';
  const K = window.VESKit;
  const P = { main: '#7a4a21', accent: '#b3372a', soft: '#1f6f6b' };
  const INK = '#4a3826';
  function torn(ctx, x, y, w, h, seed) {
    const rand = K.rng(seed), pts = [];
    const n = 9;
    for (let i = 0; i <= n; i++) pts.push([x + w * i / n, y + (rand() - .5) * h * .05]);
    for (let i = 1; i <= n; i++) pts.push([x + w + (rand() - .5) * w * .04, y + h * i / n]);
    for (let i = 1; i <= n; i++) pts.push([x + w - w * i / n, y + h + (rand() - .5) * h * .05]);
    for (let i = 1; i < n; i++) pts.push([x + (rand() - .5) * w * .04, y + h - h * i / n]);
    ctx.beginPath();
    pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.closePath();
  }
  VES.registerStyle('lemo:vintage-collage', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const st = K.stage(w, h), m = scene.lemo || {};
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
      window.__PREV_SCENE__.visualStyle === 'lemo:vintage-collage';
    /* camera over the sheet: slow push + pan, direction from the seed,
       plus a barely-there handheld sway; never a locked frame */
    const camE = K.easeInOut(bp), camDir = seed % 2 ? 1 : -1;
    ctx.save();
    ctx.translate(w / 2 + camDir * (camE - .5) * st.u * 0.07,
      h * .46 + (camE - .5) * st.u * -0.03 +
      Math.sin(t * .45 + seed % 7) * st.u * .002);
    const camS = 1.03 + camE * 0.045;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .46);

    ctx.fillStyle = '#e9dfc9'; ctx.fillRect(0, 0, w, h);
    /* faded map: contour-ish curves + latitude lines */
    ctx.save(); ctx.strokeStyle = 'rgba(122,90,50,.28)'; ctx.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 14)
        ctx.lineTo(x, st.y + i * st.height * .15 + Math.sin(x / w * 5 + i * 1.8) * st.u * .035);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(31,111,107,.22)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(w * i / 4, st.y - st.u * .05);
      ctx.lineTo(w * i / 4 + st.u * .06, st.noteY); ctx.stroke();
    }
    ctx.restore();
    /* pasted color shapes: teal torn block, rust disc, ochre disc */
    ctx.save(); ctx.globalAlpha = .85;
    /* torn colour fields land differently on every table layout */
    const flip = seed % 2;
    ctx.fillStyle = [P.soft, '#b3372a', '#2e6f8e'][seed % 3];
    torn(ctx, flip ? -w * .04 : w * .66, st.y - st.u * .12, w * .38, st.height * .42,
      seed % 997 + 31); ctx.fill();
    ctx.fillStyle = '#c65a2e';
    ctx.beginPath(); ctx.arc(w * (flip ? .9 : .1), st.y + st.height * .58, st.u * .15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath(); ctx.arc(w * (flip ? .12 : .88), st.y + st.height * .82, st.u * .09, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    /* ransom-note title letters */
    ctx.save();
    const words = String(scene.title || '').toUpperCase().split(' ');
    let tx = st.mx, ty = st.titleY - st.u * .045;
    const rand = K.rng(seed % 997 + 99), cols = ['#f6efdd', '#2e2a24', '#b3372a', '#1f6f6b', '#d9a441'];
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const word of words) {
      const ww = word.length * st.u * .054 + st.u * .03; /* real letter advance */
      if (tx + ww > w - st.mx && tx > st.mx) { tx = st.mx; ty += st.u * .075; }
      for (const ch of word) {
        const s = st.u * (.04 + rand() * .012);
        ctx.save(); ctx.translate(tx + s / 2, ty + s / 2); ctx.rotate((rand() - .5) * .22);
        const bg = cols[Math.floor(rand() * cols.length)];
        ctx.fillStyle = 'rgba(74,56,38,.3)'; ctx.fillRect(-s / 2 + 2, -s / 2 + 3, s, s * 1.15);
        ctx.fillStyle = bg; ctx.fillRect(-s / 2, -s / 2, s, s * 1.15);
        ctx.fillStyle = bg === '#f6efdd' || bg === '#d9a441' ? INK : '#f6efdd';
        ctx.font = `800 ${s * .78}px Georgia, 'Times New Roman', serif`;
        ctx.fillText(ch, 0, s * .05);
        ctx.restore(); tx += s + st.u * .004;
      }
      tx += st.u * .026;
    }
    ctx.restore();
    /* elements pasted as scraps; hero inside a perforated stamp.
       Scrap centres are relaxed so overlaps stay deliberate edge
       crossings, never one scrap swallowing another's subject/label. */
    const base = Math.min(st.width, st.height);
    const scraps = (m.elements || []).map((item, i) => {
      const size = base * (item.size || 26) / 100 * (st.vertical ? 1.0 : 1.55);
      return { item, i, size, pw: size * 1.42, phh: size * 1.3,
               x: st.x + item.at[0] / 100 * st.width,
               y: st.y + item.at[1] / 100 * st.height };
    });
    for (let iter = 0; iter < 28; iter++) {
      for (let a = 0; a < scraps.length; a++) for (let b = a + 1; b < scraps.length; b++) {
        const A = scraps[a], B = scraps[b];
        const ox = (A.pw + B.pw) / 2 * .8 - Math.abs(B.x - A.x);
        const oy = (A.phh + B.phh) / 2 * .8 - Math.abs(B.y - A.y);
        if (ox > 0 && oy > 0) {
          if (ox < oy) { const push = ox / 2 * Math.sign(B.x - A.x || 1); A.x -= push; B.x += push; }
          else { const push = oy / 2 * Math.sign(B.y - A.y || 1); A.y -= push; B.y += push; }
        }
      }
      for (const sc of scraps) {
        sc.x = Math.max(st.x + sc.pw * .42, Math.min(st.x + st.width - sc.pw * .42, sc.x));
        sc.y = Math.max(st.y + sc.phh * .42, Math.min(st.noteY - st.u * .06 - sc.phh * .42, sc.y));
      }
    }
    /* hand-cut plane in profile: the kit plane is an abstract shard */
    const cutPlane = (x, y, size, color, alpha, rot) => {
      const s2 = size / 2;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(rot - .1);
      ctx.fillStyle = color;
      /* fuselage tapering to the tail */
      ctx.beginPath();
      ctx.moveTo(-s2 * 1.02, s2 * .12);
      ctx.quadraticCurveTo(-s2 * .2, -s2 * .3, s2 * .72, -s2 * .22);
      ctx.quadraticCurveTo(s2 * 1.08, -s2 * .14, s2 * 1.02, s2 * .02);
      ctx.quadraticCurveTo(s2 * .4, s2 * .3, -s2 * .55, s2 * .26);
      ctx.closePath(); ctx.fill();
      /* main wing sweeping down-forward, tail fin up */
      ctx.beginPath();
      ctx.moveTo(-s2 * .05, s2 * .16); ctx.lineTo(s2 * .34, s2 * .16);
      ctx.lineTo(s2 * .02, s2 * .86); ctx.lineTo(-s2 * .3, s2 * .86);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s2 * .98, s2 * .08); ctx.lineTo(-s2 * .78, -s2 * .52);
      ctx.lineTo(-s2 * .52, -s2 * .5); ctx.lineTo(-s2 * .6, s2 * .06);
      ctx.closePath(); ctx.fill();
      /* portholes cut to paper */
      ctx.fillStyle = '#f8f2e2';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.arc(s2 * (.18 + i * .19), -s2 * .05, s2 * .055, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    };
    for (const sc of scraps) {
      const { item, i, size, pw, phh } = sc;
      const ph = K.easeOut(K.stagger(rp, i, .12, .45));
      if (ph <= 0) continue;
      const x = sc.x, y = sc.y + (1 - ph) * st.u * .07;
      const rot = (K.hash(i * 7 + 3) - .5) * .13;
      ctx.save(); ctx.globalAlpha = ph; ctx.translate(x, y); ctx.rotate(rot);
      ctx.fillStyle = 'rgba(74,56,38,.28)';
      torn(ctx, -pw / 2 + st.u * .012, -phh / 2 + st.u * .015, pw, phh, 50 + i); ctx.fill();
      ctx.fillStyle = i === 0 ? '#f8f2e2' : '#f1e7d0';
      torn(ctx, -pw / 2, -phh / 2, pw, phh, 50 + i); ctx.fill();
      /* faint engraved hatching on the scrap, behind the subject */
      ctx.strokeStyle = 'rgba(122,74,33,.08)'; ctx.lineWidth = 1;
      for (let hx = -pw / 2 + st.u * .03; hx < pw / 2 - st.u * .02; hx += st.u * .022) {
        ctx.beginPath(); ctx.moveTo(hx, phh / 2 - st.u * .05);
        ctx.lineTo(hx + st.u * .05, -phh / 2 + st.u * .05); ctx.stroke();
      }
      if (i === 0) { /* stamp frame + perforations */
        ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .006;
        ctx.strokeRect(-pw / 2 + st.u * .022, -phh / 2 + st.u * .022, pw - st.u * .044, phh - st.u * .044);
        ctx.fillStyle = '#e9dfc9';
        const step = st.u * .026;
        for (let px = -pw / 2; px <= pw / 2; px += step)
          for (const py of [-phh / 2, phh / 2]) {
            ctx.beginPath(); ctx.arc(px, py, st.u * .009, 0, Math.PI * 2); ctx.fill();
          }
        for (let py = -phh / 2; py <= phh / 2; py += step)
          for (const px of [-pw / 2, pw / 2]) {
            ctx.beginPath(); ctx.arc(px, py, st.u * .009, 0, Math.PI * 2); ctx.fill();
          }
        ctx.fillStyle = P.accent; ctx.textAlign = 'center';
        ctx.font = `700 ${st.u * .024}px Georgia, serif`;
        ctx.fillText('· POSTAGE ·', 0, -phh / 2 + st.u * .052);
      }
      /* tape strip pivoting on the scrap's top edge, half on the paper */
      ctx.save(); ctx.translate(0, -phh / 2); ctx.rotate(-.42);
      ctx.globalAlpha = .55 * ph;
      ctx.fillStyle = '#e5d9ae';
      ctx.fillRect(-st.u * .055, -st.u * .018, st.u * .11, st.u * .036);
      ctx.restore();
      ctx.restore();
      /* subject centred in its scrap, clear of POSTAGE and the label slip */
      const drop = i === 0 ? size * .02 : -size * .05;
      if (item.kind === 'plane') {
        cutPlane(x - Math.sin(rot) * drop, y + Math.cos(rot) * drop,
          size * .92, P[item.tone] || P.main, ph, rot);
      } else {
        K.element(ctx, item.kind, x - Math.sin(rot) * drop, y + Math.cos(rot) * drop,
          size * .88, P[item.tone] || P.main, { alpha: ph, rotate: rot });
      }
      /* label on its own typewriter slip inside the scrap's foot */
      if (ph > .85 && item.label) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
        ctx.font = `700 ${st.u * .025}px 'Courier New', monospace`;
        const tw = ctx.measureText(item.label).width + st.u * .04;
        ctx.fillStyle = 'rgba(74,56,38,.25)';
        ctx.fillRect(-tw / 2 + 2, phh / 2 - st.u * .062 + 2, tw, st.u * .04);
        ctx.fillStyle = '#fbf6e8';
        ctx.fillRect(-tw / 2, phh / 2 - st.u * .062, tw, st.u * .04);
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        ctx.fillText(item.label, 0, phh / 2 - st.u * .033);
        ctx.restore();
      }
    }
    /* postmark rings */
    ctx.save(); ctx.globalAlpha = .5; ctx.strokeStyle = INK; ctx.lineWidth = st.u * .004;
    const pmx = w * (seed % 2 ? .1 : .9), pmy = st.y + st.height * .05;
    for (const r of [.062, .047]) {
      ctx.beginPath(); ctx.arc(pmx, pmy, st.u * r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = INK; ctx.textAlign = 'center';
    ctx.font = `700 ${st.u * .02}px 'Courier New', monospace`;
    ctx.fillText('AIR MAIL', pmx, pmy + st.u * .007);
    ctx.restore();
    K.note(ctx, st, m.note, INK, { font: "'Courier New', monospace", weight: 700 });
    K.grain(ctx, w, h, 1.1, seed % 89 + 23);
    K.vignette(ctx, w, h, .28);
    /* continuous motion: drifting dust in the stage light */
    ctx.save(); ctx.beginPath(); ctx.rect(st.x, st.y, st.width, st.height); ctx.clip();
    for (let i = 0; i < 14; i++) {
      const dx = st.x + ((K.hash(i * 3.7) + t * .008 * 1 * (1 + i % 3)) % 1) * st.width;
      const dy = st.y + (K.hash(i * 7.9) + Math.sin(t * .7 + i * 1.9) * .015) * st.height;
      ctx.globalAlpha = 0.22 * (.5 + .5 * Math.sin(t * 1.6 + i * 2.3));
      ctx.fillStyle = '#7a4a21';
      ctx.beginPath(); ctx.arc(dx, dy, st.u * .0035, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.restore(); /* camera */
    /* scene entrance: fade in from the material colour when the
       previous beat used this style (adapter-owned transition) */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.globalAlpha = (1 - bp / .14) * .88;
      ctx.fillStyle = '#e9dfc9';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }});
})();
