// VES film test scene (original): instruction-sheet layout, original owner + round helper bot.
import { PAL, textures, setClock, shape, ellipse, rrect, rect, star, sparkle, atom, boomerang, kidney, text, arrow, dashed, paperFinish, twos } from '/vendor/engine/toon.js';
import { drawOwner, drawPip, drawDock } from '/vendor/engine/chars.js';
import { icon } from '/vendor/engine/icons.js';
export const DUR = 5;
const g = document.getElementById('gl').getContext('2d');
textures();
export function frame(t) {
  const tt = twos(t); setClock(tt);
  g.setTransform(1,0,0,1,0,0); g.fillStyle = PAL.paper; g.fillRect(0,0,1920,1080);
  shape(g, boomerang(1700, 150, 150, .4), { fill: PAL.mustard, line: 4, seed: 5 });
  shape(g, kidney(120, 180, 80, -.3), { fill: PAL.tealL, line: 4, seed: 6 });
  atom(g, 1760, 880, 90, { seed: 7 });
  text(g, 'Meet Pip.', 960, 130, { font:'italic 700 64px Georgia, serif', fill: PAL.coralD, align:'center', plate: PAL.mustardL });
  text(g, 'Your New Helper Bot', 960, 225, { font:'700 92px Georgia, serif', align:'center', plate: PAL.tealL });
  text(g, 'SET UP IN 3 STEPS', 960, 290, { font:'700 34px sans-serif', align:'center', track: 8 });
  const steps = [['1','Place the dock','30 cm clear on each side','dock',PAL.blue],['2','Connect the app','Home Wi-Fi, 2.4 GHz','phone',PAL.mustard],['3','Press start','Hold for one second','start',PAL.avocado]];
  steps.forEach(([n,head,sub,ic,col],i)=>{
    const cx = 590 + i*430, cy = 470, bob = Math.sin(tt*3+i)*5;
    shape(g, ellipse(cx, cy+bob, 105, 105), { fill: col, line: 5, seed: 20+i });
    try { icon(g, ic, cx, cy+bob, 120, {}); } catch(e) {}
    shape(g, ellipse(cx-105, cy-105+bob, 34, 34), { fill: PAL.ink, line: 3, seed: 30+i });
    text(g, n, cx-105, cy-92+bob, { font:'700 44px sans-serif', fill: PAL.white, align:'center' });
    text(g, head, cx, 665, { font:'700 44px sans-serif', align:'center' });
    text(g, sub, cx, 712, { font:'32px sans-serif', fill: PAL.inkSoft, align:'center' });
    if (i<2) arrow(g, [cx+150, 470], [cx+330, 470], { u: Math.min(1, Math.max(0, t*.6-i*.3)), bob: (tt%1), bend:.25 });
  });
  drawOwner(g, { x: 215, y: 1010, s: .82, dir: 1, view:'q', face:'happy', armF:{a1:-.7+Math.sin(tt*4)*.12,a2:-.9}, handF:'point' }, tt);
  drawDock(g, 1330, 1010, 1.1);
  drawPip(g, 1560 + Math.sin(tt*1.4)*70, 1000, { s: 1.15, view:'side' });
  dashed(g, [[1420,1030],[1500,1030],[1650,1030]], 5, 16, 12, tt*40, PAL.inkSoft);
  star(g, 700, 860, 46, { fill: PAL.coral, seed: 9 });
  sparkle(g, 1150, 830, 40, { seed: 10 }); sparkle(g, 240, 300, 34, { seed: 11 });
  shape(g, rrect(660, 790, 600, 64, 12), { fill: PAL.pink, line: 4, seed: 12 });
  text(g, 'Pick up loose cables first.', 960, 833, { font:'700 36px sans-serif', align:'center' });
  paperFinish(g, 1920, 1080, 1);
}
