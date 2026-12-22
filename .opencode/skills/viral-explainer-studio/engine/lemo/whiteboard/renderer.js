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
    const inkTime = Math.max(0,(progress * scene.durationSec - (continuation ? .5 : 0)) /
      Math.max(.15,scene.durationSec*.78 - (continuation ? .5 : 0)));
    const nib = VES.boardInk.draw(ctx,scene.lemo.strokes,left+offset,top,wide,tall,Math.min(1,inkTime),palette);
    ctx.restore();
    if (nib) marker(ctx,nib,unit);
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
  }});
})();
