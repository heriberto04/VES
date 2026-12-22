(function(){
  const VES=window.VES=window.VES||{}, M=VES.math, R=VES.render;
  const {clamp,easeOut,rgba,roundRect}=M;

  function textBlock(ctx,box,measurement,color,alpha){
    ctx.save(); ctx.globalAlpha=alpha; ctx.fillStyle=color;
    ctx.font=`${measurement.weight} ${measurement.size}px ${measurement.family}`;
    ctx.textAlign='left'; ctx.textBaseline='top';
    measurement.lines.forEach((line,i)=>ctx.fillText(line,box.x,box.y+i*measurement.lineHeight));
    ctx.restore();
  }
  function panel(ctx,b,P){
    ctx.save();
    const g=ctx.createLinearGradient(b.x,b.y,b.x+b.w,b.y+b.h);
    g.addColorStop(0,rgba(P[1],0.85)); g.addColorStop(1,rgba(P[0],0.9));
    ctx.fillStyle=g; roundRect(ctx,b.x,b.y,b.w,b.h,Math.min(b.w,b.h)*0.04); ctx.fill();
    ctx.strokeStyle=rgba(P[4],0.14); ctx.lineWidth=Math.max(1,b.w*0.0015); ctx.stroke();
    ctx.restore();
  }
  function planet(ctx,x,y,r,P,t){
    ctx.save();
    const glow=ctx.createRadialGradient(x,y,r*.7,x,y,r*1.5);
    glow.addColorStop(0,rgba(P[3],0.18)); glow.addColorStop(1,rgba(P[3],0));
    ctx.fillStyle=glow; ctx.beginPath(); ctx.arc(x,y,r*1.5,0,Math.PI*2); ctx.fill();
    const fill=ctx.createRadialGradient(x-r*.32,y-r*.34,r*.03,x,y,r);
    fill.addColorStop(0,P[3]); fill.addColorStop(.38,P[1]); fill.addColorStop(1,P[0]);
    ctx.fillStyle=fill; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle=rgba(P[4],.3); ctx.lineWidth=Math.max(1,r*.01); ctx.stroke();
    ctx.strokeStyle=rgba(P[3],.45); ctx.setLineDash([r*.04,r*.04]);
    ctx.beginPath(); ctx.ellipse(x,y,r*1.8,r*.7,-.25,0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]);
    const a=t*.28, ox=Math.cos(a)*r*1.8, oy=Math.sin(a)*r*.7, q=-.25;
    const sx=x+ox*Math.cos(q)-oy*Math.sin(q), sy=y+ox*Math.sin(q)+oy*Math.cos(q);
    ctx.translate(sx,sy); ctx.rotate(a*.3); ctx.fillStyle=P[2];
    ctx.fillRect(-r*.08,-r*.06,r*.16,r*.12); ctx.fillStyle=P[3];
    ctx.fillRect(-r*.22,-r*.04,r*.11,r*.08); ctx.fillRect(r*.11,-r*.04,r*.11,r*.08);
    ctx.restore();
  }
  function drawChart(ctx,b,scene,P,p){
    const values=(Array.isArray(scene.data)?scene.data:[]).filter(d=>d && Number.isFinite(Number(d.value)) && Number(d.value)>=0).slice(0,4);
    if(!values.length) return;
    const max=Math.max(...values.map(d=>Number(d.value)),1), pad=b.w*.09;
    const chart={x:b.x+pad,y:b.y+b.h*.14,w:b.w-pad*2,h:b.h*.70};
    ctx.save(); ctx.strokeStyle=rgba(P[4],.16); ctx.lineWidth=1;
    for(let i=0;i<4;i++){ const y=chart.y+chart.h*i/3; ctx.beginPath(); ctx.moveTo(chart.x,y); ctx.lineTo(chart.x+chart.w,y); ctx.stroke(); }
    const slot=chart.w/values.length;
    values.forEach((d,i)=>{
      const x=chart.x+slot*i+slot*.22, width=slot*.56, h=chart.h*Number(d.value)/max*easeOut(clamp(p*1.6-i*.08));
      ctx.fillStyle=i===values.length-1?P[2]:rgba(P[3],.6); roundRect(ctx,x,chart.y+chart.h-h,width,Math.max(1,h),Math.min(7,width*.1)); ctx.fill();
      ctx.fillStyle=P[4]; ctx.textAlign='center'; ctx.textBaseline='top';
      ctx.font=`600 ${Math.max(13,Math.floor(Math.min(b.w,b.h)*.065))}px "Segoe UI", Arial`;
      ctx.fillText(String(d.label||''),x+width/2,chart.y+chart.h+b.h*.035,width*1.35);
      ctx.textBaseline='bottom'; ctx.fillText(String(d.value),x+width/2,chart.y+chart.h-h-5,width*1.5);
    });
    ctx.restore();
  }
  function drawFlow(ctx,b,scene,P,p){
    const values=(Array.isArray(scene.visualElements)?scene.visualElements:[]).slice(0,3), n=values.length;
    if(!n) return;
    const layered=scene.illustrationDetail==='layered';
    const vertical=b.h>b.w, gap=vertical?b.h*.035:b.w*.035;
    const extent=vertical?b.h*.22:b.w*.24;
    ctx.save(); ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font=`650 ${VES.layout.flowFontSize(ctx,b,values)}px "Segoe UI", Arial`;
    values.forEach((value,i)=>{
      const x=vertical?b.x+b.w*.14:b.x+b.w*.08+i*(extent+gap);
      const y=vertical?b.y+b.h*.14+i*(extent+gap):b.y+b.h*.36;
      const w=vertical?b.w*.72:extent, h=vertical?extent:b.h*.27;
      ctx.globalAlpha=easeOut(clamp(p*2.5-i*.16));
      ctx.save();
      if(layered){
        ctx.shadowColor='rgba(0,0,0,.25)';ctx.shadowBlur=Math.min(w,h)*.08;ctx.shadowOffsetY=Math.min(w,h)*.035;
        const fill=ctx.createLinearGradient(x,y,x+w,y+h);
        fill.addColorStop(0,rgba(i===n-1?P[2]:P[3],.32));
        fill.addColorStop(1,rgba(P[0],.65));ctx.fillStyle=fill;
      }else ctx.fillStyle=rgba(i===n-1?P[2]:P[3],.15);
      roundRect(ctx,x,y,w,h,Math.min(w,h)*.1); ctx.fill();ctx.shadowColor='transparent';
      ctx.strokeStyle=rgba(i===n-1?P[2]:P[3],.7);ctx.lineWidth=layered?Math.max(2,b.w*.002):1;ctx.stroke();
      if(layered){ctx.strokeStyle=rgba(P[4],.22);ctx.lineWidth=Math.max(1,b.w*.001);
        ctx.beginPath();ctx.moveTo(x+w*.12,y+h*.15);ctx.lineTo(x+w*.88,y+h*.15);ctx.stroke();}
      ctx.restore();
      ctx.fillStyle=P[4]; ctx.fillText(String(value),x+w/2,y+h/2,w*.85);
      if(i<n-1){
        const next=vertical?{x,y:y+extent+gap,w,h}:{x:x+extent+gap,y,w,h};
        const c=M.connectorEndpoints({x,y,w,h},next,vertical);
        const progress=M.swissEase(clamp((p-i*.16-.08)*2.5));
        ctx.globalAlpha=progress;ctx.strokeStyle=P[2];ctx.lineWidth=Math.max(2,b.w*.004);ctx.beginPath();
        ctx.moveTo(c.x1,c.y1);ctx.lineTo(M.lerp(c.x1,c.x2,progress),M.lerp(c.y1,c.y2,progress));
        ctx.stroke();
      }
    });
    ctx.restore();
  }
  function drawFullBleedFlow(ctx,b,scene,P,p){
    const values=(Array.isArray(scene.visualElements)?scene.visualElements:[]).slice(0,3),n=values.length;
    if(!n)return;
    const gap=b.w*.045,bw=Math.min(b.w*.27,(b.w-gap*(n-1))/n),bh=b.h*.48;
    const left=b.x+(b.w-(bw*n+gap*(n-1)))/2,top=b.y+b.h*.25;
    const boxes=values.map((label,i)=>({label,x:left+i*(bw+gap),y:top,w:bw,h:bh}));
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    boxes.forEach((box,i)=>{
      if(i===boxes.length-1)return;
      const next=boxes[i+1],c=M.connectorEndpoints(box,next,false);
      const u=M.swissEase(clamp((p-i*.12-.08)*2.8));
      ctx.globalAlpha=u;ctx.strokeStyle=P[2];ctx.lineWidth=Math.max(3,b.w*.005);
      ctx.beginPath();ctx.moveTo(c.x1,c.y1);ctx.lineTo(M.lerp(c.x1,c.x2,u),c.y2);ctx.stroke();
    });
    const size=VES.layout.flowFontSize(ctx,b,values);
    boxes.forEach((box,i)=>{
      ctx.globalAlpha=easeOut(clamp(p*3-i*.18));ctx.save();
      ctx.shadowColor='rgba(0,0,0,.3)';ctx.shadowBlur=Math.min(box.w,box.h)*.09;ctx.shadowOffsetY=Math.min(box.w,box.h)*.04;
      const g=ctx.createLinearGradient(box.x,box.y,box.x+box.w,box.y+box.h);
      g.addColorStop(0,rgba(i===n-1?P[2]:P[3],.35));g.addColorStop(1,rgba(P[0],.85));
      ctx.fillStyle=g;roundRect(ctx,box.x,box.y,box.w,box.h,Math.min(box.w,box.h)*.1);ctx.fill();
      ctx.shadowColor='transparent';ctx.strokeStyle=i===n-1?P[2]:P[3];ctx.lineWidth=Math.max(2,b.w*.002);ctx.stroke();
      ctx.strokeStyle=rgba(P[4],.25);ctx.lineWidth=Math.max(1,b.w*.001);
      ctx.beginPath();ctx.moveTo(box.x+box.w*.12,box.y+box.h*.15);ctx.lineTo(box.x+box.w*.88,box.y+box.h*.15);ctx.stroke();
      ctx.fillStyle=P[4];ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`700 ${size}px "Segoe UI", Arial`;
      ctx.fillText(String(box.label),box.x+box.w/2,box.y+box.h/2,box.w*.84);ctx.restore();
    });ctx.restore();
  }
  function drawWaterCycle(ctx,b,scene,P,t,p){
    if(scene.illustrationDetail==='layered' && VES.illustrations){
      VES.illustrations.waterCycle(ctx,b,scene,t,p);return;
    }
    const x=b.x,y=b.y,w=b.w,h=b.h, phase=String(scene.waterPhase||'cycle');
    const emphasis=name=>phase==='cycle'||phase===name?1:.35;
    ctx.save();ctx.globalAlpha=easeOut(clamp(p*3));
    if(phase==='glass'){
      ctx.strokeStyle=P[4];ctx.lineWidth=Math.max(4,w*.008);ctx.lineJoin='round';
      ctx.beginPath();ctx.moveTo(x+w*.33,y+h*.18);ctx.lineTo(x+w*.38,y+h*.82);
      ctx.lineTo(x+w*.62,y+h*.82);ctx.lineTo(x+w*.67,y+h*.18);ctx.stroke();
      ctx.fillStyle=rgba(P[3],.55);ctx.beginPath();ctx.moveTo(x+w*.35,y+h*.42);
      ctx.lineTo(x+w*.65,y+h*.42);ctx.lineTo(x+w*.62,y+h*.81);ctx.lineTo(x+w*.38,y+h*.81);ctx.closePath();ctx.fill();
      ctx.strokeStyle=P[3];ctx.lineWidth=Math.max(2,w*.005);ctx.beginPath();
      for(let i=0;i<=24;i++){const px=x+w*(.35+.30*i/24),py=y+h*.42+Math.sin(i*.6+t*2)*h*.006;if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.stroke();
      ctx.restore();return;
    }
    if(phase==='transpiration'){
      ctx.strokeStyle=P[3];ctx.lineWidth=Math.max(4,w*.012);ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(x+w*.5,y+h*.80);ctx.lineTo(x+w*.5,y+h*.34);ctx.stroke();
      ctx.fillStyle=P[3];
      for(const [dx,dy,rot] of [[-.12,.49,-.7],[.12,.4,.7],[-.09,.34,-.7]]){
        ctx.save();ctx.translate(x+w*(.5+dx),y+h*dy);ctx.rotate(rot);ctx.beginPath();
        ctx.ellipse(0,0,w*.12,h*.055,0,0,Math.PI*2);ctx.fill();ctx.restore();
      }
      ctx.strokeStyle=P[2];ctx.lineWidth=Math.max(3,w*.005);
      for(let i=0;i<3;i++){const ax=x+w*(.35+i*.15),ay=y+h*(.30-((t*.12+i*.2)%1)*.12);
        ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(ax,ay-h*.1);ctx.lineTo(ax-w*.02,ay-h*.075);ctx.moveTo(ax,ay-h*.1);ctx.lineTo(ax+w*.02,ay-h*.075);ctx.stroke();}
      ctx.restore();return;
    }
    if(phase==='ground'){
      ctx.fillStyle=rgba(P[2],.26);ctx.fillRect(x+w*.05,y+h*.51,w*.9,h*.35);
      ctx.strokeStyle=P[3];ctx.lineWidth=Math.max(4,w*.009);ctx.beginPath();
      ctx.moveTo(x+w*.07,y+h*.50);ctx.bezierCurveTo(x+w*.28,y+h*.33,x+w*.43,y+h*.58,x+w*.61,y+h*.49);
      ctx.bezierCurveTo(x+w*.72,y+h*.44,x+w*.83,y+h*.53,x+w*.93,y+h*.48);ctx.stroke();
      ctx.strokeStyle=P[4];ctx.lineWidth=Math.max(3,w*.005);
      for(let i=0;i<4;i++){const ax=x+w*(.27+i*.12),ay=y+h*(.51+((t*.1+i*.15)%1)*.12);
        ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(ax,ay+h*.10);ctx.lineTo(ax-w*.02,ay+h*.075);ctx.moveTo(ax,ay+h*.10);ctx.lineTo(ax+w*.02,ay+h*.075);ctx.stroke();}
      ctx.restore();return;
    }
    if(phase==='condensation'){
      // Enlarged droplet-and-cloud study rather than repeating the ocean view.
      const cx=x+w*.62,cy=y+h*.38,r=Math.min(w,h)*.105;
      ctx.fillStyle=rgba(P[3],.12);ctx.beginPath();ctx.arc(cx,cy,r*2.2,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=P[4];
      for(const [dx,dy,rr] of [[-1,0,.75],[0,-.35,1.1],[1,0,.8]]){
        ctx.beginPath();ctx.arc(cx+dx*r,cy+dy*r,rr*r,0,Math.PI*2);ctx.fill();
      }
      roundRect(ctx,cx-r*1.7,cy,r*3.4,r*.65,r*.3);ctx.fill();
      for(let i=0;i<10;i++){
        const u=((t*.09+i*.11)%1),px=x+w*(.12+.29*u),py=y+h*(.2+i*.06);
        ctx.fillStyle=rgba(P[3],.35+.45*u);ctx.beginPath();ctx.arc(px,py,Math.max(3,w*(.006+.008*u)),0,Math.PI*2);ctx.fill();
      }
      ctx.strokeStyle=rgba(P[2],.75);ctx.lineWidth=Math.max(2,w*.004);
      ctx.beginPath();ctx.moveTo(x+w*.15,y+h*.78);ctx.lineTo(x+w*.42,y+h*.78);ctx.lineTo(x+w*.39,y+h*.75);
      ctx.moveTo(x+w*.42,y+h*.78);ctx.lineTo(x+w*.39,y+h*.81);ctx.stroke();
      ctx.restore();return;
    }
    if(phase==='precipitation'){
      const cx=x+w*.5,cy=y+h*.25,r=Math.min(w,h)*.10;
      ctx.fillStyle=P[4];
      for(const [dx,dy,rr] of [[-1,0,.8],[0,-.4,1.15],[1,0,.85]]){
        ctx.beginPath();ctx.arc(cx+dx*r,cy+dy*r,rr*r,0,Math.PI*2);ctx.fill();
      }
      roundRect(ctx,cx-r*1.8,cy,r*3.6,r*.7,r*.3);ctx.fill();
      ctx.fillStyle=rgba(P[3],.24);ctx.beginPath();ctx.moveTo(x+w*.04,y+h*.82);
      ctx.lineTo(x+w*.3,y+h*.63);ctx.lineTo(x+w*.5,y+h*.79);ctx.lineTo(x+w*.7,y+h*.67);
      ctx.lineTo(x+w*.96,y+h*.83);ctx.lineTo(x+w*.96,y+h*.92);ctx.lineTo(x+w*.04,y+h*.92);ctx.closePath();ctx.fill();
      ctx.strokeStyle=P[3];ctx.lineWidth=Math.max(3,w*.006);ctx.lineCap='round';
      for(let i=0;i<9;i++){const rx=x+w*(.24+i*.065),ry=y+h*(.39+((t*.26+i*.17)%1)*.32);
        ctx.beginPath();ctx.moveTo(rx,ry);ctx.lineTo(rx-w*.012,ry+h*.05);ctx.stroke();}
      ctx.restore();return;
    }
    // The drawings are schematic: water is not shown traveling in a fixed loop.
    ctx.fillStyle=rgba(P[3],.22);ctx.fillRect(x+w*.04,y+h*.72,w*.92,h*.19);
    ctx.strokeStyle=P[3];ctx.lineWidth=Math.max(2,w*.004);
    for(let j=0;j<3;j++){ctx.beginPath();for(let i=0;i<=32;i++){
      const px=x+w*(.04+.92*i/32),py=y+h*(.75+j*.05)+Math.sin(i*.55+t*1.5+j)*h*.012;
      if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }ctx.stroke();}
    ctx.globalAlpha=emphasis('evaporation');ctx.fillStyle=P[2];
    ctx.beginPath();ctx.arc(x+w*.18,y+h*.18,Math.min(w,h)*.095,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle=P[2];ctx.lineWidth=Math.max(2,w*.004);
    for(let j=0;j<3;j++){
      const ax=x+w*(.22+j*.11),ay=y+h*.67;
      const shift=((t*.12+j*.25)%1)*h*.15;ctx.beginPath();ctx.moveTo(ax,ay-shift);ctx.lineTo(ax,ay-h*.14-shift);
      ctx.lineTo(ax-w*.018,ay-h*.11-shift);ctx.moveTo(ax,ay-h*.14-shift);ctx.lineTo(ax+w*.018,ay-h*.11-shift);ctx.stroke();
    }
    ctx.globalAlpha=emphasis('condensation');ctx.fillStyle=P[4];
    const cx=x+w*.64,cy=y+h*.27,r=Math.min(w,h)*.09;
    for(const [dx,dy,rr] of [[-1,0,.8],[0,-.35,1.15],[1,0,.85]]){
      ctx.beginPath();ctx.arc(cx+dx*r,cy+dy*r,rr*r,0,Math.PI*2);ctx.fill();
    }
    roundRect(ctx,cx-r*1.8,cy,r*3.6,r*.7,r*.3);ctx.fill();
    ctx.globalAlpha=emphasis('precipitation');ctx.strokeStyle=P[3];ctx.lineWidth=Math.max(3,w*.005);ctx.lineCap='round';
    for(let i=0;i<7;i++){
      const rx=x+w*(.52+i*.045),ry=y+h*(.41+((t*.22+i*.19)%1)*.25);
      ctx.beginPath();ctx.moveTo(rx,ry);ctx.lineTo(rx-w*.008,ry+h*.045);ctx.stroke();
    }
    ctx.restore();
  }
  function drawGeography(ctx,b,scene,P,t,p){
    const world=VES.world||[], pad=b.w*.04, x=b.x+pad,y=b.y+b.h*.12,w=b.w-pad*2,h=b.h*.70;
    const points=(Array.isArray(scene.points)?scene.points:[]).filter(pt=>pt && pt.lon!=null && pt.lat!=null && Number.isFinite(Number(pt.lon))&&Number.isFinite(Number(pt.lat)) &&
      Math.abs(Number(pt.lon))<=180&&Math.abs(Number(pt.lat))<=90);
    const lons=points.map(pt=>Number(pt.lon)), lats=points.map(pt=>Number(pt.lat));
    const local=points.length && Math.max(...lons)-Math.min(...lons)<130;
    const lonCenter=local?(Math.max(...lons)+Math.min(...lons))/2:0;
    const latCenter=local?(Math.max(...lats)+Math.min(...lats))/2:0;
    const lonSpan=local?Math.max(35,(Math.max(...lons)-Math.min(...lons))*2.4):360;
    const latSpan=local?Math.max(24,(Math.max(...lats)-Math.min(...lats))*2.4,lonSpan*h/w):180;
    const project=(lon,lat)=>[x+(lon-lonCenter+lonSpan/2)/lonSpan*w,y+(latCenter+latSpan/2-lat)/latSpan*h];
    const selected=new Set((Array.isArray(scene.highlightCountries)?scene.highlightCountries:[]).map(s=>String(s).toLowerCase()));
    ctx.save(); ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    for(const country of world){
      const hi=selected.has(String(country.n||'').toLowerCase())||selected.has(String(country.iso||'').toLowerCase());
      for(const ring of country.r||[]){
        if(!ring||ring.length<4) continue;
        ctx.beginPath(); for(let i=0;i<ring.length;i+=2){ const [px,py]=project(ring[i],ring[i+1]); if(i===0)ctx.moveTo(px,py); else ctx.lineTo(px,py); }
        ctx.closePath(); ctx.fillStyle=hi?rgba(P[2],.55):rgba(P[3],.15); ctx.fill();
        ctx.strokeStyle=hi?rgba(P[2],.95):rgba(P[4],.25); ctx.lineWidth=hi?1.5:.55; ctx.stroke();
      }
    }
    if(points.length>1){
      const a=project(Number(points[0].lon),Number(points[0].lat)), z=project(Number(points[1].lon),Number(points[1].lat));
      ctx.strokeStyle=P[2]; ctx.lineWidth=3; ctx.setLineDash([8,6]); ctx.lineDashOffset=-t*12;
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(a[0]+(z[0]-a[0])*easeOut(p),a[1]+(z[1]-a[1])*easeOut(p));ctx.stroke();ctx.setLineDash([]);
    }
    points.forEach((pt,i)=>{
      const [px,py]=project(Number(pt.lon),Number(pt.lat));
      ctx.fillStyle=P[2];ctx.beginPath();ctx.arc(px,py,Math.max(4,b.w*.008),0,Math.PI*2);ctx.fill();
      if(pt.label){
        ctx.font=`700 ${Math.max(12,Math.floor(Math.min(b.w,b.h)*.045))}px "Segoe UI", Arial`;
        ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle=P[4];
        const label=String(pt.label), labelWidth=ctx.measureText(label).width;
        const lx=i%2===0?x+8:Math.max(x+8,x+w-labelWidth-8);
        const ly=i%2===0?y+14:y+h-14;
        ctx.strokeStyle=rgba(P[4],.55);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(lx+labelWidth/2,ly);ctx.stroke();
        ctx.fillText(label,lx,ly);
      }
    });
    ctx.restore();
  }
  function drawCharacter(ctx,b,P,t,scene){
    const x=b.x+b.w*.5,y=b.y+b.h*.46, s=Math.min(b.w,b.h)*.75;
    ctx.save(); ctx.translate(x,y+Math.sin(t*1.2)*s*.012);
    ctx.fillStyle=rgba(P[4],.10);ctx.beginPath();ctx.ellipse(0,s*.43,s*.28,s*.06,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=P[3];roundRect(ctx,-s*.18,-s*.02,s*.36,s*.39,s*.09);ctx.fill();
    ctx.fillStyle='#e9c8aa';ctx.beginPath();ctx.arc(0,-s*.18,s*.14,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=P[0];ctx.beginPath();ctx.arc(0,-s*.21,s*.145,Math.PI,Math.PI*2);ctx.fill();
    ctx.strokeStyle=P[3];ctx.lineCap='round';ctx.lineWidth=s*.09;ctx.beginPath();ctx.moveTo(-s*.13,s*.06);ctx.lineTo(-s*.28,s*.2);ctx.moveTo(s*.13,s*.06);ctx.lineTo(s*.29,s*(.03+.035*Math.sin(t*1.5)));ctx.stroke();
    ctx.strokeStyle=P[4];ctx.lineWidth=s*.055;ctx.beginPath();ctx.moveTo(-s*.08,s*.37);ctx.lineTo(-s*.09,s*.52);ctx.moveTo(s*.08,s*.37);ctx.lineTo(s*.09,s*.52);ctx.stroke();
    if(scene.characterProp==='board'){
      ctx.fillStyle=rgba(P[4],.14);roundRect(ctx,s*.28,-s*.23,s*.32,s*.27,s*.025);ctx.fill();
      ctx.strokeStyle=P[2];ctx.lineWidth=s*.014;ctx.beginPath();ctx.moveTo(s*.33,-s*.06);ctx.lineTo(s*.39,-s*.13);ctx.lineTo(s*.44,-s*.09);ctx.lineTo(s*.54,-s*.19);ctx.stroke();
    }else if(scene.characterProp==='book'){
      ctx.fillStyle=P[2];ctx.fillRect(-s*.47,s*.07,s*.18,s*.23);
      ctx.strokeStyle=P[4];ctx.lineWidth=s*.01;ctx.strokeRect(-s*.47,s*.07,s*.18,s*.23);
    }else if(scene.characterProp==='screen'){
      ctx.fillStyle=P[4];roundRect(ctx,s*.30,-s*.21,s*.32,s*.23,s*.02);ctx.fill();
      ctx.fillStyle=P[3];ctx.fillRect(s*.33,-s*.18,s*.26,s*.16);
      ctx.strokeStyle=P[4];ctx.lineWidth=s*.018;ctx.beginPath();ctx.moveTo(s*.46,s*.02);ctx.lineTo(s*.46,s*.10);ctx.stroke();
    }
    ctx.restore();
  }
  function drawWord(ctx,b,scene,P,p){
    const word=String(scene.visualWord||scene.visualElements?.[0]||'');
    if(!word) return;
    ctx.save(); ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle=P[2];
    const font=VES.layout.visualWordFont(ctx,b,word,String(scene.stylePreset||'').toLowerCase().includes('kinetic'));
    ctx.globalAlpha=easeOut(clamp(p*3)); ctx.font=`800 ${font.size}px ${font.family}`;
    ctx.fillText(word,b.x+b.w*.5,b.y+b.h*.5,b.w*.84);ctx.restore();
  }
  function drawEditorialLabels(ctx,scene,plan,P,p,W,H,fullBleed){
    const {eyebrow,headline,support}=plan.regions, m=plan.measurements, art=plan.artDirection;
    ctx.save();
    if(fullBleed){ctx.shadowColor='rgba(0,0,0,.75)';ctx.shadowBlur=H*.007;ctx.shadowOffsetY=H*.002;}
    ctx.fillStyle=P[2];ctx.fillRect(eyebrow.x,eyebrow.y-Math.max(5,H*.006),Math.min(W*.035,eyebrow.w),Math.max(2,H*.003));
    textBlock(ctx,eyebrow,m.eyebrow,P[2],easeOut(clamp(p*4)));
    textBlock(ctx,headline,m.headline,P[4],easeOut(clamp(p*(art==='cinematic'?2:3))));
    textBlock(ctx,support,m.support,rgba(P[4],.82),easeOut(clamp((p-.08)*2.5)));
    ctx.restore();
  }
  function drawEditorial(ctx,scene,t,p){
    const W=R.W(),H=R.H();
    const style=String(scene.stylePreset||scene.style?.name||'').toLowerCase();
    const palettes={
      'modern-infographic':['#f5f2e9','#e4ebdf','#b63824','#006a72','#142d3b'],
      'geographic-storytelling':['#dce7dd','#c9d8ca','#9a421c','#246d68','#152f2d'],
      'character-explanation':['#f8eadb','#edd2ba','#963b2e','#30617c','#302436'],
      'kinetic-typography':['#141111','#261818','#ff6b35','#f7bc55','#fff9f3'],
      'data-visualization':['#071925','#0e3040','#ffc85c','#47d8d5','#f4ffff'],
      'cinematic-documentary':['#09101c','#172536','#e6bc79','#81c6e0','#fff9ee']
    };
    const explicit=window.__SCENE__?.palette||window.__SCENE__?.style?.palette;
    const P=explicit||(scene.composition?.usePresetPalette===false?R.pal(scene):(palettes[style]||R.pal(scene)));
    const plan=VES.layout.plan(ctx,{...scene,palette:P},W,H,!!window.__CFG__?.burnSubtitles);
    window.__VES_LAYOUT_REPORT__={sceneId:scene.id||null,engine:plan.engine,orientation:plan.orientation,
      layout:plan.layout,artDirection:plan.artDirection,valid:plan.valid,coverage:plan.coverage,contrastRatios:plan.contrastRatios,
      visualScope:plan.visualScope,regions:plan.regions,issues:plan.issues};
    const {eyebrow,headline,support,visual}=plan.regions, m=plan.measurements;
    const fullBleed=scene.composition?.visualMode==='full-bleed' &&
      ['water-cycle','seed-starting','flow','chart','vector-scene','solar-energy','illustration-plate'].includes(scene.graphic);
    if(window.__VES_TEXT_ONLY__){
      if(scene.graphic==='solar-energy') VES.energyScenes.draw(ctx,W,H,visual,scene,t,p,P);
      if(scene.graphic==='illustration-plate') VES.illustrationPlates.draw(ctx,W,H,visual,scene,t,p,P);
      drawEditorialLabels(ctx,scene,plan,P,p,W,H,fullBleed);return;
    }
    ctx.save();
    const bg=ctx.createLinearGradient(0,0,W,H);
    bg.addColorStop(0,P[0]);bg.addColorStop(.7,P[1]);bg.addColorStop(1,P[0]);
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    // Style-specific background grammar; all marks stay behind semantic content.
    const kind=scene.graphic||'word', art=plan.artDirection;
    ctx.strokeStyle=rgba(P[4],.045);ctx.lineWidth=1;
    if(art==='dataviz'||art==='geographic'){
      for(let i=1;i<8;i++){ctx.beginPath();ctx.moveTo(W*i/8,0);ctx.lineTo(W*i/8,H);ctx.stroke();}
      for(let i=1;i<6;i++){ctx.beginPath();ctx.moveTo(0,H*i/6);ctx.lineTo(W,H*i/6);ctx.stroke();}
    }else if(art==='cinematic'){
      for(let i=0;i<55;i++){
        const x=M.hash(i*3+7)*W,y=M.hash(i*5+11)*H;
        ctx.fillStyle=rgba(P[4],.08+M.hash(i+4)*.18);ctx.fillRect(x,y,2,2);
      }
    }else if(art==='kinetic'){
      ctx.fillStyle=rgba(P[2],.17);ctx.fillRect(0,0,W*.025,H);
      ctx.fillRect(W*.975,0,W*.025,H);
    }else if(art==='character'){
      const glow=ctx.createRadialGradient(W*.25,H*.38,0,W*.25,H*.38,W*.45);
      glow.addColorStop(0,rgba(P[2],.10));glow.addColorStop(1,rgba(P[2],0));
      ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
    }else{
      for(let i=1;i<6;i++){ctx.beginPath();ctx.moveTo(W*i/6,0);ctx.lineTo(W*i/6,H);ctx.stroke();}
    }
    if(fullBleed){
      if(scene.graphic==='water-cycle') VES.illustrations.fullBleedWater(ctx,W,H,visual,scene,t,p);
      else if(scene.graphic==='seed-starting') VES.illustrations.fullBleedSeed(ctx,W,H,visual,scene,t,p);
      else if(scene.graphic==='vector-scene') VES.vectorScene.draw(ctx,W,H,visual,scene.artwork,t,p,scene);
      else if(scene.graphic==='solar-energy') VES.energyScenes.draw(ctx,W,H,visual,scene,t,p,P);
      else if(scene.graphic==='illustration-plate') VES.illustrationPlates.draw(ctx,W,H,visual,scene,t,p,P);
      else VES.illustrations.fullBleedDiagram(ctx,W,H,P,t);
    }
    if(!window.__VES_HIDE_EDITORIAL_TEXT__) drawEditorialLabels(ctx,scene,plan,P,p,W,H,fullBleed);
    if(!fullBleed && art==='infographic'){
      ctx.fillStyle=rgba(P[3],.10);ctx.fillRect(visual.x,visual.y,visual.w,visual.h);
      ctx.strokeStyle=rgba(P[4],.45);ctx.lineWidth=Math.max(2,W*.001);
      ctx.strokeRect(visual.x,visual.y,visual.w,visual.h);
    }else if(!fullBleed && art==='dataviz'){
      ctx.fillStyle=rgba(P[0],.42);ctx.fillRect(visual.x,visual.y,visual.w,visual.h);
      ctx.strokeStyle=rgba(P[3],.45);ctx.strokeRect(visual.x,visual.y,visual.w,visual.h);
    }else if(!fullBleed && art==='character'){
      ctx.fillStyle=rgba(P[3],.10);ctx.beginPath();
      ctx.ellipse(visual.x+visual.w*.5,visual.y+visual.h*.57,visual.w*.47,visual.h*.40,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=rgba(P[2],.10);ctx.fillRect(visual.x,visual.y+visual.h*.88,visual.w,visual.h*.03);
    }
    if(fullBleed && (kind==='flow'||kind==='chart')){
      ctx.save();ctx.beginPath();ctx.rect(visual.x,visual.y,visual.w,visual.h);ctx.clip();
      if(kind==='flow')drawFullBleedFlow(ctx,visual,scene,P,p);else drawChart(ctx,visual,scene,P,p);
      ctx.restore();
    }else if(!fullBleed){
    ctx.save(); ctx.beginPath();ctx.rect(visual.x,visual.y,visual.w,visual.h);ctx.clip();
    const camera=String(scene.camera?.type||scene.camera?.move||'locked').toLowerCase();
    const zoom=camera.includes('push')||camera.includes('zoom')?1+0.025*M.easeInOut(p):1;
    ctx.translate(visual.x+visual.w/2,visual.y+visual.h/2);ctx.scale(zoom,zoom);ctx.translate(-visual.x-visual.w/2,-visual.y-visual.h/2);
    if(kind==='orbit') planet(ctx,visual.x+visual.w*.5,visual.y+visual.h*.5,Math.min(visual.w,visual.h)*.27,P,t);
    else if(kind==='chart') drawChart(ctx,visual,scene,P,p);
    else if(kind==='flow') drawFlow(ctx,visual,scene,P,p);
    else if(kind==='map') drawGeography(ctx,visual,scene,P,t,p);
    else if(kind==='character') drawCharacter(ctx,visual,P,t,scene);
    else if(kind==='water-cycle') drawWaterCycle(ctx,visual,scene,P,t,p);
    else if(kind==='landscape' && VES.illustrations) VES.illustrations.landscape(ctx,visual,scene,t,p);
    else if(kind==='word') drawWord(ctx,visual,scene,P,p);
    ctx.restore();
    }
    ctx.restore();
  }
  VES.scenes.drawEditorial=drawEditorial;
})();
