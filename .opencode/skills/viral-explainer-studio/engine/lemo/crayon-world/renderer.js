/* Crayon World: a real crayon drawing on paper.
   Every element is built offscreen: a rough double-stroke ink edge, waxy
   saturated colour, directional scribble hatch clipped inside the
   silhouette (source-atop), and white paper flecks showing through the
   wax. Backgrounds are scribble fields that match the authored variant
   (landscape / coast / ocean / space / city) so the setting in the
   narration is the setting on screen. Element and background canvases are
   cached, so per-frame cost stays at a handful of drawImage calls. */
(() => {
  const P = { ink: '#3a2a1c', main: '#e4572e', accent: '#2e9e5b', soft: '#f2b705', deep: '#2456a6' };
  const NATURAL = {
    wave: '#27a8d8', drop: '#1b7fc1', sun: '#f7b500', moon: '#f5d76e',
    star: '#f7b500', flame: '#f26430', leaf: '#2e9e5b', cloud: '#eef4fb',
    fish: '#f26430', tree: '#2e9e5b',
  };
  const VARIANTS = ['landscape', 'coast', 'ocean', 'space', 'city'];
  const elementCache = new Map();
  const bgCache = new Map();

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16 & 255, n >> 8 & 255, n & 255]
      .map(v => Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)))));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }

  /* Directional crayon scribble clipped to whatever is already drawn.
     Alternating dark/light strokes at a fixed hand angle plus paper flecks
     is what makes a flat silhouette read as wax on paper. */
  function scribbleInside(K, octx, box, base, seed) {
    const rand = K.rng(seed);
    const angle = -0.5 + (seed % 5) * 0.16;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    octx.save();
    octx.globalCompositeOperation = 'source-atop';
    octx.lineCap = 'round';
    const strokes = Math.min(1500, Math.max(220, Math.round(box * box / 260)));
    for (let i = 0; i < strokes; i++) {
      const x = rand() * box, y = rand() * box;
      const len = box * (0.05 + rand() * 0.13);
      const wob = (rand() - 0.5) * box * 0.02;
      const pick = rand();
      octx.strokeStyle = pick < 0.42 ? shade(base, 0.72)
        : pick < 0.8 ? shade(base, 1.28) : 'rgba(255,252,240,0.85)';
      octx.globalAlpha = pick < 0.42 ? 0.08 + rand() * 0.2 : pick < 0.8 ? 0.1 + rand() * 0.24 : 0.18 + rand() * 0.3;
      octx.lineWidth = Math.max(1.4, box * (0.008 + rand() * 0.013));
      octx.beginPath();
      octx.moveTo(x, y);
      octx.quadraticCurveTo(x + dx * len / 2, y + dy * len / 2 + wob,
        x + dx * len, y + dy * len);
      octx.stroke();
    }
    /* paper flecks: short cream dashes where the wax missed */
    octx.globalAlpha = 0.38;
    octx.fillStyle = '#fffdf2';
    const flecks = Math.round(box * 0.34);
    for (let i = 0; i < flecks; i++) {
      octx.save();
      octx.translate(rand() * box, rand() * box);
      octx.rotate(angle + (rand() - 0.5) * 0.7);
      octx.fillRect(0, 0, box * (0.012 + rand() * 0.03), Math.max(1.2, box * 0.006));
      octx.restore();
    }
    octx.restore();
  }

  /* Multi-colour crayon shapes for the kinds a single silhouette gets
     wrong (ringed planet for Earth, green wave, one-colour tree...).
     `force` paints every part one colour, for the rough ink edge pass. */
  function drawShape(K, octx, kind, cx, cy, size, base, force) {
    const s = size / 2;
    const col = c => force || c;
    octx.save();
    octx.translate(cx, cy);
    octx.lineJoin = 'round'; octx.lineCap = 'round';
    if (kind === 'planet') {
      octx.fillStyle = col('#1b7fc1');
      octx.beginPath(); octx.arc(0, 0, s * 0.92, 0, Math.PI * 2); octx.fill();
      octx.fillStyle = col('#2e9e5b');
      for (const blob of [
        [[-0.42, -0.34, 0.3], [-0.18, -0.44, 0.24], [-0.24, -0.14, 0.22], [-0.48, -0.1, 0.18]],
        [[0.3, -0.46, 0.22], [0.52, -0.3, 0.2], [0.36, -0.18, 0.18]],
        [[0.44, 0.26, 0.26], [0.24, 0.42, 0.2], [0.58, 0.48, 0.16]],
        [[-0.24, 0.44, 0.22], [-0.44, 0.56, 0.15], [-0.06, 0.6, 0.14]],
        [[0.02, -0.02, 0.16], [0.16, 0.1, 0.12]],
      ]) {
        for (const [x, y, r] of blob) {
          octx.beginPath(); octx.arc(x * s, y * s, r * s, 0, Math.PI * 2); octx.fill();
        }
      }
      octx.fillStyle = col('#fffdf2');
      octx.beginPath(); octx.ellipse(0, -s * 0.86, s * 0.26, s * 0.1, 0, 0, Math.PI * 2); octx.fill();
      octx.beginPath(); octx.ellipse(-s * 0.52, s * 0.66, s * 0.18, s * 0.07, -0.4, 0, Math.PI * 2); octx.fill();
    } else if (kind === 'wave') {
      octx.fillStyle = col('#27a8d8');
      octx.beginPath();
      octx.moveTo(-s * 1.02, s * 0.9);
      octx.quadraticCurveTo(-s * 0.94, -s * 0.3, -s * 0.36, -s * 0.7);
      octx.quadraticCurveTo(s * 0.28, -s * 1.04, s * 0.82, -s * 0.58);
      octx.quadraticCurveTo(s * 1.1, -s * 0.32, s * 0.96, s * 0.04);
      octx.quadraticCurveTo(s * 0.84, s * 0.34, s * 0.52, s * 0.32);
      octx.quadraticCurveTo(s * 0.66, s * 0.04, s * 0.44, -s * 0.14);
      octx.quadraticCurveTo(s * 0.3, s * 0.3, s * 0.42, s * 0.9);
      octx.closePath(); octx.fill();
      /* foam: a thick white crayon stroke riding just inside the crest,
         dashed by hand so it breaks like real foam */
      octx.strokeStyle = col('#fffdf2');
      octx.lineWidth = s * 0.13; octx.lineCap = 'round';
      octx.setLineDash([s * 0.16, s * 0.07]);
      octx.beginPath();
      octx.moveTo(-s * 0.52, -s * 0.52);
      octx.quadraticCurveTo(s * 0.2, -s * 0.92, s * 0.72, -s * 0.52);
      octx.quadraticCurveTo(s * 0.94, -s * 0.34, s * 0.88, -s * 0.08);
      octx.stroke();
      octx.setLineDash([]);
      octx.strokeStyle = col('#d9f2fc'); octx.lineWidth = s * 0.06;
      octx.beginPath();
      octx.moveTo(-s * 0.88, s * 0.5);
      octx.quadraticCurveTo(-s * 0.2, s * 0.2, s * 0.34, s * 0.42);
      octx.stroke();
      octx.beginPath();
      octx.moveTo(-s * 0.94, s * 0.74);
      octx.quadraticCurveTo(-s * 0.1, s * 0.46, s * 0.5, s * 0.68);
      octx.stroke();
    } else if (kind === 'boat') {
      octx.strokeStyle = col('#7a4a21'); octx.lineWidth = s * 0.09;
      octx.beginPath(); octx.moveTo(0, -s * 0.95); octx.lineTo(0, s * 0.4); octx.stroke();
      octx.fillStyle = col('#fff6dd');
      octx.beginPath();
      octx.moveTo(s * 0.07, -s * 0.9); octx.lineTo(s * 0.07, s * 0.34);
      octx.lineTo(s * 0.74, s * 0.34); octx.closePath(); octx.fill();
      octx.fillStyle = col(base === '#1b7fc1' ? '#e4572e' : base);
      octx.beginPath();
      octx.moveTo(-s * 0.07, -s * 0.66); octx.lineTo(-s * 0.07, s * 0.34);
      octx.lineTo(-s * 0.62, s * 0.34); octx.closePath(); octx.fill();
      octx.fillStyle = col('#a85b2a');
      octx.beginPath();
      octx.moveTo(-s * 0.92, s * 0.38); octx.lineTo(s * 0.92, s * 0.38);
      octx.lineTo(s * 0.58, s * 0.88); octx.lineTo(-s * 0.58, s * 0.88);
      octx.closePath(); octx.fill();
    } else if (kind === 'tree') {
      octx.fillStyle = col('#7a4a21');
      octx.beginPath();
      octx.moveTo(-s * 0.13, s); octx.lineTo(-s * 0.06, -s * 0.05);
      octx.lineTo(s * 0.06, -s * 0.05); octx.lineTo(s * 0.13, s);
      octx.closePath(); octx.fill();
      octx.fillStyle = col('#2e9e5b');
      for (const [x, y, r] of [[0, -0.48, 0.56], [-0.44, -0.08, 0.42], [0.44, -0.08, 0.42]]) {
        octx.beginPath(); octx.arc(x * s, y * s, r * s, 0, Math.PI * 2); octx.fill();
      }
      octx.fillStyle = col('#e4572e');
      for (const [x, y] of [[-0.3, -0.5], [0.25, -0.65], [0.45, -0.15], [-0.5, -0.05], [0.05, -0.3]]) {
        octx.beginPath(); octx.arc(x * s, y * s, s * 0.07, 0, Math.PI * 2); octx.fill();
      }
    } else if (kind === 'sun') {
      octx.fillStyle = col('#f7b500');
      octx.strokeStyle = col('#f26430'); octx.lineWidth = s * 0.11;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + 0.2;
        octx.beginPath();
        octx.moveTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62);
        octx.lineTo(Math.cos(a) * s * 1.0, Math.sin(a) * s * 1.0);
        octx.stroke();
      }
      octx.beginPath(); octx.arc(0, 0, s * 0.6, 0, Math.PI * 2); octx.fill();
      octx.strokeStyle = col('#e4572e'); octx.lineWidth = s * 0.06;
      octx.beginPath(); octx.arc(0, 0, s * 0.42, 0.4, Math.PI * 1.35); octx.stroke();
    } else if (kind === 'moon') {
      octx.fillStyle = col(base);
      octx.beginPath(); octx.arc(0, 0, s * 0.88, 0, Math.PI * 2); octx.fill();
      octx.globalCompositeOperation = 'destination-out';
      octx.beginPath(); octx.arc(s * 0.46, -s * 0.26, s * 0.74, 0, Math.PI * 2); octx.fill();
      octx.globalCompositeOperation = 'source-over';
      octx.fillStyle = col('#e0aa3e');
      for (const [x, y, r] of [[-0.45, -0.35, 0.13], [-0.6, 0.15, 0.1], [-0.3, 0.5, 0.12]]) {
        octx.beginPath(); octx.arc(x * s, y * s, r * s, 0, Math.PI * 2); octx.fill();
      }
    } else if (kind === 'volcano') {
      octx.fillStyle = col('rgba(130,124,116,0.9)');
      for (const [x, y, r] of [[0.08, -1.0, 0.2], [0.34, -1.16, 0.27], [0.62, -1.28, 0.2]]) {
        octx.beginPath(); octx.arc(x * s, y * s, r * s, 0, Math.PI * 2); octx.fill();
      }
      octx.fillStyle = col('#8a5a3b');
      octx.beginPath();
      octx.moveTo(-s * 1.02, s * 0.92); octx.lineTo(-s * 0.3, -s * 0.7);
      octx.lineTo(s * 0.3, -s * 0.7); octx.lineTo(s * 1.02, s * 0.92);
      octx.closePath(); octx.fill();
      octx.fillStyle = col('#f26430');
      octx.beginPath();
      octx.moveTo(-s * 0.16, -s * 0.7); octx.lineTo(s * 0.16, -s * 0.7);
      octx.lineTo(s * 0.05, -s * 0.08); octx.lineTo(s * 0.22, s * 0.36);
      octx.lineTo(s * 0.02, s * 0.3); octx.lineTo(-s * 0.1, -s * 0.1);
      octx.closePath(); octx.fill();
      octx.fillStyle = col('#7a2c12');
      octx.beginPath(); octx.ellipse(0, -s * 0.7, s * 0.3, s * 0.09, 0, 0, Math.PI * 2); octx.fill();
    } else if (kind === 'island') {
      octx.fillStyle = col('#f2d492');
      octx.beginPath();
      octx.moveTo(-s, s * 0.6); octx.quadraticCurveTo(0, s * 0.05, s, s * 0.6);
      octx.quadraticCurveTo(s * 0.55, s * 0.95, 0, s * 0.95);
      octx.quadraticCurveTo(-s * 0.55, s * 0.95, -s, s * 0.6);
      octx.closePath(); octx.fill();
      octx.strokeStyle = col('#7a4a21'); octx.lineWidth = s * 0.1;
      octx.beginPath();
      octx.moveTo(s * 0.05, s * 0.35);
      octx.quadraticCurveTo(s * 0.22, -s * 0.2, s * 0.42, -s * 0.55);
      octx.stroke();
      octx.strokeStyle = col('#2e9e5b'); octx.lineWidth = s * 0.09;
      for (const a of [-2.6, -1.9, -1.2, -0.5, 0.1]) {
        octx.beginPath();
        octx.moveTo(s * 0.42, -s * 0.55);
        octx.quadraticCurveTo(s * 0.42 + Math.cos(a) * s * 0.4,
          -s * 0.55 + Math.sin(a) * s * 0.3 - s * 0.12,
          s * 0.42 + Math.cos(a) * s * 0.62,
          -s * 0.55 + Math.sin(a) * s * 0.42 + s * 0.14);
        octx.stroke();
      }
    } else {
      octx.restore();
      K.element(octx, kind, cx, cy, size, force || base);
      return;
    }
    octx.restore();
  }

  function elementCanvas(K, kind, tone, size, seed) {
    const bucket = Math.max(24, Math.round(size / 24) * 24);
    const key = `${kind}|${tone}|${bucket}|${seed % 3}`;
    if (elementCache.has(key)) return elementCache.get(key);
    if (elementCache.size > 72) elementCache.clear();
    const base = ({ planet: '#1b7fc1', boat: '#a85b2a', island: '#e8c877',
      volcano: '#8a5a3b', tree: '#2e9e5b' })[kind] || NATURAL[kind] || P[tone] || P.main;
    const box = Math.ceil(bucket * 1.45);
    const canvas = document.createElement('canvas');
    canvas.width = box; canvas.height = box;
    const octx = canvas.getContext('2d');
    /* rough double-stroke edge: ink silhouette jittered around the shape */
    const edge = Math.max(2, bucket * 0.016);
    octx.globalAlpha = 0.75;
    for (const [ox, oy] of [[-edge, 0], [edge, 0], [0, -edge], [0, edge],
                            [-edge * 0.7, edge * 0.7], [edge * 0.7, -edge * 0.7]]) {
      drawShape(K, octx, kind, box / 2 + ox, box / 2 + oy, bucket * 1.015,
        base, 'rgba(58,42,28,0.9)');
    }
    octx.globalAlpha = 1;
    drawShape(K, octx, kind, box / 2, box / 2, bucket, base, null);
    scribbleInside(K, octx, box, base, seed * 131 + bucket);
    elementCache.set(key, canvas);
    return canvas;
  }

  /* A field of short waxy strokes: the crayon background. Rows run at a
     hand angle with jitter; density fades at the band edges so bands melt
     into each other like layered crayon. */
  function scribbleBand(K, ctx, x, y, w, h, color, seed, opts = {}) {
    const rand = K.rng(seed);
    const angle = opts.angle == null ? -0.06 : opts.angle;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const count = Math.round(w * h / (opts.density || 900));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const over = (opts.len || 90) * 1.6;
    for (let i = 0; i < count; i++) {
      const px = x - over + rand() * (w + over * 2);
      const py = y - over * 0.45 + rand() * (h + over * 0.9);
      const fade = Math.min(1, (py - y) / (h * 0.16 + 1))
        * Math.min(1, (y + h - py) / (h * 0.16 + 1));
      const len = (opts.len || 90) * (0.5 + rand());
      ctx.strokeStyle = rand() < 0.45 ? shade(color, 1.28) : shade(color, 0.8);
      ctx.globalAlpha = (0.1 + rand() * 0.26) * Math.max(0.15, fade);
      ctx.lineWidth = 4 + rand() * 7;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + dx * len / 2, py + dy * len / 2 + (rand() - 0.5) * 7,
        px + dx * len, py + dy * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  function foamArcs(K, ctx, w, y, seed, alpha) {
    const rand = K.rng(seed);
    ctx.save();
    ctx.strokeStyle = '#fffdf2'; ctx.lineCap = 'round';
    for (let x = -30; x < w + 30; x += 90 + rand() * 150) {
      const len = 34 + rand() * 70, yy = y + (rand() - 0.5) * 22;
      ctx.globalAlpha = alpha * (0.35 + rand() * 0.55);
      ctx.lineWidth = 3.5 + rand() * 4;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.quadraticCurveTo(x + len / 2, yy - 7 - rand() * 7, x + len, yy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function background(K, variant, w, h, st) {
    const key = `${variant}|${w}x${h}`;
    if (bgCache.has(key)) return bgCache.get(key);
    if (bgCache.size > 8) bgCache.clear();
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    const u = st.u;
    if (variant === 'space') {
      ctx.fillStyle = '#1d2348'; ctx.fillRect(0, 0, w, h);
      scribbleBand(K, ctx, 0, 0, w, h, '#2c3570', 71, { angle: -0.4, density: 700, len: 120 });
      scribbleBand(K, ctx, w * 0.55, h * 0.1, w * 0.45, h * 0.4, '#5b3a8a', 72,
        { angle: -0.4, density: 2600, len: 100 });
      scribbleBand(K, ctx, 0, h * 0.55, w * 0.4, h * 0.35, '#274b7a', 73,
        { angle: -0.4, density: 2600, len: 100 });
      const rand = K.rng(99);
      for (let i = 0; i < 240; i++) {
        const x = rand() * w, y = rand() * h, r = 1 + rand() * 3.2;
        ctx.fillStyle = rand() < 0.25 ? '#f5d76e' : '#fffdf2';
        ctx.globalAlpha = 0.45 + rand() * 0.55;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        if (r > 3) {
          ctx.strokeStyle = '#fffdf2'; ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x - r * 3, y); ctx.lineTo(x + r * 3, y);
          ctx.moveTo(x, y - r * 3); ctx.lineTo(x, y + r * 3);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = '#fdf6e0'; ctx.fillRect(0, 0, w, h);
      const skyBottom = variant === 'ocean' ? h * 0.2
        : variant === 'city' ? h * 0.62 : h * 0.58;
      scribbleBand(K, ctx, 0, 0, w, skyBottom + u * 0.1, '#5aa7e8', 41,
        { density: 950, len: 130 });
      if (variant === 'landscape') {
        const hills = [['#a8d97c', 0.52, 14], ['#7cc24f', 0.68, 22], ['#4da637', 0.86, 30]];
        for (const [color, frac, seed] of hills) {
          const baseY = h * frac;
          ctx.save();
          ctx.beginPath(); ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += w / 28)
            ctx.lineTo(x, baseY + Math.sin(x / w * 5 + seed) * u * 0.04);
          ctx.lineTo(w, h); ctx.closePath();
          ctx.fillStyle = color; ctx.fill();
          ctx.clip();
          scribbleBand(K, ctx, 0, baseY - u * 0.06, w, h - baseY + u * 0.06,
            color, seed * 7, { angle: -0.35, density: 620, len: 70 });
          ctx.restore();
          ctx.strokeStyle = shade(color, 0.62); ctx.lineWidth = 4;
          ctx.globalAlpha = 0.55; ctx.lineCap = 'round';
          ctx.beginPath();
          for (let x = 0; x <= w; x += w / 28) {
            const yy = baseY + Math.sin(x / w * 5 + seed) * u * 0.04;
            x ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
          }
          ctx.stroke(); ctx.globalAlpha = 1;
        }
        const rand = K.rng(55);
        ctx.lineCap = 'round';
        for (let i = 0; i < 260; i++) { /* grass tufts */
          const x = rand() * w, y = h * 0.7 + rand() * h * 0.29;
          ctx.strokeStyle = rand() < 0.5 ? '#2e7d32' : '#69b84a';
          ctx.globalAlpha = 0.5 + rand() * 0.5; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + 3, y - u * 0.022, x + (rand() - 0.5) * 12, y - u * 0.04);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (variant === 'coast' || variant === 'ocean') {
        const seaTop = variant === 'coast' ? h * 0.44 : h * 0.18;
        const seaBottom = variant === 'coast' ? h * 0.8 : h;
        const bands = ['#3d9bd6', '#1b7fc1', '#14679f', '#0f5285'];
        bands.forEach((color, i) => {
          const y0 = seaTop + (seaBottom - seaTop) * i / bands.length;
          ctx.fillStyle = color;
          ctx.fillRect(0, y0, w, (seaBottom - seaTop) / bands.length + 2);
          scribbleBand(K, ctx, 0, y0, w, (seaBottom - seaTop) / bands.length + u * 0.05,
            color, 61 + i, { density: 850, len: 140 });
        });
        foamArcs(K, ctx, w, seaTop + u * 0.03, 81, 0.85);
        foamArcs(K, ctx, w, seaTop + (seaBottom - seaTop) * 0.38, 82, 0.5);
        foamArcs(K, ctx, w, seaTop + (seaBottom - seaTop) * 0.68, 83, 0.4);
        if (variant === 'coast') {
          ctx.save();
          ctx.beginPath(); ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += w / 28)
            ctx.lineTo(x, seaBottom + Math.sin(x / w * 4 + 3) * u * 0.025);
          ctx.lineTo(w, h); ctx.closePath();
          ctx.fillStyle = '#f2d492'; ctx.fill();
          ctx.clip();
          scribbleBand(K, ctx, 0, seaBottom - u * 0.05, w, h - seaBottom + u * 0.05,
            '#d9a94e', 91, { angle: -0.3, density: 650, len: 90 });
          ctx.restore();
          foamArcs(K, ctx, w, seaBottom + u * 0.012, 84, 0.95);
        }
      } else if (variant === 'city') {
        const rand = K.rng(37);
        const ground = h * 0.82;
        let x = -u * 0.02;
        const tones = ['#e4572e', '#f2b705', '#2e9e5b', '#7a5aa6', '#d97b9f', '#4a90c2'];
        let bi = 0;
        while (x < w) {
          const bw = u * (0.16 + rand() * 0.15);
          const bh = u * (0.3 + rand() * 0.42);
          const color = tones[bi++ % tones.length];
          ctx.fillStyle = color;
          ctx.fillRect(x, ground - bh, bw, bh);
          scribbleBand(K, ctx, x, ground - bh, bw, bh, color, 100 + bi,
            { angle: 1.35, density: 520, len: 60 });
          ctx.strokeStyle = 'rgba(58,42,28,0.65)'; ctx.lineWidth = 3;
          ctx.strokeRect(x + 1.5, ground - bh + 1.5, bw - 3, bh - 3);
          ctx.fillStyle = '#fff3b0';
          for (let wy = ground - bh + u * 0.045; wy < ground - u * 0.05; wy += u * 0.085)
            for (let wx = x + u * 0.03; wx < x + bw - u * 0.045; wx += u * 0.07)
              if (rand() < 0.75) ctx.fillRect(wx, wy, u * 0.03, u * 0.042);
          x += bw + u * 0.015;
        }
        ctx.fillStyle = '#8d8578'; ctx.fillRect(0, ground, w, h - ground);
        scribbleBand(K, ctx, 0, ground, w, h - ground, '#6f675c', 120,
          { density: 800, len: 90 });
        ctx.strokeStyle = '#fffdf2'; ctx.lineWidth = u * 0.012; ctx.lineCap = 'round';
        ctx.setLineDash([u * 0.07, u * 0.055]);
        ctx.beginPath(); ctx.moveTo(0, ground + (h - ground) * 0.55);
        ctx.lineTo(w, ground + (h - ground) * 0.55); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    K.grain(ctx, w, h, 0.55, 9, variant === 'space' ? '255,250,230' : '160,120,60');
    bgCache.set(key, canvas);
    return canvas;
  }

  /* Motion that means something per kind, all gentle enough to read. */
  function motion(kind, t, i, u) {
    const ph = t * 6.28 + i * 2.1;
    switch (kind) {
      case 'wave': case 'drop': case 'fish':
        return { dx: Math.sin(ph * 0.7) * u * 0.012, dy: Math.sin(ph) * u * 0.014, rot: Math.sin(ph * 0.7) * 0.03, scale: 1 };
      case 'boat':
        return { dx: 0, dy: Math.sin(ph) * u * 0.01, rot: Math.sin(ph * 0.8) * 0.055, scale: 1 };
      case 'moon': case 'planet': case 'star': case 'satellite':
        return { dx: Math.sin(ph * 0.35) * u * 0.014, dy: Math.cos(ph * 0.3) * u * 0.01, rot: 0, scale: 1 };
      case 'arrow':
        return { dx: Math.sin(ph * 1.4) * u * 0.016, dy: 0, rot: 0, scale: 1 + Math.sin(ph * 1.4) * 0.05 };
      case 'person': case 'crowd':
        return { dx: 0, dy: -Math.abs(Math.sin(ph * 1.1)) * u * 0.012, rot: Math.sin(ph * 1.1) * 0.02, scale: 1 };
      case 'bird': case 'plane': case 'cloud':
        return { dx: Math.sin(ph * 0.45) * u * 0.02, dy: Math.sin(ph * 0.9) * u * 0.008, rot: Math.sin(ph * 0.9) * 0.03, scale: 1 };
      case 'sun':
        return { dx: 0, dy: 0, rot: Math.sin(ph * 0.25) * 0.06, scale: 1 + Math.sin(ph * 0.8) * 0.02 };
      case 'flame': case 'bolt':
        return { dx: 0, dy: 0, rot: Math.sin(ph * 2.2) * 0.04, scale: 1 + Math.sin(ph * 2.6) * 0.06 };
      default:
        return { dx: 0, dy: Math.sin(ph * 0.8) * u * 0.006, rot: Math.sin(ph) * 0.016, scale: 1 };
    }
  }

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
  VES.registerStyle('lemo:crayon-world', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const casted = castItems(scene, m.elements);
    const variant = VARIANTS.includes(m.variant) ? m.variant
      : (casted.mentioned.includes('moon') || casted.mentioned.includes('wave'))
        ? 'coast' : 'landscape';
    ctx.drawImage(background(K, variant, w, h, st), 0, 0);
    const dark = variant === 'space';
    const ink = dark ? '#fff6dd' : P.ink;
    /* title pressed twice, slightly offset, like heavy crayon */
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.translate(2, 1.5);
    K.title(ctx, st, scene.title, dark ? '#f5d76e' : P.main,
      { weight: 800, size: 0.052, font: '"Comic Sans MS","Chalkboard SE",cursive' });
    ctx.restore();
    K.title(ctx, st, scene.title, ink,
      { weight: 800, size: 0.052, font: '"Comic Sans MS","Chalkboard SE",cursive' });
    const uw = st.u * 0.34 * K.easeOut(K.clamp(rp / 0.4));
    ctx.strokeStyle = P.main; ctx.lineCap = 'round';
    for (const [off, alpha, lw] of [[0, 0.9, 0.011], [3, 0.4, 0.007]]) {
      ctx.globalAlpha = alpha; ctx.lineWidth = st.u * lw;
      ctx.beginPath();
      for (let x = 0; x <= uw; x += 6)
        ctx.lineTo(st.mx + x, st.titleY + st.u * 0.038 + off + Math.sin(x * 0.35) * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.12 : 1.5);
    const items = casted.items;
    /* first-person camera: the paper/title stay put, the world moves */
    const cam = shotCam(scene, bp, t);
    ctx.save();
    applyShot(ctx, cam, st.x + st.width / 2, st.y + st.height * .54, st.u);
    const placed = K.separate(items, st, base);
    const skyKind = k => ['sun', 'moon', 'cloud', 'star', 'planet', 'bird', 'plane', 'satellite'].includes(k);
    const labelJobs = [];
    items.forEach((item, i) => {
      const phase = K.easeOut(K.stagger(rp, i, 0.11, 0.42));
      if (phase <= 0) return;
      const size = base * (item.size || 26) / 100;
      const move = motion(item.kind, t, i, st.u);
      const x = placed[i].x + move.dx;
      const y = placed[i].y + move.dy + (1 - phase) * st.u * 0.05;
      if (!skyKind(item.kind) && variant !== 'space') {
        ctx.save(); ctx.globalAlpha = 0.28 * phase; ctx.fillStyle = '#2c3a24';
        ctx.beginPath();
        ctx.ellipse(x + size * 0.05, y + size * 0.52, size * 0.42, size * 0.08, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.restore();
      }
      const sprite = elementCanvas(K, item.kind, item.tone, size, 100 + i * 17);
      const drawSize = sprite.width * K.backOut(phase) * move.scale;
      ctx.save();
      ctx.globalAlpha = phase;
      ctx.translate(x, y);
      ctx.rotate(move.rot * phase);
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
      if (phase > 0.85 && item.label) labelJobs.push({ item, x, y, size });
    });
    for (const { item, x, y, size } of labelJobs) {
      ctx.save();
      ctx.font = `700 ${st.u * 0.03}px "Comic Sans MS","Chalkboard SE",cursive`;
      const lw = ctx.measureText(item.label).width + st.u * 0.05;
      const lx = Math.max(st.x + lw / 2, Math.min(x, st.x + st.width - lw / 2));
      /* label plate always clears the note strip and caption zone */
      const ly = Math.min(y + size * 0.6 + st.u * 0.045, st.noteY - st.u * 0.085);
      ctx.translate(lx, ly);
      ctx.rotate(-0.008);
      ctx.fillStyle = 'rgba(255,252,240,0.96)';
      ctx.fillRect(-lw / 2, -st.u * 0.038, lw, st.u * 0.054);
      ctx.strokeStyle = 'rgba(58,42,28,0.55)'; ctx.lineWidth = 2;
      ctx.strokeRect(-lw / 2, -st.u * 0.038, lw, st.u * 0.054);
      ctx.strokeStyle = 'rgba(58,42,28,0.25)';
      ctx.strokeRect(-lw / 2 + 2, -st.u * 0.038 + 2, lw - 4, st.u * 0.054 - 4);
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.fillText(item.label, 0, 0);
      ctx.restore();
    }
    ctx.restore();
    /* note on a torn paper strip */
    if (m.note) {
      ctx.save(); ctx.translate(st.mx, st.noteY - st.u * 0.012); ctx.rotate(-0.006);
      ctx.font = `600 ${st.u * 0.032}px "Comic Sans MS","Chalkboard SE",cursive`;
      const stripW = Math.min(st.mw * 0.92,
        ctx.measureText(m.note).width + st.u * 0.09);
      ctx.fillStyle = 'rgba(255,252,240,0.97)';
      ctx.fillRect(-st.u * 0.02, -st.u * 0.045, stripW, st.u * 0.085);
      ctx.strokeStyle = 'rgba(58,42,28,0.4)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(-st.u * 0.02, -st.u * 0.045, stripW, st.u * 0.085);
      ctx.restore();
    }
    K.note(ctx, st, m.note, P.ink,
      { font: '"Comic Sans MS","Chalkboard SE",cursive', size: 0.032 });
  }});
})();
