import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

// The vector renderer allocates an offscreen canvas on load. This suite only
// exercises layout and validation; browser tests cover actual drawing.
const context=vm.createContext({
  window:{},
  document:{createElement(){return {getContext(){return {};}};}}
});
for (const name of ['engine.js','vector-scene.js','layout.js','styles.js','director.js']) {
  vm.runInContext(readFileSync(new URL(`../src/renderer/${name}`,import.meta.url),'utf8'),context);
}
const VES=context.window.VES;
context.VES=VES;
const ctx={font:'',measureText(text){
  const size=Number(/(\d+)px/.exec(this.font)?.[1]||16);
  return {width:String(text).length*size*.55};
}};
const base={title:'A measured headline',subtitle:'A short supporting sentence',graphic:'word',
  visualWord:'IDEA',composition:{engine:'editorial-v1'},palette:['#0b1020','#13233d','#f4b860','#7dd3fc','#f8fafc']};
function plan(scene,w,h){context.window.__SCENE__=scene;return VES.layout.plan(ctx,scene,w,h,true);}

test('editorial regions are separated at both production orientations',()=>{
  for (const [w,h] of [[1920,1080],[1080,1920]]) {
    const p=plan({...base},w,h);
    assert.equal(p.valid,true,JSON.stringify(p.issues));
    assert.equal(p.coverage,'primary-regions');
    assert.ok(p.regions.subtitle.y+p.regions.subtitle.h<=h);
  }
});
test('unbreakable and excessive text is reported rather than silently accepted',()=>{
  const p=plan({...base,title:'x'.repeat(300)},1920,1080);
  assert.equal(p.valid,false);
  assert.ok(p.issues.some(x=>x.code==='text-overflow'));
});
test('collision, contrast and unsupported orientation are detected',()=>{
  const issues=VES.layout.validate({a:{x:0,y:0,w:10,h:10},b:{x:5,y:5,w:10,h:10}},100,100,{});
  assert.ok(issues.some(x=>x.code==='collision'));
  assert.equal(VES.layout.contrast('#fff','#fff'),1);
  const p=plan({...base,composition:{engine:'editorial-v1',layout:'split-left'},
    palette:['#ffffff','#ffffff','#eeeeee','#eeeeee','#ffffff']},1080,1920);
  assert.ok(p.issues.some(x=>x.code==='unsupported-layout'));
  assert.ok(p.issues.some(x=>x.code==='contrast'));
});
test('invalid graphic data and long labels are flagged',()=>{
  const p=plan({...base,graphic:'chart',data:[{label:'a'.repeat(200),value:3}]},1920,1080);
  assert.ok(p.issues.some(x=>x.code==='visual-label-overflow'));
  const q=plan({...base,graphic:'flow',visualElements:['A','']},1920,1080);
  assert.ok(q.issues.some(x=>x.code==='invalid-flow'));
});
test('editorial routing is opt-in and legacy scenes remain routed',()=>{
  assert.equal(VES.director.resolveScene({...base,type:'chart'}).renderer,'drawEditorial');
  assert.equal(VES.director.resolveScene({type:'chart'}).renderer,'drawChart');
});
test('six editorial directions use distinct region structures in each orientation',()=>{
  const styles=['cinematic-documentary','modern-infographic','data-visualization',
    'geographic-storytelling','kinetic-typography','character-explanation'];
  for (const [w,h] of [[1920,1080],[1080,1920]]) {
    const plans=styles.map(stylePreset=>plan({...base,stylePreset},w,h));
    assert.ok(plans.every(p=>p.valid),JSON.stringify(plans.map(p=>p.issues)));
    assert.equal(new Set(plans.map(p=>JSON.stringify(p.regions))).size,6);
  }
});
test('geographic points outside coordinate limits are rejected',()=>{
  const p=plan({...base,graphic:'map',points:[{lon:181,lat:0}]},1920,1080);
  assert.ok(p.issues.some(x=>x.code==='invalid-map-points'));
});
test('connectors meet both box edges in both orientations',()=>{
  for(const vertical of [false,true]){
    const a={x:100,y:100,w:120,h:80};
    const b=vertical?{x:100,y:240,w:120,h:80}:{x:260,y:100,w:120,h:80};
    const c=VES.math.connectorEndpoints(a,b,vertical);
    if(vertical){assert.equal(c.y1,a.y+a.h);assert.equal(c.y2,b.y);assert.equal(c.x1,c.x2);}
    else {assert.equal(c.x1,a.x+a.w);assert.equal(c.x2,b.x);assert.equal(c.y1,c.y2);}
  }
});
test('Swiss motion easing is bounded and monotonic',()=>{
  let prev=0;
  assert.equal(VES.math.swissEase(0),0);
  assert.equal(VES.math.swissEase(1),1);
  for(let i=1;i<=100;i++){const v=VES.math.swissEase(i/100);assert.ok(v>=prev && v<=1);prev=v;}
});
test('water cycle illustrations are recognized in both orientations',()=>{
  for(const [w,h] of [[1920,1080],[1080,1920]]){
    const p=plan({...base,graphic:'water-cycle',waterPhase:'transpiration'},w,h);
    assert.ok(!p.issues.some(x=>x.code==='unsupported-graphic'));
  }
});
test('local illustrated landscapes are supported in both orientations',()=>{
  for(const [w,h] of [[1920,1080],[1080,1920]]){
    const p=plan({...base,graphic:'landscape'},w,h);
    assert.ok(!p.issues.some(x=>x.code==='unsupported-graphic'));
  }
});
test('full-bleed water scenes reserve distinct focal and caption regions',()=>{
  for(const [w,h] of [[1920,1080],[1080,1920]]){
    const p=plan({...base,graphic:'water-cycle',composition:{engine:'editorial-v1',visualMode:'full-bleed'}},w,h);
    assert.equal(p.valid,true,JSON.stringify(p.issues));
    assert.equal(p.visualScope,'full-frame-backdrop; protected focal region');
    assert.ok(p.regions.visual.y+p.regions.visual.h<=p.regions.subtitle.y);
  }
  const other=plan({...base,graphic:'word',composition:{engine:'editorial-v1',visualMode:'full-bleed'}},1080,1920);
  assert.ok(other.issues.some(i=>i.code==='unsupported-full-bleed'));
});
test('topic-independent vector scenes validate paths and motion in both orientations',()=>{
  const artwork={version:'vector-v1',background:{top:'#102c40',bottom:'#174457'},layers:[
    {id:'subject',role:'focal',semantic:'A specimen',shape:'ellipse',frame:{x:.2,y:.2,w:.3,h:.3},
     fill:'#c0e4d1',motion:{type:'float',axis:'x',amplitude:.05,speed:1}},
    {id:'detail',role:'focal',semantic:'A feature',shape:'path',frame:{x:.3,y:.3,w:.2,h:.2},
     fill:'#ffffff',commands:[['M',0,0],['L',1,1],['L',0,1],['Z']]}
  ]};
  assert.equal(VES.vectorScene.validate(artwork).length,0);
  for(const [w,h] of [[1920,1080],[1080,1920]]){
    const p=plan({...base,graphic:'vector-scene',artwork,
       composition:{engine:'editorial-v1',visualMode:'full-bleed'}},w,h);
    assert.equal(p.valid,true,JSON.stringify(p.issues));
  }
  const moving=structuredClone(artwork);moving.layers[0].frame.x=.01;
  assert.ok(VES.vectorScene.validate(moving).some(x=>x.code==='vector-bounds'));
  const malformed=structuredClone(artwork);malformed.layers[1].commands[1]=['L',1.1,1];
  assert.ok(VES.vectorScene.validate(malformed).some(x=>x.code==='invalid-vector-path'));
  const variant=structuredClone(artwork);variant.layers[0].variants={portrait:{x:.9}};
  assert.ok(VES.vectorScene.validate(variant).some(x=>x.code==='vector-bounds'));
  const grouped=structuredClone(artwork);
  grouped.layers.forEach(x=>{x.group='specimen';delete x.motion;});
  grouped.groups={specimen:{entrance:'reveal',motion:{type:'float',axis:'x',amplitude:.04,speed:1}}};
  assert.equal(VES.vectorScene.validate(grouped).length,0);
  grouped.layers[1].motion={type:'reveal'};
  assert.ok(VES.vectorScene.validate(grouped).some(x=>x.code==='invalid-vector-group'));
  delete grouped.layers[1].motion;
  grouped.groups.specimen.motion.amplitude=.25;
  assert.ok(VES.vectorScene.validate(grouped).some(x=>x.code==='invalid-vector-motion'));
});
