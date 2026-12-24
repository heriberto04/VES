/* The same analytic signal drives trace, cursor and numerical readout. */
(() => {
  const clamp=v=>Math.max(0,Math.min(1,v));
  const degrees=phase=>phase*Math.PI/180;
  const signals={
    sine:(model,t)=>model.amplitude*Math.sin(2*Math.PI*model.cycles*t+degrees(model.phase)),
    cosine:(model,t)=>model.amplitude*Math.cos(2*Math.PI*model.cycles*t+degrees(model.phase)),
    damped:(model,t)=>model.amplitude*Math.exp(-model.damping*t)*Math.cos(2*Math.PI*model.cycles*t+degrees(model.phase)),
    square:(model,t)=>model.amplitude*Math.sign(Math.sin(2*Math.PI*model.cycles*t+degrees(model.phase))||1),
    triangle:(model,t)=>model.amplitude*(2/Math.PI)*Math.asin(Math.sin(2*Math.PI*model.cycles*t+degrees(model.phase))),
    sawtooth:(model,t)=>{const f=model.cycles*t+model.phase/360;return model.amplitude*2*(f-Math.floor(f+.5));},
  };
  const decimal=(n,digits=4)=>Number(n.toPrecision(digits));
  VES.registerStyle('lemo:oscilloscope-math',{draw(ctx,w,h,scene,t,progress){
    const m={wave:'sine',amplitude:1,cycles:2,phase:0,damping:.4,focus:.4,...(scene.lemo||{})};
    if(!signals[m.wave])m.wave='sine';
    for(const k of ['amplitude','cycles','phase','damping','focus'])
      if(!Number.isFinite(m[k]))m[k]={amplitude:1,cycles:2,phase:0,damping:.4,focus:.4}[k];
    const u=Math.min(w,h),vertical=h>w;
    const plotX=w*.095,plotY=h*(vertical?.235:.24),plotW=w*.81,plotH=h*(vertical?.5:.5);
    const timeMin=m.focus*.50*progress;
    const timeSpan=1-m.focus*.55*progress;
    const height=plotH*.40/Math.max(1,m.amplitude);
    const baseline=plotY+plotH*.50;
    const read=signals[m.wave];
    const sample=f=>[plotX+f*plotW,baseline-height*read(m,timeMin+f*timeSpan)];
    const glass=ctx.createRadialGradient(w*.5,h*.44,0,w*.5,h*.44,h*.82);
    glass.addColorStop(0,'#102617');glass.addColorStop(1,'#020603');
    ctx.fillStyle=glass;ctx.fillRect(0,0,w,h);
    /* glass bezel: rounded frame, corner screws, inner shadow line */
    ctx.save();
    ctx.strokeStyle='rgba(120,255,170,.28)';ctx.lineWidth=Math.max(1.5,u*.003);
    ctx.beginPath();ctx.roundRect(plotX-u*.028,plotY-u*.028,plotW+u*.056,plotH+u*.056,u*.03);ctx.stroke();
    ctx.strokeStyle='rgba(120,255,170,.12)';
    ctx.beginPath();ctx.roundRect(plotX-u*.018,plotY-u*.018,plotW+u*.036,plotH+u*.036,u*.024);ctx.stroke();
    ctx.fillStyle='rgba(160,255,195,.5)';
    for(const [fx,fy] of [[0,0],[1,0],[0,1],[1,1]]){
      ctx.beginPath();
      ctx.arc(plotX-u*.028+fx*(plotW+u*.056),plotY-u*.028+fy*(plotH+u*.056),u*.004,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle='rgba(86,160,110,.55)';ctx.lineWidth=u*.0016;
    ctx.setLineDash([u*.002,u*.005]);
    for(let i=0;i<=10;i++){
      const x=plotX+i*plotW/10;
      ctx.beginPath();ctx.moveTo(x,plotY);ctx.lineTo(x,plotY+plotH);ctx.stroke();
    }
    const rows=Math.max(5,Math.min(10,Math.round(10*plotH/plotW)));
    for(let i=0;i<=rows;i++){
      const y=plotY+i*plotH/rows;
      ctx.beginPath();ctx.moveTo(plotX,y);ctx.lineTo(plotX+plotW,y);ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.strokeStyle='rgba(140,220,170,.75)';ctx.lineWidth=u*.0018;
    ctx.beginPath();ctx.moveTo(plotX,baseline);ctx.lineTo(plotX+plotW,baseline);ctx.stroke();
    ctx.beginPath();ctx.moveTo(plotX+plotW/2,plotY);ctx.lineTo(plotX+plotW/2,plotY+plotH);ctx.stroke();
    /* 0.2-division ticks on both centre axes */
    ctx.lineWidth=u*.0014;
    for(let i=0;i<=50;i++){
      const x=plotX+i*plotW/50;
      ctx.beginPath();ctx.moveTo(x,baseline-u*.006);ctx.lineTo(x,baseline+u*.006);ctx.stroke();
    }
    for(let i=0;i<=40;i++){
      const y=plotY+i*plotH/40;
      ctx.beginPath();ctx.moveTo(plotX+plotW/2-u*.006,y);ctx.lineTo(plotX+plotW/2+u*.006,y);ctx.stroke();
    }
    /* amplitude guides at +A / -A */
    ctx.strokeStyle='rgba(255,181,71,.4)';ctx.setLineDash([u*.012,u*.01]);
    for(const dir of [-1,1]){
      const gy=baseline+dir*height*m.amplitude;
      if(gy>plotY&&gy<plotY+plotH){
        ctx.beginPath();ctx.moveTo(plotX,gy);ctx.lineTo(plotX+plotW,gy);ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.save();
    ctx.beginPath();ctx.rect(plotX,plotY,plotW,plotH);ctx.clip();
    const fraction=.17+.71*(.5-.5*Math.cos(Math.PI*clamp(progress==null?Math.min(1,t/6):progress)));
    const end=fraction;
    const tracePath=upto=>{
      ctx.beginPath();
      for(let i=0;i<=220;i++)ctx.lineTo(...sample(i/220*upto));
    };
    /* afterglow ghosts behind the writing point */
    for(const [back,alpha] of [[.055,.16],[.03,.3]]){
      if(end-back>0){
        tracePath(end-back);
        ctx.strokeStyle=`rgba(77,255,136,${alpha})`;
        ctx.lineWidth=u*.0026;ctx.shadowBlur=0;ctx.stroke();
      }
    }
    tracePath(end);
    ctx.strokeStyle='#4dff88';ctx.shadowColor='#38ef69';ctx.shadowBlur=u*.014;ctx.lineWidth=u*.0034;
    ctx.stroke();
    /* pale hot core over the beam */
    tracePath(end);
    ctx.strokeStyle='rgba(230,255,238,.75)';ctx.shadowBlur=0;ctx.lineWidth=u*.0013;
    ctx.stroke();
    const [cursorX,cursorY]=sample(end);
    ctx.strokeStyle='#ffb547';ctx.lineWidth=u*.0018;
    ctx.beginPath();ctx.moveTo(cursorX,plotY);ctx.lineTo(cursorX,plotY+plotH);ctx.stroke();
    /* amber cursor flag at the top of the measurement line */
    ctx.fillStyle='#ffb547';
    ctx.beginPath();
    ctx.moveTo(cursorX-u*.012,plotY);ctx.lineTo(cursorX+u*.012,plotY);ctx.lineTo(cursorX,plotY+u*.018);
    ctx.closePath();ctx.fill();
    ctx.shadowColor='#b6ffd0';ctx.shadowBlur=u*.02;
    ctx.fillStyle='#efffea';ctx.beginPath();ctx.arc(cursorX,cursorY,u*.0075,0,Math.PI*2);ctx.fill();
    ctx.shadowBlur=0;
    ctx.restore();
    const names={sine:'sin',cosine:'cos',damped:'cos',square:'square',triangle:'triangle',sawtooth:'sawtooth'};
    const trig=names[m.wave]||'cos';
    const decay=m.wave==='damped'?` exp(-${decimal(m.damping)}t) `:' ';
    const phase=m.phase===0?'':` ${m.phase<0?'-':'+'} ${decimal(Math.abs(m.phase))}π/180`;
    const formula=`y(t) = ${decimal(m.amplitude)}${decay}${trig}(2π·${decimal(m.cycles)}t${phase})`;
    const fit=(text,weight,family,size)=>{
      let px=u*size;ctx.font=`${weight} ${px}px ${family}`;
      const tw=ctx.measureText(text).width;
      if(tw>plotW){px*=plotW/tw;ctx.font=`${weight} ${px}px ${family}`;}
    };
    ctx.fillStyle='#d2ffdd';fit(scene.title,'600','Georgia, serif',.050);
    ctx.fillText(scene.title,plotX,h*.12);
    ctx.fillStyle='#8dffb0';fit(formula,'400','monospace',.030);
    ctx.fillText(formula,plotX,h*.189);
    const time=timeMin+end*timeSpan, volts=read(m,time);
    ctx.fillStyle='#ffcb79';ctx.font=`600 ${u*.03}px monospace`;
    ctx.fillText(`t = ${decimal(time)} s    y = ${decimal(volts)} V`,plotX,plotY+plotH+u*.062,plotW);
    ctx.fillStyle='#8dffb0';ctx.font=`600 ${u*.027}px monospace`;
    ctx.fillText(`TIME/DIV ${decimal(timeSpan/10)} s   CH1  ${decimal(Math.max(.1,m.amplitude/2))} V/DIV`,
      plotX,plotY+plotH+u*.105,plotW);
    /* RUN indicator + amplitude labels on the guides */
    ctx.fillStyle='#4dff88';
    ctx.beginPath();ctx.arc(plotX+plotW-u*.085,h*.185,u*.008,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#8dffb0';ctx.font=`700 ${u*.026}px monospace`;
    ctx.fillText('RUN',plotX+plotW-u*.065,h*.194);
    ctx.fillStyle='rgba(255,203,121,.9)';ctx.font=`600 ${u*.023}px monospace`;
    ctx.fillText(`+${decimal(m.amplitude)}V`,plotX+u*.012,baseline-height*m.amplitude-u*.014);
    ctx.fillText(`-${decimal(m.amplitude)}V`,plotX+u*.012,baseline+height*m.amplitude+u*.034);
  }});
})();
