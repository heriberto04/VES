// VES film test scene (original): neon night ride, generic sign words only.
import { canvas, vgrad, rgba } from '/vendor/cel.js';
import { PAL } from '/vendor/pal.js';
import { skylinePlate, streetPlate, drawLoop, reflectPlate } from '/vendor/bg.js';
import { riderSide, LAMPS } from '/vendor/rider.js';
import { rain, splashes, speedLines, flare, trail } from '/vendor/fx.js';
import { makePost } from '/vendor/post.js';
export const DUR = 5;
const gl = document.getElementById('gl');
const [scene, g] = canvas(1920, 1080), [glow, e] = canvas(1920, 1080);
const sky = skylinePlate(1920, 700, 9, 'night');
const street = streetPlate(1920, 780, 3, 'night');
const refl = reflectPlate(street, 300, .8);
const post = makePost(gl);
export function frame(t) {
  const P = PAL.night, drawing = Math.floor(t * 12);
  vgrad(g, 0, 0, 1920, 1080, [[0,'#05031c'],[.45,'#1c0f44'],[.75,'#3d1660'],[1,'#12082e']]);
  e.fillStyle = '#000'; e.fillRect(0,0,1920,1080);
  drawLoop(g, sky.c, 1920, -t*60, 60); drawLoop(e, sky.e, 1920, -t*60, 60);
  drawLoop(g, street.c, 1920, -t*620, 300); drawLoop(e, street.e, 1920, -t*620, 300);
  g.fillStyle = '#0a0618'; g.fillRect(0, 880, 1920, 200);
  drawLoop(g, refl.c, 1920, -t*620, 880); drawLoop(e, refl.e, 1920, -t*620, 880);
  speedLines(g, drawing, { type:'h', n:36, a:.35, col:'#bfe6ff' });
  const bob = Math.sin(t*9)*4, x = 900 + Math.sin(t*.7)*60;
  g.save(); g.translate(x, 940 + bob*.3); g.scale(1.05,1.05);
  riderSide(g, P, { ph: t*.9, wind: 1, bob, wheelA: t*14, speed: .9, rim:{c:'#ff5fa8',d:[4,-4]}, expr:'smile' });
  g.restore();
  trail(e, e, [[x+LAMPS.tail[0]*1.05, 940+LAMPS.tail[1]*1.05],[x-700, 560],[x-1300, 590]], '#ff2a4a', 7);
  flare(e, x+LAMPS.head[0]*1.05, 940+LAMPS.head[1]*1.05, .8, '#bfe6ff');
  rain(g, e, drawing, { n: 200, a: .3 });
  splashes(g, drawing, 900, 1060, 46);
  g.save(); g.font = 'italic 900 92px sans-serif'; g.textAlign='center';
  g.shadowColor='#ff3fa4'; g.shadowBlur=34; g.fillStyle='#ffd7f2';
  g.fillText('NEON RIDE', 960, 170); g.shadowColor='#35e7ff'; g.fillStyle='#d9fbff';
  g.font='700 34px sans-serif'; g.fillText('A  N I G H T  D E L I V E R Y', 960, 232); g.restore();
  e.save(); e.font='italic 900 92px sans-serif'; e.textAlign='center'; e.fillStyle=rgba('#ff3fa4',.8); e.fillText('NEON RIDE',960,170); e.restore();
  post.render(scene, glow, Math.floor(t*24));
}
