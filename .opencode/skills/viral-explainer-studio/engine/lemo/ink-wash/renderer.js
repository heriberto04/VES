/* Monochrome loaded brushstrokes on a single unrolling paper surface. */
(() => {
  const {hash,smooth}=VES.math;
  const paper='#f2ecde', ink='#221f1c', tones=[.16,.34,.60,.82,.96];
  const grain=document.createElement('canvas');
  grain.width=grain.height=192;
  const fiber=grain.getContext('2d');
  for(let i=0;i<2200;i++){
    fiber.fillStyle=i%8?'#7c695714':'#fff9ec94';
    fiber.fillRect(hash(i+200)*192,hash(i+6001)*192,1+hash(i+109)*4,1);
  }
  function brush(ctx, stroke, w, h, amount, seed){
    if(amount<=0) return;
    const [a,b,c]=stroke.points;
    const unit=Math.min(w,h)/100;
    const samples=Array.from({length:26},(_,i)=>{
      const t=i/25*amount,v=1-t;
      const x=(a[0]*v*v+2*b[0]*v*t+c[0]*t*t)*w/100;
      const y=(a[1]*v*v+2*b[1]*v*t+c[1]*t*t)*h/100;
      const dx=((b[0]-a[0])*v+(c[0]-b[0])*t)*w;
      const dy=((b[1]-a[1])*v+(c[1]-b[1])*t)*h;
      const length=Math.hypot(dx,dy)||1;
      const radius=stroke.width*unit*(.04+.5*Math.sin(Math.PI*t)**1.15)
        *(.86+.28*hash(seed+i));
      return {x,y,rx:-dy/length*radius,ry:dx/length*radius};
    });
    ctx.save();
    ctx.fillStyle=ctx.strokeStyle=ink;
    if(stroke.medium==='wet'){
      for(const [scale,alpha] of [[1.26,.18],[.86,.42],[.67,.56]]){
        ctx.globalAlpha=tones[stroke.tone]*alpha;
        ctx.beginPath();
        for(const [i,{x,y,rx,ry}] of samples.entries()){
          const edge=scale*(1+(.5-hash(seed+i*2))*.23);
          ctx.lineTo(x+rx*edge,y+ry*edge);
        }
        for(const {x,y,rx,ry} of [...samples].reverse())ctx.lineTo(x-rx*scale,y-ry*scale);
        ctx.closePath();
        ctx.fill();
      }
    }
    const bristles=stroke.medium==='wet'?4:14;
    for(let i=0;i<bristles;i++){
      const offset=-.86+1.72*i/(bristles-1);
      ctx.globalAlpha=tones[stroke.tone]*(.20+.49*hash(seed+i*43));
      ctx.lineWidth=unit*(.13+.19*hash(seed+i*75));
      ctx.beginPath();
      let down=false;
      for(const [j,{x,y,rx,ry}] of samples.entries()){
        const cell=Math.floor(j*amount*.62);
        const mark=hash(seed+i*53+cell*113)>(stroke.medium==='dry'?.32:.12);
        if(mark && down)ctx.lineTo(x+rx*offset,y+ry*offset);
        else ctx.moveTo(x+rx*offset,y+ry*offset);
        down=mark;
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  VES.registerStyle('lemo:ink-wash',{draw(ctx,w,h,scene,t,progress){
    const vertical=h>w,u=Math.min(w,h),old=window.__PREV_SCENE__;
    const comesFromPaper=old?.visualStyle==='lemo:ink-wash';
    const slide=comesFromPaper?Math.min(.54,scene.durationSec*.28):0;
    const offset=slide?(1-smooth(t/slide))*w:0;
    ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
    const edge=ctx.createRadialGradient(w*.5,h*.44,u*.30,w*.5,h*.44,h*.82);
    edge.addColorStop(0,'#fff0');edge.addColorStop(1,'#9e825d29');
    ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
    ctx.fillStyle=ctx.createPattern(grain,'repeat');ctx.fillRect(0,0,w,h);
    /* authored 0-100 coordinates are square: keep the sheet near-square
       (capped ratio) so a unified painting is not squashed flat in
       landscape, and scale it up to fill the stage height */
    const height=h*(vertical?.66:.7);
    const width=Math.min(w*.9,height*(vertical?.94:1.14));
    const top=h*(vertical?.09:.07);
    function sheet(item,x,phase){
      ctx.save();ctx.translate(x+(w-width)/2,top);
      ctx.globalCompositeOperation='multiply';
      for(const [i,stroke] of item.lemo.strokes.entries()){
        brush(ctx,stroke,width,height,smooth((phase-i/item.lemo.strokes.length*.47)/.28),523*i+43);
      }
      ctx.globalCompositeOperation='source-over';
      ctx.fillStyle=ink;ctx.font=`italic 600 ${u*.044}px Georgia, serif`;
      if(phase>.57){
        /* title + seal registered together at the sheet's lower edge */
        ctx.fillText(item.title,0,height+u*.08,w*.72);
        const tw=Math.min(ctx.measureText(item.title).width,w*.72);
        ctx.fillStyle='#a63228';
        ctx.fillRect(tw+u*.025,height+u*.045,u*.03,u*.036);
        ctx.strokeStyle='rgba(242,236,222,.9)';ctx.lineWidth=Math.max(1,u*.003);ctx.lineCap='round';
        const sx=tw+u*.025,sy=height+u*.045;
        ctx.beginPath();
        ctx.moveTo(sx+u*.007,sy+u*.012);ctx.lineTo(sx+u*.023,sy+u*.012);
        ctx.moveTo(sx+u*.015,sy+u*.006);ctx.lineTo(sx+u*.015,sy+u*.03);
        ctx.stroke();
      }
      ctx.restore();
    }
    if(offset>0)sheet(old,offset-w,1);
    sheet(scene,offset,Math.max(0,(t-slide)/Math.max(.25,scene.durationSec-slide)));
  }});
})();
