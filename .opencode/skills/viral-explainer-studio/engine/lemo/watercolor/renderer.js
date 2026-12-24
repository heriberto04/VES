/* Original botanical journal plates; Watercolor Brush medium reference: Lemo-Opuscar. */
(() => {
  const {hash, lerp, smooth, wrapLines} = VES.math;
  const paper = '#f3ead9';
  const ink = '#3f352a';
  const bark = '#876044';
  const moss = '#63804c';
  const blue = '#4c7995';
  const clay = '#ba8960';
  let texture;

  function paperGrain(ctx) {
    if (!texture) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 192;
      const grain = tile.getContext('2d');
      for (let i = 0; i < 6000; i++) {
        grain.fillStyle = i % 3 ? 'rgba(94,65,41,.09)' : 'rgba(255,250,235,.22)';
        grain.fillRect(hash(i) * 192, hash(i + 6000) * 192, i % 8 ? 1 : 3, 1);
      }
      texture = ctx.createPattern(tile, 'repeat');
    }
    return texture;
  }

  // Three translucent ribbons pool at different edges; short tracks leave paper showing.
  function brush(ctx, a, control, b, width, color, progress, seed, opacity = .55) {
    if (progress <= 0) return;
    const points = Array.from({length: 15}, (_, i) => {
      const q = i / 14 * progress;
      const u = 1 - q;
      const x = u * u * a[0] + 2 * u * q * control[0] + q * q * b[0];
      const y = u * u * a[1] + 2 * u * q * control[1] + q * q * b[1];
      const dx = u * (control[0] - a[0]) + q * (b[0] - control[0]);
      const dy = u * (control[1] - a[1]) + q * (b[1] - control[1]);
      const length = Math.hypot(dx, dy) || 1;
      /* radius keys off position within the drawn portion (i/14), so a
         partially painted stroke tapers at its leading tip like a
         lifting brush instead of ending in a wide fan */
      const frac = i / 14;
      const radius = width * (.19 + .34 * Math.sin(Math.PI * frac) - .12 * frac);
      return {x, y, nx: -dy / length * radius, ny: dx / length * radius};
    });
    ctx.save();
    ctx.fillStyle = ctx.strokeStyle = color;
    for (let layer = 0; layer < 3; layer++) {
      ctx.globalAlpha = opacity / 3;
      ctx.beginPath();
      for (const side of [1, -1]) {
        for (let i = 0; i < points.length; i++) {
          const j = side === 1 ? i : points.length - 1 - i;
          const {x, y, nx, ny} = points[j];
          const edge = side * (.74 + .42 * hash(seed + j * 3 + layer));
          if (side === 1 && i === 0) ctx.moveTo(x + nx * edge, y + ny * edge);
          else ctx.lineTo(x + nx * edge, y + ny * edge);
        }
      }
      ctx.fill();
    }
    ctx.globalAlpha = opacity * .42;
    ctx.lineWidth = Math.max(.65, width * .025);
    ctx.setLineDash([width * .5, width * .14 + 1, width * .12 + 1, width * .2 + 1]);
    for (const offset of [-.61, -.15, .39]) {
      ctx.beginPath();
      for (const {x, y, nx, ny} of points) ctx.lineTo(x + nx * offset, y + ny * offset);
      ctx.stroke();
    }
    ctx.restore();
  }

  function bloom(ctx, x, y, rx, ry, pigment, seed, alpha, seconds = 0) {
    ctx.save();
    ctx.fillStyle = pigment;
    /* blooms keep pooling/breathing after they appear: seeded radius
       and alpha oscillation in seconds, deterministic per seed */
    const breathe = 1 + Math.sin(seconds * .85 + seed * 1.71) * .05;
    const alphaPulse = .88 + .12 * Math.sin(seconds * .7 + seed * 2.3);
    /* wet edge first: a larger, fainter halo so blooms pool into the
       paper instead of ending in a hard disc edge */
    for (let layer = 0; layer < 4; layer++) {
      const grow = [1.22, 1.08, .97, .86][layer] * breathe;
      ctx.globalAlpha = alpha * alphaPulse * [.16, .3, .34, .3][layer];
      ctx.beginPath();
      for (let i = 0; i <= 36; i++) {
        const angle = i / 36 * 2 * Math.PI;
        const ripple = (.88 + .2 * hash(seed + i % 36 * 3 + layer)) * grow;
        ctx.lineTo(x + Math.cos(angle) * rx * ripple, y + Math.sin(angle) * ry * ripple);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  function roots(ctx, x, y, spread, reveal) {
    for (let i = 0; i < 10; i++) {
      const extent = (i - 4.5) * spread / 5;
      const tip = [x + extent, y + 35 + hash(i + 81) * 115];
      const control = [x + extent * .52, y + 18];
      brush(ctx, [x, y], control, tip, 17 - Math.abs(i - 4.5), bark, reveal, i, .85);
      for (const direction of [-1, 1]) {
        const end = [tip[0] + direction * (24 + 30 * hash(i + direction)), tip[1] + 18];
        brush(ctx, tip, [tip[0] + direction * 12, tip[1] - 10], end, 4, bark, smooth((reveal - .45) / .55), i + 60);
      }
    }
  }

  function oak(ctx, t, reveal, closing) {
    bloom(ctx, 0, 157, 330, 34, moss, 22, .3 * reveal, t);
    /* staged painting: roots/trunk first, branches next, canopy last
       (all complete by reveal=1, i.e. 85% of the beat) */
    roots(ctx, 0, 155, 225, smooth(reveal / .75));
    const trunkP = smooth((reveal - .05) / .5);
    brush(ctx, [0, 163], [-24, -9], [7, -131], 70, bark, trunkP, 37, .92);
    brush(ctx, [-8, 153], [-24, 11], [-5, -104], 16, clay, trunkP, 411);
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 48 + hash(i + 3) * 20;
      const y = -118 - 78 * Math.sin(i / 8 * Math.PI) + 20 * hash(i + 40);
      const progress = smooth((reveal - .32 - i * .018) / .42);
      brush(ctx, [0, 38 - i * 11], [x * .74, y + 113], [x, y], 34 - i * 1.5, bark, progress, i + 91, .9);
      for (let j = 0; j < 7; j++) {
        const seed = i * 27 + j * 3;
        const visible = smooth((reveal - .45 - hash(seed) * .25) / .28);
        /* per-bloom seeded drift (not one shared sway) so the canopy
           shimmers leaf-cluster by leaf-cluster after painting */
        const driftX = Math.sin(t * 1.15 + seed * 1.37) * 6;
        const driftY = Math.cos(t * .92 + seed * 1.91) * 4;
        const colors = ['#7d924f', '#547044', '#abb46d'];
        bloom(ctx, x + (hash(seed + 1) - .5) * 106 + driftX,
          y + (hash(seed + 2) - .5) * 115 + driftY,
          37 + hash(seed + 3) * 32, 30 + hash(seed + 4) * 27, colors[j % 3], seed,
          visible * .62, t);
      }
    }
    if (closing) {
      const q = (t * .28) % 1;
      for (let i = 0; i < 4; i++) {
        const x = lerp(-273 - i * 13, -160 + i * 27, q);
        bloom(ctx, x, -190 + i * 16, 6, 5, blue, i, Math.sin(Math.PI * q) * reveal, t);
      }
    }
  }

  function rootPlate(ctx, t, reveal) {
    bloom(ctx, 0, 62, 302, 172, clay, 78, .36 * reveal, t);
    /* ground surface band meets the trunk base instead of floating past it */
    brush(ctx, [-262, -52], [0, -66], [262, -56], 40, moss, reveal, 22, .5);
    brush(ctx, [10, -38], [-16, -128], [6, -238], 92, bark, reveal, 37, .85);
    roots(ctx, 8, -48, 272, reveal);
    for (let i = 0; i < 18; i++) {
      const x = (hash(i + 100) - .5) * 500;
      const y = 30 + hash(i + 151) * 150;
      bloom(ctx, x, y, 5, 3, bark, i, reveal * .36, t);
    }
    for (let i = 0; i < 8; i++) {
      const q = (t * .37 + i / 8) % 1;
      const x = lerp(-296 + i * 83, (i - 3.5) * 52, q);
      const y = lerp(243, 67 + hash(i) * 48, q);
      bloom(ctx, x, y, 7, 10, blue, i, reveal * Math.sin(q * Math.PI) * .9, t);
    }
    for (let i = 0; i < 4; i++) {
      const q = (t * .4 + i / 4) % 1;
      bloom(ctx, lerp(11, 1, q), lerp(-48, -225, q), 6, 9, blue, i + 120,
        reveal * Math.sin(q * Math.PI) * .94);
    }
  }

  function leaf(ctx, t, reveal) {
    brush(ctx, [-221, 176], [-106, 96], [199, -171], 18, '#53623a', reveal, 711, .95);
    for (let i = 0; i < 7; i++) {
      const q = (i + 1) / 8;
      const x = lerp(-165, 179, q);
      const y = lerp(145, -154, q);
      const spread = Math.sin(Math.PI * q);
      for (const side of [-1, 1]) {
        const end = [x + 46 + side * spread * 105, y - 52 + side * spread * 109];
        const pigment = side === 1 ? '#789247' : '#4a714c';
        brush(ctx, [x, y], [x + side * spread * 80, y - 44], end,
          130 * spread, pigment, smooth((reveal - i * .05) / .62), i * 41 + side, .8);
        brush(ctx, [x, y], [x + side * spread * 52, y - 36], end,
          4, '#485c3d', smooth((reveal - .45) / .55), i + side, .62);
      }
    }
    for (let i = 0; i < 7; i++) {
      const q = (t * .34 + i / 7) % 1;
      bloom(ctx, lerp(-300 + i * 18, -50 + i * 18, q), lerp(-67 + i * 12, -37 + i * 12, q),
        8, 6, blue, i, smooth((reveal - .6) / .4) * Math.sin(Math.PI * q));
    }
  }

  function buds(ctx, t, reveal) {
    const extension = Math.max(smooth((reveal - .3) / .7), smooth((reveal - .55) / .45) * .8);
    const tip = [-38 + 44 * extension, -117 - 100 * extension];
    const stem = smooth(reveal / .68);
    const branch = smooth((reveal - .46) / .54);
    const bud = smooth((stem - .84) / .16);
    brush(ctx, [-177, 207], [-111, -25], [-38, -117], 64, bark, stem, 31, .91);
    brush(ctx, [-121, 43], [10, 27], [162, -64], 42, bark, branch, 76, .82);
    brush(ctx, [-38, -117], [-28, -156], tip, 20, moss, bud, 18, .86);
    bloom(ctx, tip[0], tip[1], 21, 32, '#a4984a', 22, bud * .92, t);
    bloom(ctx, 162, -64, 28, 21, '#a4984a', 44, smooth((branch - .85) / .15) * .88, t);
    brush(ctx, tip, [tip[0] - 64, tip[1] + 77], [tip[0] - 100, tip[1] + 18],
      44, moss, extension, 133, .66);
    brush(ctx, tip, [tip[0] + 46, tip[1] + 64], [tip[0] + 102, tip[1] + 12],
      51, '#8b9c51', extension, 134, .73);
  }

  function rings(ctx, t, reveal) {
    const growth = smooth((reveal - .25) / .75);
    const edge = 224 + growth * 22;
    bloom(ctx, 0, 8, edge + 16, (edge + 16) * .89, bark, 139, reveal * .95, t);
    bloom(ctx, 0, 1, edge + 3, (edge + 3) * .89, '#d1a173', 139, reveal, t);
    for (let i = 8; i > 0; i--) {
      const r = 21 + i * 21;
      bloom(ctx, -19 + i * 2, 9, r, r * .87, i % 2 ? '#b77f56' : '#f3c998', 139, reveal * .7, t);
    }
    ctx.save();
    ctx.globalAlpha = growth * .72;
    ctx.strokeStyle = '#6f8050';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 1, edge + 3, (edge + 3) * .89, 0, -.73, -.73 + 2.7 * growth);
    ctx.stroke();
    ctx.restore();
  }

  /* Pigment particles / falling petals: seeded, deterministic in t,
     gated by reveal, kept inside the plate's upper field so they
     never reach the note or caption zone. They keep the subject
     moving after the last stroke lands (~85%). */
  function particles(ctx, t, reveal, painted) {
    if (reveal <= 0) return;
    const colors = painted ? [blue, moss, clay, '#7d924f'] : ['#abb46d', moss, clay, blue];
    for (let i = 0; i < 16; i++) {
      const seed = i * 37 + 11;
      const cycle = (t * (.045 + hash(seed) * .035) + hash(seed + 1)) % 1;
      const x = (hash(seed + 2) - .5) * 560 + Math.sin(t * .9 + seed) * 18
        + cycle * 70;
      const y = -250 + cycle * 360; /* plate coords: ends above roots */
      const fade = Math.sin(Math.PI * cycle);
      bloom(ctx, x, y, 5 + hash(seed + 3) * 6, 4 + hash(seed + 4) * 5,
        colors[i % colors.length], seed, reveal * fade * .5, t);
    }
  }

  const plates = {
    oak: (ctx, t, reveal) => oak(ctx, t, reveal, false),
    roots: rootPlate,
    leaf,
    buds,
    rings,
    recap: (ctx, t, reveal) => oak(ctx, t, reveal, true),
  };

  VES.registerStyle('lemo:watercolor', {draw(ctx, width, height, scene, t, progress) {
    /* beat progress: bp = narration progress. Painting (plates and
       authored strokes alike) is cue-aware or spread so it completes
       at ~85% of the beat; t stays seconds for bloom/particle drift. */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const clamp01 = v => Math.max(0, Math.min(1, v));
    const strokePhase = (stroke, i, n) => {
      const cues = scene.lemo.cues || scene.lemo.words;
      let cue = stroke.cueAt != null ? clamp01(stroke.cueAt) : null;
      if (cue == null && Array.isArray(cues)) {
        if (typeof cues[i] === 'number') cue = clamp01(cues[i]);
        else {
          const key = String(stroke.word || stroke.id || stroke.label || '').toLowerCase();
          for (const c of cues) if (c && key
              && String(c.word || c.id || c.label || '').toLowerCase() === key) {
            const at = c.at == null ? c.cueAt : c.at;
            if (at != null) { cue = clamp01(at); break; }
          }
        }
      }
      if (cue == null && cues && !Array.isArray(cues))
        for (const key of [stroke.word, stroke.id, stroke.label])
          if (key != null && cues[key] != null) { cue = clamp01(cues[key]); break; }
      if (cue != null)
        return smooth(clamp01((bp - cue) / (cue > .78 ? Math.max(.07, .92 - cue) : .16)));
      const start = .04, end = .85;
      const span = Math.min(.24, Math.max(.1, (end - start) / Math.max(n, 2) * 1.7));
      const at = n === 1 ? start : start + (end - span - start) * (i / (n - 1));
      return smooth(clamp01((bp - at) / span));
    };
    const portrait = height > width;
    const {view, note} = scene.lemo;
    const painted = view === 'painted';
    const seedStr = String(scene.title || '') + '|' + String(note || '') + '|' + String(view || '');
    let seedH = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      seedH ^= seedStr.charCodeAt(i); seedH = Math.imul(seedH, 16777619);
    }
    const seed = seedH >>> 0;
    const prevSame = window.__PREV_SCENE__ &&
      window.__PREV_SCENE__.visualStyle === 'lemo:watercolor';
    const size = Math.min(width * .00132, height * .0014);
    /* warm cotton paper, tint shifting a breath per sheet */
    ctx.fillStyle = ['#f3ead9', '#f5eedd', '#f1e6d2'][seed % 3];
    ctx.fillRect(0, 0, width, height);
    const edge = ctx.createRadialGradient(width / 2, height / 2, width * .19, width / 2, height / 2, height * .72);
    edge.addColorStop(0, 'rgba(255,255,255,0)');
    edge.addColorStop(1, 'rgba(165,126,73,.19)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = paperGrain(ctx);
    ctx.fillRect(0, 0, width, height);

    const centerX = width * (portrait ? .50 : .62);
    const centerY = height * (portrait ? (painted ? .44 : .48) : .52);
    ctx.save();
    /* slow push-in on bp + a barely-there handheld sway on t; the
       plate moves, title/note/captions never do */
    ctx.translate(centerX + Math.sin(t * .45) * width * .004,
      centerY + Math.cos(t * .38) * height * .004);
    const camera = Math.min(size, painted && !portrait ? width * .00095 : size * 1.12)
      * (1 + smooth(bp) * .045 + Math.sin(t * .5) * .004);
    ctx.scale(camera, camera);
    /* Every plate actually paints progressively — oak included (it
       used to open complete at reveal=1). Plate-internal stages
       (roots -> trunk -> branches -> canopy blooms) key off reveal:
       a faint established wash at beat start, reaching 1 at 85%. */
    const reveal = clamp01(.15 + bp);
    if (painted) {
      const strokes = scene.lemo.strokes;
      for (const [i, stroke] of strokes.entries()) {
        const visible = strokePhase(stroke, i, strokes.length);
        const [a, control, b] = stroke.points.map(([x, y]) => [(x - 50) * 5.3, (y - 50) * 5.3]);
        /* wet wash first: a broad translucent bloom along the stroke
           so the subject has body, then the ribbon over it */
        if (visible > 0) {
          bloom(ctx, control[0], control[1], 150 + stroke.width * 9,
            80 + stroke.width * 6, stroke.pigment, 53 * i + 3, visible * .2, t);
          bloom(ctx, b[0], b[1], 90 + stroke.width * 7, 60 + stroke.width * 5,
            stroke.pigment, 53 * i + 5, visible * .18, t);
        }
        brush(ctx, a, control, b, stroke.width * 7.5, stroke.pigment, visible, 53 * i, .8);
        brush(ctx, a, control, b, stroke.width * 3, stroke.pigment, visible, 53 * i + 9, .55);
        /* wet bloom pooling at the stroke's end, drifting/breathing
           after the stroke lands so painted studies keep moving */
        if (visible > 0) {
          const driftX = Math.sin(t * .8 + i * 2.17) * 9;
          const driftY = Math.cos(t * .66 + i * 1.73) * 7;
          bloom(ctx, b[0] + driftX, b[1] + driftY,
            26 + stroke.width * 2.2, 18 + stroke.width * 1.6,
            stroke.pigment, 53 * i + 7, visible * .26, t);
        }
        /* annotation layer: pen leader line + hand label */
        if (stroke.label && visible > .6) {
          ctx.save();
          ctx.globalAlpha = smooth((visible - .6) / .4);
          ctx.strokeStyle = ink; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(b[0], b[1]);
          ctx.quadraticCurveTo(b[0] + 70, b[1] - 50, b[0] + 130, b[1] - 64);
          ctx.stroke();
          ctx.fillStyle = ink;
          ctx.font = 'italic 30px Georgia';
          ctx.fillText(stroke.label, b[0] + 138, b[1] - 56);
          ctx.restore();
        }
      }
    } else {
      plates[view](ctx, t, reveal);
    }
    particles(ctx, t, reveal, painted);
    ctx.restore();

    const left = width * .09;
    const header = height * (portrait ? .135 : .23);
    const textWidth = width * (portrait ? .82 : .32);
    /* labels fade in early and stay (they used to fade out at the
       end, which was the only late motion in the frame) */
    const labelAlpha = smooth(clamp01((bp - .06) / .22));
    ctx.save();
    ctx.globalAlpha = labelAlpha;
    ctx.fillStyle = '#71583f';
    ctx.font = `${Math.round(18 * size)}px monospace`;
    ctx.fillText(painted ? 'WATERCOLOR STUDY' : 'BOTANICAL FIELD NOTES', left, header - size * 50);
    ctx.fillStyle = ink;
    ctx.font = `italic ${Math.round((portrait ? 54 : 45) * size)}px Georgia`;
    wrapLines(ctx, scene.title, textWidth, 2).forEach((line, i) => ctx.fillText(line, left, header + i * 60 * size));
    const noteY = height * (portrait ? (painted ? .66 : .735) : .465);
    ctx.font = `italic ${Math.round(30 * size)}px Georgia`;
    ctx.fillStyle = '#46553c';
    wrapLines(ctx, note, textWidth, 2).forEach((line, i) => ctx.fillText(line, left, noteY + i * 34 * size));
    ctx.restore();
    /* scene entrance: paper-coloured mist washes the last sheet
       away; the paper is also the eraser */
    if (prevSame && bp < .16) {
      const mist = 1 - bp / .16;
      ctx.save();
      for (let i = 0; i < 9; i++) {
        const mx = width * (hash(seed + i * 3) * 1.1 - .05) +
          (1 - mist) * width * .25;
        const my = height * hash(seed + i * 7);
        const mr = Math.min(width, height) * (.22 + hash(seed + i) * .25);
        const g = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
        g.addColorStop(0, `rgba(243,234,217,${.85 * mist})`);
        g.addColorStop(1, 'rgba(243,234,217,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    window.__VES_LAYOUT_REPORT__ = {
      engine: 'lemo:watercolor',
      valid: true,
      coverage: 'title and note bounds',
      issues: [],
      illustrationLabels: [
        {x: left, y: header - 70 * size, w: textWidth, h: 140 * size},
        {x: left, y: noteY - 30 * size, w: textWidth, h: 71 * size}
      ]
    };
  }});
})();
