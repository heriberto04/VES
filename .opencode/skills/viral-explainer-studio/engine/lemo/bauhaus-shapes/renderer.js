/* Geometric roles with quantity encoded exactly by area at the comparison hold. */
(() => {
  const palette={paper:'#f7f6ef',protagonist:'#087b69',field:'#283ac2',pivot:'#edb937',
    secondary:'#cbd2e6',ink:'#191d32'};
  const clamp = v => Math.max(0,Math.min(1,v));
  function shape(ctx, kind, x, y, area) {
    if (kind==='square') {
      const side=Math.sqrt(area);
      ctx.fillRect(x-side/2,y-side/2,side,side);
      return;
    }
    ctx.beginPath();
    if (kind==='circle') {
      ctx.arc(x,y,Math.sqrt(area/Math.PI),0,Math.PI*2);
    } else {
      const side=Math.sqrt(area*4/Math.sqrt(3)), height=side*Math.sqrt(3)/2;
      ctx.moveTo(x,y-height*2/3);
      ctx.lineTo(x-side/2,y+height/3);
      ctx.lineTo(x+side/2,y+height/3);
      ctx.closePath();
    }
    ctx.fill();
  }

  VES.registerStyle('lemo:bauhaus-shapes',{draw(ctx,w,h,scene,t,progress){
    const {shapes,label}=scene.lemo;
    const u=Math.min(w,h),vertical=h>w;
    const mx=w*.085,my=h*(vertical?.17:.19),ww=w*.83,hh=h*(vertical?.5:.52);
    const max=Math.max(...shapes.map(item=>item.amount));
    /* area bound fitted to the stage and to neighbour spacing so shapes
       neither overlap each other nor run into the label line */
    const halfW=(kind,area)=>kind==='circle'?Math.sqrt(area/Math.PI)
      :kind==='square'?Math.sqrt(area)/2:Math.sqrt(area*4/Math.sqrt(3))/2;
    const halfH=(kind,area)=>kind==='circle'?Math.sqrt(area/Math.PI)
      :kind==='square'?Math.sqrt(area)/2:Math.sqrt(area*4/Math.sqrt(3))*Math.sqrt(3)/6;
    let bound=u*u*.125;
    const sorted=[...shapes].sort((a,b)=>a.at[0]-b.at[0]);
    /* scale bound until adjacent half-widths clear each other */
    for(let guard=0;guard<40;guard++){
      let ok=true;
      for(let i=1;i<sorted.length;i++){
        if(Math.abs(sorted[i].at[1]-sorted[i-1].at[1])>=30) continue;
        const gap=(sorted[i].at[0]-sorted[i-1].at[0])*ww/100;
        const sum=halfW(sorted[i].kind,bound*sorted[i].amount/max)
          +halfW(sorted[i-1].kind,bound*sorted[i-1].amount/max);
        if(sum>gap*.94){bound*=.94;ok=false;}
      }
      const tallest=Math.max(...shapes.map(s=>halfH(s.kind,bound*s.amount/max)));
      if(tallest>hh*.4){bound*=.94;ok=false;}
      if(ok) break;
    }
    ctx.fillStyle=palette.paper;
    ctx.fillRect(0,0,w,h);
    const grid=clamp(t/.22)*clamp((.67-progress)*5);
    ctx.fillStyle='rgba(25,29,50,.16)';
    const cell=Math.min(ww,hh)/8;
    for(let x=mx;x<=mx+ww+1;x+=cell) ctx.fillRect(x,my,Math.max(1,u*.0016),hh*grid);
    for(let y=my;y<=my+hh+1;y+=cell) ctx.fillRect(mx,y,ww*grid,Math.max(1,u*.0016));
    /* common baseline: shapes sit on one line so areas compare at a
       glance and every label shares the same row underneath */
    const baseline=my+hh-u*.09;
    ctx.fillStyle=palette.ink;
    ctx.fillRect(mx,baseline,ww,Math.max(1.6,u*.0035));
    ctx.fillStyle=palette.pivot;
    ctx.fillRect(mx,baseline,u*.07,Math.max(3,u*.008));
    for(const [i,item] of shapes.entries()){
      const phase=clamp((t-.12-i*.1)/.42);
      const area=bound*item.amount/max;
      const x=Math.max(mx+halfW(item.kind,area),Math.min(mx+ww-halfW(item.kind,area),
        mx+item.at[0]*ww/100));
      /* bottom of the shape rests on the baseline (triangle: base edge) */
      const y=baseline-halfH(item.kind,area)*(item.kind==='triangle'?1:1);
      ctx.fillStyle=palette[item.role];
      shape(ctx,item.kind,x,y+u*.1*(1-phase)**2,area*phase);
      if(phase>.8){
        ctx.save(); ctx.globalAlpha=(phase-.8)/.2;
        ctx.fillStyle=palette.ink;
        ctx.font=`600 ${u*.026}px sans-serif`;
        ctx.textAlign='center';
        ctx.fillText(item.label,x,baseline+u*.042,ww*.38);
        ctx.restore();
        ctx.textAlign='left';
      }
    }
    ctx.fillStyle=palette.ink;
    let titleSize=u*.061;
    ctx.font=`800 ${titleSize}px sans-serif`;
    while(ctx.measureText(scene.title).width>ww && titleSize>u*.03){
      titleSize*=.92; ctx.font=`800 ${titleSize}px sans-serif`;
    }
    ctx.fillText(scene.title,mx,h*.12);
    ctx.font=`600 ${u*.034}px sans-serif`;
    ctx.fillText(label,mx,my+hh+u*.075,ww);
  }});
})();
