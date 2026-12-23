// VES film test scene (original): stage + pixel sub-look inside TV + HUD.
import { setCtx, P } from '/vendor/toon.js';
import { drawStage } from '/vendor/stage.js';
import { fuse, command, stamp } from '/vendor/hud.js';
import * as PX from '/vendor/g_pixel.js';
export const DUR = 5;
const g = document.getElementById('gl').getContext('2d');
setCtx(g);
export function frame(t) {
  g.setTransform(1,0,0,1,0,0);
  drawStage(g, t, { lives: 3, stage: 2, marqueeText:'DODGE THE ROCKS', sub:1,
    tick:{ face:'grin', pose:'present' }, dot:{ x: 1250, y: 1010, s: 1.15, face:'cheer', pose:'jump' },
    confetti: t > 3 ? 3 : undefined });
  // pixel sub-look inset (its own framebuffer, presented scaled)
  g.save(); g.beginPath(); g.roundRect(576, 284, 768, 432, 16); g.clip(); g.translate(576, 284); g.scale(.4,.4);
  PX.sceneDodge(g, Math.min(t, 4.6), {}); g.restore();
  fuse(g, Math.min(1, t/5), 5, t, {});
  if (t > 3.1) stamp(g, true, 1450, 300, t - 3.1, 1.1);
}
