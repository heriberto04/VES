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
    /* frame on the seated assembly; the lifted part may rise toward the
       step number but never off the page */
    const bounds=parts.flatMap(part=>points(part,0)).map(projected);
    const xs=bounds.map(([x])=>x),ys=bounds.map(([,y])=>y);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const centreY=h*(w>h?.58:.58);
    const unit=Math.min(w*.84/(maxX-minX),h*(w>h?.62:.6)/(maxY-minY),
      (centreY-h*(w>h?.07:.13))/((maxY-minY)/2+active.travel));
    const project=point=>{
      const [x,y]=projected(point);
      return [w*.5+(x-(minX+maxX)/2)*unit,centreY+(y-(minY+maxY)/2)*unit];
    };
    const join=smooth((progress-.23)/.45);
    const lift=(1-join)*active.travel;
    ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle=ink;ctx.lineWidth=Math.max(1.2,u*.0023);
    ctx.lineJoin='round';
    /* contact shadow under the assembly's footprint */
    const groundY=Math.min(...parts.map(part=>part.at[1]));
    const foot=parts.filter(part=>Math.abs(part.at[1]-groundY)<.025)
      .flatMap(part=>points(part,0).slice(0,4).map(project));
    if(foot.length){
      const fx0=Math.min(...foot.map(p=>p[0])),fx1=Math.max(...foot.map(p=>p[0]));
      const fy1=Math.max(...foot.map(p=>p[1]));
      ctx.save();ctx.fillStyle='rgba(37,35,31,.14)';
      ctx.beginPath();
      ctx.ellipse((fx0+fx1)/2,fy1+u*.002,(fx1-fx0)*.52,u*.024,0,0,Math.PI*2);
      ctx.fill();ctx.restore();
    }
    /* guide lines run from the active part's lifted bottom corners down
       to the exact corners where it seats */
    if(join<1){
      const corners=points(active,0).slice(0,4);
      ctx.setLineDash([u*.009,u*.006]);
      for(const corner of corners){
        const lifted=[corner[0],corner[1]+lift,corner[2]];
        ctx.beginPath();
        ctx.moveTo(...project(lifted));ctx.lineTo(...project(corner));ctx.stroke();
      }
      ctx.setLineDash([]);
      const [x,y]=project([active.at[0]+active.size[0]/2,active.at[1],
        active.at[2]+active.size[2]/2]);
      const ax=x+u*.045,ay=y-u*.01;
      ctx.beginPath();ctx.moveTo(ax-u*.016,ay-u*.024);ctx.lineTo(ax,ay);ctx.lineTo(ax+u*.016,ay-u*.024);ctx.stroke();
    }
    /* face-level painter sort for the (+x,+z,above) camera: a leg top
       must not paint over the slab face that occludes it */
    const faces=[];
    for(const part of parts){
      const nodes=points(part,part.added?lift:0);
      const color=part.added&&progress<.78?fresh:fitted;
      /* group by part: low parts first, then back-to-front, so a leg
         top never paints over the slab that seats on it */
      const group=part.at[1]*10+part.at[0]+part.at[2];
      for(const [index,ids] of [[1,2,6,5],[2,3,7,6],[4,5,6,7]].entries()){
        const depth=ids.reduce((sum,k)=>sum+nodes[k][0]+nodes[k][1]+nodes[k][2],0)/4;
        faces.push({group,depth,ids,nodes,color:color[index]});
      }
    }
    faces.sort((a,b)=>a.group-b.group||a.depth-b.depth);
    for(const face of faces)
      polygon(ctx,face.ids.map(k=>face.nodes[k]),project,face.color);
    ctx.fillStyle=ink;
    ctx.font=`800 ${u*.127}px sans-serif`;
    ctx.fillText(String(step),w*.075,h*.177);
    /* parts callout box aligned with the step number's cap height,
       quantity centred inside it */
    const boxW=Math.min(w*.19,u*.24),boxX=w*.925-boxW,boxY=h*.177-u*.127,boxH=u*.127;
    ctx.strokeRect(boxX,boxY,boxW,boxH);
    ctx.font=`650 ${u*.041}px sans-serif`;
    ctx.textAlign='center';
    ctx.fillText(`1 ×`,boxX+boxW/2,boxY+boxH*.63,boxW*.8);
    ctx.textAlign='left';
  }});
})();
