/* Original VES plotting adapter. Data and sources are supplied by the script. */
(() => {
  const {smooth,lerp,hash,wrapLines}=VES.math;
  const ink='#332922', blue='#2d5c83', red='#9a363c';
  let paper;
  function graphPaper(ctx){
    if(paper) return paper;
    const tile=document.createElement('canvas');
    tile.width=tile.height=192;
    const g=tile.getContext('2d');
    g.fillStyle='#f6f1e6';g.fillRect(0,0,192,192);
    for(let i=0;i<2600;i++){
      g.fillStyle=`rgba(88,62,40,${hash(i+15000)*.09})`;
      g.fillRect(hash(i)*192,hash(i+9200)*192,1+hash(i+600)*2,1);
    }
    g.fillStyle='#ded3c0';
    for(let y=0;y<192;y+=24) for(let x=0;x<192;x+=24) g.fillRect(x,y,2,2);
    paper=ctx.createPattern(tile,'repeat');
    return paper;
  }

  function path(ctx,points,color,width,fill=false){
    ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    if(fill){ctx.closePath();ctx.fillStyle=color;ctx.fill();}
    else{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
  }

  function lead(ctx,x,y,scale,lift,emphasis,bodyAngle){
    ctx.save();ctx.translate(x,y);ctx.rotate(bodyAngle);
    ctx.scale(scale,scale);
    ctx.fillStyle=`rgba(72,48,32,${.18-lift*.09})`;
    ctx.beginPath();ctx.ellipse(88,10+lift*16,84,8+lift*6,0,0,2*Math.PI);ctx.fill();
    ctx.translate(0,-lift*25);
    const c=emphasis?red:blue;
    const body=ctx.createLinearGradient(0,-18,0,20);
    body.addColorStop(0,c);body.addColorStop(.33,emphasis?'#c66d6a':'#669ac1');body.addColorStop(.72,c);
    body.addColorStop(1,ink);
    path(ctx,[[0,0],[39,-17],[236,-17],[244,-9],[244,10],[237,18],[39,18]],body,0,true);
    path(ctx,[[0,0],[39,-17],[46,-7],[40,0],[45,9],[39,18]],'#e3b882',0,true);
    path(ctx,[[0,0],[13,-6],[15,6]],c,0,true);
    ctx.restore();
  }

  VES.registerStyle('lemo:dataviz',{draw(ctx,W,H,scene,t,progress){
    const m=scene.lemo,V=H>W,s=Math.min(W/(V?850:1400),H/670);
    /* beat progress drives reveals (cue-aware, spread to 85%); t in
       seconds drives idle pencil/highlight travel, never a freeze */
    const bp=progress==null
      ?Math.max(0,Math.min(1,t/Math.max(1,scene.durationSec||5)))
      :Math.max(0,Math.min(1,progress));
    const clamp01=v=>Math.max(0,Math.min(1,v));
    const cueAt=m.cueAt!=null?clamp01(m.cueAt)
      :(scene.cueAt!=null?clamp01(scene.cueAt):null);
    const traceStart=cueAt==null?.02:Math.min(cueAt,.55);
    const traceEnd=.93, annEnd=1;
    const traceP=clamp01((bp-traceStart)/(traceEnd-traceStart));
    const annP=clamp01((bp-traceEnd)/(annEnd-traceEnd));
    ctx.fillStyle=graphPaper(ctx);ctx.fillRect(0,0,W,H);
    const left=W*(V?.15:.135),right=W*(V?.86:.87);
    const reserveCaption = window.__VES_BURNED_CAPTIONS === true;
    const top = H * .30, bottom = H * (reserveCaption ? (V ? .57 : .65) : .76);
    const width=right-left,height=bottom-top;
    const detail = V && m.chartType === 'line' && (m.through-m.from)/(m.points.length-1) < .25;
    const minX=m.points[0][0],maxX=m.points.at(-1)[0], [minY,maxY]=m.range;
    const locate=([x,y])=>[left+(x-minX)/(maxX-minX)*width,bottom-(y-minY)/(maxY-minY)*height];
    ctx.fillStyle=red;ctx.font=`600 ${Math.round(23*s)}px Consolas`;
    ctx.fillText('DATA NOTES  /  FIG. '+String(scene.id).split('-').at(-1),W*.09,H*.095);
    ctx.fillStyle=ink;ctx.font=`bold ${Math.round((V?57:58)*s)}px Georgia`;
    wrapLines(ctx,scene.title,W*.82,2).forEach((line,i)=>ctx.fillText(line,W*.09,H*.159+i*59*s));
    ctx.save();
    // Follow a short run of values with an optical push into the plot.
    // The heading and source stay fixed outside the moving chart.
    if (detail) {
      const zoom = 1 + Math.min(.12, .065 * W / (left + width * m.from / (m.points.length-1))) * bp;
      const anchor = left + width * m.from / (m.points.length-1);
      ctx.translate((1-zoom)*anchor, (1-zoom)*bottom);
      ctx.scale(zoom, zoom);
    }
    ctx.font=`${Math.round(23*s)}px Consolas`;
    /* nice-number ticks: gridlines land on readable values, and bar
       categories are labelled under their own bars */
    const niceStep=(span,allow25=true)=>{const raw=span/4,mag=Math.pow(10,Math.floor(Math.log10(raw)));
      return (allow25?[1,2,2.5,5,10]:[1,2,5,10]).map(k=>k*mag).find(k=>k>=raw)||10*mag;};
    const fmt=v=>String(Math.round(v*100)/100);
    const yStep=niceStep(maxY-minY);
    for(let v=Math.ceil(minY/yStep)*yStep;v<=maxY+1e-9;v+=yStep){
      const y=bottom-(v-minY)/(maxY-minY)*height;
      path(ctx,[[left,y],[right,y]],Math.abs(v)<1e-9?'#695850':'#c9bdab',Math.abs(v)<1e-9?2*s:s);
      ctx.textAlign='right';ctx.fillStyle=ink;
      ctx.fillText(fmt(v),left-10*s,y+7*s);
    }
    path(ctx,[[left,bottom],[right,bottom]],'#695850',2*s);
    if(m.chartType==='bars'){
      const slot=width/Math.max(1,m.points.length);
      ctx.textAlign='center';ctx.fillStyle=ink;
      m.points.forEach((pt,i)=>ctx.fillText(fmt(pt[0]),left+slot*(i+.5),bottom+31*s));
    }else{
      const xStep=niceStep(maxX-minX,!(Number.isInteger(minX)&&maxX-minX>=5));
      ctx.fillStyle=ink;
      for(let v=Math.ceil(minX/xStep)*xStep;v<=maxX+1e-9;v+=xStep){
        const x=left+(v-minX)/(maxX-minX)*width;
        path(ctx,[[x,bottom],[x,bottom+6*s]],ink,1.4*s);
        ctx.textAlign=v<=minX+xStep/2?'left':v>=maxX-xStep/2?'right':'center';
        ctx.fillText(fmt(v),x,bottom+31*s);
      }
    }
    path(ctx,[[left,top],[left,bottom]],ink,2*s);
    ctx.textAlign='left';
    ctx.fillText(m.yLabel,left,top-20*s,W*.74);
    ctx.textAlign='center';
    ctx.fillText(m.xLabel,(left+right)/2,bottom+62*s,width);
    const position=m.from+(m.through-m.from)*traceP;
    const current=Math.floor(position+1e-8);
    const points=m.points.slice(0,current+1).map(locate);
    if(current<m.through){
      const [x,y]=points.at(-1),[nx,ny]=locate(m.points[current+1]);
      points.push([lerp(x,nx,position-current),lerp(y,ny,position-current)]);
    }
    ctx.lineJoin='round';ctx.lineCap='round';
    if(m.chartType==='bars'){
      const zeroY=bottom-(Math.max(minY,Math.min(0,maxY))-minY)/(maxY-minY)*height;
      const slot=width/Math.max(1,m.points.length);
      for(let i=0;i<=current;i++){
        const [,y]=locate(m.points[i]);
        const x=left+slot*(i+.5);
        const grow=i===current&&current<m.through?(position-current):1;
        const topY=zeroY+(y-zeroY)*Math.max(.04,grow);
        ctx.fillStyle=i===m.through?red:blue;
        ctx.fillRect(x-slot*.32,Math.min(topY,zeroY),slot*.64,Math.abs(zeroY-topY));
        ctx.strokeStyle=ink;ctx.lineWidth=1.2*s;
        ctx.strokeRect(x-slot*.32,Math.min(topY,zeroY),slot*.64,Math.abs(zeroY-topY));
      }
    } else {
      const width = (V ? 9 : 3.15) * s;
      if (scene.native) scene.native.pencilStroke(ctx, points, { color: blue, width, taper: false });
      else path(ctx, points, blue, width);
    }
    const slotW=width/Math.max(1,m.points.length);
    const ptX=i=>m.chartType==='bars'?left+slotW*(i+.5):points[i][0];
    for(let i=0;i<=current;i++){
      const y=points[i][1],x=ptX(i);
      const emphasis=i===m.through&&traceP>=1;
      /* data marks hold their size: colour encodes value, size must not */
      const radius=(emphasis?8:5.4)*s;
      if(emphasis){
        const ring=((t*.55)%1);
        ctx.save();ctx.globalAlpha=.55*(1-ring);ctx.strokeStyle=red;
        ctx.lineWidth=2.2*s;ctx.beginPath();
        ctx.arc(x,y,(10+ring*26)*s,0,2*Math.PI);ctx.stroke();ctx.restore();
      }
      ctx.beginPath();ctx.arc(x,y,radius,0,2*Math.PI);
      ctx.fillStyle=emphasis?red:'#dee7e8';ctx.fill();
      ctx.strokeStyle=ink;ctx.lineWidth=1.35*s;ctx.stroke();
    }
    const [pxEnd,y]=points.at(-1);
    const x=m.chartType==='bars'?left+slotW*(current+.5):pxEnd;
    // A moving wash keeps the pencil tip legible on narrow screens.
    if (V && m.chartType !== 'bars') {
      ctx.save();
      const begin = locate(m.points[m.from])[0];
      ctx.fillStyle = detail ? 'rgba(48,94,139,.23)' : 'rgba(48,94,139,.07)';
      ctx.fillRect(begin, top, x - begin, height);
      ctx.fillStyle = 'rgba(179,64,51,.16)';
      ctx.fillRect(x - 9*s, top, 18*s, height);
      ctx.strokeStyle = red;
      ctx.lineWidth = 2*s;
      ctx.setLineDash([5*s, 6*s]);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
      ctx.restore();
      const radius = 35 * s;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, 'rgba(196,69,65,.38)');
      glow.addColorStop(1, 'rgba(196,69,65,0)');
      ctx.save();
      ctx.fillStyle = glow;
      ctx.fillRect(x-radius, y-radius, radius*2, radius*2);
      ctx.restore();
    }
    /* no reader dot: the pencil is the only traveller on the sheet */
    if(false){
      const travelPts=[];
      for(let i=0;i<=current;i++) travelPts.push([ptX(i),points[i][1]]);
      if(current<m.through) travelPts.push([x,y]);
      if(travelPts.length>1){
        const segs=travelPts.slice(1).map((p,i)=>
          Math.hypot(p[0]-travelPts[i][0],p[1]-travelPts[i][1]));
        const total=segs.reduce((a,b)=>a+b,0)||1;
        const cyc=(t*.16)%1, tri=cyc<.5?cyc*2:2-cyc*2;
        let dist=tri*total, hx=travelPts[0][0], hy=travelPts[0][1];
        for(let i=0;i<segs.length;i++){
          if(dist<=segs[i]||i===segs.length-1){
            const f=segs[i]?Math.min(1,dist/segs[i]):0;
            hx=lerp(travelPts[i][0],travelPts[i+1][0],f);
            hy=lerp(travelPts[i][1],travelPts[i+1][1],f);break;
          }
          dist-=segs[i];
        }
        const halo=ctx.createRadialGradient(hx,hy,0,hx,hy,30*s);
        halo.addColorStop(0,'rgba(210,70,60,.55)');
        halo.addColorStop(1,'rgba(210,70,60,0)');
        ctx.fillStyle=halo;ctx.beginPath();
        ctx.arc(hx,hy,30*s,0,2*Math.PI);ctx.fill();
        ctx.fillStyle='#fff';ctx.strokeStyle=red;ctx.lineWidth=2.4*s;
        ctx.beginPath();ctx.arc(hx,hy,6.5*s,0,2*Math.PI);ctx.fill();ctx.stroke();
      }
    }
    /* endpoint annotation is the last reveal: leader + note land
       at the end of the trace, then its underline keeps a travelling shimmer */
    let noteGeo=null;
    if(current===m.through&&annP>0){
      const align=x>left+width*.53?-1:1;
      const above=y>top+54*s;
      const noteY=y+(above?-60:45)*s;
      noteGeo={align,noteY};
      const leader=[[x+align*10*s,y],[x+align*24*s,noteY+7*s],
        [x+align*56*s,noteY+7*s]];
      const lens=leader.slice(1).map((p,i)=>
        Math.hypot(p[0]-leader[i][0],p[1]-leader[i][1]));
      let remain=smooth(annP)*lens.reduce((a,b)=>a+b,0);
      const partial=[leader[0]];
      for(let i=0;i<lens.length&&remain>0;i++){
        const f=Math.min(1,remain/lens[i]);
        partial.push([lerp(leader[i][0],leader[i+1][0],f),
          lerp(leader[i][1],leader[i+1][1],f)]);
        remain-=lens[i];
      }
      path(ctx,partial,red,1.8*s);
      ctx.save();ctx.globalAlpha=smooth(annP);
      ctx.fillStyle=red;ctx.font=`italic ${Math.round(29*s)}px Georgia`;
      ctx.textAlign=align<0?'right':'left';
      ctx.lineWidth=4*s;ctx.strokeStyle='rgba(246,241,230,.92)';ctx.lineJoin='round';
      const noteX=x+align*58*s, rise=(1-smooth(annP))*10*s;
      ctx.strokeText(`${m.points[current][0]} → ${m.points[current][1]}`,noteX,noteY+rise);
      ctx.fillText(`${m.points[current][0]} → ${m.points[current][1]}`,noteX,noteY+rise);
      /* underline under the note, drawn by annP, shimmering after */
      const uw=ctx.measureText(`${m.points[current][0]} → ${m.points[current][1]}`).width;
      const ux0=align<0?noteX-uw:noteX, uy=noteY+12*s;
      noteGeo.ux0=ux0;noteGeo.uw=uw;noteGeo.uy=uy;
      ctx.strokeStyle=red;ctx.lineWidth=2*s;ctx.beginPath();
      ctx.moveTo(ux0,uy);ctx.lineTo(ux0+uw*smooth(annP),uy);ctx.stroke();
      if(annP>=1){
        const sh=((t*.45)%1)*(uw+40*s)-20*s;
        ctx.strokeStyle='rgba(255,214,170,.95)';ctx.lineWidth=3.4*s;
        ctx.beginPath();
        ctx.moveTo(Math.max(ux0,ux0+sh-18*s),uy);
        ctx.lineTo(Math.min(ux0+uw,ux0+sh+18*s),uy);ctx.stroke();
      }
      ctx.restore();
    }
    if(m.from!==m.through||m.through===0){
      /* pencil never leaves: it traces the series, then hovers over
         the annotation underline, bobbing and sweeping it in the tail */
      let tipX=x,tipY=y,lift=Math.sin(Math.PI*((position-current)||bp))*.5;
      let hover=false;
      if(traceP>=1&&noteGeo&&noteGeo.uw){
        /* sweep below the underline, body steep, so the note text
           itself is never covered by the pencil */
        hover=true;
        const sweep=(t*.32)%1, tri=sweep<.5?sweep*2:2-sweep*2;
        tipX=noteGeo.ux0+noteGeo.uw*tri;
        tipY=noteGeo.uy+20*s+Math.sin(t*2.6)*4*s;
        lift=.42+.2*Math.sin(t*2.6+1.1);
      }else if(traceP>=1){
        tipX=x+Math.cos(t*1.9)*16*s;
        tipY=Math.min(bottom-8*s,y+Math.sin(t*2.3)*12*s);
        lift=.35+.25*Math.sin(t*2.3);
      }
      const lean=hover?1.05:.65;
      // Keep the native pencil inside the plot gutter, away from the heading,
      // the source and the burned subtitles. Account for lift and the shadow.
      const direction = tipX > (left+right)/2 ? -1 : 1;
      const tilt = (tipY > (top+bottom)/2 ? -1 : 1) * lean + .07*Math.sin(t*1.7);
      const bodyAngle = Math.atan2(Math.sin(tilt), direction * Math.cos(tilt));
      const room = Math.min(W*.24,
        (direction > 0 ? W*.94-tipX : tipX-W*.06) / Math.abs(Math.cos(bodyAngle)),
        (tilt > 0 ? bottom+12*s-tipY : tipY-top+12*s) / Math.abs(Math.sin(bodyAngle)));
      const scale = Math.max(.01, Math.min(s*.5, (room-24*s)/(1472*(1+lift*.35))));
      if (scene.native) {
        scene.native.drawPencil(ctx, { tip: [tipX, tipY], s: scale, lift, ang: bodyAngle,
          flip: current >= m.through ? 1 : 0 });
      } else lead(ctx, tipX, tipY, scale, lift, current >= m.through, bodyAngle);
    }
    ctx.restore();
    ctx.textAlign='left';ctx.fillStyle='#68533d';ctx.font=`italic ${Math.round(22*s)}px Georgia`;
    const sourceY = H * (reserveCaption ? (V ? .655 : .825) : (V ? .905 : .945));
    path(ctx,[[W*.09,sourceY-31*s],[W*.91,sourceY-31*s]],'#bbab96',s);
    wrapLines(ctx,m.source,W*.82,2).forEach((line,i)=>ctx.fillText(line,W*.09,sourceY+i*24*s));
    const labels=[{x:W*.09,y:H*.074,w:W*.82,h:H*.19},
      {x:left-65*s,y:top-43*s,w:width+65*s,h:height+112*s},
      {x:W*.09,y:sourceY-18*s,w:W*.82,h:42*s}];
    const valid=labels.every(r=>r.x>=0&&r.y>=0&&r.x+r.w<=W&&r.y+r.h<=H);
    window.__VES_LAYOUT_REPORT__={engine:'lemo:dataviz',valid,coverage:'adapter text bounds',issues:[],
      illustrationLabels:labels,subjects:[{x:left,y:top,w:width,h:height}]};
  }});
})();
