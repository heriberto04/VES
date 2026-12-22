const TYPE_ALIASES = {
  title:'drawTitle',hook:'drawTitle',intro:'drawTitle',outro:'drawTitle',cta:'drawTitle',
  diagram:'drawDiagram',explainer:'drawDiagram',process:'drawCauseEffect','cause-effect':'drawCauseEffect',flow:'drawCauseEffect',
  chart:'drawChart',data:'drawChart',stats:'drawChart',graph:'drawChart',
  timeline:'drawTimeline',history:'drawTimeline',
  comparison:'drawComparison',compare:'drawComparison','before-after':'drawComparison',versus:'drawComparison',
  quote:'drawQuote',map:'drawMap',geography:'drawMap',location:'drawMap',
  kinetic:'drawKinetic','kinetic-text':'drawKinetic',text:'drawKinetic',
  character:'drawCharacter',story:'drawCharacter',persona:'drawCharacter',
  scene:'drawScene',generic:'drawScene'
};

export function inferSceneType(scene){
  const explicit=String(scene.visual?.type||scene.type||scene.layout||'').toLowerCase().trim();
  if(TYPE_ALIASES[explicit]) return explicit;
  const text=[scene.heading,scene.title,scene.purpose,scene.visualDescription,...(scene.visualElements||[]),...(scene.onScreenText||[]),scene.narration].join(' ').toLowerCase();
  if(scene.timeline || /timeline|history|year|decade|era|over time/.test(text)) return 'timeline';
  if((scene.left&&scene.right) || /compare|versus|vs\b|before|after|with vs without/.test(text)) return 'comparison';
  if(scene.data || /chart|graph|stat|percent|percentage|number|rate|data/.test(text)) return 'chart';
  if(scene.quote || /quote|said|"|\'/.test(text) && String(scene.narration||'').includes('"')) return 'quote';
  if(scene.points || /map|country|world|city|region|globe|where/.test(text)) return 'map';
  if(/cause|effect|because|leads to|therefore|process|step|feedback|loop/.test(text)) return 'cause-effect';
  if(/character|person|people|speaker|narrator|teacher|astronaut|student/.test(text)) return 'character';
  if(/title|hook|intro|outro|conclusion|cta|reveal/.test(text)) return 'title';
  if(/kinetic|big text|headline/.test(text)) return 'kinetic';
  return 'diagram';
}

export function defaultCamera(type){
  return ({title:'slow-push',diagram:'drift',chart:'slow-push',timeline:'pan-right',comparison:'locked',quote:'slow-push','cause-effect':'pan-right',map:'slow-push',kinetic:'zoom-in',character:'slow-push',reveal:'pull-back',scene:'drift'})[type] || 'drift';
}
export function defaultTransition(type){
  return ({title:'fade',diagram:'match',chart:'slide',timeline:'wipe',comparison:'slide',quote:'fade','cause-effect':'slide',map:'fade',kinetic:'cut',character:'fade',reveal:'zoom',scene:'fade'})[type] || 'fade';
}
export function resolveScene(scene){
  const type=inferSceneType(scene);
  return {
    ...scene,
    type: scene.type || type,
    renderer: TYPE_ALIASES[type] || 'drawDiagram',
    camera: scene.camera && (scene.camera.type||scene.camera.move) ? scene.camera : { ...(scene.camera||{}), type: defaultCamera(type) },
    transition: scene.transition || defaultTransition(type),
  };
}

export function planScenesFromScript(scriptJson, {format='short-form', maxScenes=8}={}){
  const sections = Array.isArray(scriptJson?.sections) ? scriptJson.sections : [];
  const chosen = sections.slice(0, maxScenes);
  return chosen.map((s, i) => {
    const narration = s.narration || '';
    const purpose = s.purpose || '';
    const visualDirection = s.visualDirection || s.hookVisual || '';
    const scene = {
      id: s.id || `s${i+1}`,
      sectionId: s.id || `s${i+1}`,
      type: i===0 ? 'title' : (i===chosen.length-1 ? 'title' : undefined),
      narration,
      purpose,
      heading: s.heading || (i===0 ? (scriptJson.title || 'Explainer') : `Key point ${i}`),
      title: i===0 ? (scriptJson.title || 'Explainer') : undefined,
      subtitle: i===0 ? (scriptJson.hook || '') : undefined,
      visualDescription: visualDirection,
      visualElements: (visualDirection ? visualDirection.split(/[,.]/).map(x=>x.trim()).filter(Boolean).slice(0,4) : []),
      onScreenText: [s.heading || purpose || `Point ${i+1}`].filter(Boolean),
      durationSec: Math.max(4, Math.min(18, Math.round((narration.split(/\s+/).filter(Boolean).length/2.6) * 10)/10 || 6))
    };
    const resolved = resolveScene(scene);
    return {...scene, type: resolved.type, camera:{type:resolved.camera.type}, transition: resolved.transition, animation:{entry:'fade-up',emphasis:'auto'}};
  });
}

