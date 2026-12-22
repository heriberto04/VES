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
    const spacing=.22, rows=Math.ceil(boundY/spacing),columns=Math.ceil(width/spacing);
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
        for(let j=0;j<22;j++){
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
    const m=scene.lemo,u=Math.min(w,h),vertical=h>w;
    const y=h*.24,plotH=h*(vertical?.40:.46),x=w*.073,plotW=w*.854;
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
      ctx.globalAlpha=.20;
      ctx.lineWidth=u*.0008;
      ctx.beginPath();
      for(const point of points)ctx.lineTo(...map(point));
      ctx.stroke();
      const span=flight.at(-1);
      const until=(t*.52/span+phase)%1*span;
      const since=until-.16;
      ctx.globalAlpha=.78;
      ctx.lineWidth=u*.0016;
      ctx.beginPath();
      let started=false;
      for(let i=0;i<points.length;i++){
        if(flight[i]>=since && flight[i]<=until){
          const point=map(points[i]);
          if(!started)ctx.moveTo(...point);
          else ctx.lineTo(...point);
          started=true;
        }
      }
      if(started)ctx.stroke();
    }
    ctx.globalAlpha=1;
    if(m.field==='cylinder'){
      ctx.beginPath();ctx.arc(...map([0,0]),m.radius*scale,0,Math.PI*2);
      ctx.fillStyle='#cfba96';ctx.fill();
      ctx.strokeStyle='#695439';ctx.lineWidth=u*.002;ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle=ink;ctx.font=`700 ${u*.048}px Georgia, serif`;
    ctx.fillText(scene.title,x,h*.134,plotW);
    ctx.font=`italic ${u*.030}px Georgia, serif`;
    ctx.fillText(m.field==='cylinder'?'Ideal potential flow around a cylinder':
      m.field==='vortex'?'Ideal Rankine vortex':'Ideal uniform flow',x,h*.19,plotW);
    ctx.font=`600 ${u*.024}px monospace`;
    ctx.fillText('ILLUSTRATIVE MODEL  /  RELATIVE SPEED',x,h*(vertical?.666:.731),plotW);
  }});
})();
