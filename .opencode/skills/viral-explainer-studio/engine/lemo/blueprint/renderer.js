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
    /* beat progress: bp = narration progress; ink + notes are cue-aware
       and spread to 85% of the beat, t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const clamp01 = v => Math.max(0, Math.min(1, v));
    const cueAt = scene.lemo.cueAt != null ? clamp01(scene.lemo.cueAt)
      : (scene.cueAt != null ? clamp01(scene.cueAt) : null);
    const inkStart = cueAt == null ? .02 : Math.min(cueAt, .5);
    const inkP = clamp01((bp - inkStart) / (.85 - inkStart));
    const noteP = clamp01((bp - .60) / .25);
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
    /* drafting grid: minor lines breathe slowly for the whole beat so
       the sheet is alive even while the first ink is still landing;
       major lines stay put as registration */
    ctx.save();
    ctx.beginPath(); ctx.rect(edge, edge, w - 2 * edge, h - 2 * edge); ctx.clip();
    ctx.lineWidth = 1;
    const minor = sheet * .03, major = sheet * .15;
    ctx.strokeStyle = `rgba(148,184,223,${(.05 + .055 * (.5 + .5 * Math.sin(t * 1.7 - 1.1))).toFixed(3)})`;
    ctx.beginPath();
    for (let x = edge + minor; x < w - edge; x += minor) { ctx.moveTo(x, edge); ctx.lineTo(x, h - edge); }
    for (let y = edge + minor; y < h - edge; y += minor) { ctx.moveTo(edge, y); ctx.lineTo(w - edge, y); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148,184,223,.10)';
    ctx.beginPath();
    for (let x = edge + major; x < w - edge; x += major) { ctx.moveTo(x, edge); ctx.lineTo(x, h - edge); }
    for (let y = edge + major; y < h - edge; y += major) { ctx.moveTo(edge, y); ctx.lineTo(w - edge, y); }
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#e7f0f9';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${sheet * .042}px monospace`;
    ctx.fillText(scene.title, edge * 2, h * (portrait ? .105 : .13), w - 4 * edge);
    ctx.font = `${sheet * .018}px monospace`;
    ctx.fillText(`DRAFTING SHEET    /    FIG. ${scene.lemo.figure}`, edge * 2, h * (portrait ? .145 : .19), w - 4 * edge);

    const travel = Math.sin(Math.PI * bp / 2);
    const {paths, length, bounds} = draft(scene.lemo);
    const bw = Math.max(bounds.x1 - bounds.x0, 1), bh = Math.max(bounds.y1 - bounds.y0, 1);
    /* push-in by beat progress plus a continuous idle drift in t */
    const scale = Math.min(w * .84 / bw, h * (portrait ? .46 : .48) / bh)
      * (1 + .02 * travel + .006 * Math.sin(t * .6));
    ctx.save();
    ctx.translate(w / 2 - sheet * .01 * travel + sheet * .004 * Math.sin(t * .45),
      h * (portrait ? .44 : .485) + sheet * .003 * Math.cos(t * .5));
    ctx.scale(scale, scale);
    ctx.translate(-(bounds.x0 + bounds.x1) / 2, -(bounds.y0 + bounds.y1) / 2);
    ctx.strokeStyle = '#e7f0f9';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    let remaining = length * inkP;
    const inked = paths.map(path => {
      const amt = Math.max(0, Math.min(path.length, remaining));
      remaining -= path.length;
      return amt;
    });
    paths.forEach((path, pi) => {
      const amt = inked[pi];
      if (amt <= 0) return;
      ctx.globalAlpha = path.order === 0 ? .55 : .92;
      ctx.lineWidth = weights[path.order] * sheet * .0021 / scale;
      ctx.setLineDash(dashes[path.order].map(d => d * sheet * .0021 / scale));
      /* centerlines march continuously; other layers stay solid */
      ctx.lineDashOffset = path.order === 0 ? -t * sheet * .012 / scale : 0;
      const [x, y] = ink(ctx, path, amt);
      if (path.order === 4 && amt >= path.length - 1e-6) {
        /* dimension end ticks pulse, perpendicular to the end segments */
        const v = path.vertices;
        const tick = sheet * .011 / scale * (1 + .3 * Math.sin(t * 3 + pi));
        ctx.globalAlpha = .65 + .35 * (.5 + .5 * Math.sin(t * 3 + pi));
        ctx.lineWidth = weights[4] * sheet * .0028 / scale;
        for (const [a, b] of [[v[0], v[1]], [v[v.length - 1], v[v.length - 2]]]) {
          const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const nx = -(b[1] - a[1]) / d * tick, ny = (b[0] - a[0]) / d * tick;
          ctx.beginPath(); ctx.moveTo(a[0] - nx, a[1] - ny);
          ctx.lineTo(a[0] + nx, a[1] + ny); ctx.stroke();
        }
      }
      if (inkP < 1 && amt < path.length - 1e-6) {
        /* glowing pen tip while ink is still landing */
        ctx.save(); ctx.globalAlpha = 1;
        ctx.shadowColor = '#bfe0ff'; ctx.shadowBlur = sheet * .02 / scale;
        ctx.fillStyle = '#f3fbff';
        ctx.beginPath();
        ctx.arc(x, y, sheet * .007 / scale * (1 + .25 * Math.sin(t * 6)),
          0, Math.PI * 2);
        ctx.fill(); ctx.restore();
      }
    });
    /* inspection flow: glow dots travel the inked outline + dimension
       lines for the whole beat, so the finished sheet stays alive */
    const flowPaths = paths.map((path, pi) => ({ path, amt: inked[pi] }))
      .filter(({ path, amt }) => (path.order === 1 || path.order === 4) && amt > 0);
    const flowTotal = flowPaths.reduce((sum, f) => sum + f.amt, 0);
    if (flowTotal > 0) {
      const pointAt = (path, dist) => {
        let walked = 0;
        for (let i = 0; i < path.lengths.length; i++) {
          const len = path.lengths[i];
          if (walked + len >= dist || i === path.lengths.length - 1) {
            const f = len ? Math.min(1, Math.max(0, (dist - walked) / len)) : 0;
            const a = path.vertices[i], b = path.vertices[i + 1];
            return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
          }
          walked += len;
        }
        return path.vertices.at(-1);
      };
      ctx.save(); ctx.setLineDash([]);
      for (let d = 0; d < 3; d++) {
        let dist = ((t * .11 + d / 3) % 1) * flowTotal;
        for (const f of flowPaths) {
          if (dist <= f.amt) {
            const [gx, gy] = pointAt(f.path, dist);
            ctx.globalAlpha = .9;
            ctx.shadowColor = '#9fd0ff'; ctx.shadowBlur = sheet * .025 / scale;
            ctx.fillStyle = '#eaf6ff';
            ctx.beginPath();
            ctx.arc(gx, gy, sheet * .0085 / scale, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#7db8ef';
            ctx.lineWidth = sheet * .002 / scale; ctx.stroke();
            break;
          }
          dist -= f.amt;
        }
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1; ctx.setLineDash([]);
    ctx.restore();
    /* drafting-lamp glow drifting across the drawing area only
       (radial falloff, so no hard band edges; above the notes) */
    ctx.save();
    ctx.beginPath();
    ctx.rect(edge, h * .18, w - 2 * edge, h * (portrait ? .48 : .52)); ctx.clip();
    const sweepX = edge + ((t * .13) % 1) * (w - 2 * edge + sheet * .5) - sheet * .25;
    const sweepY = h * .44 + Math.sin(t * .5) * h * .04;
    const sweep = ctx.createRadialGradient(sweepX, sweepY, 0,
      sweepX, sweepY, sheet * .38);
    sweep.addColorStop(0, 'rgba(190,220,255,.15)');
    sweep.addColorStop(1, 'rgba(190,220,255,0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(edge, h * .18, w - 2 * edge, h * .52);
    ctx.restore();
    const noteTop = h * (portrait ? .685 : .715);
    ctx.strokeRect(edge * 2, noteTop, w - edge * 4, sheet * .095);
    ctx.font = `${sheet * .021}px monospace`;
    const shown = `GENERAL NOTES / ${scene.lemo.note}`.slice(0,
      Math.floor((`GENERAL NOTES / ${scene.lemo.note}`).length * noteP));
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
    /* drafting caret blinks after the note lands */
    if (noteP > 0 && Math.floor(t * 2.2) % 2 === 0) {
      const caretRow = Math.min(row, 1);
      const caretX = edge * 2.4 + ctx.measureText(line).width + sheet * .008;
      if (caretX < w - edge * 2.4) {
        ctx.fillStyle = '#e7f0f9';
        ctx.fillRect(caretX, noteTop + sheet * (.02 + caretRow * .032),
          sheet * .003, sheet * .02);
      }
    }
  }});
})();
