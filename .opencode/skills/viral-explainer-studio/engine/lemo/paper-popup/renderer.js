/* Paper pop-up book: a hardcover book on a warm desk. Every scene is a
   new spread — its own dominant hue family, backdrop, set dressing and
   folio — reached by a curling page turn that folds the old pieces down
   and pops the new ones up back to front. Cut-paper cards carry a thick
   off-white border and a grey cardboard edge, stand on paper tabs with
   V-fold struts, and cast cut-out-shaped shadows on the ground page.
   A macro camera pushes/pans/pulls per spread with desk parallax. */
(() => {
  'use strict';
  const INK = '#4a2f22';
  /* one dominant hue family per spread, so a page turn is a colour change */
  const SPREADS = [
    { name: 'meadow', sky: ['#bfe3d8', '#fdf3d0'], hillFar: '#a8d08d', hillNear: '#7fb069',
      ground: '#8fbf74', cover: '#2e6f5e', banner: '#c0392b', path: '#ecd9a8',
      water: '#7fc8e8', cloud: '#ffffff', dress: 'flowers' },
    { name: 'dusk', sky: ['#cdb4e4', '#f6d9c8'], hillFar: '#9a86c8', hillNear: '#6f5aa8',
      ground: '#7d68b4', cover: '#4a3572', banner: '#e4572e', path: '#e8d3ae',
      water: '#8fb8dd', cloud: '#fdf0f4', dress: 'stars' },
    { name: 'desert', sky: ['#f7d9a0', '#fdf0d2'], hillFar: '#e0aa6e', hillNear: '#c97e46',
      ground: '#dda15e', cover: '#8a4b2a', banner: '#1f6f6b', path: '#f2e2ba',
      water: '#3fa8a0', cloud: '#fff8e6', dress: 'dunes' },
    { name: 'sea', sky: ['#a8d8e8', '#e8f4e2'], hillFar: '#6fb3a8', hillNear: '#3f8a7d',
      ground: '#5aa894', cover: '#1d4e63', banner: '#e4572e', path: '#eee0b8',
      water: '#2e7fb8', cloud: '#ffffff', dress: 'waves' },
    { name: 'night', sky: ['#2c3a6e', '#5a6aa8'], hillFar: '#46548c', hillNear: '#323f6e',
      ground: '#3d4a7d', cover: '#1c2447', banner: '#e8b64c', path: '#cbbd96',
      water: '#5a8fc8', cloud: '#e8ecf8', dress: 'stars' },
    { name: 'market', sky: ['#f6c8d8', '#fdf0dc'], hillFar: '#b8d8b0', hillNear: '#7fb894',
      ground: '#93c49a', cover: '#a83a5e', banner: '#2e6f8e', path: '#f0deb4',
      water: '#7fc8d8', cloud: '#fff6f8', dress: 'bunting' },
  ];
  const P = { main: '#e4572e', accent: '#3f9d4e', soft: '#ffb703', deep: '#5b3a29' };
  const SKY = ['sun', 'moon', 'cloud', 'star', 'planet', 'bird', 'plane', 'rocket'];

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0);
  }
  /* Which spread a scene lives on. Authored lemo.page/spread wins;
     otherwise the scene's own title/note/elements pick the family, so
     consecutive scenes never sit on the same page by default. */
  function spreadOf(scene) {
    const m = scene.lemo || {};
    const authored = m.page != null ? m.page : m.spread;
    const seed = hashStr([scene.title || '', m.note || '',
      (m.elements || []).map(e => e.kind).join(',')].join('|'));
    const idx = authored != null && isFinite(authored)
      ? ((Math.round(authored) % SPREADS.length) + SPREADS.length) % SPREADS.length
      : seed % SPREADS.length;
    return { idx, seed, pal: SPREADS[idx],
             folio: authored != null && isFinite(authored)
               ? Math.abs(Math.round(authored)) * 2 + 2
               : (seed % 38) * 2 + 2 };
  }

  VES.registerStyle('lemo:paper-popup', { draw(ctx, w, h, scene, t, progress) {
    const dur = Math.max(1, scene.durationSec || 5);
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / dur))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const vertical = st.vertical, u = st.u;
    const cur = spreadOf(scene);
    const prevScene = window.__PREV_SCENE__;
    const prev = prevScene && prevScene.visualStyle === 'lemo:paper-popup'
      ? spreadOf(prevScene) : null;
    /* a turn must land on a different-looking page even on a hash clash */
    if (prev && prev.idx === cur.idx) {
      cur.idx = (cur.idx + 1) % SPREADS.length;
      cur.pal = SPREADS[cur.idx];
    }
    if (prev) cur.folio = prev.folio + 2;
    /* page-turn window at the head of the beat */
    const turnSec = prev ? Math.min(1.15, dur * .24) : 0;
    const turn = prev ? K.clamp(t / turnSec) : 1;
    const turnFrac = prev ? turnSec / dur : 0;
    const opening = prev ? 1 : K.clamp(bp / .16); /* first spread: book opens */

    /* ---- geometry: book sits in the caption-safe stage, desk around it */
    const book = vertical
      ? { x: w * .035, y: h * .028, w: w * .93, h: h * .655 }
      : { x: w * .04, y: h * .03, w: w * .92, h: h * .755 };
    const page = { x: book.x + u * .018, y: book.y + u * .016,
                   w: book.w - u * .036, h: book.h - u * .032 };
    const foldY = page.y + page.h * .66;      /* backdrop meets ground page */
    const inner = { x: page.x + page.w * .055, y: page.y + page.h * .13,
                    width: page.w * .89, height: page.h * .62 };

    /* ---- macro camera: move vocabulary keyed by the spread seed */
    const move = cur.seed % 4; /* 0 push-in, 1 pan, 2 pull-up, 3 crane-down */
    const heroItem = (m.elements || []).find(e =>
      ['castle', 'house', 'building', 'boat', 'person'].includes(e.kind)) ||
      (m.elements || [])[0];
    const heroX = heroItem ? inner.x + heroItem.at[0] / 100 * inner.width : w / 2;
    const ease = K.easeInOut(bp);
    let camScale = 1, camX = 0, camY = 0;
    if (move === 0) { camScale = 1 + ease * .085; camX = (w / 2 - heroX) * ease * .55; }
    else if (move === 1) { camScale = 1.045; camX = (ease - .5) * u * .07 * (cur.seed % 8 < 4 ? 1 : -1); }
    else if (move === 2) { camScale = 1.09 - ease * .09; camY = (ease - .5) * u * .03; }
    else { camScale = 1.02 + ease * .04; camY = (ease - .5) * -u * .055; }
    camX += Math.sin(t * .5) * u * .0022;      /* handheld breathing */
    camY += Math.cos(t * .43) * u * .0018;
    const applyCam = (parallax) => {
      ctx.translate(w / 2 + camX * parallax, book.y + book.h * .46 + camY * parallax);
      const s = 1 + (camScale - 1) * parallax;
      ctx.scale(s, s);
      ctx.translate(-w / 2, -(book.y + book.h * .46));
    };

    /* ---- the real desk: warm wood, lamp glow, soft foreground props */
    const desk = ctx.createLinearGradient(0, 0, 0, h);
    desk.addColorStop(0, '#b98d5f'); desk.addColorStop(.55, '#c9a87c');
    desk.addColorStop(1, '#a87c50');
    ctx.fillStyle = desk; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.globalAlpha = .16; ctx.strokeStyle = '#7a5636'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 18)
        ctx.lineTo(x, h * (i + .5) / 9 + Math.sin(x / w * 4 + i * 2.2) * u * .012);
      ctx.stroke();
    }
    ctx.restore();
    const lamp = ctx.createRadialGradient(w * .78, h * .06, 0, w * .78, h * .06, Math.max(w, h) * .85);
    lamp.addColorStop(0, 'rgba(255,224,160,.4)'); lamp.addColorStop(1, 'rgba(255,224,160,0)');
    ctx.fillStyle = lamp; ctx.fillRect(0, 0, w, h);

    /* ---- one spread, parameterised so the turn can fold the old one */
    function drawSpread(sc, info, opts) {
      const pal = info.pal, mm = sc.lemo || {};
      const fold = opts.fold;              /* 1 = standing, 0 = folded flat */
      const popGate = opts.popGate;        /* beat frac before pieces may pop */
      ctx.save();
      if (opts.clipLeft != null) {
        ctx.beginPath();
        ctx.rect(-u * .06, book.y - u * .06, opts.clipLeft + u * .06, book.h + u * .12);
        ctx.clip();
      }
      /* cloth cover + page block */
      ctx.save();
      ctx.shadowColor = 'rgba(60,38,16,.5)'; ctx.shadowBlur = u * .045;
      ctx.shadowOffsetY = u * .02;
      ctx.fillStyle = pal.cover;
      K.rounded(ctx, book.x, book.y, book.w, book.h, u * .022); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,226,160,.55)'; ctx.lineWidth = Math.max(1.2, u * .003);
      K.rounded(ctx, book.x + u * .008, book.y + u * .008, book.w - u * .016,
        book.h - u * .016, u * .018); ctx.stroke();
      /* page-block edge lines on the fore-edge */
      ctx.save(); ctx.strokeStyle = 'rgba(120,90,50,.5)'; ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(page.x + page.w + i * 1.6, page.y + u * .01);
        ctx.lineTo(page.x + page.w + i * 1.6, page.y + page.h - u * .01);
        ctx.stroke();
      }
      ctx.restore();
      /* the open pages */
      ctx.save();
      K.rounded(ctx, page.x, page.y, page.w, page.h, u * .014); ctx.clip();
      ctx.fillStyle = '#fdf6e3'; ctx.fillRect(page.x, page.y, page.w, page.h);
      /* backdrop board standing up (sky), hinged at the fold */
      const rise = opts.rise; /* book-opening: board swings up */
      ctx.save();
      ctx.translate(0, foldY); ctx.scale(1, Math.max(.04, rise)); ctx.translate(0, -foldY);
      const sky = ctx.createLinearGradient(0, page.y, 0, foldY);
      sky.addColorStop(0, pal.sky[0]); sky.addColorStop(1, pal.sky[1]);
      ctx.fillStyle = sky; ctx.fillRect(page.x, page.y, page.w, foldY - page.y);
      /* backdrop top edge: scalloped paper trim, variant by seed */
      if (info.seed % 3 === 1) {
        ctx.fillStyle = pal.banner;
        for (let x = page.x; x < page.x + page.w; x += u * .075) {
          ctx.beginPath();
          ctx.arc(x + u * .037, page.y + u * .004, u * .037, 0, Math.PI);
          ctx.fill();
        }
      }
      /* set dressing on the backdrop */
      const rand = K.rng(info.seed % 997 + 11);
      if (pal.dress === 'stars') {
        ctx.fillStyle = 'rgba(255,246,214,.9)';
        for (let i = 0; i < 46; i++) {
          ctx.globalAlpha = .35 + .6 * Math.abs(Math.sin(t * 3 + i * 1.7));
          const sx = page.x + rand() * page.w, sy = page.y + rand() * (foldY - page.y) * .8;
          ctx.fillRect(sx, sy, 2.4, 2.4);
        }
        ctx.globalAlpha = 1;
      } else if (pal.dress === 'bunting') {
        for (let row = 0; row < 2; row++) {
          const y0 = page.y + page.h * (.05 + row * .09);
          ctx.strokeStyle = 'rgba(74,47,34,.55)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(page.x, y0);
          ctx.quadraticCurveTo(w / 2, y0 + u * .07, page.x + page.w, y0); ctx.stroke();
          const cols = ['#e4572e', '#ffb703', '#3f9d4e', '#2e6f8e', '#e88ca0'];
          for (let i = 0; i < 12; i++) {
            const fx = (i + .5) / 12;
            const fy = y0 + Math.sin(fx * Math.PI) * u * .035;
            ctx.fillStyle = cols[(i + row * 2) % cols.length];
            ctx.beginPath();
            ctx.moveTo(page.x + page.w * fx - u * .02, fy);
            ctx.lineTo(page.x + page.w * fx + u * .02, fy);
            ctx.lineTo(page.x + page.w * fx, fy + u * .045);
            ctx.closePath(); ctx.fill();
          }
        }
      }
      /* paper clouds, positions from the spread seed */
      const cloud = (x, y, s) => {
        ctx.save(); ctx.translate(x, y);
        ctx.fillStyle = pal.cloud; ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.6, u * .004); ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-s * .72, s * .34);
        ctx.arc(-s * .42, s * .12, s * .3, Math.PI * .85, Math.PI * 1.75);
        ctx.arc(-s * .02, -s * .14, s * .4, Math.PI * 1.05, Math.PI * 2.02);
        ctx.arc(s * .44, s * .08, s * .28, Math.PI * 1.35, Math.PI * .45);
        ctx.lineTo(s * .72, s * .34);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      };
      const crand = K.rng(info.seed % 613 + 7);
      for (let i = 0; i < 3; i++)
        cloud(page.x + page.w * (.16 + i * .34 + (crand() - .5) * .12) +
            Math.sin(t * 1.6 + i * 2) * u * .007,
          page.y + page.h * (.1 + crand() * .18), u * (.065 + crand() * .04));
      /* layered paper hills on the backdrop, seeded silhouette */
      const hill = (baseY, amp, color, seed) => {
        ctx.beginPath(); ctx.moveTo(page.x, foldY + u * .01);
        for (let x = page.x; x <= page.x + page.w; x += page.w / 36) {
          const f = (x - page.x) / page.w;
          ctx.lineTo(x, baseY - Math.sin(f * Math.PI * 1.6 + seed) * amp -
            Math.sin(f * Math.PI) * amp * .7);
        }
        ctx.lineTo(page.x + page.w, foldY + u * .01); ctx.closePath();
        ctx.fillStyle = color; ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.6, u * .004); ctx.stroke();
        /* white cut edge along the crest */
        ctx.strokeStyle = 'rgba(255,250,236,.85)'; ctx.lineWidth = Math.max(1, u * .0022);
        ctx.beginPath();
        for (let x = page.x; x <= page.x + page.w; x += page.w / 36) {
          const f = (x - page.x) / page.w;
          const y = baseY - Math.sin(f * Math.PI * 1.6 + seed) * amp -
            Math.sin(f * Math.PI) * amp * .7 - u * .004;
          x === page.x ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      };
      hill(foldY - page.h * .1, page.h * .075, pal.hillFar, (info.seed % 17) * .7);
      hill(foldY + page.h * .015, page.h * .06, pal.hillNear, (info.seed % 23) * .53 + 2);
      ctx.restore(); /* un-rise backdrop */

      /* ground page: perspective paper plane below the fold */
      const ground = ctx.createLinearGradient(0, foldY, 0, page.y + page.h);
      ground.addColorStop(0, pal.ground); ground.addColorStop(1, pal.hillNear);
      ctx.fillStyle = ground;
      ctx.fillRect(page.x, foldY, page.w, page.y + page.h - foldY);
      ctx.save(); ctx.strokeStyle = 'rgba(74,47,34,.35)'; ctx.lineWidth = Math.max(1.2, u * .003);
      ctx.beginPath(); ctx.moveTo(page.x, foldY); ctx.lineTo(page.x + page.w, foldY); ctx.stroke();
      ctx.restore();
      /* printed path from the page foot to the hero, side by seed */
      const items = [...(mm.elements || [])].sort((a, b) => a.at[1] - b.at[1]);
      const hero = items.find(e => ['castle', 'house', 'building', 'boat'].includes(e.kind)) || items[0];
      const pathInX = page.x + page.w * (info.seed % 2 ? .3 : .68);
      const heroGX = hero ? inner.x + hero.at[0] / 100 * inner.width : w / 2;
      ctx.save();
      ctx.strokeStyle = pal.path; ctx.lineCap = 'round'; ctx.lineWidth = u * .042;
      ctx.beginPath(); ctx.moveTo(pathInX, page.y + page.h);
      ctx.quadraticCurveTo(pathInX + (heroGX - pathInX) * .3,
        foldY + page.h * .22, heroGX, foldY + page.h * .1);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(91,58,41,.45)'; ctx.lineWidth = Math.max(1.2, u * .0028);
      ctx.setLineDash([u * .012, u * .014]);
      ctx.beginPath(); ctx.moveTo(pathInX, page.y + page.h);
      ctx.quadraticCurveTo(pathInX + (heroGX - pathInX) * .3,
        foldY + page.h * .22, heroGX, foldY + page.h * .1);
      ctx.stroke(); ctx.setLineDash([]);
      /* pond / oasis / waves dressing, side opposite the path */
      const pondX = page.x + page.w * (info.seed % 2 ? .8 : .2);
      const pondY = foldY + page.h * .2;
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.4, u * .0035);
      ctx.beginPath(); ctx.ellipse(pondX, pondY, u * .125, u * .046, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#efe3bd'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(pondX, pondY, u * .11, u * .038, 0, 0, Math.PI * 2);
      ctx.fillStyle = pal.water; ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath();
      ctx.ellipse(pondX - u * .03, pondY - u * .008, u * .05, u * .013, 0,
        Math.PI * .15, Math.PI * .85);
      ctx.stroke();
      if (pal.dress === 'flowers' || pal.dress === 'bunting') {
        const frand = K.rng(info.seed % 389 + 3);
        for (let i = 0; i < 26; i++) {
          ctx.fillStyle = ['#ffffff', '#ffb703', '#e88ca0'][i % 3];
          ctx.beginPath();
          ctx.arc(page.x + frand() * page.w,
            foldY + page.h * (.05 + frand() * .26), u * .006, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      /* gutter: centre crease shadow + dashed fold guide */
      const crease = ctx.createLinearGradient(w / 2 - u * .05, 0, w / 2 + u * .05, 0);
      crease.addColorStop(0, 'rgba(91,58,41,0)');
      crease.addColorStop(.5, 'rgba(91,58,41,.18)');
      crease.addColorStop(1, 'rgba(91,58,41,0)');
      ctx.fillStyle = crease; ctx.fillRect(w / 2 - u * .05, page.y, u * .1, page.h);
      ctx.save(); ctx.strokeStyle = 'rgba(91,58,41,.3)'; ctx.lineWidth = 1;
      ctx.setLineDash([u * .014, u * .012]);
      ctx.beginPath(); ctx.moveTo(w / 2, page.y + u * .02);
      ctx.lineTo(w / 2, page.y + page.h - u * .02); ctx.stroke(); ctx.restore();
      /* folio: printed page number, bottom corner of the spread */
      ctx.save(); ctx.fillStyle = 'rgba(74,47,34,.75)';
      ctx.font = `600 ${u * .026}px Georgia, serif`; ctx.textAlign = 'center';
      ctx.fillText(String(info.folio), page.x + page.w * .07, page.y + page.h - u * .022);
      ctx.fillText(String(info.folio + 1), page.x + page.w * .93, page.y + page.h - u * .022);
      ctx.restore();

      /* ---- cut-paper pieces: back to front, tabs, struts, shadows */
      const base = Math.min(inner.width, inner.height) * (vertical ? 1.38 : 1.72);
      const placed = [];
      const layout = items.map(item => {
        const skyKind = SKY.includes(item.kind);
        const depth = K.clamp((item.at[1] - 26) / 58); /* 0 far .. 1 near */
        let size = base * (item.size || 26) / 100 * (skyKind ? 1 : .82 + depth * .34);
        let x = inner.x + item.at[0] / 100 * inner.width;
        if (!skyKind) {
          for (const q of placed) {
            const need = (size + q.size) * .42;
            if (Math.abs(x - q.x) < need && Math.abs(item.at[1] - q.atY) < 26)
              x = q.x + need;
          }
          const maxX = page.x + page.w - size * .42;
          if (x > maxX && placed.length) {
            const q = placed[placed.length - 1];
            const leftX = q.x - (size + q.size) * .42;
            if (leftX > page.x + size * .42) x = leftX;
            else { size *= .78; x = Math.min(x, maxX); }
          }
          placed.push({ x, size, atY: item.at[1] });
        }
        return { x, size, depth, skyKind };
      });
      items.forEach((item, i) => {
        const lay = layout[i];
        const cue = K.resolveCue(item, i, {});
        let start = cue != null ? cue
          : K.slotStart(i, items.length, { start: .04, end: .68 });
        /* pieces wait for the leaf, then pop back to front */
        start = Math.max(start, popGate + lay.depth * turnFrac * .35);
        const raw = K.clamp(((opts.phaseBp != null ? opts.phaseBp : bp) - start) / .16) * fold;
        if (raw <= 0) return;
        const unfold = K.backOut(K.clamp(raw));
        const x = lay.x, size = lay.size;
        const baseY = lay.skyKind
          ? inner.y + item.at[1] / 100 * inner.height + size * .5
          : foldY + page.h * (.03 + lay.depth * .17);
        const y = baseY - size * .5;
        if (!lay.skyKind) {
          /* cut-out-shaped shadow, flattened on the ground page */
          ctx.save();
          ctx.translate(x + size * .05, baseY + u * .012);
          ctx.scale(1, .22);
          ctx.globalAlpha = .09 * K.clamp(raw);
          K.element(ctx, item.kind, 0, -size * .5, size, '#3a2418', {});
          ctx.restore();
          /* paper tab + V-fold struts */
          ctx.save();
          ctx.fillStyle = '#fffdf4'; ctx.strokeStyle = INK;
          ctx.lineWidth = Math.max(1.2, u * .003);
          ctx.beginPath();
          ctx.moveTo(x - size * .34, baseY); ctx.lineTo(x + size * .34, baseY);
          ctx.lineTo(x + size * .46, baseY + u * .038);
          ctx.lineTo(x - size * .46, baseY + u * .038);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,253,244,.95)';
          ctx.lineWidth = Math.max(2, u * .009); ctx.lineCap = 'round';
          for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(x + dir * size * .3, baseY + u * .03);
            ctx.lineTo(x + dir * size * .13,
              baseY - size * .42 * Math.max(.05, unfold));
            ctx.stroke();
          }
          ctx.restore();
        }
        const wobble = raw >= 1 ? Math.sin(t * 5 + i * 2) * .008 : 0;
        ctx.save();
        if (lay.skyKind) {
          const pop = .55 + .45 * K.easeOut(K.clamp(raw));
          ctx.translate(x, y); ctx.scale(pop, pop); ctx.translate(-x, -y);
          ctx.globalAlpha = K.clamp(raw);
        } else {
          ctx.translate(x, baseY); ctx.scale(1, Math.max(.02, unfold));
          ctx.rotate(wobble); ctx.translate(-x, -baseY);
        }
        /* grey cardboard edge, thick off-white border, then the art */
        K.element(ctx, item.kind, x, y + size * .022, size, '#fff8ec',
          { outline: '#9a8a76', outlineWidth: lay.skyKind ? .07 : .1 });
        K.element(ctx, item.kind, x, y, size * (lay.skyKind ? .94 : .855),
          P[item.tone] || P.main, { outline: INK, outlineWidth: .07 });
        ctx.restore();
        if (raw > .9 && item.label && opts.labels) {
          ctx.save();
          ctx.font = `700 ${u * .032}px Georgia, serif`;
          const tw = ctx.measureText(item.label).width + u * .05;
          const ly = Math.min(baseY + u * .05, page.y + page.h - u * .075);
          ctx.fillStyle = '#fff8e6'; ctx.strokeStyle = INK;
          ctx.lineWidth = Math.max(1.2, u * .003);
          K.rounded(ctx, x - tw / 2, ly, tw, u * .052, u * .01); ctx.fill(); ctx.stroke();
          ctx.fillStyle = INK; ctx.textAlign = 'center';
          ctx.fillText(item.label, x, ly + u * .037, tw * .92);
          ctx.restore();
        }
      });
      /* paper grain over the whole spread */
      ctx.save();
      ctx.beginPath(); K.rounded(ctx, page.x, page.y, page.w, page.h, u * .014); ctx.clip();
      K.grain(ctx, w, h, .5, info.seed % 97 + 5);
      ctx.restore();
      ctx.restore(); /* unclip page */
      ctx.restore(); /* clipRight / spread */
    }

    /* ---- compose: desk parallax, book with camera, leaf, props */
    ctx.save(); applyCam(.35);
    ctx.fillStyle = 'rgba(90,60,30,.35)';
    ctx.beginPath();
    ctx.ellipse(w / 2, book.y + book.h + u * .035, book.w * .52, u * .035, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save(); applyCam(1);
    if (prev && turn < 1) {
      /* new spread underneath, old spread still flat right of the leaf */
      drawSpread(scene, cur, { fold: 1, rise: 1, popGate: turnFrac * .55, labels: turn > .8 });
      const leafU = K.easeInOut(K.clamp((turn - .1) / .8));
      const leafX = page.x + page.w * (1 - leafU * .96);
      const oldFold = 1 - K.clamp(turn / .45);
      drawSpread(prevScene, prev, { fold: Math.max(.001, oldFold), rise: 1,
        popGate: 0, labels: false, clipLeft: leafX, phaseBp: 1 });
      /* curling leaf: bent strip, plain back with graphite sketch */
      if (leafU > 0 && leafU < 1) {
        const curl = Math.sin(leafU * Math.PI);
        const leafW = page.w * .34 * curl + u * .02;
        ctx.save();
        ctx.shadowColor = 'rgba(60,38,16,.45)'; ctx.shadowBlur = u * .03;
        ctx.shadowOffsetX = -u * .02;
        const lg = ctx.createLinearGradient(leafX, 0, leafX + leafW, 0);
        lg.addColorStop(0, '#e8dcc0'); lg.addColorStop(.45, '#fdf6e3');
        lg.addColorStop(1, '#d8c8a4');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(leafX, page.y + u * .01 + curl * u * .03);
        ctx.quadraticCurveTo(leafX + leafW * .6, page.y - curl * u * .015,
          leafX + leafW, page.y + u * .012);
        ctx.lineTo(leafX + leafW, page.y + page.h - u * .012);
        ctx.quadraticCurveTo(leafX + leafW * .6, page.y + page.h + curl * u * .015,
          leafX, page.y + page.h - u * .01 - curl * u * .03);
        ctx.closePath(); ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = 'rgba(91,58,41,.5)'; ctx.lineWidth = 1.4; ctx.stroke();
        /* faint graphite hills on the leaf back (unfinished page) */
        ctx.save(); ctx.clip();
        ctx.strokeStyle = 'rgba(90,80,70,.4)'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let x = leafX; x <= leafX + leafW; x += 8)
          ctx.lineTo(x, foldY - Math.sin((x - leafX) / leafW * Math.PI * 1.4) * page.h * .08);
        ctx.stroke();
        ctx.fillStyle = 'rgba(74,47,34,.6)';
        ctx.font = `600 ${u * .026}px Georgia, serif`; ctx.textAlign = 'center';
        ctx.fillText(String(prev.folio + 1), leafX + leafW * .5, page.y + page.h - u * .03);
        ctx.restore();
        ctx.restore();
      }
    } else {
      drawSpread(scene, cur, { fold: 1, rise: K.easeOut(opening),
        popGate: prev ? turnFrac * .55 : .06, labels: true });
    }
    /* pull-tab on the fore-edge, sliding as the beat plays */
    ctx.save();
    const tabSlide = K.easeInOut(K.clamp((bp - .3) / .5)) * u * .035;
    ctx.fillStyle = cur.pal.banner; ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.2, u * .003);
    K.rounded(ctx, book.x + book.w - u * .01 + tabSlide,
      foldY - u * .03, u * .075, u * .06, u * .012);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff8e6';
    ctx.beginPath();
    const tx = book.x + book.w + u * .028 + tabSlide;
    ctx.moveTo(tx - u * .012, foldY - u * .014);
    ctx.lineTo(tx + u * .014, foldY);
    ctx.lineTo(tx - u * .012, foldY + u * .014);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.restore(); /* camera */

    /* ---- banner sign on strings, drops in after the turn */
    const bannerIn = prev ? K.clamp((turn - .55) / .45) : K.clamp(bp / .14);
    if (bannerIn > 0) {
      ctx.save(); applyCam(.92);
      const drop = (1 - K.backOut(bannerIn)) * -u * .09;
      const sway = Math.sin(t * 1.8) * .01 * bannerIn;
      ctx.translate(w / 2, book.y + u * .02 + drop); ctx.rotate(sway);
      ctx.translate(-w / 2, -(book.y + u * .02 + drop));
      ctx.font = `800 ${u * .052}px Georgia, serif`;
      const lines = K.wrap(ctx, scene.title, st.mw * .78, 2);
      const bw2 = Math.min(st.mw, Math.max(...lines.map(l => ctx.measureText(l).width)) + u * .11);
      const bh2 = u * (.075 + lines.length * .062);
      const bx = w / 2 - bw2 / 2, by = book.y + u * .018 + drop;
      ctx.strokeStyle = 'rgba(74,47,34,.7)'; ctx.lineWidth = 1.6;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + dir * bw2 * .38, by);
        ctx.lineTo(w / 2 + dir * bw2 * .38, by - u * .05);
        ctx.stroke();
      }
      ctx.fillStyle = cur.pal.banner;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        const ex = dir < 0 ? bx : bx + bw2;
        ctx.moveTo(ex + dir * u * .035, by + bh2 * .18);
        ctx.lineTo(ex - dir * u * .01, by + bh2 * .18);
        ctx.lineTo(ex - dir * u * .01, by + bh2 * .52);
        ctx.lineTo(ex + dir * u * .035, by + bh2 * .52);
        ctx.lineTo(ex + dir * u * .018, by + bh2 * .35);
        ctx.closePath(); ctx.fill();
      }
      ctx.shadowColor = 'rgba(80,55,25,.3)'; ctx.shadowBlur = u * .02;
      ctx.shadowOffsetY = u * .008;
      ctx.fillStyle = '#fff8e6'; K.rounded(ctx, bx, by, bw2, bh2, u * .016); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.6, u * .004);
      K.rounded(ctx, bx, by, bw2, bh2, u * .016); ctx.stroke();
      ctx.fillStyle = INK; ctx.textAlign = 'center';
      lines.forEach((line, i) => ctx.fillText(line, w / 2, by + u * (.082 + i * .062)));
      ctx.restore();
    }

    /* ---- note on a paper slip on the desk, clear of the caption band */
    if (m.note) {
      ctx.save(); applyCam(.4);
      ctx.font = `600 ${u * .034}px Georgia, serif`;
      const nw = Math.min(ctx.measureText(m.note).width + u * .08, st.mw);
      const nx = w / 2 - nw / 2;
      const ny = vertical ? h * .712 : book.y + book.h + u * .028;
      ctx.translate(w / 2, ny + u * .03); ctx.rotate(-.012);
      ctx.translate(-w / 2, -(ny + u * .03));
      ctx.shadowColor = 'rgba(60,38,16,.4)'; ctx.shadowBlur = u * .018;
      ctx.shadowOffsetY = u * .008;
      ctx.fillStyle = '#fff8e6';
      K.rounded(ctx, nx, ny, nw, u * .06, u * .01); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      K.rounded(ctx, nx, ny, nw, u * .06, u * .01); ctx.stroke();
      ctx.fillStyle = INK; ctx.textAlign = 'center';
      ctx.fillText(m.note, w / 2, ny + u * .041, nw * .92);
      ctx.restore();
    }

    /* ---- near-lens desk props, soft and low (macro foreground) */
    ctx.save(); applyCam(1.7);
    ctx.globalAlpha = .5;
    ctx.fillStyle = '#6e4a2a';
    ctx.save(); ctx.translate(w * .06, h * .97); ctx.rotate(-.5);
    ctx.fillRect(-u * .02, -u * .16, u * .04, u * .32); /* pencil body */
    ctx.fillStyle = '#e8c898';
    ctx.beginPath(); ctx.moveTo(-u * .02, -u * .16); ctx.lineTo(u * .02, -u * .16);
    ctx.lineTo(0, -u * .21); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#54402e';
    ctx.beginPath(); /* mug silhouette, bottom right */
    ctx.ellipse(w * .96, h * 1.0, u * .11, u * .13, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    K.vignette(ctx, w, h, .26);
  }});
})();
