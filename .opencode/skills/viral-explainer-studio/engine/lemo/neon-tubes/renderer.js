/* Neon tubes: hollow glowing tube outlines on a dark sign panel over a
   brick wall, one tube flickering, reflections on wet ground. */
(() => {
  'use strict';
  const P = { main: '#4dd8ff', accent: '#ff5d8f', soft: '#ffe14d', ink: '#eaf6ff' };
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
  VES.registerStyle('lemo:neon-tubes', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* dark wall with brick courses */
    const wall = ctx.createRadialGradient(w / 2, h * .42, st.u * .1, w / 2, h * .5, Math.max(w, h) * .8);
    wall.addColorStop(0, '#2a2430'); wall.addColorStop(1, '#0d0b12');
    ctx.fillStyle = wall; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = Math.max(1, st.u * .003);
    const bh = st.u * .055, bw = st.u * .16;
    for (let y = 0, row = 0; y < h; y += bh, row++) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      for (let x = (row % 2) * bw / 2; x < w; x += bw) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + bh); ctx.stroke();
      }
    }
    ctx.restore();
    const casted = castItems(scene, m.elements);
    const cam = shotCam(scene, bp, t);
    ctx.save();
    applyShot(ctx, cam, w / 2, h * .46, st.u);
    /* sign panel */
    const panel = { x: st.mx * .7, y: st.y - st.u * .03, w: w - st.mx * 1.4, h: st.height + st.u * (st.vertical ? .16 : .07) };
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = st.u * .05; ctx.shadowOffsetY = st.u * .02;
    ctx.fillStyle = '#11141d'; K.rounded(ctx, panel.x, panel.y, panel.w, panel.h, st.u * .02); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(140,170,220,.22)'; ctx.lineWidth = 1;
    K.rounded(ctx, panel.x, panel.y, panel.w, panel.h, st.u * .02); ctx.stroke();
    /* mounting screws */
    ctx.fillStyle = '#3a4152';
    for (const [fx, fy] of [[.03, .06], [.97, .06], [.03, .94], [.97, .94]]) {
      ctx.beginPath(); ctx.arc(panel.x + panel.w * fx, panel.y + panel.h * fy, st.u * .008, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    const groundY = panel.y + panel.h + st.u * .045;
    /* wet asphalt below the sign: dark plane, kerb line, puddles */
    ctx.save();
    const asphalt = ctx.createLinearGradient(0, groundY, 0, h);
    asphalt.addColorStop(0, '#17141f'); asphalt.addColorStop(1, '#0a0910');
    ctx.fillStyle = asphalt; ctx.fillRect(0, groundY, w, h - groundY);
    ctx.fillStyle = 'rgba(200,190,220,.16)'; ctx.fillRect(0, groundY, w, 2);
    const pud = K.rng(17);
    for (let i = 0; i < 7; i++) {
      const px2 = pud() * w, py2 = groundY + st.u * (.05 + pud() * .16);
      ctx.fillStyle = 'rgba(90,110,160,.08)';
      ctx.beginPath(); ctx.ellipse(px2, py2, st.u * (.06 + pud() * .1), st.u * .014, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.18 : 1.85);
    const items = casted.items;
    const placed = items.map(item => {
      const size = Math.min(base * (item.size || 26) / 100, st.u * .4);
      return { item, size,
        x: panel.x + item.at[0] / 100 * panel.w,
        y: panel.y + item.at[1] / 100 * panel.h };
    });
    for (let iter = 0; iter < 40; iter++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i], b = placed[j];
        let dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
        const min = (a.size + b.size) * .56;
        if (dist < min) {
          if (dist < .001) { dx = 1; dy = 0; dist = 1; }
          const push = (min - dist) / 2, ux = dx / dist, uy = dy / dist;
          a.x -= ux * push; b.x += ux * push; a.y -= uy * push; b.y += uy * push;
          moved = true;
        }
      }
      for (const q of placed) {
        q.x = Math.max(panel.x + q.size * .55, Math.min(panel.x + panel.w - q.size * .55, q.x));
        q.y = Math.max(panel.y + q.size * .58, Math.min(panel.y + panel.h - q.size * .62, q.y));
      }
      if (!moved) break;
    }
    /* one bent tube: saturated rim, thin white-hot core line just inside,
       dark bore. The bore is always opaque, so a flickering tube dims to
       milky glass outline instead of collapsing into a filled blob. */
    const tube = (item, x, y, size, lit, flip) => {
      const color = P[item.tone] || P.main;
      ctx.save();
      if (flip) { ctx.translate(0, groundY * 1.42); ctx.scale(1, -.42); }
      if (lit > .04) {
        ctx.shadowColor = color; ctx.shadowBlur = st.u * .04 * lit;
        K.element(ctx, item.kind, x, y, size, color, { alpha: Math.min(1, lit) });
        ctx.shadowBlur = st.u * .016 * lit;
        K.element(ctx, item.kind, x, y, size * .985, color, { alpha: Math.min(1, lit) });
      }
      /* milky unlit glass, visible whenever the gas is off */
      if (lit < .96) {
        ctx.shadowBlur = 0;
        K.element(ctx, item.kind, x, y, size, '#cfc8b8', { alpha: (1 - lit) * .55 });
      }
      ctx.shadowBlur = 0;
      K.element(ctx, item.kind, x, y, size * .865, flip ? '#12101a' : '#11141d', { alpha: 1 });
      if (lit > .04) {
        K.element(ctx, item.kind, x, y, size * .925, '#ffffff', { alpha: lit * .5 });
        K.element(ctx, item.kind, x, y, size * .885, flip ? '#12101a' : '#11141d', { alpha: 1 });
      }
      ctx.restore();
    };
    /* continuous idle: a glow pulse travels tube to tube (flowPulse keys
       off seconds), so the sign keeps breathing after the last reveal —
       amplitude is deliberately visible, not a sub-threshold flicker */
    const litAt = (i, phase) => {
      const glow = phase * (.78 + .42 * K.flowPulse(t, i, Math.max(placed.length, 1)));
      if (i !== 1) return glow;
      /* strike/flicker on top of the travelling glow */
      const buzz = K.hash(Math.floor(t * 14) + 7);
      return glow * (buzz < .16 ? .08 : .92 + .08 * Math.sin(t * 47));
    };
    /* reflections clipped to the wet ground, smeared and dim */
    ctx.save();
    /* reflections live in the wet band under the sign and fade out:
       unclipped, portrait mirrored the tubes deep into the caption
       zone where they floated on black */
    ctx.beginPath();
    ctx.rect(0, groundY, w, Math.min(h - groundY, st.u * .42)); ctx.clip();
    placed.forEach((q, i) => {
      const phase = K.easeOut(K.spreadStagger(bp, i, placed.length, { end: .85 }));
      if (phase <= 0) return;
      ctx.save(); ctx.globalAlpha = .2;
      tube(q.item, q.x, q.y, q.size, litAt(i, phase) * .34, true);
      ctx.restore();
      /* vertical smear streaks under each tube, shimmering on wet ground:
         width, alpha and sideways drift all move with t */
      ctx.save();
      ctx.fillStyle = P[q.item.tone] || P.main;
      for (let sIdx = 0; sIdx < 5; sIdx++) {
        const shim = .5 + .5 * Math.sin(t * 2.7 + i * 2.1 + sIdx * 1.35);
        ctx.globalAlpha = Math.max(.015, .035 + .085 * shim - sIdx * .011) * phase;
        const sw = q.size * (.66 - sIdx * .11) * (.82 + .34 * shim);
        const drift = Math.sin(t * 1.9 + i + sIdx * .9) * st.u * .009;
        ctx.fillRect(q.x - sw / 2 + drift, groundY + st.u * (.02 + sIdx * .026), sw, st.u * .007);
      }
      ctx.restore();
    });
    ctx.restore();
    /* the tubes themselves, on support wires with insulator dots */
    placed.forEach((q, i) => {
      const { item, x, y, size } = q;
      const phase = K.easeOut(K.spreadStagger(bp, i, placed.length, { end: .85 }));
      if (phase <= 0) return;
      ctx.save(); ctx.strokeStyle = 'rgba(160,175,200,.4)'; ctx.lineWidth = Math.max(1, st.u * .003);
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + dir * size * .2, y - size * .58);
        ctx.lineTo(x + dir * size * .17, y - size * .4); ctx.stroke();
        ctx.fillStyle = 'rgba(200,210,230,.75)';
        ctx.beginPath(); ctx.arc(x + dir * size * .17, y - size * .4, st.u * .006, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      /* travelling halo behind the tube, in step with its glow pulse */
      ctx.save();
      const pulse = K.flowPulse(t, i, Math.max(placed.length, 1));
      const halo = ctx.createRadialGradient(x, y, size * .1, x, y, size * .92);
      halo.addColorStop(0, P[item.tone] || P.main);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = .17 * pulse * phase;
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(x, y, size * .92, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      tube(item, x, y, size, litAt(i, phase), false);
      if (phase > .85 && item.label) {
        ctx.save(); ctx.textAlign = 'center';
        ctx.shadowColor = P[item.tone] || P.main; ctx.shadowBlur = st.u * .022;
        ctx.fillStyle = '#ffffff';
        ctx.font = `600 ${st.u * .034}px Georgia, serif`;
        ctx.fillText(item.label, x, Math.min(y + size * .64, panel.y + panel.h - st.u * .035), st.u * .46);
        ctx.restore();
      }
    });
    /* power cable drooping from the panel */
    ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.lineWidth = Math.max(2, st.u * .006); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(panel.x + panel.w * .86, panel.y + panel.h);
    ctx.quadraticCurveTo(panel.x + panel.w * .9, groundY + st.u * .07, panel.x + panel.w * .8, groundY + st.u * .075);
    ctx.stroke();
    /* transformer box sitting on the asphalt where the cable lands */
    ctx.fillStyle = '#1d1a26';
    ctx.fillRect(panel.x + panel.w * .8 - st.u * .045, groundY + st.u * .055, st.u * .09, st.u * .062);
    ctx.strokeStyle = 'rgba(180,190,220,.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(panel.x + panel.w * .8 - st.u * .045, groundY + st.u * .055, st.u * .09, st.u * .062);
    ctx.fillStyle = '#ffb547';
    ctx.globalAlpha = .55 + .45 * Math.sin(t * 3.1);
    ctx.beginPath(); ctx.arc(panel.x + panel.w * .8, groundY + st.u * .078,
      st.u * (.006 + .002 * K.flowPulse(t, 0, 1)), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
    /* note painted on the panel, inside the camera */
    if (m.note) {
      ctx.save();
      ctx.font = `600 ${st.u * .03}px sans-serif`;
      const tw = ctx.measureText(m.note).width;
      const ny = panel.y + panel.h - st.u * .032;
      ctx.fillStyle = 'rgba(8,7,14,.78)';
      ctx.fillRect(panel.x + panel.w * .36, ny - st.u * .036, tw + st.u * .04, st.u * .052);
      ctx.shadowColor = P.main; ctx.shadowBlur = st.u * .014;
      ctx.fillStyle = '#bfe9ff'; ctx.textAlign = 'left';
      ctx.fillText(m.note, panel.x + panel.w * .36 + st.u * .02, ny, panel.w * .6);
      ctx.restore();
    }
    ctx.restore();
    K.vignette(ctx, w, h, .45);
    ctx.save(); ctx.shadowColor = P.accent; ctx.shadowBlur = st.u * .03;
    K.title(ctx, st, scene.title, '#fff0f6', { weight: 700 });
    ctx.restore();
  }});
})();
