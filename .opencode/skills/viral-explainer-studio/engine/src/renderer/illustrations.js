/* Reusable, code-drawn editorial illustration primitives. No external assets. */
(function(){
  const VES=window.VES=window.VES||{};
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  function gradient(ctx,x,y,x2,y2,stops){
    const g=ctx.createLinearGradient(x,y,x2,y2);
    stops.forEach(([at,color])=>g.addColorStop(at,color));
    return g;
  }
  function path(ctx,points,color){
    ctx.fillStyle=color;ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();ctx.fill();
  }
  function ellipse(ctx,x,y,rx,ry,color,rotation=0){
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,rotation,0,Math.PI*2);ctx.fill();
  }
  let cloudSprite=null;
  function cloud(ctx,x,y,s,t=0){
    // Assemble the complete cloud at full opacity first. One parent alpha and
    // transform then apply to the whole object, including overlapping shapes.
    if(!cloudSprite){
      cloudSprite=document.createElement('canvas');cloudSprite.width=320;cloudSprite.height=220;
      const c=cloudSprite.getContext('2d');c.translate(160,130);
      c.shadowColor='rgba(0,32,55,.18)';c.shadowBlur=18;c.shadowOffsetY=9;
      c.fillStyle='#b7d6df';c.beginPath();c.ellipse(0,8,111,27,0,0,Math.PI*2);c.fill();
      const fill=gradient(c,0,-82,0,22,[[0,'#ffffff'],[.55,'#e5f5f5'],[1,'#aecbd7']]);
      c.fillStyle=fill;c.beginPath();
      c.moveTo(-102,8);c.bezierCurveTo(-112,-31,-74,-53,-44,-42);
      c.bezierCurveTo(-31,-91,28,-98,52,-53);c.bezierCurveTo(98,-65,119,-25,104,8);
      c.quadraticCurveTo(92,26,61,26);c.lineTo(-65,26);c.quadraticCurveTo(-95,25,-102,8);c.fill();
      c.shadowColor='transparent';c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=3;
      c.beginPath();c.moveTo(-69,-22);c.quadraticCurveTo(-55,-39,-35,-33);c.stroke();
    }
    ctx.save();ctx.translate(x+Math.sin(t*.8+x)*18,y);ctx.scale(s,s);
    ctx.drawImage(cloudSprite,-160,-130);ctx.restore();
  }
  function sun(ctx,x,y,r,t){
    ctx.save();
    const glow=ctx.createRadialGradient(x,y,r*.2,x,y,r*2.5);
    glow.addColorStop(0,'rgba(255,227,156,.55)');glow.addColorStop(1,'rgba(255,225,152,0)');
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,r*2.5,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='rgba(255,226,161,.65)';ctx.lineWidth=3;
    for(let i=0;i<10;i++){const a=i*Math.PI/5+t*.24;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r*1.24,y+Math.sin(a)*r*1.24);ctx.lineTo(x+Math.cos(a)*r*1.48,y+Math.sin(a)*r*1.48);ctx.stroke();}
    ctx.fillStyle=gradient(ctx,x-r,y-r,x+r,y+r,[[0,'#fff5c2'],[1,'#f6b95b']]);
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function drop(ctx,x,y,s,color='#bcefff'){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,-18);
    ctx.bezierCurveTo(-5,-9,-14,0,-14,8);ctx.arc(0,8,14,Math.PI,0,true);
    ctx.bezierCurveTo(14,0,5,-9,0,-18);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.65)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(-2,7,7,2.4,3.7);ctx.stroke();ctx.restore();
  }
  function mountain(ctx){
    path(ctx,[[0,375],[160,215],[295,355],[445,205],[605,365],[735,242],[1000,382],[1000,600],[0,600]],'#739cac');
    path(ctx,[[0,411],[165,265],[292,385],[447,263],[616,394],[777,302],[1000,418],[1000,600],[0,600]],'#396e7b');
    path(ctx,[[126,292],[160,215],[208,267],[181,253],[166,265],[151,256]],'rgba(236,249,248,.85)');
    path(ctx,[[403,256],[445,205],[493,262],[460,249],[449,261],[435,246]],'rgba(236,249,248,.85)');
    path(ctx,[[0,438],[180,372],[320,425],[523,357],[730,432],[895,372],[1000,420],[1000,600],[0,600]],'#1f5962');
    ctx.strokeStyle='rgba(198,236,226,.24)';ctx.lineWidth=3;
    for(let i=0;i<9;i++){const x=80+i*106;ctx.beginPath();ctx.moveTo(x,421+8*Math.sin(i));ctx.lineTo(x+35,409+8*Math.sin(i));ctx.stroke();}
  }
  function water(ctx,t,top=442){
    const g=gradient(ctx,0,top,0,600,[[0,'#4eb1c0'],[.45,'#237b92'],[1,'#115065']]);
    ctx.fillStyle=g;ctx.fillRect(0,top,1000,600-top);
    ctx.strokeStyle='rgba(219,255,252,.48)';ctx.lineWidth=3;ctx.lineCap='round';
    for(let j=0;j<5;j++){
      const yy=top+22+j*27;
      ctx.beginPath();for(let i=0;i<=50;i++){const x=i*20,y=yy+Math.sin(i*.35+t*1.3+j)*3;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
    }
    ctx.fillStyle='rgba(240,255,252,.5)';
    for(let i=0;i<15;i++){const x=(i*71+Math.sin(t*.9+i)*8)%1000,y=top+18+(i*37)%(600-top-20);ctx.fillRect(x,y,14,2);}
  }
  function arrow(ctx,x1,y1,x2,y2,color='#f6d180',width=5){
    const a=Math.atan2(y2-y1,x2-x1);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
    ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.moveTo(x2-13*Math.cos(a-.55),y2-13*Math.sin(a-.55));ctx.lineTo(x2,y2);
    ctx.lineTo(x2-13*Math.cos(a+.55),y2-13*Math.sin(a+.55));ctx.stroke();
  }
  function plant(ctx,x,y,s,t){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.rotate(Math.sin(t*1.05)*.04);ctx.strokeStyle='#c8eecf';ctx.lineWidth=9;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(0,100);ctx.quadraticCurveTo(0,20,7,-100);ctx.stroke();
    const leaves=[[-55,4,-.55],[60,-32,.55],[-48,-83,-.6],[45,-118,.6]];
    leaves.forEach(([lx,ly,angle],i)=>{
      ctx.save();ctx.translate(lx,ly);ctx.rotate(angle);
      const fill=gradient(ctx,-72,-30,72,30,[[0,'#70be85'],[1,'#25896e']]);
      ellipse(ctx,0,0,72,30,fill);ctx.strokeStyle='rgba(225,255,224,.7)';ctx.lineWidth=2.5;
      ctx.beginPath();ctx.moveTo(-56,0);ctx.lineTo(55,0);
      for(let j=-30;j<=30;j+=20){ctx.moveTo(j,0);ctx.lineTo(j+14,-15);ctx.moveTo(j,0);ctx.lineTo(j+14,15);}ctx.stroke();ctx.restore();
    });ctx.restore();
  }
  function sky(ctx){
    ctx.fillStyle=gradient(ctx,0,0,0,600,[[0,'#102e4a'],[.55,'#286078'],[1,'#9bc9c6']]);ctx.fillRect(0,0,1000,600);
    for(let i=0;i<24;i++){const x=(i*137)%1000,y=40+(i*71)%250;ctx.fillStyle='rgba(239,255,251,.22)';ctx.fillRect(x,y,2,2);}
  }
  function landscape(ctx,t,options={}){
    sky(ctx);sun(ctx,170,135,53,t);cloud(ctx,690,130,.85,t);cloud(ctx,440,190,.47,t);
    mountain(ctx);water(ctx,t,options.waterTop||455);
  }
  function waterCycle(ctx,b,scene,t,p){
    const phase=scene.waterPhase||'cycle';
    ctx.save();ctx.translate(b.x,b.y);ctx.scale(b.w/1000,b.h/600);ctx.globalAlpha=clamp(p*3);
    if(phase==='glass'){
      sky(ctx);sun(ctx,165,125,48,t);cloud(ctx,770,120,.75,t);mountain(ctx);water(ctx,t,445);
      ctx.save();ctx.shadowColor='rgba(0,20,30,.38)';ctx.shadowBlur=25;ctx.shadowOffsetY=14;
      path(ctx,[[355,155],[645,155],[615,520],[385,520]],'rgba(217,248,250,.25)');ctx.restore();
      path(ctx,[[373,290],[627,290],[610,512],[390,512]],'rgba(85,195,214,.75)');
      ctx.strokeStyle='rgba(245,255,255,.9)';ctx.lineWidth=9;ctx.lineJoin='round';ctx.beginPath();
      ctx.moveTo(355,155);ctx.lineTo(385,520);ctx.lineTo(615,520);ctx.lineTo(645,155);ctx.stroke();
      ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(500,155,145,18,0,0,Math.PI*2);ctx.stroke();
      ctx.strokeStyle='rgba(235,255,255,.9)';ctx.lineWidth=4;ctx.beginPath();
      for(let i=0;i<=24;i++){const xx=374+i*10.4,yy=290+Math.sin(i*.55+t*1.5)*4;if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}ctx.stroke();
      ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(400,185);ctx.lineTo(415,420);ctx.stroke();
    }else if(phase==='transpiration'){
      sky(ctx);sun(ctx,160,125,45,t);cloud(ctx,780,130,.7,t);mountain(ctx);
      path(ctx,[[0,475],[1000,475],[1000,600],[0,600]],'#244a40');
      for(let i=0;i<9;i++){ctx.strokeStyle='rgba(189,223,177,.24)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(i*120,510);ctx.lineTo(i*120+45,490);ctx.stroke();}
      plant(ctx,500,448,1.55,t);
      for(let i=0;i<5;i++){const xx=280+i*110,shift=((t*.12+i*.2)%1)*60;arrow(ctx,xx,270-shift,xx,205-shift,'rgba(255,226,162,.8)',3);}
      for(let i=0;i<8;i++){const xx=260+i*70,yy=120+((i*47+t*18)%110);drop(ctx,xx,yy,.27,'rgba(195,241,248,.75)');}
    }else if(phase==='condensation'){
      sky(ctx);cloud(ctx,642,260,1.5,t);
      ctx.strokeStyle='rgba(203,239,244,.38)';ctx.lineWidth=3;ctx.setLineDash([8,12]);
      ctx.beginPath();ctx.arc(300,280,135,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
      for(let i=0;i<18;i++){
        const a=i*2.399+t*.15,r=30+(i*29)%102;
        drop(ctx,300+Math.cos(a)*r,280+Math.sin(a)*r,.30+(i%3)*.08,'rgba(190,239,248,.9)');
      }
      arrow(ctx,440,300,490,300,'#f8d28f',5);
      for(let i=0;i<8;i++){const a=i*.8;drop(ctx,620+Math.cos(a)*130,385+Math.sin(a)*25,.28,'rgba(190,239,248,.8)');}
    }else if(phase==='cloud'){
      sky(ctx);
      const glow=ctx.createRadialGradient(500,285,30,500,285,280);
      glow.addColorStop(0,'rgba(230,253,255,.28)');glow.addColorStop(1,'rgba(230,253,255,0)');
      ctx.fillStyle=glow;ctx.fillRect(0,0,1000,600);
      cloud(ctx,500,285,2.1,t);
      for(let i=0;i<21;i++){
        const a=i*2.399+t*.08,r=190+(i%3)*24;
        drop(ctx,500+Math.cos(a)*r,285+Math.sin(a)*r*.72,.28+(i%4)*.07,'rgba(197,240,248,.8)');
      }
    }else if(phase==='precipitation'){
      sky(ctx);mountain(ctx);water(ctx,t,493);cloud(ctx,360,140,1.03,t);cloud(ctx,680,125,1.12,t);
      for(let i=0;i<28;i++){
        const xx=175+(i*83)%650,yy=215+((t*145+i*37)%250);
        ctx.strokeStyle='rgba(192,237,248,.85)';ctx.lineWidth=4;ctx.lineCap='round';
        ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx-7,yy+22);ctx.stroke();
      }
      if(scene.waterVariant==='snow'){
        ctx.fillStyle='rgba(245,255,255,.94)';
        for(let i=0;i<18;i++){const xx=140+(i*101)%740+Math.sin(t+i)*7,yy=220+((t*47+i*43)%230);
          ctx.beginPath();ctx.arc(xx,yy,3+(i%3),0,Math.PI*2);ctx.fill();}
      }
      for(let i=0;i<7;i++){const xx=250+i*80,yy=445+Math.sin(i*3+t*2)*4;ellipse(ctx,xx,yy,15,3,'rgba(214,252,251,.48)');}
    }else if(phase==='ground'){
      sky(ctx);sun(ctx,145,100,42,t);cloud(ctx,760,110,.65,t);mountain(ctx);
      path(ctx,[[0,355],[220,320],[430,375],[670,330],[1000,350],[1000,600],[0,600]],'#a37050');
      path(ctx,[[0,450],[220,415],[430,470],[670,425],[1000,445],[1000,600],[0,600]],'#765c4e');
      path(ctx,[[0,530],[220,495],[430,550],[670,505],[1000,525],[1000,600],[0,600]],'#52747a');
      ctx.strokeStyle='rgba(245,214,167,.25)';ctx.lineWidth=3;
      for(let i=0;i<22;i++){const xx=(i*113)%1000,yy=390+(i*41)%180;ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx+22,yy+4);ctx.stroke();}
      path(ctx,[[595,339],[685,332],[1000,374],[1000,405],[693,363],[600,366]],'#69bbca');
      for(let i=0;i<5;i++){const xx=200+i*105,shift=((t*.1+i*.2)%1)*38;arrow(ctx,xx,372+shift,xx,419+shift,'#b7e9e8',3);}
      plant(ctx,190,336,.5,t);
    }else{
      landscape(ctx,t);
      if(phase==='heat'){
        ctx.strokeStyle='rgba(255,224,160,.58)';ctx.lineWidth=4;
        for(let i=0;i<4;i++){const xx=235+i*72;ctx.beginPath();ctx.moveTo(180+i*12,200);ctx.lineTo(xx,420);ctx.stroke();}
      }else{
        for(let i=0;i<4;i++){const xx=270+i*80,shift=((t*.1+i*.22)%1)*50;arrow(ctx,xx,430-shift,xx,350-shift,'rgba(255,225,164,.9)',4);}
      }
      if(phase==='cycle'){
        for(let i=0;i<16;i++){const xx=610+(i*37)%300,yy=205+((t*100+i*31)%200);ctx.strokeStyle='rgba(209,245,255,.75)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx-5,yy+15);ctx.stroke();}
      }
    }
    ctx.restore();
  }
  function editorialLandscape(ctx,b,scene,t,p){
    ctx.save();ctx.translate(b.x,b.y);ctx.scale(b.w/1000,b.h/600);ctx.globalAlpha=clamp(p*3);
    landscape(ctx,t);ctx.restore();
  }
  function fullBleedWater(ctx,W,H,focus,scene,t,p){
    // A responsive frame, not a stretched landscape panel. Background reaches
    // every edge; animated focal objects are kept in the measured safe region.
    const k=W/1000,h=H/k,box={x:focus.x/k,y:focus.y/k,w:focus.w/k,h:focus.h/k};
    const {x,y,w}=box, bh=box.h, cx=x+w*.5, phase=scene.waterPhase||'cycle';
    ctx.save();ctx.scale(k,k);
    ctx.fillStyle=gradient(ctx,0,0,0,h,[[0,'#0d2b46'],[.47,'#28617a'],[1,'#65a9a7']]);ctx.fillRect(0,0,1000,h);
    const horizon=h*.63, mountainTop=h*.39;
    path(ctx,[[0,horizon],[170,mountainTop],[295,h*.56],[450,h*.37],[610,h*.57],[780,h*.43],[1000,horizon],[1000,h],[0,h]],'#7198a6');
    path(ctx,[[0,horizon],[170,h*.45],[292,h*.60],[450,h*.44],[610,h*.61],[780,h*.49],[1000,horizon],[1000,h],[0,h]],'#356c78');
    path(ctx,[[0,h*.65],[180,h*.56],[320,h*.63],[530,h*.52],[730,h*.64],[900,h*.56],[1000,h*.63],[1000,h],[0,h]],'#205661');
    path(ctx,[[135,h*.44],[170,mountainTop],[208,h*.44],[178,h*.42],[166,h*.43]],'rgba(239,251,250,.82)');
    path(ctx,[[408,h*.425],[450,h*.37],[490,h*.425],[460,h*.405],[450,h*.417],[437,h*.405]],'rgba(239,251,250,.82)');
    if(phase==='ground'){
      path(ctx,[[0,h*.60],[240,h*.57],[470,h*.62],[720,h*.57],[1000,h*.61],[1000,h],[0,h]],'#aa7654');
      path(ctx,[[0,h*.72],[240,h*.69],[470,h*.74],[720,h*.69],[1000,h*.73],[1000,h],[0,h]],'#765b4c');
      path(ctx,[[0,h*.85],[240,h*.82],[470,h*.87],[720,h*.82],[1000,h*.86],[1000,h],[0,h]],'#4f7981');
      for(let i=0;i<30;i++){const xx=(i*113)%1000,yy=h*.64+(i*43)%(h*.31);
        ctx.strokeStyle='rgba(255,220,178,.22)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx+18,yy+4);ctx.stroke();}
      path(ctx,[[560,h*.585],[700,h*.565],[1000,h*.602],[1000,h*.625],[700,h*.59],[560,h*.61]],'#6cc3d0');
    }else{
      ctx.fillStyle=gradient(ctx,0,horizon,0,h,[[0,'#43a5b4'],[.42,'#1c7085'],[1,'#0c4055']]);
      ctx.fillRect(0,horizon,1000,h-horizon);
      ctx.strokeStyle='rgba(220,255,252,.34)';ctx.lineWidth=3;ctx.lineCap='round';
      for(let j=0;j<9;j++){const yy=horizon+20+j*(h-horizon)/10;ctx.beginPath();
         for(let i=0;i<=40;i++){const xx=i*25,wy=yy+Math.sin(i*.4+t*1.45+j)*6;if(i===0)ctx.moveTo(xx,wy);else ctx.lineTo(xx,wy);}ctx.stroke();}
    }
    // Darken only with a broad gradient, not a caption box; text stays legible
    // over moving scenery. Focal elements are clipped to the layout safe area.
    ctx.fillStyle=gradient(ctx,0,0,0,h,[[0,'rgba(3,15,28,.62)'],[.21,'rgba(3,15,28,.10)'],
      [.62,'rgba(3,15,28,0)'],[.84,'rgba(3,15,28,.50)'],[1,'rgba(3,15,28,.55)']]);ctx.fillRect(0,0,1000,h);
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,bh);ctx.clip();ctx.globalAlpha=clamp(p*4);
    if(String(scene.camera?.type||'').includes('push')){
      const zoom=.87+.13*VES.math.easeInOut(p),cx=x+w*.5,cy=y+bh*.5;
      ctx.translate(cx,cy);ctx.scale(zoom,zoom);ctx.translate(-cx,-cy);
    }
    if(phase==='glass'){
      const top=y+bh*.12,base=y+bh*.91,half=Math.min(w*.23,bh*.34);
      ctx.save();ctx.shadowColor='rgba(0,12,25,.42)';ctx.shadowBlur=35;ctx.shadowOffsetY=14;
      path(ctx,[[cx-half,top],[cx+half,top],[cx+half*.78,base],[cx-half*.78,base]],'rgba(221,249,252,.24)');ctx.restore();
      const level=top+(base-top)*.46;
      path(ctx,[[cx-half*.9,level],[cx+half*.9,level],[cx+half*.77,base-4],[cx-half*.77,base-4]],'rgba(64,188,208,.76)');
      ctx.strokeStyle='rgba(245,255,255,.92)';ctx.lineWidth=Math.max(5,half*.045);ctx.lineJoin='round';ctx.beginPath();
      ctx.moveTo(cx-half,top);ctx.lineTo(cx-half*.78,base);ctx.lineTo(cx+half*.78,base);ctx.lineTo(cx+half,top);ctx.stroke();
      ctx.beginPath();ctx.ellipse(cx,top,half,Math.min(half*.11,bh*.035),0,0,Math.PI*2);ctx.stroke();
      ctx.lineWidth=4;ctx.beginPath();for(let i=0;i<=30;i++){const xx=cx-half*.9+i*half*1.8/30,yy=level+Math.sin(i*.5+t*1.4)*4;if(!i)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}ctx.stroke();
      ctx.strokeStyle='rgba(255,255,255,.4)';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(cx-half*.73,top+35);ctx.lineTo(cx-half*.60,base-55);ctx.stroke();
    }else if(phase==='transpiration'){
      const s=Math.min(w/340,bh/360)*.88, plantY=y+bh*.70;
      ellipse(ctx,cx,plantY+100*s,w*.28,bh*.045,'#3a705b');
      ellipse(ctx,cx,plantY+100*s-3,w*.25,bh*.026,'#77a983');
      plant(ctx,cx,plantY,s,t);
      for(let i=0;i<4;i++){const ax=x+w*(.26+i*.16),shift=((t*.12+i*.23)%1)*bh*.08;
        arrow(ctx,ax,y+bh*.30-shift,ax,y+bh*.18-shift,'rgba(255,232,176,.88)',4);}
    }else if(phase==='condensation'||phase==='cloud'){
      const s=Math.min(w/310,bh/240)*(phase==='cloud'?1.2:.68);
      const cloudX=phase==='cloud'?cx:x+w*.70,cloudY=y+bh*.43;
      cloud(ctx,cloudX,cloudY,s,t);
      if(phase==='condensation'){
        const dx=x+w*.27,dy=y+bh*.48,rad=Math.min(w*.16,bh*.20);
        ctx.strokeStyle='rgba(219,251,253,.5)';ctx.lineWidth=3;ctx.setLineDash([8,10]);ctx.beginPath();ctx.arc(dx,dy,rad,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
        for(let i=0;i<16;i++){const a=i*2.399+t*.15,r=rad*(.2+(i%5)*.15);
          drop(ctx,dx+Math.cos(a)*r,dy+Math.sin(a)*r,.40+(i%3)*.10,'rgba(207,247,254,.95)');}
        arrow(ctx,x+w*.43,dy,x+w*.51,dy,'#f8d28f',4);
      }else{
        for(let i=0;i<15;i++){const a=i*2.399+t*.08,r=Math.min(w*.30,bh*.37);
          drop(ctx,cx+Math.cos(a)*r,y+bh*.45+Math.sin(a)*r*.65,.38+(i%3)*.1,'rgba(207,247,254,.85)');}
      }
    }else if(phase==='precipitation'){
      const s=Math.min(w/360,bh/250)*.75;
      cloud(ctx,x+w*.35,y+bh*.25,s,t);cloud(ctx,x+w*.69,y+bh*.20,s,t);
      for(let i=0;i<26;i++){const xx=x+w*(.15+((i*73)%700)/1000),yy=y+bh*(.31+((t*.22+i*.087)%1)*.58);
        ctx.strokeStyle='rgba(215,248,255,.88)';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx-6,yy+22);ctx.stroke();}
      if(scene.waterVariant==='snow')for(let i=0;i<16;i++){const xx=x+w*(.12+((i*71)%760)/1000)+Math.sin(t+i)*5,
        yy=y+bh*(.31+((t*.08+i*.1)%1)*.55);ctx.fillStyle='rgba(250,255,255,.93)';ctx.beginPath();ctx.arc(xx,yy,3+i%3,0,Math.PI*2);ctx.fill();}
    }else if(phase==='ground'){
      const s=Math.min(w/600,bh/550);plant(ctx,x+w*.22,h*.57-100*s,s,t);
      for(let i=0;i<5;i++){const ax=x+w*(.25+i*.12),shift=((t*.12+i*.2)%1)*bh*.06;
        arrow(ctx,ax,y+bh*.72+shift,ax,y+bh*.85+shift,'#c6f0ed',3);}
    }else{
      const radius=Math.min(w*.075,bh*.09);
      sun(ctx,x+w*.18,y+bh*.20,radius,t);cloud(ctx,x+w*.73,y+bh*.20,Math.min(w/500,bh/400),t);
      if(phase==='heat'){
        ctx.strokeStyle='rgba(255,225,163,.7)';ctx.lineWidth=4;
        for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(x+w*(.20+i*.012),y+bh*.32);ctx.lineTo(x+w*(.25+i*.10),y+bh*.80);ctx.stroke();}
      }else{
        for(let i=0;i<4;i++){const ax=x+w*(.22+i*.12),shift=((t*.12+i*.22)%1)*bh*.07;
          arrow(ctx,ax,y+bh*.78-shift,ax,y+bh*.58-shift,'rgba(255,229,170,.9)',4);}
        if(phase==='cycle')for(let i=0;i<12;i++){const xx=x+w*(.62+(i*23)%250/1000),yy=y+bh*(.40+((t*.2+i*.11)%1)*.45);
          ctx.strokeStyle='rgba(215,248,255,.82)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx-5,yy+15);ctx.stroke();}
      }
    }
    ctx.restore();ctx.restore();
  }
  function fullBleedDiagram(ctx,W,H,P,t){
    ctx.save();
    ctx.fillStyle=gradient(ctx,0,0,W,H,[[0,P[0]],[.55,P[1]],[1,P[0]]]);
    ctx.fillRect(0,0,W,H);
    ctx.strokeStyle=VES.math.rgba(P[4],.055);ctx.lineWidth=Math.max(1,W*.0006);
    for(let i=1;i<9;i++){ctx.beginPath();ctx.moveTo(W*i/9,0);ctx.lineTo(W*i/9,H);ctx.stroke();}
    for(let i=1;i<8;i++){ctx.beginPath();ctx.moveTo(0,H*i/8);ctx.lineTo(W,H*i/8);ctx.stroke();}
    // Subtle moving light, not a chart or invented data.
    const x=W*(.74+.03*Math.sin(t*.3)),y=H*.4;
    const glow=ctx.createRadialGradient(x,y,0,x,y,W*.45);
    glow.addColorStop(0,VES.math.rgba(P[3],.12));glow.addColorStop(1,VES.math.rgba(P[3],0));
    ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);ctx.restore();
  }
  function fullBleedSeed(ctx,W,H,focus,scene,t,p){
    const k=W/1000,h=H/k,box={x:focus.x/k,y:focus.y/k,w:focus.w/k,h:focus.h/k};
    const {x,y,w}=box,bh=box.h,cx=x+w*.5,cy=y+bh*.50,stage=scene.seedStage;
    ctx.save();ctx.scale(k,k);
    // An indoor workspace: scenery is visible only through its framed window.
    ctx.fillStyle=gradient(ctx,0,0,0,h,[[0,'#193b37'],[.55,'#48786a'],[1,'#34574d']]);ctx.fillRect(0,0,1000,h);
    const wx=90,wy=h*(W>H?.34:.25),ww=270,wh=h*(W>H?.22:.27),frame=Math.max(9,Math.min(20,h*.018));
    ctx.fillStyle='#c9ddc9';ctx.fillRect(wx-frame,wy-frame,ww+frame*2,wh+frame*2);
    ctx.fillStyle=gradient(ctx,wx,wy,wx,wy+wh,[[0,'#81bdc4'],[1,'#c2ded0']]);ctx.fillRect(wx,wy,ww,wh);
    ctx.fillStyle='#7aaf91';ctx.fillRect(wx,wy+wh*.77,ww,wh*.23);
    ctx.fillStyle='#dbe8d6';ctx.fillRect(wx+ww*.48-frame*.35,wy,frame*.7,wh);
    ctx.fillRect(wx,wy+wh*.51-frame*.35,ww,frame*.7);
    ctx.fillStyle='#b7cdb8';ctx.fillRect(wx-frame*1.7,wy+wh,ww+frame*3.4,frame*1.2);
    const tableTop=Math.min(h*.82,cy+Math.min(w,bh)*.34);
    ctx.fillStyle='#ad8060';ctx.fillRect(0,tableTop,1000,Math.max(12,h*.025));
    ctx.fillStyle='#654c3d';ctx.fillRect(0,tableTop+Math.max(12,h*.025),1000,h-tableTop);
    ctx.fillStyle='rgba(255,224,188,.13)';
    for(let i=0;i<5;i++)ctx.fillRect(0,tableTop+30+i*Math.max(26,h*.038),1000,2);
    ctx.fillStyle=gradient(ctx,0,0,0,h,[[0,'rgba(2,16,14,.62)'],[.24,'rgba(2,16,14,.05)'],
      [.62,'rgba(2,16,14,0)'],[.84,'rgba(2,16,14,.42)'],[1,'rgba(2,16,14,.50)']]);ctx.fillRect(0,0,1000,h);
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,bh);ctx.clip();ctx.globalAlpha=clamp(p*4);
    if(String(scene.camera?.type||'').includes('push')){
      const zoom=.87+.13*VES.math.easeInOut(p);
      ctx.translate(cx,cy);ctx.scale(zoom,zoom);ctx.translate(-cx,-cy);
    }
    const unit=Math.min(w,bh);
    function pot(){
      const pw=unit*.64,ph=unit*.58,top=cy-ph*.45,base=top+ph;
      ctx.save();ctx.shadowColor='rgba(0,0,0,.25)';ctx.shadowBlur=unit*.03;ctx.shadowOffsetY=unit*.02;
      path(ctx,[[cx-pw*.5,top],[cx+pw*.5,top],[cx+pw*.38,base],[cx-pw*.38,base]],'#bc7752');ctx.restore();
      path(ctx,[[cx-pw*.44,top+ph*.08],[cx+pw*.44,top+ph*.08],[cx+pw*.34,base-ph*.08],[cx-pw*.34,base-ph*.08]],'#6b4936');
      ctx.fillStyle='#e0a477';ctx.fillRect(cx-pw*.53,top-ph*.04,pw*1.06,ph*.09);
      ellipse(ctx,cx,base,pw*.38,ph*.04,'rgba(55,31,24,.35)');
      for(let i=0;i<12;i++)ellipse(ctx,cx-pw*.31+(i*71)%(pw*.62),top+ph*(.18+(i%4)*.14),unit*.007,unit*.004,'rgba(226,188,139,.45)');
      return {pw,ph,top,base};
    }
    if(stage==='packet'){
      const pw=unit*.42,ph=unit*.63,top=cy-ph*.5;
      ctx.save();ctx.translate(cx,cy);ctx.rotate(-.05);ctx.shadowColor='rgba(0,0,0,.32)';ctx.shadowBlur=unit*.04;ctx.shadowOffsetY=unit*.02;
      ctx.fillStyle='#f3e6c6';ctx.fillRect(-pw/2,-ph/2,pw,ph);ctx.shadowColor='transparent';
      ctx.fillStyle='#3f7654';ctx.fillRect(-pw*.44,-ph*.33,pw*.88,ph*.49);
      plant(ctx,0,-ph*.03,unit*.0012,t);
      ctx.strokeStyle='#b7a983';ctx.lineWidth=unit*.006;ctx.beginPath();ctx.moveTo(-pw*.35,-ph*.40);ctx.lineTo(pw*.35,-ph*.40);ctx.moveTo(-pw*.35,ph*.27);ctx.lineTo(pw*.35,ph*.27);ctx.stroke();
      ctx.restore();
    }else if(['pot','mix','water','drain','depth'].includes(stage)){
      const a=pot();
      if(stage==='water'||stage==='drain'){
        for(let i=0;i<7;i++){
          const dx=cx-a.pw*.34+i*a.pw*.11;
          const dy=stage==='water'?a.top-a.ph*.20+((t*.22+i*.17)%1)*a.ph*.18:a.base+((t*.20+i*.18)%1)*a.ph*.18;
          drop(ctx,dx,dy,unit*.001,'#b8eff5');
        }
      }
      if(stage==='drain'||stage==='pot'){
        ctx.fillStyle='#2c2925';
        for(let i=-1;i<=1;i++)ellipse(ctx,cx+i*a.pw*.17,a.base-a.ph*.04,unit*.015,unit*.006,'#2c2925');
      }
      if(stage==='mix'){
        for(let i=0;i<8;i++)
          ellipse(ctx,cx-a.pw*.3+i*a.pw*.085,a.top+a.ph*(.17+(i%2)*.05),unit*.012,unit*.008,'#c9a37e');
        for(let i=0;i<8;i++){
          const px=cx-a.pw*.28+i*a.pw*.08,py=a.top-a.ph*.22+((t*.23+i*.14)%1)*a.ph*.20;
          ellipse(ctx,px,py,unit*.009,unit*.006,'#d6b087');
        }
      }
      if(stage==='depth'){
        // Schematic only: no invented numerical planting depth.
        const seedY=a.top+a.ph*.29+Math.sin(t*1.25)*a.ph*.025;
        ellipse(ctx,cx,seedY,unit*.045,unit*.030,'#e5c58b');
        arrow(ctx,cx+a.pw*.23,a.top+a.ph*.05,cx+a.pw*.23,seedY,'#f4dda4',unit*.007);
        ctx.fillStyle='#eee3be';ctx.fillRect(x+w*.75,y+bh*.14,unit*.16,unit*.22);
        ctx.fillStyle='#468b64';ctx.fillRect(x+w*.765,y+bh*.18,unit*.13,unit*.10);
      }
    }else if(stage==='conditions'){
      const r=unit*.12;
      ctx.save();ctx.translate(Math.sin(t*.8)*unit*.025,0);
      sun(ctx,cx-unit*.22,cy-r*.2,r,t);
      ctx.fillStyle='#e8e6c6';ctx.beginPath();ctx.arc(cx+unit*.22,cy-r*.2,r,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#3a7159';ctx.beginPath();ctx.arc(cx+unit*.26,cy-r*.25,r*.85,0,Math.PI*2);ctx.fill();
      ctx.restore();
    }else if(stage==='warmth'){
      const tw=unit*.09,th=unit*.46,tx=cx-tw/2,ty=cy-th*.55;
      ctx.strokeStyle='rgba(255,209,132,.8)';ctx.lineWidth=Math.max(3,unit*.009);ctx.lineCap='round';
      for(const side of [-1,1])for(let i=0;i<2;i++){
        const sx=cx+side*unit*(.15+i*.09),sy=cy+Math.sin(t*1.6+i*.8)*unit*.04;
        ctx.beginPath();ctx.moveTo(sx,sy+unit*.14);
        ctx.bezierCurveTo(sx+side*unit*.035,sy+unit*.05,sx-side*unit*.035,sy-unit*.05,sx,sy-unit*.14);ctx.stroke();
      }
      ctx.fillStyle='#e5efe5';ctx.beginPath();ctx.roundRect(tx,ty,tw,th,tw*.5);ctx.fill();
      const level=ty+th*(.30+.10*(.5+.5*Math.sin(t*.9)));
      ctx.fillStyle='#e69c52';ctx.beginPath();ctx.roundRect(tx+tw*.28,level,tw*.44,ty+th*.96-level,tw*.2);ctx.fill();
      ellipse(ctx,cx,ty+th,tw*.8,tw*.8,'#e69c52');
      ctx.strokeStyle='rgba(245,252,239,.8)';ctx.lineWidth=unit*.004;
      for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(tx+tw*1.2,ty+th*(.15+i*.15));ctx.lineTo(tx+tw*1.6,ty+th*(.15+i*.15));ctx.stroke();}
    }else{
      const a=pot(), plantY=a.top+a.ph*.20;
      const scale=Math.max(0,Math.min(unit/370,a.ph/300,(plantY-y-unit*.05)/180)*.85);
      plant(ctx,cx,plantY,scale,t);
      if(stage==='light')sun(ctx,x+w*.18,y+bh*.20,unit*.07,t);
      if(stage==='growth'){
        for(let i=0;i<3;i++){const ax=cx-unit*.22+i*unit*.22;
          arrow(ctx,ax,a.top-a.ph*.38,ax,a.top-a.ph*.50,'rgba(255,229,170,.9)',unit*.006);}
      }
    }
    ctx.restore();ctx.restore();
  }
  VES.illustrations={waterCycle,fullBleedWater,fullBleedSeed,fullBleedDiagram,landscape:editorialLandscape};
})();
