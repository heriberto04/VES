(function(){
  const VES=window.VES=window.VES||{};
  const base={
    cinematic:{name:'cinematic-documentary', palette:['#0b1020','#13233d','#f4b860','#7dd3fc','#f8fafc'], vignette:0.5, particles:{count:60,alpha:0.2,speed:8,dir:'float'}, text:{weight:800}, cameraBias:'slow-push'},
    infographic:{name:'modern-infographic', palette:['#0f172a','#1e293b','#38bdf8','#a3e635','#f8fafc'], vignette:0.28, particles:{count:24,alpha:0.12,speed:4,dir:'float'}, text:{weight:800}, cameraBias:'locked'},
    dataviz:{name:'data-visualization', palette:['#08131f','#10243d','#22d3ee','#f59e0b','#e5f2ff'], vignette:0.35, particles:{count:20,alpha:0.10,speed:3,dir:'float'}, text:{weight:800}, cameraBias:'slow-push'},
    map:{name:'geographic-storytelling', palette:['#08131a','#12303a','#fbbf24','#67e8f9','#eefcff'], vignette:0.42, particles:{count:30,alpha:0.12,speed:4,dir:'float'}, text:{weight:800}, cameraBias:'drift'},
    kinetic:{name:'kinetic-typography', palette:['#0a0a0a','#1f2937','#f97316','#fde047','#ffffff'], vignette:0.3, particles:{count:18,alpha:0.08,speed:6,dir:'float'}, text:{weight:900}, cameraBias:'zoom-in'},
    character:{name:'character-explanation', palette:['#111827','#24324a','#f59e0b','#93c5fd','#f9fafb'], vignette:0.38, particles:{count:28,alpha:0.14,speed:5,dir:'float'}, text:{weight:800}, cameraBias:'slow-push'}
  };
  VES.stylePresets=base;
  for (const preset of Object.values(base)) VES.registerStyle(preset.name, preset);
  function pickForScene(scene){
    const t=(scene.scenePlan?.sceneType||scene.type||'').toLowerCase();
    if(t==='map') return base.map;
    if(t==='chart'||t==='data'||t==='timeline') return t==='chart'?base.dataviz:base.infographic;
    if(t==='kinetic' || t==='quote' || t==='title') return base.kinetic;
    if(t==='character') return base.character;
    if(t==='comparison'||t==='diagram'||t==='cause-effect'||t==='process') return base.infographic;
    return base.cinematic;
  }
  VES.pickStylePreset=pickForScene;
})();
