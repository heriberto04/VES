/* One uninterrupted line on paper, carried across beat boundaries. */
(() => {
  const ink = '#211c18';
  const {draw} = VES.boardInk;

  VES.registerStyle('lemo:one-line', {draw(ctx, w, h, scene, t, progress) {
    const unit = Math.min(w,h), vertical = h > w;
    /* Authored points live in a square 0-100 space. Keep the mapping
       near-square (at most ~18% stretch in landscape, where the line
       travels left-to-right) so circles stay circles and figures keep
       their proportions; size the box to fill the caption-safe stage. */
    const tall = h * (vertical ? .64 : .72);
    const boxW = Math.min(w * .96, tall * (vertical ? .94 : 1.18));
    const boxX = (w - boxW) / 2;
    const y = h * (vertical ? .16 : .12);
    const paper = ctx.createLinearGradient(0,0,w,h);
    paper.addColorStop(0,'#f1e9dc');
    paper.addColorStop(.49,'#faf5e9');
    paper.addColorStop(1,'#eee6d7');
    ctx.fillStyle = paper;
    ctx.fillRect(0,0,w,h);
    /* paper mottling + vignette, anchored to the sheet */
    const vig = ctx.createRadialGradient(w/2,h*.44,unit*.3,w/2,h*.44,Math.max(w,h)*.78);
    vig.addColorStop(0,'rgba(255,252,240,0)');
    vig.addColorStop(1,'rgba(146,118,80,.20)');
    ctx.fillStyle = vig;
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = 'rgba(120,96,64,.10)';
    let seed = 913;
    for (let i = 0; i < 260; i++) {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      const fx = (seed % 1000)/1000, fy = ((seed>>>12) % 1000)/1000;
      ctx.fillRect(fx*w, fy*h, 1+((seed>>>22)%7), 1);
    }
    const old = window.__PREV_SCENE__;
    const continues = old?.visualStyle==='lemo:one-line';
    const cross = continues ? Math.min(.56,scene.durationSec*.23) : 0;
    const pan = cross ? Math.min(1,t / cross) : 1;
    const offset = (1-pan*pan*(3-2*pan)) * w;
    const palette = {main:ink, process:ink, accent:'#c0392b'}; /* one accent, used once */
    // The aligned endpoints and the visible connector keep the nib on paper.
    let nib;
    if (continues && pan < 1) {
      draw(ctx,old.lemo.strokes,offset-w+boxX,y,boxW,tall,1,palette);
      /* connector joins the old endpoint [96,50] to the new start [4,50] */
      const start = offset - w + boxX + boxW*.96;
      const finish = start + ((offset + boxX + boxW*.04) - start) * pan;
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.min(boxW,tall)/100*.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(start,y+tall/2);
      ctx.lineTo(finish,y+tall/2);
      ctx.stroke();
      nib = {x:finish,y:y+tall/2};
    } else {
      const bp = progress == null ? Math.min(1, t/Math.max(1,scene.durationSec||5)) : Math.max(0,Math.min(1,progress));
      // Decelerate into the final dot. The endpoint is reached just
      // before the next sheet enters, rather than freezing at 90%.
      const reveal = Math.min(1, Math.max(0, bp/.99));
      if (continues) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = Math.min(boxW,tall)/100*.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0,y+tall/2);
        ctx.lineTo(boxX + boxW*.04,y+tall/2);
        ctx.stroke();
      }
      nib = draw(ctx,scene.lemo.strokes,boxX,y,boxW,tall,reveal,palette);
    }
    /* board-ink returns no nib once every stroke is complete; park the
       idle pulse on the contract endpoint [96,50] for the final hold */
    if (!nib) { const st2 = scene.lemo.strokes || [];
      const last = st2[st2.length-1];
      if (last?.points?.length) { const [lx,ly] = last.points[last.points.length-1];
        nib = { x: boxX + lx*boxW/100, y: y + ly*tall/100 }; } }
    if (nib) {
      /* soft wedge of pen shadow trailing from the contact point, plus
         the tiny pooled-ink dot where the nib touches the paper */
      ctx.save();
      ctx.translate(nib.x,nib.y);
      ctx.rotate(-.42);
      const sh = ctx.createLinearGradient(0,0,unit*.17,0);
      sh.addColorStop(0,'rgba(48,44,37,.26)');
      sh.addColorStop(1,'rgba(48,44,37,0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.lineTo(unit*.12,-unit*.016);
      ctx.lineTo(unit*.12,unit*.026);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(nib.x,nib.y,Math.max(1.6,unit*.0045),0,Math.PI*2);
      ctx.fill();
      /* a stop leaves a pooled blot, not a pulse ring */
    }
  }});
})();
