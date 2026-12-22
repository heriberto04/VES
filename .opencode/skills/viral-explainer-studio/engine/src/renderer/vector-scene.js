/* Topic-independent, data-driven local Canvas compositions. No code evaluation. */
(function(){
  const VES=window.VES=window.VES||{}, M=VES.math;
  const color=v=>typeof v==='string' && /^#[0-9a-f]{6}$/i.test(v);
  const number=v=>typeof v==='number' && Number.isFinite(v);
  const shapeTypes=new Set(['rect','ellipse','path','text']);
  const commandLengths={M:3,L:3,Q:5,C:7,Z:1};
  const validationCache=new WeakMap();
  const groupCanvas=document.createElement('canvas');
  const groupCtx=groupCanvas.getContext('2d');
  function geometry(layer,orientation){
    return {...(layer.frame||{}),...((layer.variants||{})[orientation]||{})};
  }
  function validate(artwork){
    const issues=[], add=(code,message)=>issues.push({code,severity:'high',component:'visual',message});
    if(!artwork || artwork.version!=='vector-v1' || !color(artwork.background?.top) || !color(artwork.background?.bottom)){
      add('invalid-vector-background','Vector scene requires vector-v1 and two six-digit background colors');return issues;
    }
    const layers=artwork.layers;
    if(!Array.isArray(layers) || layers.length<2 || layers.length>80){
      add('invalid-vector-layers','Vector scene requires two to eighty explicit layers');return issues;
    }
    const ids=new Set(), groups=artwork.groups??{}, groupCounts={}, groupRoles={}, closed=new Set();
    if(typeof groups!=='object'||Array.isArray(groups)||groups===null){
      add('invalid-vector-groups','Groups must be an object of shared motion settings');return issues;
    }
    function validMotion(motion){
      return motion && ['none','float','reveal','travel'].includes(motion.type) &&
        (motion.type!=='float' || ['x','y'].includes(motion.axis) && number(motion.amplitude) &&
          motion.amplitude>=0 && motion.amplitude<=.1 && number(motion.speed) && motion.speed>=0 && motion.speed<=5) &&
        (motion.phase==null || number(motion.phase) && Math.abs(motion.phase)<=100) &&
        (motion.type!=='travel' || ['x','y'].includes(motion.axis) &&
         [motion.from,motion.to].every(v=>number(v)&&Math.abs(v)<=.75) &&
         [motion.start,motion.end].every(v=>number(v)&&v>=0&&v<=1) && motion.start<motion.end);
    }
    for(const [id,group] of Object.entries(groups)){
      if(!id.trim()||!group||typeof group!=='object'||Array.isArray(group)||
         !validMotion(group.motion||{type:'none'})||!['none','reveal'].includes(group.entrance||'none')||
         group.motion?.type==='reveal')
        add('invalid-vector-group','Group needs a valid shared float or none motion and entrance');
    }
    let priorGroup=null;
    if(!layers.some(l=>l?.role==='focal')) add('missing-vector-focus','Vector scene requires a focal element');
    for(const layer of layers){
      if(!layer || typeof layer!=='object'){add('invalid-vector-layer','Layer must be an object');continue;}
      if(typeof layer.id!=='string' || !layer.id.trim() || ids.has(layer.id)) add('invalid-vector-id','Layer IDs must be unique nonempty strings');
      ids.add(layer.id);
      if(!['background','focal'].includes(layer.role) || !shapeTypes.has(layer.shape) ||
          typeof layer.semantic!=='string' || !layer.semantic.trim())
        add('invalid-vector-layer','Each layer requires a valid role, shape, and semantic description');
      if(!color(layer.fill) && !color(layer.stroke)) add('invalid-vector-color','Layer needs a six-digit fill or stroke');
      if(layer.fill!=null && !color(layer.fill) || layer.stroke!=null && !color(layer.stroke))
        add('invalid-vector-color','Only six-digit hexadecimal colors are supported');
      if(layer.highlight!=null && (!color(layer.highlight) || !color(layer.fill) || layer.shape==='text'))
        add('invalid-vector-highlight','Material highlight requires a filled shape and a six-digit color');
      if(layer.opacity!=null && (!number(layer.opacity) || layer.opacity<0 || layer.opacity>1))
        add('invalid-vector-opacity','Layer opacity must be between zero and one');
      if(layer.strokeWidth!=null && (!number(layer.strokeWidth) || layer.strokeWidth<0 || layer.strokeWidth>.05))
        add('invalid-vector-stroke','Stroke width must be between zero and 0.05 of the smaller frame dimension');
      const groupId=layer.group??null;
      if(priorGroup && priorGroup!==groupId) closed.add(priorGroup);
      if(groupId!==null){
        if(typeof groupId!=='string'||!Object.hasOwn(groups,groupId)||closed.has(groupId)||layer.motion!=null)
          add('invalid-vector-group','Grouped layers must be consecutive, reference a group and not define individual motion');
        groupCounts[groupId]=(groupCounts[groupId]||0)+1;
        if(groupRoles[groupId] && groupRoles[groupId]!==layer.role)
          add('invalid-vector-group','A group cannot mix background and focal layers');
        groupRoles[groupId]=layer.role;
      }
      priorGroup=groupId;
      const motion=(groupId!==null?groups[groupId]?.motion:layer.motion)||{type:'none'};
      if(!validMotion(motion))
        add('invalid-vector-motion','Unsupported motion or invalid float parameters');
      for(const orientation of ['portrait','landscape']){
        const f=geometry(layer,orientation), amp=motion.type==='float' && number(motion.amplitude)?motion.amplitude:0;
        const lo=motion.type==='travel'?Math.min(motion.from,motion.to):-amp;
        const hi=motion.type==='travel'?Math.max(motion.from,motion.to):amp;
        const margin=layer.role==='focal' && layer.stroke?(layer.strokeWidth??.003)/2:0;
        if(![f.x,f.y,f.w,f.h].every(number) || f.w<=0 || f.h<=0 ||
            f.x+(motion.axis==='x'?lo:0)-margin<0 || f.y+(motion.axis==='y'?lo:0)-margin<0 ||
            f.x+f.w+(motion.axis==='x'?hi:0)+margin>1 || f.y+f.h+(motion.axis==='y'?hi:0)+margin>1)
          add('vector-bounds',`${layer.id||'Layer'} exceeds its ${orientation} safe region during motion`);
      }
      if(layer.shape==='path'){
        if(!Array.isArray(layer.commands) || !layer.commands.length || layer.commands.length>80 ||
          layer.commands[0]?.[0]!=='M' || layer.commands.some(c=>!Array.isArray(c) ||
            !Object.hasOwn(commandLengths,c[0]) || c.length!==commandLengths[c[0]] ||
            c.slice(1).some(v=>!number(v)||v<0||v>1)))
          add('invalid-vector-path','Path commands must be normalized M, L, Q, C or Z');
      }
      if(layer.shape==='text' && (typeof layer.text!=='string' || !layer.text.trim() || layer.text.length>80))
        add('invalid-vector-text','Text layers require one to eighty characters');
    }
    for(const id of Object.keys(groups))
      if((groupCounts[id]||0)<2) add('invalid-vector-group','Each declared group needs at least two consecutive layers');
    return issues;
  }
  function draw(ctx,W,H,focus,artwork,t,p,scene={}){
    const issues=validationCache.get(artwork)||validate(artwork);
    if(issues.length) throw new Error(`Invalid vector scene: ${issues[0].message}`);
    validationCache.set(artwork,issues);
    const bg=ctx.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,artwork.background.top);bg.addColorStop(1,artwork.background.bottom);
    ctx.save();ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    const orientation=H>W?'portrait':'landscape';
    function drawLayer(ctx,layer,motion){
      const area=layer.role==='background'?{x:0,y:0,w:W,h:H}:focus;
      const f=geometry(layer,orientation);
      const shift=motion.type==='float'?motion.amplitude*Math.sin(t*motion.speed+(motion.phase||0)):
        motion.type==='travel'?M.lerp(motion.from,motion.to,M.easeInOut(M.clamp((p-motion.start)/(motion.end-motion.start)))):0;
      const x=area.x+(f.x+(motion.axis==='x'?shift:0))*area.w;
      const y=area.y+(f.y+(motion.axis==='y'?shift:0))*area.h;
      const w=f.w*area.w,h=f.h*area.h;
      ctx.save();ctx.globalAlpha=(layer.opacity??1)*(motion.type==='reveal'?M.easeOut(M.clamp(p*4)):1);
      if(layer.role==='focal' && String(scene.camera?.type||'').includes('push')){
        const zoom=.87+.13*M.easeInOut(p),fx=focus.x+focus.w/2,fy=focus.y+focus.h/2;
        ctx.translate(fx,fy);ctx.scale(zoom,zoom);ctx.translate(-fx,-fy);
      }
      if(layer.highlight){
        const material=ctx.createLinearGradient(x,y,x+w*.7,y+h);
        material.addColorStop(0,layer.highlight);material.addColorStop(1,layer.fill);
        ctx.fillStyle=material;
      }else if(layer.fill)ctx.fillStyle=layer.fill;
      if(layer.stroke)ctx.strokeStyle=layer.stroke;
      ctx.lineWidth=Math.max(1,(layer.strokeWidth??.003)*Math.min(area.w,area.h));
      ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
      if(layer.shape==='ellipse')ctx.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2);
      else if(layer.shape==='rect')M.roundRect(ctx,x,y,w,h,Math.min(w,h)*.12);
      else if(layer.shape==='path'){
        for(const [cmd,...v] of layer.commands){
          if(cmd==='M')ctx.moveTo(x+v[0]*w,y+v[1]*h);
          else if(cmd==='L')ctx.lineTo(x+v[0]*w,y+v[1]*h);
          else if(cmd==='Q')ctx.quadraticCurveTo(x+v[0]*w,y+v[1]*h,x+v[2]*w,y+v[3]*h);
          else if(cmd==='C')ctx.bezierCurveTo(x+v[0]*w,y+v[1]*h,x+v[2]*w,y+v[3]*h,x+v[4]*w,y+v[5]*h);
          else if(cmd==='Z')ctx.closePath();
        }
      }else if(layer.shape==='text'){
        let size=Math.max(1,h*.62);ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.font=`700 ${size}px "Segoe UI", Arial`;
        if(ctx.measureText(layer.text).width>w*.92){
          size*=w*.92/ctx.measureText(layer.text).width;ctx.font=`700 ${size}px "Segoe UI", Arial`;
        }
        if(layer.stroke)ctx.strokeText(layer.text,x+w/2,y+h/2);
        if(layer.fill)ctx.fillText(layer.text,x+w/2,y+h/2);
      }
      if(layer.shape!=='text'){
        if(layer.fill)ctx.fill();
        if(layer.stroke)ctx.stroke();
      }
      ctx.restore();
    }
    for(let i=0;i<artwork.layers.length;){
      const layer=artwork.layers[i];
      if(!layer.group){
        drawLayer(ctx,layer,layer.motion||{type:'none'});i++;continue;
      }
      const group=artwork.groups[layer.group],id=layer.group;
      const opacity=group.entrance==='reveal'?M.easeOut(M.clamp(p*4)):1;
      if(opacity<1){
        if(groupCanvas.width!==W||groupCanvas.height!==H){groupCanvas.width=W;groupCanvas.height=H;}
        groupCtx.clearRect(0,0,W,H);
      }
      while(i<artwork.layers.length && artwork.layers[i].group===id){
        drawLayer(opacity<1?groupCtx:ctx,artwork.layers[i],group.motion||{type:'none'});i++;
      }
      if(opacity<1){
        ctx.save();ctx.globalAlpha=opacity;ctx.drawImage(groupCanvas,0,0);ctx.restore();
      }
    }
    ctx.restore();
  }
  VES.vectorScene={validate,draw,geometry};
})();
