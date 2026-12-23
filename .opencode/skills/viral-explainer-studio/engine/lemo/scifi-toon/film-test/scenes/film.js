// VES film test scene (original): lab, green portal, original sitcom rigs.
import * as T from '/vendor/toon.js';
import { vask, gary, coffeeCup } from '/vendor/chars.js';
import { lab, portal } from '/vendor/worlds.js';
export const DUR = 5;
const gl = document.getElementById('gl');
T.init(gl);
export function frame(t) {
  T.frame(t);
  T.reset(); T.screenRect('#a7c3b1');
  T.translate(960, 660); T.scale(.88); T.translate(-1100, -660);
  lab(t, { clockMin: 58, screen:'no', green: .4 });
  portal(1380, 460, 330, t, { open: Math.min(1, .35 + t*.25) });
  vask({ x: 1820, y: 920, s: 1.9, face: -1, bob: Math.sin(t*4)*5, t });
  gary({ x: 600, y: 930, s: 2.05, face: 1, nerv: .6, bob: Math.abs(Math.sin(t*6))*8, t });
  coffeeCup(1050, 700 + Math.sin(t*3)*12, 1.5, { happy: .8, arms: 1, t });
  T.reset();
  T.text('PORTAL COFFEE', 960, 105, { font:'900 88px sans-serif', fill:'#ffffff', outlineW: 14, outlineCol:'#1b1422' });
}
