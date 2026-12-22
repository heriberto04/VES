/* One orthographic drawing projection. Yellow marks only the part being fitted. */
(() => {
  const paper='#f4f1ea',ink='#25231f';
  const fitted=['#e9e5dc','#d9d4c9','#fffdfa'],fresh=['#f1c13b','#ddb02d','#f8d96e'];
  const {smooth}=VES.math;
  function points(part,lift){
    const [x,y,z]=part.at, [w,h,d]=part.size;
    return [[x-w/2,y+lift,z-d/2],[x+w/2,y+lift,z-d/2],[x+w/2,y+lift,z+d/2],[x-w/2,y+lift,z+d/2],
      [x-w/2,y+h+lift,z-d/2],[x+w/2,y+h+lift,z-d/2],[x+w/2,y+h+lift,z+d/2],[x-w/2,y+h+lift,z+d/2]];
  }
  function polygon(ctx,vertices,project,color){
    ctx.beginPath();
    for(const vertex of vertices)ctx.lineTo(...project(vertex));
    ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.stroke();
  }
  VES.registerStyle('lemo:instruction-manual',{draw(ctx,w,h,scene,t,progress){
    const {step,parts}=scene.lemo,u=Math.min(w,h);
    const active=parts.find(item=>item.added);
    const projected=([x,y,z])=>[(x-z)*Math.sqrt(3)/2,(x+z)/2-y];
    const bounds=[...parts.flatMap(part=>points(part,0)),...points(active,active.travel)].map(projected);
    const xs=bounds.map(([x])=>x),ys=bounds.map(([,y])=>y);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const unit=Math.min(w*.76/(maxX-minX),h*.40/(maxY-minY),u*.10);
    const project=point=>{
      const [x,y]=projected(point);
      return [w*.51+(x-(minX+maxX)/2)*unit,h*.46+(y-(minY+maxY)/2)*unit];
    };
    const join=smooth((progress-.23)/.45);
    const lift=(1-join)*active.travel;
    ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle=ink;ctx.lineWidth=Math.max(1.2,u*.0023);
    ctx.lineJoin='round';
    const [ax,ay,az]=active.at;
    const guideStart=project([ax,ay+active.travel,az]),guideEnd=project([ax,ay,az]);
    if(join<1){
      ctx.beginPath();
      ctx.setLineDash([u*.009,u*.006]);
      ctx.moveTo(...guideStart);ctx.lineTo(...guideEnd);ctx.stroke();ctx.setLineDash([]);
      const [x,y]=guideEnd;
      ctx.beginPath();ctx.moveTo(x-u*.014,y-u*.018);ctx.lineTo(x,y);ctx.lineTo(x+u*.014,y-u*.018);ctx.stroke();
    }
    const layers=[];
    for(const part of parts){
      const nodes=points(part,part.added?lift:0);
      const color=part.added&&progress<.78?fresh:fitted;
      const depth=Math.max(...nodes.map(([x,y,z])=>x+y+z));
      layers.push({depth,nodes,color});
    }
    layers.sort((a,b)=>a.depth-b.depth);
    for(const {nodes,color} of layers){
      for(const [index,ids] of [[1,2,6,5],[2,3,7,6],[4,5,6,7]].entries()){
        polygon(ctx,ids.map(k=>nodes[k]),project,color[index]);
      }
    }
    ctx.fillStyle=ink;
    ctx.font=`800 ${u*.127}px sans-serif`;
    ctx.fillText(String(step),w*.075,h*.177);
    ctx.strokeRect(w*.726,h*.082,w*.19,u*.091);
    ctx.font=`650 ${u*.041}px sans-serif`;
    ctx.fillText(`1 ×`,w*.771,h*.082+u*.063,w*.12);
  }});
})();
