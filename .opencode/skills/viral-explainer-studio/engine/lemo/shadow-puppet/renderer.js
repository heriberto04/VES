/* Chinese shadow theatre: translucent dyed-hide puppets carved
   like lace, pressed against a cotton screen lit from behind by
   oil lamps. Colour is the second protagonist; holes glow,
   overlaps darken, a piece pulled toward the lamp grows and
   blurs. Rods and pivot pins stay visible. */
(() => {
  const {hash,smooth}=VES.math;
  const dyes={vermilion:'#be3824',ochre:'#d99b3b',jade:'#438557',indigo:'#385a77',hide:'#a16c42',ink:'#513319'};
  const grain=document.createElement('canvas');
  grain.width=grain.height=128;
  const weave=grain.getContext('2d');
  for(let i=0;i<128;i+=3){
    weave.fillStyle='#61402110';
    weave.fillRect(i,0,1,128);
    weave.fillRect(0,i,128,1);
  }
  const pieces=new WeakMap();
  function carve(piece){
    if(pieces.has(piece))return pieces.get(piece);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=480;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=dyes[piece.dye];
    ctx.strokeStyle='#673a25';
    ctx.lineWidth=4;
    ctx.beginPath();
    for(const [x,y] of piece.points)ctx.lineTo(x*4.8,y*4.8);
    ctx.closePath();ctx.fill();ctx.stroke();
    ctx.globalCompositeOperation='source-atop';
    ctx.strokeStyle='rgba(74,45,30,.18)';ctx.lineWidth=1.4; /* carved hatch */
    for(let i=-12;i<24;i++){
      ctx.beginPath();ctx.moveTo(i*28,0);ctx.lineTo(i*28+180,480);ctx.stroke();
    }
    for(let i=0;i<400;i++){
      ctx.fillStyle=i%3?'#fbd48e38':'#4a2d1e30';
      ctx.fillRect(hash(i+17)*480,hash(i+2771)*480,4+7*hash(i+19),2+7*hash(i+83));
    }
    ctx.globalCompositeOperation='destination-out';
    ctx.fillStyle='#000';
    for(const [x,y,r] of piece.holes||[]){
      ctx.beginPath();ctx.arc(x*4.8,y*4.8,r*4.8,0,Math.PI*2);ctx.fill();
    }
    pieces.set(piece,canvas);
    return canvas;
  }
  VES.registerStyle('lemo:shadow-puppet',{draw(ctx,w,h,scene,t,progress){
    /* beat progress: bp = narration progress; authored reveals spread
       across ~85% of the beat, t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit;
    const model=scene.lemo||{},u=Math.min(w,h),portrait=h>w;
    const seedStr=String(scene.title||'')+'|'+String(model.note||'')+'|'+
      (model.pieces||[]).map(q=>q.dye).join(',');
    let seedH=2166136261;
    for(let i=0;i<seedStr.length;i++){seedH^=seedStr.charCodeAt(i);seedH=Math.imul(seedH,16777619);}
    const seed=seedH>>>0;
    const prevSame=window.__PREV_SCENE__&&
      window.__PREV_SCENE__.visualStyle==='lemo:shadow-puppet';
    const edge=u*.039, top=h*(portrait?.06:.084),bottom=h*(portrait?.66:.76);
    /* lamp count drives heat and colour: one lamp is a pool, two
       lamps cross-light, three flood the cloth */
    const lamps=1+seed%3;
    const lampX=lamps===1?[.5]:lamps===2?[.3,.7]:[.22,.5,.78];
    const warm=['#ffe4ac','#ffd9a0','#fff0c4'][lamps-1];
    const light=ctx.createRadialGradient(w*.50,h*.40,u*.08,w*.50,h*.41,Math.max(w,h)*.57);
    light.addColorStop(0,warm);light.addColorStop(.55,'#e8b76e');light.addColorStop(1,'#84502c');
    ctx.fillStyle='#35201a';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#825336';ctx.fillRect(edge*.58,top-edge*.44,w-edge*1.16,bottom-top+edge*.88);
    ctx.save();ctx.beginPath();ctx.rect(edge,top,w-2*edge,bottom-top);ctx.clip();
    ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
    for(const lx of lampX){
      const pool=ctx.createRadialGradient(w*lx,h*.42,0,w*lx,h*.42,u*.42);
      pool.addColorStop(0,`rgba(255,236,190,${.34+.05*Math.sin(t*13+lx*9)})`);
      pool.addColorStop(1,'rgba(255,236,190,0)');
      ctx.fillStyle=pool;ctx.fillRect(0,0,w,h);
    }
    /* scenery pressed to the cloth: ground line + sun disc behind
       the pieces, so the screen is a place, not a backdrop */
    ctx.save();ctx.globalCompositeOperation='multiply';
    ctx.fillStyle='rgba(122,74,32,.55)';
    ctx.beginPath();
    ctx.moveTo(edge,bottom);
    ctx.quadraticCurveTo(w*.3,bottom-u*.09,w*.55,bottom-u*.05);
    ctx.quadraticCurveTo(w*.8,bottom-u*.1,w-edge,bottom-u*.04);
    ctx.lineTo(w-edge,bottom);ctx.closePath();ctx.fill();
    ctx.fillStyle='rgba(190,56,36,.5)';
    ctx.beginPath();ctx.arc(w*(.2+(seed%50)/100),top+u*.17,u*.075,0,Math.PI*2);ctx.fill();
    ctx.restore();
    ctx.fillStyle=ctx.createPattern(grain,'repeat');ctx.fillRect(0,0,w,h);
    /* slow camera drift inside the cloth; frame/plaque/caption zone stay */
    K.applyCamera(ctx,K.cameraDrift(t,bp,11),w*.5,top+(bottom-top)*.44,u);
    const flicker=.025+.017*Math.sin(t*19.8)+.012*Math.sin(t*47.2);
    ctx.fillStyle=`rgba(83,36,7,${flicker})`;ctx.fillRect(0,0,w,h);
    /* Pieces are authored in a square 0-100 space. Cap the screen aspect
       (landscape used to stretch them 1.43x wide) and center the screen
       in the cloth, scaled up to fill it. */
    const clothW=w-2*edge,clothH=bottom-top;
    /* authored pieces live in a square 0-100 space: map it with one
       uniform scale so figures are never stretched or squashed */
    const screen=Math.min(clothW,clothH)*.9;
    const screenW=screen,screenH=screen;
    const left=(w-screenW)/2,screenTop=top+(clothH-screenH)/2;
    const drift=u*(model.travel==='left'?-.1:model.travel==='right'?.1:0)*(smooth(bp)-.5);
    ctx.globalCompositeOperation='multiply';
    const pieceCount=(model.pieces||[]).length;
    for(const [i,piece] of (model.pieces||[]).entries()){
      /* each piece is an authored beat: entrances spread to 85% of the
         beat (or its narration cue), rod swing is the idle on top */
      const cue=K.resolveCue(piece,i,model);
      const raw=cue!=null?K.cuePhase(bp,cue,.18)
        :K.spreadStagger(bp,i,pieceCount);
      const enter=K.easeOut(raw);
      if(enter<=0)continue;
      const [px,py]=piece.pivot;
      const x=px*screenW/100,y=py*screenH/100;
      const dir=model.travel==='left'?-1:model.travel==='right'?1:(i%2?1:-1);
      const idl=K.idle(t,i*1.37+3,u*.004*enter);
      const pivotX=left+drift+(1-enter)*dir*u*.11+idl.x+x;
      const pivotY=screenTop+(1-enter)*u*.035+idl.y+y;
      if(piece.rod){
        /* rod runs straight from the pivot to the cloth's bottom edge and
           does not swing with the piece it holds */
        ctx.save();ctx.globalAlpha=enter;
        ctx.strokeStyle='#563716ad';ctx.lineWidth=u*.0035;
        ctx.beginPath();ctx.moveTo(pivotX,pivotY);ctx.lineTo(pivotX,bottom);ctx.stroke();
        ctx.restore();
      }
      const phase=Math.sin(t*2.7+i*.67)*piece.swing*Math.PI/180
        +Math.sin(t*8.3+i)*.009;
      ctx.save(); /* cast shadow on the cloth, offset from the light */
      ctx.translate(pivotX+u*.014,pivotY+u*.02);
      ctx.rotate(phase);
      ctx.globalAlpha=.3*enter;
      ctx.filter='brightness(0)';
      ctx.drawImage(carve(piece),-x,-y,screenW,screenH);
      ctx.restore();
      ctx.save();
      ctx.translate(pivotX,pivotY);
      ctx.rotate(phase);
      /* depth: later pieces sit closer to the lamp, larger and
         softer; pressed pieces stay sharp against the cloth */
      const depth=pieceCount>1?i/(pieceCount-1):0;
      const grow=1+depth*.05+.015*Math.sin(t*1.9+i*2.1);
      ctx.scale(grow,grow);
      if(depth>.6)ctx.filter='blur(1.2px)';
      ctx.globalAlpha=.92*enter;
      ctx.drawImage(carve(piece),-x,-y,screenW,screenH);
      ctx.restore();
      if(piece.rod){
        /* pivot pin drawn over the piece, joining rod to puppet */
        ctx.save();ctx.globalAlpha=enter;
        ctx.fillStyle='#67432b';ctx.beginPath();ctx.arc(pivotX,pivotY,u*.008,0,Math.PI*2);ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
    /* plaque sized to its title, shrink type instead of squeezing */
    const labelY=portrait?bottom+h*.04:h*.70;
    let labelSize=u*.031;
    ctx.font=`600 ${labelSize}px Georgia`;
    while(ctx.measureText(scene.title).width>w*.52&&labelSize>u*.018){
      labelSize*=.94;ctx.font=`600 ${labelSize}px Georgia`;
    }
    const plaqueW=ctx.measureText(scene.title).width+u*.07;
    const plaqueX=portrait?(w-plaqueW)/2:w*.07;
    /* plaque cues in early; a lamp glint sweeps it late in the beat */
    const plaqueP=K.easeOut(K.cuePhase(bp,.04,.2));
    ctx.save();ctx.globalAlpha=plaqueP;
    ctx.translate(0,(1-plaqueP)*u*.016);
    ctx.fillStyle='#573521';ctx.fillRect(plaqueX,labelY-u*.046,plaqueW,u*.066);
    ctx.strokeStyle='#e7b86d';ctx.lineWidth=u*.0017;
    ctx.strokeRect(plaqueX+u*.005,labelY-u*.041,plaqueW-u*.01,u*.056);
    const glint=K.cuePhase(bp,.68,.27);
    if(glint>0&&glint<1){
      const gx=plaqueX+plaqueW*glint;
      const gg=ctx.createLinearGradient(gx-u*.05,0,gx+u*.05,0);
      gg.addColorStop(0,'rgba(255,220,150,0)');
      gg.addColorStop(.5,'rgba(255,220,150,.28)');
      gg.addColorStop(1,'rgba(255,220,150,0)');
      ctx.fillStyle=gg;ctx.fillRect(plaqueX,labelY-u*.046,plaqueW,u*.066);
    }
    ctx.fillStyle='#f7ddb2';
    ctx.fillText(scene.title,plaqueX+u*.035,labelY);
    ctx.restore();
    /* the note, handwritten under the plaque, clear of captions */
    if(model.note){
      ctx.save();ctx.globalAlpha=plaqueP;
      ctx.fillStyle='#e8c890';ctx.textAlign=portrait?'center':'left';
      ctx.font=`italic 600 ${u*.028}px Georgia`;
      ctx.fillText(model.note,portrait?w/2:plaqueX,labelY+u*.052,w*.8);
      ctx.restore();
    }
    /* scene entrance: lamps dim, then the next play is lit */
    if(prevSame&&bp<.14){
      ctx.save();
      ctx.fillStyle='#1a0f08';
      ctx.globalAlpha=(1-bp/.14)*.88;
      ctx.fillRect(0,0,w,h);
      ctx.restore();
    }
  }});
})();
