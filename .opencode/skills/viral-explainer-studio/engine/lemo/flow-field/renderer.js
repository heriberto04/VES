/* Midpoint integration of analytic fields; every moving mark follows a computed streamline. */
(() => {
  const paper='#ece0c4', ink='#262c38', ramp=['#2c3a4a','#3e525c','#705c3a','#aa632c','#bc3a28'];
  const {hash}=VES.math;
  const paths=new WeakMap();
  function velocity(m,x,y){
    const radius2=x*x+y*y;
    if(m.field==='uniform')return [m.speed,0];
    if(m.field==='vortex'){
      const core=Math.max(m.radius*m.radius,radius2);
      return [-m.speed*m.radius*y/core,m.speed*m.radius*x/core];
    }
    if(radius2<m.radius*m.radius)return [0,0];
    const coefficient=m.radius*m.radius/(radius2*radius2);
    return [m.speed*(1-coefficient*(x*x-y*y)),-m.speed*coefficient*2*x*y];
  }
  function integrate(model,aspect){
    const cached=paths.get(model);
    if(cached?.aspect===aspect)return cached.traces;
    const width=aspect*2.65, boundY=2.65, step=.064;
    const spacing=aspect>1.4?.30:.24, /* thousands of thin lines */ rows=Math.ceil(boundY/spacing),columns=Math.ceil(width/spacing);
    const traces=[];
    function advance(x,y,direction){
      const [u,v]=velocity(model,x,y),speed=Math.hypot(u,v);
      if(speed<.013)return null;
      const middle=velocity(model,x+direction*step*u/speed/2,y+direction*step*v/speed/2);
      const length=Math.hypot(...middle);
      if(length<.013)return null;
      return [x+direction*step*middle[0]/length,y+direction*step*middle[1]/length,length];
    }
    for(let row=-rows;row<=rows;row++)for(let col=-columns;col<=columns;col++){
      const seed=row*911+col*37+21389;
      const x=(col+hash(seed)*.72)*spacing,y=(row+hash(seed+5)*.72)*spacing;
      const sides=[[],[]];
      for(const [i,direction] of [-1,1].entries()){
        let xx=x,yy=y;
        for(let j=0;j<34;j++){
          const p=advance(xx,yy,direction);
          if(!p || Math.abs(p[0])>width || Math.abs(p[1])>boundY)break;
          sides[i].push(p);[xx,yy]=p;
        }
      }
      const points=[...sides[0].reverse(),[x,y,Math.hypot(...velocity(model,x,y))],...sides[1]];
      if(points.length<8)continue;
      const flight=[0];
      for(let i=1;i<points.length;i++)flight.push(flight[i-1]+step/Math.max(.08,points[i][2]**.6));
      traces.push({points,flight,phase:hash(seed+71),band:Math.min(ramp.length-1,
        Math.floor(points[Math.floor(points.length/2)][2]/model.speed*2.1))});
    }
    paths.set(model,{aspect,traces});
    return traces;
  }
  VES.registerStyle('lemo:flow-field',{draw(ctx,w,h,scene,t,progress){
    const m={field:'vortex',speed:1,radius:.55,...(scene.lemo||{})};
    if(!['uniform','vortex','cylinder'].includes(m.field))m.field='vortex';
    if(!Number.isFinite(m.speed)||m.speed<=0)m.speed=1;
    if(!Number.isFinite(m.radius)||m.radius<=0)m.radius=.55;
    const u=Math.min(w,h),vertical=h>w;
    const y=h*(vertical?.21:.225),plotH=h*(vertical?.545:.53),x=w*.073,plotW=w*.854;
    const scale=plotH/5.3*(1+progress*.10);
    const map=([a,b])=>[w/2+a*scale,y+plotH/2-b*scale];
    const traces=integrate(m,plotW/plotH);
    ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#a79777';ctx.lineWidth=u*.0014;
    ctx.strokeRect(x,y,plotW,plotH);
    ctx.save();
    ctx.beginPath();ctx.rect(x,y,plotW,plotH);ctx.clip();
    ctx.lineCap='round';
    for(const trace of traces){
      const {points,flight,phase,band}=trace;
      ctx.strokeStyle=ramp[band];
      ctx.globalAlpha=.5;
      ctx.lineWidth=u*.0017;
      ctx.beginPath();
      for(const point of points)ctx.lineTo(...map(point));
      ctx.stroke();
      const span=flight.at(-1);
      const until=(t*.52/span+phase)%1*span;
      const since=until-.16;
      ctx.globalAlpha=.95;
      ctx.lineWidth=u*.0034;
      const atFlight=f=>{
        if(f<=flight[0])return map(points[0]);
        for(let i=1;i<points.length;i++)if(flight[i]>=f){
          const k=(f-flight[i-1])/Math.max(1e-9,flight[i]-flight[i-1]);
          return map([points[i-1][0]+(points[i][0]-points[i-1][0])*k,
                      points[i-1][1]+(points[i][1]-points[i-1][1])*k]);
        }
        return map(points.at(-1));
      };
      ctx.beginPath();
      ctx.moveTo(...atFlight(Math.max(since,flight[0])));
      for(let i=0;i<points.length;i++)
        if(flight[i]>since && flight[i]<until)ctx.lineTo(...map(points[i]));
      const head=atFlight(Math.min(until,flight.at(-1)));
      ctx.lineTo(...head);
      ctx.stroke();
      if(trace.phase<.07){ /* sparse arrowheads */
        const tail=atFlight(Math.max(flight[0],Math.min(until,flight.at(-1))-.045));
        const ang=Math.atan2(head[1]-tail[1],head[0]-tail[0]);
        const ah=u*.009;
        ctx.beginPath();
        ctx.moveTo(head[0]+Math.cos(ang)*ah,head[1]+Math.sin(ang)*ah);
        ctx.lineTo(head[0]+Math.cos(ang+2.65)*ah,head[1]+Math.sin(ang+2.65)*ah);
        ctx.lineTo(head[0]+Math.cos(ang-2.65)*ah,head[1]+Math.sin(ang-2.65)*ah);
        ctx.closePath();ctx.fillStyle=ramp[band];ctx.fill();
      }
    }
    ctx.globalAlpha=1;
    if(m.field==='cylinder'){
      const [cx,cy]=map([0,0]),cr=m.radius*scale;
      ctx.beginPath();ctx.arc(cx,cy,cr,0,Math.PI*2);
      ctx.fillStyle='#d8c49e';ctx.fill();
      ctx.strokeStyle='#57452c';ctx.lineWidth=u*.0032;ctx.stroke();
      ctx.beginPath();ctx.arc(cx,cy,cr*.86,0,Math.PI*2);
      ctx.strokeStyle='rgba(87,69,44,.45)';ctx.lineWidth=u*.0016;ctx.stroke();
      /* hatch shading on the lower-right limb */
      ctx.save();ctx.beginPath();ctx.arc(cx,cy,cr,0,Math.PI*2);ctx.clip();
      ctx.strokeStyle='rgba(87,69,44,.35)';
      for(let i=-4;i<7;i++){
        ctx.beginPath();
        ctx.moveTo(cx-cr+i*cr*.22,cy+cr);
        ctx.lineTo(cx+i*cr*.22,cy+cr*.15);ctx.stroke();
      }
      ctx.restore();
      /* stagnation points where the flow splits and rejoins */
      ctx.fillStyle='#bc3a28';
      for(const dir of [-1,1]){
        ctx.beginPath();ctx.arc(cx+dir*cr,cy,u*.007,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle=paper;ctx.lineWidth=u*.002;ctx.stroke();
      }
      ctx.fillStyle=ink;ctx.font=`italic 600 ${u*.027}px Georgia, serif`;ctx.textAlign='center';
      ctx.fillText('cylinder',cx,cy+u*.01);
      ctx.textAlign='left';
    }
    if(m.field==='vortex'){
      const [cx,cy]=map([0,0]);
      ctx.strokeStyle='#57452c';ctx.lineWidth=u*.0024;
      ctx.beginPath();ctx.arc(cx,cy,m.radius*scale,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle=ink;ctx.font=`italic 600 ${u*.027}px Georgia, serif`;ctx.textAlign='center';
      ctx.fillText('core',cx,cy+u*.01);ctx.textAlign='left';
    }
    ctx.restore();
    ctx.fillStyle=ink;ctx.font=`700 ${u*.048}px Georgia, serif`;
    ctx.fillText(scene.title,x,h*.134,plotW);
    ctx.font=`italic ${u*.030}px Georgia, serif`;
    ctx.fillText(m.field==='cylinder'?'Ideal potential flow around a cylinder':
      m.field==='vortex'?'Ideal Rankine vortex':'Ideal uniform flow',x,h*.19,plotW);
    /* legend cartouche: the ramp is its own key, with the model speed */
    const legY=y+plotH+u*.024,legH=u*.088;
    ctx.fillStyle='rgba(246,238,218,.92)';
    ctx.fillRect(x,legY,plotW,legH);
    ctx.strokeStyle='#a79777';ctx.lineWidth=u*.0016;
    ctx.strokeRect(x,legY,plotW,legH);
    ctx.strokeRect(x+3,legY+3,plotW-6,legH-6);
    ctx.fillStyle=ink;ctx.font=`600 ${u*.023}px monospace`;
    ctx.fillText('RELATIVE SPEED',x+u*.025,legY+legH*.64);
    const swX=x+u*.30,swW=Math.min(u*.34,plotW-u*.52);
    ramp.forEach((c,i)=>{
      ctx.fillStyle=c;
      ctx.fillRect(swX+i*swW/ramp.length,legY+legH*.22,swW/ramp.length-2,legH*.34);
    });
    ctx.fillStyle=ink;ctx.font=`600 ${u*.021}px monospace`;
    ctx.fillText('slow',swX,legY+legH*.86);
    ctx.textAlign='right';
    ctx.fillText('fast',swX+swW,legY+legH*.86);
    ctx.fillText(`U = ${m.speed}`,x+plotW-u*.025,legY+legH*.64);
    ctx.textAlign='left';
    ctx.font=`600 ${u*.021}px monospace`;ctx.fillStyle='#6a5c40';
    ctx.fillText('ILLUSTRATIVE MODEL',x,legY+legH+u*.038,plotW);
  }});
})();
