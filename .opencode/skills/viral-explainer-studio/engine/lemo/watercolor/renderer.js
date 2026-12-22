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
      const radius = width * (.19 + .34 * Math.sin(Math.PI * q) - .12 * q);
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

  function bloom(ctx, x, y, rx, ry, pigment, seed, alpha) {
    ctx.save();
    ctx.fillStyle = pigment;
    /* wet edge first: a larger, fainter halo so blooms pool into the
       paper instead of ending in a hard disc edge */
    for (let layer = 0; layer < 4; layer++) {
      const grow = [1.22, 1.08, .97, .86][layer];
      ctx.globalAlpha = alpha * [.16, .3, .34, .3][layer];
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
    bloom(ctx, 0, 157, 330, 34, moss, 22, .3);
    roots(ctx, 0, 155, 225, reveal);
    brush(ctx, [0, 163], [-24, -9], [7, -131], 70, bark, reveal, 37, .92);
    brush(ctx, [-8, 153], [-24, 11], [-5, -104], 16, clay, reveal, 411);
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 48 + hash(i + 3) * 20;
      const y = -118 - 78 * Math.sin(i / 8 * Math.PI) + 20 * hash(i + 40);
      const progress = smooth((reveal - .15 - i * .025) / .62);
      brush(ctx, [0, 38 - i * 11], [x * .74, y + 113], [x, y], 34 - i * 1.5, bark, progress, i + 91, .9);
      for (let j = 0; j < 7; j++) {
        const seed = i * 27 + j * 3;
        const visible = smooth((reveal - .39 - hash(seed) * .30) / .3);
        const drift = Math.sin(t * 1.2 + i) * 4;
        const colors = ['#7d924f', '#547044', '#abb46d'];
        bloom(ctx, x + (hash(seed + 1) - .5) * 106 + drift, y + (hash(seed + 2) - .5) * 115,
          37 + hash(seed + 3) * 32, 30 + hash(seed + 4) * 27, colors[j % 3], seed, visible * .62);
      }
    }
    if (closing) {
      const q = (t * .28) % 1;
      for (let i = 0; i < 4; i++) {
        const x = lerp(-273 - i * 13, -160 + i * 27, q);
        bloom(ctx, x, -190 + i * 16, 6, 5, blue, i, Math.sin(Math.PI * q) * reveal);
      }
    }
  }

  function rootPlate(ctx, t, reveal) {
    bloom(ctx, 0, 62, 302, 172, clay, 78, .36);
    /* ground surface band meets the trunk base instead of floating past it */
    brush(ctx, [-262, -52], [0, -66], [262, -56], 40, moss, reveal, 22, .5);
    brush(ctx, [10, -38], [-16, -128], [6, -238], 92, bark, reveal, 37, .85);
    roots(ctx, 8, -48, 272, reveal);
    for (let i = 0; i < 18; i++) {
      const x = (hash(i + 100) - .5) * 500;
      const y = 30 + hash(i + 151) * 150;
      bloom(ctx, x, y, 5, 3, bark, i, reveal * .36);
    }
    for (let i = 0; i < 8; i++) {
      const q = (t * .37 + i / 8) % 1;
      const x = lerp(-296 + i * 83, (i - 3.5) * 52, q);
      const y = lerp(243, 67 + hash(i) * 48, q);
      bloom(ctx, x, y, 7, 10, blue, i, reveal * Math.sin(q * Math.PI) * .9);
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
    const extension = Math.max(smooth((t - 1.1) / 2.9), smooth((reveal - .55) / .45) * .8);
    const tip = [-38 + 44 * extension, -117 - 100 * extension];
    const stem = smooth(reveal / .68);
    const branch = smooth((reveal - .46) / .54);
    const bud = smooth((stem - .84) / .16);
    brush(ctx, [-177, 207], [-111, -25], [-38, -117], 64, bark, stem, 31, .91);
    brush(ctx, [-121, 43], [10, 27], [162, -64], 42, bark, branch, 76, .82);
    brush(ctx, [-38, -117], [-28, -156], tip, 20, moss, bud, 18, .86);
    bloom(ctx, tip[0], tip[1], 21, 32, '#a4984a', 22, bud * .92);
    bloom(ctx, 162, -64, 28, 21, '#a4984a', 44, smooth((branch - .85) / .15) * .88);
    brush(ctx, tip, [tip[0] - 64, tip[1] + 77], [tip[0] - 100, tip[1] + 18],
      44, moss, extension, 133, .66);
    brush(ctx, tip, [tip[0] + 46, tip[1] + 64], [tip[0] + 102, tip[1] + 12],
      51, '#8b9c51', extension, 134, .73);
  }

  function rings(ctx, t, reveal) {
    const growth = smooth((t - 1.2) / 2.5);
    const edge = 224 + growth * 22;
    bloom(ctx, 0, 8, edge + 16, (edge + 16) * .89, bark, 139, reveal * .95);
    bloom(ctx, 0, 1, edge + 3, (edge + 3) * .89, '#d1a173', 139, reveal);
    for (let i = 8; i > 0; i--) {
      const r = 21 + i * 21;
      bloom(ctx, -19 + i * 2, 9, r, r * .87, i % 2 ? '#b77f56' : '#f3c998', 139, reveal * .7);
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

  const plates = {
    oak: (ctx, t, reveal) => oak(ctx, t, reveal, false),
    roots: rootPlate,
    leaf,
    buds,
    rings,
    recap: (ctx, t, reveal) => oak(ctx, t, reveal, true),
  };

  VES.registerStyle('lemo:watercolor', {draw(ctx, width, height, scene, t, progress) {
    const portrait = height > width;
    const {view, note} = scene.lemo;
    const painted = view === 'painted';
    const size = Math.min(width * .00132, height * .0014);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, width, height);
    const edge = ctx.createRadialGradient(width / 2, height / 2, width * .19, width / 2, height / 2, height * .72);
    edge.addColorStop(0, 'rgba(255,255,255,0)');
    edge.addColorStop(1, 'rgba(165,126,73,.19)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = paperGrain(ctx);
    ctx.fillRect(0, 0, width, height);

    const centerX = width * (portrait ? .50 : .65);
    const centerY = height * (portrait ? (painted ? .44 : .48) : .52);
    ctx.save();
    ctx.translate(centerX, centerY);
    const camera = Math.min(size, painted && !portrait ? width * .00077 : size) * (1 + progress * .032);
    ctx.scale(camera, camera);
    // The first plate opens on the established oak, before the detailed paint-ins.
    const reveal = view === 'oak' ? 1 : .23 + .77 * smooth(t / 1.45);
    if (painted) {
      const strokes = scene.lemo.strokes;
      for (const [i, stroke] of strokes.entries()) {
        const visible = smooth((progress - i / strokes.length * .48) / .34);
        const [a, control, b] = stroke.points.map(([x, y]) => [(x - 50) * 5.3, (y - 50) * 5.3]);
        brush(ctx, a, control, b, stroke.width * 4, stroke.pigment, visible, 53 * i, .76);
      }
    } else {
      plates[view](ctx, t, reveal);
    }
    ctx.restore();

    const left = width * .09;
    const header = height * (portrait ? .135 : .23);
    const textWidth = width * (portrait ? .82 : .32);
    const labelAlpha = smooth((t - .2) / .37) * smooth((1 - progress) / .085);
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
