/* One uninterrupted line on paper, carried across beat boundaries. */
(() => {
  const ink = '#211c18';
  const {draw} = VES.boardInk;

  VES.registerStyle('lemo:one-line', {draw(ctx, w, h, scene, t, progress) {
    const unit = Math.min(w,h);
    const y = h*.17, tall = h*.53;
    const paper = ctx.createLinearGradient(0,0,w,h);
    paper.addColorStop(0,'#f1e9dc');
    paper.addColorStop(.49,'#faf5e9');
    paper.addColorStop(1,'#eee6d7');
    ctx.fillStyle = paper;
    ctx.fillRect(0,0,w,h);
    const old = window.__PREV_SCENE__;
    const continues = old?.visualStyle==='lemo:one-line';
    const cross = continues ? Math.min(.56,scene.durationSec*.23) : 0;
    const pan = cross ? Math.min(1,t / cross) : 1;
    const offset = (1-pan*pan*(3-2*pan)) * w;
    const palette = {main:ink};
    // The aligned endpoints and the visible connector keep the nib on paper.
    let nib;
    if (continues && pan < 1) {
      draw(ctx,old.lemo.strokes,offset-w,y,w,tall,1,palette);
      const start = offset - w*.04;
      const finish = start + w*.08*pan;
      ctx.strokeStyle = ink;
      ctx.lineWidth = unit*.007;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(start,y+tall/2);
      ctx.lineTo(finish,y+tall/2);
      ctx.stroke();
      nib = {x:finish,y:y+tall/2};
    } else {
      const reveal = Math.min(1,Math.max(0,(t-cross)/Math.max(.12,scene.durationSec*.9-cross)));
      if (continues) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = unit*.007;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0,y+tall/2);
        ctx.lineTo(w*.04,y+tall/2);
        ctx.stroke();
      }
      nib = draw(ctx,scene.lemo.strokes,0,y,w,tall,reveal,palette);
    }
    if (nib) {
      ctx.save();
      ctx.translate(nib.x,nib.y);
      ctx.rotate(-.42);
      ctx.filter = `blur(${unit*.008}px)`;
      ctx.fillStyle = '#302c2540';
      ctx.beginPath();
      ctx.ellipse(unit*.048, 0, unit*.057, unit*.007, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.restore();
    }
  }});
})();
