import test from 'node:test';
import assert from 'node:assert/strict';
import { getCameraPlan } from '../src/animation/camera.mjs';
import { computeTransition } from '../src/animation/transitions.mjs';
import { particleSamples } from '../src/animation/particles.mjs';

test('camera plan supports multiple moves and is deterministic', () => {
  const push=getCameraPlan({type:'slow-push',duration:5,width:1920,height:1080});
  const pan=getCameraPlan({type:'pan-right',duration:5,width:1920,height:1080});
  const orbit=getCameraPlan({type:'orbit',duration:5,width:1920,height:1080});
  assert.ok(push.end.zoom > push.start.zoom);
  assert.ok(pan.end.x > pan.start.x);
  assert.notEqual(orbit.mid.x, orbit.start.x);
  assert.deepEqual(push, getCameraPlan({type:'slow-push',duration:5,width:1920,height:1080}));
});

test('transition compute returns valid alpha and motion', () => {
  const fade=computeTransition({name:'fade',t:0.1,duration:2,width:1920,height:1080});
  const slide=computeTransition({name:'slide',t:0.1,duration:2,width:1920,height:1080});
  const cut=computeTransition({name:'cut',t:1.0,duration:2,width:1920,height:1080});
  assert.ok(fade.alpha >= 0 && fade.alpha <= 1);
  assert.ok(slide.dx > 0);
  assert.equal(cut.alpha,1);
});

test('particle samples are deterministic by time/seed', () => {
  const a=particleSamples({count:10,t:1.2,width:1000,height:1000,seed:3});
  const b=particleSamples({count:10,t:1.2,width:1000,height:1000,seed:3});
  const c=particleSamples({count:10,t:1.3,width:1000,height:1000,seed:3});
  assert.deepEqual(a,b);
  assert.notDeepEqual(a,c);
  assert.equal(a.length,10);
  assert.ok(a[0].r>0);
});
