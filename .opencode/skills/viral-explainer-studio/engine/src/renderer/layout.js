(function(){
  const VES=window.VES=window.VES||{};
  const cache=new WeakMap();
  const rect=(x,y,w,h,W,H)=>({x:x*W,y:y*H,w:w*W,h:h*H});
  function overlaps(a,b){
    return a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y;
  }
  function contrast(a,b){
    function luminance(color){
      const m=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color||''));
      if(!m) return null;
      let h=m[1]; if(h.length===3) h=h.split('').map(c=>c+c).join('');
      const rgb=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)
        .map(c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4));
      return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
    }
    const x=luminance(a),y=luminance(b);
    return x==null||y==null?null:(Math.max(x,y)+.05)/(Math.min(x,y)+.05);
  }
  function wrap(ctx,text,width){
    const words=String(text||'').trim().split(/\s+/).filter(Boolean), lines=[];
    let line='';
    for(const word of words){
      const next=line?`${line} ${word}`:word;
      if(line && ctx.measureText(next).width>width){ lines.push(line); line=word; }
      else line=next;
    }
    if(line) lines.push(line);
    return lines;
  }
  function measureText(ctx,text,box,options={}){
    const family=options.family||'"Segoe UI", Arial, sans-serif';
    const weight=options.weight||700;
    const min=options.minSize||24, max=options.maxSize||min;
    let size=max, lines=[], lineHeight=0, fits=false, tooWide=false;
    for(;size>=min;size--){
      ctx.font=`${weight} ${size}px ${family}`;
      lines=wrap(ctx,text,box.w);
      lineHeight=size*(options.leading||1.13);
      tooWide=lines.some(line=>ctx.measureText(line).width>box.w+0.01);
      fits=!tooWide && lines.length*lineHeight<=box.h;
      if(fits) break;
    }
    size=Math.max(min,size);
    return {text:String(text||''),lines,size,lineHeight,weight,family,fits,tooWide,
      height:lines.length*lineHeight};
  }
  function flowFontSize(ctx,box,values){
    const extent=Math.min(box.w,box.h), min=Math.max(13,Math.floor(extent*.045));
    let size=Math.max(min,Math.floor(extent*.065));
    const limit=box.h>box.w?box.w*.61:box.w*.204;
    for(;size>min;size--){
      ctx.font=`650 ${size}px "Segoe UI", Arial`;
      if(values.every(label=>ctx.measureText(String(label)).width<=limit)) break;
    }
    return size;
  }
  function visualWordFont(ctx,box,word,kinetic){
    const family=kinetic?'"Arial Black", Arial':'"Segoe UI", Arial';
    const min=Math.max(13,Math.floor(Math.min(box.w,box.h)*.09));
    let size=Math.max(min,Math.floor(kinetic?Math.min(box.h*.60,box.w*.23):Math.min(box.h*.32,box.w*.16)));
    for(;size>min;size--){
      ctx.font=`800 ${size}px ${family}`;
      if(ctx.measureText(word).width<=box.w*.84) break;
    }
    return {size,family};
  }
  function validate(regions,W,H,measurements,options={}){
    const issues=[], entries=Object.entries(regions);
    for(const [name,r] of entries){
      if(![r.x,r.y,r.w,r.h].every(Number.isFinite) || r.w<=0 || r.h<=0 ||
         r.x<0 || r.y<0 || r.x+r.w>W+0.01 || r.y+r.h>H+0.01)
        issues.push({code:'bounds',severity:'critical',component:name,message:`${name} is outside the canvas`});
    }
    for(let i=0;i<entries.length;i++) for(let j=i+1;j<entries.length;j++){
      const [a,ar]=entries[i], [b,br]=entries[j];
      const pair=[a,b].sort().join(':');
      if(!(options.allowedOverlaps||[]).includes(pair) && overlaps(ar,br))
        issues.push({code:'collision',severity:'critical',component:`${a}/${b}`,message:`${a} overlaps ${b}`});
    }
    for(const [name,m] of Object.entries(measurements||{}))
      if(m.text && !m.fits) issues.push({code:'text-overflow',severity:'critical',component:name,
        message:`${name} does not fit at the minimum readable font size`});
    return issues;
  }
  function plan(ctx,scene,W,H,burnSubtitles){
    const portrait=H>W, source=window.__SCENE__||scene;
    const key=`${W}x${H}:${!!burnSubtitles}`;
    const old=cache.get(source);
    if(old && old.key===key) return old.plan;
    const style=String(scene.visualStyle||scene.stylePreset||scene.style?.name||'').toLowerCase();
    const art=style==='premium-infographic'?'dataviz':style==='modern-motion'?'infographic':
      style==='editorial-cutout'?'character':style.includes('infographic')?'infographic':style.includes('visualization')?'dataviz':
      style.includes('geographic')?'geographic':style.includes('kinetic')?'kinetic':
      style.includes('character')?'character':'cinematic';
    const requested=scene.composition?.layout;
    const validLayouts=portrait?['portrait-stack']:['split-left','split-right'];
    const layout=requested && validLayouts.includes(requested)?requested:`${art}-${portrait?'portrait':'landscape'}`;
    let regions;
    if(requested && validLayouts.includes(requested) && portrait){
      regions={eyebrow:rect(.09,.045,.82,.025,W,H),headline:rect(.09,.08,.82,.16,W,H),visual:rect(.10,.26,.80,.27,W,H),
        support:rect(.09,.55,.82,.09,W,H),subtitle:rect(.08,.67,.84,.15,W,H)};
    } else if(requested && validLayouts.includes(requested)) {
      const left=layout==='split-right'?.53:.07, right=layout==='split-right'?.07:.52;
      regions={eyebrow:rect(left,.07,.40,.03,W,H),headline:rect(left,.12,.40,.27,W,H),support:rect(left,.44,.40,.21,W,H),
        visual:rect(right,.12,.41,.60,W,H),subtitle:rect(.08,.75,.84,.17,W,H)};
    } else if(portrait){
      const presets={
        cinematic:{eyebrow:[.08,.045,.84,.025],visual:[.08,.09,.84,.33],headline:[.09,.445,.82,.11],support:[.09,.575,.82,.07]},
        infographic:{eyebrow:[.09,.045,.82,.025],headline:[.09,.08,.82,.13],visual:[.08,.235,.84,.31],support:[.09,.565,.82,.075]},
        dataviz:{eyebrow:[.09,.045,.82,.025],headline:[.09,.08,.82,.105],support:[.09,.195,.82,.055],visual:[.08,.275,.84,.34]},
        geographic:{eyebrow:[.09,.045,.82,.025],headline:[.09,.08,.82,.11],visual:[.04,.21,.92,.33],support:[.09,.56,.82,.075]},
        kinetic:{eyebrow:[.09,.045,.82,.025],headline:[.09,.09,.82,.19],visual:[.07,.31,.86,.22],support:[.09,.555,.82,.08]},
        character:{eyebrow:[.09,.045,.82,.025],headline:[.09,.08,.82,.12],visual:[.05,.22,.9,.32],support:[.09,.56,.82,.075]}
      };
      regions=Object.fromEntries(Object.entries(presets[art]).map(([name,r])=>[name,rect(...r,W,H)]));
      regions.subtitle=rect(.08,.67,.84,.15,W,H);
    } else {
      const presets={
        cinematic:{eyebrow:[.06,.08,.36,.03],headline:[.06,.30,.37,.22],support:[.06,.56,.37,.12],visual:[.47,.09,.47,.60]},
        infographic:{eyebrow:[.07,.055,.86,.03],headline:[.07,.10,.86,.14],visual:[.07,.27,.86,.35],support:[.07,.65,.86,.07]},
        dataviz:{eyebrow:[.07,.075,.31,.03],headline:[.07,.13,.31,.22],support:[.07,.40,.31,.19],visual:[.41,.10,.52,.60]},
        geographic:{eyebrow:[.06,.075,.26,.03],headline:[.06,.14,.26,.21],support:[.06,.39,.26,.21],visual:[.35,.09,.59,.61]},
        kinetic:{eyebrow:[.08,.06,.84,.03],headline:[.08,.11,.84,.19],visual:[.08,.32,.84,.27],support:[.08,.63,.84,.08]},
        character:{eyebrow:[.55,.08,.38,.03],headline:[.55,.15,.38,.23],support:[.55,.42,.38,.19],visual:[.06,.10,.44,.60]}
      };
      regions=Object.fromEntries(Object.entries(presets[art]).map(([name,r])=>[name,rect(...r,W,H)]));
      regions.subtitle=rect(.08,.75,.84,.17,W,H);
    }
    const variant=Number(scene.composition?.variant||1);
    if(!requested && art==='kinetic' && variant===2){
      if(portrait){
        regions.visual=rect(.09,.10,.82,.24,W,H); regions.headline=rect(.09,.39,.82,.14,W,H);
        regions.support=rect(.09,.56,.82,.075,W,H);
      }else{
        regions.eyebrow=rect(.57,.08,.35,.03,W,H);regions.visual=rect(.07,.12,.46,.54,W,H);
        regions.headline=rect(.57,.16,.35,.22,W,H);regions.support=rect(.57,.44,.35,.19,W,H);
      }
    }else if(!requested && art==='kinetic' && variant===3 && !portrait){
      regions.eyebrow=rect(.07,.07,.40,.03,W,H);regions.headline=rect(.07,.13,.40,.23,W,H);
      regions.support=rect(.07,.43,.40,.18,W,H);regions.visual=rect(.54,.20,.39,.47,W,H);
    }else if(!requested && art==='character' && variant===2){
      if(portrait){
        regions.visual=rect(.05,.09,.9,.32,W,H);regions.headline=rect(.09,.43,.82,.11,W,H);
      }else{
        regions.eyebrow=rect(.07,.08,.38,.03,W,H);regions.headline=rect(.07,.15,.38,.23,W,H);
        regions.support=rect(.07,.42,.38,.19,W,H);regions.visual=rect(.5,.10,.44,.60,W,H);
      }
    }else if(!requested && art==='character' && variant===3 && portrait){
      regions.headline=rect(.09,.08,.82,.10,W,H);regions.support=rect(.09,.19,.82,.065,W,H);
      regions.visual=rect(.05,.275,.9,.32,W,H);
    }
    // In full-bleed scenes the artwork background deliberately covers the
    // entire frame. This region describes the protected focal-object area,
    // not the bounds of every background shape.
    const fullBleed=scene.composition?.visualMode==='full-bleed' &&
      ['water-cycle','seed-starting','flow','chart','vector-scene','solar-energy','illustration-plate'].includes(scene.graphic);
    if(fullBleed){
      regions=portrait?
        {eyebrow:rect(.07,.035,.86,.025,W,H),headline:rect(.07,.075,.86,.13,W,H),
         visual:rect(.05,.225,.90,.405,W,H),support:rect(.07,.635,.86,.025,W,H),subtitle:rect(.08,.67,.84,.15,W,H)}:
        {eyebrow:rect(.055,.055,.39,.03,W,H),headline:rect(.055,.12,.39,.22,W,H),
         support:rect(.055,.38,.39,.19,W,H),visual:rect(.50,.12,.45,.57,W,H),subtitle:rect(.08,.75,.84,.17,W,H)};
    }
    if(scene.graphic==='solar-energy' && !portrait && ['modern-motion','editorial-cutout'].includes(style)){
      regions.visual=rect(.06,.14,.47,.57,W,H);
      regions.headline=rect(.57,.19,.37,.22,W,H);
      regions.support=rect(.57,.43,.36,.15,W,H);
      regions.eyebrow=rect(.57,.12,.37,.03,W,H);
    }
    if(scene.graphic==='illustration-plate' && fullBleed){
      if(portrait){
        regions.visual=rect(.045,.193,.91,.448,W,H);
        regions.headline=rect(.067,.064,.86,.122,W,H);
        regions.support=rect(.065,.648,.87,.016,W,H);
      } else {
        const reverse=scene.illustration?.side==='left';
        const titleX=reverse?.628:.052;
        regions.eyebrow=rect(titleX,.068,.319,.03,W,H);
        regions.headline=rect(titleX,.132,.319,.242,W,H);
        regions.support=rect(titleX,.403,.319,.157,W,H);
        regions.visual=rect(reverse?.033:.387,.104,.58,.63,W,H);
      }
    }
    const headline=scene.title||scene.heading||scene.onScreenText?.[0]||'';
    const support=scene.subtitle||scene.tagline||scene.onScreenText?.[1]||'';
    const family=art==='cinematic'?'Georgia, serif':art==='dataviz'?'"Consolas", monospace':
      art==='kinetic'?'"Arial Black", Arial, sans-serif':'"Segoe UI", Arial, sans-serif';
    const measurements={
      eyebrow:measureText(ctx,scene.eyebrow||'',regions.eyebrow,{minSize:Math.round(H*(portrait?.014:.019)),
        maxSize:Math.round(H*(portrait?.017:.023)),weight:700,leading:1.0}),
      headline:measureText(ctx,headline,regions.headline,{minSize:Math.round(H*(portrait?.027:.033)),
        maxSize:Math.round(H*(portrait?.052:.074)),weight:art==='cinematic'?700:750,leading:1.12,family}),
      support:measureText(ctx,support,regions.support,{minSize:Math.round(H*(portrait?.020:.025)),
        maxSize:Math.round(H*(portrait?.026:.034)),weight:450,leading:1.25})
    };
    const issues=validate(regions,W,H,measurements);
    if(requested && !validLayouts.includes(requested))
      issues.push({code:'unsupported-layout',severity:'high',component:'composition',
        message:`Layout ${requested} is incompatible with this orientation`});
    if(scene.composition?.visualMode==='full-bleed' && !fullBleed)
      issues.push({code:'unsupported-full-bleed',severity:'high',component:'visual',
        message:'Full-bleed rendering is not implemented for this graphic'});
    if(!headline) issues.push({code:'missing-headline',severity:'high',component:'headline',message:'Headline is empty'});
    const palette=scene.palette||scene.style?.palette||[], ratios=[contrast(palette[4],palette[0]),contrast(palette[4],palette[1])];
    if(ratios.some(x=>x==null||x<4.5))
      issues.push({code:'contrast',severity:'high',component:'headline',message:'Text contrast is unknown or below 4.5:1 against the background'});
    if(fullBleed && ['water-cycle','seed-starting','vector-scene'].includes(scene.graphic)){
      const actual=scene.graphic==='water-cycle'?['#0d2b46','#28617a']:
        scene.graphic==='seed-starting'?['#102e2b','#3f7a61']:
        [scene.artwork?.background?.top,scene.artwork?.background?.bottom];
      if(actual.some(c=>{const ratio=contrast(palette[4],c);return ratio==null||ratio<4.5;}))
        issues.push({code:'backdrop-contrast',severity:'high',component:'headline',message:'Headline contrast is insufficient against the actual full-frame backdrop'});
    }
    const kind=scene.graphic||'word', supported=['orbit','chart','flow','map','character','word','water-cycle','seed-starting','vector-scene','solar-energy','landscape','illustration-plate'];
    if(!supported.includes(kind))
      issues.push({code:'unsupported-graphic',severity:'high',component:'visual',message:`Unsupported graphic: ${kind}`});
    if(kind==='chart' && (!Array.isArray(scene.data)||!scene.data.length||scene.data.length>4 ||
      scene.data.some(d=>!d||d.value==null||d.value===''||!Number.isFinite(Number(d.value))||Number(d.value)<0||!String(d.label||'').trim())))
      issues.push({code:'invalid-data',severity:'high',component:'visual',message:'Chart requires one to four labeled, non-negative numeric values'});
    if(kind==='flow' && (!Array.isArray(scene.visualElements)||!scene.visualElements.length||scene.visualElements.length>3||
      scene.visualElements.some(s=>typeof s!=='string'||!s.trim())))
      issues.push({code:'invalid-flow',severity:'high',component:'visual',message:'Flow requires one to three labeled stages'});
    if(kind==='seed-starting' && !['packet','pot','mix','water','depth','conditions','warmth','light','sprout','growth','drain'].includes(scene.seedStage))
      issues.push({code:'invalid-seed-stage',severity:'high',component:'visual',message:'Seed-starting requires a supported explicit stage'});
    if(kind==='vector-scene'){
      if(!fullBleed) issues.push({code:'vector-requires-full-bleed',severity:'high',component:'visual',message:'Vector scenes require full-bleed composition'});
      if(!VES.vectorScene) issues.push({code:'vector-renderer-missing',severity:'high',component:'visual',message:'Vector renderer is unavailable'});
      else issues.push(...VES.vectorScene.validate(scene.artwork));
    }
    if(kind==='solar-energy' && !['light','cell','array','storage'].includes(scene.energyStage))
      issues.push({code:'invalid-energy-stage',severity:'high',component:'visual',message:'Solar energy requires an authored light, cell, array, or storage stage'});
    if(kind==='illustration-plate'){
      const issue=VES.illustrationPlates?.validate(scene.illustration);
      if(!fullBleed||!VES.illustrationPlates||issue) issues.push({code:'invalid-illustration-plate',severity:'high',
        component:'visual',message:issue||'Illustration plate requires a loaded renderer and full-bleed composition'});
    }
    if(kind==='map' && !(VES.world||[]).length)
      issues.push({code:'missing-map-data',severity:'high',component:'visual',message:'Geographic outlines are unavailable'});
    if(kind==='map' && scene.points!=null){
      const points=Array.isArray(scene.points)?scene.points:[];
      if(!Array.isArray(scene.points)||points.length>2||points.some(pt=>!pt||pt.lon==null||pt.lat==null||
        !Number.isFinite(Number(pt.lon))||!Number.isFinite(Number(pt.lat))||
        Math.abs(Number(pt.lon))>180||Math.abs(Number(pt.lat))>90))
        issues.push({code:'invalid-map-points',severity:'high',component:'visual',message:'Map requires at most two valid longitude/latitude points'});
      const b=regions.visual;
      ctx.font=`700 ${Math.max(12,Math.floor(Math.min(b.w,b.h)*.045))}px "Segoe UI", Arial`;
      if(points.some(pt=>ctx.measureText(String(pt?.label||'')).width>b.w*.36))
        issues.push({code:'visual-label-overflow',severity:'high',component:'visual',message:'A map annotation exceeds its available width'});
    }
    if(kind==='word' && !String(scene.visualWord||scene.visualElements?.[0]||'').trim())
      issues.push({code:'missing-visual-word',severity:'high',component:'visual',message:'Typography graphic requires visualWord'});
    if(kind==='word'){
      const word=String(scene.visualWord||scene.visualElements?.[0]||''), b=regions.visual;
      const font=visualWordFont(ctx,b,word,art==='kinetic');
      ctx.font=`800 ${font.size}px ${font.family}`;
      if(ctx.measureText(word).width>b.w*.84)
        issues.push({code:'visual-label-overflow',severity:'high',component:'visual',message:'Typography graphic exceeds its available width'});
    }
    if(kind==='chart' || kind==='flow'){
      const labels=kind==='chart'?(Array.isArray(scene.data)?scene.data:[]).map(d=>String(d?.label||'')):(Array.isArray(scene.visualElements)?scene.visualElements:[]).map(String);
      const b=regions.visual, size=kind==='chart'?Math.max(13,Math.floor(Math.min(b.w,b.h)*.065)):flowFontSize(ctx,b,labels);
      ctx.font=`${kind==='chart'?600:650} ${size}px "Segoe UI", Arial`;
      const limit=kind==='chart'?b.w*.16:(b.h>b.w?b.w*.61:b.w*.204);
      if(labels.some(label=>ctx.measureText(label).width>limit))
        issues.push({code:'visual-label-overflow',severity:'high',component:'visual',message:'A graphic label exceeds its available width'});
    }
    const result={engine:'editorial-v1',orientation:portrait?'portrait':'landscape',layout,artDirection:art,regions,measurements,issues,
      visualScope:fullBleed?'full-frame-backdrop; protected focal region':'bounded-visual',
      contrastRatios:ratios,coverage:'primary-regions',graphic:kind,
      valid:!issues.some(issue=>issue.severity==='critical'||issue.severity==='high')};
    cache.set(source,{key,plan:result});
    return result;
  }
  VES.layout={overlaps,contrast,wrap,measureText,flowFontSize,visualWordFont,validate,plan};
})();
