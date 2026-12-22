import test from 'node:test';
import assert from 'node:assert/strict';
import { inferSceneType, resolveScene, planScenesFromScript } from '../src/director/visual_director.mjs';
import { getCameraPlan } from '../src/animation/camera.mjs';

test('inferSceneType detects timeline and comparison', () => {
  assert.equal(inferSceneType({timeline:[{year:'1',label:'a'}]}), 'timeline');
  assert.equal(inferSceneType({left:{label:'A',points:[]}, right:{label:'B',points:[]}}), 'comparison');
  assert.equal(inferSceneType({heading:'Cause and effect', visualElements:['A','B','C'], narration:'because this leads to that'}), 'cause-effect');
});

test('resolveScene provides renderer/camera/transition defaults', () => {
  const s = resolveScene({id:'s1', heading:'Timeline', timeline:[{year:'1',label:'x'}], narration:'n'});
  assert.equal(s.type,'timeline');
  assert.equal(s.renderer,'drawTimeline');
  assert.ok(s.camera.type);
  assert.ok(s.transition);
});

test('planScenesFromScript builds executable scene instructions', () => {
  const script={title:'Test', hook:'Hook line', sections:[
    {id:'s1', purpose:'hook', narration:'Hook narration text here for intro.', visualDirection:'A bold title card'},
    {id:'s2', purpose:'explain', narration:'Because drag slows satellites, they fall lower and burn up.', visualDirection:'diagram showing cause and effect'}
  ]};
  const scenes=planScenesFromScript(script,{format:'short-form'});
  assert.equal(scenes.length,2);
  assert.equal(scenes[0].type,'title');
  assert.ok(['diagram','cause-effect','timeline','comparison','title'].includes(scenes[1].type));
  assert.ok(scenes[1].durationSec > 0);
});

test('camera plan is deterministic', () => {
  const a=getCameraPlan({type:'pan-right', duration:5, width:1080, height:1920});
  const b=getCameraPlan({type:'pan-right', duration:5, width:1080, height:1920});
  assert.deepEqual(a,b);
  assert.notEqual(a.start.x, a.end.x);
});
