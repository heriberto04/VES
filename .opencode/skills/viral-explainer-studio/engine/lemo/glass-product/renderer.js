/* Glass product shot: hero element in a refractive glass slab on a dark
   studio sweep, iridescent rim, caustics, slow turntable, reflection. */
(() => {
  'use strict';
  const P = { main: '#cfe4ff', accent: '#8ab6ff', soft: '#e3ccff', ink: '#f2f6ff' };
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

  VES.registerStyle('lemo:glass-product', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const bg = ctx.createRadialGradient(w / 2, h * .42, st.u * .06, w / 2, h * .5, Math.max(w, h) * .8);
    bg.addColorStop(0, '#232c3d'); bg.addColorStop(.55, '#0d1220'); bg.addColorStop(1, '#04060c');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    const cast0 = beatCast(scene, m);
    const gcam = shotCam(scene, m, bp, t);
    gcam.sx = 1 + (gcam.sx - 1) * .45; gcam.sy = 1 + (gcam.sy - 1) * .45;
    gcam.dx *= .5; gcam.dy *= .5;
    ctx.save(); applyCam(ctx, gcam, w, h, st);
    /* spotlight cone */
    const cone = ctx.createLinearGradient(0, 0, 0, st.y + st.height);
    cone.addColorStop(0, 'rgba(190,215,255,.16)'); cone.addColorStop(1, 'rgba(190,215,255,0)');
    ctx.fillStyle = cone;
    ctx.beginPath(); ctx.moveTo(w * .42, 0); ctx.lineTo(w * .58, 0);
    ctx.lineTo(w * .82, st.y + st.height * 1.05); ctx.lineTo(w * .18, st.y + st.height * 1.05);
    ctx.closePath(); ctx.fill();
    const cast = cast0;
    const items = cast.items;
    /* the slab holds the narrated protagonist, not elements[0] by habit */
    const hero = cast.hero || items[0]
      || { kind: 'circle', at: [50, 52], size: 40, tone: 'main' };
    const base = Math.min(st.width, st.height);
    const hx = w / 2;
    const hy = st.y + st.height * .52;
    /* size off the frame's short side, capped by stage height, so the slab
       fills the stage in landscape instead of shrinking to a thumbnail */
    const hsize = Math.min(st.u * Math.max(hero.size || 40, 44) / 100 * 1.1, st.height * .74, st.width * .8);
    const slabW = hsize * 1.22, slabH = hsize * 1.34;
    /* pedestal dish meets the slab's bottom edge (slab rests in the dish) */
    const floorY = hy + slabH * .52;
    /* caustic light pool on the floor */
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const g = ctx.createRadialGradient(hx, floorY + st.u * .02, 0, hx, floorY + st.u * .02, slabW * (.55 + i * .22));
      g.addColorStop(0, `rgba(${i ? '150,170,255' : '200,230,255'},${.2 - i * .05})`);
      g.addColorStop(1, 'rgba(150,170,255,0)');
      ctx.fillStyle = g;
      ctx.save(); ctx.translate(hx, floorY); ctx.scale(1, .24); ctx.translate(-hx, -floorY);
      ctx.beginPath(); ctx.arc(hx, floorY, slabW * (.55 + i * .22), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    /* wavy caustic filaments */
    ctx.strokeStyle = 'rgba(190,225,255,.35)'; ctx.lineWidth = Math.max(1, st.u * .003);
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      for (let x = hx - slabW * .52; x <= hx + slabW * .52; x += slabW / 24) {
        const y = floorY + st.u * .015 + i * st.u * .016 +
          Math.sin(x / st.u * 9 + t * 4 + i * 1.6) * st.u * .006;
        x === hx - slabW * .52 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    /* glass pedestal dish */
    ctx.save();
    ctx.fillStyle = 'rgba(170,200,240,.14)';
    ctx.beginPath(); ctx.ellipse(hx, floorY, slabW * .56, st.u * .042, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(210,235,255,.55)'; ctx.lineWidth = Math.max(1.2, st.u * .0035);
    ctx.beginPath(); ctx.ellipse(hx, floorY, slabW * .56, st.u * .042, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(hx, floorY + st.u * .028, slabW * .4, st.u * .032, 0, 0, Math.PI); ctx.stroke();
    ctx.restore();
    const phase = K.easeOut(K.clamp(rp / .55));
    const turn = Math.cos(t * Math.PI * 1.1) * .045; /* gentle, no aspect squash */
    /* reflection of the hero below the pedestal */
    ctx.save(); ctx.globalAlpha = .16 * phase;
    ctx.translate(hx, floorY * 2 + st.u * .05); ctx.scale(1 + turn, -.55); ctx.translate(-hx, -hy);
    K.element(ctx, hero.kind, hx, hy, hsize, hero.color || P[hero.tone] || P.main);
    ctx.restore();
    /* hero with chromatic refraction offsets, slow turntable squash */
    ctx.save(); ctx.globalAlpha = phase;
    ctx.translate(hx, hy - (1 - phase) * st.u * .04); ctx.scale(1 + turn, 1); ctx.translate(-hx, -hy);
    ctx.shadowColor = 'rgba(140,180,255,.75)'; ctx.shadowBlur = st.u * .05;
    K.element(ctx, hero.kind, hx - st.u * .0035, hy, hsize, '#5fd4ff', { alpha: .5 });
    K.element(ctx, hero.kind, hx + st.u * .0035, hy, hsize, '#c99aff', { alpha: .5 });
    ctx.shadowBlur = st.u * .03;
    const heroGrad = hero.color || P[hero.tone] || P.main;
    K.element(ctx, hero.kind, hx, hy, hsize, heroGrad, { alpha: .96 });
    /* glassy sheen clipped to a diagonal band over the hero */
    /* diagonal glass streak across the hero, soft-edged, no clip shape */
    ctx.save(); ctx.globalAlpha = .5;
    const sheenX = hx - hsize * .5 + ((t * .3) % 1.2) * hsize;
    const sheen = ctx.createLinearGradient(sheenX - hsize * .18, hy, sheenX + hsize * .18, hy);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(.5, 'rgba(255,255,255,.13)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(.5); ctx.translate(-hx, -hy);
    ctx.fillRect(sheenX - hsize * .18, hy - hsize * .7, hsize * .36, hsize * 1.4);
    ctx.restore(); ctx.restore();
    ctx.restore();
    /* the glass slab around the hero */
    ctx.save(); ctx.globalAlpha = phase;
    const sx = hx - slabW / 2, sy = hy - slabH / 2;
    const glass = ctx.createLinearGradient(sx, sy, sx + slabW, sy + slabH);
    glass.addColorStop(0, 'rgba(210,235,255,.16)'); glass.addColorStop(.45, 'rgba(210,235,255,.03)');
    glass.addColorStop(.75, 'rgba(190,170,255,.1)'); glass.addColorStop(1, 'rgba(210,235,255,.14)');
    ctx.fillStyle = glass; K.rounded(ctx, sx, sy, slabW, slabH, st.u * .045); ctx.fill();
    /* iridescent edge */
    const edge = ctx.createLinearGradient(sx, sy, sx + slabW, sy + slabH);
    edge.addColorStop(0, '#7fe7ff'); edge.addColorStop(.5, '#c99aff'); edge.addColorStop(1, '#5fd4ff');
    ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1.6, st.u * .0045);
    ctx.shadowColor = 'rgba(140,200,255,.8)'; ctx.shadowBlur = st.u * .02;
    K.rounded(ctx, sx, sy, slabW, slabH, st.u * .045); ctx.stroke();
    ctx.shadowBlur = 0;
    /* slab thickness: offset back edge */
    ctx.strokeStyle = 'rgba(190,225,255,.35)'; ctx.lineWidth = 1;
    K.rounded(ctx, sx + st.u * .014, sy - st.u * .014, slabW, slabH, st.u * .045); ctx.stroke();
    /* corner glints */
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (const [gx, gy] of [[sx + st.u * .03, sy + st.u * .03], [sx + slabW - st.u * .03, sy + slabH - st.u * .03]]) {
      ctx.beginPath(); ctx.arc(gx, gy, st.u * .006, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (hero.label && phase > .85) {
      ctx.save(); ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.font = `500 ${st.u * .028}px sans-serif`;
      ctx.fillText(hero.label, hx, hy + slabH / 2 - st.u * .035, st.u * .5);
      ctx.restore();
    }
    /* satellite elements in floating glass orbs */
    items.filter(e => e !== hero).forEach((item, i) => {
      const ph = K.easeOut(K.stagger(rp, i + 1, .15, .45));
      if (ph <= 0) return;
      /* satellites straddle the slab corners in their authored quadrant */
      const qx = item.at[0] >= 50 ? 1 : -1, qy = item.at[1] >= 50 ? 1 : -1;
      const size = Math.min(base * (item.size || 22) / 100 * (st.vertical ? .8 : 1.3) * .72, st.u * .2);
      const x = Math.max(size * .85, Math.min(hx + qx * (slabW * .5 + size * .55), w - size * .85));
      const y = Math.max(st.y + size * .4, Math.min(
        hy + qy * (slabH * .42 + size * .3) + Math.sin(t * 5 + i * 2.2) * st.u * .008,
        st.noteY - size * .95));
      ctx.save(); ctx.globalAlpha = ph;
      const orb = ctx.createRadialGradient(x - size * .25, y - size * .3, size * .08, x, y, size * .78);
      orb.addColorStop(0, 'rgba(235,248,255,.4)'); orb.addColorStop(.7, 'rgba(180,210,255,.1)'); orb.addColorStop(1, 'rgba(160,190,255,.22)');
      ctx.fillStyle = orb;
      ctx.beginPath(); ctx.arc(x, y, size * .78, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(210,235,255,.6)'; ctx.lineWidth = Math.max(1.2, st.u * .003);
      ctx.stroke();
      ctx.shadowColor = item.color || P[item.tone] || P.accent; ctx.shadowBlur = st.u * .025;
      K.element(ctx, item.kind, x, y, size * .92, item.color || P[item.tone] || P.accent);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.ellipse(x - size * .3, y - size * .38, size * .16, size * .08, -.7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (ph > .85 && item.label) K.elementLabel(ctx, x, y + size * .95, item.label, P.ink, st.u);
    });
    foreDepth(ctx, w, h, st, cast.setting, t);
    ctx.restore();
    K.vignette(ctx, w, h, .5);
    /* letterspaced thin title */
    ctx.save(); ctx.fillStyle = P.ink; ctx.textAlign = 'center';
    ctx.font = `300 ${st.u * .06}px sans-serif`;
    const spaced = String(scene.title || '').toUpperCase().split(' ')
      .map(word => word.split('').join('\u200a\u200a')).join('   ');
    ctx.fillText(spaced, w / 2, st.titleY, st.mw);
    ctx.restore();
    K.note(ctx, st, m.note, '#aebfd8', { align: 'center', weight: 500 });
  }});
})();
