// Bauhaus Shapes kit: generic primitives extracted from upstream index.html
// (palette roles, disc/poly/rect/line/arc/cross/text/measure/runs, ink-on-card
// tooth finish). Demo film/frames/story in film.js + index.html not ported.
// Only circles, rings, squares, triangles, arcs, straight lines; hard edges.
import { mulberry, clamp, lerp } from '/shared/lib.js';
export const W = 1920, H = 1080, TAU = Math.PI * 2;
export const PALS = {
  klein:  { name:'Klein',  paper:'#F8F7F3', red:'#0E9F7A', blue:'#2138C8', yel:'#F4E04D', tint:'#D5DCEE', ink:'#161C3A', light:'#F8F7F3' },
  sorbet: { name:'Sorbet', paper:'#F5E8E1', red:'#E9476B', blue:'#3552E8', yel:'#F6B12F', tint:'#94D3BF', ink:'#1F3340', light:'#F5E8E1' },
};
export function makeKit(g, P = PALS.klein) {
  const SANS = '"BH Sans",sans-serif';
  const disc=(x,y,r,col)=>{ if(r<=0)return; g.fillStyle=col; g.beginPath(); g.arc(x,y,r,0,TAU); g.fill(); };
  const poly=(pts,col)=>{ g.fillStyle=col; g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); g.fill(); };
  const rect=(x,y,w,h,col)=>{ g.fillStyle=col; g.fillRect(x,y,w,h); };
  const line=(pts,col,w=5)=>{ g.strokeStyle=col; g.lineWidth=w; g.lineCap='butt'; g.lineJoin='round'; g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.stroke(); };
  const arc=(x,y,r,a0,a1,col,w=5)=>{ g.strokeStyle=col; g.lineWidth=w; g.lineCap='butt'; g.beginPath(); g.arc(x,y,r,a0,a1); g.stroke(); };
  const ring=(x,y,r,col,w=5)=>arc(x,y,r,0,TAU,col,w);
  const cross=(x,y,col,s=14,w=2)=>{ line([[x-s,y],[x+s,y]],col,w); line([[x,y-s],[x,y+s]],col,w); };
  const text=(str,x,y,{size=40,weight=800,fam=SANS,col=P.ink,align='left',base='alphabetic',rot=0,track=0}={})=>{
    g.save(); g.translate(x,y); if(rot)g.rotate(rot); g.font=`${weight} ${size}px ${fam}`; g.fillStyle=col;
    g.textAlign=align; g.textBaseline=base; if('letterSpacing' in g)g.letterSpacing=track?`${track}px`:'0px';
    g.fillText(str,0,0); g.restore(); };
  const measure=(str,size,weight=800,fam=SANS,track=0)=>{ g.font=`${weight} ${size}px ${fam}`; if('letterSpacing' in g)g.letterSpacing=track?`${track}px`:'0px'; return g.measureText(str).width; };
  const runs=(parts,x,y,opt)=>{ let cx=x; for(const [s,col] of parts){ text(s,cx,y,{...opt,col}); cx+=measure(s,opt.size,opt.weight??800,opt.fam??SANS,opt.track??0); } return cx; };
  let TOOTH=null;
  const buildTooth=()=>{ const rnd=mulberry(11),N=new Float32Array(W*H),gw=48,gh=28;
    const grid=Array.from({length:(gw+1)*(gh+1)},()=>rnd()*2-1);
    const vn=(x,y)=>{ const fx=x/W*gw,fy=y/H*gh,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy;
      const s=t=>t*t*(3-2*t),a=grid[iy*(gw+1)+ix],b=grid[iy*(gw+1)+ix+1],c=grid[(iy+1)*(gw+1)+ix],d=grid[(iy+1)*(gw+1)+ix+1];
      return lerp(lerp(a,b,s(tx)),lerp(c,d,s(tx)),s(ty)); };
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){ const fibre=Math.sin(x*0.013+y*0.0035+Math.sin(y*0.002)*3)*0.5+Math.sin(x*0.0021-y*0.011)*0.5;
      N[y*W+x]=(rnd()-0.5)+fibre*0.14+vn(x,y)*0.22; } return N; };
  const finish=()=>{ if(!TOOTH)TOOTH=buildTooth(); const img=g.getImageData(0,0,W,H),d=img.data;
    for(let i=0,p=0;i<d.length;i+=4,p++){ const n=TOOTH[p],lum=(d[i]*0.3+d[i+1]*0.59+d[i+2]*0.11)/255,amp=7.5-lum*2.5;
      d[i]=clamp(d[i]+n*amp,0,255); d[i+1]=clamp(d[i+1]+n*amp,0,255); d[i+2]=clamp(d[i+2]+n*amp*0.85,0,255); }
    g.putImageData(img,0,0); };
  return { g, P, W, H, SANS, disc, poly, rect, line, arc, ring, cross, text, measure, runs, finish };
}
