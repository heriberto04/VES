import { readJson } from '../core/utils.js';

const PRESETS = {
  'cinematic-motion-graphics': { palette:['#0b1020','#13233d','#f4b860','#7dd3fc','#f8fafc'], mood:'polished', camera:'push-pan', text:'bold-kinetic' },
  '2d-illustrated-explainer': { palette:['#fff7ed','#1f2937','#f97316','#14b8a6','#fde68a'], mood:'friendly', camera:'slide', text:'clean' },
  'procedural-3d-educational': { palette:['#0f172a','#1d4ed8','#93c5fd','#e2e8f0','#22d3ee'], mood:'technical', camera:'orbit', text:'labelled' },
  'editorial-collage': { palette:['#f5f5f4','#111827','#dc2626','#f59e0b','#0f766e'], mood:'investigative', camera:'cut-zoom', text:'headline' },
  'cinematic-data-visualization': { palette:['#020617','#0f172a','#38bdf8','#a3e635','#f8fafc'], mood:'analytical', camera:'slow-push', text:'data' },
  'minimalist-geometric': { palette:['#fafaf9','#18181b','#2563eb','#f59e0b','#10b981'], mood:'minimal', camera:'gentle', text:'minimal' },
  'character-driven-storytelling': { palette:['#1f2937','#fef3c7','#fb7185','#60a5fa','#34d399'], mood:'human', camera:'medium', text:'dialogue' },
  'technical-diagram-animation': { palette:['#f8fafc','#0f172a','#0284c7','#475569','#22c55e'], mood:'precise', camera:'top-down', text:'annotation' },
  'documentary-inspired-graphics': { palette:['#111827','#d6d3d1','#f59e0b','#e5e7eb','#7c2d12'], mood:'serious', camera:'slow-pan', text:'documentary' },
  'hybrid-cinematic-explainer': { palette:['#0b1020','#1e293b','#f59e0b','#38bdf8','#f8fafc'], mood:'balanced', camera:'mixed', text:'mixed' }
};

export function chooseStyle({topic='', tone='informative', complexity='medium', format='long-form', audience='general'}) {
  const t = (topic+' '+tone).toLowerCase();
  let preset = 'hybrid-cinematic-explainer';
  if(/data|stat|market|percent|growth|econom|chart/.test(t)) preset='cinematic-data-visualization';
  else if(/history|war|crime|documentary|investig/.test(t)) preset='documentary-inspired-graphics';
  else if(/how|work|engine|machine|physics|science|space|tech/.test(t)) preset='procedural-3d-educational';
  else if(/software|process|system|network|architecture|diagram/.test(t)) preset='technical-diagram-animation';
  else if(/psychology|story|people|life|character/.test(t)) preset='character-driven-storytelling';
  else if(/news|culture|media|trend/.test(t)) preset='editorial-collage';
  else if(format==='short-form') preset='cinematic-motion-graphics';
  const base = PRESETS[preset];
  return { preset, ...base, audience, format, topic, tone, complexity,
    rules: { noRandomStyleChanges:true, consistentTypography:true, transitionsPurposeful:true } };
}

export function loadStyle(projectDir){ try { return readJson(pathJoin(projectDir,'direction','style-config.json')); } catch { return chooseStyle({}); } }
function pathJoin(...a){ return a.join(require('node:path').sep); }
