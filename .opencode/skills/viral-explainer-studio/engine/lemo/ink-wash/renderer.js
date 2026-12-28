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
  const clamp01=v=>Math.max(0,Math.min(1,v));
  function brush(ctx, stroke, w, h, amount, seed, seconds=0){
    if(amount<=0) return;
    const [a,b,c]=stroke.points;
    const unit=Math.min(w,h)/100;
    /* wet-ink drift: a painted stroke keeps bleeding almost
       imperceptibly — samples wander on seeded slow phases and the
       wet halo breathes, so finished mountains are never frozen.
       Deterministic in seconds; amplitude grows with amount. */
    const drift=amount*unit*.16;
    const samples=Array.from({length:26},(_,i)=>{
      const t=i/25*amount,v=1-t;
      const x=(a[0]*v*v+2*b[0]*v*t+c[0]*t*t)*w/100
        +Math.sin(seconds*.62+seed*.37+i*.41)*drift;
      const y=(a[1]*v*v+2*b[1]*v*t+c[1]*t*t)*h/100
        +Math.cos(seconds*.53+seed*.29+i*.33)*drift*.7;
      const dx=((b[0]-a[0])*v+(c[0]-b[0])*t)*w;
      const dy=((b[1]-a[1])*v+(c[1]-b[1])*t)*h;
      const length=Math.hypot(dx,dy)||1;
      const radius=stroke.width*unit*(.04+.5*Math.sin(Math.PI*t)**1.15)
        *(.86+.28*hash(seed+i))
        *(1+.05*Math.sin(seconds*.8+seed+i*.5)*amount);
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
    /* bloom drift: a soft wet pool travels slowly along the stroke
       (and pools at the leading tip while it is still painting), so
       ink keeps moving after the stroke itself is complete. Radial
       gradient only — no hard edge anywhere. */
    const travel=amount<1?1:((seconds*.055+hash(seed*3.1))%1);
    const at=samples[Math.min(25,Math.floor(travel*25))];
    const poolR=unit*(2.1+stroke.width*.16)*(1+.16*Math.sin(seconds*1.1+seed));
    const pool=ctx.createRadialGradient(at.x,at.y,0,at.x,at.y,poolR);
    const poolAlpha=(amount<1?.30:.20)*tones[stroke.tone]*amount;
    pool.addColorStop(0,`rgba(34,31,28,${poolAlpha.toFixed(3)})`);
    pool.addColorStop(.55,`rgba(34,31,28,${(poolAlpha*.45).toFixed(3)})`);
    pool.addColorStop(1,'rgba(34,31,28,0)');
    ctx.globalAlpha=1;ctx.fillStyle=pool;
    ctx.beginPath();ctx.arc(at.x,at.y,poolR,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }

  VES.registerStyle('lemo:ink-wash',{draw(ctx,w,h,scene,t,progress){
    const vertical=h>w,u=Math.min(w,h),old=window.__PREV_SCENE__;
    const comesFromPaper=old?.visualStyle==='lemo:ink-wash';
    const slide=comesFromPaper?Math.min(.54,scene.durationSec*.28):0;
    const offset=slide?(1-smooth(t/slide))*w:0; /* slide is seconds */
    /* beat progress drives painting (never raw seconds): strokes are
       cue-aware (stroke.cueAt / lemo.cues) or spread so the last one
       finishes at ~85% of the beat; t only drives mist/bloom drift */
    const dur=Math.max(1,scene.durationSec||5);
    const bp=progress==null?clamp01(t/dur):clamp01(progress);
    const slideFrac=slide/dur;
    const phase=clamp01((bp-slideFrac)/Math.max(.2,1-slideFrac));
    const strokePhase=(item,stroke,i)=>{
      const n=Math.max(1,item.lemo.strokes.length);
      const cues=item.lemo.cues||item.lemo.words;
      let cue=stroke.cueAt!=null?clamp01(stroke.cueAt):null;
      if(cue==null&&Array.isArray(cues)){
        if(typeof cues[i]==='number')cue=clamp01(cues[i]);
        else{const key=String(stroke.word||stroke.id||stroke.label||'').toLowerCase();
          for(const c of cues)if(c&&String(c.word||c.id||c.label||'').toLowerCase()===key&&key){
            const at=c.at==null?c.cueAt:c.at;if(at!=null){cue=clamp01(at);break;}}}}
      if(cue==null&&cues&&!Array.isArray(cues))
        for(const key of [stroke.word,stroke.id,stroke.label])
          if(key!=null&&cues[key]!=null){cue=clamp01(cues[key]);break;}
      if(cue!=null)return smooth(clamp01((phase-cue)/(cue>.78?Math.max(.07,.92-cue):.16)));
      const start=.04,end=.85;
      const span=Math.min(.2,Math.max(.09,(end-start)/Math.max(n,2)*1.7));
      const at=n===1?start:start+(end-span-start)*(i/(n-1));
      return smooth(clamp01((phase-at)/span));
    };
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
    function sheet(item,x,sheetPhase,seconds){
      ctx.save();
      /* sheet breathing: a barely-there scale/drift around its centre
         keeps every ink edge alive after painting completes */
      const breathe=1+Math.sin(seconds*.5)*.0045;
      ctx.translate(x+w/2,top+height/2);
      ctx.scale(breathe,breathe);
      ctx.translate(-width/2+Math.sin(seconds*.43)*u*.004,
        -height/2+Math.cos(seconds*.37)*u*.003);
      ctx.globalCompositeOperation='multiply';
      for(const [i,stroke] of item.lemo.strokes.entries()){
        const amount=sheetPhase>=1?1:strokePhase(item,stroke,i);
        brush(ctx,stroke,width,height,amount,523*i+43,seconds);
      }
      ctx.globalCompositeOperation='source-over';
      ctx.fillStyle=ink;ctx.font=`italic 600 ${u*.044}px Georgia, serif`;
      /* title + seal sign the sheet late, fading in as painting ends */
      const signAlpha=sheetPhase>=1?1:smooth(clamp01((phase-.76)/.14));
      if(signAlpha>0){
        ctx.globalAlpha=signAlpha;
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
        ctx.globalAlpha=1;
      }
      ctx.restore();
    }
    if(offset>0)sheet(old,offset-w,1,t);
    sheet(scene,offset,phase,t);
    /* continuous motion: mist drifting across the sheet as soft
       radial-gradient ellipses — alpha reaches zero at every edge,
       so there is no band/rectangle artifact (the old linear-gradient
       fillRect left a hard vertical edge on the paper). Centres stay
       in the upper sheet, clear of the title/seal and caption zone. */
    ctx.save();
    for(let i=0;i<3;i++){
      const rx=w*(.34+i*.07),ry=h*(.15+i*.025);
      const span=w+rx*2;
      const mx=(((t*(.028+i*.009)+i*.47)%1)*span)-rx;
      const my=h*(.30+i*.11)+Math.sin(t*.4+i*2.2)*h*.02;
      ctx.save();
      ctx.translate(mx,my);ctx.scale(1,ry/rx);
      const mist=ctx.createRadialGradient(0,0,0,0,0,rx);
      const a=.15-i*.03;
      mist.addColorStop(0,`rgba(108,128,138,${a.toFixed(3)})`);
      mist.addColorStop(.55,`rgba(108,128,138,${(a*.45).toFixed(3)})`);
      mist.addColorStop(1,'rgba(108,128,138,0)');
      ctx.fillStyle=mist;
      ctx.beginPath();ctx.arc(0,0,rx,0,Math.PI*2);ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }});
})();
