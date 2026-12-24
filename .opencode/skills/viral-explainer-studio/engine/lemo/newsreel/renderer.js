/* Newsreel: monochrome reported scene inside a sprocketed film frame,
   gate weave, scratches, a circled detail and a period intertitle card. */
(() => {
  const P = { ink: '#171410', main: '#2b2620', accent: '#4e4638', soft: '#a89a86',
              paper: '#e9e2d2' };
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
  VES.registerStyle('lemo:newsreel', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = '#0d0c0a'; ctx.fillRect(0, 0, w, h);
    /* sprocket holes marching down both edges */
    const holeW = w * .032, holeH = st.u * .045, gap = st.u * .085;
    const off = (t * gap * 2) % gap;
    ctx.fillStyle = 'rgba(207,199,180,.5)';
    for (const hx of [w * .016, w - w * .016 - holeW]) {
      for (let y = -gap + off; y < h; y += gap) {
        K.rounded(ctx, hx, y, holeW, holeH, holeW * .35); ctx.fill();
      }
    }
    /* headline as a theatre marquee line above the frame */
    ctx.save();
    ctx.fillStyle = P.paper; ctx.textAlign = 'center';
    ctx.font = `700 ${st.u * .052}px Georgia, 'Times New Roman', serif`;
    K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .92, 2)
      .forEach((line, i) => ctx.fillText(line, w / 2, st.titleY + i * st.u * .062));
    ctx.strokeStyle = 'rgba(233,226,210,.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w * .18, st.titleY + st.u * .028); ctx.lineTo(w * .82, st.titleY + st.u * .028);
    ctx.stroke(); ctx.restore();
    const casted = castItems(scene, m.elements);
    /* the film frame itself, with gate weave */
    const fx = w * .085, fw = w * .83, fy = st.y, fh = st.height;
    const weaveX = Math.sin(t * 37) * st.u * .0016, weaveY = Math.cos(t * 29) * st.u * .0016;
    ctx.save();
    K.rounded(ctx, fx, fy, fw, fh, st.u * .035); ctx.clip();
    const sky = ctx.createLinearGradient(0, fy, 0, fy + fh);
    sky.addColorStop(0, '#d8d0bd'); sky.addColorStop(.62, '#b3a98f'); sky.addColorStop(1, '#7d7461');
    ctx.fillStyle = sky; ctx.fillRect(fx, fy, fw, fh);
    /* distant rooftops + ground, the reported place */
    ctx.fillStyle = 'rgba(70,63,52,.55)';
    const rand = K.rng(41);
    for (let x = fx; x < fx + fw;) {
      const bw = fw * (.05 + rand() * .07), bh = fh * (.16 + rand() * .22);
      ctx.fillRect(x, fy + fh * .82 - bh, bw, bh); x += bw + fw * .008;
    }
    ctx.fillStyle = 'rgba(43,38,32,.75)';
    ctx.fillRect(fx, fy + fh * .82, fw, fh * .18);
    ctx.translate(weaveX, weaveY);
    /* declared shot inside the gate: wide = whole place, close-up =
       iris push on the hero detail; sprockets/headline stay outside */
    const cam = shotCam(scene, bp, t);
    applyShot(ctx, cam, fx + fw / 2, fy + fh * .48, st.u);
    const inner = { ...st, x: fx + fw * .05, y: fy + fh * .06, width: fw * .9, height: fh * .78 };
    /* subjects scaled to fill the frame (landscape short-side sizing
       shrinks them) and grounded on the street line at fh*.82 */
    const boost = st.vertical ? 1.14 : 1.86;
    const grounded = { crowd: .5, person: .5, building: .5, house: .45, factory: .45,
      castle: .47, car: .36, truck: .36, train: .46, tree: .5, flag: .5, chair: .48 };
    const ibase = Math.min(inner.width, inner.height);
    const groundY = fy + fh * .82;
    const items = casted.items.map(e => {
      const size = ibase * (e.size || 26) / 100 * boost;
      return { ...e, size: (e.size || 26) * boost, label: undefined,
        at: [50 + (e.at[0] - 50) * (st.vertical ? 1.02 : .94),
             grounded[e.kind] != null
               ? (groundY - size * grounded[e.kind] - inner.y) / inner.height * 100
               : e.at[1]] };
    });
    /* a flag mounts on the building's roof, pole base on the roofline */
    const flagI = items.findIndex(e => e.kind === 'flag');
    const bldI = items.findIndex(e => e.kind === 'building');
    if (flagI >= 0 && bldI >= 0) {
      const bSize = ibase * items[bldI].size / 100;
      const fSize = ibase * items[flagI].size / 100;
      items[flagI].at = [
        items[bldI].at[0] - bSize * .3 / inner.width * 100 + fSize * .36 / inner.width * 100,
        (groundY - bSize - fSize / 2 - inner.y) / inner.height * 100];
    }
    K.elements(ctx, inner, items, P, bp,
      { seconds: t, mode: 'rise', allowOverlap: true, outline: 'rgba(233,226,210,.65)', outlineWidth: .045, labelColor: '#f2ecdc' });
    /* hero label in the street band under its subject, clear of the circle */
    const heroItem = items[0];
    if (heroItem && heroItem.label && rp > .5) {
      ctx.save(); ctx.textAlign = 'center';
      ctx.font = `italic 600 ${st.u * .03}px Georgia, serif`;
      const lx = inner.x + heroItem.at[0] / 100 * inner.width;
      const lw = Math.min(ctx.measureText(heroItem.label).width, inner.width * .5);
      ctx.fillStyle = 'rgba(20,17,13,.72)';
      ctx.fillRect(lx - lw / 2 - st.u * .018, groundY + fh * .055 - st.u * .034,
                   lw + st.u * .036, st.u * .046);
      ctx.fillStyle = '#f2ecdc';
      ctx.fillText(heroItem.label, lx, groundY + fh * .055, inner.width * .5);
      ctx.restore();
    }
    /* white grease-pencil circle around the hero detail, drawn on late */
    const hero = items[0];
    const circ = K.clamp((rp - .45) / .3);
    if (hero && circ > 0) {
      const hx = inner.x + items[0].at[0] / 100 * inner.width;
      const hy = inner.y + items[0].at[1] / 100 * inner.height;
      const r = Math.min(inner.width, inner.height) * (items[0].size || 30) / 100;
      ctx.save();
      ctx.strokeStyle = 'rgba(250,247,238,.92)'; ctx.lineWidth = st.u * .006; ctx.lineCap = 'round';
      ctx.beginPath();
      /* ellipse matched to the subject's width/height, not a tall circle */
      ctx.ellipse(hx, hy - r * .06, r * .54, r * .38, -.1, -.4, -.4 + Math.PI * 2 * K.easeOut(circ));
      ctx.stroke(); ctx.restore();
    }
    /* scratches, dust, flicker */
    ctx.save();
    ctx.globalAlpha = .06 + .05 * Math.abs(Math.sin(t * 43));
    ctx.fillStyle = '#fff8e6'; ctx.fillRect(fx, fy, fw, fh);
    ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(20,17,13,.2)'; ctx.lineWidth = 1;
    const sr = K.rng(97);
    for (let i = 0; i < 5; i++) {
      const sx = fx + sr() * fw;
      ctx.beginPath(); ctx.moveTo(sx, fy + sr() * fh * .3);
      ctx.lineTo(sx + (sr() - .5) * 4, fy + fh * (.55 + sr() * .45)); ctx.stroke();
    }
    ctx.restore();
    K.vignette(ctx, w, h, .5);
    ctx.restore();
    ctx.strokeStyle = 'rgba(233,226,210,.35)'; ctx.lineWidth = 2;
    K.rounded(ctx, fx, fy, fw, fh, st.u * .035); ctx.stroke();
    /* intertitle card overlapping the frame's lower edge */
    const card = K.easeOut(K.clamp((bp - .5) / .35)); /* intertitle lands ~85% */
    if (m.intertitle && card > 0) {
      const cw = Math.min(fw * .86, st.u * .95), ch = st.u * .13;
      const cx = w / 2 - cw / 2, cy = fy + fh - ch * .72 + (1 - card) * st.u * .05;
      ctx.save(); ctx.globalAlpha = card;
      ctx.fillStyle = '#14110d'; ctx.fillRect(cx, cy, cw, ch);
      ctx.strokeStyle = P.paper; ctx.lineWidth = 2; ctx.strokeRect(cx + 5, cy + 5, cw - 10, ch - 10);
      ctx.lineWidth = 1; ctx.strokeRect(cx + 10, cy + 10, cw - 20, ch - 20);
      ctx.fillStyle = P.paper; ctx.textAlign = 'center';
      ctx.font = `700 ${st.u * .042}px Georgia, 'Times New Roman', serif`;
      ctx.fillText(String(m.intertitle).toUpperCase(), w / 2, cy + ch * .63, cw - st.u * .08);
      ctx.restore();
    }
    /* note on the standard note band: +.08u put it in the subtitle zone */
    K.note(ctx, st, m.note, P.paper,
      { align: 'center', font: "italic Georgia, 'Times New Roman', serif", weight: 400 });
    K.grain(ctx, w, h, 1.6, 23, '233,226,210');
  }});
})();
