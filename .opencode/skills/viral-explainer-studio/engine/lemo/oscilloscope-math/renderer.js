/* The same analytic signal drives trace, cursor and numerical readout. */
(() => {
  const clamp=v=>Math.max(0,Math.min(1,v));
  const degrees=phase=>phase*Math.PI/180;
  const signals={
    sine:(model,t)=>model.amplitude*Math.sin(2*Math.PI*model.cycles*t+degrees(model.phase)),
    cosine:(model,t)=>model.amplitude*Math.cos(2*Math.PI*model.cycles*t+degrees(model.phase)),
    damped:(model,t)=>model.amplitude*Math.exp(-model.damping*t)*Math.cos(2*Math.PI*model.cycles*t+degrees(model.phase)),
  };
  const decimal=(n,digits=4)=>Number(n.toPrecision(digits));
  VES.registerStyle('lemo:oscilloscope-math',{draw(ctx,w,h,scene,t,progress){
    const m=scene.lemo,u=Math.min(w,h),vertical=h>w;
    const plotX=w*.095,plotY=h*.265,plotW=w*.81,plotH=h*(vertical?.34:.42);
    const timeMin=m.focus*.50*progress;
    const timeSpan=1-m.focus*.55*progress;
    const height=plotH*.40/Math.max(1,m.amplitude);
    const baseline=plotY+plotH*.50;
    const read=signals[m.wave];
    const sample=f=>[plotX+f*plotW,baseline-height*read(m,timeMin+f*timeSpan)];
    const glass=ctx.createRadialGradient(w*.5,h*.44,0,w*.5,h*.44,h*.82);
    glass.addColorStop(0,'#102617');glass.addColorStop(1,'#020603');
    ctx.fillStyle=glass;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#306440';ctx.lineWidth=u*.0015;
    ctx.setLineDash([u*.0018,u*.004]);
    for(let i=0;i<=10;i++){
      const x=plotX+i*plotW/10;
      ctx.beginPath();ctx.moveTo(x,plotY);ctx.lineTo(x,plotY+plotH);ctx.stroke();
    }
    for(let i=0;i<=8;i++){
      const y=plotY+i*plotH/8;
      ctx.beginPath();ctx.moveTo(plotX,y);ctx.lineTo(plotX+plotW,y);ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.strokeStyle='#568363';
    ctx.beginPath();ctx.moveTo(plotX,baseline);ctx.lineTo(plotX+plotW,baseline);ctx.stroke();
    ctx.save();
    ctx.beginPath();ctx.rect(plotX,plotY,plotW,plotH);ctx.clip();
    const sweep=clamp(t/.69), fraction=.17+.71*(.5-.5*Math.cos(Math.PI*progress));
    const end=Math.min(sweep,fraction);
    ctx.beginPath();
    for(let i=0;i<=200;i++)ctx.lineTo(...sample(i/200*sweep));
    ctx.strokeStyle='#4dff88';ctx.shadowColor='#38ef69';ctx.shadowBlur=u*.012;ctx.lineWidth=u*.0031;
    ctx.stroke();
    const [cursorX,cursorY]=sample(end);
    ctx.shadowBlur=0;ctx.strokeStyle='#ffb547';ctx.lineWidth=u*.0013;
    ctx.beginPath();ctx.moveTo(cursorX,plotY);ctx.lineTo(cursorX,plotY+plotH);ctx.stroke();
    ctx.fillStyle='#efffea';ctx.beginPath();ctx.arc(cursorX,cursorY,u*.005,0,Math.PI*2);ctx.fill();
    ctx.restore();
    const trig=m.wave==='sine'?'sin':'cos';
    const decay=m.wave==='damped'?` exp(-${decimal(m.damping)}t) `:' ';
    const phase=m.phase===0?'':` ${m.phase<0?'-':'+'} ${decimal(Math.abs(m.phase))}pi/180`;
    const formula=`y(t) = ${decimal(m.amplitude)}${decay}${trig}(2pi * ${decimal(m.cycles)}t${phase})`;
    ctx.fillStyle='#d2ffdd';ctx.font=`600 ${u*.050}px Georgia, serif`;
    ctx.fillText(scene.title,plotX,h*.12,plotW);
    ctx.fillStyle='#8dffb0';ctx.font=`${u*.030}px monospace`;
    ctx.fillText(formula,plotX,h*.189,plotW);
    const time=timeMin+end*timeSpan, volts=read(m,time);
    ctx.fillStyle='#ffcb79';ctx.font=`600 ${u*.026}px monospace`;
    ctx.fillText(`t = ${decimal(time)} s     y = ${decimal(volts)} V`,plotX,h*(vertical?.645:.713),plotW);
    ctx.fillStyle='#8dffb0';
    ctx.fillText(`TIME/DIV ${decimal(timeSpan/10)} s`,plotX,h*(vertical?.670:.743),plotW);
  }});
})();
