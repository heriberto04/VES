/* 16-bit pixel RPG: the whole scene is rendered at low resolution and
   upscaled with nearest-neighbour, with a typing dialog box and HUD bars. */
(() => {
  const P = { ink: '#181425', main: '#f2c14e', accent: '#4ea5d9', soft: '#7bc96f', deep: '#8e4585' };
  /* Blocky rect-built sprites (axis-aligned = true pixel look).
     Origin: centre x, feet at groundY, height = size. */
  function hero(c, x, groundY, size, tunic, t) {
    const u = size / 20; /* one sprite pixel */
    const R = (rx, ry, rw, rh, col) => { c.fillStyle = col; c.fillRect(x + rx * u, groundY + ry * u, rw * u, rh * u); };
    const bob = Math.floor(t * 4) % 2 ? 0 : -u * .5;
    R(-4.5, -1, 9, 1, 'rgba(24,20,37,.35)'); /* shadow */
    R(-3.4, -2.2, 2.6, 2.2, '#5a3a22'); R(.8, -2.2, 2.6, 2.2, '#5a3a22'); /* boots */
    R(-3.2, -6.4, 2.2, 4.4, '#3a4a7a'); R(1, -6.4, 2.2, 4.4, '#2e3c66'); /* legs */
    R(-4.2, -11.6, 8.4, 5.4, tunic); /* tunic torso */
    R(-4.2, -11.6, 2, 5.4, 'rgba(255,255,255,.25)');
    R(-4.2, -7.6, 8.4, 1.4, '#5a3a22'); /* belt */
    R(-.9, -7.5, 1.8, 1.2, '#ffd76a'); /* buckle */
    R(-6.2, -11.4, 2, 4.6, tunic); R(4.2, -11.4, 2, 4.6, tunic); /* sleeves */
    R(-6.2, -7, 2, 1.8, '#f2c49b'); R(4.2, -7, 2, 1.8, '#f2c49b'); /* hands */
    R(-3.6, -13, 7.2, 1.6, '#e05252'); /* scarf */
    R(2.2, -11.6, 1.6, 3, '#c23e3e'); /* scarf tail */
    const hy = -19.6 + bob / u;
    R(-3.8, hy, 7.6, 6.8, '#f2c49b'); /* head */
    R(-4.2, hy - .6, 8.4, 2.6, '#6b4226'); /* hair top */
    R(-4.2, hy + 1.6, 1.4, 3.6, '#6b4226'); R(2.8, hy + 1.6, 1.4, 3.6, '#6b4226');
    R(-2.4, hy + 3.4, 1.1, 1.5, P.ink); R(1.3, hy + 3.4, 1.1, 1.5, P.ink); /* eyes */
    R(-.7, hy + 5.6, 1.4, .6, '#b06a4a'); /* mouth */
    R(-3.4, hy + 5, 1.2, .8, 'rgba(224,82,82,.55)'); R(2.2, hy + 5, 1.2, .8, 'rgba(224,82,82,.55)');
  }
  function house(c, x, groundY, size) {
    const u = size / 20;
    const R = (rx, ry, rw, rh, col) => { c.fillStyle = col; c.fillRect(x + rx * u, groundY + ry * u, rw * u, rh * u); };
    R(-8.5, -1, 17, 1, 'rgba(24,20,37,.3)');
    R(-7, -11, 14, 11, '#f0e2c4'); /* walls */
    R(-7, -11, 3, 11, 'rgba(255,255,255,.35)');
    R(4.6, -11, 2.4, 11, 'rgba(90,58,34,.22)');
    R(-7.4, -2, 14.8, 2, '#8a6a4a'); /* foundation */
    for (let i = 0; i < 6; i++) /* stepped pixel roof */
      R(-8.6 + i * 1.35, -12.2 - i * 1.25, 17.2 - i * 2.7, 1.5, i % 2 ? '#b84a3a' : '#c95540');
    R(4.4, -19.4, 2.2, 4.4, '#8a6a4a'); R(4.1, -20, 2.8, 1, '#6e5238'); /* chimney */
    R(-1.7, -7.6, 3.4, 7.6, '#6e4525'); /* door */
    R(-1.7, -8.4, 3.4, 1, '#6e4525');
    R(.7, -4.2, .7, .7, '#ffd76a'); /* knob */
    for (const wx of [-5.6, 3.2]) { /* lit windows, cross frames */
      R(wx, -9.4, 2.6, 3, '#ffd76a');
      R(wx + 1.05, -9.4, .5, 3, '#6e4525'); R(wx, -8.1, 2.6, .5, '#6e4525');
      R(wx - .3, -6.2, 3.2, .6, '#8a6a4a'); /* sill + flowers */
      R(wx, -6.9, .7, .7, '#e05252'); R(wx + 1.9, -6.9, .7, .7, '#ff8fab');
    }
  }
  function tree(c, x, groundY, size) {
    const u = size / 20;
    const R = (rx, ry, rw, rh, col) => { c.fillStyle = col; c.fillRect(x + rx * u, groundY + ry * u, rw * u, rh * u); };
    R(-5, -1, 10, 1, 'rgba(24,20,37,.3)');
    R(-1.1, -7, 2.2, 7, '#6e4525'); R(-1.1, -7, .8, 7, '#8a5f36'); /* trunk */
    R(-3.4, -9.4, 2.6, 1.4, '#6e4525'); R(.8, -10.2, 2.6, 1.4, '#6e4525'); /* branches */
    const blob = (rx, ry, rw, rh, col) => { /* canopy block, cut corners */
      R(rx + 1, ry, rw - 2, rh, col); R(rx, ry + 1, rw, rh - 2, col);
    };
    blob(-6.4, -14.6, 12.8, 7.4, '#2e7d46');
    blob(-4.6, -18.6, 9.2, 5.4, '#379457');
    blob(-6.4, -14.6, 5.4, 7.4, 'rgba(255,255,255,.14)');
    blob(1.6, -15.6, 4.8, 8.4, 'rgba(24,20,37,.18)');
    for (const [ax, ay] of [[-4.4, -12.4], [.6, -16.6], [3.8, -11.4], [-1.8, -10.2]])
      R(ax, ay, 1.1, 1.1, '#e05252'); /* apples */
  }
  let low = null;
  VES.registerStyle('lemo:pixel-rpg', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress; authored reveals spread
       across ~85% of the beat, t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, m = scene.lemo;
    const LW = 320, LH = Math.round(320 * h / w);
    if (!low) low = document.createElement('canvas');
    if (low.width !== LW || low.height !== LH) { low.width = LW; low.height = LH; }
    const c = low.getContext('2d');
    const st = K.stage(LW, LH);
    const vertical = LH > LW;
    const dy = LH - (vertical ? Math.round(LH * .17) : 48) - 8;
    const dh = LH - dy - 8;
    const gy = Math.round(LH * (vertical ? .44 : .42));
    /* banded sky + parallax hills */
    const bands = ['#2b3a67', '#3d5a80', '#6d9dc5', '#a8c6dd'];
    bands.forEach((color, i) => { c.fillStyle = color; c.fillRect(0, gy * i / 4, LW, gy / 4 + 1); });
    const skyRand = K.rng(41); /* pixel stars + blocky clouds */
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 46; i++) {
      c.globalAlpha = .35 + .65 * Math.abs(Math.sin(t * 3 + i * 1.7));
      c.fillRect(Math.floor(skyRand() * LW / 4) * 4, Math.floor(skyRand() * gy * .55 / 4) * 4, 3, 3);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      const cloudX = ((i * 137 + t * 9) % (LW + 90)) - 45, cloudY = 34 + i * 30;
      c.fillStyle = 'rgba(255,255,255,.82)';
      c.fillRect(cloudX, cloudY, 52, 10); c.fillRect(cloudX + 10, cloudY - 8, 30, 8);
      c.fillStyle = 'rgba(168,198,221,.9)';
      c.fillRect(cloudX, cloudY + 8, 52, 4);
    }
    c.fillStyle = '#f7e8a0'; /* stepped pixel moon */
    const moonX = LW * .8, moonY = LH * .13;
    c.fillRect(moonX - 9, moonY - 13, 18, 26); c.fillRect(moonX - 13, moonY - 9, 26, 18);
    c.fillStyle = '#e3cf7e';
    c.fillRect(moonX - 5, moonY - 4, 5, 5); c.fillRect(moonX + 4, moonY + 5, 4, 4);
    c.fillStyle = '#3f6d4e'; /* stepped hill silhouette */
    for (let x = 0; x < LW; x += 8) {
      const hillH = Math.round(Math.abs(Math.sin(x * .021)) * LH * .085 / 4) * 4;
      c.fillRect(x, gy - hillH, 8, hillH);
    }
    c.fillStyle = '#35603f';
    for (let x = 0; x < LW; x += 8) {
      const hillH = Math.round(Math.abs(Math.sin(x * .021 + 2.2)) * LH * .05 / 4) * 4;
      c.fillRect(x, gy - hillH, 8, hillH);
    }
    /* tiled ground filling exactly from horizon to the dialog box;
       tiles share edges, last row registers to the dialog top */
    const tile = 16, rows = Math.ceil((dy - gy) / tile);
    for (let row = 0; row < rows; row++) for (let col = 0; col < LW / tile; col++) {
      c.fillStyle = (row + col) % 2 ? '#4c8a54' : '#53955c';
      c.fillRect(col * tile, gy + row * tile, tile, Math.min(tile, dy - gy - row * tile));
    }
    const grassRand = K.rng(97); /* grass tufts + flowers */
    for (let i = 0; i < 70; i++) {
      const gx = Math.floor(grassRand() * LW / 4) * 4;
      const gy2 = gy + 6 + Math.floor(grassRand() * (dy - gy - 14) / 4) * 4;
      c.fillStyle = i % 9 ? '#3c7a47' : '#ffd76a';
      c.fillRect(gx, gy2, 3, i % 9 ? 6 : 3);
      if (i % 9) c.fillRect(gx + 4, gy2 + 2, 3, 4);
    }
    /* fireflies drifting over the field (above the dialog/caption zone):
       the ambient that keeps the post-reveal hold alive */
    for (let i = 0; i < 16; i++) {
      const fx = ((i * 67 + t * (5 + i % 4 * 2)) % (LW + 16)) - 8;
      const fy = gy + 10 + (i * 37) % Math.max(20, dy - gy - 26)
        + Math.round(Math.sin(t * 2.2 + i * 1.9) * 3 / 2) * 2;
      c.globalAlpha = .35 + .65 * Math.abs(Math.sin(t * 3.1 + i * 2.4));
      c.fillStyle = i % 3 ? '#ffe98a' : '#b8f2a0';
      c.fillRect(Math.round(fx / 2) * 2, fy, 3, 3);
    }
    c.globalAlpha = 1;
    /* sprites grounded on one field line, scaled to the frame */
    const items = m.elements || [];
    const groundLine = gy + (dy - gy) * .42;
    const KIND_SCALE = { person: .8, house: 1.42, tree: 1.12, castle: 1.4, building: 1.35 };
    const sprite = item => {
      const x = st.x + item.at[0] / 100 * st.width;
      const size = LH * (vertical ? .18 : .26) * ((item.size || 28) / 30)
        * (KIND_SCALE[item.kind] || 1);
      return [x, size];
    };
    /* dirt path joining dialog -> each sprite's feet, in authored order */
    if (items.length) { /* dirt road along the feet line + spur to dialog */
      c.fillStyle = '#c9b458';
      c.fillRect(0, groundLine - 3, LW, 15);
      c.fillStyle = '#b39f45';
      c.fillRect(0, groundLine + 9, LW, 3);
      const roadRand = K.rng(53);
      for (let i = 0; i < 46; i++) {
        c.fillStyle = i % 3 ? '#d8c26e' : '#a8903e';
        c.fillRect(Math.floor(roadRand() * LW / 4) * 4,
                   groundLine - 1 + Math.floor(roadRand() * 3) * 4, 5, 3);
      }
      c.fillStyle = '#c9b458';
      c.fillRect(LW / 2 - 9, groundLine + 12, 18, dy - groundLine - 12);
    }
    const spots = items.map(item => { const [x, size] = sprite(item); return { x, size }; });
    for (let iter = 0; iter < 16; iter++) {
      let moved = false;
      for (let a = 0; a < spots.length; a++) for (let b = a + 1; b < spots.length; b++) {
        const A = spots[a], B = spots[b];
        const min = (A.size + B.size) * .4;
        if (Math.abs(B.x - A.x) < min) {
          const push = Math.min((min - Math.abs(B.x - A.x)) / 2, 6);
          const dir = B.x >= A.x ? 1 : -1;
          A.x -= dir * push; B.x += dir * push; moved = true;
        }
      }
      for (const sp of spots) sp.x = Math.max(sp.size * .45, Math.min(LW - sp.size * .45, sp.x));
      if (!moved) break;
    }
    items.forEach((item, i) => {
      /* authored reveals spread to 85% of the beat (or their narration
         cue), never the old seconds-style stagger that ended by ~.4 */
      const cue = K.resolveCue(item, i, m);
      const raw = cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, items.length);
      const phase = K.easeOut(raw);
      if (phase <= 0) return;
      const { x, size } = spots[i];
      const FOOT = {person:.5, house:.45, tree:.5, building:.5, castle:.475, mountain:.425, car:.36, train:.455, bridge:.5, door:.475, flag:.5, pin:.5};
      const SKY = {sun:1, moon:1, star:1, cloud:1, bird:1, satellite:1, planet:1, music:1};
      const cy = SKY[item.kind] ? gy - size * .7
        : groundLine - size * (FOOT[item.kind] == null ? .45 : FOOT[item.kind]);
      const color = P[item.tone] || P.main;
      /* idle sway, quantized to the pixel grid: sky sprites drift,
         planted sprites only breathe so their feet stay grounded */
      const idl = K.idle(t, i * 1.37 + 2, (SKY[item.kind] ? 2.2 : .7) * phase);
      const ix = Math.round(idl.x), iy = SKY[item.kind] ? Math.round(idl.y) : 0;
      c.save(); c.globalAlpha = phase;
      const pop = Math.max(.05, K.backOut(phase)) * (SKY[item.kind] ? idl.scale : 1);
      if (item.kind === 'person') hero(c, x + ix, groundLine, size * pop, color, t);
      else if (item.kind === 'house') house(c, x + ix, groundLine, size * pop);
      else if (item.kind === 'tree') tree(c, x + ix, groundLine, size * pop);
      else K.element(c, item.kind, x + ix, cy + iy, size, color,
        { alpha: 1, scale: pop, outline: P.ink, outlineWidth: .1 });
      c.restore();
      /* label cues in just after its sprite's reveal slot */
      const labelP = K.easeOut(K.cuePhase(bp,
        (cue != null ? cue : K.slotStart(i, items.length)) + .06, .14));
      if (labelP > 0 && item.label) {
        c.save(); c.globalAlpha = labelP;
        c.textAlign = 'center'; c.font = 'bold 8px monospace';
        const ly = groundLine + 11 + Math.round((1 - labelP) * 3);
        c.fillStyle = 'rgba(16,14,32,.75)';
        const tw = c.measureText(item.label).width + 6;
        c.fillRect(x - tw / 2, ly - 8, tw, 11);
        c.fillStyle = '#f4f1e8'; c.fillText(item.label, x, ly);
        c.restore();
      }
    });
    /* HUD */
    c.fillStyle = 'rgba(16,14,32,.88)';
    c.fillRect(8, 8, 118, 34);
    c.strokeStyle = '#f4f1e8'; c.lineWidth = 2; c.strokeRect(8, 8, 118, 34);
    c.fillStyle = '#f4f1e8'; c.font = 'bold 10px monospace';
    c.fillText((m.hero || 'HERO').toUpperCase().slice(0, 12), 14, 21);
    const hp = Math.max(0, Math.min(100, m.hp == null ? 82 : m.hp));
    c.fillStyle = '#3a3550'; c.fillRect(14, 27, 92, 7);
    c.fillStyle = hp > 30 ? '#7bc96f' : '#e05252';
    c.fillRect(14, 27, 92 * hp / 100 * K.easeOut(K.cuePhase(bp, .04, .55)), 7);
    c.fillStyle = '#f4f1e8'; c.textAlign = 'right';
    c.fillText('LV 12', LW - 10, 20); c.textAlign = 'left';
    /* dialog box with typewriter text (dy/dh set with the field layout) */
    c.fillStyle = 'rgba(20,18,44,.94)';
    c.fillRect(8, dy, LW - 16, dh);
    c.strokeStyle = '#f4f1e8'; c.lineWidth = 2; c.strokeRect(8, dy, LW - 16, dh);
    c.fillStyle = '#ffd76a'; c.font = 'bold 11px monospace';
    c.fillText(scene.title.toUpperCase().slice(0, 34), 16, dy + 16);
    const dialog = m.dialog || m.note || '';
    /* typewriter paced to the narration: text completes at ~85% */
    const shown = dialog.slice(0, Math.floor(dialog.length * K.cuePhase(bp, .08, .77)));
    c.fillStyle = '#f4f1e8'; c.font = '11px monospace';
    K.wrap(c, shown, LW - 36, 2).forEach((line, i) => c.fillText(line, 16, dy + 31 + i * 12));
    if (bp > .87 && Math.floor(t * 2.4) % 2 === 0) {
      c.fillStyle = '#ffd76a';
      c.beginPath(); c.moveTo(LW - 26, dy + dh - 14); c.lineTo(LW - 16, dy + dh - 14);
      c.lineTo(LW - 21, dy + dh - 6); c.closePath(); c.fill();
    }
    /* upscale pixelated */
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#181425'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(low, 0, 0, w, h);
    ctx.restore();
  }});
})();
