// Minimal honest layer for VES (own code, MIT): the upstream transit-map
// demo's net.js is the Shanghai network dataset itself, so it is not ported;
// gl.js (the paper plane) is. This draws a generic octilinear schematic —
// cased coloured lines, station ticks, interchange capsules, labels and line
// bullets — from a network injected by the caller. Real films must inject
// sourced network data and credit it; never trace an operator's official map.
export function drawNetwork(g, net, o = {}) {
  const scale = o.scale || 100, ox = o.ox || 0, oy = o.oy || 0;
  const growth = o.growth || {};           // line id -> 0..1 drawn fraction
  const P = ([x, y]) => [ox + x * scale, oy + y * scale];
  const ink = o.ink || '#22252b';
  const byId = {};
  for (const s of net.stations || []) byId[s.id] = s;
  const linePts = line => line.pts.map(p => P(Array.isArray(p) ? p : [byId[p].x, byId[p].y]));
  const partial = (pts, u) => {
    if (u >= 1) return pts;
    let total = 0; const segs = [];
    for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(L); total += L; }
    let left = total * u; const out = [pts[0]];
    for (let i = 1; i < pts.length && left > 0; i++) {
      if (segs[i - 1] <= left) { out.push(pts[i]); left -= segs[i - 1]; }
      else { const f = left / segs[i - 1];
        out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]); left = 0; }
    }
    return out;
  };
  const stroke = (pts, w, col) => {
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
  };
  if (net.water) for (const w of net.water) {
    g.fillStyle = o.water || '#cfe3ee'; g.beginPath();
    w.map(P).forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
    g.closePath(); g.fill();
  }
  for (const line of net.lines) {
    const pts = partial(linePts(line), growth[line.id] ?? 1);
    if (pts.length < 2) continue;
    stroke(pts, (o.lineW || 13) + 5, '#ffffff');
    stroke(pts, o.lineW || 13, line.color);
  }
  for (const s of net.stations || []) {
    const [x, y] = P([s.x, s.y]);
    const linesHere = net.lines.filter(l => l.pts.includes(s.id));
    if (linesHere.length > 1 || s.interchange) {
      g.fillStyle = '#fff'; g.strokeStyle = ink; g.lineWidth = 3;
      g.beginPath(); g.roundRect(x - 17, y - 10, 34, 20, 10); g.fill(); g.stroke();
    } else {
      g.fillStyle = '#fff'; g.strokeStyle = ink; g.lineWidth = 2.6;
      g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill(); g.stroke();
    }
    if (s.name && (s.tier || 3) <= (o.labelTier ?? 3)) {
      g.fillStyle = ink; g.font = `${s.tier === 1 ? 700 : 600} ${s.tier === 1 ? 30 : 23}px Inter, sans-serif`;
      g.textAlign = s.anchor === 'end' ? 'right' : 'left'; g.textBaseline = 'middle';
      const dx = s.anchor === 'end' ? -16 : 16, dy = s.dy || 0;
      g.save(); g.shadowColor = 'rgba(255,255,255,.9)'; g.shadowBlur = 5;
      g.fillText(s.name, x + dx, y + dy); g.restore();
    }
  }
  for (const line of net.lines) {
    if (!line.bulletAt) continue;
    const [x, y] = P(line.bulletAt);
    g.fillStyle = line.color; g.beginPath(); g.arc(x, y, 19, 0, 7); g.fill();
    g.fillStyle = line.bulletInk || '#fff'; g.font = '700 22px Inter, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(line.bullet || line.id, x, y + 1);
  }
}
