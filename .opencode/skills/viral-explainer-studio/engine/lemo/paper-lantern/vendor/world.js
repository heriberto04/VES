// Generic paper-cut set pieces: peaks, firs, a curved viaduct and a carriage sheet. Demo scene/shots/sign are not ported.
import * as THREE from 'three';
import { mulberry, lerp, TAU } from '/shared/lib.js';

export const PAPER = '#9a9a9a', BASE = new THREE.Color(PAPER).r;
export const tint = (m, hex, k = 1) => m.material.color.set(hex).multiplyScalar(k / BASE);
export const cut = (x, fn) => { x.save(); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; x.strokeStyle = '#000'; fn(); x.restore(); };

// snowy peaks: sharp-ish summits, carved contour slits that let the layer behind show through
export function peaks(x, o) {
  const { x0, x1, base, list, seed = 1 } = o, R = mulberry(seed);
  const h = u => { let y = 0; for (const [cx, hh, w] of list) { const d = Math.abs(u - cx) / w; y = Math.max(y, hh * Math.max(0, 1 - Math.pow(d, 1.25))); } return y; };
  x.beginPath(); x.moveTo(x0, base - .3);
  for (let u = x0; u <= x1 + .001; u += .0015) x.lineTo(u, base + h(u) + .0008 * Math.sin(u * 400 + seed));
  x.lineTo(x1, base - .3); x.closePath(); x.fill();
  cut(x, () => {   // snow line + ridge slits on each peak
    x.lineWidth = o.lw ?? .0007; x.lineCap = 'round';
    for (const [cx, hh, w] of list) {
      for (const f of [.72, .5]) { if (hh * f < .01) continue;
        x.beginPath(); let st = false;
        for (let u = cx - w; u <= cx + w; u += .0015) { const d = Math.abs(u - cx) / w, top = hh * Math.max(0, 1 - Math.pow(d, 1.25));
          const y = base + top * f + .004 * Math.sin(u * 160 + cx * 30); if (top * f > .004 && y < base + top - .003) { st ? x.lineTo(u, y) : x.moveTo(u, y); st = true; } else st = false; }
        x.stroke(); }
      x.beginPath(); x.moveTo(cx, base + hh - .004); x.lineTo(cx + w * .18 * (R() - .3), base + hh * .55); x.stroke();
    }
  });
}
// a row of conifers on a ridge line
export function firs(x, o) {
  const { x0, x1, base, h, gap, seed = 3, ground = .3 } = o, R = mulberry(seed);
  x.beginPath(); x.moveTo(x0, base - ground); x.lineTo(x0, base);
  for (let u = x0; u < x1; u += .002) x.lineTo(u, base + (o.roll ?? .004) * Math.sin(u * 23 + seed));
  x.lineTo(x1, base); x.lineTo(x1, base - ground); x.closePath(); x.fill();
  for (let u = x0 + R() * gap; u < x1; u += gap * (.6 + R() * .8)) {
    const hh = h * (.6 + R() * .6), w = hh * .32, by = base + (o.roll ?? .004) * Math.sin(u * 23 + seed) - .001;
    x.beginPath(); x.moveTo(u, by + hh);
    for (let k = 0; k < 4; k++) { const t0 = k / 4, t1 = (k + 1) / 4; x.lineTo(u + w * (.35 + .65 * t1), by + hh * (1 - t1)); x.lineTo(u + w * .3 * (1 - t1) + w * .12, by + hh * (1 - t1) + hh * .04); }
    x.lineTo(u + .0012, by - .002); x.lineTo(u - .0012, by - .002);
    for (let k = 3; k >= 0; k--) { const t1 = (k + 1) / 4; x.lineTo(u - w * .3 * (1 - t1) - w * .12, by + hh * (1 - t1) + hh * .04); x.lineTo(u - w * (.35 + .65 * t1), by + hh * (1 - t1)); }
    x.closePath(); x.fill();
  }
}
// the track: flat through the halt, then a gentle curve down across the valley (by x, metres)
const TY = x => { const s = Math.max(0, (x + .15) / .48); return -.006 - .045 * s * s; };
const TRACK = u => { const x = lerp(-.15, .33, u); return [x, TY(x)]; };   // u: the valley part only (viaduct)
const slope = x => Math.atan2(TY(x + .001) - TY(x - .001), .002);
// arc length along the track from x = -1 (for spacing the carriages)
const AX = [], AS = []; { let sAcc = 0, px = -1, py = TY(-1); for (let x = -1; x <= .7; x += .0005) { sAcc += Math.hypot(x - px, TY(x) - py); AX.push(x); AS.push(sAcc); px = x; py = TY(x); } }
const xAtS = s => { let lo = 0, hi = AS.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (AS[m] < s) lo = m; else hi = m; } return AX[lo]; };
const sAtX = x => AS[Math.min(AS.length - 1, Math.max(0, Math.round((x + 1) / .0005)))];
export function viaduct(x) {
  // the halt: a stone embankment and a platform edge, flat, left of the valley
  x.beginPath(); x.moveTo(-.4, TY(-.4) - .003); x.lineTo(-.15, TY(-.15) - .003); x.lineTo(-.15, -.2); x.lineTo(-.4, -.2); x.closePath(); x.fill();
  x.fillRect(-.36, -.012, .2, .004);                                                 // platform edge
  cut(x, () => { x.lineWidth = .0005; for (let r = 0; r < 6; r++) for (let c = 0; c < 14; c++) { const yy = -.02 - r * .008, xx = -.38 + c * .016 + (r % 2) * .008; x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx + .012, yy); x.stroke(); } });
  // deck and spandrel band along the curve, round arches cut out between the piers, piers down into the valley
  const n = 22;
  x.beginPath();
  for (let i = 0; i <= 200; i++) { const [px, py] = TRACK(i / 200); i ? x.lineTo(px, py - .003) : x.moveTo(px, py - .003); }
  for (let i = 200; i >= 0; i--) { const [px, py] = TRACK(i / 200); x.lineTo(px, py - .03); }
  x.closePath(); x.fill();
  for (let i = 0; i <= n; i++) { const [px, py] = TRACK(i / n); x.beginPath(); x.moveTo(px - .004, py - .02); x.lineTo(px - .0055, -.2); x.lineTo(px + .0055, -.2); x.lineTo(px + .004, py - .02); x.closePath(); x.fill(); }
  cut(x, () => {
    for (let i = 0; i < n; i++) { const [ax, ay] = TRACK(i / n), [bx, by] = TRACK((i + 1) / n), cx = (ax + bx) / 2, cy = (ay + by) / 2, w = (bx - ax) / 2 - .005;
      x.beginPath(); x.ellipse(cx, cy - .031, w, .019, 0, 0, Math.PI); x.fill(); }
    x.lineWidth = .0006; for (let i = 0; i < 160; i++) { const [px, py] = TRACK(i / 160); x.beginPath(); x.moveTo(px - .0012, py - .007); x.lineTo(px + .0012, py - .007); x.stroke(); }   // a row of small slits under the rail
  });
}
// one carriage, local frame: x along the track, y up from the rail
export function car(x, g, L, H, loco) {
  const c = x || g;
  if (x) {
    x.beginPath(); x.roundRect(-L / 2, H * .14, L, H * .86, H * .16); x.fill();
    x.fillRect(-L / 2 + L * .03, H * 1.0, L * .94, H * .1);                                    // roof line
    for (const k of [-.36, -.24, .24, .36]) { x.beginPath(); x.arc(L * k, H * .1, H * .11, 0, TAU); x.fill(); }
    cut(x, () => { x.fillRect(-L / 2, H * .38, L, H * .035); });                                // waist line, cut through
    if (loco) { x.beginPath(); x.moveTo(L / 2 - .001, H * .14); x.quadraticCurveTo(L / 2 + L * .32, H * .2, L / 2 + L * .14, H * .98); x.lineTo(L / 2 - .001, H * .98); x.closePath(); x.fill(); }
  }
  const win = (dx) => c.fillRect(dx, H * .5, L * .07, H * .3);
  if (g) g.fillStyle = '#fff';
  if (x) { x.save(); x.fillStyle = '#c8a070'; for (let k = 0; k < (loco ? 2 : 8); k++) win(-L / 2 + L * (.07 + k * .112)); x.restore(); }   // window panes: pale paper, lit by the glow map
  else for (let k = 0; k < (loco ? 2 : 8); k++) win(-L / 2 + L * (.07 + k * .112));
  if (loco && g) { g.beginPath(); g.arc(L / 2 + L * .2, H * .45, H * .09, 0, TAU); g.fill(); }
}


export const trackY = TY;
export const trackPoint = TRACK;
export const trackSlope = slope;
export const trackAtArc = xAtS;
export const arcAtX = sAtX;
