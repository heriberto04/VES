(function(){
  const VES=window.VES=window.VES||{};
  const TYPE_ALIASES={
    'title':'drawTitle','hook':'drawTitle','intro':'drawTitle','outro':'drawTitle','cta':'drawTitle','reveal':'drawReveal','conclusion':'drawReveal',
    'diagram':'drawDiagram','explainer':'drawDiagram','process':'drawCauseEffect','cause-effect':'drawCauseEffect','cause_effect':'drawCauseEffect','flow':'drawCauseEffect',
    'chart':'drawChart','data':'drawChart','stats':'drawChart','stat':'drawChart','graph':'drawChart',
    'timeline':'drawTimeline','history':'drawTimeline',
    'comparison':'drawComparison','compare':'drawComparison','before-after':'drawComparison','versus':'drawComparison',
    'quote':'drawQuote',
    'map':'drawMap','geography':'drawMap','location':'drawMap',
    'kinetic':'drawKinetic','kinetic-text':'drawKinetic','text':'drawKinetic',
    'character':'drawCharacter','story':'drawCharacter','persona':'drawCharacter',
    'scene':'drawScene','generic':'drawScene','orbit':'drawOrbit',
    'drag':'drawDrag','solar-activity':'drawSolarActivity','reentry':'drawReentry',
    'space':'drawSpace','tracking':'drawTracking','reboost':'drawReboost',
    'editorial':'drawEditorial'
  };

  function inferType(scene){
    const explicit=String(scene.visual?.type||scene.type||scene.layout||'').toLowerCase().trim();
    if(TYPE_ALIASES[explicit]) return explicit;
    const text = [scene.heading, scene.title, scene.purpose, scene.visualDescription, ...(scene.visualElements||[]), ...(scene.onScreenText||[])].join(' ').toLowerCase();
    if(scene.timeline || /timeline|history|year|decade|era/.test(text)) return 'timeline';
    if(scene.left && scene.right || /compare|versus|vs\b|before|after/.test(text)) return 'comparison';
    if(scene.data || /chart|graph|stat|percent|number|rate/.test(text)) return 'chart';
    if(scene.quote || /quote|said/.test(text)) return 'quote';
    if(scene.points || /map|country|world|city|region|globe/.test(text)) return 'map';
    if(/cause|effect|because|leads to|therefore|process|step/.test(text) && (scene.visualElements||[]).length>=3) return 'cause-effect';
    if(/character|person|people|speaker|narrator|teacher|astronaut/.test(text)) return 'character';
    if(/title|hook|intro|outro|conclusion|cta/.test(text)) return 'title';
    if(/kinetic|big text|headline/.test(text)) return 'kinetic';
    return 'diagram';
  }

  function defaultCamera(type){
    return ({title:'slow-push',diagram:'drift',chart:'slow-push',timeline:'pan-right',comparison:'locked',quote:'slow-push','cause-effect':'pan-right',map:'slow-push',kinetic:'zoom-in',character:'slow-push',reveal:'pull-back',scene:'drift'})[type] || 'drift';
  }
  function defaultTransition(type){
    return ({title:'fade',diagram:'match',chart:'slide',timeline:'wipe',comparison:'slide',quote:'fade','cause-effect':'slide',map:'fade',kinetic:'cut',character:'fade',reveal:'zoom',scene:'fade'})[type] || 'fade';
  }

  function pickStyle(scene,type){
    const wanted = scene.stylePreset || scene.style?.name || scene.directorPlan?.stylePreset;
    const presets = (window.VES && VES.stylePresets) || {};
    if(wanted){
      const key = String(wanted).toLowerCase();
      const registered = VES.getStyle && VES.getStyle(wanted);
      if(registered) return registered;
      for(const k of Object.keys(presets)){ const p=presets[k]; if(k===key || String(p.name||'').toLowerCase()===key) return p; }
    }
    if(window.VES && VES.pickStylePreset) return VES.pickStylePreset({...scene,type});
    return null;
  }

  function resolveScene(scene){
    const type=inferType(scene);
    const renderer=scene.composition?.engine==='editorial-v1'?'drawEditorial':(TYPE_ALIASES[type] || 'drawDiagram');
    const preset = pickStyle(scene,type) || {};
    const cam = scene.camera && (scene.camera.type||scene.camera.move) ? scene.camera : { ...(scene.camera||{}), type: renderer==='drawEditorial'?(preset.cameraBias||'locked'):defaultCamera(type) };
    if(!cam.type) cam.type = preset.cameraBias || defaultCamera(type);
    const fx = scene.effects || { particles: { ...(preset.particles||{count:type==='title'?70:40,speed:type==='map'?4:10,alpha:0.22}) } };
    const style = { ...(preset||{}), ...(scene.style||{}) };
    return {
      ...scene,
      type: scene.type || type,
      renderer,
      camera: cam,
      transition: scene.transition || (renderer==='drawEditorial'?({'cinematic-documentary':'fade','modern-infographic':'slide','data-visualization':'fade','geographic-storytelling':'fade','kinetic-typography':'cut','character-explanation':'fade'}[preset.name]||'fade'):defaultTransition(type)),
      palette: scene.palette || scene.style?.palette || preset.palette,
      style,
      effects: fx,
      stylePreset: scene.stylePreset || preset.name || scene.stylePreset
    };
  }

  VES.director={TYPE_ALIASES,inferType,resolveScene,defaultCamera,defaultTransition};
})();

