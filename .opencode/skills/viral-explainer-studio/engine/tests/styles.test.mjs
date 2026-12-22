import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('six presets are registered and select functional scene renderers', () => {
  const context = vm.createContext({window: {}});
  for (const name of ['engine.js', 'styles.js', 'director.js']) {
    vm.runInContext(readFileSync(new URL(`../src/renderer/${name}`, import.meta.url), 'utf8'), context);
    context.VES = context.window.VES;
  }
  const VES = context.window.VES;
  assert.equal(VES.listStyles().length, 6);
  for (const [type, renderer, preset] of [
    ['scene', 'drawScene', 'cinematic-documentary'],
    ['diagram', 'drawDiagram', 'modern-infographic'],
    ['chart', 'drawChart', 'data-visualization'],
    ['map', 'drawMap', 'geographic-storytelling'],
    ['kinetic', 'drawKinetic', 'kinetic-typography'],
    ['character', 'drawCharacter', 'character-explanation']]) {
    const scene = VES.director.resolveScene({type});
    assert.equal(scene.renderer, renderer);
    assert.equal(scene.style.name, preset);
    assert.ok(VES.getStyle(preset));
  }
  VES.registerStyle('custom', {palette: ['#000', '#111', '#222', '#333', '#fff']});
  assert.equal(VES.director.resolveScene({type:'diagram', stylePreset:'custom'}).style.name, 'custom');
});
