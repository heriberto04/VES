/* Map explainer: stylized landmass, a route that draws itself
   through the places, pins and a compass. Geography illustrative. */
(() => {
  const P = { ink: '#2e2a22', main: '#e4572e', accent: '#d7263d', soft: '#7fb069', deep: '#5b4a3f',
              hero: '#f2d492', co: '#2a9dcc' };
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
  VES.registerStyle('lemo:map-explainer', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress; reveals are cue-aware
       and spread to 85% of the beat, t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* sea */
    const sea = ctx.createLinearGradient(0, 0, w, h);
    sea.addColorStop(0, '#174a58'); sea.addColorStop(1, '#0f3542');
    ctx.fillStyle = sea; ctx.fillRect(0, 0, w, h);
    const rand = K.rng(43);
    ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x0 = rand() * w, y = rand() * h, len = st.u * (.03 + rand() * .05);
      /* idle sea: wave marks drift and breathe deterministically in t */
      const x = x0 + Math.sin(t * .8 + i * 1.7) * st.u * .008;
      ctx.strokeStyle = `rgba(255,255,255,${.28 + .18 * (.5 + .5 * Math.sin(t * 1.3 + i * 2.3))})`;
      ctx.beginPath(); ctx.arc(x, y + Math.cos(t * .6 + i) * st.u * .004,
        len, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    }
    const casted = castItems(scene, m.elements);
    casted.items.forEach(e => { if (e.hero) e.tone = 'hero'; if (e.cohero) e.tone = 'co'; });
    /* one camera, one world: wide = region, close-up = dive to the
       narrated place; title, compass, scale bar and note stay put */
    const cam = shotCam(scene, bp, t);
    ctx.save();
    applyShot(ctx, cam, st.x + st.width / 2, st.y + st.height / 2, st.u);
    /* landmass: one big irregular island filling the stage */
    let lw = st.width + st.u * .08, lh = st.height + st.u * .08;
    if (lw / lh > 1.5) lw = lh * 1.5;
    if (lh / lw > 1.22) lh = lw * 1.22;
    const lx = st.x + st.width / 2 - lw / 2, ly = st.y + st.height / 2 - lh / 2;
    const coast = [];
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      const rr = .86 + K.hash(i * 7.3) * .22;
      coast.push([lx + lw / 2 + Math.cos(a) * lw / 2 * rr,
                  ly + lh / 2 + Math.sin(a) * lh / 2 * rr]);
    }
    const landPath = scale => {
      ctx.beginPath();
      const pts = coast.map(([x, y]) => [
        lx + lw / 2 + (x - lx - lw / 2) * scale,
        ly + lh / 2 + (y - ly - lh / 2) * scale]);
      pts.forEach(([x, y], i) => {
        const [nx, ny] = pts[(i + 1) % pts.length];
        const mxp = (x + nx) / 2, myp = (y + ny) / 2;
        if (i === 0) ctx.moveTo(mxp, myp);
        else {
          const [px2, py2] = pts[i - 1];
          ctx.quadraticCurveTo(px2, py2, (px2 + x) / 2, (py2 + y) / 2);
        }
        if (i === pts.length - 1) ctx.quadraticCurveTo(x, y, mxp, myp);
      });
      ctx.closePath();
    };
    ctx.fillStyle = '#c9b183'; landPath(1.04); ctx.fill();
    ctx.fillStyle = '#d9c08a'; landPath(1); ctx.fill();
    ctx.strokeStyle = 'rgba(91,74,63,.55)'; ctx.lineWidth = 2; ctx.stroke();
    /* contour rings + forest speckle */
    ctx.save(); landPath(1); ctx.clip();
    ctx.strokeStyle = 'rgba(91,74,63,.22)'; ctx.lineWidth = 1.3;
    for (let i = 1; i <= 3; i++) { landPath(1 - i * .16); ctx.stroke(); }
    ctx.fillStyle = 'rgba(96,128,72,.45)';
    for (let i = 0; i < 130; i++) {
      const x = lx + rand() * lw, y = ly + rand() * lh;
      ctx.beginPath(); ctx.arc(x, y, st.u * .008 + rand() * st.u * .01, 0, Math.PI * 2); ctx.fill();
    }
    /* river */
    ctx.strokeStyle = 'rgba(90,150,190,.85)'; ctx.lineWidth = st.u * .016;
    ctx.beginPath();
    ctx.moveTo(lx + lw * .1, ly);
    ctx.bezierCurveTo(lx + lw * .26, ly + lh * .35, lx + lw * .16, ly + lh * .6, lx + lw * .34, ly + lh);
    ctx.stroke();
    /* river current: pale dashes flow downstream for the whole beat */
    ctx.strokeStyle = 'rgba(230,245,255,.75)'; ctx.lineWidth = st.u * .006;
    ctx.setLineDash([st.u * .03, st.u * .026]);
    ctx.lineDashOffset = -t * st.u * .07;
    ctx.beginPath();
    ctx.moveTo(lx + lw * .1, ly);
    ctx.bezierCurveTo(lx + lw * .26, ly + lh * .35, lx + lw * .16, ly + lh * .6, lx + lw * .34, ly + lh);
    ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    /* route through the places, drawing itself */
    const items = casted.items;
    const pts = items.map(item => [
      st.x + item.at[0] / 100 * st.width,
      st.y + item.at[1] / 100 * st.height]);
    const base0 = Math.min(st.width, st.height) * (st.vertical ? .98 : 1.42);
    const KIND = {pin:1.02, mountain:.9, flag:1.05};
    const FOOT = {pin:.5, mountain:.425, flag:.5, house:.45, tree:.5, building:.5, castle:.475, person:.5, bridge:.5, island:.475, volcano:.45};
    const sizeOf = item => base0 * (item.size || 26) / 100 * .92 * (KIND[item.kind] || 1);
    const routePts = items.map((item, i) => [
      pts[i][0] + (item.kind === 'flag' ? -sizeOf(item) * .36 : 0),
      pts[i][1] + sizeOf(item) * (FOOT[item.kind] == null ? .45 : FOOT[item.kind])]);
    if (pts.length > 1) {
      const curve = [];
      for (let i = 0; i < routePts.length - 1; i++) {
        const [x1, y1] = routePts[i], [x2, y2] = routePts[i + 1];
        const mxp = (x1 + x2) / 2, myp = (y1 + y2) / 2
          - Math.hypot(x2 - x1, y2 - y1) * .16;
        for (let sIdx = 0; sIdx <= 20; sIdx++) {
          const f = sIdx / 20;
          curve.push([
            (1 - f) * (1 - f) * x1 + 2 * (1 - f) * f * mxp + f * f * x2,
            (1 - f) * (1 - f) * y1 + 2 * (1 - f) * f * myp + f * f * y2]);
        }
      }
      /* route reveal spreads to 85% of the beat; after that its dashes
         keep marching and glow dots keep travelling the drawn route */
      const drawn = Math.floor(curve.length *
        K.easeInOut(K.cuePhase(bp, .03, .82)));
      ctx.save(); ctx.shadowColor = '#ffb300'; ctx.shadowBlur = st.u * .03;
      ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = st.u * .02; ctx.lineCap = 'round';
      ctx.setLineDash([st.u * .028, st.u * .022]);
      ctx.lineDashOffset = -t * st.u * .055;
      ctx.beginPath();
      curve.slice(0, Math.max(drawn, 1)).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.stroke();
      ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .011;
      ctx.beginPath();
      curve.slice(0, Math.max(drawn, 1)).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.stroke();
      ctx.restore();
      ctx.setLineDash([]);
      if (drawn > 1) {
        for (let d = 0; d < 3; d++) {
          const f = (t * .14 + d / 3) % 1;
          const idx = Math.min(drawn - 1, Math.floor(f * drawn));
          const [gx, gy] = curve[idx];
          const halo = ctx.createRadialGradient(gx, gy, 0, gx, gy, st.u * .045);
          halo.addColorStop(0, 'rgba(255,179,0,.85)');
          halo.addColorStop(1, 'rgba(255,179,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath(); ctx.arc(gx, gy, st.u * .045, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff8ea';
          ctx.beginPath(); ctx.arc(gx, gy, st.u * .011, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = P.accent; ctx.lineWidth = 2; ctx.stroke();
        }
      }
      if (drawn > 0 && drawn < curve.length) {
        const tip = curve[drawn - 1];
        const pr = st.u * (.018 + .005 * Math.sin(t * 5));
        ctx.fillStyle = P.accent;
        ctx.beginPath(); ctx.arc(tip[0], tip[1], pr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(tip[0], tip[1], st.u * .008, 0, Math.PI * 2); ctx.fill();
      }
    }
    /* places with pins: cue-aware reveals spread to 85%, then each
       place bobs gently and rings out a pin pulse in sequence */
    items.forEach((item, i) => {
      const cue = K.resolveCue(item, i, m);
      const raw = cue != null ? K.cuePhase(bp, cue, .16)
        : K.spreadStagger(bp, i, items.length);
      const phase = K.easeOut(raw);
      if (phase <= 0) return;
      const [x, y] = pts[i];
      const size = sizeOf(item);
      const bob = Math.sin(t * 1.7 + i * 2.1) * st.u * .005 * phase;
      const ring = (t * .5 + i / Math.max(1, items.length)) % 1;
      ctx.save();
      ctx.globalAlpha = .5 * (1 - ring) * phase;
      ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .005;
      ctx.beginPath();
      ctx.ellipse(x, y + size * .48, size * (.3 + ring * .45),
        size * (.08 + ring * .12), 0, 0, Math.PI * 2);
      ctx.stroke(); ctx.restore();
      ctx.save(); ctx.globalAlpha = .25 * phase; ctx.fillStyle = '#3d4a2a';
      ctx.beginPath(); ctx.ellipse(x + size * .1, y + size * .48, size * .42, size * .1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      const drop = (1 - K.easeInOut(phase)) * st.u * .1;
      K.element(ctx, item.kind, x, y - drop + bob, size, P[item.tone] || P.main,
        { alpha: phase, outline: 'rgba(255,248,234,.9)', outlineWidth: .07 });
      /* numbered stop badge, breathing with its place */
      ctx.fillStyle = P.accent;
      const badgeX = x + size * (item.kind === 'mountain' ? -.44 : .44),
        badgeY = y - drop + bob - size * .46;
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, st.u * .026 * (1 + .08 * Math.sin(t * 2.4 + i * 2)),
        0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff8ea'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `800 ${st.u * .028}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), badgeX, badgeY + st.u * .01);
      ctx.textAlign = 'left';
      const labelP = K.easeOut(K.cuePhase(bp,
        (cue != null ? cue : K.slotStart(i, items.length)) + .06, .12));
      if (labelP > 0 && item.label) {
        ctx.save(); ctx.globalAlpha = labelP;
        ctx.font = `700 ${st.u * .028}px Georgia,serif`;
        const tw = ctx.measureText(item.label).width;
        const lx2 = Math.max(st.x, Math.min(x - tw / 2 - st.u * .015, st.x + st.width - tw - st.u * .03));
        ctx.fillStyle = 'rgba(255,248,234,.92)';
        const pillY = y + size * (FOOT[item.kind] == null ? .45 : FOOT[item.kind]) + st.u * .032;
        ctx.strokeStyle = 'rgba(46,42,34,.6)'; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(routePts[i][0], routePts[i][1]);
        ctx.lineTo(lx2 + tw / 2 + st.u * .015, pillY); ctx.stroke();
        K.rounded(ctx, lx2, pillY, tw + st.u * .03, st.u * .045, st.u * .01); ctx.fill();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(item.label, lx2 + tw / 2 + st.u * .015, pillY + st.u * .032);
        ctx.textAlign = 'left';
        ctx.restore();
      }
    });
    ctx.restore(); /* camera drift */
    K.title(ctx, st, scene.title, '#f5ecd7', { weight: 800, size: .05, font: 'Georgia,serif' });
    /* compass rose */
    const cx = w - st.mx * .62, cy = st.y + st.u * .075;
    ctx.save(); ctx.translate(cx, cy); /* a compass does not wobble */
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = i % 2 ? 'rgba(46,42,34,.55)' : P.ink;
      ctx.beginPath(); ctx.moveTo(0, -st.u * .05);
      ctx.lineTo(st.u * .013, 0); ctx.lineTo(-st.u * .013, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#f5ecd7'; ctx.font = `800 ${st.u * .024}px Georgia,serif`; ctx.textAlign = 'center';
    ctx.fillText('N', cx, cy - st.u * .062); ctx.textAlign = 'left';
    /* scale bar */
    const sbY = st.noteY - st.u * .055;
    ctx.fillStyle = 'rgba(15,53,66,.72)';
    K.rounded(ctx, st.mx - st.u * .02, sbY - st.u * .018, st.u * .62, st.u * .052, st.u * .01);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#fff8ea' : P.ink;
      ctx.fillRect(st.mx + i * st.u * .06, sbY, st.u * .06, st.u * .014);
    }
    ctx.strokeStyle = P.ink; ctx.lineWidth = 1.2;
    ctx.strokeRect(st.mx, sbY, st.u * .24, st.u * .014);
    ctx.fillStyle = '#f5ecd7'; ctx.font = `600 ${st.u * .019}px Georgia,serif`;
    ctx.fillText('ILLUSTRATIVE GEOGRAPHY', st.mx + st.u * .27, sbY + st.u * .014);
    K.note(ctx, st, m.note, '#f5ecd7', { font: 'Georgia,serif', size: .031 });
  }});
})();
