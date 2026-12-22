/* A modular poster system: typography and flat blocks move on exact grid subdivisions. */
(() => {
  const clamp = v => Math.max(0,Math.min(1,v));
  const ink = '#141414', paper = '#f2f0ea', signal = '#d52b23';

  VES.registerStyle('lemo:swiss-motion', {draw(ctx, w, h, scene, t) {
    const {marker, note, modules} = scene.lemo;
    const vertical = h > w, unit = Math.min(w,h);
    const left=w*.065, top=h*(vertical?.34:.14);
    const width=w*(vertical?.87:.58), height=h*(vertical?.33:.63);
    const x=vertical?left:w*.36;
    const cw=width/12, ch=height/8;
    ctx.fillStyle = paper;
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = '#ddd9d0';
    const grid = clamp(t/.32);
    for(let i=0;i<=12;i++) ctx.fillRect(x+cw*i,top,unit*.0009,height*grid);
    for(let i=0;i<=8;i++) ctx.fillRect(x,top+ch*i,width*grid,unit*.0009);
    for(const [index,block] of modules.entries()){
      const start=.12+index*.11;
      const enter=clamp((t-start)/.21);
      const snap=enter*enter*(3-2*enter);
      const [col,row,cols,rows]=block.cells;
      ctx.fillStyle=block.tone==='signal'?signal:block.tone==='secondary'?'#bcb8ad':ink;
      ctx.fillRect(x+col*cw,top+row*ch,Math.max(0,cols*cw*snap-cw*.13),rows*ch-ch*.14);
    }
    const headingY=h*(vertical?.151:.33), headingW=w*(vertical?.84:.275);
    ctx.fillStyle=ink;
    ctx.font=`850 ${unit*(vertical?.155:.222)}px sans-serif`;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left-1,headingY-unit*.23,headingW+1,unit*.255*clamp(t/.36));
    ctx.clip();
    ctx.fillText(marker,left,headingY,headingW);
    ctx.restore();
    ctx.font=`700 ${unit*.043}px sans-serif`;
    ctx.fillText(scene.title,left,h*(vertical?.222:.435),headingW);
    ctx.fillRect(left,h*(vertical?.248:.482),headingW,unit*.002);
    ctx.font=`500 ${unit*.026}px sans-serif`;
    ctx.fillText(note,left,h*(vertical?.282:.53),headingW);
  }});
})();
