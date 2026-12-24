/* Rhythm game show: candy sunburst set, beat-locked mascot bounces,
   falling note lanes and a judgement word on the hit. */
(() => {
  const P = { ink: '#26221f', main: '#ff5d8f', accent: '#ffb703', soft: '#4cc9f0', deep: '#7209b7' };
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

  /* Contestant mid-dance: one arm up, one out, stepping legs, face.
     Feet at feetY, height = size, bounces with `bounce`. */
  function contestant(ctx, cx, feetY, size, color, t, bounce) {
    const s = size / 2;
    const step = Math.sin(t * 12.56) * .14;
    ctx.save(); ctx.translate(cx, feetY - bounce); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .2; /* legs with knees */
    for (const side of [-1, 1]) {
      const swing = side * step;
      ctx.beginPath();
      ctx.moveTo(side * s * .13, -s * .78);
      ctx.lineTo(side * s * .3 + swing * s, -s * .42);
      ctx.lineTo(side * s * .34 + swing * s * 1.6, -s * .09);
      ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .05;
      ctx.beginPath();
      ctx.ellipse(side * s * .4 + swing * s * 1.6, -s * .055, s * .21, s * .09, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.lineWidth = s * .2;
    }
    ctx.fillStyle = color; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .07;
    ctx.beginPath(); /* jacket torso */
    ctx.moveTo(-s * .42, -s * 1.5); ctx.lineTo(s * .42, -s * 1.5);
    ctx.lineTo(s * .32, -s * .7); ctx.lineTo(-s * .32, -s * .7);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; /* shirt V + bow tie */
    ctx.beginPath();
    ctx.moveTo(-s * .2, -s * 1.5); ctx.lineTo(s * .2, -s * 1.5); ctx.lineTo(0, -s * .95);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.deep;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.42); ctx.lineTo(-s * .2, -s * 1.54); ctx.lineTo(-s * .2, -s * 1.3);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.42); ctx.lineTo(s * .2, -s * 1.54); ctx.lineTo(s * .2, -s * 1.3);
    ctx.closePath(); ctx.fill();
    const wave = Math.sin(t * 12.56) * s * .08;
    ctx.strokeStyle = color; ctx.lineWidth = s * .19;
    ctx.beginPath(); /* right arm up, waving */
    ctx.moveTo(s * .38, -s * 1.42);
    ctx.lineTo(s * .68, -s * 1.7 + wave);
    ctx.lineTo(s * .58, -s * 2.08 + wave);
    ctx.stroke();
    ctx.beginPath(); /* left arm out to the side */
    ctx.moveTo(-s * .38, -s * 1.42);
    ctx.lineTo(-s * .72, -s * 1.22 - wave);
    ctx.lineTo(-s * .88, -s * 1.44 - wave);
    ctx.stroke();
    ctx.fillStyle = '#f2c49b'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .05;
    for (const [hx, hy] of [[.58, -2.12], [-.9, -1.48]]) {
      ctx.beginPath(); ctx.arc(hx * s, hy * s + (hx > 0 ? wave : -wave), s * .13, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#f2c49b'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .06;
    ctx.beginPath(); ctx.arc(0, -s * 1.82, s * .32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2a1a'; /* hair sweep */
    ctx.beginPath(); ctx.arc(0, -s * 1.94, s * .32, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(s * .1, -s * 2.02, -s * .31, -s * 1.94); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.ink; /* eyes + grin */
    ctx.beginPath(); ctx.arc(-s * .12, -s * 1.82, s * .045, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * .12, -s * 1.82, s * .045, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .055;
    ctx.beginPath(); ctx.arc(0, -s * 1.7, s * .16, Math.PI * .15, Math.PI * .85); ctx.stroke();
    ctx.restore();
  }
  function starPiece(ctx, cx, cy, size, color, t) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(t * 6.28) * .1); ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * .52 : s;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .09; ctx.stroke();
    ctx.fillStyle = P.ink;
    ctx.beginPath(); ctx.arc(-s * .17, -s * .02, s * .06, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * .17, -s * .02, s * .06, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .06; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, s * .1, s * .18, Math.PI * .15, Math.PI * .85); ctx.stroke();
    ctx.restore();
  }
  function notePiece(ctx, cx, cy, size, color, t) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy + Math.sin(t * 6.28) * s * .08);
    ctx.rotate(Math.sin(t * 3.14) * .07); ctx.lineJoin = 'round';
    ctx.fillStyle = color; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .08;
    ctx.beginPath(); /* beam */
    ctx.moveTo(-s * .28, -s * .95); ctx.lineTo(s * .78, -s * 1.08);
    ctx.lineTo(s * .78, -s * .68); ctx.lineTo(-s * .28, -s * .55);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillRect(-s * .28, -s * .95, s * .16, s * 1.5); ctx.strokeRect(-s * .28, -s * .95, s * .16, s * 1.5);
    ctx.fillRect(s * .62, -s * 1.08, s * .16, s * 1.5); ctx.strokeRect(s * .62, -s * 1.08, s * .16, s * 1.5);
    for (const [nx, ny] of [[-.42, .62], [.48, .48]]) { /* note heads */
      ctx.beginPath(); ctx.ellipse(nx * s, ny * s, s * .36, s * .27, -.35, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.ellipse((nx - .1) * s, (ny - .08) * s, s * .13, s * .07, -.35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color;
    }
    ctx.restore();
  }
  VES.registerStyle('lemo:game-show', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    const cast = beatCast(scene, m);
    const cam = shotCam(scene, m, bp, t);
    cam.sx = 1 + (cam.sx - 1) * .5; cam.sy = 1 + (cam.sy - 1) * .5;
    cam.dx *= .6; cam.dy *= .6;
    /* rotating sunburst */
    ctx.fillStyle = cast.setting === 'night-coast' ? '#16264e' : '#fff3d6';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, st.y + st.height * .52);
    ctx.rotate(t * .12);
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = cast.setting === 'night-coast'
        ? (i % 2 ? 'rgba(120,170,255,.2)' : 'rgba(255,220,150,.14)')
        : (i % 2 ? 'rgba(255,183,3,.26)' : 'rgba(255,93,143,.15)');
      ctx.beginPath(); ctx.moveTo(0, 0);
      const a = i * Math.PI / 12;
      ctx.arc(0, 0, Math.max(w, h), a, a + Math.PI / 12);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* stage floor stripes */
    const floorY = h * (st.vertical ? .68 : .76);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? P.main : P.accent;
      ctx.fillRect(i * w / 10, floorY, w / 10, st.u * .05);
    }
    /* note lanes on the right of the stage */
    const lanes = 4, laneW = st.u * (st.vertical ? .084 : .096);
    const laneX = st.x + st.width - lanes * laneW - st.u * .02;
    const laneTop = h * (st.vertical ? .17 : .2), laneH = floorY - laneTop;
    const hitY = laneTop + laneH * .86;
    ctx.fillStyle = 'rgba(38,34,31,.88)';
    K.rounded(ctx, laneX - st.u * .015, laneTop - st.u * .015, lanes * laneW + st.u * .03, laneH + st.u * .03, st.u * .03);
    ctx.fill();
    const laneColors = [P.main, P.accent, P.soft, '#80ed99'];
    for (let lane = 0; lane < lanes; lane++) {
      const cx = laneX + lane * laneW + laneW / 2;
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, laneTop); ctx.lineTo(cx, laneTop + laneH); ctx.stroke();
      /* receptor */
      ctx.strokeStyle = laneColors[lane]; ctx.lineWidth = st.u * .008;
      ctx.beginPath(); ctx.arc(cx, hitY, laneW * .36, 0, Math.PI * 2); ctx.stroke();
      /* falling notes on a fixed tempo grid */
      const notes = (m.notes && m.notes[lane]) || [0, 2, 4, 6].map(k => (k + lane) % 8);
      for (const beat of notes) {
        const pos = ((t * 8 - beat) % 8 + 8) % 8 / 8; /* 0 top -> 1 past hit line */
        const y = laneTop + pos * (hitY - laneTop + laneH * .1);
        if (y > laneTop + laneH) continue;
        const hit = Math.abs(y - hitY) < laneW * .3;
        ctx.fillStyle = laneColors[lane];
        ctx.beginPath(); ctx.arc(cx, y, laneW * (hit ? .42 : .34), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = P.ink; ctx.lineWidth = 3; ctx.stroke();
      }
    }
    /* mascots bounce on the beat (quantized to the tempo grid) */
    const beatPhase = (t * 8) % 1;
    const bounce = Math.abs(Math.sin(beatPhase * Math.PI)) * st.u * .03;
    const castW = laneX - st.x - st.u * .04;
    const castBase = st.u * (st.vertical ? .84 : .82);
    const SKY = {music:1, sun:1, moon:1, question:1, heart:1, bolt:1};
    const placed = [...cast.items].sort((a, b) =>
      ((a.cohero ? 2 : a.hero ? 1 : 0) - (b.cohero ? 2 : b.hero ? 1 : 0)) || a.at[1] - b.at[1])
      .map((item, i) => {
      const size = castBase * (item.size || 26) / 100 * 1.12
        * (item.hero ? 1.38 : .7);
      let x = st.x + Math.min(item.at[0] / 74, 1) * castW;
      x = Math.max(st.x + size * .5, Math.min(laneX - size * .55, x));
      const sky = SKY[item.kind] || SKY_KINDS[item.kind];
      let cy = sky ? h * (st.vertical ? .3 : .34) + (item.at[1] - 38) / 100 * st.height
                   : floorY - size * .5;
      if (item.hero && sky) { x = st.x + castW * .5; cy = h * .4; }
      else if (item.kind === 'wave') { x = st.x + castW * .5;
        cy = floorY - size * .22 + Math.sin(t * 1.6) * st.u * .01; }
      return { item, i, size, x, cy, sky };
    });
    for (let iter = 0; iter < 16; iter++) { /* keep cast pieces apart */
      let moved = false;
      for (let a = 0; a < placed.length; a++) for (let b = a + 1; b < placed.length; b++) {
        const A = placed[a], B = placed[b];
        const dx = B.x - A.x, dy = B.cy - A.cy;
        const dist = Math.hypot(dx, dy) || .001;
        const min = (A.size + B.size) * .52;
        if (dist < min && !A.item.hero && !B.item.hero
            && !A.item.cohero && !B.item.cohero) {
          const push = Math.min((min - dist) / 2, st.u * .045);
          const ux = dx / dist, uy = dy / dist;
          A.x -= ux * push; B.x += ux * push;
          if (B.sky) B.cy += uy * push;
          if (A.sky) A.cy -= uy * push;
          moved = true;
        }
      }
      for (const p of placed)
        p.x = Math.max(st.x + p.size * .5, Math.min(laneX - p.size * .55, p.x));
      if (!moved) break;
    }
    ctx.save(); applyCam(ctx, cam, w, h, st);
    for (const { item, i, size, x, cy, sky } of placed) {
      const cue = K.resolveCue ? K.resolveCue(item, i, { cues: m.cues || m.words }) : null;
      const phase = K.easeOut(cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, placed.length, { start: .08, end: .85 }));
      if (phase <= 0) continue;
      const pop = Math.max(.05, K.backOut(phase));
      const color = item.color || P[item.tone] || P.main;
      if (!sky) { /* podium disc + contact shadow */
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath(); ctx.ellipse(x, floorY + st.u * .012, size * .52, size * .11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .004; ctx.stroke();
      }
      ctx.save(); ctx.globalAlpha = phase;
      if (item.kind === 'person') contestant(ctx, x, floorY, size * pop, color, t, bounce);
      else if (item.kind === 'star') starPiece(ctx, x, cy - bounce, size * pop, color, t);
      else if (item.kind === 'music') notePiece(ctx, x, cy - bounce, size * pop, color, t);
      else K.element(ctx, item.kind, x, cy - bounce, size, color,
        { alpha: 1, scale: pop, outline: P.ink, outlineWidth: .09 });
      ctx.restore();
      if (phase > .85 && item.label && !item.narrated) {
        ctx.save(); ctx.font = `800 ${st.u * .028}px sans-serif`;
        const lw = ctx.measureText(item.label).width + st.u * .04;
        const ly = sky ? cy + size * .58 : floorY + st.u * .055;
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .0035;
        K.rounded(ctx, x - lw / 2, ly, lw, st.u * .046, st.u * .01); ctx.fill(); ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(item.label, x, ly + st.u * .033);
        ctx.restore();
      }
    }
    foreDepth(ctx, w, h, st, cast.setting, t);
    ctx.restore();
    /* telop title with thick outline */
    ctx.save();
    ctx.font = `900 ${st.u * .06}px sans-serif`;
    ctx.lineJoin = 'round';
    const lines = K.wrap(ctx, scene.title, st.vertical ? st.mw * .66 : st.mw * .6, 2);
    lines.forEach((line, i) => {
      const y = st.titleY + i * st.u * .072;
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .014;
      ctx.strokeText(line, st.mx, y);
      ctx.fillStyle = '#ffffff'; ctx.fillText(line, st.mx, y);
    });
    ctx.restore();
    /* judgement word pops on the final hits */
    const judge = K.clamp((rp - .62) / .14);
    if (judge > 0) {
      ctx.save();
      ctx.translate(st.x + castW * (st.vertical ? .36 : .42), h * (st.vertical ? .235 : .27));
      ctx.rotate(-.06);
      const scale = K.backOut(judge);
      ctx.scale(scale, scale);
      ctx.font = `900 ${st.u * .068}px sans-serif`;
      ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .016;
      const word = (m.judgement || 'PERFECT!').toUpperCase();
      ctx.strokeText(word, 0, 0);
      ctx.fillStyle = P.accent; ctx.fillText(word, 0, 0);
      ctx.restore();
    }
    if (m.note) {
      ctx.save(); ctx.font = `800 ${st.u * .03}px sans-serif`;
      const nw = Math.min(st.mw, ctx.measureText(m.note).width + st.u * .06);
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .0035;
      const ny = h * (st.vertical ? .795 : .885);
      K.rounded(ctx, st.mx, ny - st.u * .036, nw, st.u * .054, st.u * .012);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.fillText(m.note, st.mx + st.u * .03, ny, nw - st.u * .05);
      ctx.restore();
    }
  }});
})();
