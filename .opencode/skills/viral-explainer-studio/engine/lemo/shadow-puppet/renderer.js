/* Dyed paper-hide pieces, carved apertures and rod movement on lit cloth. */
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
    const model=scene.lemo,u=Math.min(w,h),portrait=h>w;
    const edge=u*.039, top=h*(portrait?.06:.084),bottom=h*(portrait?.76:.79);
    const light=ctx.createRadialGradient(w*.50,h*.40,u*.08,w*.50,h*.41,Math.max(w,h)*.57);
    light.addColorStop(0,'#ffe4ac');light.addColorStop(.55,'#e8b76e');light.addColorStop(1,'#84502c');
    ctx.fillStyle='#35201a';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#825336';ctx.fillRect(edge*.58,top-edge*.44,w-edge*1.16,bottom-top+edge*.88);
    ctx.save();ctx.beginPath();ctx.rect(edge,top,w-2*edge,bottom-top);ctx.clip();
    ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
    ctx.fillStyle=ctx.createPattern(grain,'repeat');ctx.fillRect(0,0,w,h);
    const flicker=.025+.017*Math.sin(t*19.8)+.012*Math.sin(t*47.2);
    ctx.fillStyle=`rgba(83,36,7,${flicker})`;ctx.fillRect(0,0,w,h);
    /* Pieces are authored in a square 0-100 space. Cap the screen aspect
       (landscape used to stretch them 1.43x wide) and center the screen
       in the cloth, scaled up to fill it. */
    const clothW=w-2*edge,clothH=bottom-top;
    /* authored pieces live in a square 0-100 space: map it with one
       uniform scale so figures are never stretched or squashed */
    const screen=Math.min(clothW,clothH)*.97;
    const screenW=screen,screenH=screen;
    const left=(w-screenW)/2,screenTop=top+(clothH-screenH)/2;
    const drift=u*(model.travel==='left'?-.1:model.travel==='right'?.1:0)*(smooth(progress)-.5);
    const entry=(1-smooth(t/.53))*u*.13;
    ctx.globalCompositeOperation='multiply';
    for(const [i,piece] of model.pieces.entries()){
      const [px,py]=piece.pivot;
      const x=px*screenW/100,y=py*screenH/100;
      const pivotX=left+drift+entry+x,pivotY=screenTop+y;
      if(piece.rod){
        /* rod runs straight from the pivot to the cloth's bottom edge and
           does not swing with the piece it holds */
        ctx.strokeStyle='#563716ad';ctx.lineWidth=u*.0035;
        ctx.beginPath();ctx.moveTo(pivotX,pivotY);ctx.lineTo(pivotX,bottom);ctx.stroke();
      }
      const phase=Math.sin(t*2.7+i*.67)*piece.swing*Math.PI/180
        +Math.sin(t*8.3+i)*.009;
      ctx.save(); /* cast shadow on the cloth, offset from the light */
      ctx.translate(pivotX+u*.014,pivotY+u*.02);
      ctx.rotate(phase);
      ctx.globalAlpha=.3;
      ctx.filter='brightness(0)';
      ctx.drawImage(carve(piece),-x,-y,screenW,screenH);
      ctx.restore();
      ctx.save();
      ctx.translate(pivotX,pivotY);
      ctx.rotate(phase);
      ctx.globalAlpha=.92;
      ctx.drawImage(carve(piece),-x,-y,screenW,screenH);
      ctx.restore();
      if(piece.rod){
        /* pivot pin drawn over the piece, joining rod to puppet */
        ctx.fillStyle='#67432b';ctx.beginPath();ctx.arc(pivotX,pivotY,u*.008,0,Math.PI*2);ctx.fill();
      }
    }
    ctx.restore();
    /* plaque sized to its title, shrink type instead of squeezing */
    const labelY=portrait?bottom+h*.052:h*.71;
    let labelSize=u*.031;
    ctx.font=`600 ${labelSize}px Georgia`;
    while(ctx.measureText(scene.title).width>w*.52&&labelSize>u*.018){
      labelSize*=.94;ctx.font=`600 ${labelSize}px Georgia`;
    }
    const plaqueW=ctx.measureText(scene.title).width+u*.07;
    const plaqueX=portrait?(w-plaqueW)/2:w*.07;
    ctx.fillStyle='#573521';ctx.fillRect(plaqueX,labelY-u*.046,plaqueW,u*.066);
    ctx.strokeStyle='#e7b86d';ctx.lineWidth=u*.0017;
    ctx.strokeRect(plaqueX+u*.005,labelY-u*.041,plaqueW-u*.01,u*.056);
    ctx.fillStyle='#f7ddb2';
    ctx.fillText(scene.title,plaqueX+u*.035,labelY);
  }});
})();
