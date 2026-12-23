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
    /* beat progress: ink is spread across ~85% of the beat (never keyed
       to raw seconds, which froze the final stretch); t = idle seconds */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit;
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
    /* slate contents (smudges, ink, dust) ride a slow camera drift,
       clipped to the slate so frame/tray/caption zone stay put */
    ctx.save();
    ctx.beginPath(); ctx.rect(slate.x,slate.y,slate.w,slate.h); ctx.clip();
    K.applyCamera(ctx, K.cameraDrift(t, bp, 3),
      slate.x+slate.w/2, slate.y+slate.h*.44, u);
    /* erased-lesson smudges left in the slate */
    for (const [fx,fy,fr] of [[.22,.3,.3],[.78,.62,.36],[.45,.85,.28]]) {
      const sm = ctx.createRadialGradient(slate.x+slate.w*fx,slate.y+slate.h*fy,0,
        slate.x+slate.w*fx,slate.y+slate.h*fy,slate.w*fr);
      sm.addColorStop(0,'rgba(233,233,214,.07)');
      sm.addColorStop(1,'rgba(233,233,214,0)');
      ctx.fillStyle = sm;
      ctx.fillRect(slate.x,slate.y,slate.w,slate.h);
    }
    /* strokes finish at 85% of the beat; a wipe only delays the start */
    const inkStart = wipe ? Math.min(.12, .55/Math.max(1,scene.durationSec||5)) : .02;
    const inkP = K.cuePhase(bp, inkStart, .85-inkStart);
    VES.boardInk.draw(ctx,scene.lemo.strokes,x,y,wide,tall,inkP,palette,true);
    /* chalk dust drifting in front of the slate, kept above the tray /
       caption strip; this is the idle that carries the post-ink hold */
    ctx.fillStyle = '#e9e9d6';
    for (let i = 0; i < 34; i++) {
      const hx = Math.abs(Math.sin(i * 127.1) * 43758.5) % 1;
      const hy = Math.abs(Math.sin(i * 311.7) * 12543.8) % 1;
      const dx = slate.x + ((hx + t * .014 * (1 + (i % 3) * .6)) % 1) * slate.w;
      const dy = slate.y + (hy * .84 + Math.sin(t * .7 + i * 2.1) * .016) * slate.h;
      ctx.globalAlpha = .3 * (.45 + .55 * Math.abs(Math.sin(t * 1.5 + i * 2.6)));
      ctx.beginPath(); ctx.arc(dx, dy, u * (.0028 + (i % 4) * .0009), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* post-ink: the chalk taps the final stroke point like a teacher
       underlining the point, puffing a little dust on each tap */
    const strokes = scene.lemo.strokes || [];
    const lastStroke = strokes[strokes.length-1];
    const tapIn = K.easeOut(K.cuePhase(bp, .85, .07));
    if (tapIn > 0 && lastStroke?.points?.length) {
      const [lx,ly] = lastStroke.points[lastStroke.points.length-1];
      const tx = x + lx*wide/100, ty = y + ly*tall/100;
      const tap = Math.max(0, Math.sin(t * 6.4)) ** 2; /* 0 = touching */
      const lift = tap * u * .02, idl = K.idle(t, 5, u * .0025);
      ctx.save(); ctx.globalAlpha = tapIn;
      if (tap < .25) { /* dust puff ring on contact */
        ctx.strokeStyle = 'rgba(233,233,214,.5)'; ctx.lineWidth = u * .0022;
        ctx.beginPath();
        ctx.arc(tx, ty, u * (.012 + (.25-tap) * .05), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.translate(tx + lift * .7 + idl.x, ty - lift + idl.y);
      ctx.rotate(-.72 - tap * .14);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; /* soft shadow on the slate */
      ctx.fillRect(u * .006, -u * .004, u * .075, u * .015);
      ctx.fillStyle = palette[lastStroke.ink] || palette.main;
      ctx.beginPath(); /* worn tip at the tap point, body trailing up-right */
      ctx.moveTo(0, 0); ctx.lineTo(u * .02, -u * .0075);
      ctx.lineTo(u * .085, -u * .0075); ctx.lineTo(u * .085, u * .0075);
      ctx.lineTo(u * .02, u * .0075); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      ctx.fillRect(u * .02, u * .002, u * .065, u * .0055);
      ctx.restore();
    }
    ctx.restore();
  }});
})();
