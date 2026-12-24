/* A monochrome terminal: actual authored glyphs, emitted at a fixed cell spacing. */
(() => {
  const phosphors={
    amber:{dark:'#160e07',dim:'#875222',ink:'#ffc17b',hot:'#ffe7bd'},
    green:{dark:'#07130c',dim:'#2b6b40',ink:'#94f39f',hot:'#d7ffcd'},
    white:{dark:'#0c0d0e',dim:'#5a5e63',ink:'#d8dade',hot:'#ffffff'},
  };
  VES.registerStyle('lemo:ascii-crt',{draw(ctx,w,h,scene,t,progress){
    const model=scene.lemo, palette=phosphors[model.phosphor],u=Math.min(w,h),K=window.VESKit;
    const margin=u*.038, top=h*(h>w?.05:.045), bottom=h*(h>w?.86:.88);
    ctx.fillStyle='#181818';
    ctx.fillRect(0,0,w,h);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(margin,top,w-2*margin,bottom-top,u*.052);
    ctx.clip();
    const glass=ctx.createRadialGradient(w*.52,h*.39,0,w*.5,h*.47,Math.max(w,h)*.59);
    glass.addColorStop(0,palette.dark);glass.addColorStop(.70,palette.dark);glass.addColorStop(1,'#020302');
    ctx.fillStyle=glass;ctx.fillRect(0,0,w,h);
    const left=w*.09, width=w*.82;
    const header=top+u*.085, status=bottom-u*.075;
    const cols=Math.max(12,model.prompt.length+2,...model.rows.map(row=>row.length));
    const content=header+u*.1;
    /* glyph cells scale to fill the glass between header and status,
       and the art block is centred so its parts register as one picture */
    const availH=status-u*.055-content;
    const step=Math.min(width/cols,availH/((model.rows.length+1)*1.65));
    const type=step*1.60;
    const leading=step*1.65;
    const size=type; /* characters never move off-grid or rescale */
    const artLeft=left+(width-cols*step)/2;
    const artTop=content+Math.max(0,(availH-model.rows.length*leading)/2)+type*.72;
    const display=[`> ${model.prompt}`,...model.rows].join('\n');
    /* type-on spread to 85% of the beat whatever its length */
    const p=progress==null?Math.min(1,t/Math.max(1,scene.durationSec||5)):progress;
    const emitted=Math.floor(Math.min(1,p/.85)*display.length);
    const rows=display.slice(0,emitted).split('\n');
    ctx.fillStyle=palette.hot;
    ctx.font=`600 ${u*.037}px monospace`;
    ctx.fillText(scene.title,left,header,width);
    ctx.fillStyle=palette.dim;ctx.fillRect(left,header+u*.026,width,u*.0015);
    ctx.font=`${size}px monospace`;
    ctx.shadowColor=palette.ink;
    ctx.shadowBlur=u*.008;
    for(const [r,row] of rows.entries()){
      /* brightness in discrete phosphor steps, cell to cell */
      ctx.globalAlpha=.82+.18*(Math.floor(t*2+r)%3===0?1:0);
      const y=artTop+r*leading;
      for(let c=0;c<row.length;c++){
        if(row[c]===' ')continue;
        ctx.fillStyle=r===0?palette.hot:'.:-'.includes(row[c])?palette.dim:palette.ink;
        ctx.fillText(row[c],artLeft+c*step,y);
      }
    }
    ctx.globalAlpha=1;
    if(Math.floor(t*2.4)%2===0){
      const current=rows.at(-1);
      ctx.fillStyle=palette.hot;
      ctx.fillRect(artLeft+current.length*step,artTop+(rows.length-1)*leading-type*.70,step*.9,type*.80);
    }
    /* travelling scan sweep over the art area only (caption-safe):
       keeps the tail visibly alive after type-on completes */
    const sweepY=content+((t*.16)%1)*Math.max(1,status-u*.06-content);
    const sweep=ctx.createLinearGradient(0,sweepY-u*.035,0,sweepY+u*.035);
    sweep.addColorStop(0,'rgba(255,255,255,0)');
    sweep.addColorStop(.5,'rgba(255,255,255,.035)');
    sweep.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=sweep;ctx.fillRect(left,sweepY-u*.035,width,u*.07);
    ctx.globalAlpha=.25;ctx.fillStyle=palette.ink;ctx.fillRect(left,sweepY,width,2);ctx.globalAlpha=1;
    ctx.shadowBlur=0;
    ctx.fillStyle=palette.dim;
    ctx.fillRect(left,status-u*.032,width,u*.0018);
    /* LOG strip: inverse-video tag, then the line in uppercase */
    ctx.font=`600 ${u*.027}px monospace`;
    const logW=ctx.measureText(' LOG ').width;
    ctx.fillStyle=palette.ink;ctx.fillRect(left,status-u*.03,logW,u*.04);
    ctx.fillStyle=palette.dark;ctx.fillText(' LOG ',left,status+u*.002);
    ctx.fillStyle=palette.ink;
    ctx.fillText(String(model.status||'').toUpperCase(),left+logW+u*.02,status+u*.002,width-logW-u*.02);
    /* status lamp pulsing on seconds */
    ctx.save();ctx.globalAlpha=.3+.7*K.flowPulse(t,0,1);ctx.fillStyle=palette.hot;
    ctx.beginPath();ctx.arc(left+width-u*.02,status-u*.01,u*.008,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.fillStyle='#0003';
    for(let y=top;y<bottom;y+=Math.max(3,u*.004)) ctx.fillRect(0,y,w,1);
    /* glass: corner falloff + a faint diagonal reflection, kept off text */
    const vig=ctx.createRadialGradient(w*.5,(top+bottom)/2,Math.min(w,h)*.34,w*.5,(top+bottom)/2,Math.max(w,h)*.72);
    vig.addColorStop(0,'rgba(0,0,0,0)');vig.addColorStop(1,'rgba(0,0,0,.5)');
    ctx.fillStyle=vig;ctx.fillRect(0,0,w,h);
    const refl=Math.sin(t*.5)*u*.012;
    ctx.save();ctx.globalAlpha=.02+.014*(.5+.5*Math.sin(t*.9));ctx.fillStyle='#fff';
    ctx.beginPath();
    ctx.moveTo(w*.66+refl,top);ctx.lineTo(w*.84+refl,top);ctx.lineTo(w*.64+refl,bottom);ctx.lineTo(w*.5+refl,bottom);
    ctx.closePath();ctx.fill();ctx.restore();
    ctx.restore();
  }});
})();
