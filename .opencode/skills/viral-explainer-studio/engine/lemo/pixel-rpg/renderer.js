/* 16-bit pixel RPG: the whole scene is rendered at low resolution and
   upscaled with nearest-neighbour, with a typing dialog box and HUD bars. */
(() => {
  const P = { ink: '#181425', main: '#f2c14e', accent: '#4ea5d9', soft: '#7bc96f', deep: '#8e4585' };
  /* --- narration cast + camera (style-fidelity) -----------------------
     The beat's protagonist is the subject the narration names, not the
     contract example: if the title/narration/visualContext names a
     drawable subject that the authored elements omit (e.g. "la Luna"
     over a generic city), it is cast as hero and the authored pieces
     demote to background support. The declared shot {type, angle,
     movement} drives a real reframing of the miniature (scale, focal
     offset, vertical squash, movement over the beat); title/note stay
     outside the camera so captions remain safe. */
  const foldTxt = s => String(s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const SUBJECT_WORDS = [
    ['moon', /\b(luna|moon)\b/, 'La Luna', 'The Moon'],
    ['wave', /\b(mareas?|tides?|olas?|waves?|oceano|ocean|mar)\b/, 'La marea', 'The tide'],
    ['sun', /\b(sol|sun|amanecer|sunrise)\b/, 'El Sol', 'The Sun'],
    ['planet', /\b(planeta|planet|tierra|earth)\b/, 'El planeta', 'The planet'],
    ['rocket', /\b(cohete|rocket|nave espacial)\b/, 'El cohete', 'The rocket'],
    ['satellite', /\b(satelite|satellite)\b/, 'El satelite', 'The satellite'],
    ['boat', /\b(barco|bote|boat|ship|velero)\b/, 'El barco', 'The boat'],
    ['fish', /\b(pez|peces|fish|tiburon|shark|ballena|whale)\b/, 'El pez', 'The fish'],
    ['plane', /\b(avion|plane|airplane)\b/, 'El avion', 'The plane'],
    ['train', /\b(tren|train)\b/, 'El tren', 'The train'],
    ['car', /\b(carro|coche|auto|car)\b/, 'El carro', 'The car'],
    ['tree', /\b(arbol|tree|bosque|forest|selva)\b/, 'El arbol', 'The tree'],
    ['mountain', /\b(montana|mountain|volcan|volcano)\b/, 'La montana', 'The mountain'],
    ['island', /\b(isla|island)\b/, 'La isla', 'The island'],
    ['bridge', /\b(puente|bridge)\b/, 'El puente', 'The bridge'],
    ['castle', /\b(castillo|castle)\b/, 'El castillo', 'The castle'],
    ['house', /\b(casa|house|hogar|home)\b/, 'La casa', 'The house'],
    ['building', /\b(edificio|building|ciudad|city)\b/, 'La ciudad', 'The city'],
    ['person', /\b(persona|person|heroe|hero|nina|nino|girl|boy|mujer|hombre)\b/, 'La protagonista', 'The hero'],
    ['star', /\b(estrella|star)\b/, 'La estrella', 'The star'],
    ['cloud', /\b(nube|cloud|lluvia|rain|tormenta|storm)\b/, 'La nube', 'The cloud'],
    ['flame', /\b(fuego|fire|llama|flame)\b/, 'El fuego', 'The fire'],
    ['drop', /\b(gota|drop)\b/, 'La gota', 'The drop'],
    ['flower', /\b(flor|flower)\b/, 'La flor', 'The flower'],
    ['bird', /\b(pajaro|ave|bird)\b/, 'El pajaro', 'The bird'],
    ['gear', /\b(engranaje|gear|maquina|machine|motor)\b/, 'El engranaje', 'The gear'],
    ['bulb', /\b(bombilla|bulb)\b/, 'La bombilla', 'The bulb'],
    ['book', /\b(libro|book)\b/, 'El libro', 'The book'],
    ['phone', /\b(telefono|phone|celular)\b/, 'El telefono', 'The phone'],
    ['camera', /\b(camara|camera|foto|photo)\b/, 'La camara', 'The camera'],
    ['key', /\b(llave|key)\b/, 'La llave', 'The key'],
    ['heart', /\b(corazon|heart)\b/, 'El corazon', 'The heart'],
    ['music', /\b(musica|music|cancion|song)\b/, 'La musica', 'The music'],
    ['clock', /\b(reloj|clock)\b/, 'El reloj', 'The clock'],
    ['trophy', /\b(trofeo|trophy|premio|prize)\b/, 'El trofeo', 'The trophy'],
  ];
  const SUBJECT_COLOR = { moon:'#f7e8a0', wave:'#2a9dcc', sun:'#f6d860',
    planet:'#4ea5d9', rocket:'#e8e8f0', satellite:'#c0c8d8', boat:'#c96f4a',
    fish:'#4ecdc4', plane:'#e8e8f0', train:'#3d8b6d', car:'#e4572e',
    tree:'#3d8b6d', mountain:'#8a7a9a', island:'#8fce6e', bridge:'#b07d4f',
    castle:'#9a7a68', house:'#e07a5f', building:'#7a8aa0', person:'#ff5d8f',
    star:'#ffd23f', cloud:'#ffffff', flame:'#ff7a45', drop:'#4ea5d9',
    flower:'#ff8fab', bird:'#4ecdc4', gear:'#aab7ae', bulb:'#ffd23f',
    book:'#7c5cff', phone:'#5a7aa8', camera:'#33415c', key:'#e9c46a',
    heart:'#ff3860', music:'#7c5cff', clock:'#e9c46a', trophy:'#ffd23f' };
  const SKY_KINDS = { moon: 1, sun: 1, planet: 1, star: 1, cloud: 1,
    satellite: 1, rocket: 1, plane: 1, bird: 1 };
  const WATER_KINDS = { wave: 1, boat: 1, fish: 1, drop: 1 };
  function beatCast(scene, m) {
    const vc = scene.visualContext || {};
    const text = foldTxt([scene.title, scene.narration, vc.subject,
      vc.action, scene.purpose].join(' '));
    const spanish = /\b(la|el|las|los|de|una|con)\b/.test(text);
    const mentioned = SUBJECT_WORDS.filter(([, re]) => re.test(text));
    const items = (m.elements || []).map(e => ({ ...e, at: [...(e.at || [50, 55])] }));
    /* cast up to two named-but-absent subjects, first named = hero */
    const cast = [];
    for (const [kind, , es, en] of mentioned.slice(0, 2)) {
      if (items.some(e => e.kind === kind)) continue;
      const it = { kind, at: WATER_KINDS[kind] ? [50, 80] : SKY_KINDS[kind] ? [50, 34] : [50, 56],
        size: kind === 'wave' ? 46 : 38, tone: 'soft',
        color: SUBJECT_COLOR[kind],
        label: spanish ? es : en, cueAt: .06 + cast.length * .34,
        narrated: true };
      items.unshift(it); cast.push(it);
    }
    const shot = (scene.shot && typeof scene.shot === 'object') ? scene.shot : {};
    const subjectName = foldTxt([].concat(shot.subject || []).join(' '));
    if (cast[1]) cast[1].cohero = true;
    let hero = cast[0]
      || items.find(e => e.highlight)
      || items.find(e => mentioned.some(([k]) => k === e.kind))
      || items.find(e => subjectName && (foldTxt(e.label) === subjectName
           || foldTxt(e.kind) === subjectName || foldTxt(e.id) === subjectName))
      || [...items].sort((a, b) => (b.size || 0) - (a.size || 0))[0] || null;
    for (const e of items) {
      e.hero = e === hero;
      if (e.hero) e.cueAt = Math.min(e.cueAt == null ? .06 : e.cueAt, .08);
    }
    const kinds = new Set([...mentioned.map(([k]) => k),
      ...(hero ? [hero.kind] : [])]);
    const setting = (kinds.has('moon') || kinds.has('wave')) ? 'night-coast'
      : (kinds.has('boat') || kinds.has('fish')) ? 'water'
      : [...kinds].some(k => SKY_KINDS[k]) ? 'sky'
      : (kinds.has('tree') || kinds.has('flower')) ? 'forest'
      : (kinds.has('building') || kinds.has('car') || kinds.has('train')) ? 'city'
      : 'stage';
    return { items, hero, setting, mentioned: [...kinds] };
  }
  function shotCam(scene, m, bp, t) {
    const raw = (scene.shot && typeof scene.shot === 'object') ? scene.shot
      : (scene.styleScene && scene.styleScene.shot)
      || (m.shot && typeof m.shot === 'object' ? m.shot : null)
      || (m.camera && typeof m.camera === 'object' ? m.camera : null) || {};
    const type = foldTxt(raw.type || raw.shotType || 'medium').replace(/\s+/g, '-');
    const angle = foldTxt(raw.angle || raw.cameraAngle || 'eye-level');
    const move = foldTxt(raw.movement || raw.cameraMovement || 'static');
    let scale = { wide: 1, establishing: 1, group: 1.05, medium: 1.13,
      'close-up': 1.31, closeup: 1.31, 'extreme-close-up': 1.46,
      detail: 1.43, insert: 1.43, reaction: 1.27, 'over-shoulder': 1.21,
      reverse: 1.17, contraplano: 1.17, aerial: 1.07, pov: 1.23 }[type] || 1.11;
    let sy = scale, rot = 0, dx = 0, dy = 0;
    if (/low|bajo/.test(angle)) { sy *= 1.06; dy += .035; }
    if (/high|alto/.test(angle)) { sy *= .94; dy -= .035; }
    if (/top|ceni/.test(angle) || type === 'aerial') { sy *= .8; dy -= .02; }
    if (/dutch|holandes/.test(angle)) rot += .035;
    if (/profile|perfil/.test(angle)) dx += .045;
    if (type === 'reverse' || type === 'contraplano') dx -= .055;
    if (type === 'over-shoulder') dx += .055;
    const e = bp * bp * (3 - 2 * bp); /* smoothstep over the beat */
    if (/zoom-in|push/.test(move)) scale *= .93 + .15 * e, sy *= .93 + .15 * e;
    else if (/zoom-out|pull/.test(move)) scale *= 1.08 - .13 * e, sy *= 1.08 - .13 * e;
    else if (/pan/.test(move)) dx += (.5 - e) * .1;
    else if (/travell|tracking|dolly/.test(move)) {
      dx += (.5 - e) * .12; dy += (e - .5) * .045;
      scale *= 1 + .05 * e; sy *= 1 + .05 * e;
    } else if (/orbit/.test(move)) { rot += (e - .5) * .055; dx += Math.sin(e * Math.PI) * .05; }
    else if (/crane/.test(move)) { dy += (.5 - e) * .09; sy *= .96 + .07 * e; }
    else if (/handheld/.test(move)) { dx += Math.sin(t * 2.1) * .005; dy += Math.cos(t * 1.7) * .004; }
    else { scale *= .985 + .03 * e; sy *= .985 + .03 * e; } /* settled push */
    return { sx: scale, sy, rot, dx, dy, type, angle, move };
  }
  function applyCam(ctx, cam, w, h, st) {
    const cx = w / 2, cy = st.y + st.height * .42;
    ctx.translate(cx + cam.dx * st.u, cy + cam.dy * st.u);
    ctx.rotate(cam.rot); ctx.scale(cam.sx, cam.sy); ctx.translate(-cx, -cy);
  }
  /* foreground depth: dark corner silhouettes (shore / foliage /
     rooftops) nearer than the hero, centre and captions kept clear */
  function foreDepth(ctx, w, h, st, setting, t) {
    ctx.save();
    ctx.fillStyle = setting === 'night-coast' || setting === 'water'
      ? 'rgba(8,32,54,.88)' : setting === 'forest' ? 'rgba(16,42,26,.85)'
      : 'rgba(24,24,38,.8)';
    for (const side of [0, 1]) {
      const bx = side ? w : 0, dir = side ? -1 : 1;
      ctx.beginPath(); ctx.moveTo(bx, h);
      for (let i = 0; i <= 5; i++) {
        const fx = bx + dir * st.u * (.34 * i / 5);
        const fy = h - st.u * (.028 + .05 * Math.abs(Math.sin(i * 1.7 + side * 2
          + (setting === 'night-coast' ? t * .9 : 0))));
        ctx.lineTo(fx, fy);
      }
      ctx.lineTo(bx + dir * st.u * .34, h); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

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
    const cast = beatCast(scene, m);
    const cam = shotCam(scene, m, bp, t);
    cam.sx = 1 + (cam.sx - 1) * .5; cam.sy = 1 + (cam.sy - 1) * .5;
    cam.dx *= .6; cam.dy *= .6;
    const LW = w > h ? 320 : 180, LH = h > w ? 320 : 180;
    if (!low) low = document.createElement('canvas');
    if (low.width !== LW || low.height !== LH) { low.width = LW; low.height = LH; }
    const c = low.getContext('2d');
    c.reset();
    const st = K.stage(LW, LH);
    const vertical = LH > LW;
    const dy = Math.round(LH * (vertical ? .515 : .55));
    const dh = Math.round(LH * (vertical ? .17 : .26));
    const gy = Math.round(LH * (vertical ? .44 : .42));
    c.fillStyle = '#141c3d'; c.fillRect(0, 0, LW, LH);
    c.save(); applyCam(c, cam, LW, LH, st);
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
    const moonHero = cast.hero && cast.hero.kind === 'moon';
    const moonX = moonHero ? LW * .5 : LW * .8, moonY = LH * (moonHero ? .17 : .13);
    const ms = moonHero ? 1.7 : 1;
    c.fillRect(moonX - 9 * ms, moonY - 13 * ms, 18 * ms, 26 * ms);
    c.fillRect(moonX - 13 * ms, moonY - 9 * ms, 26 * ms, 18 * ms);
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
      c.fillStyle = cast.setting === 'night-coast'
        ? ((row + col) % 2 ? '#1d5a7a' : '#256a8c')
        : ((row + col) % 2 ? '#4c8a54' : '#53955c');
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
    const items = [...cast.items].sort((a, b) =>
      ((a.cohero ? 2 : a.hero ? 1 : 0) - (b.cohero ? 2 : b.hero ? 1 : 0)) || a.at[1] - b.at[1]);
    const groundLine = gy + (dy - gy) * .42;
    const KIND_SCALE = { person: .8, house: 1.42, tree: 1.12, castle: 1.4, building: 1.35 };
    const sprite = item => {
      const x = st.x + item.at[0] / 100 * st.width;
      const size = LH * (vertical ? .18 : .26) * ((item.size || 28) / 30)
        * (KIND_SCALE[item.kind] || 1) * (item.hero ? 1.38 : item.cohero ? .95 : .55);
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
      const cy = item.kind === 'wave' ? dy - size * .52
        : SKY[item.kind] ? gy - size * .7
        : groundLine - size * (FOOT[item.kind] == null ? .45 : FOOT[item.kind]);
      const color = item.color || P[item.tone] || P.main;
      /* idle sway, quantized to the pixel grid: sky sprites drift,
         planted sprites only breathe so their feet stay grounded */
      const idl = K.idle(t, i * 1.37 + 2, (SKY[item.kind] ? 2.2 : .7) * phase);
      const ix = Math.round(idl.x), iy = SKY[item.kind] ? Math.round(idl.y) : 0;
      c.save(); c.globalAlpha = phase;
      const pop = Math.max(.05, K.backOut(phase)) * (SKY[item.kind] ? idl.scale : 1);
      if (item.kind === 'moon' && item.hero) { /* big pixel moon above */ }
      else if (item.kind === 'person') hero(c, x + ix, groundLine, size * pop, color, t);
      else if (item.kind === 'house') house(c, x + ix, groundLine, size * pop);
      else if (item.kind === 'tree') tree(c, x + ix, groundLine, size * pop);
      else K.element(c, item.kind, x + ix, cy + iy, size, color,
        { alpha: 1, scale: pop, outline: P.ink, outlineWidth: .1 });
      c.restore();
      /* label cues in just after its sprite's reveal slot */
      const labelP = K.easeOut(K.cuePhase(bp,
        (cue != null ? cue : K.slotStart(i, items.length)) + .06, .14));
      if (labelP > 0 && item.label && !item.narrated) {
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
    foreDepth(c, LW, LH, st, cast.setting, t);
    c.restore();
    /* HUD */
    c.fillStyle = 'rgba(16,14,32,.88)';
    const hy = vertical ? Math.round(LH * .13) : 8;
    c.fillRect(8, hy, 118, 34);
    c.strokeStyle = '#f4f1e8'; c.lineWidth = 2; c.strokeRect(8, hy, 118, 34);
    c.fillStyle = '#f4f1e8'; c.font = 'bold 10px monospace';
    c.fillText((m.hero || 'HERO').toUpperCase().slice(0, 12), 14, hy + 13);
    const hp = Math.max(0, Math.min(100, m.hp == null ? 82 : m.hp));
    c.fillStyle = '#3a3550'; c.fillRect(14, hy + 19, 92, 7);
    c.fillStyle = hp > 30 ? '#7bc96f' : '#e05252';
    c.fillRect(14, hy + 19, 92 * hp / 100 * K.easeOut(K.cuePhase(bp, .04, .55)), 7);
    c.fillStyle = '#f4f1e8'; c.textAlign = 'right';
    c.fillText('LV 12', LW - (vertical ? 25 : 10), hy + 12); c.textAlign = 'left';
    /* dialog box with typewriter text (dy/dh set with the field layout) */
    c.fillStyle = 'rgba(20,18,44,.94)';
    const dialogWidth = LW - (vertical ? 33 : 16);
    c.fillRect(8, dy, dialogWidth, dh);
    c.strokeStyle = '#f4f1e8'; c.lineWidth = 2; c.strokeRect(8, dy, dialogWidth, dh);
    c.fillStyle = '#ffd76a'; c.font = 'bold 11px monospace';
    c.fillText(scene.title.toUpperCase().slice(0, 34), 16, dy + 14, dialogWidth - 16);
    const dialog = m.dialog || m.note || '';
    /* typewriter paced to the narration: text completes at ~85% */
    const shown = dialog.slice(0, Math.floor(dialog.length * K.cuePhase(bp, .08, .77)));
    c.fillStyle = '#f4f1e8'; c.font = '11px monospace';
    K.wrap(c, shown, dialogWidth - 18, 2).forEach((line, i) => c.fillText(line, 16, dy + 28 + i * 11));
    if (bp > .87 && Math.floor(t * 2.4) % 2 === 0) {
      c.fillStyle = '#ffd76a';
      c.beginPath(); c.moveTo(dialogWidth - 10, dy + dh - 11); c.lineTo(dialogWidth, dy + dh - 11);
      c.lineTo(dialogWidth - 5, dy + dh - 3); c.closePath(); c.fill();
    }
    /* upscale pixelated */
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#181425'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(low, 0, 0, w, h);
    ctx.restore();
  }});
})();
