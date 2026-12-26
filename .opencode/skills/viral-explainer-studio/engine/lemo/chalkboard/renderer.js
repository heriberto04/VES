/* Clean matte slate in a classroom: wall, clock, dado, tray; chalk writes itself, no hand/chalk/eraser in sight, no dust. */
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
    /* beat progress: ink is spread across ~85% of the beat (never keyed
       to raw seconds, which froze the final stretch); t = idle seconds */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit;
    const u = Math.min(w,h), margin = u*.035, rail = u*.03;
    const portrait = h > w;
    const frame = {x:margin, y:h*(portrait?.13:.075),
      w:w-2*margin, h:h*(portrait?.53:.705)}; /* wall + clock above */
    const slate = {x:frame.x+rail, y:frame.y+rail,
      w:frame.w-2*rail, h:frame.h-2*rail};
    const wall = ctx.createLinearGradient(0,0,0,h);
    wall.addColorStop(0,'#e7dfd0'); wall.addColorStop(.78,'#ddd2bd');
    wall.addColorStop(.781,'#7d8b7a'); wall.addColorStop(1,'#6d7d6a');
    ctx.fillStyle = wall; ctx.fillRect(0,0,w,h); /* wall + coloured dado */
    /* wall clock above the board, hands at lesson time */
    ctx.save(); ctx.translate(w/2, h*(portrait?.1:.038)); ctx.fillStyle='#f4efe2';
    ctx.beginPath(); ctx.arc(0,0,u*.027,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#4a4234'; ctx.lineWidth=u*.003; ctx.stroke();
    ctx.lineCap='round'; ctx.beginPath();
    ctx.moveTo(0,0); ctx.lineTo(u*.013,-u*.013); ctx.moveTo(0,0);
    ctx.lineTo(-u*.006,-u*.02); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#80583e';
    ctx.fillRect(frame.x,frame.y,frame.w,frame.h);
    const shade = ctx.createLinearGradient(0,0,w,h);
    shade.addColorStop(0,'#2a453b');
    shade.addColorStop(1,'#1c312a');
    ctx.fillStyle = shade;
    ctx.fillRect(slate.x,slate.y,slate.w,slate.h);
    ctx.fillStyle = ctx.createPattern(grain,'repeat');
    ctx.fillRect(slate.x,slate.y,slate.w,slate.h);
    /* sliding-panel seam + faint painted tian-zi grids (dull, thin) */
    ctx.strokeStyle='rgba(233,233,214,.16)'; ctx.lineWidth=Math.max(1,u*.002);
    ctx.beginPath(); ctx.moveTo(slate.x+slate.w*.62,slate.y);
    ctx.lineTo(slate.x+slate.w*.62,slate.y+slate.h); ctx.stroke();
    ctx.strokeStyle='rgba(233,233,214,.10)';
    for(let i=0;i<3;i++){const gx=slate.x+slate.w*(.06+i*.11),gy=slate.y+slate.h*.08,gs=u*.075;
      ctx.strokeRect(gx,gy,gs,gs);ctx.beginPath();
      ctx.moveTo(gx+gs/2,gy);ctx.lineTo(gx+gs/2,gy+gs);
      ctx.moveTo(gx,gy+gs/2);ctx.lineTo(gx+gs,gy+gs/2);ctx.stroke();}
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
    /* slate ink rides a slow camera drift,
       clipped to the slate so frame/tray/caption zone stay put */
    ctx.save();
    ctx.beginPath(); ctx.rect(slate.x,slate.y,slate.w,slate.h); ctx.clip();
    const drift = K.cameraDrift(t, bp, 3);
    drift.scale = 1 + .085 * bp;
    drift.x += .018 * Math.sin(t * .75);
    K.applyCamera(ctx, drift,
      slate.x+slate.w/2, slate.y+slate.h*.44, u);
    /* clean, freshly wiped slate: no ghost lessons, no smudges, no dust */
    const inkStart = wipe ? Math.min(.12, .55/Math.max(1,scene.durationSec||5)) : .02;
    const inkP = K.cuePhase(bp, inkStart, .85-inkStart);
    VES.boardInk.draw(ctx,scene.lemo.strokes,x,y,wide,tall,inkP,palette,true);
    ctx.restore();
  }});
})();
