/* Local Canvas illustrations for a photovoltaic system. The cutaway is schematic. */
(function () {
  const VES = window.VES, M = VES.math;
  const mix = (a, b, p) => a + (b - a) * p;
  function poly(ctx, points, fill, stroke, width=1) {
    ctx.beginPath();
    points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    if (fill) {ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
    if (stroke) {ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function ellipse(ctx,x,y,rx,ry,fill) {
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
  }
  function gradient(ctx,x,y,a,b,c,d) {
    const g=ctx.createLinearGradient(x,y,a,b);
    g.addColorStop(0,c);g.addColorStop(1,d);return g;
  }
  function box(ctx,x,y,w,h,fill) {ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);}
  function label(ctx,text,x,y,ink,size=15,family='Segoe UI') {
    ctx.fillStyle=ink;ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.font=`700 ${size}px "${family}", sans-serif`;ctx.fillText(text,x,y);
  }
  function panel(ctx,style,p) {
    const dimensional=['cinematic-documentary','premium-25d','detailed-3d-inspired'].includes(style);
    const drawn=style==='hand-drawn', paper=style==='editorial-cutout';
    const skew=dimensional?22:paper?12:0;
    ctx.save();
    if(dimensional || paper) {
      ellipse(ctx,5,64,94,12,dimensional?'#0e172c66':'#77583c42');
      poly(ctx,[[-55,30],[-46,30],[-53,57],[-65,57]],'#534b51');
      poly(ctx,[[40,24],[50,24],[53,57],[44,57]],'#534b51');
    }
    poly(ctx,[[-94+skew,-61],[96,-61],[96-skew,38],[-94,38]],
      dimensional?gradient(ctx,-80,-62,70,45,'#e4edf1','#465772'):paper?'#f6d6a0':'#253e52',
      drawn?'#302c25':null,2);
    ctx.save();ctx.translate(-83+skew,-52);ctx.transform(1,0,-skew/81,1,0,0);
    box(ctx,0,0,166-skew,81,dimensional?gradient(ctx,0,0,135,81,'#5aa0cf','#122e61'):
      drawn?'#668d92':paper?'#325d62':'#16496a');
    const cell=(166-skew)/6;
    for(let col=0;col<6;col++) {
      for(let row=0;row<3;row++) {
        const x=col*cell+2,y=row*27+2;
        box(ctx,x,y,cell-4,23,dimensional?gradient(ctx,x,y,x+cell,y+22,'#6caace','#2d5084'):
          (row+col)%2?'#37758c':'#285971');
        if(drawn || dimensional) for(let line=1;line<4;line++)
          poly(ctx,[[x+line*(cell-4)/4,y+2],[x+line*(cell-4)/4,y+21]],null,'#a9d9e879',.65);
      }
    }
    const sheen=p*130-15;
    if(dimensional) {
      ctx.beginPath();ctx.rect(0,0,166-skew,81);ctx.clip();
      poly(ctx,[[sheen-12,0],[sheen+12,0],[sheen-20,81],[sheen-44,81]],'#d9f0ff28');
    }
    ctx.restore();ctx.restore();
  }
  function battery(ctx,x,y,p,ink,accent,physical) {
    ctx.save();ctx.translate(x,y);
    if(physical) ellipse(ctx,5,43,58,8,'#101a2555');
    box(ctx,-50,-36,100,72,physical?gradient(ctx,-50,-35,50,40,'#d1dae0','#617787'):ink);
    box(ctx,-45,-31,90,62,physical?'#203841':'#17242b');
    box(ctx,50,-12,8,24,ink);
    for(let i=0;i<4;i++) {
      box(ctx,-39+i*20,-23,16,46,'#30535a');
      const gain=M.clamp(p*4-i);
      if(gain) box(ctx,-39+i*20,23-46*gain,16,46*gain,accent);
    }
    ctx.restore();
  }
  function dayScene(ctx,W,H,style,stage,p,P) {
    const dimensional=['cinematic-documentary','premium-25d','detailed-3d-inspired'].includes(style);
    const paper=style==='editorial-cutout';
    const ink=style==='hand-drawn';
    const horizon=H*(H>W?.54:.57);
    if(style==='detailed-3d-inspired'){
      box(ctx,0,0,W,H,gradient(ctx,W*.65,0,W*.28,H,'#4a465d','#111721'));
      const vanishing=[W*.66,H*.44];
      poly(ctx,[[0,H*.54],[W,H*.54],[W,H],[0,H]],'#212d3a');
      for(let i=-2;i<=6;i++)
        poly(ctx,[vanishing,[i*W/4,H]],null,'#4a647255');
      for(let i=1;i<8;i++){
        const y=H*(.54+.46*(i/8)**2);
        poly(ctx,[[0,y],[W,y]],null,'#607c8e38');
      }
      return;
    }
    if(dimensional) {
      const light=ctx.createRadialGradient(W*.78,H*.26,0,W*.78,H*.28,W*.74);
      light.addColorStop(0,style==='premium-25d'?'#ffa984':'#b68163');
      light.addColorStop(.3,P[1]);light.addColorStop(1,P[0]);
      box(ctx,0,0,W,H,light);
    } else box(ctx,0,0,W,H,P[0]);
    if(dimensional || paper || ink) {
      for(let plane=0;plane<4;plane++) {
        const y=horizon+plane*H*.09, shift=(p-.5)*W*(plane+1)*.03;
        const points=Array.from({length:12},(_,i)=>[W*(-.2+i*.13)+shift,
          y-H*(.025+.016*plane)*(1+Math.sin(i*1.7+plane))]);
        points.push([W*1.24,H],[-W*.24,H]);
        const colors=style==='premium-25d'?['#716da6','#4d6793','#357083','#214452']:
          dimensional?[P[1],'#425c65','#2e4a4e','#142e34']:
          paper?['#c6a781','#a6876d','#6d7b65','#485c55']:['#d6c6a8','#abb29a','#8e9d86','#748b76'];
        poly(ctx,points,colors[plane],paper||ink?'#62523f55':null,ink?2:1);
      }
      if(style==='premium-25d' && stage==='light'){
        const base=H*.72, x=W*(.19+(p-.5)*.055), w=W*.14, h=H*.105;
        poly(ctx,[[x,base],[x,base-h],[x+w,base-h],[x+w,base]],'#d49d73');
        poly(ctx,[[x-w*.16,base-h],[x+w*.46,base-h*1.55],[x+w*1.15,base-h]],'#6d3c58');
        box(ctx,x+w*.16,base-h*.62,w*.24,h*.31,'#fce1a0');
        box(ctx,x+w*.67,base-h*.68,w*.19,h*.68,'#593d52');
      }
      if(paper || ink) {
        const count=window.__CFG__?.performanceProfile==='fast'?85:240;
        for(let i=0;i<count;i++)
          box(ctx,M.hash(i*5+2)*W,M.hash(i*7+9)*H,2+M.hash(i+2)*W*.012,1,'#59413025');
        if(paper){
          poly(ctx,[[W*.12,H*.25],[W*.83,H*.31],[W*.86,H*.57],[W*.08,H*.61]],
               '#ae917733');
        }else{
          const base=H*.71;
          for(let i=0;i<36;i++){
            const x=M.hash(i+61)*W,y=base+M.hash(i+25)*H*.22;
            poly(ctx,[[x,y],[x+W*.011,y-H*.017]],null,'#394f4c50');
          }
        }
      } else {
        for(let i=0;i<17;i++){
          const x=(i*.069-.09+(p-.5)*.03)*W, y=horizon+H*(.21+M.hash(i+4)*.16);
          poly(ctx,[[x-W*.018,y],[x,y-H*.065],[x+W*.026,y]],'#102a2d');
        }
      }
    } else {
      const stroke=style==='premium-infographic'?'#6ccec42e':'#333b4322';
      const step=Math.max(24,Math.min(W,H)*.069);
      for(let x=0;x<W;x+=step) poly(ctx,[[x,0],[x,H]],null,stroke);
      for(let y=0;y<H;y+=step) poly(ctx,[[0,y],[W,y]],null,stroke);
    }
  }
  function pulse(ctx,path,p,accent,r) {
    poly(ctx,path,null,accent+'77',2);
    const lengths=path.slice(1).map(([x,y],i)=>Math.hypot(x-path[i][0],y-path[i][1]));
    const total=lengths.reduce((a,b)=>a+b,0);
    let distance=M.clamp(p)*total;
    for(let i=0;i<lengths.length;i++) {
      if(distance<=lengths[i]) {
        const f=distance/lengths[i];
        const x=mix(path[i][0],path[i+1][0],f),y=mix(path[i][1],path[i+1][1],f);
        ellipse(ctx,x,y,r*2.2,r*2.2,accent+'33');ellipse(ctx,x,y,r,r,accent);return;
      }
      distance-=lengths[i];
    }
  }
  function draw(ctx,W,H,region,scene,t,p,P) {
    const style=scene.visualStyle||'cinematic-documentary';
    const stage=scene.energyStage||'light';
    const physical=['cinematic-documentary','premium-25d','detailed-3d-inspired'].includes(style);
    const diagram=style==='premium-infographic'||style==='modern-motion';
    const accent=P[2], ink=P[4], family=style==='hand-drawn'?'Georgia':'Segoe UI';
    const textOnly=window.__VES_TEXT_ONLY__;
    const showText=!window.__VES_HIDE_EDITORIAL_TEXT__;
    if(!textOnly) dayScene(ctx,W,H,style,stage,p,P);
    const portrait=H>W, width=portrait?280:340, height=portrait?310:225;
    const scale=Math.min(region.w/width,region.h/height);
    ctx.save();
    const startingAlpha=ctx.globalAlpha;
    if(textOnly) ctx.globalAlpha=0;
    function text(value,x,y,size) {
      if(!showText) return;
      ctx.save();ctx.globalAlpha=startingAlpha;
      label(ctx,value,x,y,ink,size,family);
      ctx.restore();
    }
    ctx.translate(region.x+region.w/2,region.y+region.h/2);
    const camera=scene.camera?.type;
    const cam=M.easeInOut(p);
    const dolly=(physical&&camera==='slow-push')?.88+.12*cam:1;
    ctx.scale(scale*dolly,scale*dolly);
    if(camera==='pan-right'||camera==='pan-left')
      ctx.translate((cam-.5)*(camera==='pan-right'?22:-22),0);
    if(camera==='orbit') ctx.transform(1,(cam-.5)*.09,(cam-.5)*.14,1,0,0);
    const vertical=portrait?34:0;
    if(stage==='light') {
      const sunX=diagram?-105:108,sunY=-85;
      if(physical && window.__CFG__?.performanceProfile!=='fast') {
        const glow=ctx.createRadialGradient(sunX,sunY,12,sunX,sunY,73);
        glow.addColorStop(0,accent+'a0');glow.addColorStop(1,accent+'00');
        ellipse(ctx,sunX,sunY,73,73,glow);
      }
      ellipse(ctx,sunX,sunY,24,24,accent);
      for(let i=0;i<3;i++) pulse(ctx,[[sunX,sunY+25],[-40+i*43,-10+vertical]],(p*2.4+i/3)%1,accent,4);
      ctx.save();ctx.translate(0,44+vertical);panel(ctx,style,p);ctx.restore();
      if(diagram) text('PHOTONS',-20,-80,14);
    } else if(stage==='cell') {
      const y=-20;
      poly(ctx,[[-111,y-32],[95,y-32],[118,y-9],[-88,y-9]],'#6bbab8');
      poly(ctx,[[-88,y-9],[118,y-9],[118,y+12],[-88,y+12]],'#267f8b');
      poly(ctx,[[-88,y+12],[118,y+12],[118,y+42],[-88,y+42]],'#385c85');
      poly(ctx,[[-111,y-32],[-88,y-9],[-88,y+42],[-111,y+18]],'#1f434d');
      const action=scene.energyAction||'circuit';
      if(action!=='structure') for(let i=0;i<3;i++)
        pulse(ctx,[[-54+54*i,-105],[-38+54*i,-49]],(p*2+i/3)%1,accent,4);
      if(action==='circuit'){
        pulse(ctx,[[66,-18],[126,-18],[126,77],[-123,77],[-123,23],[-91,23]],M.easeInOut(p),P[3],5);
        text('EXTERNAL CIRCUIT',0,101,14);
      }else if(action==='charge'){
        for(let i=0;i<4;i++){
          const progress=M.easeInOut(M.clamp(p*1.7-i*.14));
          ellipse(ctx,mix(-47+i*34,-71+i*42,progress),mix(-21,-5,progress),4,4,accent);
        }
        text('MOBILE CHARGE',0,80,14);
      }
      text('SILICON CELL',0,55,15);
    } else if(stage==='array'){
      for(let i=0;i<3;i++){
        const x=(i-1)*96;
        ctx.save();ctx.translate(x,-28);ctx.scale(.43,.43);panel(ctx,style,p);ctx.restore();
        const bus=x===0?[[0,-1],[0,65]]:[[x,-1],[x,36],[0,36],[0,65]];
        pulse(ctx,bus,M.easeInOut(p),P[3],3.6);
      }
      text('DIRECT CURRENT',0,89,15);
    } else {
      const left=portrait?0:-110, right=portrait?0:111;
      const upper=portrait?-83:0, lower=portrait?91:0;
      const summary=scene.energyAction==='summary';
      const path=portrait?[[0,-25],[0,55]]:[[-43,0],[61,0]];
      pulse(ctx,path,summary?.85:M.easeInOut(M.clamp(p*1.4)),P[3],5);
      if(!summary){
        box(ctx,-23,-15,46,30,'#183540');
        box(ctx,-20,-12,40,24,'#365766');
        ellipse(ctx,14,-6,2.5,2.5,P[3]);
        text('CONTROLLER',portrait?70:0,portrait?0:33,12);
      }
      ctx.save();ctx.translate(left,upper);ctx.scale(.72,.72);panel(ctx,style,p);ctx.restore();
      battery(ctx,right,lower,summary?1:M.easeInOut(M.clamp((p-.45)/.55)),ink,P[3],physical);
      text('SOLAR ARRAY',portrait?-63:left,upper+(portrait?43:58),14);
      text('BATTERY',right,lower+55,14);
    }
    ctx.restore();
  }
  VES.energyScenes={draw};
})();
