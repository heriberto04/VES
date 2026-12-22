(function(){
  const VES=window.VES=window.VES||{}; const M=VES.math; const R=VES.render;
  const {clamp,lerp,smooth,easeOut,easeInOut,spring,noise1,hash,roundRect,wrapLines,rgba,pick}=M;

  function drawTitle(ctx,scene,t,p){
    const P=R.pal(scene), W=R.W(), H=R.H(), v=R.isVert();
    const cx=W*0.5, cy=H*(v?0.38:0.46), r=Math.min(W,H)*(v?0.18:0.2);
    const subject=[scene.heading,scene.title,scene.narration,scene.visualDescription,...(scene.visualElements||[])].join(' ');
    const space=/\b(earth|space|orbit|satellites?|planets?|cosmos|astronauts?|rockets?)\b/i.test(subject);
    if(space){
    // orbital rings / pseudo-3d
    ctx.save(); ctx.translate(cx,cy);
    for(let i=0;i<3;i++){
      const ry=r*(0.42+i*0.12), rx=r*(0.95+i*0.12);
      ctx.strokeStyle=rgba(P[3],0.12+i*0.05); ctx.lineWidth=1.5; ctx.beginPath(); ctx.ellipse(0,0,rx,ry, -0.2, 0, Math.PI*2); ctx.stroke();
    }
    // planet
    const pg=ctx.createRadialGradient(-r*0.2,-r*0.2,r*0.1,0,0,r*0.55);
    pg.addColorStop(0,P[3]||'#7dd3fc'); pg.addColorStop(0.55,P[1]||'#13233d'); pg.addColorStop(1,'#020617');
    ctx.fillStyle=pg; ctx.beginPath(); ctx.arc(0,0,r*0.55,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle=rgba(P[4],0.12); ctx.lineWidth=2; ctx.beginPath(); ctx.arc(0,0,r*0.55,0,Math.PI*2); ctx.stroke();
    // orbiting objects
    for(let i=0;i<4;i++){ const a=t*(0.35+i*0.08)+i*Math.PI*2/4; const rx=r*(0.95+(i%2)*0.12), ry=r*(0.42+(i%2)*0.05); const x=Math.cos(a)*rx, y=Math.sin(a)*ry; const depth=(Math.sin(a)+1)/2; const sz=(4+depth*4)*(H/1080); ctx.globalAlpha=0.35+depth*0.65; ctx.fillStyle=i%2?P[2]:P[4]; ctx.beginPath(); ctx.arc(x,y,sz,0,Math.PI*2); ctx.fill(); if(i===0){ctx.strokeStyle=rgba(P[2],0.3); ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-r*0.2,y+r*0.12); ctx.stroke();} }
    ctx.restore();
    } else {
      // Abstract shapes avoid implying a space setting for unrelated topics.
      ctx.save(); ctx.translate(cx,cy); ctx.rotate(t*0.08);
      for(let i=0;i<3;i++){
        ctx.save(); ctx.rotate(i*Math.PI/6); ctx.strokeStyle=rgba(i%2?P[3]:P[2],0.3+i*0.1);
        ctx.lineWidth=Math.max(2,H*0.003); roundRect(ctx,-r*(0.65+i*0.12),-r*(0.65+i*0.12),r*(1.3+i*0.24),r*(1.3+i*0.24),r*0.15); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle=rgba(P[2],0.3); ctx.beginPath(); ctx.arc(0,0,r*0.2,0,Math.PI*2); ctx.fill(); ctx.restore();
    }
    // beam
    ctx.save(); ctx.globalAlpha=0.10+0.08*Math.sin(t*1.2); const grad=ctx.createLinearGradient(cx,cy,cx,H*0.9); grad.addColorStop(0,rgba(P[2],0.8)); grad.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=grad; ctx.beginPath(); ctx.moveTo(cx-r*0.5,cy); ctx.lineTo(W*0.68,H*0.88); ctx.lineTo(W*0.32,H*0.88); ctx.closePath(); ctx.fill(); ctx.restore();
    const title=scene.title || scene.heading || 'Untitled';
    const subtitle=scene.subtitle || scene.tagline || (scene.onScreenText&&scene.onScreenText[1]) || '';
    const kicker=(scene.onScreenText&&scene.onScreenText[0]) || scene.kicker || 'EXPLAINER';
    ctx.save(); ctx.textAlign='center'; ctx.fillStyle=P[2]; ctx.globalAlpha=easeOut(clamp(p*4)); ctx.font=`700 ${Math.floor(H*0.024)}px Arial`; ctx.fillText(String(kicker).toUpperCase(), W/2, H*(v?0.16:0.18)); ctx.restore();
    R.kineticText(ctx,title,W/2,H*(v?0.58:0.3),W*0.84,{fontSize:Math.floor(H*(v?0.055:0.072)),color:P[4],weight:900,mode:'word-pop',p:clamp((p-0.05)*1.3),maxLines:3,lineHeight:Math.floor(H*(v?0.065:0.082))});
    R.kineticText(ctx,subtitle,W/2,H*(v?0.72:0.72),W*0.76,{fontSize:Math.floor(H*(v?0.03:0.034)),color:'rgba(255,255,255,0.9)',weight:500,mode:'fade-up',p:clamp((p-0.2)*1.4),maxLines:3,lineHeight:Math.floor(H*(v?0.04:0.044))});
  }

  function drawDiagram(ctx,scene,t,p){
    const P=R.pal(scene), Wd=R.W(), Ht=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    const items=(scene.visualElements&&scene.visualElements.length?scene.visualElements:(scene.onScreenText||[])).slice(0,6);
    const cx=Wd*(v?0.5:0.34), cy=Ht*(v?0.36:0.56), rad=Math.min(Wd,Ht)*(v?0.2:0.22);
    // core glow
    ctx.save(); ctx.globalAlpha=easeOut(clamp(p*2)); const cg=ctx.createRadialGradient(cx,cy,rad*0.05,cx,cy,rad*0.5); cg.addColorStop(0,rgba(P[2],0.24)); cg.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=cg; ctx.beginPath(); ctx.arc(cx,cy,rad*0.55,0,Math.PI*2); ctx.fill();
    ctx.fillStyle=rgba(P[2],0.10); ctx.strokeStyle=rgba(P[2],0.85); ctx.lineWidth=3; ctx.beginPath(); ctx.arc(cx,cy,rad*0.36,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.restore();
    R.kineticText(ctx, scene.centerLabel || scene.subtitle || (scene.heading||'').split(' ').slice(0,3).join(' '), cx, cy+Ht*0.01, rad*0.62, {fontSize:Math.floor(Ht*0.03),p:clamp((p-0.1)*2),mode:'fade-up',maxLines:3,lineHeight:Math.floor(Ht*0.038),color:P[4]});
    items.forEach((item,i)=>{
      const a=(i/items.length)*Math.PI*2 - Math.PI/2 + Math.sin(t*0.15)*0.04;
      const x=cx+Math.cos(a)*rad, y=cy+Math.sin(a)*rad;
      const ap=easeOut(clamp((p-0.08-i*0.08)*2.2));
      ctx.save(); ctx.globalAlpha=ap; ctx.strokeStyle=rgba(P[3],0.75); ctx.lineWidth=2.5; ctx.beginPath(); ctx.moveTo(cx+Math.cos(a)*rad*0.38, cy+Math.sin(a)*rad*0.38); ctx.lineTo(x-Math.cos(a)*28,y-Math.sin(a)*28); ctx.stroke();
      const ah=10; ctx.fillStyle=P[3]; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-Math.cos(a-0.4)*ah*2, y-Math.sin(a-0.4)*ah*2); ctx.lineTo(x-Math.cos(a+0.4)*ah*2, y-Math.sin(a+0.4)*ah*2); ctx.closePath(); ctx.fill();
      const bw=Math.min(Wd*(v?0.52:0.2), 290), bh=Math.max(46,Ht*0.062); const bx=x-bw/2, by=y-bh/2;
      ctx.fillStyle='rgba(10,15,30,0.72)'; roundRect(ctx,bx,by,bw,bh,14); ctx.fill(); ctx.strokeStyle=rgba(P[2],0.45); ctx.lineWidth=1.5; ctx.stroke();
      ctx.fillStyle=P[4]; ctx.font=`600 ${Math.floor(Ht*0.024)}px Arial`; ctx.textAlign='center'; ctx.textBaseline='middle';
      const lines=wrapLines(ctx,String(item),bw-20,2); lines.forEach((ln,li)=>ctx.fillText(ln,x,y+(li-(lines.length-1)/2)*Ht*0.028));
      ctx.restore();
    });
    const reserve=v && !!window.__CFG__?.burnSubtitles;
    const bx=v?Wd*0.1:Wd*0.62, by=v?Ht*(reserve?0.55:0.66):Ht*0.28, bw=v?Wd*0.8:Wd*0.3;
    ctx.save(); ctx.globalAlpha=easeOut(clamp((p-0.15)*1.8)); ctx.fillStyle='rgba(255,255,255,0.05)'; roundRect(ctx,bx,by,bw,v?Ht*(reserve?0.16:0.2):Ht*0.46,20); ctx.fill(); ctx.strokeStyle='rgba(255,255,255,0.08)'; ctx.stroke(); ctx.restore();
    R.bullets(ctx, scene.onScreenText && scene.onScreenText.length ? scene.onScreenText : (scene.visualElements||[]).slice(0,4), bx+24, by+Ht*(reserve?0.035:0.05), bw-48, Ht*(reserve?0.033:0.055), p, P, {max:4,...(reserve?{fontSize:Math.floor(Ht*0.02)}:{})});
  }

  function drawOrbit(ctx,scene,t,p){
    const P=R.pal(scene), W=R.W(), H=R.H(), vertical=R.isVert();
    R.heading(ctx,scene,t,p);
    const cx=W*(vertical?0.5:0.43), cy=H*(vertical?0.38:0.54);
    const orbit=Math.min(W,H)*(vertical?0.32:0.34), planet=orbit*0.38;
    ctx.save();
    ctx.strokeStyle=rgba(P[3],0.65); ctx.lineWidth=Math.max(2,H*0.002);
    ctx.setLineDash([10,10]); ctx.beginPath(); ctx.arc(cx,cy,orbit,0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]);
    const earth=ctx.createRadialGradient(cx-planet*0.35,cy-planet*0.35,planet*0.05,cx,cy,planet);
    earth.addColorStop(0,P[3]); earth.addColorStop(0.55,P[1]); earth.addColorStop(1,'#020617');
    ctx.fillStyle=earth; ctx.beginPath(); ctx.arc(cx,cy,planet,0,Math.PI*2); ctx.fill();
    const angle=-0.7+t*0.35, ux=Math.cos(angle), uy=Math.sin(angle);
    const sx=cx+orbit*ux, sy=cy+orbit*uy, size=Math.max(8,H*0.018);
    ctx.save(); ctx.translate(sx,sy); ctx.rotate(angle+Math.PI/2);
    ctx.fillStyle=P[2]; ctx.fillRect(-size*0.45,-size*0.45,size*0.9,size*0.9);
    ctx.fillStyle=P[3]; ctx.fillRect(-size*1.6,-size*0.25,size, size*0.5); ctx.fillRect(size*0.6,-size*0.25,size,size*0.5);
    ctx.restore();
    function arrow(x1,y1,x2,y2,color){
      const a=Math.atan2(y2-y1,x2-x1), head=Math.max(10,H*0.015);
      ctx.strokeStyle=color; ctx.fillStyle=color; ctx.lineWidth=Math.max(3,H*0.004);
      ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x2,y2); ctx.lineTo(x2-head*Math.cos(a-0.5),y2-head*Math.sin(a-0.5));
      ctx.lineTo(x2-head*Math.cos(a+0.5),y2-head*Math.sin(a+0.5)); ctx.closePath(); ctx.fill();
    }
    arrow(sx,sy,sx-ux*orbit*0.43,sy-uy*orbit*0.43,P[2]);
    arrow(sx,sy,sx-uy*orbit*0.40,sy+ux*orbit*0.40,P[3]);
    ctx.textAlign='center'; ctx.fillStyle=P[4]; ctx.font=`700 ${Math.floor(H*(vertical?0.026:0.03))}px Arial`;
    ctx.fillText('EARTH',cx,cy+H*0.012);
    ctx.font=`600 ${Math.floor(H*(vertical?0.023:0.025))}px Arial`;
    if(vertical||!window.__CFG__?.burnSubtitles){
      ctx.fillStyle=P[2]; ctx.fillText('GRAVITY PULLS INWARD',W*0.5,H*(vertical?0.62:0.75));
      ctx.fillStyle=P[3]; ctx.fillText('SIDEWAYS MOTION',W*0.5,H*(vertical?0.67:0.80));
    }
    ctx.restore();
  }

  function satellite(ctx,x,y,size,P,angle=0){
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
    ctx.fillStyle=P[2]; roundRect(ctx,-size*0.3,-size*0.24,size*0.6,size*0.48,size*0.06); ctx.fill();
    ctx.fillStyle=P[3]; ctx.fillRect(-size*1.1,-size*0.17,size*0.72,size*0.34);
    ctx.fillRect(size*0.38,-size*0.17,size*0.72,size*0.34);
    ctx.restore();
  }

  function drawSpace(ctx,scene,t,p){
    const P=R.pal(scene), W=R.W(), H=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    const cx=W*0.5, cy=H*(v?0.39:0.49), r=Math.min(W,H)*0.16;
    const phase=Array.from(String(scene.id||'')).reduce((sum,ch)=>sum+ch.charCodeAt(0),0)*0.07;
    ctx.save();
    const earth=ctx.createRadialGradient(cx-r*0.3,cy-r*0.3,0,cx,cy,r);
    earth.addColorStop(0,P[3]); earth.addColorStop(0.65,P[1]); earth.addColorStop(1,'#020617');
    ctx.fillStyle=earth; ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fill();
    for(let i=0;i<3;i++){
      const rx=r*(1.65+i*0.35), ry=r*(0.62+i*0.17), angle=t*(0.3+i*0.05)+i*2+phase;
      ctx.strokeStyle=rgba(P[3],0.3); ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(cx,cy,rx,ry,-0.18,0,Math.PI*2); ctx.stroke();
      const ox=Math.cos(angle)*rx, oy=Math.sin(angle)*ry, tilt=-0.18;
      const x=cx+ox*Math.cos(tilt)-oy*Math.sin(tilt), y=cy+ox*Math.sin(tilt)+oy*Math.cos(tilt);
      satellite(ctx,x,y,r*0.23,P,angle*0.2);
    }
    ctx.fillStyle=P[4]; ctx.textAlign='center'; ctx.font=`700 ${Math.floor(H*(v?0.025:0.03))}px Arial`;
    if(v||!window.__CFG__?.burnSubtitles) ctx.fillText('SATELLITES IN ORBIT',W/2,H*(v?0.66:0.76));
    ctx.restore();
  }

  function drawTracking(ctx,scene,t,p){
    const P=R.pal(scene), W=R.W(), H=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    const cx=W*0.5, cy=H*(v?0.39:0.49), r=Math.min(W,H)*0.2;
    ctx.save();
    ctx.strokeStyle=rgba(P[3],0.25); ctx.lineWidth=2;
    for(let i=1;i<=4;i++){ ctx.beginPath(); ctx.arc(cx,cy,r*i/4,0,Math.PI*2); ctx.stroke(); }
    const angle=t*0.7, x=cx+Math.cos(angle)*r*0.75, y=cy+Math.sin(angle)*r*0.75;
    const sweep=ctx.createLinearGradient(cx,cy,x,y); sweep.addColorStop(0,rgba(P[3],0.06)); sweep.addColorStop(1,rgba(P[3],0.85));
    ctx.strokeStyle=sweep; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(x,y); ctx.stroke();
    satellite(ctx,x,y,r*0.23,P,angle);
    ctx.fillStyle=P[2]; ctx.beginPath(); ctx.arc(cx,cy,r*0.08,0,Math.PI*2); ctx.fill();
    ctx.fillStyle=P[4]; ctx.textAlign='center'; ctx.font=`700 ${Math.floor(H*(v?0.025:0.03))}px Arial`;
    if(v||!window.__CFG__?.burnSubtitles) ctx.fillText('TRACKING AND PREDICTION',W/2,H*(v?0.66:0.76));
    ctx.restore();
  }

  function drawReboost(ctx,scene,t,p){
    const P=R.pal(scene), W=R.W(), H=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    const cx=W*0.5, cy=H*(v?0.4:0.49), size=Math.min(W,H)*0.16;
    ctx.save();
    const flame=ctx.createLinearGradient(cx,cy+size*0.15,cx,cy+size*(1.3+0.2*Math.sin(t*7)));
    flame.addColorStop(0,P[2]); flame.addColorStop(1,rgba(P[2],0));
    ctx.fillStyle=flame; ctx.beginPath(); ctx.moveTo(cx-size*0.18,cy+size*0.15);
    ctx.lineTo(cx,cy+size*(1.3+0.2*Math.sin(t*7))); ctx.lineTo(cx+size*0.18,cy+size*0.15); ctx.closePath(); ctx.fill();
    satellite(ctx,cx,cy,size,P,0);
    ctx.strokeStyle=P[3]; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(cx+size*1.5,cy+size*0.5);
    ctx.lineTo(cx+size*1.5,cy-size*0.65); ctx.lineTo(cx+size*1.37,cy-size*0.45);
    ctx.moveTo(cx+size*1.5,cy-size*0.65); ctx.lineTo(cx+size*1.63,cy-size*0.45); ctx.stroke();
    ctx.fillStyle=P[4]; ctx.textAlign='center'; ctx.font=`700 ${Math.floor(H*(v?0.025:0.03))}px Arial`;
    if(v||!window.__CFG__?.burnSubtitles) ctx.fillText('THRUST ADDS ORBITAL ENERGY',W/2,H*(v?0.66:0.76),W*0.84);
    ctx.restore();
  }

  function drawDrag(ctx,scene,t,p){
    const P=R.pal(scene), W=R.W(), H=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    const cx=W*(v?0.52:0.5), cy=H*(v?0.39:0.48), size=Math.min(W,H)*0.14;
    ctx.save(); ctx.strokeStyle=rgba(P[3],0.25); ctx.lineWidth=2;
    for(let i=0;i<24;i++){
      const x=((hash(i*7)*W - t*(45+hash(i)*70))%(W*0.82)+W*0.82)%(W*0.82)+W*0.09;
      const y=H*0.21+hash(i*11)*H*(v?0.35:0.48);
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-size*0.18,y); ctx.stroke();
    }
    satellite(ctx,cx,cy+Math.sin(t*1.2)*H*0.006,size,P,-0.08);
    ctx.fillStyle=P[2]; ctx.textAlign='center'; ctx.font=`700 ${Math.floor(H*(v?0.025:0.03))}px Arial`;
    if(v||!window.__CFG__?.burnSubtitles) ctx.fillText('THIN AIR REMOVES ORBITAL ENERGY',W/2,H*(v?0.66:0.76),W*0.84);
    ctx.restore();
  }

  function drawSolarActivity(ctx,scene,t,p){
    const P=R.pal(scene), W=R.W(), H=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    const sy=H*(v?0.29:0.49), sx=W*(v?0.28:0.27), ex=W*(v?0.68:0.69), ey=H*(v?0.4:0.49);
    const r=Math.min(W,H)*(v?0.12:0.15), halo=r*(1.3+0.13*Math.sin(t*1.5));
    ctx.save();
    const sun=ctx.createRadialGradient(sx,sy,0,sx,sy,r*1.5); sun.addColorStop(0,'#fff2b2'); sun.addColorStop(0.45,P[2]); sun.addColorStop(1,rgba(P[2],0));
    ctx.fillStyle=sun; ctx.beginPath(); ctx.arc(sx,sy,r*1.5,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle=rgba(P[3],0.55); ctx.lineWidth=Math.max(3,H*0.006); ctx.beginPath(); ctx.arc(ex,ey,halo,0,Math.PI*2); ctx.stroke();
    const earth=ctx.createRadialGradient(ex-r*0.3,ey-r*0.3,0,ex,ey,r);
    earth.addColorStop(0,P[3]); earth.addColorStop(0.65,P[1]); earth.addColorStop(1,'#020617');
    ctx.fillStyle=earth; ctx.beginPath(); ctx.arc(ex,ey,r,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle=rgba(P[2],0.8); ctx.lineWidth=3; ctx.setLineDash([9,8]); ctx.lineDashOffset=-t*25;
    ctx.beginPath(); ctx.moveTo(sx+r*1.2,sy); ctx.lineTo(ex-halo,ey); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle=P[4]; ctx.textAlign='center'; ctx.font=`700 ${Math.floor(H*(v?0.025:0.03))}px Arial`;
    if(v||!window.__CFG__?.burnSubtitles) ctx.fillText('SOLAR ACTIVITY HEATS THE UPPER ATMOSPHERE',W/2,H*(v?0.66:0.76),W*0.84);
    ctx.restore();
  }

  function drawReentry(ctx,scene,t,p){
    const P=R.pal(scene), W=R.W(), H=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    const cx=W*0.5, cy=H*(v?1.02:1.18), radius=Math.max(W,H)*(v?0.42:0.48);
    ctx.save();
    const earth=ctx.createRadialGradient(cx,cy-radius*0.9,0,cx,cy,radius);
    earth.addColorStop(0,P[3]); earth.addColorStop(0.3,P[1]); earth.addColorStop(1,'#020617');
    ctx.fillStyle=earth; ctx.beginPath(); ctx.arc(cx,cy,radius,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle=rgba(P[3],0.7); ctx.lineWidth=4; ctx.beginPath(); ctx.arc(cx,cy,radius,Math.PI*1.05,Math.PI*1.95); ctx.stroke();
    const u=clamp(0.25+p*0.55), x=W*(0.2+0.5*u), y=H*((v?0.18:0.18)+(v?0.36:0.45)*u);
    const tail=ctx.createLinearGradient(x,y,x-W*0.16,y-H*0.12);
    tail.addColorStop(0,P[2]); tail.addColorStop(1,rgba(P[2],0));
    ctx.strokeStyle=tail; ctx.lineWidth=Math.max(5,H*0.012); ctx.beginPath(); ctx.moveTo(x-W*0.16,y-H*0.12); ctx.lineTo(x,y); ctx.stroke();
    satellite(ctx,x,y,Math.min(W,H)*0.06,P,0.5);
    ctx.fillStyle=P[4]; ctx.textAlign='center'; ctx.font=`700 ${Math.floor(H*(v?0.025:0.03))}px Arial`;
    if(v||!window.__CFG__?.burnSubtitles) ctx.fillText('REENTRY',W/2,H*(v?0.66:0.76));
    ctx.restore();
  }

  function drawChart(ctx,scene,t,p){
    const P=R.pal(scene), Wd=R.W(), Ht=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    // Never invent statistics when the storyboard contains no numeric data.
    const data=(Array.isArray(scene.data)?scene.data:[]).filter(d=>d && d.value != null && d.value !== '' && Number.isFinite(Number(d.value))).slice(0,7);
    if (!data.length) { drawDiagram(ctx,scene,t,p); return; }
    const max=Math.max(...data.map(d=>Number(d.value)||0),1);
    const cx=Wd*(v?0.5:0.54), cy=Ht*(v?0.42:0.58), rw=Wd*(v?0.34:0.22), rh=Ht*(v?0.12:0.2);
    // axes
    ctx.save(); ctx.strokeStyle=rgba(P[4],0.18); ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(cx-rw,cy-rh*1.4); ctx.lineTo(cx-rw,cy+rh*0.3); ctx.lineTo(cx+rw,cy+rh*0.3); ctx.stroke(); ctx.restore();
    data.forEach((d,i)=>{
      const n=data.length; const slot=(rw*2/n); const x=cx-rw + i*slot + slot*0.18; const bw=slot*0.56;
      const val=(Number(d.value)||0)/max; const hbar=lerp(0, rh*1.6, easeOut(clamp((p-0.1-i*0.06)*2.2))) * val; const y=cy+rh*0.3-hbar;
      ctx.save(); ctx.globalAlpha=0.95;
      ctx.fillStyle=rgba(P[3],0.35); ctx.beginPath(); ctx.moveTo(x+bw,y); ctx.lineTo(x+bw*1.22,y-bw*0.18); ctx.lineTo(x+bw*1.22,y+hbar-bw*0.18); ctx.lineTo(x+bw,y+hbar); ctx.closePath(); ctx.fill();
      const fg=ctx.createLinearGradient(0,y,0,y+hbar); fg.addColorStop(0,P[2]); fg.addColorStop(1,rgba(P[3],0.9)); ctx.fillStyle=fg; roundRect(ctx,x,y,bw,Math.max(0,hbar),5); ctx.fill();
      ctx.fillStyle=P[4]; ctx.textAlign='center'; ctx.font=`700 ${Math.floor(Ht*0.022)}px Arial`; if(hbar>10) ctx.fillText(String(d.value), x+bw/2, y-10);
      ctx.save(); ctx.font=`500 ${Math.floor(Ht*0.018)}px Arial`; ctx.fillStyle='rgba(255,255,255,0.85)'; const lbl=String(d.label||'').slice(0,14); ctx.fillText(lbl, x+bw/2, cy+rh*0.3+Ht*0.04); ctx.restore();
      ctx.restore();
    });
    const note=scene.onScreenText?.[0]||scene.subtitle||'Key takeaway'; R.kineticText(ctx,note,Wd*(v?0.5:0.24),Ht*(v?0.76:0.34),Wd*(v?0.8:0.28),{fontSize:Math.floor(Ht*(v?0.034:0.04)),color:P[4],p:clamp((p-0.2)*1.4),mode:'fade-up',maxLines:4,lineHeight:Math.floor(Ht*0.05)});
  }

  function drawTimeline(ctx,scene,t,p){
    const P=R.pal(scene), Wd=R.W(), Ht=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    const items=(scene.timeline && scene.timeline.length ? scene.timeline : (scene.visualElements||[]).map((e,i)=>({year:String(i+1),label:e}))).slice(0,6);
    if(v){
      const x=Wd*0.18, y0=Ht*0.2, y1=Ht*0.8; ctx.strokeStyle=rgba(P[3],0.8); ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(x,y0); ctx.lineTo(x,lerp(y0,y1,easeOut(clamp(p*1.2)))); ctx.stroke();
      items.forEach((it,i)=>{ const yy=y0 + (i/Math.max(1,items.length-1))*(y1-y0); const a=easeOut(clamp((p-0.1-i*0.1)*2.4)); ctx.save(); ctx.globalAlpha=a; ctx.fillStyle=P[2]; ctx.beginPath(); ctx.arc(x,yy,12,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='rgba(255,255,255,0.06)'; roundRect(ctx,x+24,yy-48,Wd*0.66,Ht*0.085,14); ctx.fill(); ctx.strokeStyle=rgba(P[3],0.35); ctx.stroke();
        ctx.fillStyle=P[2]; ctx.textAlign='left'; ctx.font=`800 ${Math.floor(Ht*0.028)}px Arial`; ctx.fillText(String(it.year||i+1), x+40, yy-18);
        ctx.fillStyle=P[4]; ctx.font=`500 ${Math.floor(Ht*0.024)}px Arial`; const lines=wrapLines(ctx,String(it.label||it.text||''),Wd*0.58,2); lines.forEach((ln,li)=>ctx.fillText(ln,x+40,yy+10+li*Ht*0.03)); ctx.restore(); });
    } else {
      const y=Ht*0.6, x0=Wd*0.12, x1=Wd*0.88; ctx.strokeStyle=rgba(P[3],0.8); ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(x0,y); ctx.lineTo(lerp(x0,x1,easeOut(clamp(p*1.2))),y); ctx.stroke();
      items.forEach((it,i)=>{ const xx=x0 + (i/Math.max(1,items.length-1))*(x1-x0); const a=easeOut(clamp((p-0.08-i*0.1)*2.3)); ctx.save(); ctx.globalAlpha=a; ctx.fillStyle=P[2]; ctx.beginPath(); ctx.arc(xx,y,13,0,Math.PI*2); ctx.fill(); ctx.strokeStyle=rgba(P[2],0.4); ctx.beginPath(); ctx.arc(xx,y,24,0,Math.PI*2); ctx.stroke();
        ctx.fillStyle=P[4]; ctx.textAlign='center'; ctx.font=`800 ${Math.floor(Ht*0.03)}px Arial`; ctx.fillText(String(it.year||i+1),xx,y-30);
        ctx.font=`500 ${Math.floor(Ht*0.022)}px Arial`; const lines=wrapLines(ctx,String(it.label||it.text||''),Wd*0.15,3); lines.forEach((ln,li)=>ctx.fillText(ln,xx,y+44+li*Ht*0.032)); ctx.restore(); });
    }
  }

  function drawComparison(ctx,scene,t,p){
    const P=R.pal(scene), Wd=R.W(), Ht=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    const left=scene.left||{label:'Before',points:(scene.visualElements||[]).slice(0,3)};
    const right=scene.right||{label:'After',points:(scene.visualElements||[]).slice(3,6).length?scene.visualElements.slice(3,6):(scene.visualElements||[]).slice(0,3)};
    const boxes=v? [{...left,x:Wd*0.1,y:Ht*0.2,w:Wd*0.8,h:Ht*0.24,color:'rgba(255,255,255,0.05)'},{...right,x:Wd*0.1,y:Ht*0.56,w:Wd*0.8,h:Ht*0.24,color:rgba(P[2],0.10)}]
      : [{...left,x:Wd*0.08,y:Ht*0.24,w:Wd*0.38,h:Ht*0.5,color:'rgba(255,255,255,0.05)'},{...right,x:Wd*0.54,y:Ht*0.24,w:Wd*0.38,h:Ht*0.5,color:rgba(P[2],0.10)}];
    boxes.forEach((b,i)=>{ const a=easeOut(clamp((p-0.1-i*0.12)*2.2)); ctx.save(); ctx.globalAlpha=a; ctx.fillStyle=b.color; roundRect(ctx,b.x,b.y,b.w,b.h,22); ctx.fill(); ctx.strokeStyle=i?rgba(P[2],0.85):'rgba(255,255,255,0.25)'; ctx.lineWidth=2; ctx.stroke();
      ctx.fillStyle=P[4]; ctx.textAlign='center'; ctx.font=`800 ${Math.floor(Ht*0.036)}px Arial`; ctx.fillText(String(b.label||''), b.x+b.w/2, b.y+Ht*0.055);
      R.bullets(ctx,b.points||[], b.x+28, b.y+Ht*0.11, b.w-56, Ht*0.065, p+i*0.1, P, {max:4});
      ctx.restore(); });
    ctx.save(); ctx.globalAlpha=easeOut(clamp((p-0.2)*2)); ctx.fillStyle=P[2]; ctx.textAlign='center'; ctx.font=`900 ${Math.floor(Ht*0.06)}px Arial`; ctx.fillText('VS', Wd/2, v?Ht*0.5:Ht*0.52); ctx.restore();
  }

  function drawCauseEffect(ctx,scene,t,p){
    const P=R.pal(scene), Wd=R.W(), Ht=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    const nodes=(scene.visualElements||['Cause','Mechanism','Effect']).slice(0,5);
    const boxes=[];
    if(v){ const reserve=!!window.__CFG__?.burnSubtitles; const bw=Wd*0.72,bh=Ht*(reserve?0.08:0.095),x=Wd*0.14,y0=Ht*(reserve?0.18:0.2),gap=Ht*(reserve?0.11:0.13); nodes.forEach((n,i)=>boxes.push({label:n,x,y:y0+i*gap,w:bw,h:bh})); }
    else { const bw=Math.min(Wd*0.18,260), bh=Ht*0.16, y=Ht*0.42, total=nodes.length*bw+(nodes.length-1)*Wd*0.04, x0=Wd*0.5-total/2; nodes.forEach((n,i)=>boxes.push({label:n,x:x0+i*(bw+Wd*0.04),y,w:bw,h:bh})); }
    boxes.forEach((b,i)=>{ const a=easeOut(clamp((p-i*0.12)*2.2)); ctx.save(); ctx.globalAlpha=a; const active=i===Math.min(boxes.length-1, Math.floor(p*boxes.length));
      ctx.fillStyle=active?rgba(P[2],0.16):'rgba(255,255,255,0.06)'; roundRect(ctx,b.x,b.y,b.w,b.h,18); ctx.fill(); ctx.strokeStyle=active?P[2]:rgba(P[3],0.55); ctx.lineWidth=active?3:2; ctx.stroke(); ctx.fillStyle=P[4]; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.font=`700 ${Math.floor(Ht*0.026)}px Arial`; const lines=wrapLines(ctx,String(b.label),b.w-24,3); lines.forEach((ln,li)=>ctx.fillText(ln,b.x+b.w/2,b.y+b.h/2+(li-(lines.length-1)/2)*Ht*0.032)); ctx.restore();
      if(i<boxes.length-1){ const n=boxes[i+1]; const prog=M.swissEase(clamp((p-i*0.12-0.08)*2.2)); const c=M.connectorEndpoints(b,n,v);ctx.save(); ctx.globalAlpha=prog; ctx.strokeStyle=P[2]; ctx.lineWidth=4; ctx.beginPath();
        ctx.moveTo(c.x1,c.y1);ctx.lineTo(lerp(c.x1,c.x2,prog),lerp(c.y1,c.y2,prog));
        ctx.stroke(); ctx.restore(); }
    });
  }

  function drawQuote(ctx,scene,t,p){
    const P=R.pal(scene), Wd=R.W(), Ht=R.H();
    R.heading(ctx,scene,t,p);
    const quote=scene.quote||scene.narration||scene.title||'';
    ctx.save(); ctx.globalAlpha=0.12; ctx.fillStyle=P[2]; ctx.font=`900 ${Math.floor(Ht*0.22)}px Georgia, serif`; ctx.textAlign='center'; ctx.fillText('"',Wd*0.18,Ht*0.35); ctx.restore();
    R.kineticText(ctx,quote,Wd*0.5,Ht*0.42,Wd*0.76,{fontSize:Math.floor(Ht*0.046),color:P[4],weight:700,mode:'fade-up',p:clamp((p-0.05)*1.4),maxLines:5,lineHeight:Math.floor(Ht*0.062)});
    const by=scene.byline||scene.subtitle||''; if(by) R.kineticText(ctx,by,Wd*0.5,Ht*0.72,Wd*0.6,{fontSize:Math.floor(Ht*0.026),color:rgba(P[2],0.95),weight:600,mode:'fade-up',p:clamp((p-0.3)*1.5),maxLines:2,lineHeight:Math.floor(Ht*0.036)});
  }

  function drawMap(ctx,scene,t,p){
    const P=R.pal(scene), Wd=R.W(), Ht=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    const x=Wd*(v?0.08:0.14), y=Ht*(v?0.22:0.2), w=Wd*(v?0.84:0.72), h=Ht*(v?0.38:0.58);
    ctx.save(); ctx.globalAlpha=easeOut(clamp(p*2));
    ctx.fillStyle='rgba(7,20,40,0.72)'; roundRect(ctx,x,y,w,h,20); ctx.fill(); ctx.strokeStyle=rgba(P[3],0.35); ctx.lineWidth=1.5; ctx.stroke();
    // lat/lon grid
    ctx.strokeStyle=rgba(P[4],0.05); ctx.lineWidth=1;
    for(let i=1;i<8;i++){ const gx=x+w*i/8; ctx.beginPath(); ctx.moveTo(gx,y); ctx.lineTo(gx,y+h); ctx.stroke(); }
    for(let i=1;i<5;i++){ const gy=y+h*i/5; ctx.beginPath(); ctx.moveTo(x,gy); ctx.lineTo(x+w,gy); ctx.stroke(); }

    const world=(window.VES&&VES.world)||[];
    const proj=(lon,lat)=>{ // equirectangular
      const px=x + ((lon+180)/360)*w;
      const py=y + ((90-lat)/180)*h;
      return [px,py];
    };
    const highlightNames=new Set((scene.highlightCountries||scene.countries||[]).map(s=>String(s).toLowerCase()));
    const hasWorld=world.length>0;
    if(hasWorld){
      ctx.save();
      ctx.beginPath(); roundRect(ctx,x,y,w,h,20); ctx.clip();
      for(const ctry of world){
        const rings=ctry.r||[];
        const isHi=highlightNames.has(String(ctry.n||'').toLowerCase()) || highlightNames.has(String(ctry.iso||'').toLowerCase());
        for(const ring of rings){
          if(!ring || ring.length<4) continue;
          ctx.beginPath();
          for(let i=0;i<ring.length;i+=2){ const [px,py]=proj(ring[i], ring[i+1]); if(i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py); }
          ctx.closePath();
          ctx.fillStyle=isHi?rgba(P[2],0.25):rgba(P[3],0.10);
          ctx.fill();
          ctx.strokeStyle=isHi?rgba(P[2],0.9):rgba(P[4],0.14);
          ctx.lineWidth=isHi?1.6:0.6;
          ctx.stroke();
        }
      }
      ctx.restore();
    } else {
      const blobs=[[0.2,0.35,0.18,0.12],[0.45,0.28,0.12,0.1],[0.55,0.55,0.22,0.16],[0.72,0.35,0.12,0.2],[0.32,0.62,0.1,0.08]];
      blobs.forEach((b,i)=>{ ctx.fillStyle=rgba(P[3],0.08+i*0.03); ctx.beginPath(); ctx.ellipse(x+w*b[0],y+h*b[1],w*b[2],h*b[3],i*0.2,0,Math.PI*2); ctx.fill(); });
    }
    ctx.restore();

    // A label without explicit coordinates is not a location.
    const ptsRaw=(scene.points||scene.markers||[]).slice(0,6);
    const pts=ptsRaw.filter(pt=>pt && typeof pt==='object' && (pt.lon ?? pt.lng)!=null && pt.lat!=null &&
      Number.isFinite(Number(pt.lon ?? pt.lng)) && Number.isFinite(Number(pt.lat)) &&
      Math.abs(Number(pt.lon ?? pt.lng))<=180 && Math.abs(Number(pt.lat))<=90)
      .map(pt=>({label:pt.label||pt.name||'',lon:Number(pt.lon ?? pt.lng),lat:Number(pt.lat)}));
    // Routes may reference named markers or contain explicit coordinates.
    // Unknown names never receive fabricated locations.
    function routePoint(point){
      if(typeof point==='string') return pts.find(pt=>pt.label===point);
      if(!point || typeof point!=='object') return null;
      const lon=point.lon ?? point.lng, lat=point.lat;
      if(lon==null || lat==null || !Number.isFinite(Number(lon)) || !Number.isFinite(Number(lat)) ||
         Math.abs(Number(lon))>180 || Math.abs(Number(lat))>90) return null;
      return {lon:Number(lon),lat:Number(lat)};
    }
    const routeSpecs=Array.isArray(scene.routes)?scene.routes:null;
    const routes=routeSpecs ? routeSpecs.map(route=>{
      const entries=Array.isArray(route)?route:(route?.points || [route?.from,route?.to]);
      if(!Array.isArray(entries)) return [];
      const resolved=entries.map(routePoint);
      return resolved.every(Boolean)?resolved:[];
    }).filter(route=>route.length>1) : (pts.length>1?[pts]:[]);
    routes.forEach(route=>{ ctx.save(); ctx.strokeStyle=rgba(P[2],0.9); ctx.lineWidth=2.5; ctx.setLineDash([8,8]); ctx.lineDashOffset=-t*20; ctx.beginPath(); const total=route.length-1; const drawN=easeOut(p)*total;
      route.forEach((pt,i)=>{ const [px,py]=proj(pt.lon,pt.lat); if(i===0) ctx.moveTo(px,py); else if(i-1<drawN){ const prev=route[i-1]; const [px0,py0]=proj(prev.lon,prev.lat); const local=clamp(drawN-(i-1),0,1); ctx.lineTo(lerp(px0,px,local), lerp(py0,py,local)); } }); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); });
    pts.forEach((pt,i)=>{ const [px,py]=proj(pt.lon,pt.lat); const a=easeOut(clamp((p-0.12-i*0.08)*2.2)); ctx.save(); ctx.globalAlpha=a; ctx.strokeStyle=rgba(P[2],0.55); ctx.lineWidth=2; ctx.beginPath(); ctx.arc(px,py,16+Math.sin(t*2+i)*2,0,Math.PI*2); ctx.stroke(); ctx.fillStyle=P[2]; ctx.beginPath(); ctx.arc(px,py,5,0,Math.PI*2); ctx.fill(); ctx.fillStyle=P[4]; ctx.font=`600 ${Math.floor(Ht*0.022)}px Arial`; ctx.textAlign='left'; ctx.textBaseline='middle'; ctx.fillText(String(pt.label||''), px+10, py-10); ctx.restore(); });
  }

  function drawKinetic(ctx,scene,t,p){
    const P=R.pal(scene), Wd=R.W(), Ht=R.H();
    R.heading(ctx,scene,t,p);
    const lines=(scene.onScreenText&&scene.onScreenText.length?scene.onScreenText:[scene.title,scene.subtitle,scene.narration]).filter(Boolean).slice(0,5);
    const blockH = lines.length * Ht*0.13;
    const startY = Ht*0.5 - blockH/2 + Ht*0.05;
    lines.forEach((line,i)=>{ const y=startY + i*Ht*0.13; const mode=i%2===0?'word-pop':'fade-up'; const size = i===0?0.072: i===1?0.048:0.036; R.kineticText(ctx,String(line),Wd*0.5,y,Wd*0.82,{fontSize:Math.floor(Ht*size),color:i===0?P[2]:i===1?P[4]:'rgba(255,255,255,0.86)',weight:i===0?900:700,mode,p:clamp((p-i*0.1)*1.5),maxLines:2,shrinkToFit:true,lineHeight:Math.floor(Ht*(size+0.012))}); });
    // accent lines
    ctx.save(); ctx.globalAlpha=easeOut(clamp((p-0.1)*2)); ctx.strokeStyle=rgba(P[2],0.35); ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(Wd*0.2,Ht*0.28); ctx.lineTo(Wd*0.8,Ht*0.28); ctx.moveTo(Wd*0.2,Ht*0.78); ctx.lineTo(Wd*0.8,Ht*0.78); ctx.stroke(); ctx.restore();
  }

  function drawReveal(ctx,scene,t,p){
    const P=R.pal(scene), Wd=R.W(), Ht=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    // spotlight reveal
    const cx=Wd*0.5, cy=Ht*0.45;
    const rad = lerp(Math.min(Wd,Ht)*0.05, Math.max(Wd,Ht)*0.7, easeOut(clamp((p-0.05)*1.3)));
    ctx.save();
    const g=ctx.createRadialGradient(cx,cy,rad*0.2,cx,cy,rad); g.addColorStop(0,rgba(P[2],0.16)); g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g; ctx.fillRect(0,0,Wd,Ht); ctx.restore();
    const items=(scene.visualElements||scene.onScreenText||[]).slice(0,4);
    R.kineticText(ctx, scene.title||scene.heading||'The Reveal', Wd*0.5, Ht*(v?0.28:0.32), Wd*0.84, {fontSize:Math.floor(Ht*(v?0.06:0.072)),color:P[4],weight:900,mode:'word-pop',p:clamp(p*1.2),maxLines:3,lineHeight:Math.floor(Ht*0.08)});
    items.forEach((it,i)=>{ const a=easeOut(clamp((p-0.2-i*0.12)*2)); const y=Ht*(v?0.52:0.56)+i*Ht*0.08; ctx.save(); ctx.globalAlpha=a; ctx.fillStyle=rgba(P[1],0.72); roundRect(ctx,Wd*0.15,y-Ht*0.035,Wd*0.7,Ht*0.062,14); ctx.fill(); ctx.strokeStyle=rgba(P[2],0.55); ctx.stroke(); ctx.fillStyle=P[4]; ctx.textAlign='center'; ctx.font=`600 ${Math.floor(Ht*0.03)}px Arial`; ctx.fillText(String(it), Wd*0.5, y+Ht*0.006); ctx.restore(); });
  }

  function drawCharacter(ctx,scene,t,p){
    const P=R.pal(scene), Wd=R.W(), Ht=R.H(), v=R.isVert();
    R.heading(ctx,scene,t,p);
    const cx=Wd*(v?0.5:0.28), cy=Ht*(v?0.34:0.58), bob=Math.sin(t*2)*Ht*0.005, s=Ht*0.00095;
    ctx.save(); ctx.translate(cx,cy+bob); ctx.scale(s,s);
    ctx.fillStyle='rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0,210,70,18,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle=P[3]||'#7dd3fc'; roundRect(ctx,-55,-20,110,140,34); ctx.fill();
    ctx.fillStyle='#f3d6b3'; ctx.beginPath(); ctx.arc(0,-78,50,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#2b2b2b'; ctx.beginPath(); ctx.arc(0,-88,52,Math.PI,Math.PI*2); ctx.fill();
    ctx.fillStyle='#111'; ctx.beginPath(); ctx.arc(-16,-84,5,0,Math.PI*2); ctx.arc(16,-84,5,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#111'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(0,-62,12,0.1,Math.PI-0.1); ctx.stroke();
    const arm=Math.sin(t*1.8)*0.25+0.45; ctx.save(); ctx.translate(48,10); ctx.rotate(-arm); ctx.fillStyle=P[3]||'#7dd3fc'; roundRect(ctx,0,-12,95,24,12); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(-48,10); ctx.rotate(0.2); ctx.fillStyle=P[3]||'#7dd3fc'; roundRect(ctx,-95,-12,95,24,12); ctx.fill(); ctx.restore();
    ctx.fillStyle='#334155'; roundRect(ctx,-38,110,30,95,12); roundRect(ctx,8,110,30,95,12); ctx.fill();
    ctx.restore();
    const px=v?Wd*0.1:Wd*0.46, py=v?Ht*0.5:Ht*0.24, pw=v?Wd*0.8:Wd*0.44, ph=v?Ht*0.26:Ht*0.46;
    ctx.save(); ctx.globalAlpha=easeOut(clamp((p-0.1)*2)); ctx.fillStyle='rgba(255,255,255,0.07)'; roundRect(ctx,px,py,pw,ph,22); ctx.fill(); ctx.strokeStyle=rgba(P[2],0.8); ctx.lineWidth=2; ctx.stroke(); ctx.restore();
    R.kineticText(ctx, scene.onScreenText?.[0] || scene.title || scene.heading || '', px+pw/2, py+Ht*0.07, pw-56, {fontSize:Math.floor(Ht*0.038),p:clamp((p-0.12)*1.5),mode:'fade-up',maxLines:2,lineHeight:Math.floor(Ht*0.05)});
    R.bullets(ctx,(scene.visualElements||scene.onScreenText?.slice(1)||[]), px+28, py+Ht*0.14, pw-56, Ht*0.06, p, P, {max:4});
  }

  function drawScene(ctx,scene,t,p){
    R.frame(ctx,scene);
    R.heading(ctx,scene,t,p);
    const els=(scene.visualElements||[]).slice(0,4);
    const P=R.pal(scene), Wd=R.W(), Ht=R.H(), v=R.isVert();
    els.forEach((el,i)=>{ const cols=v?1:2; const row=Math.floor(i/cols), col=i%cols; const bw=v?Wd*0.78:(Wd*0.36); const bh=Ht*(v?0.11:0.16); const bx=v?Wd*0.11:(Wd*0.12+col*(bw+Wd*0.06)); const by=v?Ht*0.28+row*(bh+Ht*0.03):Ht*0.28+row*(bh+Ht*0.05); const a=easeOut(clamp((p-0.08-i*0.1)*2.2)); ctx.save(); ctx.globalAlpha=a; ctx.fillStyle='rgba(255,255,255,0.06)'; roundRect(ctx,bx,by,bw,bh,18); ctx.fill(); ctx.strokeStyle=rgba(P[3],0.35); ctx.stroke(); ctx.fillStyle=P[4]; ctx.textAlign='left'; ctx.font=`600 ${Math.floor(Ht*0.028)}px Arial`; const lines=wrapLines(ctx,String(el),bw-36,2); lines.forEach((ln,li)=>ctx.fillText(ln,bx+20,by+bh*0.45+li*Ht*0.034)); ctx.restore(); });
    if(!els.length){ R.kineticText(ctx, scene.title||scene.heading||'', Wd*0.5,Ht*0.42,Wd*0.8,{fontSize:Math.floor(Ht*0.06),p,mode:'word-pop',color:P[4]}); }
  }

  VES.scenes={drawTitle,drawDiagram,drawOrbit,drawSpace,drawTracking,drawReboost,drawDrag,drawSolarActivity,drawReentry,drawChart,drawTimeline,drawComparison,drawCauseEffect,drawQuote,drawMap,drawKinetic,drawCharacter,drawReveal,drawScene,drawGeneric:drawScene};
})();
