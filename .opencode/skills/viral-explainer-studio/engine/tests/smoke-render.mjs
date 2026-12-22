import { inferSceneType, resolveScene } from '../src/director/visual_director.mjs';

const scenes=[
  {id:'t', type:'title', title:'Hello', narration:'n'},
  {id:'d', visualElements:['A','B','C'], narration:'because A leads to B'},
  {id:'c', data:[{label:'A',value:1},{label:'B',value:2}]},
  {id:'tl', timeline:[{year:'2020',label:'x'}]},
  {id:'m', points:[{label:'X',x:0.2,y:0.3}]},
  {id:'k', type:'kinetic', onScreenText:['Big idea']},
  {id:'ch', type:'character', visualElements:['Person']},
  {id:'r', type:'reveal', title:'Reveal'},
];
for(const s of scenes){
  const r=resolveScene(s);
  if(!r.renderer || !r.camera?.type || !r.transition) throw new Error('missing fields for '+s.id);
  if(!/^draw/.test(r.renderer)) throw new Error('bad renderer '+r.renderer);
}
console.log('ok');
