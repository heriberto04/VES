// VES film test scene (original): save crystal shrine, dialog window, pixel font.
import { FB, C, LUT, makeOut, hash } from '/vendor/px.js';
import { drawChar, scarfTail } from '/vendor/sprites.js';
import { crystal, halo, pedestal, door } from '/vendor/props.js';
import { dialog, battleMsg, saveMenu } from '/vendor/ui.js';
import { text, textOutlined } from '/vendor/font.js';
export const DUR = 5;
const gl = document.getElementById('gl');
const fb = new FB(), out = makeOut(gl);
export function frame(t) {
  fb.clear(C.ink);
  fb.gradV(0, 0, 320, 180, [C.ink, C.night, C.dslate, C.slate]);
  for (let i = 0; i < 90; i++) { const x = hash(i,1)*320, y = hash(i,2)*90; if (Math.floor(t*2+i)%3) fb.px(x, y, i%5?C.steel:C.white); }
  // brick shrine wall
  for (let y = 26; y < 150; y += 8) for (let x = 36; x < 284; x += 16) {
    const off = (y/8)%2 ? 8 : 0;
    fb.rect(x+off-8, y, 15, 7, (x+y)%3 ? C.dslate : C.slate);
    fb.hline(x+off-8, x+off+6, y, C.steel);
  }
  door(fb, 132, 34, 56, 98, Math.min(1, t*.35), t, 1);
  halo(fb, 160, 86, 34 + Math.sin(t*3)*3, .9);
  pedestal(fb, 160, 132);
  const cr = crystal(Math.floor(t*8));
  fb.blit(cr, 160 - (cr.w>>1), 104 - cr.h);
  fb.rect(0, 132, 320, 48, C.night);
  fb.dither(0, 132, 320, 20, (x,y)=> (y-132)/20, C.dslate, C.ink);
  const pose = t < 2.4 ? 'walk' + (Math.floor(t*6)%4) : 'lookup';
  const hx = Math.round(70 + Math.min(t,2.4)*22), hy = 146;
  scarfTail(fb, hx-4, hy-24, t, .6, 1);
  const spr = drawChar('arlo', pose, { t });
  fb.blit(spr, hx - spr.ox, hy - spr.oy);
  const spr2 = drawChar('wren', t < 2.4 ? 'idle' : 'cast', { t });
  fb.blit(spr2, 238 - spr2.ox, 146 - spr2.oy);
  textOutlined(fb, 'THE LAST SAVE POINT', 103, 8, C.white, C.navy, 1);
  dialog(fb, { text: 'Touch the crystal to save your journey before the road ahead.', t: Math.max(0, t-.4), cps: 42 });
  if (t > 3.4) saveMenu(fb, 252, 84, t, t > 4.2);
  out.present(fb, LUT.full); out.show();
}
