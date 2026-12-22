/* One pictogram per card over a square-cell moving disc pattern. */
(() => {
  const palettes={
    coast:['#163044','#23566d','#28758b','#3b8da0','#62a8ac'],
    orchard:['#312d1d','#55542d','#686834','#858648','#a5a866'],
    ember:['#421d2e','#682d3e','#8b394a','#a95458','#c77266'],
  };
  const ease=v=>1-(1-Math.max(0,Math.min(1,v)))**3;
  function disk(ctx,x,y,r){
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  VES.registerStyle('lemo:pictogram-motion',{draw(ctx,w,h,scene,t){
    const {glyph,hue,index,total,label}=scene.lemo;
    const palette=palettes[hue],u=Math.min(w,h),vertical=h>w;
    const cell=u*.17;
    ctx.fillStyle=palette[1];ctx.fillRect(0,0,w,h);
    for(let row=0;row<Math.ceil(h/cell);row++){
      const offset=(row%2?1:-1)*((t*.14)%1)*cell;
      for(let col=-2;col<Math.ceil(w/cell)+2;col++){
        const x=offset+col*cell,y=row*cell;
        ctx.fillStyle=palette[2+(row+Math.abs(col))%2];
        disk(ctx,x,y,cell*.49);
        if((row+Math.abs(col))%3===0){
          ctx.fillStyle=palette[1];
          disk(ctx,x+cell*.23,y+cell*.24,cell*.12);
        }
      }
    }
    ctx.fillStyle='#101b2b45';ctx.fillRect(0,0,w,h);
    const cx=w*(vertical?.51:.69),cy=h*(vertical?.39:.46),size=u*(vertical?.62:.74);
    ctx.fillStyle=palette[4];
    disk(ctx,cx,cy,size*.53);
    ctx.strokeStyle=ctx.fillStyle='#fff3df';
    ctx.lineCap='round';
    ctx.lineJoin='round';
    for(const [i,item] of glyph.entries()){
      const entry=ease((t-.055*i)/.27);
      if(!entry)continue;
      const [x,y]=item.from;
      const delta=(1-entry)*u*.16*(i%2?1:-1);
      const sx=cx-size/2+x*size/100+delta,sy=cy-size/2+y*size/100;
      if(item.kind==='disc'){
        disk(ctx,sx,sy,item.size*size/200);
      }else{
        const [ex,ey]=item.to;
        ctx.lineWidth=item.size*size/100;
        ctx.beginPath();ctx.moveTo(sx,sy);
        ctx.lineTo(cx-size/2+ex*size/100+delta,cy-size/2+ey*size/100);
        ctx.stroke();
      }
    }
    const left=w*.07, textY=h*(vertical?.64:.48), tw=w*(vertical?.85:.40);
    ctx.fillStyle='#fff3df';
    ctx.font=`900 ${u*.094}px sans-serif`;
    const lift=ease((t-.16)/.25);
    ctx.save();ctx.beginPath();ctx.rect(left,textY-u*.10,tw,u*.12);ctx.clip();
    ctx.fillText(scene.title,left,textY+(1-lift)*u*.14,tw);
    ctx.restore();
    ctx.font=`600 ${u*.032}px monospace`;
    ctx.fillText(label,left,textY+u*.062,tw);
    ctx.fillText(`${String(index).padStart(2,'0')} / ${total}`,left,h*.106);
    for(let i=0;i<total;i++){
      ctx.fillStyle=i+1===index?'#fff3df':i<index?'#fff3df9c':'#fff3df49';
      const dx=tw/total;
      ctx.fillRect(left+i*dx,h*.14,dx*.73,u*(i+1===index?.015:.008));
    }
  }});
})();
