/* Geometric roles with quantity encoded exactly by area at the comparison hold. */
(() => {
  const palette={paper:'#f7f6ef',protagonist:'#087b69',field:'#283ac2',pivot:'#edb937',
    secondary:'#cbd2e6',ink:'#191d32'};
  const clamp = v => Math.max(0,Math.min(1,v));
  const K = window.VESKit;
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
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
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
    /* construction grid lays out the scene, then folds away when done */
    const grid=clamp(bp/.25);
    const gridA=.16*clamp((.8-bp)*3);
    ctx.fillStyle=`rgba(25,29,50,${gridA.toFixed(3)})`;
    const cell=Math.min(ww,hh)/8;
    for(let x=mx;x<=mx+ww+1;x+=cell) ctx.fillRect(x,my,Math.max(1,u*.0016),hh*grid);
    for(let y=my;y<=my+hh+1;y+=cell) ctx.fillRect(mx,y,ww*grid,Math.max(1,u*.0016));
    /* common baseline: shapes sit on one line so areas compare at a
       glance and every label shares the same row underneath */
    const baseline=my+hh-u*.09;
    ctx.fillStyle=palette.ink;
    ctx.fillRect(mx,baseline,ww,Math.max(1.6,u*.0035));
    /* baseline is a ruler, not a track: nothing travels on it */
    for(const [i,item] of shapes.entries()){
      const cue=K.resolveCue(item,i,{});
      const raw=cue!=null?K.cuePhase(bp,cue,.18):K.spreadStagger(bp,i,shapes.length,{end:1});
      const phase=raw*raw*(3-2*raw);
      const area=bound*item.amount/max;
      const x=Math.max(mx+halfW(item.kind,area),Math.min(mx+ww-halfW(item.kind,area),
        mx+item.at[0]*ww/100));
      /* bottom of the shape rests on the baseline (triangle: base edge) */
      const y=baseline-halfH(item.kind,area)*(item.kind==='triangle'?1:1);
      /* area is the amount: shapes never breathe, sway or rescale.
         Only the narrated ring moves, outside the measured area. */
      const breathe=1, bob=0, sway=0;
      const hl=K.highlightTravel(bp,i,shapes.length,{end:1});
      if(hl>.02&&phase>0){
        ctx.save(); ctx.globalAlpha=hl*.55; ctx.strokeStyle=palette.ink;
        ctx.lineWidth=Math.max(1.6,u*.004);
        ctx.beginPath();
        ctx.arc(x+sway,y+bob,halfW(item.kind,area)*1.22*(1+.04*Math.sin(t*3+i)),0,Math.PI*2);
        ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle=palette[item.role];
      shape(ctx,item.kind,x+sway,y+bob+u*.1*(1-phase)**2,area*phase*breathe);
      /* no satellite dots: every mark on paper is a quantity or a name */
      const la=clamp((raw-.55)/.3);
      if(la>0){
        ctx.save(); ctx.globalAlpha=la;
        ctx.fillStyle=palette.ink;
        ctx.font=`600 ${u*.026}px sans-serif`;
        ctx.textAlign='center';
        ctx.fillText(item.label,x,baseline+u*.042+(1-la)*u*.016,ww*.38);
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
    ctx.save(); ctx.globalAlpha=K.cuePhase(bp,.5,.25);
    ctx.fillText(label,mx,my+hh+u*.075,ww); ctx.restore();
    /* no decorative orbit: motion is shapes landing and locking */
  }});
})();
