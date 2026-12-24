/* Low-poly isometric island: faceted terrain block, pastel sky, pieces
   landing with a springy bounce. Orthographic 2:1 isometric projection. */
(() => {
  const P = { ink: '#2f3e46', main: '#e76f51', accent: '#2a9d8f', soft: '#e9c46a', deep: '#264653' };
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

  VES.registerStyle('lemo:lowpoly-island', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress; authored reveals are
       cue-aware (item.cueAt / lemo.cues) or spread so the last piece
       finishes landing at ~85% of the beat. t stays seconds and drives
       the idle life (island sway, boat bob, water shimmer) so the
       subject itself never freezes in the last third. */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    const cast = beatCast(scene, m);
    const items = [...cast.items].sort((a, b) =>
      ((a.cohero ? 2 : a.hero ? 1 : 0) - (b.cohero ? 2 : b.hero ? 1 : 0)) || a.at[1] - b.at[1]);
    const cam = shotCam(scene, m, bp, t);
    ctx.fillStyle = '#1d3550'; ctx.fillRect(0, 0, w, h);
    ctx.save(); applyCam(ctx, cam, w, h, st);
    const revealPhase = (item, i) => {
      const cue = K.resolveCue ? K.resolveCue(item, i, { cues: m.cues || m.words }) : null;
      return cue != null
        ? K.cuePhase(bp, cue, cue > .78 ? Math.max(.07, .92 - cue) : .16)
        : K.spreadStagger(bp, i, items.length, { start: .12, end: .85 });
    };
    const dusk = m.variant === 'dusk' || cast.setting === 'night-coast';
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (dusk) { grad.addColorStop(0, '#5b4a8a'); grad.addColorStop(.6, '#c86b98'); grad.addColorStop(1, '#f2a65a'); }
    else { grad.addColorStop(0, '#a8dadc'); grad.addColorStop(.6, '#d8f0ee'); grad.addColorStop(1, '#f7f3e3'); }
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    /* sun + drifting low-poly clouds */
    /* faceted sun: 12-gon core, triangular rays sharing its vertices;
       rays turn slowly and the core breathes so the sky stays alive */
    ctx.save(); if (cast.setting === 'night-coast') ctx.globalAlpha = 0;
    ctx.translate(w * .82, h * .16 + Math.sin(t * .6) * st.u * .006);
    ctx.rotate(t * .045);
    const sunPulse = 1 + Math.sin(t * 1.4) * .035; ctx.scale(sunPulse, sunPulse);
    ctx.fillStyle = dusk ? '#ffd9a0' : '#f6d860';
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, r1 = st.u * .052, r2 = st.u * .085;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - .16) * r1, Math.sin(a - .16) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.lineTo(Math.cos(a + .16) * r1, Math.sin(a + .16) * r1);
      ctx.closePath(); ctx.fill();
    }
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      i ? ctx.lineTo(Math.cos(a) * st.u * .05, Math.sin(a) * st.u * .05)
        : ctx.moveTo(st.u * .05, 0);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
    for (let i = 0; i < 3; i++) {
      const cx = (.16 + ((i * .31 + t * .02) % .58)) * w;
      const cy2 = h * (.15 + i * .06) + Math.sin(t * .8 + i * 2.1) * st.u * .008;
      const cs = st.u * (.075 + i * .013);
      ctx.save(); ctx.globalAlpha = .92;
      const bumps = [[-1, .25, .55], [-.35, -.3, .8], [.45, -.18, .68], [1, .25, .5]];
      bumps.forEach(([dx, dy, r], bi) => {
        ctx.fillStyle = bi % 2 ? '#eef6f4' : '#ffffff';
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = k * Math.PI * 2 / 7;
          const px = cx + dx * cs + Math.cos(a) * r * cs;
          const py = cy2 + dy * cs + Math.sin(a) * r * cs * .72;
          k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath(); ctx.fill();
      });
      ctx.restore();
    }
    /* water facets */
    const tide = cast.setting === 'night-coast' ? bp * st.height * .07 : 0;
    const waterY = st.y + st.height * .86 - tide;
    ctx.fillStyle = dusk ? '#7a5c9e' : '#5db8c4';
    ctx.fillRect(0, waterY, w, h - waterY);
    /* water shimmer: seeded facets drift sideways and twinkle on
       de-synced phases, plus two slow highlight rows travelling the
       surface — deterministic in t, kept below the note band */
    const rand = K.rng(3);
    ctx.save(); ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 34; i++) {
      const baseX = rand() * w, fy = waterY + rand() * (h - waterY) * .8;
      const fx = baseX + Math.sin(t * .9 + i * 1.7) * st.u * .016;
      ctx.globalAlpha = .14 + .34 * (.5 + .5 * Math.sin(t * 2.1 + i * 2.39));
      ctx.beginPath();
      ctx.moveTo(fx, fy); ctx.lineTo(fx + st.u * .055, fy); ctx.lineTo(fx + st.u * .027, fy + st.u * .015);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineCap = 'round';
    for (let r = 0; r < 2; r++) {
      const ry = waterY + (h - waterY) * (.3 + r * .34);
      ctx.globalAlpha = .32 + .2 * Math.sin(t * 1.3 + r * 2.4);
      ctx.lineWidth = Math.max(1.4, st.u * .004);
      ctx.setLineDash([st.u * .07, st.u * .09]);
      ctx.lineDashOffset = -t * st.u * (.06 + r * .03);
      ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(w, ry); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
    /* isometric island block: top diamond + two cliff faces. Width is
       capped by stage height in landscape so the diamond keeps 2:1 iso
       proportions instead of stretching across the frame, and the tip
       sits just under the waterline in both orientations. */
    const cx = w / 2;
    const iw = Math.min(st.width * .46, st.height * (st.vertical ? .52 : .8));
    const ih = iw * .5, depth = st.height * (st.vertical ? .24 : .3);
    const cy = waterY - ih - depth * .62;
    const bounce = K.backOut(K.clamp(bp / .26));
    /* idle island sway: the whole chunk (and every piece riding it)
       bobs and tilts gently forever, amplitude caption-safe */
    const swayX = Math.sin(t * .47) * st.u * .007;
    const swayY = (Math.sin(t * 1.08) * .62 + Math.sin(t * .53 + 1.3) * .38) * st.u * .011;
    const swayRot = Math.sin(t * .71) * .005;
    /* contact shadow + foam ring ground the floating chunk on the
       water; both breathe against the bob and the foam ring ripples */
    ctx.save();
    const shadowScale = 1 - swayY / (st.u * .3);
    ctx.fillStyle = 'rgba(20,70,90,.28)';
    ctx.beginPath(); ctx.ellipse(cx + swayX * .6, waterY + st.u * .05, iw * .72 * shadowScale, st.u * .045 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();
    for (let r = 0; r < 2; r++) {
      const ripple = ((t * .22 + r * .5) % 1);
      ctx.strokeStyle = `rgba(255,255,255,${(.55 * (1 - ripple)).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.6, st.u * .005);
      ctx.beginPath();
      ctx.ellipse(cx + swayX * .6, waterY + st.u * .05,
        iw * (.78 + ripple * .16), st.u * (.056 + ripple * .03), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.translate(cx + swayX, cy + swayY + (1 - bounce) * st.u * .04);
    ctx.rotate(swayRot);
    const top = [[0, -ih], [iw, 0], [0, ih], [-iw, 0]];
    const face = (pts, color) => {
      ctx.fillStyle = color; ctx.beginPath();
      pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
      ctx.closePath(); ctx.fill();
    };
    /* cliff facets: subdivided quads sharing vertices, alternating tones
       so the underside reads as rock, not a smooth kite */
    const cliffL = dusk ? ['#8a5a44', '#7c4f3a', '#96644c'] : ['#b07d4f', '#a06c40', '#bd8a5c'];
    const cliffR = dusk ? ['#6f4636', '#5f3b2e', '#7d5040'] : ['#8f6238', '#7d532e', '#9c6f42'];
    const midL = [-iw * .5, ih * .55], midR = [iw * .5, ih * .55];
    const lowL = [-iw * .34, ih + depth * .55], lowR = [iw * .34, ih + depth * .55];
    face([top[3], midL, lowL, [-iw * .55, depth * .72]], cliffL[0]);
    face([midL, top[2], [0, ih + depth], lowL], cliffL[1]);
    face([top[3], [-iw * .55, depth * .72], lowL], cliffL[2]);
    face([top[2], midR, lowR, [0, ih + depth]], cliffR[0]);
    face([midR, top[1], [iw * .55, depth * .72], lowR], cliffR[1]);
    face([top[1], [iw * .55, depth * .72], lowR], cliffR[2]);
    /* sand rim peeking under the grass diamond */
    face([[0, -ih * 1.04], [iw * 1.03, ih * .04], [0, ih * 1.08], [-iw * 1.03, ih * .04]],
      dusk ? '#c9a06a' : '#ecd9a0');
    /* grass top triangulated around an off-center hub: seams follow iso
       axes, no hard horizontal line through the pieces */
    const hub = [-iw * .12, -ih * .08];
    const greens = dusk ? ['#7fae6d', '#74a262', '#8ab877', '#6c975c']
                        : ['#8fce6e', '#84c464', '#9ad97c', '#7ab95e'];
    face([top[0], top[1], hub], greens[0]);
    face([top[1], top[2], hub], greens[1]);
    face([top[2], top[3], hub], greens[2]);
    face([top[3], top[0], hub], greens[3]);
    ctx.restore();
    /* pieces land on the island top with bounce; boats ride the water */
    const onIsland = { x: cx - iw * .78, y: cy - ih * .95, width: iw * 1.56, height: ih * 1.7 };
    const BOTTOM = { car: .31, check: .32, chart: .44, arrow: .34, house: .45,
                     boat: .43, plane: .44, truck: .36, train: .47, screen: .44 };
    items.forEach((item, i) => {
      const phase = revealPhase(item, i);
      if (phase <= 0) return;
      const size = Math.min(st.width, st.height) * (item.size || 24) / 100
        * (st.vertical ? .86 : 1.3) * (item.hero ? 1.38 : .68);
      const bf = BOTTOM[item.kind] == null ? .5 : BOTTOM[item.kind];
      let x = onIsland.x + item.at[0] / 100 * onIsland.width;
      let y = onIsland.y + item.at[1] / 100 * onIsland.height;
      /* idle life once landed: boats bob/rock on the water, island
         pieces ride the island sway plus a small seeded breathing */
      const idleAmp = K.easeOut(phase);
      const boatBob = item.kind === 'boat'
        ? Math.sin(t * 1.7 + i * 2.1) * st.u * .013 * idleAmp : 0;
      if (SKY_KINDS[item.kind]) { /* narrated sky subject: big, in the sky,
           never clamped onto the island grass */
        x = w * (item.hero ? .5 : .78);
        y = st.y + st.height * (item.hero ? .2 : .12)
          + Math.sin(t * .8 + i) * st.u * .008;
      } else if (item.kind === 'wave') { /* tide in the foreground water */
        x = w / 2; y = waterY + st.u * .1 - size * .18
          + Math.sin(t * 1.6) * st.u * .01;
      } else if (item.kind === 'boat') {
        x = cx + (item.at[0] >= 50 ? 1 : -1) * iw * .82
          + Math.sin(t * .6 + i * 1.7) * st.u * .012 * idleAmp;
        y = waterY + st.u * .035 - size * bf + boatBob; /* hull sits in the water */
      } else {
        if (st.vertical) x = cx + (x - cx) * 1.16; /* un-crowd the diamond */
        /* clamp the piece's base onto the diamond at its x position */
        const half = ih * Math.max(0, 1 - Math.abs(x - cx) / iw);
        const baseY = Math.max(cy - half + size * .12,
                               Math.min(y + size * bf, cy + half - 2));
        y = baseY - size * bf;
        /* ride the island sway so pieces stay planted on the grass */
        x += swayX + Math.sin(t * .9 + i * 2.3) * st.u * .003 * idleAmp;
        y += swayY + (1 - bounce) * st.u * .04;
      }
      /* drop-in, capped so a falling piece never crosses the title
         band (title-safe) and boats settle from just above the water */
      let drop = (SKY_KINDS[item.kind] || item.kind === 'wave') ? 0
        : (1 - K.easeOut(phase)) * st.u * (item.kind === 'boat' ? .07 : .22);
      const titleClear = st.titleY + st.u * .055;
      drop = Math.min(drop, Math.max(0, (y - size * .52) - titleClear));
      /* contact shadow at the landing spot (shrinks as the piece falls) */
      ctx.save();
      ctx.fillStyle = item.kind === 'boat' ? 'rgba(20,70,90,.35)' : 'rgba(35,80,40,.3)';
      const shScale = .55 + .45 * K.easeOut(phase);
      ctx.beginPath();
      ctx.ellipse(x + size * .06, y + size * bf + st.u * .008,
        size * .42 * shScale, size * .09 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
      if (item.kind === 'boat') {
        /* wake ring expands/fades on the bob cycle */
        const wake = ((t * .45 + i * .37) % 1);
        ctx.strokeStyle = `rgba(255,255,255,${(.65 * (1 - wake)).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.4, st.u * .004);
        ctx.beginPath();
        ctx.ellipse(x, y - boatBob + size * bf + st.u * .01,
          size * (.5 + wake * .3), size * (.11 + wake * .07), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      /* travelling highlight: a soft ring pulses at each landed
         piece's base in turn (flowPulse), brightest near its cue */
      const pulse = Math.max(K.flowPulse(t, i, items.length) * .8,
        K.highlightTravel(bp, i, items.length, { start: .12, end: .85 }))
        * K.clamp((phase - .7) / .3); /* only once nearly landed */
      if (pulse > .04) {
        ctx.strokeStyle = dusk ? `rgba(255,217,160,${(.75 * pulse).toFixed(3)})`
                               : `rgba(255,255,255,${(.8 * pulse).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.8, st.u * .006);
        ctx.beginPath();
        ctx.ellipse(x, y + size * bf + st.u * .008,
          size * (.46 + pulse * .12), size * (.1 + pulse * .03), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      /* stretch while falling, settle round at touchdown; landed
         pieces keep a gentle seeded rock/breathing around their base */
      const stretch = phase >= 1 ? 1 : 1 + Math.sin(phase * Math.PI) * .07;
      const rock = item.kind === 'boat'
        ? Math.sin(t * 1.3 + i * 2.1) * .035 * idleAmp
        : Math.sin(t * 1.05 + i * 1.9) * .012 * idleAmp;
      const breathe = 1 + Math.sin(t * 1.57 + i * 2.7) * .014 * idleAmp;
      ctx.save();
      ctx.translate(x, y - drop + size * bf); ctx.rotate(rock);
      ctx.scale(breathe / stretch, breathe * stretch);
      ctx.translate(-x, -(y - drop + size * bf));
      if (['house', 'building', 'castle', 'factory'].includes(item.kind))
        K.element(ctx, item.kind, x + size * .08, y - drop - size * .045, size,
          'rgba(38,70,83,.35)');
      K.element(ctx, item.kind, x, y - drop, size, item.color || P[item.tone] || P.main);
      ctx.restore();
      if (phase > .9 && item.label && !item.narrated)
        K.elementLabel(ctx, x, y + size * bf + st.u * .04, item.label, P.ink, st.u,
          item.kind === 'boat' ? 'rgba(240,250,250,.85)' : 'rgba(240,250,230,.8)');
    });
    foreDepth(ctx, w, h, st, cast.setting, t);
    ctx.restore();
    K.title(ctx, st, scene.title, dusk ? '#fff6e8' : P.deep, { align: 'center' });
    K.note(ctx, st, m.note, dusk ? '#ffe9d2' : P.ink, { align: 'center' });
  }});
})();
