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
    const mx=w*.085,my=h*.21,ww=w*.83,hh=h*(vertical?.42:.48);
    const bound=u*u*.088;
    const max=Math.max(...shapes.map(item=>item.amount));
    ctx.fillStyle=palette.paper;
    ctx.fillRect(0,0,w,h);
    const grid=clamp(t/.22)*clamp((.67-progress)*5);
    ctx.fillStyle='#c7c9ca';
    for(let n=0;n<=10;n++){
      ctx.fillRect(mx+n*ww/10,my,u*.0009,hh*grid);
      ctx.fillRect(mx,my+n*hh/10,ww*grid,u*.0009);
    }
    for(const [i,item] of shapes.entries()){
      const phase=clamp((t-.19-i*.13)/.52);
      const x=mx+item.at[0]*ww/100,y=my+item.at[1]*hh/100;
      ctx.fillStyle=palette[item.role];
      shape(ctx,item.kind,x,y+u*.12*(1-phase)**2,bound*item.amount/max*phase);
      if(phase===1){
        ctx.fillStyle=palette.ink;
        ctx.font=`600 ${u*.026}px sans-serif`;
        ctx.textAlign='center';
        ctx.fillText(item.label,x,y+Math.sqrt(bound*item.amount/max)*.72+u*.042,ww*.38);
        ctx.textAlign='left';
      }
    }
    ctx.fillStyle=palette.ink;
    ctx.font=`800 ${u*.061}px sans-serif`;
    ctx.fillText(scene.title,mx,h*.12,ww);
    ctx.font=`600 ${u*.034}px sans-serif`;
    ctx.fillText(label,mx,h*.704,ww);
  }});
})();
