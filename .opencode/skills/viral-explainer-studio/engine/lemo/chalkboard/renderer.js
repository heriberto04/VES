/* Matte slate, opaque frame, chalk dust at the end of the stroke. */
(() => {
  const palette = {main:'#e9e9d6',process:'#e5d69a',accent:'#e6a05b'};
  const grain = document.createElement('canvas');
  grain.width = grain.height = 160;
  const tile = grain.getContext('2d');
  let seed = 4212;
  for (let i = 0; i < 5400; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    tile.fillStyle = i % 4 ? 'rgba(220,221,197,.055)' : 'rgba(0,0,0,.11)';
    tile.fillRect(seed % 160, (seed >>> 16) % 160, 1, 1);
  }

  VES.registerStyle('lemo:chalkboard', {draw(ctx, w, h, scene, t, progress) {
    const u = Math.min(w,h), margin = u*.035;
    ctx.fillStyle = '#dfd6c7';
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = '#80583e';
    ctx.fillRect(margin,h*.045,w-2*margin,h*.865);
    const shade = ctx.createLinearGradient(0,0,w,h);
    shade.addColorStop(0,'#2a453b');
    shade.addColorStop(1,'#1c312a');
    ctx.fillStyle = shade;
    ctx.fillRect(margin*1.65,h*.065,w-margin*3.3,h*.815);
    ctx.fillStyle = ctx.createPattern(grain,'repeat');
    ctx.fillRect(margin*1.65,h*.065,w-margin*3.3,h*.815);
    ctx.fillStyle = '#a17956';
    ctx.fillRect(margin*.73,h*.89,w-margin*1.46,u*.022);
    for (const [i,color] of Object.values(palette).entries()) {
      ctx.fillStyle = color;
      ctx.fillRect(margin*2.8+i*u*.079,h*.886,u*.048,u*.011);
    }
    const old = window.__PREV_SCENE__;
    const wipe = scene.lemo.wipe && old?.visualStyle==='lemo:chalkboard';
    const x=w*.12,y=h*.14,wide=w*.76,tall=h*.50;
    if (wipe && t<.55) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + wide * t/.55,y-u*.02,wide+u*.02,h*.61);
      ctx.clip();
      VES.boardInk.draw(ctx,old.lemo.strokes,x,y,wide,tall,1,palette,true);
      ctx.restore();
      return;
    }
    const available = Math.max(.12,scene.durationSec*.76-(wipe ? .55 : 0));
    VES.boardInk.draw(ctx,scene.lemo.strokes,x,y,wide,tall,
      Math.min(1,Math.max(0,(t-(wipe ? .55 : 0))/available)),palette,true);
  }});
})();
