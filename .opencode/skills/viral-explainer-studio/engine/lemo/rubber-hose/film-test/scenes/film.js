// VES film test scene (original): painted kitchen plate, mug + cube dance, 4:3 film gate.
import * as T from '/vendor/toon.js';
import { mug, cube, P } from '/vendor/chars.js';
import { paintKitchen, drawBG } from '/vendor/bg.js';
import { clock, toaster, faucet, plate } from '/vendor/cast.js';
import { fatTitle, subPlate } from '/vendor/ui.js';
import { makeFilm, post } from '/vendor/film.js';
export const DUR = 5;
const gl = document.getElementById('gl');
const F = makeFilm(gl);
T.init(F.scene);
const kitchen = paintKitchen();
T.init(F.scene);
export function frame(t) {
  T.frame(t);
  const sg = F.sg; sg.setTransform(1,0,0,1,0,0); sg.fillStyle = P.paper; sg.fillRect(0,0,1920,1080);
  const cam = { x: 1400 + Math.sin(t*.5)*60, y: 660, z: .8 };
  drawBG(sg, kitchen, cam);
  T.reset(); T.translate(960, 540); T.scale(cam.z); T.translate(-cam.x, -cam.y);
  const bounce = Math.abs(Math.sin(t*5.2));
  mug({ x: 1260, y: 1020 - bounce*46, k: 1.55, sy: 1 - bounce*.06, lean: Math.sin(t*5.2)*.05,
        armL:{x:-190, y:-330+Math.sin(t*10)*26, hand:'wave'}, armR:{x:200, y:-300+Math.cos(t*10)*26, hand:'open'},
        mouth:{type:'beam'}, blush:true, steam:'lazy', t });
  cube({ x: 1720, y: 1035 - Math.abs(Math.sin(t*5.2+1.4))*30, k: 1.45, mouth:{type:'grin'},
         armL:{x:-120,y:-190,hand:'wave'}, armR:{x:125,y:-160}, t });
  clock(760, 240, 1.2, Math.sin(t*3)*.04, {});
  toaster(520, 640, 1.1, 0, {}); faucet(2100, 560, 1.1, 0, {}); plate(1020, 300, 1, 0, {});
  T.reset();
  fatTitle(sg, 'MUG DANCE', 960, 120, 92, { font:'Georgia, serif' });
  subPlate(sg, 'a rubber-hose kitchen number', 960, 1005, { size: 36 });
  post(F, t, {});
}
