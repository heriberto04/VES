/* Marker marks on a glossy board, with adjacent regions on the same surface. */
(() => {
  const palette = {main:'#23262c',process:'#2a5cb3',accent:'#c95d41'};
  function marker(ctx, nib, unit, lift = 0) {
    const {x,y,color} = nib;
    ctx.save();
    /* lift pulls the tip off the board along the marker's own axis */
    ctx.translate(x + lift * .74, y - lift * .67);
    ctx.rotate(-.73 - lift / Math.max(unit, 1) * 2.2);
    ctx.fillStyle = '#0002';
    ctx.beginPath();
    ctx.ellipse(unit * .055, unit * .018, unit * .04, unit * .009, 0, 0, Math.PI * 2);
    ctx.fill();
    /* nib tip exactly at the stroke end; body segments butt-join */
    ctx.fillStyle = '#262629';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(unit * .018, -unit * .006);
    ctx.lineTo(unit * .018, unit * .006); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e7e3dd';
    ctx.fillRect(unit * .018, -unit * .009, unit * .062, unit * .018);
    ctx.fillStyle = color;
    ctx.fillRect(unit * .08, -unit * .011, unit * .042, unit * .022);
    ctx.restore();
  }

  VES.registerStyle('lemo:whiteboard', {draw(ctx, w, h, scene, t, progress) {
    /* beat progress: ink spread across ~85% of the beat, then the
       marker taps/idles instead of vanishing into a frozen hold */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const K = window.VESKit;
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

    /* authored 0-100 board coordinates are square: map them onto a
       square region (at most ~10% stretch) so circles and figures keep
       their proportions in both orientations */
    const tall = Math.min(h*(vertical?.6:.74), w*(vertical?.92:1.06));
    const wide = tall*(vertical?.96:1.1);
    const left = (w-wide)/2, top = h*(vertical?.12:.07);
    /* board contents ride a slow camera drift, clipped above the tray
       so magnets/eraser/caption zone stay put */
    ctx.save();
    ctx.beginPath(); ctx.rect(0, h * .03, w, h * .83); ctx.clip();
    K.applyCamera(ctx, K.cameraDrift(t, bp, 7), w / 2, top + tall * .44, unit);
    /* ghosts of old lessons, barely-there grey under the live ink */
    ctx.save();
    ctx.strokeStyle = 'rgba(90,105,125,.09)';
    ctx.lineWidth = unit*.006; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(left+wide*.16, top+tall*.2, unit*.055, .4, 5.6); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(left+wide*.72, top+tall*.86);
    ctx.quadraticCurveTo(left+wide*.84, top+tall*.78, left+wide*.93, top+tall*.84);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(left+wide*.9, top+tall*.8); ctx.lineTo(left+wide*.93, top+tall*.84);
    ctx.lineTo(left+wide*.885, top+tall*.855); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(left+wide*.08, top+tall*(.62+i*.07));
      ctx.lineTo(left+wide*(.24-i*.04), top+tall*(.62+i*.07));
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    if (continuation && offset > 0) VES.boardInk.draw(ctx,old.lemo.strokes,left+offset-w,top,wide,tall,1,palette);
    /* strokes finish at 85% of the beat; a continuation only delays start */
    const inkStart = continuation ? Math.min(.12, .5/Math.max(1,scene.durationSec||5)) : .02;
    const inkP = K.cuePhase(bp, inkStart, .85-inkStart);
    const nib = VES.boardInk.draw(ctx,scene.lemo.strokes,left+offset,top,wide,tall,inkP,palette);
    ctx.restore();
    if (nib) marker(ctx,nib,unit);
    else if (inkP >= 1) {
      /* post-ink: marker stays and taps the final stroke point (with a
         small ink ring on contact) instead of disappearing */
      const strokes = scene.lemo.strokes || [];
      const lastStroke = strokes[strokes.length-1];
      if (lastStroke?.points?.length) {
        const [lx,ly] = lastStroke.points[lastStroke.points.length-1];
        const tx = left+offset + lx*wide/100, ty = top + ly*tall/100;
        const tap = Math.max(0, Math.sin(t * 6.4 + 1.2)) ** 2;
        const idl = K.idle(t, 9, unit * .0025);
        ctx.save();
        ctx.globalAlpha = K.easeOut(K.cuePhase(bp, .85, .07));
        if (tap < .25) {
          ctx.strokeStyle = palette[lastStroke.ink] || palette.main;
          ctx.globalAlpha *= .45; ctx.lineWidth = unit * .0022;
          ctx.beginPath();
          ctx.arc(tx, ty, unit * (.011 + (.25-tap) * .045), 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = K.easeOut(K.cuePhase(bp, .85, .07));
        }
        marker(ctx, {x: tx + idl.x, y: ty + idl.y,
                     color: palette[lastStroke.ink] || palette.main},
               unit, tap * unit * .022);
        ctx.restore();
      }
    }
    ctx.restore(); /* end camera-clipped board contents */
    /* glossy magnets holding the board's top corners, cast shadow first */
    for (const [i,x] of [w*.10,w*.88].entries()) {
      const my = h*.075, mr = unit*.024;
      ctx.beginPath();
      ctx.fillStyle = 'rgba(35,38,44,.22)';
      ctx.ellipse(x+mr*.35, my+mr*.55, mr*.95, mr*.5, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = i ? '#2a5cb3' : '#df715a';
      ctx.arc(x,my,mr,0,Math.PI*2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.arc(x-mr*.35,my-mr*.4,mr*.3,0,Math.PI*2);
      ctx.fill();
    }
    /* felt eraser resting on the tray */
    ctx.save();
    ctx.translate(w*.78, h*.87-unit*.02);
    ctx.fillStyle = 'rgba(35,38,44,.18)';
    ctx.fillRect(-unit*.055, unit*.012, unit*.12, unit*.008);
    ctx.fillStyle = '#8a6a4a';
    ctx.fillRect(-unit*.06, -unit*.026, unit*.12, unit*.026);
    ctx.fillStyle = '#4a4d52';
    ctx.fillRect(-unit*.06, 0, unit*.12, unit*.014);
    ctx.restore();
    /* continuous motion: glare drifting across the board + dust motes
       catching it, both kept above the tray / caption strip */
    ctx.save();
    const glareX = (((t * .09) % 1.4) - .2) * w;
    const glare = ctx.createLinearGradient(glareX - unit * .18, 0, glareX + unit * .18, 0);
    glare.addColorStop(0, 'rgba(0,0,0,0)'); glare.addColorStop(.5, 'rgba(150,175,200,.11)');
    glare.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glare; ctx.fillRect(0, 0, w, h * .865); /* edges land on frame/tray, no hard slab */
    ctx.fillStyle = '#7d8ea3';
    for (let i = 0; i < 26; i++) {
      const hx = Math.abs(Math.sin(i * 149.3) * 28001.8) % 1;
      const hy = Math.abs(Math.sin(i * 271.9) * 12543.8) % 1;
      const dx = ((hx + t * .013 * (1 + (i % 3) * .6)) % 1) * w;
      const dy = h * (.1 + hy * .68) + Math.sin(t * .7 + i * 2.3) * unit * .012;
      ctx.globalAlpha = .22 * (.45 + .55 * Math.abs(Math.sin(t * 1.5 + i * 2.9)));
      ctx.beginPath(); ctx.arc(dx, dy, unit * (.0024 + (i % 4) * .0008), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }});
})();
