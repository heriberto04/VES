/* Cyanotype drafting surface with arc-length ink reveals. */
(() => {
  const layers = ['center', 'outline', 'detail', 'hatch', 'dimension'];
  const weights = [1, 2.5, 1.7, .9, 1.15];
  const dashes = [[13, 4, 2, 4], [], [], [], []];
  const compiled = new WeakMap();
  const grain = document.createElement('canvas');
  grain.width = grain.height = 128;
  const texture = grain.getContext('2d');
  let seed = 831;
  for (let i = 0; i < 3500; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    texture.fillStyle = i % 3 ? 'rgba(180,214,255,.10)' : 'rgba(0,12,47,.18)';
    texture.fillRect(seed & 127, (seed >>> 16) & 127, i % 11 ? 1 : 7, 1);
  }

  function draft(model) {
    if (!compiled.has(model)) {
      const paths = model.paths.map(({layer, points}) => {
        /* isotropic: authored proportions must survive (a square stays square) */
        const vertices = points.map(([x, y]) => [x, y]);
        const lengths = vertices.slice(1).map(([x, y], i) =>
          Math.hypot(x - vertices[i][0], y - vertices[i][1]));
        return {order: layers.indexOf(layer), vertices, lengths,
          length: lengths.reduce((total, n) => total + n, 0)};
      }).sort((a, b) => a.order - b.order);
      const all = paths.flatMap(path => path.vertices);
      const bounds = {
        x0: Math.min(...all.map(p => p[0])), x1: Math.max(...all.map(p => p[0])),
        y0: Math.min(...all.map(p => p[1])), y1: Math.max(...all.map(p => p[1])),
      };
      compiled.set(model, {paths, bounds,
        length: paths.reduce((total, path) => total + path.length, 0)});
    }
    return compiled.get(model);
  }

  function ink(ctx, path, remaining) {
    const [first, ...rest] = path.vertices;
    ctx.beginPath();
    ctx.moveTo(...first);
    let [x, y] = first;
    for (const [i, next] of rest.entries()) {
      const length = path.lengths[i];
      if (length > remaining) {
        x += (next[0] - x) * remaining / length;
        y += (next[1] - y) * remaining / length;
        ctx.lineTo(x, y);
        break;
      }
      [x, y] = next;
      ctx.lineTo(x, y);
      remaining -= length;
    }
    ctx.stroke();
    return [x, y];
  }

  VES.registerStyle('lemo:blueprint', {draw(ctx, w, h, scene, t, progress) {
    const portrait = h > w;
    const sheet = Math.min(w, h);
    ctx.fillStyle = '#101923';
    ctx.fillRect(0, 0, w, h);
    const edge = sheet * .035;
    const paper = ctx.createLinearGradient(0, 0, w, h);
    paper.addColorStop(0, '#2f5a92');
    paper.addColorStop(.52, '#173b70');
    paper.addColorStop(1, '#132e5b');
    ctx.fillStyle = paper;
    ctx.fillRect(edge, edge, w - 2 * edge, h - 2 * edge);
    ctx.fillStyle = ctx.createPattern(grain, 'repeat');
    ctx.fillRect(edge, edge, w - 2 * edge, h - 2 * edge);
    ctx.strokeStyle = '#94b8df';
    ctx.lineWidth = sheet * .001;
    ctx.strokeRect(edge * 1.45, edge * 1.45, w - 2.9 * edge, h - 2.9 * edge);

    ctx.fillStyle = '#e7f0f9';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${sheet * .042}px monospace`;
    ctx.fillText(scene.title, edge * 2, h * (portrait ? .105 : .13), w - 4 * edge);
    ctx.font = `${sheet * .018}px monospace`;
    ctx.fillText(`DRAFTING SHEET    /    FIG. ${scene.lemo.figure}`, edge * 2, h * (portrait ? .145 : .19), w - 4 * edge);

    const travel = Math.sin(Math.PI * progress / 2);
    const {paths, length, bounds} = draft(scene.lemo);
    const bw = Math.max(bounds.x1 - bounds.x0, 1), bh = Math.max(bounds.y1 - bounds.y0, 1);
    const scale = Math.min(w * .84 / bw, h * (portrait ? .46 : .48) / bh) * (1 + .02 * travel);
    ctx.save();
    ctx.translate(w / 2 - sheet * .01 * travel, h * (portrait ? .44 : .485));
    ctx.scale(scale, scale);
    ctx.translate(-(bounds.x0 + bounds.x1) / 2, -(bounds.y0 + bounds.y1) / 2);
    ctx.strokeStyle = '#e7f0f9';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    let remaining = length * Math.min(1, progress / .72);
    for (const path of paths) {
      if (remaining <= 0) break;
      ctx.globalAlpha = path.order === 0 ? .55 : .92;
      ctx.lineWidth = weights[path.order] * sheet * .0021 / scale;
      ctx.setLineDash(dashes[path.order].map(d => d * sheet * .0021 / scale));
      const [x, y] = ink(ctx, path, remaining);
      if (path.order === 4 && remaining >= path.length - 1e-6) {
        /* dimension end ticks, perpendicular to the end segments */
        const v = path.vertices, tick = sheet * .011 / scale;
        for (const [a, b] of [[v[0], v[1]], [v[v.length - 1], v[v.length - 2]]]) {
          const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const nx = -(b[1] - a[1]) / d * tick, ny = (b[0] - a[0]) / d * tick;
          ctx.beginPath(); ctx.moveTo(a[0] - nx, a[1] - ny);
          ctx.lineTo(a[0] + nx, a[1] + ny); ctx.stroke();
        }
      }
      if (progress < .72 && remaining < path.length - 1e-6) {
        ctx.fillStyle = '#f3fbff';
        ctx.beginPath();
        ctx.arc(x, y, sheet * .006 / scale, 0, Math.PI * 2);
        ctx.fill();
      }
      remaining -= path.length;
    }
    ctx.restore();
    const noteTop = h * (portrait ? .685 : .715);
    ctx.strokeRect(edge * 2, noteTop, w - edge * 4, sheet * .095);
    ctx.font = `${sheet * .021}px monospace`;
    const shown = `GENERAL NOTES / ${scene.lemo.note}`.slice(0,
      Math.floor((`GENERAL NOTES / ${scene.lemo.note}`).length *
        Math.min(1, Math.max(0, (t - .55) / .29))));
    /* wrap by hand: never squeeze drafting lettering to fit */
    const words = shown.split(' '); let line = '', row = 0;
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > w - edge * 5 && line) {
        ctx.fillText(line, edge * 2.4, noteTop + sheet * (.034 + row * .032));
        line = word; row++;
      } else line = test;
    }
    if (line && row < 2)
      ctx.fillText(line, edge * 2.4, noteTop + sheet * (.034 + row * .032));
  }});
})();
