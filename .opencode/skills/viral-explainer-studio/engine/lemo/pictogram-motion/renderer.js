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
  VES.registerStyle('lemo:pictogram-motion',{draw(ctx,w,h,scene,t, progress){
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const {glyph,hue,index,total,label}=scene.lemo;
    const palette=palettes[hue],u=Math.min(w,h),vertical=h>w;
    /* cartoon staging: one protagonist disc, the glyph piece the
       narration is on highlighted, older pieces dimmed instead of
       accumulating at full strength; disc/title/label/index clear of
       the top player chrome and the burned-caption box (top ~.702h
       vertical, ~.833h horizontal), calm band behind the captions. */
    const captionTop=h*(vertical?.695:.825);
    const currentPiece=Math.min(glyph.length-1,
      Math.floor(bp*Math.max(1,glyph.length)));
    const SHOTS=[1,1.05,1.09]; /* wide / medium / close per subject piece */
    const shotBlend=ease((bp*3)%1/.35);
    const shot=SHOTS[Math.max(0,Math.floor(bp*3)-1)%3]+
      (SHOTS[Math.floor(bp*3)%3]-SHOTS[Math.max(0,Math.floor(bp*3)-1)%3])*shotBlend;
    const cell=u*.17;
    ctx.fillStyle=palette[1];ctx.fillRect(0,0,w,h);
    const drift=((t*.14)%1)*cell;
    for(let row=0;row<Math.ceil(captionTop/cell);row++){
      const offset=drift+(row%2?cell/2:0);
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
    ctx.fillStyle='rgba(10,22,36,.48)';ctx.fillRect(0,0,w,captionTop);
    ctx.fillStyle=palette[1]; /* calm band behind the burned captions */
    ctx.fillRect(0,captionTop,w,h-captionTop);
    const cx=w*(vertical?.5:.70),cy=h*(vertical?.37:.44),
      size=u*(vertical?.54:.60)*shot;
    ctx.fillStyle='rgba(10,22,36,.35)'; /* disc shadow separates it from pattern */
    disk(ctx,cx+u*.012,cy+u*.016,size*.53);
    ctx.fillStyle=palette[4];
    disk(ctx,cx,cy,size*.53);
    ctx.strokeStyle='rgba(255,243,223,.65)';ctx.lineWidth=u*.006;
    ctx.beginPath();ctx.arc(cx,cy,size*.53,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='rgba(10,22,36,.18)';ctx.lineWidth=u*.004;
    ctx.beginPath();ctx.arc(cx,cy,size*.47,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle=ctx.fillStyle='#fff3df';
    ctx.lineCap='round';
    ctx.lineJoin='round';
    /* the glyph enters as one joined figure: a single shared slide for
       every piece (opposing per-piece offsets tore head from body), with
       only opacity staggered. Glyph box is inset so authored corners stay
       inside the disc. */
    const slide=-(1-ease(rp/.8))*u*.12; /* spread to ~85% of beat (rp=bp/.85) */
    const g=size*.92, gx=cx-g/2+slide, gy=cy-g/2+Math.sin(t*1.6)*u*.008; /* idle bob */
    for(const [i,item] of glyph.entries()){
      const entry=ease((bp-i/Math.max(1,glyph.length)*.85)/.15);
      if(!entry)continue;
      /* component limit: last pieces full strength, older ones dim */
      const strength=i===currentPiece?1:i>currentPiece-8?.75:.3;
      ctx.save();ctx.globalAlpha=entry*strength;
      if(i===currentPiece)ctx.strokeStyle=ctx.fillStyle='#ffdf6b';
      const [x,y]=item.from;
      const sx=gx+x*g/100,sy=gy+y*g/100;
      if(item.kind==='disc'){
        disk(ctx,sx,sy,item.size*g/200);
      }else{
        const [ex,ey]=item.to;
        const tx=gx+ex*g/100,ty=gy+ey*g/100;
        ctx.lineWidth=item.size*g/100*(i===currentPiece?1.45:1);
        ctx.beginPath();ctx.moveTo(sx,sy);
        ctx.lineTo(tx,ty);
        ctx.stroke();
        /* joint discs weld bar ends into one continuous figure */
        disk(ctx,sx,sy,item.size*g/200);
        disk(ctx,tx,ty,item.size*g/200);
      }
      ctx.restore();
    }
    const left=w*.07, textY=h*(vertical?.615:.48), tw=w*(vertical?.85:.40);
    /* scrim panel so type never fights the disc pattern */
    ctx.fillStyle='rgba(10,22,36,.62)';
    const scrimX=left-u*.035, scrimW=tw+u*.07;
    const scrimY=vertical?textY-u*.115:h*.36;
    const scrimH=vertical?u*.21:h*.26;
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(scrimX,scrimY,scrimW,scrimH,u*.025);
    else ctx.rect(scrimX,scrimY,scrimW,scrimH);
    ctx.fill();
    ctx.strokeStyle='rgba(255,243,223,.35)';ctx.lineWidth=u*.004;ctx.stroke();
    ctx.fillStyle='#fff3df';
    let titleSize=u*.094;
    ctx.font=`900 ${titleSize}px sans-serif`;
    while(ctx.measureText(scene.title).width>tw&&titleSize>u*.04){
      titleSize*=.94;ctx.font=`900 ${titleSize}px sans-serif`;
    }
    const lift=ease((rp-.35)/.45);
    ctx.save();ctx.globalAlpha=lift;
    ctx.fillText(scene.title,left,textY+(1-lift)*u*.035);
    ctx.restore();
    let labelSize=u*.034;
    ctx.font=`600 ${labelSize}px monospace`;
    while(ctx.measureText(label).width>tw&&labelSize>u*.016){
      labelSize*=.94;ctx.font=`600 ${labelSize}px monospace`;
    }
    ctx.fillText(label,left,textY+u*.062);
    const indexY=h*(vertical?.15:.106); /* below the top player chrome */
    ctx.fillStyle='rgba(10,22,36,.55)';
    ctx.fillRect(left-u*.03,indexY-h*.032,tw+u*.06,h*.077);
    ctx.fillStyle='#fff3df';
    ctx.fillText(`${String(index).padStart(2,'0')} / ${total}`,left,indexY);
    for(let i=0;i<total;i++){
      ctx.fillStyle=i+1===index?'#fff3df':i<index?'#fff3df9c':'#fff3df49';
      const dx=tw/total;
      ctx.fillRect(left+i*dx,indexY+h*.034,dx*.73,u*(i+1===index?.015:.008));
    }
  }});
})();
