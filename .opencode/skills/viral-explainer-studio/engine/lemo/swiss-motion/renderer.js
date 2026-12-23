/* A modular poster system: typography and flat blocks move on exact grid subdivisions. */
(() => {
  const clamp = v => Math.max(0,Math.min(1,v));
  const K = window.VESKit;
  const ink = '#141414', paper = '#f2f0ea', signal = '#d52b23';

  VES.registerStyle('lemo:swiss-motion', {draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const {marker, note, modules} = scene.lemo;
    const vertical = h > w, unit = Math.min(w,h);
    const st = K.stage(w, h);
    const left=w*.065, top=h*(vertical?.365:.13);
    /* caption-safe: grid + footer + signal bar all end above noteY
       in both orientations (landscape footer used to sit at 85-90%) */
    const height=Math.min(w*(vertical?.87:.595)/12*8, st.noteY-top-unit*.105);
    const width=height/8*12;
    const x=vertical?left:Math.min(w*.36, w*.965-width);
    const cw=width/12, ch=height/8;
    ctx.fillStyle = paper;
    ctx.fillRect(0,0,w,h);
    const grid = K.cuePhase(bp,0,.4);
    for(const [index,block] of modules.entries()){
      const cue=K.resolveCue(block,index,{});
      const enter=cue!=null?K.cuePhase(bp,cue,.18)
        :K.spreadStagger(bp,index,modules.length);
      const snap=enter*enter*(3-2*enter);
      const [col,row,cols,rows]=block.cells;
      ctx.fillStyle=block.tone==='signal'?signal:block.tone==='secondary'?'#bcb8ad':ink;
      ctx.fillRect(x+col*cw,top+row*ch,Math.max(0,cols*cw*snap),rows*ch);
      /* idle: inner field breathes; outline marks the narrated module */
      if(snap>0){
        ctx.save();
        ctx.globalAlpha=(.1+.12*(.5+.5*Math.sin(t*2+index*1.7)))*snap;
        ctx.fillStyle=block.tone==='secondary'?ink:paper;
        const inset=unit*.008;
        ctx.fillRect(x+col*cw+inset,top+row*ch+inset,
          Math.max(0,cols*cw*snap-inset*2),rows*ch-inset*2);
        const hl=K.highlightTravel(bp,index,modules.length);
        if(hl>.02){
          ctx.globalAlpha=hl*.85; ctx.strokeStyle=signal;
          ctx.lineWidth=Math.max(2,unit*.0045);
          ctx.strokeRect(x+col*cw+1,top+row*ch+1,cols*cw*snap-2,rows*ch-2);
        }
        ctx.restore();
      }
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
    for(let i=0;i<12;i++){
      ctx.save(); ctx.globalAlpha=K.cuePhase(bp,.05+i*.045,.18);
      ctx.fillText(String(i+1), x+cw*(i+.5), top-unit*.018); ctx.restore();
    }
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
    let markerSize=unit*(vertical?.155:.222);
    ctx.font=`850 ${markerSize}px sans-serif`;
    while(ctx.measureText(marker).width>headingW && markerSize>unit*.05){
      markerSize*=.94; ctx.font=`850 ${markerSize}px sans-serif`;
    }
    ctx.save();
    ctx.beginPath();
    /* clip box clears the full glyph height so the marker never clips */
    ctx.rect(left-1,headingY-unit*.245,headingW+2,unit*.275*K.cuePhase(bp,0,.45));
    ctx.clip();
    ctx.fillText(marker,left,headingY,headingW);
    ctx.restore();
    ctx.font=`700 ${unit*.043}px sans-serif`;
    const wrapText=(text,maxW)=>{const words=String(text||'').split(' ');const lines=[];let line='';
      for(const word of words){const test=line?line+' '+word:word;
        if(ctx.measureText(test).width>maxW&&line){lines.push(line);line=word;}else line=test;}
      if(line)lines.push(line);return lines.slice(0,3);};
    wrapText(scene.title,headingW).forEach((line,i)=>{
      ctx.save(); ctx.globalAlpha=K.cuePhase(bp,.2+i*.1,.2);
      ctx.fillText(line,left,h*(vertical?.222:.435)+i*unit*.052); ctx.restore();
    });
    ctx.fillRect(left,h*(vertical?.248:.482),headingW,unit*.002);
    ctx.fillStyle=signal;
    ctx.fillRect(left,h*(vertical?.248:.482),unit*.07*K.cuePhase(bp,.3,.3),unit*.006);
    ctx.fillStyle=ink;
    ctx.font=`500 ${unit*.026}px sans-serif`;
    wrapText(note,headingW).forEach((line,i)=>{
      ctx.save(); ctx.globalAlpha=K.cuePhase(bp,.45+i*.1,.2);
      ctx.fillText(line,left,h*(vertical?.282:.53)+i*unit*.036); ctx.restore();
    });
    /* continuous motion: signal bar travels INSIDE the grid's foot
       row (paper halo keeps it readable over ink modules), never in
       the caption zone below noteY */
    ctx.save();
    const barX=x+((t*.08)%1)*(width-unit*.09);
    const barY=top+height-unit*.024;
    ctx.fillStyle=paper;
    ctx.fillRect(barX-unit*.004,barY-unit*.004,unit*.098,unit*.018);
    ctx.fillStyle=signal;
    ctx.fillRect(barX,barY,unit*.09,unit*.01);
    ctx.restore();
  }});
})();
