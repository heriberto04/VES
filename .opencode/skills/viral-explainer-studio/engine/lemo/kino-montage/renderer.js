/* Kino montage: constructivist poster — huge black/red type, tilted
   photomontage panels, a red diagonal bar and bold silhouettes. */
(() => {
  const P = { ink: '#16130f', main: '#c8102e', accent: '#16130f', soft: '#5c5546',
              paper: '#efe7d6' };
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
  VES.registerStyle('lemo:kino-montage', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    /* halftone corner + registration marks */
    K.halftone(ctx, w * .62, 0, w * .38, h * .3, 'rgba(22,19,15,.34)', st.u * .02,
      (x, y) => st.u * .008 * x * (1 - y));
    ctx.save(); ctx.strokeStyle = P.ink; ctx.lineWidth = 2;
    for (const [mx, my] of [[w * .04, h * .04], [w * .96, h * .04]]) {
      ctx.beginPath();
      ctx.moveTo(mx - 12, my); ctx.lineTo(mx + 12, my);
      ctx.moveTo(mx, my - 12); ctx.lineTo(mx, my + 12); ctx.stroke();
    }
    ctx.restore();
    const casted = castItems(scene, m.elements);
    const cam = shotCam(scene, bp, t);
    ctx.save();
    applyShot(ctx, cam, w / 2, st.y + st.height * .45, st.u);
    /* red disc behind the diagonal */
    const disc = K.backOut(K.clamp(rp / .4));
    ctx.fillStyle = P.main;
    ctx.beginPath();
    ctx.arc(w * .82, st.y + st.height * .26, st.u * .185 * disc, 0, Math.PI * 2); ctx.fill();
    /* black diagonal slab the elements stand on */
    ctx.save();
    ctx.translate(w / 2, st.y + st.height * .8); ctx.rotate(-.1);
    ctx.fillStyle = P.ink; ctx.fillRect(-w * .62, 0, w * 1.24, st.u * .05);
    ctx.fillStyle = P.main; ctx.fillRect(-w * .62, st.u * .05, w * 1.24, st.u * .018);
    ctx.restore();
    /* tilted photomontage panels framing the authored silhouettes */
    const slabY = st.y + st.height * .8;
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.0 : 1.18);
    const items = casted.items.map(e => {
      const size = base * (e.size || 30) / 100;
      const cx = st.x + st.width * .13 + e.at[0] / 100 * st.width * .82;
      const ph = size * 1.12;
      const cy = slabY - Math.tan(.1) * (cx - w / 2) - ph / 2 + st.u * .012;
      return { ...e, size: (e.size || 30) * (st.vertical ? 1.0 : 1.18),
        at: [(cx - st.x) / st.width * 100, (cy - st.y) / st.height * 100], _cx: cx, _cy: cy, _size: size };
    });
    items.forEach((e, i) => {
      const phase = K.easeOut(K.stagger(rp, i));
      if (phase <= 0) return;
      const cx = e._cx, cy = e._cy;
      const size = e._size;
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate((i % 2 ? -1 : 1) * .05);
      ctx.globalAlpha = .96 * phase;
      const pw = size * 1.2, ph = size * 1.12;
      ctx.fillStyle = i % 2 ? '#ddd3bc' : '#f6f0df';
      ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
      ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .007;
      ctx.strokeRect(-pw / 2, -ph / 2, pw, ph);
      K.halftone(ctx, -pw / 2, -ph / 2, pw, ph, 'rgba(22,19,15,.15)', st.u * .016,
        (x, y) => st.u * .005 * y);
      ctx.restore();
    });
    K.elements(ctx, st, items.map(({ _cx, _cy, _size, ...e }) => ({ ...e, label: undefined })), P, bp,
      { seconds: t, mode: 'pop', allowOverlap: true, outline: P.paper, outlineWidth: .05, labelColor: P.ink });
    items.forEach(e => {
      if (!e.label || rp < .7) return;
      ctx.save(); ctx.font = `800 ${st.u * .026}px Arial, sans-serif`;
      const lw = ctx.measureText(e.label.toUpperCase()).width + st.u * .04;
      const ly = e._cy + e._size * .5 - st.u * .01;
      ctx.fillStyle = P.paper;
      ctx.fillRect(e._cx - lw / 2, ly - st.u * .032, lw, st.u * .046);
      ctx.strokeStyle = P.ink; ctx.lineWidth = 1.6;
      ctx.strokeRect(e._cx - lw / 2, ly - st.u * .032, lw, st.u * .046);
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.fillText(e.label.toUpperCase(), e._cx, ly + st.u * .002);
      ctx.restore();
    });
    ctx.restore();
    /* huge slogan, slammed in rotated along the left edge */
    const slam = K.clamp(rp / .3);
    if (m.slogan && slam > 0) {
      ctx.save();
      ctx.translate(w * .062, st.y + st.height * .52);
      ctx.rotate(-Math.PI / 2);
      const s = 1.5 - .5 * K.easeOut(slam);
      ctx.scale(s, s); ctx.globalAlpha = slam;
      ctx.fillStyle = P.main; ctx.textAlign = 'center';
      ctx.font = `900 ${st.u * .095}px 'Arial Black', Arial, sans-serif`;
      ctx.fillText(String(m.slogan).toUpperCase(), 0, st.u * .038);
      ctx.restore();
    }
    /* headline: first line black, second line red, poster-tight */
    ctx.save();
    ctx.font = `900 ${st.u * .062}px 'Arial Black', Arial, sans-serif`;
    K.wrap(ctx, String(scene.title || '').toUpperCase(), st.mw * .94, 2)
      .forEach((line, i) => {
        ctx.fillStyle = i ? P.main : P.ink;
        ctx.fillText(line, st.mx, st.titleY + i * st.u * .072);
      });
    ctx.restore();
    /* note set as a black caption bar, poster style */
    if (m.note) {
      ctx.save();
      ctx.font = `700 ${st.u * .03}px Arial, sans-serif`;
      const tw = Math.min(ctx.measureText(m.note.toUpperCase()).width + st.u * .05, st.mw);
      ctx.fillStyle = P.ink; ctx.fillRect(st.mx, st.noteY - st.u * .038, tw, st.u * .058);
      ctx.fillStyle = P.paper;
      ctx.fillText(m.note.toUpperCase(), st.mx + st.u * .025, st.noteY, tw - st.u * .04);
      ctx.restore();
    }
    K.grain(ctx, w, h, .8, 17);
  }});
})();
