/* Marker marks on a glossy board, with adjacent regions on the same surface. */
(() => {
  const palette = {main:'#23262c',process:'#2a5cb3',accent:'#c95d41'};
  function marker(ctx, nib, unit) {
    const {x,y,color} = nib;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-.73);
    ctx.fillStyle = '#0003';
    ctx.beginPath();
    ctx.ellipse(unit * .062, unit * .022, unit * .058, unit * .011, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#262629';
    ctx.fillRect(0, -unit * .003, unit * .016, unit * .008);
    ctx.fillStyle = '#e7e3dd';
    ctx.fillRect(unit * .012, -unit * .009, unit * .100, unit * .017);
    ctx.fillStyle = color;
    ctx.fillRect(unit * .079, -unit * .011, unit * .041, unit * .022);
    ctx.restore();
  }

  VES.registerStyle('lemo:whiteboard', {draw(ctx, w, h, scene, t, progress) {
    const unit = Math.min(w,h), vertical = h > w;
    const old = window.__PREV_SCENE__;
    const continuation = old?.visualStyle === 'lemo:whiteboard';
    const travel = continuation ? Math.min(1,t/.5) : 1;
    const offset = (1 - travel * travel * (3 - 2 * travel)) * w;
    const surface = ctx.createLinearGradient(0,0,w,h);
    surface.addColorStop(0,'#ebecea');
    surface.addColorStop(.45,'#fdfcf5');
    surface.addColorStop(1,'#e6e9e7');
    ctx.fillStyle = surface;
    ctx.fillRect(0,0,w,h);
    const sheen = ctx.createLinearGradient(w * .22 + offset * .3,0,w * .58 + offset * .3,h*.40);
    sheen.addColorStop(0,'#fff0');
    sheen.addColorStop(.5,'#fffc');
    sheen.addColorStop(1,'#fff0');
    ctx.fillStyle = sheen;
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = '#bec2c1';
    ctx.fillRect(0,h * .87,w,unit*.012);
    ctx.fillStyle = '#a3a8a6';
    ctx.fillRect(0,h * .885,w,unit*.021);

    const left = w*.10, top = h*.15, wide = w*.78, tall = h*(vertical?.49:.57);
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    if (continuation && offset > 0) VES.boardInk.draw(ctx,old.lemo.strokes,left+offset-w,top,wide,tall,1,palette);
    const inkTime = Math.max(0,(progress * scene.durationSec - (continuation ? .5 : 0)) /
      Math.max(.15,scene.durationSec*.78 - (continuation ? .5 : 0)));
    const nib = VES.boardInk.draw(ctx,scene.lemo.strokes,left+offset,top,wide,tall,Math.min(1,inkTime),palette);
    ctx.restore();
    if (nib) marker(ctx,nib,unit);
    for (const [i,x] of [w*.10,w*.88].entries()) {
      ctx.beginPath();
      ctx.fillStyle = i ? '#2a5cb3' : '#df715a';
      ctx.arc(x,h*.09,unit*.015,0,Math.PI*2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = '#fff8';
      ctx.arc(x-unit*.004,h*.087,unit*.003,0,Math.PI*2);
      ctx.fill();
    }
  }});
})();
