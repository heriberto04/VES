/* A modular poster system: typography and flat blocks move on exact grid subdivisions. */
(() => {
  const clamp = v => Math.max(0,Math.min(1,v));
  const ink = '#141414', paper = '#f2f0ea', signal = '#d52b23';

  VES.registerStyle('lemo:swiss-motion', {draw(ctx, w, h, scene, t) {
    const {marker, note, modules} = scene.lemo;
    const vertical = h > w, unit = Math.min(w,h);
    const left=w*.065, top=h*(vertical?.365:.13);
    const width=w*(vertical?.87:.595); const height=width/12*8;
    const x=vertical?left:w*.36;
    const cw=width/12, ch=height/8;
    ctx.fillStyle = paper;
    ctx.fillRect(0,0,w,h);
    const grid = clamp(t/.32);
    for(const [index,block] of modules.entries()){
      const start=.12+index*.11;
      const enter=clamp((t-start)/.21);
      const snap=enter*enter*(3-2*enter);
      const [col,row,cols,rows]=block.cells;
      ctx.fillStyle=block.tone==='signal'?signal:block.tone==='secondary'?'#bcb8ad':ink;
      ctx.fillRect(x+col*cw,top+row*ch,Math.max(0,cols*cw*snap),rows*ch);
    }
    /* grid rules read on the paper as well as across the modules:
       hairlines in ink, a stronger rule every four columns */
    for(let i=0;i<=12;i++){
      ctx.fillStyle = i%4===0 ? 'rgba(20,20,20,.34)' : 'rgba(20,20,20,.15)';
      ctx.fillRect(x+cw*i-.5,top,1,height*grid);
      ctx.fillStyle = 'rgba(242,240,234,.5)';
      ctx.fillRect(x+cw*i+.5,top,1,height*grid);
    }
    for(let i=0;i<=8;i++){
      ctx.fillStyle = i%4===0 ? 'rgba(20,20,20,.34)' : 'rgba(20,20,20,.15)';
      ctx.fillRect(x,top+ch*i-.5,width*grid,1);
      ctx.fillStyle = 'rgba(242,240,234,.5)';
      ctx.fillRect(x,top+ch*i+.5,width*grid,1);
    }
    ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.4, unit*.003);
    ctx.strokeRect(x,top,width,height);
    /* column numbers above the grid, footer meta below it */
    ctx.fillStyle = ink;
    ctx.font=`600 ${unit*.018}px sans-serif`;
    ctx.textAlign='center';
    for(let i=0;i<12;i++) ctx.fillText(String(i+1), x+cw*(i+.5), top-unit*.018);
    ctx.textAlign='left';
    ctx.font=`600 ${unit*.02}px sans-serif`;
    ctx.fillText('12 × 8', x, top+height+unit*.045);
    ctx.fillStyle = signal;
    ctx.fillRect(x+width-unit*.11, top+height+unit*.028, unit*.028, unit*.028);
    ctx.fillStyle = ink;
    ctx.fillText('SIGNAL', x+width-unit*.07, top+height+unit*.045);
    ctx.fillRect(x, top+height+unit*.062, width, Math.max(1, unit*.002));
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
    const wrapText=(text,maxW)=>{const words=String(text||'').split(' ');const lines=[];let line='';
      for(const word of words){const test=line?line+' '+word:word;
        if(ctx.measureText(test).width>maxW&&line){lines.push(line);line=word;}else line=test;}
      if(line)lines.push(line);return lines.slice(0,3);};
    wrapText(scene.title,headingW).forEach((line,i)=>
      ctx.fillText(line,left,h*(vertical?.222:.435)+i*unit*.052));
    ctx.fillRect(left,h*(vertical?.248:.482),headingW,unit*.002);
    ctx.fillStyle=signal;
    ctx.fillRect(left,h*(vertical?.248:.482),unit*.07,unit*.006);
    ctx.fillStyle=ink;
    ctx.font=`500 ${unit*.026}px sans-serif`;
    wrapText(note,headingW).forEach((line,i)=>
      ctx.fillText(line,left,h*(vertical?.282:.53)+i*unit*.036));
  }});
})();
