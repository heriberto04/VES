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

  function lead(ctx,x,y,scale,lift,emphasis,side){
    ctx.save();ctx.translate(x,y);ctx.scale(side,1);ctx.rotate(-.34);
    ctx.scale(scale,scale);
    ctx.fillStyle=`rgba(72,48,32,${.18-lift*.09})`;
    ctx.beginPath();ctx.ellipse(88,14+lift*21,91,10+lift*7,0,0,2*Math.PI);ctx.fill();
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

  VES.registerStyle('lemo:dataviz',{draw(ctx,W,H,scene,t,p){
    const m=scene.lemo,V=H>W,s=Math.min(W/(V?850:1400),H/670);
    ctx.fillStyle=graphPaper(ctx);ctx.fillRect(0,0,W,H);
    const left=W*(V?.15:.135),right=W*(V?.86:.87);
    const top=H*(V?.32:.31),bottom=H*(V?.614:.716);
    const width=right-left,height=bottom-top;
    const minX=m.points[0][0],maxX=m.points.at(-1)[0], [minY,maxY]=m.range;
    const locate=([x,y])=>[left+(x-minX)/(maxX-minX)*width,bottom-(y-minY)/(maxY-minY)*height];
    ctx.fillStyle=red;ctx.font=`600 ${Math.round(23*s)}px Consolas`;
    ctx.fillText('DATA NOTES  /  FIG. '+String(scene.id).split('-').at(-1),W*.09,H*.095);
    ctx.fillStyle=ink;ctx.font=`bold ${Math.round((V?57:58)*s)}px Georgia`;
    wrapLines(ctx,scene.title,W*.82,2).forEach((line,i)=>ctx.fillText(line,W*.09,H*.159+i*59*s));
    ctx.font=`${Math.round(23*s)}px Consolas`;
    for(let i=0;i<=4;i++){
      const y=top+i*height/4;
      path(ctx,[[left,y],[right,y]],i===4?'#695850':'#c9bdab',i===4?2*s:s);
      ctx.textAlign='right';ctx.fillStyle=ink;
      const value=maxY-i*(maxY-minY)/4;
      ctx.fillText(Number(value.toPrecision(4)),left-10*s,y+7*s);
      const x=left+i*width/4;
      path(ctx,[[x,bottom],[x,bottom+6*s]],ink,1.4*s);
      ctx.textAlign='center';
      ctx.fillText(Number((minX+i*(maxX-minX)/4).toPrecision(4)),x,bottom+31*s);
    }
    path(ctx,[[left,top],[left,bottom]],ink,2*s);
    ctx.textAlign='left';
    ctx.fillText(m.yLabel,left,top-20*s,W*.74);
    ctx.textAlign='center';
    ctx.fillText(m.xLabel,(left+right)/2,bottom+62*s,width);
    const position=m.from+(m.through-m.from)*smooth(p/.69);
    const current=Math.floor(position+1e-8);
    const points=m.points.slice(0,current+1).map(locate);
    if(current<m.through){
      const [x,y]=points.at(-1),[nx,ny]=locate(m.points[current+1]);
      points.push([lerp(x,nx,position-current),lerp(y,ny,position-current)]);
    }
    ctx.lineJoin='round';ctx.lineCap='round';
    path(ctx,points,blue,3.15*s);
    for(let i=0;i<=current;i++){
      const [x,y]=points[i];
      const emphasis=i===m.through;
      const radius=(emphasis?8:5.4)*s;
      ctx.beginPath();ctx.arc(x,y,radius,0,2*Math.PI);
      ctx.fillStyle=emphasis?red:'#dee7e8';ctx.fill();
      ctx.strokeStyle=ink;ctx.lineWidth=1.35*s;ctx.stroke();
    }
    const [x,y]=points.at(-1);
    if(p<.83 && (m.from!==m.through||m.through===0)) lead(ctx,x,y,s*(V?.71:.87),Math.sin(Math.PI*((position-current)||p))*.65,
      current>=m.through,x>(left+right)/2?-1:1);
    if(current===m.through){
      const align=x>left+width*.53?-1:1;
      const above=y>top+54*s;
      const noteY=y+(above?-43:45)*s;
      path(ctx,[[x+align*10*s,y],[x+align*24*s,noteY+7*s],[x+align*56*s,noteY+7*s]],red,1.3*s);
      ctx.fillStyle=red;ctx.font=`italic ${Math.round(29*s)}px Georgia`;
      ctx.textAlign=align<0?'right':'left';
      ctx.fillText(`${m.points[current][0]} → ${m.points[current][1]}`,x+align*58*s,noteY,width*.45);
    }
    ctx.textAlign='left';ctx.fillStyle='#68533d';ctx.font=`italic ${Math.round(22*s)}px Georgia`;
    const sourceY=H*(V?.875:.96);
    path(ctx,[[W*.09,sourceY-31*s],[W*.91,sourceY-31*s]],'#bbab96',s);
    wrapLines(ctx,m.source,W*.82,2).forEach((line,i)=>ctx.fillText(line,W*.09,sourceY+i*24*s));
    const labels=[{x:W*.09,y:H*.074,w:W*.82,h:H*.19},
      {x:left-65*s,y:top-43*s,w:width+65*s,h:height+112*s},
      {x:W*.09,y:sourceY-18*s,w:W*.82,h:42*s}];
    const valid=labels.every(r=>r.x>=0&&r.y>=0&&r.x+r.w<=W&&r.y+r.h<=H);
    window.__VES_LAYOUT_REPORT__={engine:'lemo:dataviz',valid,coverage:'adapter text bounds',issues:[],
      illustrationLabels:labels};
  }});
})();
