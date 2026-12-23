// Minimal honest layer for VES (own code, MIT): contour strokes for plot.js
// from a height function injected by the caller (marching squares, chained
// into polylines, sheet millimetres). The upstream demo's strokes came from
// real DEM data via its tools; real films must inject sourced elevation data
// and credit it — synthetic hills must be labelled synthetic on screen.
// Returns strokes in plot.js format: {p: pen index, seg, pts: [x,y,...]}.
export function contourStrokes(height, o = {}) {
  const x0 = o.x0 ?? 30, y0 = o.y0 ?? 30, x1 = o.x1 ?? 390, y1 = o.y1 ?? 267;
  const nx = o.nx ?? 180, ny = o.ny ?? 120, levels = o.levels || [];
  const dx = (x1 - x0) / nx, dy = (y1 - y0) / ny;
  const H = [];
  for (let j = 0; j <= ny; j++) { H.push([]); for (let i = 0; i <= nx; i++)
    H[j].push(height(x0 + i * dx, y0 + j * dy)); }
  const strokes = [];
  for (const { level, pen = 1, seg = 'contour' } of levels) {
    const segs = [];
    const lerpPt = (ax, ay, av, bx, by, bv) => {
      const f = (level - av) / (bv - av || 1e-9);
      return [ax + (bx - ax) * f, ay + (by - ay) * f];
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const X = x0 + i * dx, Y = y0 + j * dy;
      const a = H[j][i], b = H[j][i + 1], c = H[j + 1][i + 1], d = H[j + 1][i];
      const pts = [];
      if ((a < level) !== (b < level)) pts.push(lerpPt(X, Y, a, X + dx, Y, b));
      if ((b < level) !== (c < level)) pts.push(lerpPt(X + dx, Y, b, X + dx, Y + dy, c));
      if ((d < level) !== (c < level)) pts.push(lerpPt(X, Y + dy, d, X + dx, Y + dy, c));
      if ((a < level) !== (d < level)) pts.push(lerpPt(X, Y, a, X, Y + dy, d));
      if (pts.length === 2) segs.push(pts);
      else if (pts.length === 4) { segs.push([pts[0], pts[1]]); segs.push([pts[2], pts[3]]); }
    }
    // chain segments by shared endpoints (rounded) into polylines
    const key = p => Math.round(p[0] * 20) + ',' + Math.round(p[1] * 20);
    const byEnd = new Map();
    segs.forEach((s, i) => { for (const p of s) {
      if (!byEnd.has(key(p))) byEnd.set(key(p), []);
      byEnd.get(key(p)).push(i); } });
    const used = new Set();
    for (let i = 0; i < segs.length; i++) {
      if (used.has(i)) continue;
      used.add(i);
      let line = [segs[i][0], segs[i][1]];
      for (let grow = 0; grow < 2; grow++) {
        for (;;) {
          const end = grow ? line[0] : line[line.length - 1];
          const cand = (byEnd.get(key(end)) || []).find(k => !used.has(k));
          if (cand === undefined) break;
          used.add(cand);
          const [p, q] = segs[cand];
          const next = key(p) === key(end) ? q : p;
          if (grow) line.unshift(next); else line.push(next);
        }
      }
      if (line.length > 2)
        strokes.push({ p: pen, seg, pts: line.flatMap(p => [+p[0].toFixed(2), +p[1].toFixed(2)]) });
    }
  }
  return strokes;
}
