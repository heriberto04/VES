import { clamp, hash } from './math.mjs';

export function particleSamples({count=40, t=0, width=1920, height=1080, speed=10, seed=0}){
  const out=[];
  for(let i=0;i<count;i++){
    const n=i+seed*1000;
    const vx=(hash(n*13.7)-.5)*speed; const vy=(hash(n*7.9)-.5)*speed*0.35;
    const x=((hash(n*17.1)*width + t*vx) % (width+40) + (width+40))%(width+40)-20;
    const y=((hash(n*19.3)*height + t*vy + Math.sin(t*0.5+n)*10) % (height+40) + (height+40))%(height+40)-20;
    const r=(0.4+hash(n*5.7)*1.8);
    out.push({x,y,r,a:clamp(0.2+hash(n*2.3)*0.8,0,1)});
  }
  return out;
}
