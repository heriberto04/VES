/* Isometric picture book: a tiny cutaway street on a cream page, iso
   tile floor, storybook elements on extruded blocks, lots of air. */
(() => {
  'use strict';
  const P = { main: '#e07a5f', accent: '#3d8b6d', soft: '#e9c46a', deep: '#2f5d50', ink: '#33413c' };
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

  VES.registerStyle('lemo:isometric-picture-book', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const cast = beatCast(scene, m);
    const cam = shotCam(scene, m, bp, t);
    ctx.fillStyle = cast.setting === 'night-coast' ? '#1c2a4a' : '#f6f1e7';
    ctx.fillRect(0, 0, w, h);
    ctx.save(); applyCam(ctx, cam, w, h, st);
    /* warm cream page with a soft spine shadow at the left */
    ctx.fillStyle = cast.setting === 'night-coast' ? '#22355c' : '#f6f1e7'; ctx.fillRect(0, 0, w, h);
    const spine = ctx.createLinearGradient(0, 0, w * .14, 0);
    spine.addColorStop(0, 'rgba(120,100,70,.28)'); spine.addColorStop(1, 'rgba(120,100,70,0)');
    ctx.fillStyle = spine; ctx.fillRect(0, 0, w * .14, h);
    /* faint printed text lines in the margins */
    ctx.save(); ctx.fillStyle = 'rgba(51,65,60,.16)';
    const rand = K.rng(71);
    if (st.vertical) for (let i = 0; i < 5; i++) ctx.fillRect(st.mx, h * .86 + i * st.u * .026, st.mw * (.55 + rand() * .4), st.u * .008);
    ctx.restore();
    /* iso floor diamond */
    const cx = w / 2, cy = st.y + st.height * (st.vertical ? .52 : .55);
    const iw = st.vertical ? st.width * .5 : Math.min(st.width * .44, st.height * 1.22);
    const ih = iw * .5, thick = st.u * .05;
    const top = [[cx, cy - ih], [cx + iw, cy], [cx, cy + ih], [cx - iw, cy]];
    const face = (pts, color, stroke) => {
      ctx.fillStyle = color; ctx.beginPath();
      pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath(); ctx.fill();
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1.2, st.u * .003); ctx.stroke(); }
    };
    ctx.save(); ctx.fillStyle = 'rgba(90,75,50,.14)';
    ctx.beginPath(); ctx.ellipse(cx + st.u * .02, cy + ih + thick * 1.4, iw * .9, ih * .3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    face([top[3], top[2], [cx, cy + ih + thick], [cx - iw, cy + thick]], '#e3d5ba', 'rgba(51,65,60,.35)');
    face([top[2], top[1], [cx + iw, cy + thick], [cx, cy + ih + thick]], '#d3bf9c', 'rgba(51,65,60,.35)');
    face(top, cast.setting === 'night-coast' ? '#7fb3c8' : '#fbf7ec', 'rgba(51,65,60,.4)');
    /* iso tile grid + street band, clipped to the floor */
    ctx.save();
    ctx.beginPath(); top.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.clip();
    /* green park corner */
    face([[cx - iw, cy], [cx - iw * .25, cy - ih * .38], [cx + iw * .1, cy + ih * .06], [cx - iw * .55, cy + ih * .55]], '#cfe3c8');
    /* street running along the right iso axis */
    ctx.save();
    ctx.translate(cx, cy); ctx.transform(1, .5, -1, .5, 0, 0);
    ctx.fillStyle = '#8fa3a0'; ctx.fillRect(-iw * .62, ih * .18, iw * 1.85, ih * .42);
    ctx.strokeStyle = '#fdf6dd'; ctx.lineWidth = Math.max(1.6, st.u * .005);
    ctx.setLineDash([st.u * .045, st.u * .035]); ctx.lineDashOffset = -t * st.u * .25;
    ctx.beginPath(); ctx.moveTo(-iw * .62, ih * .39); ctx.lineTo(iw * 1.23, ih * .39); ctx.stroke();
    ctx.setLineDash([]);
    /* crosswalk stripes */
    ctx.fillStyle = 'rgba(253,246,221,.85)';
    for (let i = 0; i < 4; i++) ctx.fillRect(iw * .52, ih * (.2 + i * .1), iw * .09, ih * .05);
    ctx.restore();
    /* tile lines */
    ctx.strokeStyle = 'rgba(51,65,60,.14)'; ctx.lineWidth = 1;
    const tiles = 7;
    for (let i = 1; i < tiles; i++) {
      const f = i / tiles;
      ctx.beginPath();
      ctx.moveTo(cx - iw + iw * f, cy - ih * f + 0); /* left edge -> top */
      ctx.lineTo(cx + iw * f, cy + ih - ih * f);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + iw - iw * f, cy - ih * f);
      ctx.lineTo(cx - iw * f, cy + ih - ih * f);
      ctx.stroke();
    }
    ctx.restore();
    /* dotted story path joining the plinths, drawn on the slab surface */
    const seat = item => {
      const x = cx + (item.at[0] - 50) / 50 * iw * .9 +
        (['car', 'truck'].includes(item.kind) ? -iw * .04 : 0);
      const lane = ['house', 'building', 'castle', 'factory'].includes(item.kind) ? -.3
        : ['car', 'truck', 'train'].includes(item.kind) ? .22 : -.08;
      const gy = cy + ih * (.34 + lane) + (item.at[1] - 58) / 100 * ih * .7;
      return [x, gy];
    };
    if (cast.items.length > 1) {
      ctx.save(); ctx.strokeStyle = P.main; ctx.lineWidth = Math.max(2, st.u * .005);
      ctx.lineCap = 'round'; ctx.setLineDash([st.u * .012, st.u * .02]);
      ctx.lineDashOffset = -t * st.u * .2;
      const pts = [...cast.items].filter(e => !SKY_KINDS[e.kind] && e.kind !== 'wave')
        .sort((a, b) => a.at[0] - b.at[0]).map(seat);
      ctx.beginPath();
      pts.forEach(([x, y], i) => {
        if (!i) ctx.moveTo(x, y);
        else { const [px, py] = pts[i - 1];
          ctx.quadraticCurveTo((px + x) / 2, Math.min(py, y) - ih * .16, x, y); }
      });
      ctx.stroke(); ctx.restore();
    }
    /* elements standing on extruded iso plinths */
    const base = Math.min(st.width, st.height) * (st.vertical ? .86 : 1.26);
    const FOOT = {house:.45, tree:.5, car:.36, person:.5, building:.5, castle:.475, factory:.475, train:.455, truck:.36, mountain:.425, door:.475, chair:.48, flag:.5, pin:.5, bridge:.5};
    const items = [...cast.items].sort((a, b) =>
      ((a.cohero ? 2 : a.hero ? 1 : 0) - (b.cohero ? 2 : b.hero ? 1 : 0)) || a.at[1] - b.at[1]);
    items.forEach((item, i) => {
      const cue = K.resolveCue ? K.resolveCue(item, i, { cues: m.cues || m.words }) : null;
      const phase = K.easeOut(cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, items.length, { start: .08, end: .85 }));
      if (phase <= 0) return;
      const size = base * (item.size || 26) / 100 *
        (['car', 'truck'].includes(item.kind) ? 1.18 : 1)
        * (item.hero ? 1.38 : .7);
      let [x, gy] = seat(item);
      if (SKY_KINDS[item.kind]) { x = w * (item.hero ? .5 : .8);
        gy = st.y + st.height * (item.hero ? .36 : .22); }
      else if (item.kind === 'wave') { x = w / 2;
        gy = cy + ih * .95 + Math.sin(t * 1.6) * st.u * .01; }
      /* element bottom registered to the plinth top centre */
      const y = gy - size * (FOOT[item.kind] == null ? .45 : FOOT[item.kind]);
      const pw = size * .84, ph = size * .22, py = gy;
      ctx.save(); ctx.globalAlpha = phase;
      const onPlinth = ['house', 'building', 'castle', 'factory', 'door'].includes(item.kind)
        && !item.hero;
      if (onPlinth) {
        face([[x - pw / 2, py], [x, py + ph * .5], [x, py + ph], [x - pw / 2, py + ph * .5]], '#e8dcc2', 'rgba(51,65,60,.3)');
        face([[x, py + ph * .5], [x + pw / 2, py], [x + pw / 2, py + ph * .5], [x, py + ph]], '#d9c8a4', 'rgba(51,65,60,.3)');
        face([[x, py - ph * .5], [x + pw / 2, py], [x, py + ph * .5], [x - pw / 2, py]], '#fffdf4', 'rgba(51,65,60,.3)');
      } else { /* tree/car sit on the ground/street with a contact shadow */
        ctx.fillStyle = 'rgba(51,65,60,.22)';
        ctx.beginPath(); ctx.ellipse(x + size * .05, gy + st.u * .006, size * .4, size * .09, 0, 0, Math.PI * 2); ctx.fill();
      }
      const rise = (1 - K.backOut(phase)) * st.u * .07;
      if (onPlinth) /* iso side wall in shade behind the front face */
        K.element(ctx, item.kind, x + size * .085, y + rise - size * .042, size,
          'rgba(47,93,80,.32)');
      K.element(ctx, item.kind, x, y + rise, size, item.color || P[item.tone] || P.main,
        { outline: 'rgba(51,65,60,.75)', outlineWidth: .04 });
      ctx.restore();
      if (phase > .85 && item.label && !item.narrated) {
        ctx.save(); ctx.textAlign = 'center';
        ctx.font = `italic 600 ${st.u * .027}px Georgia, serif`;
        const tw = ctx.measureText(item.label).width + st.u * .04;
        ctx.fillStyle = 'rgba(255,253,244,.92)';
        K.rounded(ctx, x - tw / 2, py + ph + st.u * .012, tw, st.u * .042, st.u * .01); ctx.fill();
        ctx.strokeStyle = 'rgba(51,65,60,.35)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = P.ink;
        ctx.fillText(item.label, x, py + ph + st.u * .042, st.u * .42);
        ctx.restore();
      }
    });
    /* paper sun + cloud in the page sky */
    ctx.save();
    if (cast.setting !== 'night-coast' && cast.setting !== 'sky') {
    K.element(ctx, 'sun', w * .87, h * .15, st.u * .13, P.soft);
    K.element(ctx, 'cloud', w * .16 + Math.sin(t * 2.2) * st.u * .008, st.y - st.u * .015, st.u * .13, '#ffffff',
      { outline: 'rgba(51,65,60,.45)', outlineWidth: .05 });
    }
    ctx.restore();
    foreDepth(ctx, w, h, st, cast.setting, t);
    ctx.restore();
    /* chapter-style title + rule */
    ctx.save(); ctx.fillStyle = P.deep; ctx.textAlign = 'left';
    ctx.font = `700 ${st.u * .02}px Georgia, serif`;
    ctx.fillText('· CHAPTER ONE ·', st.mx, st.titleY - st.u * .052);
    ctx.restore();
    K.title(ctx, st, scene.title,
      cast.setting === 'night-coast' ? '#fff6e8' : P.ink,
      { weight: 700, font: 'Georgia, serif', size: .056 });
    ctx.fillStyle = P.soft;
    ctx.fillRect(st.mx, st.titleY + st.u * .03, st.u * .16 * K.easeOut(K.clamp(rp / .5)), st.u * .007);
    K.note(ctx, st, m.note,
      cast.setting === 'night-coast' ? '#cfe3ee' : '#6a7a72',
      { font: 'Georgia, serif', weight: 500, size: .029 });
  }});
})();
