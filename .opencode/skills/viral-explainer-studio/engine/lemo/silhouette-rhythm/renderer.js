/* Silhouette rhythm: black shapes dancing on a sunset gradient,
   big low sun, horizon reflections, beat bounce and freeze. */
(() => {
  'use strict';
  const K = window.VESKit;
  const P = { main: '#160a14', accent: '#2b0f22', soft: '#160a14' };
  /* Dancing silhouette: jointed limbs, leaning torso, head with bun.
     Variant 0 wears a flared dress, variant 1 trousers. Feet at feetY
     (standing foot), height = H, `ph` drives the dance cycle. */
  function dancer(ctx, x, feetY, H, ph, flip, variant) {
    const hop = Math.abs(Math.sin(ph * Math.PI)) * H * .045;
    const sway = Math.sin(ph * Math.PI * 2) * .06;
    ctx.save();
    ctx.translate(x, feetY - hop); ctx.scale(flip, 1);
    ctx.fillStyle = P.main; ctx.strokeStyle = P.main;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const hipX = sway * H * .4, hipY = -H * .48;
    const shX = hipX + H * .07, shY = -H * .79;
    /* standing leg: hip -> knee -> ankle -> pointed foot */
    ctx.lineWidth = H * .085;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(hipX - H * .05, -H * .25);
    ctx.lineTo(-H * .03, -H * .03);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-H * .05, -H * .015); ctx.lineTo(H * .07, -H * .015); ctx.stroke();
    /* lifted leg: thigh raised, shin folded, toe pointed */
    const kick = .5 + .5 * Math.sin(ph * Math.PI * 2 + 1.2);
    const kneeX = hipX + H * (.2 + kick * .1), kneeY = hipY + H * (.1 - kick * .16);
    const toeX = kneeX + H * .05, toeY = kneeY + H * (.3 - kick * .12);
    ctx.beginPath();
    ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(toeX, toeY);
    ctx.stroke();
    ctx.lineWidth = H * .06;
    ctx.beginPath(); ctx.moveTo(toeX, toeY); ctx.lineTo(toeX + H * .09, toeY + H * .03); ctx.stroke();
    /* torso: tapered, leaning into the beat */
    ctx.beginPath();
    ctx.moveTo(shX - H * .13, shY);
    ctx.quadraticCurveTo(shX + H * .02, (shY + hipY) / 2, hipX + H * .11, hipY + H * .04);
    ctx.lineTo(hipX - H * .12, hipY + H * .04);
    ctx.quadraticCurveTo(shX - H * .16, (shY + hipY) / 2, shX - H * .13, shY);
    ctx.closePath(); ctx.fill();
    if (variant === 0) { /* flared dress over the hips, hem swinging */
      const hem = Math.sin(ph * Math.PI * 2) * H * .05;
      ctx.beginPath();
      ctx.moveTo(hipX - H * .1, hipY - H * .06);
      ctx.lineTo(hipX + H * .12, hipY - H * .06);
      ctx.quadraticCurveTo(hipX + H * .3 + hem, hipY + H * .2, hipX + H * .2 + hem, hipY + H * .3);
      ctx.quadraticCurveTo(hipX, hipY + H * .38, hipX - H * .24 + hem, hipY + H * .28);
      ctx.quadraticCurveTo(hipX - H * .28 + hem, hipY + H * .16, hipX - H * .1, hipY - H * .06);
      ctx.closePath(); ctx.fill();
    }
    /* arms: one reaching up-back, one sweeping out-down, elbows bent */
    const wave = Math.sin(ph * Math.PI * 2) * H * .05;
    ctx.lineWidth = H * .07;
    ctx.beginPath();
    ctx.moveTo(shX, shY + H * .03);
    ctx.lineTo(shX + H * .24, shY - H * .14 + wave);
    ctx.lineTo(shX + H * .34, shY - H * .38 + wave);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(shX, shY + H * .03);
    ctx.lineTo(shX - H * .27, shY + H * .1 - wave);
    ctx.lineTo(shX - H * .42, shY - H * .02 - wave);
    ctx.stroke();
    /* neck + head + bun, chin lifted */
    ctx.lineWidth = H * .07;
    ctx.beginPath(); ctx.moveTo(shX + H * .02, shY); ctx.lineTo(shX + H * .06, shY - H * .09); ctx.stroke();
    ctx.beginPath(); ctx.arc(shX + H * .09, shY - H * .17, H * .085, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(shX - H * .015, shY - H * .23, H * .045, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function noteShape(ctx, cx, cy, size, t) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy + Math.sin(t * 6.28) * s * .1);
    ctx.rotate(Math.sin(t * 3.14) * .08);
    ctx.fillStyle = P.main; ctx.strokeStyle = P.main; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * .3, -s * .95); ctx.lineTo(s * .8, -s * 1.08);
    ctx.lineTo(s * .8, -s * .66); ctx.lineTo(-s * .3, -s * .53);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-s * .3, -s * .95, s * .17, s * 1.52);
    ctx.fillRect(s * .63, -s * 1.08, s * .17, s * 1.52);
    for (const [nx, ny] of [[-.45, .62], [.45, .5]]) {
      ctx.beginPath(); ctx.ellipse(nx * s, ny * s, s * .37, s * .28, -.35, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  VES.registerStyle('lemo:silhouette-rhythm', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const st = K.stage(w, h), m = scene.lemo || {};
    const horizon = h * (st.vertical ? .66 : .72);
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#5b2a86'); sky.addColorStop(.38, '#c73e7c');
    sky.addColorStop(.68, '#f27059'); sky.addColorStop(1, '#ffb347');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, horizon);
    /* sun disc sinking toward the horizon */
    const sunR = st.u * .175, sunY = horizon - sunR * (.35 + .45 * K.easeInOut(rp));
    const sg = ctx.createRadialGradient(w / 2, sunY, sunR * .2, w / 2, sunY, sunR * 1.9);
    sg.addColorStop(0, 'rgba(255,236,190,.95)'); sg.addColorStop(.45, 'rgba(255,190,110,.55)');
    sg.addColorStop(1, 'rgba(255,160,90,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, w, horizon);
    ctx.fillStyle = '#ffe9bd';
    ctx.beginPath(); ctx.arc(w / 2, sunY, sunR, 0, Math.PI * 2); ctx.fill();
    /* distant bird silhouettes crossing */
    ctx.save(); ctx.fillStyle = P.main;
    for (let i = 0; i < 6; i++) {
      const bx = ((i * .17 + t * .12) % 1.15 - .07) * w;
      const by = st.y + st.height * (.1 + (i % 3) * .07) + Math.sin(t * 9 + i * 2) * st.u * .008;
      const s = st.u * .02;
      ctx.beginPath();
      ctx.moveTo(bx - s, by); ctx.quadraticCurveTo(bx - s * .4, by - s * .7, bx, by);
      ctx.quadraticCurveTo(bx + s * .4, by - s * .7, bx + s, by);
      ctx.quadraticCurveTo(bx + s * .4, by - s * .25, bx, by + s * .18);
      ctx.quadraticCurveTo(bx - s * .4, by - s * .25, bx - s, by);
      ctx.fill();
    }
    ctx.restore();
    /* water / stage floor below horizon */
    const water = ctx.createLinearGradient(0, horizon, 0, h);
    water.addColorStop(0, '#7a2b52'); water.addColorStop(1, '#1d0a24');
    ctx.fillStyle = water; ctx.fillRect(0, horizon, w, h - horizon);
    ctx.save(); ctx.strokeStyle = 'rgba(255,200,140,.5)'; ctx.lineWidth = st.u * .004;
    const rand = K.rng(17);
    for (let i = 0; i < 26; i++) {
      const yy = horizon + rand() * (h - horizon) * .55;
      const len = st.u * (.03 + rand() * .12) * (1 - (yy - horizon) / h);
      const xx = w / 2 + (rand() - .5) * w * .7;
      ctx.globalAlpha = .25 + rand() * .5;
      ctx.beginPath(); ctx.moveTo(xx - len / 2, yy); ctx.lineTo(xx + len / 2, yy); ctx.stroke();
    }
    ctx.restore();
    K.title(ctx, st, scene.title, '#ffffff', { align: 'center', weight: 800 });
    /* dancers: enter, dance on the beat, freeze near the end */
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.12 : 1.6);
    const beat = Math.min(rp / .8, 1);
    const SKY = {music:1, sun:1, moon:1, star:1, bird:1, heart:1, question:1, bolt:1};
    const placed = (m.elements || []).map((item, i) => {
      const size = base * (item.size || 26) / 100;
      let x = st.x + item.at[0] / 100 * st.width;
      x = Math.max(size * .45, Math.min(w - size * .45, x));
      return { item, i, size, x };
    });
    for (let iter = 0; iter < 16; iter++) {
      let moved = false;
      for (let a = 0; a < placed.length; a++) for (let b = a + 1; b < placed.length; b++) {
        const A = placed[a], B = placed[b];
        if (SKY[A.item.kind] || SKY[B.item.kind]) continue;
        const min = (A.size + B.size) * .5;
        if (Math.abs(B.x - A.x) < min) {
          const push = Math.min((min - Math.abs(B.x - A.x)) / 2, st.u * .05);
          const dir = B.x >= A.x ? 1 : -1;
          A.x -= dir * push; B.x += dir * push; moved = true;
        }
      }
      if (!moved) break;
    }
    let dancerIdx = 0;
    for (const { item, i, size, x } of placed) {
      const ph = K.easeOut(K.stagger(rp, i, .12, .4));
      if (ph <= 0) continue;
      const enterX = x + (i % 2 ? 1 : -1) * (1 - ph) * w * .16;
      const dancePh = beat * 2 + i * .5;
      if (SKY[item.kind]) {
        const y = st.y + item.at[1] / 100 * st.height
          - Math.abs(Math.sin(beat * Math.PI * 4 + i)) * st.u * .02;
        ctx.save(); ctx.globalAlpha = ph;
        if (item.kind === 'music') noteShape(ctx, enterX, y, size * .82, t + i);
        else K.element(ctx, item.kind, enterX, y, size, P.main, { alpha: 1, scale: K.backOut(ph) });
        ctx.restore();
        if (ph > .85 && item.label)
          K.elementLabel(ctx, enterX, y + size * .6 + st.u * .03, item.label, '#ffffff', st.u, 'rgba(22,10,20,.55)');
        continue;
      }
      const H = item.kind === 'person' ? size * 1.18 : size;
      /* reflection in the water, registered to the feet */
      ctx.save();
      ctx.beginPath(); ctx.rect(0, horizon, w, h - horizon); ctx.clip();
      ctx.globalAlpha = .22 * ph;
      ctx.translate(0, horizon * 1.5); ctx.scale(1, -.5);
      if (item.kind === 'person')
        dancer(ctx, enterX, horizon, H * K.backOut(ph), dancePh, dancerIdx % 2 ? -1 : 1, dancerIdx % 2);
      else
        K.element(ctx, item.kind, enterX, horizon - size / 2, size, P.main, { alpha: 1 });
      ctx.restore();
      ctx.save(); ctx.fillStyle = 'rgba(20,5,18,.45)'; /* contact shadow */
      ctx.beginPath();
      ctx.ellipse(enterX, horizon + st.u * .012, size * .34, st.u * .014, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.restore();
      ctx.save(); ctx.globalAlpha = ph;
      if (item.kind === 'person') {
        dancer(ctx, enterX, horizon, H * K.backOut(ph), dancePh, dancerIdx % 2 ? -1 : 1, dancerIdx % 2);
        dancerIdx++;
      } else {
        K.element(ctx, item.kind, enterX, horizon - size / 2, size, P[item.tone] || P.main,
          { alpha: 1, scale: K.backOut(ph) });
      }
      ctx.restore();
      if (ph > .85 && item.label) {
        ctx.save(); ctx.font = `700 ${st.u * .03}px sans-serif`;
        const lw = ctx.measureText(item.label).width + st.u * .04;
        ctx.fillStyle = 'rgba(22,10,20,.62)';
        K.rounded(ctx, enterX - lw / 2, horizon + st.u * .03, lw, st.u * .048, st.u * .01); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
        ctx.fillText(item.label, enterX, horizon + st.u * .064);
        ctx.restore();
      }
    }
    if (m.note) {
      ctx.save(); ctx.font = `600 ${st.u * .032}px sans-serif`;
      const nw = Math.min(st.mw, ctx.measureText(m.note).width + st.u * .06);
      ctx.fillStyle = 'rgba(22,10,20,.55)';
      const ny = horizon + st.u * (st.vertical ? .15 : .115);
      K.rounded(ctx, (w - nw) / 2, ny - st.u * .036, nw, st.u * .054, st.u * .012); ctx.fill();
      ctx.fillStyle = '#ffd9c2'; ctx.textAlign = 'center';
      ctx.fillText(m.note, w / 2, ny, nw - st.u * .04);
      ctx.restore();
    }
  }});
})();
