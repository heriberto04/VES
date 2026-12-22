export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const easeInOut=(t)=>{t=clamp(t); return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;};
export function getCameraPlan({type='slow-push', duration=5, width=1920, height=1080, strength=1}){
  const p1=0.25, p2=0.75;
  const sample=(p)=>{
    let x=0,y=0,zoom=1,rot=0;
    if(type.includes('pull')||type.includes('zoom-out')) zoom=lerp(1.08,1.0,easeInOut(p));
    else if(type.includes('push')||type.includes('zoom')||type.includes('dolly')) zoom=lerp(1.0,1.085,easeInOut(p));
    else if(type.includes('pan-right')||type.includes('slide')) {x=lerp(-width*0.014,width*0.014,easeInOut(p)); zoom=1.03;}
    else if(type.includes('pan-left')) {x=lerp(width*0.014,-width*0.014,easeInOut(p)); zoom=1.03;}
    else if(type.includes('tilt-up')) {y=lerp(height*0.012,-height*0.012,easeInOut(p)); zoom=1.03;}
    else if(type.includes('orbit')) {x=Math.sin(p*Math.PI*2)*width*0.01; y=Math.cos(p*Math.PI*2)*height*0.006; zoom=1.04;}
    else if(type.includes('drift')||type.includes('float')) {x=(Math.sin(p*10)*0.5)*width*0.01; y=(Math.cos(p*8)*0.5)*height*0.008; zoom=1.02;}
    else if(type.includes('locked')||type.includes('static')) {zoom=1;}
    else {x=lerp(-width*0.004,width*0.004,easeInOut(p)); zoom=lerp(1.01,1.04,easeInOut(p));}
    return {x:x*strength,y:y*strength,zoom:1+(zoom-1)*strength,rot};
  };
  return {start:sample(0), mid:sample(p1), end:sample(1), duration, type};
}
