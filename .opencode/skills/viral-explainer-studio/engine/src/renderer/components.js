(function(){
  const VES=window.VES=window.VES||{}; const M=VES.math;
  const {clamp,lerp,smooth,easeOut,easeInOut,spring,noise1,noise2,hash,roundRect,wrapLines,rgba,pick}=M;

  function pal(scene){
    return (scene.palette && scene.palette.length && scene.palette) || (scene.style && scene.style.palette) || ['#0b1020','#13233d','#f4b860','#7dd3fc','#f8fafc'];
  }
  function W(){ return (window.__CFG__||{}).width||1920; }
  function H(){ return (window.__CFG__||{}).height||1080; }
  function isVert(){ return H()>W(); }

  function bg(ctx,scene,t,p){
    const P=pal(scene), w=W(), h=H();
    const g=ctx.createLinearGradient(0,0,w*0.2,h); g.addColorStop(0,P[0]||'#0b1020'); g.addColorStop(.55,P[1]||'#13233d'); g.addColorStop(1,'#020617');
    ctx.fillStyle=g; ctx.fillRect(0,0,w,h);
    const glow=ctx.createRadialGradient(w*(0.7+Math.sin(t*0.1)*0.05),h*0.28,10,w*0.7,h*0.3,Math.max(w,h)*0.5);
    glow.addColorStop(0,rgba(P[2]||'#f4b860',0.18)); glow.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=glow; ctx.fillRect(0,0,w,h);
    const mood=(scene.mood||scene.lighting?.mood||'').toLowerCase();
    // stars/dust parallax layers
    for(let layer=0; layer<3; layer++){
      const count=Math.floor((w*h)/ (layer===0?26000:42000));
      ctx.fillStyle='#fff';
      for(let i=0;i<count;i++){
        const spd=(layer+1)*3; const x=((hash(i*3.7+layer*99)*w + t*spd*(0.2+hash(i))) % (w+20) + (w+20))%(w+20)-10;
        const y=((hash(i*9.1+layer*77)*h + Math.sin(t*0.2+i)*2) % (h+20) + (h+20))%(h+20)-10;
        ctx.globalAlpha=(0.05+hash(i*2.1)*0.18)*(0.5+layer*0.25); ctx.beginPath(); ctx.arc(x,y,0.5+hash(i*5.3)*1.8*(0.6+layer*0.2),0,Math.PI*2); ctx.fill();
      }
    }
    ctx.globalAlpha=1;
    // grid / technical lines
    if(mood.includes('tech')||mood.includes('space')||mood.includes('data')||scene.type==='diagram'||scene.type==='chart'){
      ctx.save(); ctx.strokeStyle=rgba(P[3]||'#7dd3fc',0.08); ctx.lineWidth=1;
      const step=Math.max(70, Math.floor(Math.min(w,h)/10)); const off=(t*14)%step;
      for(let x=-step+off;x<w+step;x+=step){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,h); ctx.stroke(); }
      for(let y=-step+off;y<h+step;y+=step){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke(); }
      ctx.restore();
    }
    // horizon / atmosphere band
    ctx.save(); ctx.globalAlpha=0.10; ctx.fillStyle=P[3]||'#7dd3fc';
    for(let i=0;i<4;i++){ const yy=h*(0.62+i*0.08) + Math.sin(t*0.35+i*0.7)*h*0.008; ctx.fillRect(0,yy,w,h*0.012); }
    ctx.restore();
    // top accent
    ctx.fillStyle=P[2]||'#f4b860'; ctx.globalAlpha=0.9; ctx.fillRect(0,0,w,Math.max(4,h*0.006)); ctx.globalAlpha=1;
  }

  function particles(ctx,scene,t,p,opts={}){
    const P=pal(scene), w=W(), h=H();
    const count=opts.count ?? Math.floor(clamp((w*h)/20000, 24, 120));
    const color=opts.color || P[3] || '#7dd3fc'; const speed=opts.speed ?? 10; const alpha=opts.alpha ?? 0.25; const dir=opts.dir||'float';
    ctx.save(); ctx.fillStyle=color;
    for(let i=0;i<count;i++){
      let x,y; const r=(opts.size||2)*(0.4+hash(i*5.7)*1.8);
      if(dir==='rise'){ x=(hash(i*17.1)*w + Math.sin(t*0.4+i)*18); y=((h+20 - ((t*speed*(0.4+hash(i))+hash(i*19.3)*h) % (h+40)))); }
      else if(dir==='fall'){ x=(hash(i*17.1)*w + Math.sin(t*0.3+i)*10); y=(((t*speed*(0.4+hash(i))+hash(i*19.3)*h) % (h+40))-20); }
      else { const vx=(hash(i*13.7)-.5)*speed; const vy=(hash(i*7.9)-.5)*speed*0.35; x=((hash(i*17.1)*w + t*vx) % (w+40) + (w+40))%(w+40)-20; y=((hash(i*19.3)*h + t*vy + Math.sin(t*0.5+i)*10) % (h+40) + (h+40))%(h+40)-20; }
      ctx.globalAlpha=alpha*(0.2+hash(i*2.3)*0.8); ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }

  function vignette(ctx,strength=0.45){
    const w=W(),h=H(); const g=ctx.createRadialGradient(w/2,h*0.45,Math.min(w,h)*0.2,w/2,h/2,Math.max(w,h)*0.75);
    g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,`rgba(0,0,0,${strength})`); ctx.fillStyle=g; ctx.fillRect(0,0,w,h);
  }

  function frame(ctx,scene){
    const P=pal(scene), w=W(),h=H(); ctx.save(); ctx.strokeStyle='rgba(255,255,255,0.08)'; ctx.lineWidth=2; roundRect(ctx,w*0.03,h*0.03,w*0.94,h*0.94,24); ctx.stroke(); ctx.restore();
  }

  function caption(ctx,scene,t,p){
    // Narration may span an entire scene; it is not a synchronized caption.
    const P=pal(scene), w=W(),h=H(); const text=scene.caption||'';
    if(!text) return;
    const fontSize=Math.floor(h*(isVert()?0.03:0.03));
    ctx.font=`600 ${fontSize}px Arial, sans-serif`;
    const lines=wrapLines(ctx,text,w*0.82,2);
    const lh=fontSize*1.35; const bh=lines.length*lh+h*0.03; const by=h*0.9-bh/2;
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    ctx.strokeStyle='rgba(0,0,0,0.95)';ctx.lineWidth=Math.max(2,fontSize*.13);
    ctx.shadowColor='rgba(0,0,0,.75)';ctx.shadowBlur=fontSize*.18;ctx.shadowOffsetY=fontSize*.045;
    lines.forEach((l,i)=>ctx.strokeText(l,w/2,by+h*0.018+lh/2+i*lh));
    ctx.shadowColor='transparent';ctx.fillStyle='#fff';
    lines.forEach((l,i)=>ctx.fillText(l,w/2,by+h*0.018+lh/2+i*lh));
    ctx.restore();
  }

  function heading(ctx,scene,t,p){
    const P=pal(scene), w=W(),h=H(); const text=scene.heading||'';
    if(!text) return;
    const a=easeOut(clamp(p*3));
    ctx.save(); ctx.globalAlpha=a; ctx.fillStyle=P[4]||'#fff'; ctx.textAlign='left'; ctx.textBaseline='alphabetic';
    let fontSize=Math.floor(h*0.034);
    ctx.font=`700 ${fontSize}px Arial, sans-serif`;
    while(ctx.measureText(text).width>w*0.88 && fontSize>Math.floor(h*0.02)){
      fontSize--; ctx.font=`700 ${fontSize}px Arial, sans-serif`;
    }
    ctx.fillText(text,w*0.06,h*0.09,w*0.88);
    ctx.globalAlpha=a*0.7; ctx.fillStyle=P[2]||'#f4b860'; ctx.fillRect(w*0.06,h*0.105,Math.min(w*0.22,ctx.measureText(text).width),3);
    ctx.restore();
  }

  function kineticText(ctx,text,x,y,maxW,opts={}){
    const w=W(),h=H(); const baseSize=opts.fontSize||Math.floor(h*0.04); let fontSize=baseSize; const color=opts.color||'#fff'; const align=opts.align||'center';
    ctx.save(); ctx.textAlign=align; ctx.textBaseline='alphabetic'; ctx.fillStyle=color;
    if(opts.shrinkToFit){
      const maxLines=opts.maxLines||4;
      do {
        ctx.font=`${opts.weight||700} ${fontSize}px ${opts.font||'Arial, sans-serif'}`;
        const lines=wrapLines(ctx,text,maxW,10000);
        if(lines.length<=maxLines && lines.every(line=>ctx.measureText(line).width<=maxW)) break;
        fontSize=Math.max(8,Math.floor(fontSize*0.9));
      } while(fontSize>8);
    }
    ctx.font=`${opts.weight||700} ${fontSize}px ${opts.font||'Arial, sans-serif'}`;
    const mode=opts.mode||'fade-up'; const p=clamp(opts.p??1);
    const lines=wrapLines(ctx,text,maxW,opts.maxLines||4); const lh=opts.lineHeight ? opts.lineHeight*fontSize/baseSize : fontSize*1.25;
    lines.forEach((line,i)=>{
      const lp=clamp((p - i*0.08)*1.4);
      if(mode==='type'){
        const chars=Math.max(1, Math.floor(line.length*easeOut(p)));
        const s=line.slice(0,chars); ctx.globalAlpha=0.95; ctx.fillText(s,x,y+i*lh);
      } else if(mode==='word-pop'){
        const words=line.split(' '); let cx=x; if(align==='center'){ const total=ctx.measureText(line).width; cx=x-total/2; ctx.textAlign='left'; }
        let offset=0; words.forEach((word,wi)=>{ const wp=clamp((p - (i*2+wi)*0.04)*3); const sc=0.8+0.2*spring(wp,8,0.4); ctx.save(); ctx.globalAlpha=clamp(wp); const ww=ctx.measureText(word+' ').width; ctx.translate(cx+offset+ww/2,y+i*lh); ctx.scale(sc,sc); ctx.fillText(word, -ww/2,0); ctx.restore(); offset+=ww; });
        if(align==='center') ctx.textAlign='center';
      } else { // fade-up
        const dy=(1-easeOut(lp))*fontSize*0.6; ctx.globalAlpha=easeOut(lp); ctx.fillText(line,x,y+i*lh+dy);
      }
    });
    ctx.restore();
  }

  function bullets(ctx,items,x,y,w,h,p,P,opts={}){
    ctx.save(); ctx.textAlign='left'; ctx.textBaseline='alphabetic';
    const fontSize=opts.fontSize||Math.floor(H()*0.028); ctx.font=`${opts.weight||400} ${fontSize}px Arial, sans-serif`;
    (items||[]).slice(0,opts.max||5).forEach((item,i)=>{
      const a=easeOut(clamp((p - 0.08 - i*0.1)*2.2)); const yy=y+i*h;
      ctx.globalAlpha=a; ctx.fillStyle=P[2]||'#f4b860'; ctx.beginPath(); ctx.arc(x+8, yy-fontSize*0.3, Math.max(3,fontSize*0.12),0,Math.PI*2); ctx.fill();
      ctx.fillStyle=opts.color||P[4]||'#fff';
      const lines=wrapLines(ctx,String(item),w-30,2); lines.forEach((ln,li)=>ctx.fillText(ln,x+28,yy+li*fontSize*1.25));
    });
    ctx.restore(); ctx.globalAlpha=1;
  }

  function labelChip(ctx,text,x,y,opts={}){
    const P=opts.palette||['#0b1020','#13233d','#f4b860','#7dd3fc','#f8fafc'];
    ctx.save(); ctx.font=`700 ${opts.fontSize||Math.floor(H()*0.022)}px Arial`; const pad=opts.pad||14; const tw=ctx.measureText(text).width;
    ctx.fillStyle=opts.bg||rgba(P[1]||'#13233d',0.85); roundRect(ctx,x,y,tw+pad*2,(opts.fontSize||Math.floor(H()*0.022))+16,10); ctx.fill();
    ctx.strokeStyle=opts.stroke||rgba(P[2]||'#f4b860',0.7); ctx.stroke(); ctx.fillStyle=opts.color||P[4]||'#fff'; ctx.textAlign='left'; ctx.textBaseline='middle'; ctx.fillText(text,x+pad,y+((opts.fontSize||Math.floor(H()*0.022))+16)/2); ctx.restore();
  }

  VES.render={pal,W,H,isVert,bg,particles,vignette,frame,caption,heading,kineticText,bullets,labelChip};
})();
