// VES film test scene (original VES layer): beat stage, original beans, no real branding.
import { stage, bean, cueCard, judge, notes, confetti, audience, scoreCard, outlinedText, BEAN_COLS, C } from '/vendor/ves.js';
export const DUR = 5;
const g = document.getElementById('gl').getContext('2d');
export function frame(t) {
  g.setTransform(1,0,0,1,0,0);
  stage(g, t, {});
  outlinedText(g, 'BEAT PARADE', 960, 205, { font:'900 104px sans-serif', fill: C.yellow, shadow:'rgba(24,16,48,.45)' });
  cueCard(g, 300, 430, 'CLAP!', 'on the beat', t, {});
  cueCard(g, 1620, 345, 'SPIN!', 'twice', t + .5, {});
  notes(g, t, {});
  const names = ['Pip','Bop','Mimi','Tico','Lula','Nico','Rex','Ada'];
  names.forEach((n,i)=>{
    const x = 255 + i*165, beat = Math.abs(Math.sin(t*3.4 + i*.7));
    bean(g, x, 880 - beat*46, BEAN_COLS[i], { s: .92, bounce: beat, arms: .4 + beat*.6, face: i%3?'grin':'sing', tag: n });
  });
  judge(g, t < 2.2 ? 'Great!' : 'Perfect!', 960, 380, t % 2.2, {});
  scoreCard(g, 1660, 615, 'SCORE', [['Beans','8'],['Combo','x'+(12+Math.floor(t*3))]], { w: 420 });
  confetti(g, t, .8, {});
  audience(g, t, {});
}
