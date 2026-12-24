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
    const u=Math.min(w,h);
    const step=scene.lemo?.step ?? 1;
    /* authored parts are 3D boxes; anything else falls back to a default
       flat-pack stack instead of crashing to a black page */
    const valid=Array.isArray(scene.lemo?.parts)&&scene.lemo.parts.length&&
      scene.lemo.parts.every(p=>Array.isArray(p.at)&&p.at.length===3&&Array.isArray(p.size)&&p.size.length===3);
    const parts=valid?scene.lemo.parts:[
      {at:[0,0,0],size:[2.6,.18,1.5]},{at:[-1.15,.18,-.6],size:[.16,1.1,.16]},
      {at:[1.15,.18,-.6],size:[.16,1.1,.16]},{at:[-1.15,.18,.6],size:[.16,1.1,.16]},
      {at:[1.15,.18,.6],size:[.16,1.1,.16]},
      {at:[0,1.28,0],size:[2.6,.18,1.5],added:true,travel:.9}];
    parts.forEach(p=>{ if(!Number.isFinite(p.travel)) p.travel=.9; });
    const active=parts.find(item=>item.added)||parts[parts.length-1];
    /* progress guard: null/NaN used to poison join/lift with NaN */
    const bp=Number.isFinite(progress)
      ? Math.max(0,Math.min(1,progress))
      : Math.max(0,Math.min(1,(Number.isFinite(t)?t:0)/
          Math.max(1,scene.durationSec||5)));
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
    /* join spread across the beat: starts at the part's cue (default
       .12) and seats at bp=.85 (was .23-.68, then only the ring moved) */
    const joinStart=Number.isFinite(active.cueAt)
      ? Math.max(0,Math.min(.6,active.cueAt)) : .12;
    const join=smooth((bp-joinStart)/Math.max(.25,.85-joinStart));
    const lift=(1-join)*active.travel;
    ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle=ink;ctx.lineWidth=Math.max(1.2,u*.0023);
    ctx.lineJoin='round';
    /* no cast shadows on the printed page */
    /* guide lines run from the active part's lifted bottom corners down
       to the exact corners where it seats */
    if(join<1){
      const corners=points(active,0).slice(0,4);
      ctx.setLineDash([u*.009,u*.006]);
      ctx.lineDashOffset=-t*u*.03; /* guides flow toward the seat */
      for(const corner of corners){
        const lifted=[corner[0],corner[1]+lift,corner[2]];
        ctx.beginPath();
        ctx.moveTo(...project(lifted));ctx.lineTo(...project(corner));ctx.stroke();
      }
      ctx.setLineDash([]);
      const [x,y]=project([active.at[0]+active.size[0]/2,active.at[1],
        active.at[2]+active.size[2]/2]);
      const ax=x+u*.045,ay=y-u*.01+Math.sin(t*3.2)*u*.006; /* arrow bobs */
      ctx.beginPath();ctx.moveTo(ax-u*.016,ay-u*.024);ctx.lineTo(ax,ay);ctx.lineTo(ax+u*.016,ay-u*.024);ctx.stroke();
    }
    /* face-level painter sort for the (+x,+z,above) camera: a leg top
       must not paint over the slab face that occludes it */
    const faces=[];
    for(const part of parts){
      const nodes=points(part,part.added?lift:0);
      /* yellow fades to fitted grey over bp .85-.97 instead of snapping */
      const fade=part.added?smooth((bp-.85)/.12):1;
      const color=part.added?fresh.map((c,k)=>{
        const a=parseInt(c.slice(1),16),b=parseInt(fitted[k].slice(1),16);
        const mix=sh=>Math.round(((a>>sh)&255)*(1-fade)+((b>>sh)&255)*fade);
        return `rgb(${mix(16)},${mix(8)},${mix(0)})`;
      }):fitted;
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
    /* words are only numbers and counts: no progress furniture */
    /* parts callout box aligned with the step number's cap height,
       quantity centred inside it */
    const boxW=Math.min(w*.19,u*.24),boxX=w*.925-boxW,boxY=h*.177-u*.127,boxH=u*.127;
    ctx.strokeRect(boxX,boxY,boxW,boxH);
    ctx.font=`650 ${u*.041}px sans-serif`;
    ctx.textAlign='center';
    ctx.fillText(`1 ×`,boxX+boxW*.72,boxY+boxH*.63,boxW*.5);
    /* mini glyph of the new part inside the parts box */
    ctx.save(); ctx.fillStyle='#f1c13b';
    ctx.beginPath();
    const gx=boxX+boxW*.3, gy=boxY+boxH*.52, gw=boxW*.3, gh=boxH*.16;
    ctx.moveTo(gx-gw/2,gy); ctx.lineTo(gx,gy-gh); ctx.lineTo(gx+gw/2,gy);
    ctx.lineTo(gx,gy+gh); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.textAlign='left';
    /* continuous motion: callout ring pulsing around the fitted part */
    ctx.save();
    const [ringX, ringY] = project([active.at[0], active.at[1] + active.size[1] / 2, active.at[2]]);
    ctx.strokeStyle = 'rgba(221,176,45,.85)'; ctx.lineWidth = Math.max(1.5, u * .004);
    ctx.setLineDash([u * .02, u * .014]); ctx.lineDashOffset = -t * u * .05;
    ctx.beginPath();
    ctx.arc(ringX, ringY, u * .17 * (1 + .05 * Math.sin(t * 2.6)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }});
})();
