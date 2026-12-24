/* HD-2D diorama: detailed sprites standing in a softly lit miniature
   scene at dusk, warm lantern glow, reflective ground, tilt-shift blur.
   Sprites are depth-scaled and grounded on the diorama plane. */
(() => {
  const P = { ink: '#1c2340', main: '#c97b5a', accent: '#5f8d4e', soft: '#f2c14e', deep: '#33415c' };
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
    const cast = beatCast(scene, m);
    const cam = shotCam(scene, m, bp, t);
    ctx.fillStyle = '#141c3d'; ctx.fillRect(0, 0, w, h);
    ctx.save(); applyCam(ctx, cam, w, h, st);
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
    ctx.save(); /* low moon with halo (deco only) */
    if (cast.hero && cast.hero.kind === 'moon') ctx.globalAlpha = 0;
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
    if (cast.setting === 'night-coast') {
      ground.addColorStop(0, '#2a6a8a'); ground.addColorStop(.45, '#1d4a6e');
      ground.addColorStop(1, '#14264a');
    } else {
      ground.addColorStop(0, '#8a5a3b'); ground.addColorStop(.45, '#5d4030');
      ground.addColorStop(1, '#232c4e');
    }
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
      else K.element(ctx, it.kind, cx, feet - size / 2, size, it.color || P[it.tone] || P.main,
        { alpha: 1, outline: P.ink, outlineWidth: .07 });
    };
    const sprites = cast.items.map((it, i) => {
      const sky = SKY_KINDS[it.kind], water = it.kind === 'wave';
      const depth = .72 + (it.at[1] / 100) * .55; /* nearer = larger */
      const size = base * (it.size || 26) / 100 * (st.vertical ? 1.12 : 1.52)
        * depth * (it.hero ? 1.38 : .68);
      const ax = 50 + (it.at[0] - 50) * (st.vertical ? 1.14 : 1.18);
      let cx = Math.max(size * .52, Math.min(w - size * .52, st.x + ax / 100 * st.width));
      let feet = gy + h * (.035 + (it.at[1] / 100) * .155);
      if (sky) { cx = w * (it.hero ? .5 : .8);
        feet = st.y + st.height * (it.hero ? .46 : .24); }
      else if (water) { cx = w / 2; feet = gy + h * .24
        + Math.sin(t * 1.6) * st.u * .01; }
      return { it, i, size, cx, feet, sky, water };
    });
    for (let iter = 0; iter < 20; iter++) {
      let moved = false;
      for (let a = 0; a < sprites.length; a++) for (let b = a + 1; b < sprites.length; b++) {
        const A = sprites[a], B = sprites[b];
        const dx = B.cx - A.cx, dy = (B.feet - B.size / 2) - (A.feet - A.size / 2);
        const dist = Math.hypot(dx, dy) || .001;
        const min = (A.size + B.size) * .5;
        if (dist < min && !A.sky && !B.sky && !A.water && !B.water) {
          const push = Math.min((min - dist) / 2, st.u * .05);
          const ux = dx / dist;
          A.cx -= ux * push; B.cx += ux * push; moved = true;
        }
      }
      for (const sp of sprites)
        sp.cx = Math.max(sp.size * .52, Math.min(w - sp.size * .52, sp.cx));
      if (!moved) break;
    }
    sprites.sort((a, b) => ((a.it.cohero ? 2 : a.it.hero ? 1 : 0) - (b.it.cohero ? 2 : b.it.hero ? 1 : 0))
      || a.feet - b.feet);
    for (const { it, i, size, cx, feet, sky, water } of sprites) {
      const cue = K.resolveCue ? K.resolveCue(it, i, { cues: m.cues || m.words }) : null;
      const phase = K.easeOut(cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, sprites.length, { start: .08, end: .85 }));
      if (phase <= 0) continue;
      const pop = Math.max(.05, K.backOut(phase));
      ctx.fillStyle = (sky || water) ? 'rgba(8,10,26,0)' : 'rgba(8,10,26,.5)'; /* contact shadow */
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
      if (phase > .85 && it.label && !it.narrated) {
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
    foreDepth(ctx, w, h, st, cast.setting, t);
    ctx.restore();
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
