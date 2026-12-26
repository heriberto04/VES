/* Tilt-shift miniature: saturated toy city, a sharp band of elements
   between blurred foreground/background, aerial model colors. */
(() => {
  'use strict';
  const P = { main: '#ff7a45', accent: '#ffd23f', soft: '#4ecdc4', ink: '#22304a' };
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

  VES.registerStyle('lemo:tilt-shift', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const cast = beatCast(scene, m);
    const cam = shotCam(scene, m, bp, t);
    ctx.fillStyle = cast.setting === 'night-coast' ? '#101c3a' : '#8ec9e8';
    ctx.fillRect(0, 0, w, h);
    ctx.save(); applyCam(ctx, cam, w, h, st);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (cast.setting === 'night-coast') {
      sky.addColorStop(0, '#101c3a'); sky.addColorStop(.45, '#27406e'); sky.addColorStop(1, '#3d6a8a');
    } else {
      sky.addColorStop(0, '#8ec9e8'); sky.addColorStop(.45, '#cfe8f2'); sky.addColorStop(1, '#f2e3c2');
    }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const roofColors = ['#e4572e', '#2a9d8f', '#e9c46a', '#7c5cff', '#ef476f', '#118ab2'];
    const block = (x, y, bw2, bh2, depth, color, roof) => {
      /* iso-ish toy block: front face, side face, roof */
      ctx.fillStyle = color; ctx.fillRect(x, y, bw2, bh2);
      ctx.fillStyle = 'rgba(0,0,0,.34)';
      ctx.beginPath(); ctx.moveTo(x + bw2, y); ctx.lineTo(x + bw2 + depth, y - depth * .55);
      ctx.lineTo(x + bw2 + depth, y + bh2 - depth * .55); ctx.lineTo(x + bw2, y + bh2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = roof;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + depth, y - depth * .55);
      ctx.lineTo(x + bw2 + depth, y - depth * .55); ctx.lineTo(x + bw2, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      const cols = Math.max(2, Math.floor(bw2 / (st.u * .035))), rows = Math.max(2, Math.floor(bh2 / (st.u * .045)));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
        if ((r * 7 + c * 3) % 4) ctx.fillRect(x + bw2 * (c + .25) / cols, y + bh2 * (r + .22) / rows, bw2 / cols * .45, bh2 / rows * .42);
    };
    /* blurred background skyline */
    ctx.save(); ctx.filter = `blur(${Math.max(3, st.u * .012)}px)`;
    ctx.globalAlpha = cast.setting === 'night-coast' ? .38 : .9;
    const rand = K.rng(41);
    const depth = st.u * .075;
    let bx = -st.u * .03;
    for (let i = 0; bx < w; i++) {
      const bw2 = st.u * (.1 + rand() * .07);
      const bh2 = st.height * (.3 + rand() * .3);
      block(bx, st.y + st.height * .52 - bh2, bw2, bh2, depth,
        roofColors[i % roofColors.length], roofColors[(i + 2) % roofColors.length]);
      bx += bw2 + depth; /* next block's front shares this side face edge */
    }
    ctx.restore();
    /* ground plane + road through the sharp band */
    const groundY = st.y + st.height * .52;
    ctx.fillStyle = cast.setting === 'night-coast' ? '#8a7a5a' : '#8fb573';
    ctx.fillRect(0, groundY, w, h - groundY);
    ctx.fillStyle = '#c9cfd4'; ctx.fillRect(0, groundY, w, st.u * .05);
    ctx.fillStyle = 'rgba(34,48,74,.18)'; ctx.fillRect(0, groundY + st.u * .05, w, st.u * .012);
    ctx.save();
    ctx.fillStyle = cast.setting === 'night-coast' ? '#1d5a7a' : '#5a6a84';
    ctx.beginPath();
    ctx.moveTo(0, st.y + st.height * .86); ctx.lineTo(w, st.y + st.height * .68);
    ctx.lineTo(w, st.y + st.height * 1.04); ctx.lineTo(0, st.y + st.height * 1.22);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = Math.max(2, st.u * .006);
    ctx.setLineDash([st.u * .05, st.u * .04]); ctx.lineDashOffset = -t * st.u * .5;
    ctx.beginPath(); ctx.moveTo(0, st.y + st.height * 1.04); ctx.lineTo(w, st.y + st.height * .86); ctx.stroke();
    ctx.restore();
    /* sharp band: authored elements as saturated models */
    const base = Math.min(st.width, st.height) * (st.vertical ? .96 : 1.5);
    const items = [...cast.items].sort((a, b) =>
      ((a.cohero ? 2 : a.hero ? 1 : 0) - (b.cohero ? 2 : b.hero ? 1 : 0)) || a.at[0] - b.at[0]);
    /* spread pieces along the road so a train cannot hide the car behind
       it in portrait; shrink the row if it would leave the frame */
    const roadAngle = Math.atan2(-st.height * .18, w);
    const layout = items.map(item => ({
      x: st.x + item.at[0] / 100 * st.width,
      size: base * (item.size || 26) / 100 *
        (['car', 'truck'].includes(item.kind) ? .82 : item.kind === 'train' ? .88 : 1),
    }));
    for (let i = 1; i < layout.length; i++) {
      const need = (layout[i].size + layout[i - 1].size) * .52;
      if (layout[i].x - layout[i - 1].x < need) layout[i].x = layout[i - 1].x + need;
    }
    if (layout.length) {
      const first = layout[0], last = layout[layout.length - 1];
      const start = first.x - first.size * .7;
      const span = last.x + last.size * .7 - start;
      const scale = Math.min(1, st.width / span);
      const left = Math.max(st.x, Math.min(st.x + st.width - span * scale, start));
      layout.forEach(q => { q.x = left + (q.x - start) * scale; q.size *= scale; });
    }
    items.forEach((item, i) => {
      const cue = K.resolveCue ? K.resolveCue(item, i, { cues: m.cues || m.words }) : null;
      const phase = K.easeOut(cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, items.length, { start: .08, end: .85 }));
      if (phase <= 0) return;
      let x = layout[i].x;
      const size = layout[i].size * (item.hero ? 1.38 : .7);
      const FOOT = {building:.5, train:.455, car:.36, truck:.36, house:.45, tree:.5, person:.5, castle:.475, factory:.475, bridge:.5, mountain:.425, door:.475, flag:.5, pin:.5};
      const foot = FOOT[item.kind] == null ? .45 : FOOT[item.kind];
      /* road surface line (matches the dashed centreline slope) */
      const roadY = st.y + st.height * (1.0 - .18 * (x / w));
      const seatY = item.kind === 'building' || item.kind === 'house' || item.kind === 'tree'
        ? roadY - st.u * .055 : roadY;
      let y = seatY - size * foot;
      if (SKY_KINDS[item.kind]) { x = w * (item.hero ? .5 : .8);
        y = st.y + st.height * (item.hero ? .2 : .1); }
      else if (item.kind === 'wave') { x = w / 2;
        y = st.y + st.height * .92 - size * .2 + Math.sin(t * 1.6) * st.u * .01; }
      ctx.save(); ctx.globalAlpha = phase;
      ctx.fillStyle = 'rgba(34,48,74,.28)';
      ctx.beginPath(); ctx.ellipse(x + size * .08, seatY + size * .03, size * .5, size * .09, 0, 0, Math.PI * 2); ctx.fill();
      const drop = (1 - K.backOut(phase)) * st.u * .05;
      const vehicle = ['car', 'truck', 'train'].includes(item.kind);
      ctx.save();
      ctx.translate(x, seatY); ctx.rotate(vehicle ? roadAngle * .55 : 0); ctx.translate(-x, -seatY);
      if (!vehicle) { /* iso side face: offset silhouette in shade */
        K.element(ctx, item.kind, x + size * .09, y + drop - size * .05, size,
          'rgba(34,48,74,.38)');
      }
      K.element(ctx, item.kind, x, y + drop, size, item.color || P[item.tone] || P.main,
        { outline: 'rgba(34,48,74,.85)', outlineWidth: .045 });
      ctx.restore();
      ctx.restore();
      if (phase > .85 && item.label && !item.narrated) {
        ctx.save(); ctx.font = `700 ${st.u * .026}px sans-serif`;
        const tw = Math.min(st.mw, ctx.measureText(item.label).width + st.u * .036);
        const tx = Math.max(st.mx + tw / 2, Math.min(st.mx + st.mw - tw / 2, x));
        ctx.fillStyle = 'rgba(255,248,230,.92)';
        K.rounded(ctx, tx - tw / 2, seatY + st.u * .018, tw, st.u * .042, st.u * .01); ctx.fill();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(item.label, tx, seatY + st.u * .048, tw - st.u * .036);
        ctx.restore();
      }
    });
    /* blurred foreground rooftops framing the bottom */
    ctx.save(); ctx.filter = `blur(${Math.max(5, st.u * .02)}px)`;
    block(-st.u * .08, h * .9, st.u * .4, h * .3, st.u * .1, '#e4572e', '#33415c');
    block(w - st.u * .36, h * .93, st.u * .44, h * .3, st.u * .1, '#118ab2', '#2a9d8f');
    ctx.restore();
    /* tilt-shift blur gradients top and bottom */
    for (const [y0, y1] of [[0, st.y + st.height * .16], [h, st.y + st.height * 1.18]]) {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, 'rgba(220,238,248,.5)'); g.addColorStop(1, 'rgba(220,238,248,0)');
      ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0));
    }
    foreDepth(ctx, w, h, st, cast.setting, t);
    ctx.restore();
    K.vignette(ctx, w, h, .3);
    /* dark sign title, like the poster */
    ctx.save();
    ctx.font = `800 ${st.u * .052}px sans-serif`;
    const lines = K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .82, 2);
    const bw2 = Math.min(st.mw, Math.max(...lines.map(l => ctx.measureText(l).width)) + st.u * .1);
    const bh2 = st.u * (.07 + lines.length * .062);
    ctx.translate(w / 2, st.titleY + bh2 * .1); ctx.rotate(-.025);
    ctx.shadowColor = 'rgba(20,30,50,.45)'; ctx.shadowBlur = st.u * .03; ctx.shadowOffsetY = st.u * .012;
    ctx.fillStyle = '#2b2118'; K.rounded(ctx, -bw2 / 2, -bh2 / 2, bw2, bh2, st.u * .014); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.textAlign = 'center';
    lines.forEach((line, i) => {
      ctx.fillStyle = i ? '#7fe7d2' : '#ffb3a0';
      ctx.fillText(line, 0, -bh2 / 2 + st.u * (.075 + i * .062));
    });
    ctx.restore();
    /* note on a small cream tag so it survives the blur */
    if (m.note) {
      ctx.save();
      ctx.font = `700 ${st.u * .03}px sans-serif`;
      const lines = K.wrap(ctx, m.note, st.mw * .86, 2);
      const tw = Math.max(...lines.map(l => ctx.measureText(l).width)) + st.u * .07;
      const th = st.u * (.05 + lines.length * .04);
      ctx.fillStyle = 'rgba(255,248,230,.94)';
      K.rounded(ctx, w / 2 - tw / 2, st.noteY - st.u * .038, tw, th, st.u * .014); ctx.fill();
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      lines.forEach((line, i) => ctx.fillText(line, w / 2, st.noteY + i * st.u * .04));
      ctx.restore();
    }
  }});
})();
