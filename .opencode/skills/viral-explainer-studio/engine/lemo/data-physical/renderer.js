/* Data you can touch: stacked physical blocks on a table, elements
   standing on their columns, the script's stat given real weight. */
(() => {
  const P = { ink: '#26221c', main: '#2456a6', accent: '#e4572e', soft: '#f2b705', deep: '#2e9e5b' };
  const SHADE = { main: '#173a73', accent: '#a83a18', soft: '#c78f04', deep: '#1c6b3a' };
  /* --- narration cast + declared shot (style-fidelity wave 2A) -------
     The protagonist is the subject the narration names, not the contract
     example: a named-but-absent drawable subject (e.g. "la Luna" over a
     generic city) is cast as hero (+co-hero), authored pieces demote to
     smaller support. The declared shot {type, angle, movement} drives a
     real reframing of the world layer; title/note stay outside it. */
  const foldTxt = s => String(s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const SUBJECT_WORDS = [
    ['moon', /\b(luna|moon)\b/, 'La Luna', 'The Moon'],
    ['wave', /\b(mareas?|tides?|olas?|waves?|oceano|ocean)\b/, 'La marea', 'The tide'],
    ['sun', /\b(sol|sun|amanecer|sunrise)\b/, 'El Sol', 'The Sun'],
    ['planet', /\b(planeta|planet|tierra|earth)\b/, 'El planeta', 'The planet'],
    ['rocket', /\b(cohete|rocket)\b/, 'El cohete', 'The rocket'],
    ['satellite', /\b(satelite|satellite)\b/, 'El satelite', 'The satellite'],
    ['boat', /\b(barco|bote|boat|ship|velero)\b/, 'El barco', 'The boat'],
    ['fish', /\b(pez|peces|fish|tiburon|shark|ballena|whale)\b/, 'El pez', 'The fish'],
    ['plane', /\b(avion|plane|airplane)\b/, 'El avion', 'The plane'],
    ['train', /\b(tren|train)\b/, 'El tren', 'The train'],
    ['tree', /\b(arbol|tree|bosque|forest|selva)\b/, 'El arbol', 'The tree'],
    ['mountain', /\b(montana|mountain|volcan|volcano)\b/, 'La montana', 'The mountain'],
    ['island', /\b(isla|island)\b/, 'La isla', 'The island'],
    ['bridge', /\b(puente|bridge)\b/, 'El puente', 'The bridge'],
    ['castle', /\b(castillo|castle)\b/, 'El castillo', 'The castle'],
    ['person', /\b(persona|person|heroe|hero|nina|nino|girl|boy|mujer|hombre)\b/, 'La protagonista', 'The hero'],
    ['star', /\b(estrella|star)\b/, 'La estrella', 'The star'],
    ['cloud', /\b(nube|cloud|lluvia|rain|tormenta|storm)\b/, 'La nube', 'The cloud'],
    ['flame', /\b(fuego|fire|llama|flame)\b/, 'El fuego', 'The fire'],
    ['drop', /\b(gota|drop|agua|water)\b/, 'La gota', 'The drop'],
    ['flower', /\b(flor|flower)\b/, 'La flor', 'The flower'],
    ['bird', /\b(pajaro|ave|bird)\b/, 'El pajaro', 'The bird'],
    ['gear', /\b(engranaje|gear|maquina|machine|motor)\b/, 'El engranaje', 'The gear'],
    ['bulb', /\b(bombilla|bulb|idea)\b/, 'La bombilla', 'The bulb'],
    ['book', /\b(libro|book)\b/, 'El libro', 'The book'],
    ['phone', /\b(telefono|phone|celular)\b/, 'El telefono', 'The phone'],
    ['camera', /\b(camara|camera|foto|photo)\b/, 'La camara', 'The camera'],
    ['key', /\b(llave|key)\b/, 'La llave', 'The key'],
    ['heart', /\b(corazon|heart)\b/, 'El corazon', 'The heart'],
    ['music', /\b(musica|music|cancion|song)\b/, 'La musica', 'The music'],
    ['clock', /\b(reloj|clock|tiempo|time)\b/, 'El reloj', 'The clock'],
    ['trophy', /\b(trofeo|trophy|premio|prize)\b/, 'El trofeo', 'The trophy'],
  ];
  const SKY_KINDS = { moon: 1, sun: 1, planet: 1, star: 1, cloud: 1,
    satellite: 1, rocket: 1, plane: 1, bird: 1 };
  const WATER_KINDS = { wave: 1, boat: 1, fish: 1, drop: 1 };
  function castItems(scene, elements) {
    const vc = scene.visualContext || {};
    const text = foldTxt([scene.title, scene.narration, vc.subject,
      vc.action, scene.purpose].join(' '));
    const spanish = /\b(la|el|las|los|de|una|con)\b/.test(text);
    const mentioned = SUBJECT_WORDS.filter(([, re]) => re.test(text));
    const items = (elements || []).map(e =>
      ({ ...e, at: [...(e.at || [50, 55])] }));
    const cast = [];
    for (const [kind, , es, en] of mentioned.slice(0, 2)) {
      if (items.some(e => e.kind === kind)) continue;
      const hero = cast.length === 0;
      const it = { kind,
        at: WATER_KINDS[kind] ? [hero ? 50 : 74, 76]
          : SKY_KINDS[kind] ? [hero ? 50 : 76, 30] : [hero ? 50 : 74, 52],
        size: kind === 'wave' ? 44 : hero ? 42 : 34,
        tone: hero ? 'soft' : 'accent', label: spanish ? es : en,
        cueAt: hero ? .05 : .3, narrated: true, hero, cohero: !hero };
      cast.push(it);
    }
    if (cast.length) items.unshift(...cast);
    if (cast.length) {
      /* authored pieces the narration never names demote to a smaller
         support row, clear of the hero/co-hero staging */
      const support = items.filter(e => !e.narrated &&
        !mentioned.some(([k]) => k === e.kind));
      support.forEach((e, i) => {
        e.size = Math.round((e.size || 26) * .58);
        e.at = [[16, 84, 30, 70, 50][i % 5], 86];
        e.support = true;
      });
    }
    const hero = cast[0] || items.find(e => e.highlight)
      || items.find(e => mentioned.some(([k]) => k === e.kind))
      || [...items].sort((a, b) => (b.size || 0) - (a.size || 0))[0] || null;
    if (hero) hero.hero = true;
    return { items, hero, cast, mentioned: mentioned.map(([k]) => k) };
  }
  function shotCam(scene, bp, t) {
    const raw = (scene.shot && typeof scene.shot === 'object') ? scene.shot
      : (scene.styleScene && scene.styleScene.shot)
      || ((scene.lemo || {}).shot) || {};
    const type = foldTxt(raw.type || raw.shotType || 'medium')
      .replace(/\s+/g, '-');
    const angle = foldTxt(raw.angle || raw.cameraAngle || 'eye-level');
    const move = foldTxt(raw.movement || raw.cameraMovement || 'static');
    let scale = { wide: .94, establishing: .94, group: 1, medium: 1.08,
      'close-up': 1.24, closeup: 1.24, 'extreme-close-up': 1.48,
      detail: 1.44, insert: 1.44, reaction: 1.26,
      'over-shoulder': 1.2 }[type] || 1.08;
    let dx = Math.sin(t * .43) * .004, dy = Math.cos(t * .37) * .003;
    let squash = 1;
    if (angle === 'high' || angle === 'overhead' || angle === 'aerial') {
      squash = .9; dy += .025;
    } else if (angle === 'low') { squash = 1.07; dy -= .02; }
    if (/zoom-in|push|dolly-in/.test(move)) scale *= .92 + .16 * bp;
    else if (/zoom-out|pull|dolly-out/.test(move)) scale *= 1.1 - .18 * bp;
    else if (/travelling|tracking|pan|orbit|fly/.test(move))
      dx += (bp - .5) * .07;
    return { scale, dx, dy, squash, type, angle, move };
  }
  function applyShot(ctx, cam, cx, cy, u) {
    ctx.translate(cx + cam.dx * u, cy + cam.dy * u);
    ctx.scale(cam.scale, cam.scale * cam.squash);
    ctx.translate(-cx, -cy);
  }
  VES.registerStyle('lemo:data-physical', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* tabletop */
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#e8dfcf'); bg.addColorStop(.62, '#d9c9a8'); bg.addColorStop(1, '#bfa87e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(120,95,60,.25)'; ctx.lineWidth = 1.4;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(0, h * (.55 + i * .1)); ctx.lineTo(w, h * (.55 + i * .1)); ctx.stroke();
    }
    K.grain(ctx, w, h, .4, 17, '120,95,60');
    K.title(ctx, st, scene.title, P.ink, { weight: 800, size: .05 });
    const casted = castItems(scene, m.elements);
    /* wave/tide stacks in blue, moon/sun in yellow, whatever the tone */
    casted.items.forEach(e => {
      if (['wave','drop','fish','boat'].includes(e.kind)) e.tone = 'main';
      if (['moon','sun','star'].includes(e.kind)) e.tone = 'soft';
    });
    const cam = shotCam(scene, bp, t);
    ctx.save();
    applyShot(ctx, cam, st.x + st.width / 2, st.y + st.height * .5, st.u);
    /* gridded cutting mat under the blocks */
    const matY = Math.min(st.y + st.height * .95, st.noteY - st.u * .17);
    ctx.fillStyle = 'rgba(46,90,80,.85)';
    ctx.beginPath();
    ctx.moveTo(st.x - st.u * .04, matY);
    ctx.lineTo(st.x + st.width + st.u * .04, matY);
    ctx.lineTo(st.x + st.width + st.u * .1, matY + st.u * .11);
    ctx.lineTo(st.x - st.u * .1, matY + st.u * .11);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1;
    for (let i = 1; i < 12; i++) {
      const x = st.x + st.width * i / 12;
      ctx.beginPath(); ctx.moveTo(x, matY); ctx.lineTo(x + (x - w / 2) * .06, matY + st.u * .11); ctx.stroke();
    }
    /* each element stands on a column of stacked blocks. Landscape gets a
       size boost (the kit base is the stage's short side, which leaves the
       columns lost on the wide mat) and every column is divided into whole
       blocks that exactly fill mat-to-element, so stacks register. */
    const base = Math.min(st.width, st.height);
    const scaleK = st.vertical ? 1.02 : 1.58;
    const BOTTOM = { car: .31, check: .32, chart: .44, arrow: .34, house: .45,
                     boat: .43, plane: .44, truck: .36, train: .47, screen: .44 };
    const cardW = st.u * .34, cardH = st.u * .25;
    const cardX = st.x + st.width - cardW, cardY = st.y - st.u * .06;
    const items = [...casted.items].sort((a, b) => a.at[1] - b.at[1]);
    items.forEach((item, i) => {
      /* the stat arrow arrives after the data it summarises */
      const phase = item.kind === 'arrow' && m.stat
        ? K.easeOut(K.clamp((rp - .52) / .33))
        : K.easeOut(K.stagger(rp, i, .13, .45));
      if (phase <= 0) return;
      let x = st.x + item.at[0] / 100 * st.width;
      let y = st.y + item.at[1] / 100 * st.height;
      const size = base * (item.size || 26) / 100 * scaleK;
      const color = P[item.tone] || P.main;
      const shade = SHADE[item.tone] || '#555';
      const bf = BOTTOM[item.kind] == null ? .5 : BOTTOM[item.kind];
      /* scaled-up elements lift so their column keeps real height */
      if (item.kind !== 'arrow' && y + size * bf > matY - st.u * .11)
        y = matY - st.u * .11 - size * bf;
      /* stack height encodes the quantity: taller for the hero, never
         a token single block under a large element */
      const colTop = item.kind === 'arrow' ? y + size * bf
        : Math.min(y + size * bf, matY - Math.max(st.u * .15, size * .5));
      const blockW = size * .92;
      const floating = item.kind === 'arrow';
      if (!floating && colTop < matY - st.u * .02) {
        const blocks = Math.max(1, Math.round((matY - colTop) / (st.u * .055)));
        const blockH = (matY - colTop) / blocks; /* exact fit, no seam gap */
        const dx = st.u * .03, dy = st.u * .022;
        for (let bIdx = 0; bIdx < blocks; bIdx++) {
          const bPhase = K.easeOut(K.clamp((rp - i * .13 - bIdx * .05) / .35));
          if (bPhase <= 0) continue;
          const by = matY - (bIdx + 1) * blockH + (1 - bPhase) * st.u * .12;
          const bx = x - blockW / 2;
          ctx.save(); ctx.globalAlpha = bPhase;
          if (bIdx === blocks - 1) { /* only the topmost block shows its top */
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(bx, by); ctx.lineTo(bx + dx, by - dy);
            ctx.lineTo(bx + blockW + dx, by - dy); ctx.lineTo(bx + blockW, by);
            ctx.closePath(); ctx.fill();
          }
          /* front + side share the same vertical extent */
          ctx.fillStyle = shade;
          ctx.fillRect(bx, by, blockW, blockH);
          ctx.fillStyle = 'rgba(0,0,0,.28)';
          ctx.beginPath();
          ctx.moveTo(bx + blockW, by); ctx.lineTo(bx + blockW + dx, by - dy);
          ctx.lineTo(bx + blockW + dx, by + blockH - dy);
          ctx.lineTo(bx + blockW, by + blockH);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(38,34,28,.5)'; ctx.lineWidth = 1.2;
          ctx.strokeRect(bx, by, blockW, blockH);
          ctx.restore();
        }
        /* contact shadow where the column meets the mat */
        ctx.save(); ctx.globalAlpha = .25 * phase; ctx.fillStyle = '#4a3a20';
        ctx.beginPath();
        ctx.ellipse(x + dx / 2, matY + st.u * .012, blockW * .58, st.u * .02, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.restore();
      }
      if (!floating && phase > .85 && colTop < matY - st.u * .02) {
        /* the stack is its own ruler: state how many units it holds */
        const nBlocks = Math.max(1, Math.round((matY - colTop) / (st.u * .055)));
        ctx.save(); ctx.fillStyle = 'rgba(255,253,246,.92)';
        ctx.font = `800 ${st.u * .024}px sans-serif`; ctx.textAlign = 'center';
        ctx.fillText('x' + nBlocks, x, matY - st.u * .018);
        ctx.restore(); ctx.textAlign = 'left';
      }
      if (floating && m.stat) {
        /* park the arrow against the stat card, tip touching its edge,
           raised clear of any element head below it */
        x = cardX - size * .52;
        y = cardY + cardH * .42;
        for (const other of items) {
          if (other === item) continue;
          const ox = st.x + other.at[0] / 100 * st.width;
          if (Math.abs(ox - x) > size * .8) continue;
          const oSize = base * (other.size || 26) / 100 * scaleK;
          let oy = st.y + other.at[1] / 100 * st.height;
          const obf = BOTTOM[other.kind] == null ? .5 : BOTTOM[other.kind];
          if (oy + oSize * obf > matY - st.u * .11) oy = matY - st.u * .11 - oSize * obf;
          y = Math.min(y, oy - oSize * .5 - size * .42);
        }
      }
      const pop = K.backOut(phase);
      /* element rides the top block down, so it never floats above
         a column that is still dropping */
      const blocksN = Math.max(1, Math.round((matY - colTop) / (st.u * .055)));
      const topPhase = floating ? 1
        : K.easeOut(K.clamp((rp - i * .13 - (blocksN - 1) * .05) / .35));
      const blockH = (matY - colTop) / blocksN;
      const ey = floating ? y
        : matY - blocksN * blockH + (1 - topPhase) * st.u * .12 - size * bf * pop;
      K.element(ctx, item.kind, x, ey, size, color,
        { alpha: phase, scale: pop, outline: 'rgba(38,34,28,.6)', outlineWidth: .05 });
      if (phase > .85 && item.label) {
        ctx.font = `700 ${st.u * .026}px sans-serif`;
        const tw = ctx.measureText(item.label).width + st.u * .03;
        const lx = Math.max(st.x, Math.min(x - tw / 2, st.x + st.width - tw));
        ctx.fillStyle = '#fffdf6';
        K.rounded(ctx, lx, matY + st.u * .045, tw, st.u * .042, st.u * .008); ctx.fill();
        ctx.strokeStyle = 'rgba(38,34,28,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(item.label, lx + tw / 2, matY + st.u * .075);
        ctx.textAlign = 'left';
      }
    });
    /* the stat, printed big on a standing card */
    if (m.stat) {
      const cardW = st.u * .34, cardH = st.u * .25;
      const cardX = st.x + st.width - cardW, cardY = st.y - st.u * .06;
      const pop = K.backOut(K.easeOut(K.clamp((rp - .5) / .38)));
      ctx.save();
      ctx.translate(cardX + cardW / 2, cardY + cardH / 2);
      ctx.rotate(.02); ctx.scale(pop, pop);
      ctx.fillStyle = 'rgba(60,45,25,.3)';
      K.rounded(ctx, -cardW / 2 + 6, -cardH / 2 + 8, cardW, cardH, st.u * .02); ctx.fill();
      ctx.fillStyle = '#fffdf6';
      K.rounded(ctx, -cardW / 2, -cardH / 2, cardW, cardH, st.u * .02); ctx.fill();
      ctx.strokeStyle = P.ink; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = P.accent; ctx.textAlign = 'center';
      ctx.font = `900 ${st.u * .105}px sans-serif`;
      ctx.fillText(m.stat, 0, st.u * .045, cardW * .9);
      if (m.statLabel) {
        ctx.fillStyle = P.ink; ctx.font = `700 ${st.u * .03}px sans-serif`;
        K.wrap(ctx, m.statLabel, cardW * .86, 2).forEach((line, i) =>
          ctx.fillText(line, 0, st.u * .095 + i * st.u * .04));
      }
      ctx.restore(); ctx.textAlign = 'left';
    }
    ctx.restore();
    /* unit rule said on screen once, per the physical-data grammar */
    if (!m.stat) {
      ctx.save(); ctx.fillStyle = 'rgba(38,34,28,.72)';
      ctx.font = `600 ${st.u * .024}px ui-monospace, monospace`;
      ctx.fillText('1 bloque = 1 unidad', st.mx, st.noteY - st.u * .055);
      ctx.restore();
    }
    K.note(ctx, st, m.note, P.ink, { size: .031 });
  }});
})();
