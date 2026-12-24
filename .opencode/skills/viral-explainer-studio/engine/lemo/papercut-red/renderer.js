/* Red papercut over a winter night: deep indigo layers, one red sheet
   cut into silhouettes and lanterns, pale snow ground, banner title. */
(() => {
  const P = { ink: '#f6ead2', main: '#d8261c', accent: '#f2a03d', soft: '#f6ead2' };
  VES.registerStyle('lemo:papercut-red', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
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
      window.__PREV_SCENE__.visualStyle === 'lemo:papercut-red';
    /* camera over the sheet: slow push + pan, direction from the seed,
       plus a barely-there handheld sway; never a locked frame */
    const camE = K.easeInOut(bp), camDir = seed % 2 ? 1 : -1;
    ctx.save();
    ctx.translate(w / 2 + camDir * (camE - .5) * st.u * 0.05,
      h * .46 + (camE - .5) * st.u * -0.02 +
      Math.sin(t * .45 + seed % 7) * st.u * .002);
    const camS = 1.035 + camE * 0.04;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .46);

    /* ground variant per scene: front-lit cream by day, indigo or
       plum dyed paper by night — the cut is red on every ground */
    const GV = [
      { sky: ['#f8ecd4', '#f4e2bc', '#eed9ae'], roof: '#e3cda0', punch: '#f6ead2',
        snow: '#fff8e6', snowDot: 'rgba(160,110,60,.35)', star: 0, note: '#7a1f1f', soft: '#2e6f8e' },
      { sky: ['#141c3f', '#27336b', '#3d4a8a'], roof: '#1b2450', punch: '#232d5e',
        snow: '#c9d4f2', snowDot: 'rgba(61,74,138,.35)', star: 1, note: '#232d5e', soft: '#f6ead2' },
      { sky: ['#2a1430', '#47204a', '#5e2c56'], roof: '#33183a', punch: '#3d1c42',
        snow: '#e6cfe0', snowDot: 'rgba(94,44,86,.35)', star: 1, note: '#3d1c42', soft: '#f6ead2' },
    ][seed % 3];
    P.soft = GV.soft;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, GV.sky[0]); sky.addColorStop(.55, GV.sky[1]); sky.addColorStop(1, GV.sky[2]);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    /* stars */
    const rand = K.rng(7);
    ctx.fillStyle = 'rgba(246,234,210,.85)';
    for (let i = 0; i < 70; i++) {
      const tw = .4 + .6 * Math.abs(Math.sin(t * 4 + i * 1.3));
      ctx.globalAlpha = tw * .8 * GV.star;
      ctx.fillRect(rand() * w, rand() * h * .55, 2, 2);
    }
    ctx.globalAlpha = 1;
    /* far rooftops silhouette */
    ctx.fillStyle = GV.roof;
    ctx.beginPath();
    ctx.moveTo(0, st.y + st.height * .62);
    for (let i = 0; i <= 8; i++) {
      const x = w * i / 8, peak = st.y + st.height * (.5 + (i % 2) * .07);
      ctx.lineTo(x - w * .045, peak + st.u * .05);
      ctx.lineTo(x, peak);
      ctx.lineTo(x + w * .045, peak + st.u * .05);
    }
    ctx.lineTo(w, st.y + st.height * .72); ctx.lineTo(0, st.y + st.height * .72);
    ctx.closePath(); ctx.fill();
    /* red cut-paper cloud band across the top of the stage, scalloped
       punched edge with negative-space dots */
    const bandY = st.y - st.u * .01, bandH = st.height * .24;
    const unfold = K.easeOut(K.clamp(rp / .4));
    ctx.save();
    ctx.beginPath(); ctx.rect(0, bandY, w * unfold, bandH + st.u * .06); ctx.clip();
    ctx.fillStyle = P.main;
    ctx.beginPath();
    ctx.moveTo(-st.u * .05, bandY);
    ctx.lineTo(w + st.u * .05, bandY);
    ctx.lineTo(w + st.u * .05, bandY + bandH * .55);
    for (let x = w; x > -st.u * .05; x -= st.u * .11) {
      ctx.arc(x - st.u * .055, bandY + bandH * .55, st.u * .055, 0, Math.PI, false);
    }
    ctx.closePath(); ctx.fill();
    /* punched detail: indigo dots and slits centred on each scallop */
    ctx.fillStyle = GV.punch;
    for (let x = w - st.u * .055; x > 0; x -= st.u * .11) {
      ctx.beginPath(); ctx.arc(x, bandY + bandH * .3, st.u * .014, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x - st.u * .02, bandY + bandH * .44, st.u * .04, st.u * .008);
    }
    ctx.restore();
    /* hanging lanterns, swaying */
    const lantern = (x, y, s, phase) => {
      const sway = Math.sin(t * 5 + phase) * st.u * .008;
      ctx.save(); ctx.translate(x + sway, y);
      ctx.strokeStyle = 'rgba(246,234,210,.7)'; ctx.lineWidth = 1.5;
      /* string runs all the way up to the valance's scalloped edge */
      const hangY = bandY + bandH * .55 + st.u * .03;
      ctx.beginPath(); ctx.moveTo(-sway, hangY - y); ctx.lineTo(0, -s * .72); ctx.stroke();
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.5);
      glow.addColorStop(0, 'rgba(242,160,61,.5)'); glow.addColorStop(1, 'rgba(242,160,61,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, s * 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = P.main;
      ctx.beginPath(); ctx.ellipse(0, 0, s * .52, s * .62, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(246,234,210,.75)'; ctx.lineWidth = Math.max(1.2, s * .045);
      for (const k of [-.62, -.3, 0, .3, .62]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(1, s * .52 * Math.cos(k * 1.2)), s * .62, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = P.accent;
      ctx.fillRect(-s * .2, -s * .72, s * .4, s * .12);
      ctx.fillRect(-s * .2, s * .6, s * .4, s * .12);
      ctx.strokeStyle = P.accent; ctx.lineWidth = Math.max(1.2, s * .05);
      ctx.beginPath(); ctx.moveTo(0, s * .72); ctx.lineTo(0, s * 1.05); ctx.stroke();
      ctx.restore();
    };
    const lj = ((seed >> 3) % 10) / 10 - .5;
    lantern(w * (.13 + lj * .05), st.y + st.height * .34, st.u * .075, 0);
    lantern(w * (.88 - lj * .04), st.y + st.height * .3, st.u * .09, 2.1);
    lantern(w * (.74 + lj * .07), st.y + st.height * .52, st.u * .055, 4.2);
    /* snow ground */
    ctx.fillStyle = GV.snow;
    ctx.beginPath();
    ctx.moveTo(0, st.y + st.height * .88);
    ctx.quadraticCurveTo(w * .3, st.y + st.height * .8, w * .55, st.y + st.height * .88);
    ctx.quadraticCurveTo(w * .8, st.y + st.height * .95, w, st.y + st.height * .87);
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = GV.snowDot;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.ellipse(K.hash(i * 3) * w, st.y + st.height * (.9 + K.hash(i * 7) * .16),
        st.u * .05, st.u * .008, 0, 0, Math.PI * 2); ctx.fill();
    }
    /* small red lanterns standing in the snow along its crest, each with
       its shadow directly under its base, above the note line */
    for (let i = 0; i < 7; i++) {
      const lx = w * (.08 + i * .14);
      const ly = st.y + st.height * (.93 + (i % 2) * .035);
      ctx.fillStyle = 'rgba(61,74,138,.4)';
      ctx.beginPath(); ctx.ellipse(lx, ly + st.u * .028, st.u * .03, st.u * .006, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = P.main;
      ctx.beginPath(); ctx.ellipse(lx, ly, st.u * .02, st.u * .026, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = P.accent;
      ctx.fillRect(lx - st.u * .012, ly - st.u * .032, st.u * .024, st.u * .008);
    }
    /* a red cut-paper branch ribbon behind the motifs joins them into one
       sheet composition instead of three floating cutouts */
    const boost = st.vertical ? 1.05 : 1.5;
    const items = (m.elements || []).map(e => ({ ...e,
      size: (e.size || 26) * boost,
      at: [50 + (e.at[0] - 50) * .94, e.at[1] + (st.vertical ? 2 : 4)] }));
    if (items.length > 1) {
      const pts = items.map(e => [st.x + e.at[0] / 100 * st.width,
                                  st.y + e.at[1] / 100 * st.height]);
      ctx.save();
      ctx.strokeStyle = 'rgba(216,38,28,.85)'; ctx.lineCap = 'round';
      ctx.lineWidth = st.u * .016;
      ctx.beginPath(); ctx.moveTo(pts[0][0] - st.u * .09, pts[0][1] + st.u * .05);
      for (let i = 1; i < pts.length; i++) {
        const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
        ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + st.u * .09,
          x2, y2 + st.u * .04);
      }
      ctx.stroke();
      /* punched dots along the ribbon */
      ctx.fillStyle = '#f6ead2';
      pts.forEach(([x, y]) => {
        ctx.beginPath(); ctx.arc(x, y + st.u * .045, st.u * .008, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }
    /* elements as cut silhouettes with cream punched outline */
    const heroIdx = items.findIndex(e => e.label);
    const heroLabel = heroIdx >= 0 ? items[heroIdx] : {};
    const heroCue = heroIdx >= 0 ? K.resolveCue(heroLabel, heroIdx, {}) : null;
    const heroRaw = heroIdx < 0 ? 0 : heroCue != null
      ? K.cuePhase(bp, heroCue, .16)
      : K.spreadStagger(bp, heroIdx, items.length);
    const heroLa = K.clamp((heroRaw - .5) / .3);
    K.elements(ctx, st, items.map(e => ({ ...e, label: undefined })), P, bp,
      { seconds: t, mode: 'pop', outline: 'rgba(246,234,210,.9)', outlineWidth: .04, labelColor: P.ink });
    if (heroLabel.label && heroLa > 0) {
      const hs = Math.min(st.width, st.height) * heroLabel.size / 100;
      ctx.save(); ctx.globalAlpha = heroLa;
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(90,10,8,.8)'; ctx.shadowBlur = 4;
      ctx.font = `700 ${st.u * .03}px Georgia, serif`;
      /* label lettered across the hero cutout itself */
      ctx.fillText(heroLabel.label,
        st.x + heroLabel.at[0] / 100 * st.width,
        st.y + heroLabel.at[1] / 100 * st.height + st.u * .01, hs * .8);
      ctx.restore();
    }
    /* title on a red ribbon banner */
    ctx.save();
    ctx.font = `800 ${st.u * .05}px Georgia,"Times New Roman",serif`;
    const lines = K.wrap(ctx, scene.title.toUpperCase(), st.mw * .9, 2);
    const bh = lines.length * st.u * .06 + st.u * .035;
    const by = st.titleY - st.u * .052;
    ctx.fillStyle = P.main;
    ctx.beginPath();
    ctx.moveTo(st.mx - st.u * .03, by);
    ctx.lineTo(w - st.mx + st.u * .03, by);
    ctx.lineTo(w - st.mx + st.u * .005, by + bh / 2);
    ctx.lineTo(w - st.mx + st.u * .03, by + bh);
    ctx.lineTo(st.mx - st.u * .03, by + bh);
    ctx.lineTo(st.mx - st.u * .005, by + bh / 2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(246,234,210,.8)'; ctx.lineWidth = 1.6;
    ctx.strokeRect(st.mx - st.u * .012, by + st.u * .01, st.mw + st.u * .024, bh - st.u * .02);
    ctx.fillStyle = P.ink; ctx.textAlign = 'center';
    lines.forEach((line, i) =>
      ctx.fillText(line, w / 2, by + st.u * .052 + i * st.u * .06));
    ctx.restore();
    K.note(ctx, st, m.note, GV.note, { align: 'center', font: 'Georgia,serif' });
    /* falling snow */
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    const sr = K.rng(21);
    for (let i = 0; i < 46; i++) {
      const fx = sr(), fy = (sr() + t * .14 * (0.5 + sr())) % 1;
      ctx.globalAlpha = .35 + sr() * .5;
      ctx.beginPath(); ctx.arc(fx * w + Math.sin(t * 3 + i) * 6, fy * h, 1.8 + sr() * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore(); /* camera */
    /* scene entrance: fade in from the material colour when the
       previous beat used this style (adapter-owned transition) */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.globalAlpha = (1 - bp / .14) * .88;
      ctx.fillStyle = '#f6ead2';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }});
})();
