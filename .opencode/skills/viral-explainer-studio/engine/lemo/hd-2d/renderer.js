/* HD-2D diorama: detailed sprites standing in a softly lit miniature
   scene at dusk, warm lantern glow, reflective ground, tilt-shift blur.
   Sprites are depth-scaled and grounded on the diorama plane. */
(() => {
  const P = { ink: '#1c2340', main: '#c97b5a', accent: '#5f8d4e', soft: '#f2c14e', deep: '#33415c' };
  /* Stone keep: twin towers, conical roofs, battlements, lit windows,
     arched gate, banners. Feet at feetY, total height = size. */
  function castle(ctx, cx, feetY, size, t) {
    const s = size / 2, top = feetY - size;
    ctx.save(); ctx.translate(cx, feetY); ctx.lineJoin = 'round';
    const stone = '#9a7a68', stoneDark = '#7a5f50', stoneLight = '#b08d74';
    for (const side of [-1, 1]) { /* towers */
      const tx = side * s * .62;
      ctx.fillStyle = stone;
      ctx.fillRect(tx - s * .3, -s * 1.55, s * .6, s * 1.55);
      ctx.fillStyle = stoneLight; ctx.fillRect(tx - s * .3, -s * 1.55, s * .18, s * 1.55);
      ctx.fillStyle = stoneDark; ctx.fillRect(tx + s * .14, -s * 1.55, s * .16, s * 1.55);
      ctx.fillStyle = '#5a3a52'; /* conical roof */
      ctx.beginPath();
      ctx.moveTo(tx - s * .42, -s * 1.52); ctx.lineTo(tx, -s * 2.08); ctx.lineTo(tx + s * .42, -s * 1.52);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,202,122,.35)';
      ctx.beginPath();
      ctx.moveTo(tx - s * .42, -s * 1.52); ctx.lineTo(tx, -s * 2.08); ctx.lineTo(tx - s * .05, -s * 1.52);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = P.ink; ctx.lineWidth = s * .035; /* pennant */
      ctx.beginPath(); ctx.moveTo(tx, -s * 2.08); ctx.lineTo(tx, -s * 2.28); ctx.stroke();
      ctx.fillStyle = '#e05252';
      const wave = Math.sin(t * 6 + side) * s * .05;
      ctx.beginPath();
      ctx.moveTo(tx, -s * 2.28); ctx.lineTo(tx + s * .34, -s * 2.2 + wave); ctx.lineTo(tx, -s * 2.1);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd76a'; /* tower window, arched + lit */
      ctx.beginPath();
      ctx.arc(tx, -s * 1.18, s * .1, Math.PI, 0);
      ctx.lineTo(tx + s * .1, -s * .92); ctx.lineTo(tx - s * .1, -s * .92);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = stoneDark; ctx.lineWidth = s * .03; ctx.stroke();
    }
    ctx.fillStyle = stone; /* curtain wall between towers */
    ctx.fillRect(-s * .62, -s * 1.12, s * 1.24, s * 1.12);
    ctx.fillStyle = stoneLight; ctx.fillRect(-s * .62, -s * 1.12, s * .3, s * 1.12);
    ctx.fillStyle = stoneDark; ctx.fillRect(s * .34, -s * 1.12, s * .28, s * 1.12);
    ctx.fillStyle = stone; /* battlements */
    for (let i = 0; i < 5; i++) ctx.fillRect(-s * .6 + i * s * .27, -s * 1.3, s * .16, s * .2);
    ctx.strokeStyle = 'rgba(60,40,30,.35)'; ctx.lineWidth = s * .022; /* stone courses */
    for (let r = 0; r < 4; r++) {
      ctx.beginPath(); ctx.moveTo(-s * .62, -s * (.24 + r * .24)); ctx.lineTo(s * .62, -s * (.24 + r * .24)); ctx.stroke();
    }
    for (const bx of [-.38, .38]) { /* banners */
      ctx.fillStyle = '#7a2e4a';
      ctx.beginPath();
      ctx.moveTo(bx * s - s * .11, -s * 1.06); ctx.lineTo(bx * s + s * .11, -s * 1.06);
      ctx.lineTo(bx * s + s * .11, -s * .58); ctx.lineTo(bx * s, -s * .68); ctx.lineTo(bx * s - s * .11, -s * .58);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.arc(bx * s, -s * .88, s * .055, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#2a1c14'; /* arched gate with warm interior */
    ctx.beginPath();
    ctx.arc(0, -s * .52, s * .26, Math.PI, 0);
    ctx.lineTo(s * .26, 0); ctx.lineTo(-s * .26, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,170,80,.55)';
    ctx.beginPath();
    ctx.arc(0, -s * .5, s * .17, Math.PI, 0);
    ctx.lineTo(s * .17, 0); ctx.lineTo(-s * .17, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = stoneDark; ctx.lineWidth = s * .045;
    ctx.beginPath(); ctx.arc(0, -s * .52, s * .28, Math.PI, 0); ctx.stroke();
    ctx.restore();
    return top;
  }
  /* Hero sprite: hooded cloak, tunic, belt, staff, boots.
     Feet at feetY, height = size; gentle idle bob. */
  function hero(ctx, cx, feetY, size, t) {
    const s = size / 2;
    const bob = Math.abs(Math.sin(t * 3.14)) * s * .04;
    ctx.save(); ctx.translate(cx, feetY - bob); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#6e4525'; ctx.lineWidth = s * .09; /* staff */
    ctx.beginPath(); ctx.moveTo(s * .52, -s * 1.5); ctx.lineTo(s * .62, s * .02); ctx.stroke();
    ctx.save(); /* glowing orb */
    ctx.shadowColor = '#ffd76a'; ctx.shadowBlur = s * .35;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(s * .5, -s * 1.62, s * .15, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#4a3220'; /* boots */
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * s * .22, -s * .06, s * .2, s * .09, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#3a4a7a'; /* legs */
    ctx.fillRect(-s * .34, -s * .62, s * .26, s * .56);
    ctx.fillRect(s * .08, -s * .62, s * .26, s * .56);
    ctx.fillStyle = '#7a2e4a'; /* cloak behind torso, flaring to hem */
    ctx.beginPath();
    ctx.moveTo(-s * .34, -s * 1.42); ctx.lineTo(s * .34, -s * 1.42);
    ctx.quadraticCurveTo(s * .62, -s * .7, s * .56, -s * .3);
    ctx.quadraticCurveTo(0, -s * .16, -s * .56, -s * .3);
    ctx.quadraticCurveTo(-s * .62, -s * .7, -s * .34, -s * 1.42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a7f7f'; /* tunic */
    ctx.beginPath();
    ctx.moveTo(-s * .36, -s * 1.44); ctx.lineTo(s * .36, -s * 1.44);
    ctx.lineTo(s * .3, -s * .58); ctx.lineTo(-s * .3, -s * .58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.fillRect(-s * .36, -s * 1.44, s * .16, s * .86);
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(-s * .32, -s * .78, s * .64, s * .16); /* belt */
    ctx.fillStyle = '#ffd76a'; ctx.fillRect(-s * .09, -s * .76, s * .18, s * .12);
    ctx.strokeStyle = '#2a7f7f'; ctx.lineWidth = s * .2; /* arms: left down, right to staff */
    ctx.beginPath(); ctx.moveTo(-s * .34, -s * 1.36);
    ctx.quadraticCurveTo(-s * .56, -s * 1.05, -s * .5, -s * .72); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * .34, -s * 1.36);
    ctx.quadraticCurveTo(s * .56, -s * 1.18, s * .55, -s * .95); ctx.stroke();
    ctx.fillStyle = '#f2c49b'; /* hands */
    ctx.beginPath(); ctx.arc(-s * .5, -s * .68, s * .11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * .55, -s * .93, s * .11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a2e3e'; /* hood behind the face */
    ctx.beginPath(); ctx.arc(0, -s * 1.78, s * .4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * .38, -s * 1.7); ctx.lineTo(s * .38, -s * 1.7);
    ctx.lineTo(s * .3, -s * 1.36); ctx.lineTo(-s * .3, -s * 1.36);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2c49b'; /* face */
    ctx.beginPath(); ctx.arc(0, -s * 1.7, s * .29, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a2e3e'; /* hood fringe over the forehead */
    ctx.beginPath(); ctx.arc(0, -s * 1.82, s * .3, Math.PI * 1.08, Math.PI * 1.92);
    ctx.quadraticCurveTo(0, -s * 1.94, -s * .29, -s * 1.82);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.ink; /* eyes */
    ctx.beginPath(); ctx.arc(-s * .11, -s * 1.7, s * .04, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * .11, -s * 1.7, s * .04, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function tree(ctx, cx, feetY, size, t) {
    const s = size / 2;
    const sway = Math.sin(t * 1.6) * s * .03;
    ctx.save(); ctx.translate(cx, feetY); ctx.lineCap = 'round';
    ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = s * .2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * .06, -s * .5, sway, -s * .95); ctx.stroke();
    ctx.lineWidth = s * .11;
    ctx.beginPath(); ctx.moveTo(0, -s * .55); ctx.lineTo(-s * .42 + sway, -s * 1.05); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * .04, -s * .7); ctx.lineTo(s * .46 + sway, -s * 1.18); ctx.stroke();
    const lobes = [[0, -1.55, .62, '#3f7a44'], [-.52, -1.18, .46, '#356b3b'],
                   [.52, -1.18, .46, '#2e5f34'], [-.2, -1.78, .44, '#4c8a4e'],
                   [.3, -1.42, .34, 'rgba(255,190,110,.16)']];
    for (const [dx, dy, r, col] of lobes) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(dx * s + sway, dy * s, r * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffd76a'; /* fireflies / fruit glints */
    for (const [dx, dy] of [[-.45, -1.35], [.2, -1.7], [.55, -1.05]]) {
      ctx.globalAlpha = .55 + .45 * Math.sin(t * 4 + dx * 9);
      ctx.beginPath(); ctx.arc(dx * s + sway, dy * s, s * .05, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  VES.registerStyle('lemo:hd-2d', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const gy = h * (st.vertical ? .6 : .58); /* diorama back edge */
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#141c3d'); g.addColorStop(.45, '#2c3a63');
    g.addColorStop(.68, '#6b4a63'); g.addColorStop(1, '#1a2447');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const rand = K.rng(41);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 60; i++) {
      ctx.globalAlpha = .2 + .6 * Math.abs(Math.sin(t * 2 + i * 1.7));
      ctx.fillRect(rand() * w, rand() * gy * .8, 2, 2);
    }
    ctx.globalAlpha = 1;
    ctx.save(); /* low moon with halo */
    ctx.shadowColor = '#ffe9c4'; ctx.shadowBlur = st.u * .05;
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(w * .82, h * .2, st.u * .045, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#232f57'; /* distant hills meeting the plane */
    ctx.beginPath(); ctx.moveTo(0, gy);
    for (let x = 0; x <= w; x += w / 14)
      ctx.lineTo(x, gy - Math.abs(Math.sin(x * .008 + 1)) * h * .13);
    ctx.lineTo(w, gy); ctx.closePath(); ctx.fill();
    const ground = ctx.createRadialGradient(w / 2, gy + h * .16, st.u * .05, w / 2, gy + h * .16, w * .78);
    ground.addColorStop(0, '#8a5a3b'); ground.addColorStop(.45, '#5d4030'); ground.addColorStop(1, '#232c4e');
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.moveTo(w * .14, gy); ctx.lineTo(w * .86, gy);
    ctx.lineTo(w * 1.06, h); ctx.lineTo(-w * .06, h);
    ctx.closePath(); ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(w * .14, gy); ctx.lineTo(w * .86, gy);
    ctx.lineTo(w * 1.06, h); ctx.lineTo(-w * .06, h);
    ctx.closePath(); ctx.clip();
    ctx.strokeStyle = 'rgba(20,14,8,.32)'; ctx.lineWidth = st.u * .004;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * w * .065, gy);
      ctx.lineTo(w / 2 + i * w * .17, h);
      ctx.stroke();
    }
    for (let i = 1; i < 5; i++) {
      const yy = gy + (h - gy) * (i / 5) * (i / 5);
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy); ctx.stroke();
    }
    const stoneRand = K.rng(67); /* path stones + grass tufts */
    for (let i = 0; i < 26; i++) {
      const px = w * (.2 + stoneRand() * .6), py = gy + (h - gy) * (.08 + stoneRand() * .6);
      const pr = st.u * (.012 + stoneRand() * .02) * (1 + (py - gy) / h);
      ctx.fillStyle = i % 3 ? 'rgba(255,220,170,.16)' : 'rgba(90,140,80,.5)';
      ctx.beginPath(); ctx.ellipse(px, py, pr, pr * .45, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(214,178,128,.34)'; /* path to the viewer */
    ctx.beginPath();
    ctx.moveTo(w * .44, gy + h * .1); ctx.lineTo(w * .56, gy + h * .1);
    ctx.lineTo(w * .68, h); ctx.lineTo(w * .32, h);
    ctx.closePath(); ctx.fill();
    for (const [bx, bs] of [[.06, 1], [.94, 1.15], [.16, .7], [.85, .65]]) {
      ctx.fillStyle = 'rgba(24,38,44,.85)'; /* foreground bushes, tilt-shift dark */
      ctx.beginPath();
      ctx.ellipse(w * bx, h * .985, st.u * .16 * bs, st.u * .09 * bs, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(90,140,80,.35)';
      ctx.beginPath();
      ctx.ellipse(w * bx - st.u * .04 * bs, h * .955, st.u * .09 * bs, st.u * .045 * bs, 0, Math.PI, 0);
      ctx.fill();
    }
    ctx.save(); /* window-light shafts */
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const lx = w * (.2 + i * .26);
      const lg = ctx.createLinearGradient(lx, 0, lx + w * .3, h);
      lg.addColorStop(0, 'rgba(255,190,110,.13)'); lg.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(lx, 0); ctx.lineTo(lx + w * .09, 0);
      ctx.lineTo(lx + w * .42, h); ctx.lineTo(lx + w * .2, h);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    const lantern = (lx, ly, s, seed) => {
      const flick = .85 + .15 * Math.sin(t * 17 + seed) * Math.sin(t * 7.3 + seed * 2);
      const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, s * 4.2 * flick);
      glow.addColorStop(0, 'rgba(255,205,120,.75)');
      glow.addColorStop(.35, 'rgba(255,160,70,.28)');
      glow.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lx, ly, s * 4.2 * flick, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2a1c10'; ctx.lineWidth = s * .16; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(lx, ly + s); ctx.lineTo(lx, ly + s * 3.1); ctx.stroke();
      ctx.fillStyle = 'rgba(8,10,26,.5)';
      ctx.beginPath(); ctx.ellipse(lx, ly + s * 3.1, s * .85, s * .22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffca7a';
      K.rounded(ctx, lx - s * .55, ly - s * .8, s * 1.1, s * 1.6, s * .25); ctx.fill();
      ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = s * .14;
      K.rounded(ctx, lx - s * .55, ly - s * .8, s * 1.1, s * 1.6, s * .25); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lx - s * .55, ly); ctx.lineTo(lx + s * .55, ly); ctx.stroke();
      ctx.fillStyle = '#fff3d0';
      ctx.beginPath(); ctx.ellipse(lx, ly, s * .26, s * .44 * flick, 0, 0, Math.PI * 2); ctx.fill();
    };
    lantern(w * .07, gy + h * .09, st.u * .026, 1.3);
    lantern(w * .93, gy + h * .12, st.u * .033, 4.1);
    /* sprites: depth from authored y, feet planted on the plane,
       painted back-to-front so nearer sprites overlap correctly */
    const base = Math.min(st.width, st.height);
    const drawSprite = (it, cx, feet, size) => {
      if (it.kind === 'castle') castle(ctx, cx, feet, size, t);
      else if (it.kind === 'person') hero(ctx, cx, feet, size, t);
      else if (it.kind === 'tree') tree(ctx, cx, feet, size, t);
      else K.element(ctx, it.kind, cx, feet - size / 2, size, P[it.tone] || P.main,
        { alpha: 1, outline: P.ink, outlineWidth: .07 });
    };
    const sprites = (m.elements || []).map((it, i) => {
      const depth = .72 + (it.at[1] / 100) * .55; /* nearer = larger */
      const size = base * (it.size || 26) / 100 * (st.vertical ? 1.12 : 1.52) * depth;
      const ax = 50 + (it.at[0] - 50) * (st.vertical ? 1.14 : 1.18);
      const cx = Math.max(size * .52, Math.min(w - size * .52, st.x + ax / 100 * st.width));
      const feet = gy + h * (.035 + (it.at[1] / 100) * .155);
      return { it, i, size, cx, feet };
    });
    for (let iter = 0; iter < 20; iter++) {
      let moved = false;
      for (let a = 0; a < sprites.length; a++) for (let b = a + 1; b < sprites.length; b++) {
        const A = sprites[a], B = sprites[b];
        const dx = B.cx - A.cx, dy = (B.feet - B.size / 2) - (A.feet - A.size / 2);
        const dist = Math.hypot(dx, dy) || .001;
        const min = (A.size + B.size) * .5;
        if (dist < min) {
          const push = Math.min((min - dist) / 2, st.u * .05);
          const ux = dx / dist;
          A.cx -= ux * push; B.cx += ux * push; moved = true;
        }
      }
      for (const sp of sprites)
        sp.cx = Math.max(sp.size * .52, Math.min(w - sp.size * .52, sp.cx));
      if (!moved) break;
    }
    sprites.sort((a, b) => a.feet - b.feet);
    for (const { it, i, size, cx, feet } of sprites) {
      const phase = K.easeOut(K.stagger(rp, i));
      if (phase <= 0) continue;
      const pop = Math.max(.05, K.backOut(phase));
      ctx.fillStyle = 'rgba(8,10,26,.5)'; /* contact shadow */
      ctx.beginPath(); ctx.ellipse(cx, feet + size * .015, size * .4, size * .07, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); /* glossy reflection, clipped below the feet */
      ctx.beginPath(); ctx.rect(cx - size * .75, feet, size * 1.5, size * .3); ctx.clip();
      ctx.globalAlpha = .12 * phase;
      ctx.translate(0, feet * 2); ctx.scale(1, -.5);
      drawSprite(it, cx, feet, size * pop);
      ctx.restore();
      ctx.save(); ctx.globalAlpha = phase;
      drawSprite(it, cx, feet, size * pop);
      ctx.restore();
      if (phase > .85 && it.label) {
        ctx.save(); ctx.font = `700 ${st.u * .03}px Georgia, serif`;
        const lw = ctx.measureText(it.label).width + st.u * .045;
        ctx.fillStyle = 'rgba(16,20,44,.78)';
        K.rounded(ctx, cx - lw / 2, feet + st.u * .028, lw, st.u * .05, st.u * .012); ctx.fill();
        ctx.fillStyle = '#ffe9c4'; ctx.textAlign = 'center';
        ctx.fillText(it.label, cx, feet + st.u * .063);
        ctx.restore();
      }
    }
    ctx.fillStyle = '#ffd9a0'; /* dust motes */
    for (let i = 0; i < 26; i++) {
      const dx = (K.hash(i * 3.1) + t * .012 * (1 + K.hash(i))) % 1 * w;
      const dy = (K.hash(i * 7.7) + t * .02) % 1 * gy;
      ctx.globalAlpha = .25 + .5 * Math.abs(Math.sin(t * 3 + i));
      ctx.beginPath(); ctx.arc(dx, dy, st.u * .004, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const [y0, y1] of [[0, h * .15], [h, h * .85]]) { /* tilt-shift bands */
      const bg = ctx.createLinearGradient(0, y0, 0, y1);
      bg.addColorStop(0, 'rgba(10,14,34,.5)'); bg.addColorStop(1, 'rgba(10,14,34,0)');
      ctx.fillStyle = bg; ctx.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0));
    }
    K.vignette(ctx, w, h, .4);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = st.u * .02; ctx.shadowOffsetY = st.u * .006;
    K.title(ctx, st, scene.title, '#fff3d6', { align: 'center', font: 'Georgia, serif', weight: 700, size: .054 });
    ctx.restore();
    if (m.note) {
      ctx.save(); ctx.font = `italic 600 ${st.u * .03}px Georgia, serif`;
      const nw = Math.min(st.mw, ctx.measureText(m.note).width + st.u * .06);
      const ny = st.titleY + st.u * .038;
      ctx.fillStyle = 'rgba(16,20,44,.66)';
      K.rounded(ctx, (w - nw) / 2, ny, nw, st.u * .05, st.u * .012); ctx.fill();
      ctx.fillStyle = '#ffd9a0'; ctx.textAlign = 'center';
      ctx.fillText(m.note, w / 2, ny + st.u * .034, nw - st.u * .04);
      ctx.restore();
    }
  }});
})();
