/* Five-second microgame: purple stage, framed game screen, one huge
   instruction word, draining timer bar, OK! stamp on success. */
(() => {
  const P = { ink: '#2b1055', main: '#2ec4b6', accent: '#ff3860', soft: '#ffd23f' };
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

  /* Catcher: arms raised to catch, jointed legs in a ready stance,
     face looking up. Feet at feetY, height = size. */
  function catcher(ctx, cx, feetY, size, color, t, panic) {
    const s = size / 2;
    const squash = 1 - Math.abs(Math.sin(t * 12.56 * panic)) * .06;
    ctx.save(); ctx.translate(cx, feetY); ctx.scale(1, squash);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .2; /* legs, knee bend */
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * s * .14, -s * .72);
      ctx.lineTo(side * s * .34, -s * .38);
      ctx.lineTo(side * s * .3, -s * .08);
      ctx.stroke();
      ctx.fillStyle = '#ff3860'; /* shoe */
      ctx.beginPath();
      ctx.ellipse(side * s * .36, -s * .05, s * .2, s * .09, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = P.ink; ctx.lineWidth = s * .05; ctx.stroke();
      ctx.lineWidth = s * .2;
    }
    ctx.fillStyle = color; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .07;
    ctx.beginPath(); /* torso: shoulders tapering to waist */
    ctx.moveTo(-s * .4, -s * 1.42); ctx.lineTo(s * .4, -s * 1.42);
    ctx.lineTo(s * .3, -s * .66); ctx.lineTo(-s * .3, -s * .66);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; /* chest stripe */
    ctx.fillRect(-s * .37, -s * 1.18, s * .74, s * .16);
    const reach = Math.sin(t * 12.56 * panic) * s * .07;
    for (const side of [-1, 1]) { /* arms up, elbows bent, hands open */
      ctx.strokeStyle = color; ctx.lineWidth = s * .19;
      ctx.beginPath();
      ctx.moveTo(side * s * .36, -s * 1.36);
      ctx.lineTo(side * s * .66, -s * 1.62 + reach * side);
      ctx.lineTo(side * s * .52, -s * 2.02 + reach * side);
      ctx.stroke();
      ctx.fillStyle = '#f2c49b'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .05;
      ctx.beginPath(); ctx.arc(side * s * .52, -s * 2.06 + reach * side, s * .14, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#f2c49b'; ctx.strokeStyle = P.ink; ctx.lineWidth = s * .06;
    ctx.beginPath(); ctx.arc(0, -s * 1.72, s * .31, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.ink; /* hair tuft */
    ctx.beginPath(); ctx.arc(0, -s * 1.86, s * .3, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(0, -s * 2.02, -s * .29, -s * 1.86); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.ink; /* eyes looking up + open mouth */
    ctx.beginPath(); ctx.arc(-s * .12, -s * 1.8, s * .045, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * .12, -s * 1.8, s * .045, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -s * 1.58, s * .09, s * .12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function starPiece(ctx, cx, cy, size, color, t) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(t * 6.28) * .08);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * .52 : s;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .09; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.beginPath(); ctx.ellipse(-s * .24, -s * .34, s * .2, s * .11, -.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.ink; /* face */
    ctx.beginPath(); ctx.arc(-s * .17, -s * .02, s * .06, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * .17, -s * .02, s * .06, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .06; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, s * .1, s * .18, Math.PI * .15, Math.PI * .85); ctx.stroke();
    ctx.restore();
  }
  function heartPiece(ctx, cx, cy, size, color) {
    const s = size / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, s * .88);
    ctx.bezierCurveTo(-s * 1.18, s * .05, -s * .74, -s * .98, 0, -s * .34);
    ctx.bezierCurveTo(s * .74, -s * .98, s * 1.18, s * .05, 0, s * .88);
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = P.ink; ctx.lineWidth = s * .09; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.ellipse(-s * .42, -s * .42, s * .2, s * .12, -.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  VES.registerStyle('lemo:microgame', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const cast = beatCast(scene, m);
    const cam = shotCam(scene, m, bp, t);
    cam.sx = 1 + (cam.sx - 1) * .55; cam.sy = 1 + (cam.sy - 1) * .55;
    cam.dx *= .6; cam.dy *= .6;
    /* purple stage with radiating wedges */
    ctx.fillStyle = '#5b1e9e'; ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, st.y + st.height * .5);
    ctx.rotate(t * .1);
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,56,150,.16)' : 'rgba(80,40,200,.25)';
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, Math.max(w, h), i * Math.PI / 8, (i + 1) * Math.PI / 8);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* game screen frame */
    const fx = st.x, fy = h * (st.vertical ? .2 : .24);
    const fw = st.width, fh = h * (st.vertical ? .52 : .52);
    /* stage floor ellipse, its top tucked under the frame's bottom edge */
    ctx.fillStyle = '#e83e9b';
    ctx.beginPath();
    ctx.ellipse(w / 2, fy + fh + st.u * .045, w * .46, st.u * .055, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .008;
    K.rounded(ctx, fx - st.u * .018, fy - st.u * .018, fw + st.u * .036, fh + st.u * .036, st.u * .035);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = cast.setting === 'night-coast' ? '#16264e' : '#d8f3e8';
    K.rounded(ctx, fx, fy, fw, fh, st.u * .025); ctx.fill();
    ctx.save();
    K.rounded(ctx, fx, fy, fw, fh, st.u * .025); ctx.clip();
    ctx.fillStyle = cast.setting === 'night-coast' ? '#16264e' : '#d8f3e8';
    ctx.fillRect(fx - fw * .2, fy - fh * .2, fw * 1.4, fh * 1.4);
    ctx.save(); applyCam(ctx, cam, w, h, st);
    /* checker ground inside screen: tiles stay near-square and the
       grid ends exactly on the frame's inner edges */
    const gy = fy + fh * .78;
    const rowsG = 2, rowH = (fy + fh - gy) / rowsG;
    const colsG = Math.max(8, Math.round(fw / rowH)), tile = fw / colsG;
    for (let r = 0; r < rowsG; r++) for (let c = 0; c < colsG; c++) {
      ctx.fillStyle = cast.setting === 'night-coast'
        ? ((r + c) % 2 ? '#1d5a7a' : '#256a8c')
        : ((r + c) % 2 ? '#7bc96f' : '#94d98a');
      ctx.fillRect(fx + c * tile, gy + r * rowH, tile + 1, rowH + 1);
    }
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < 3; i++) {
      const cx = fx + fw * ((.18 + i * .32 + t * .03) % 1.1);
      const cy = fy + fh * (.14 + (i % 2) * .12);
      ctx.beginPath();
      ctx.ellipse(cx, cy, st.u * .055, st.u * .024, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + st.u * .04, cy + st.u * .008, st.u * .04, st.u * .02, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    /* game pieces react: bounce harder as time runs out. Drawn manually
       so ground pieces stand on the checker ground and labels sit clear
       of the piece below them. */
    const panic = 1 + K.clamp((rp - .55) / .4) * 1.6;
    const bounce = Math.abs(Math.sin(t * 12.56 * panic)) * st.u * .012 * panic;
    const base = Math.min(fw, fh) * (st.vertical ? 1.02 : 1.02);
    const placed = [...cast.items].sort((a, b) =>
      ((a.cohero ? 2 : a.hero ? 1 : 0) - (b.cohero ? 2 : b.hero ? 1 : 0)) || a.at[1] - b.at[1])
      .map((item, i) => {
      const size = base * (item.size || 26) / 100 * (item.hero ? 1.38 : .7);
      const grounded = item.at[1] >= 62;
      let x = fx + fw * .06 + item.at[0] / 100 * fw * .88;
      x = Math.max(fx + size * .55, Math.min(fx + fw - size * .55, x));
      let y = fy + fh * .08 + item.at[1] / 100 * fh * .62;
      if (grounded) y = gy - size * .5;
      if (SKY_KINDS[item.kind]) { x = fx + fw * (item.hero ? .5 : .78);
        y = fy + fh * (item.hero ? .3 : .2); }
      else if (item.kind === 'wave') { x = fx + fw / 2;
        y = gy + fh * .1 - size * .18 + Math.sin(t * 1.6) * st.u * .01; }
      return { item, i, size, x, y, grounded };
    });
    /* flying pieces keep a clear gap above the catcher's raised hands */
    for (const p of placed) if (!p.grounded && !p.item.hero) {
      for (const q of placed) if (q.grounded && Math.abs(p.x - q.x) < (p.size + q.size) * .55)
        p.y = Math.min(p.y, gy - q.size * 1.12 - p.size * .52);
      p.y = Math.max(fy + p.size * .58, p.y);
    }
    for (const { item, i, size, x, y, grounded } of placed) {
      const cue = K.resolveCue ? K.resolveCue(item, i, { cues: m.cues || m.words }) : null;
      const phase = K.easeOut(cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, placed.length, { start: .08, end: .85 }));
      if (phase <= 0) continue;
      const pop = Math.max(.05, K.backOut(phase));
      ctx.save(); ctx.globalAlpha = phase;
      if (item.kind === 'person') catcher(ctx, x, gy, size * pop, item.color || P[item.tone] || P.main, t, panic);
      else if (item.kind === 'star') starPiece(ctx, x, y - bounce, size * pop, item.color || P[item.tone] || P.soft, t);
      else if (item.kind === 'heart') heartPiece(ctx, x, y - bounce, size * pop, item.color || P[item.tone] || P.accent);
      else K.element(ctx, item.kind, x, y - bounce, size, item.color || P[item.tone] || P.main,
        { alpha: 1, scale: pop, outline: P.ink, outlineWidth: .09 });
      ctx.restore();
      if (phase > .85 && item.label && !item.narrated) {
        ctx.save(); ctx.font = `800 ${st.u * .028}px sans-serif`;
        const lw = ctx.measureText(item.label).width + st.u * .04;
        let ly = grounded ? gy + rowH * .34 : y - size * .62 - st.u * .05;
        let lx = x;
        if (ly < fy + st.u * .045) { /* beside the piece, clear of hands/head */
          ly = y - st.u * .02;
          lx = Math.max(fx + lw / 2 + st.u * .02, x - size * .78);
        }
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .0035;
        K.rounded(ctx, lx - lw / 2, ly, lw, st.u * .046, st.u * .01); ctx.fill(); ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(item.label, lx, ly + st.u * .033);
        ctx.restore();
      }
    }
    /* confetti burst on success */
    if (rp > .72) {
      const cols = [P.accent, P.soft, P.main, '#ff8a3d', '#7b61c9'];
      for (let i = 0; i < 42; i++) {
        const a = K.hash(i * 3.3) * Math.PI * 2;
        const dist = K.easeOut(K.clamp((rp - .72) / .22)) * st.u * (.12 + K.hash(i * 7.1) * .3);
        const px = w / 2 + Math.cos(a) * dist;
        const py = fy + fh * .45 + Math.sin(a) * dist * .7 + (t - .72) * st.u * .25;
        ctx.save(); ctx.translate(px, py); ctx.rotate(t * 9 + i);
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(-st.u * .011, -st.u * .006, st.u * .022, st.u * .012);
        ctx.restore();
      }
    }
    foreDepth(ctx, w, h, st, cast.setting, t);
    ctx.restore(); /* camera */
    ctx.restore(); /* screen clip */
    /* lives icons inside the frame's top-right corner */
    for (let i = 0; i < 3; i++) {
      const lx = fx + fw - st.u * (.05 + i * .075), ly = fy + st.u * .05;
      ctx.fillStyle = '#3d1470'; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = st.u * .004;
      ctx.beginPath(); ctx.arc(lx, ly, st.u * .03, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      K.element(ctx, 'heart', lx, ly, st.u * .038, i === 2 && rp > .8 ? '#6e5a8a' : P.accent);
    }
    /* instruction marquee */
    const word = String(m.instruction || 'GO!').toUpperCase();
    const inPhase = K.backOut(K.clamp(rp / .16));
    ctx.save();
    ctx.translate(w / 2, fy - st.u * .035);
    ctx.scale(inPhase, inPhase);
    ctx.rotate(Math.sin(t * 6.28) * .02);
    ctx.font = `900 ${st.u * .075}px sans-serif`;
    const tw = Math.min(st.mw * .92, ctx.measureText(word).width + st.u * .12);
    ctx.fillStyle = P.ink;
    K.rounded(ctx, -tw / 2, -st.u * .062, tw, st.u * .124, st.u * .03); ctx.fill();
    ctx.strokeStyle = '#ff71ce'; ctx.lineWidth = st.u * .007;
    K.rounded(ctx, -tw / 2, -st.u * .062, tw, st.u * .124, st.u * .03); ctx.stroke();
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ff2e9a'; ctx.lineWidth = st.u * .012;
    ctx.strokeText(word, 0, st.u * .028, tw - st.u * .06);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(word, 0, st.u * .028, tw - st.u * .06);
    ctx.restore();
    /* OK! stamp */
    const ok = K.clamp((rp - .74) / .12);
    if (ok > 0) {
      ctx.save();
      ctx.translate(fx + fw - st.u * .09, fy + fh - st.u * .09);
      ctx.rotate(-.18);
      const s = K.backOut(ok);
      ctx.scale(s, s);
      ctx.fillStyle = '#2fbf71'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = st.u * .008;
      ctx.beginPath(); ctx.arc(0, 0, st.u * .062, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `900 ${st.u * .052}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('OK!', 0, st.u * .019);
      ctx.restore();
    }
    /* timer bar: drains across the scene, flashes red when low */
    const remain = 1 - bp;
    const barY = fy + fh + st.u * .13, barH = st.u * .032;
    ctx.fillStyle = 'rgba(20,6,48,.85)';
    K.rounded(ctx, st.mx, barY, st.mw, barH, barH / 2); ctx.fill();
    const low = remain < .25;
    ctx.fillStyle = low ? (Math.floor(t * 10) % 2 ? '#ff3860' : '#ff8a3d') : '#2fbf71';
    if (remain > .01) {
      K.rounded(ctx, st.mx + 3, barY + 3, Math.max(barH, (st.mw - 6) * remain), barH - 6, (barH - 6) / 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      const sx = st.mx + st.mw * i / 5;
      ctx.beginPath(); ctx.moveTo(sx, barY + 3); ctx.lineTo(sx, barY + barH - 3); ctx.stroke();
    }
    /* scene title small at top, note under timer */
    K.title(ctx, st, scene.title, '#ffffff', { align: 'center', size: .04 });
    if (m.note) {
      ctx.save(); ctx.fillStyle = '#ffe3f4'; ctx.textAlign = 'center';
      ctx.font = `800 ${st.u * .03}px sans-serif`;
      ctx.fillText(m.note, w / 2, barY + barH + st.u * .055, st.mw);
      ctx.restore();
    }
  }});
})();
