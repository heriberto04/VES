(function(){
  const VES = (window.VES = window.VES || {});
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const smooth=(t)=>{t=clamp(t); return t*t*(3-2*t);};
  const easeOut=(t)=>1-Math.pow(1-clamp(t),3);
  const easeIn=(t)=>{t=clamp(t); return t*t*t;};
  const easeInOut=(t)=>{t=clamp(t); return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;};
  // Adapted from Lemo-Opuscar's MIT-licensed Swiss-motion easing solver.
  // See engine/LEMO-OPUSCAR-MIT.txt.
  function cubicBezier(x1,y1,x2,y2){
    const bx=u=>3*(1-u)*(1-u)*u*x1+3*(1-u)*u*u*x2+u*u*u;
    const by=u=>3*(1-u)*(1-u)*u*y1+3*(1-u)*u*u*y2+u*u*u;
    return t=>{
      if(t<=0)return 0;if(t>=1)return 1;
      let lo=0,hi=1,u=t;
      for(let i=0;i<30;i++){const x=bx(u);if(Math.abs(x-t)<1e-6)break;if(x<t)lo=u;else hi=u;u=(lo+hi)/2;}
      return by(u);
    };
  }
  const swissEase=cubicBezier(.7,0,.2,1);
  function connectorEndpoints(a,b,vertical){
    return vertical?{x1:a.x+a.w/2,y1:a.y+a.h,x2:b.x+b.w/2,y2:b.y}:
      {x1:a.x+a.w,y1:a.y+a.h/2,x2:b.x,y2:b.y+b.h/2};
  }
  const spring=(t,k=7,z=.35,d=1.6)=>{t=Math.max(0,t); const w=k*Math.sqrt(Math.max(0.001,1-z*z)); return 1-Math.exp(-z*k*t)*Math.cos(w*t*d);};
  const hash=(n)=>{const x=Math.sin(n*127.1+311.7)*43758.5453; return x-Math.floor(x);};
  const noise1=(x)=>{const i=Math.floor(x),f=x-i,u=f*f*(3-2*f); return lerp(hash(i),hash(i+1),u);};
  const noise2=(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
    const a=hash(xi+yi*57), b=hash(xi+1+yi*57), c=hash(xi+(yi+1)*57), d=hash(xi+1+(yi+1)*57); return lerp(lerp(a,b,u),lerp(c,d,u),v);};
  function wrapLines(ctx,text,maxWidth,maxLines=4){
    const words=String(text||'').replace(/\s+/g,' ').trim().split(' ').filter(Boolean);
    if(!words.length) return [''];
    let line=''; const lines=[];
    for(let n=0;n<words.length;n++){ const test=line?line+' '+words[n]:words[n]; if(ctx.measureText(test).width>maxWidth && line){lines.push(line); line=words[n];} else line=test; }
    if(line) lines.push(line);
    if(lines.length<=maxLines) return lines;
    const trimmed=lines.slice(0,maxLines); const last=trimmed[maxLines-1];
    trimmed[maxLines-1]=last.length>3?last.slice(0,Math.max(3,last.length-3))+'...':last;
    return trimmed;
  }
  function roundRect(ctx,x,y,w,h,r){r=Math.min(r,w/2,h/2); ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();}
  function fitCover(srcW,srcH,dstW,dstH){ const sr=srcW/srcH, dr=dstW/dstH; let w=dstW,h=dstH; if(sr>dr){h=dstH; w=h*sr;} else {w=dstW; h=w/sr;} return {x:(dstW-w)/2,y:(dstH-h)/2,w,h}; }
  function rgba(hex,a){ if(!hex) return `rgba(255,255,255,${a})`; if(hex.startsWith('rgb')) return hex; const h=hex.replace('#',''); const full=h.length===3?h.split('').map(c=>c+c).join(''):h; const n=parseInt(full,16); const r=(n>>16)&255,g=(n>>8)&255,b=n&255; return `rgba(${r},${g},${b},${a})`; }
  function pick(arr,i,def){ if(Array.isArray(arr) && arr.length) return arr[((i%arr.length)+arr.length)%arr.length]; return def; }
  VES.math={clamp,lerp,smooth,easeOut,easeIn,easeInOut,cubicBezier,swissEase,connectorEndpoints,spring,hash,noise1,noise2,wrapLines,roundRect,fitCover,rgba,pick};

  // Style/scene registration API (inspired by Money Story Studio registerStyle pattern,
  // adapted to VES namespace and scene-component architecture).
  VES.styles = VES.styles || {};
  VES.registerStyle = function registerStyle(name, def){
    if(!name || !def) throw new Error('registerStyle(name, def) required');
    VES.styles[name] = { name, ...def };
    return VES.styles[name];
  };
  VES.getStyle = function getStyle(name){ return VES.styles[name] || null; };
  VES.listStyles = function listStyles(){ return Object.keys(VES.styles).sort(); };
  VES.initScene = function initScene(scene){
    VES.__state = { scene: scene || null, seed: 0 };
    return VES.__state;
  };
})();
