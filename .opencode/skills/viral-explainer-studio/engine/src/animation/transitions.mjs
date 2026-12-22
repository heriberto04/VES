export function clamp(v,a=0,b=1){ return Math.max(a,Math.min(b,v)); }
export function easeInOut(t){ t=clamp(t); return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2; }
export function computeTransition({name='fade', t=0, duration=1, width=1920, height=1080}){
  const inDur=Math.min(0.7,duration*0.22); const outDur=Math.min(0.7,duration*0.18);
  const pIn=clamp(t/Math.max(.001,inDur)); const pOut=clamp((duration-t)/Math.max(.001,outDur));
  let alpha=Math.min(easeInOut(pIn),easeInOut(pOut)); let dx=0,dy=0,scale=1,flash=0;
  const n=String(name||'fade').toLowerCase();
  if(n.includes('slide')||n.includes('wipe')||n.includes('push')){ dx=(1-easeInOut(pIn))*width*0.04; alpha=Math.min(1,alpha+0.08); }
  else if(n.includes('cut')){ alpha = pOut < 0.06 ? easeInOut(pOut/0.06) : 1; }
  else if(n.includes('zoom')){ scale = 0.965 + 0.035*easeInOut(pIn); }
  else if(n.includes('match')){ dx=(1-easeInOut(pIn))*width*0.015; scale=0.985+0.015*easeInOut(pIn); }
  else if(n.includes('glitch')){ dx=(1-easeInOut(pIn))*Math.sin(t*60)*width*0.008; flash=(1-easeInOut(pIn))*0.12; }
  dx += (1-easeInOut(pOut))*width*0.004;
  return {alpha,dx,dy,scale,flash,name:n};
}
