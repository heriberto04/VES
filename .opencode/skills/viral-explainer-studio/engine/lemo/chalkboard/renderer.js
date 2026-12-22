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
    const u = Math.min(w,h), margin = u*.035, rail = u*.03;
    const frame = {x:margin, y:h*.04, w:w-2*margin, h:h*.87};
    const slate = {x:frame.x+rail, y:frame.y+rail,
      w:frame.w-2*rail, h:frame.h-2*rail};
    ctx.fillStyle = '#dfd6c7';
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = '#80583e';
    ctx.fillRect(frame.x,frame.y,frame.w,frame.h);
    const shade = ctx.createLinearGradient(0,0,w,h);
    shade.addColorStop(0,'#2a453b');
    shade.addColorStop(1,'#1c312a');
    ctx.fillStyle = shade;
    ctx.fillRect(slate.x,slate.y,slate.w,slate.h);
    ctx.fillStyle = ctx.createPattern(grain,'repeat');
    ctx.fillRect(slate.x,slate.y,slate.w,slate.h);
    /* chalk tray registered to the frame bottom, chalks resting on it */
    const trayY = frame.y+frame.h-u*.006;
    ctx.fillStyle = '#a17956';
    ctx.fillRect(frame.x-u*.012,trayY,frame.w+u*.024,u*.024);
    for (const [i,color] of Object.values(palette).entries()) {
      ctx.fillStyle = color;
      ctx.fillRect(frame.x+u*.05+i*u*.095,trayY-u*.016,u*.068,u*.016);
      ctx.beginPath(); /* worn chalk tip */
      ctx.moveTo(frame.x+u*.118+i*u*.095,trayY-u*.016);
      ctx.lineTo(frame.x+u*.132+i*u*.095,trayY-u*.008);
      ctx.lineTo(frame.x+u*.118+i*u*.095,trayY);
      ctx.closePath(); ctx.fill();
    }
    /* felt eraser on the tray, right side */
    ctx.fillStyle = '#6e5136';
    ctx.fillRect(frame.x+frame.w-u*.17,trayY-u*.03,u*.11,u*.02);
    ctx.fillStyle = '#3d3a34';
    ctx.fillRect(frame.x+frame.w-u*.17,trayY-u*.01,u*.11,u*.01);
    const old = window.__PREV_SCENE__;
    const wipe = scene.lemo.wipe && old?.visualStyle==='lemo:chalkboard';
    /* erased-lesson smudges left in the slate */
    ctx.save();
    for (const [fx,fy,fr] of [[.22,.3,.3],[.78,.62,.36],[.45,.85,.28]]) {
      const sm = ctx.createRadialGradient(slate.x+slate.w*fx,slate.y+slate.h*fy,0,
        slate.x+slate.w*fx,slate.y+slate.h*fy,slate.w*fr);
      sm.addColorStop(0,'rgba(233,233,214,.07)');
      sm.addColorStop(1,'rgba(233,233,214,0)');
      ctx.fillStyle = sm;
      ctx.fillRect(slate.x,slate.y,slate.w,slate.h);
    }
    ctx.restore();
    /* authored coordinates are square (0-100 x 0-100): map onto a square
       box (<=8% stretch) so circles and figures keep proportions */
    const wide=Math.min(slate.w*.96,slate.h*.98);
    const tall=wide/1.06;
    const x=slate.x+(slate.w-wide)/2, y=slate.y+(slate.h-tall)*.42;
    if (wipe && t<.55) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + wide * t/.55,y-u*.02,wide+u*.02,tall+u*.04);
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
