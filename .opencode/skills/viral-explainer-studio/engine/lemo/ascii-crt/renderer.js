/* A monochrome terminal: actual authored glyphs, emitted at a fixed cell spacing. */
(() => {
  const phosphors={
    amber:{dark:'#160e07',dim:'#875222',ink:'#ffc17b',hot:'#ffe7bd'},
    green:{dark:'#07130c',dim:'#2b6b40',ink:'#94f39f',hot:'#d7ffcd'},
  };
  VES.registerStyle('lemo:ascii-crt',{draw(ctx,w,h,scene,t,progress){
    const model=scene.lemo, palette=phosphors[model.phosphor],u=Math.min(w,h);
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
    const size=type*(1+.05*Math.sin(Math.PI*progress));
    const artLeft=left+(width-cols*step)/2;
    const artTop=content+Math.max(0,(availH-model.rows.length*leading)/2)+type*.72;
    const display=[`> ${model.prompt}`,...model.rows].join('\n');
    /* type-on completes by 80% of the scene whatever its length */
    const p=progress==null?Math.min(1,t/Math.max(1,scene.durationSec||5)):progress;
    const emitted=Math.floor(Math.min(1,p/.8)*display.length);
    const rows=display.slice(0,emitted).split('\n');
    ctx.fillStyle=palette.hot;
    ctx.font=`600 ${u*.037}px monospace`;
    ctx.fillText(scene.title,left,header,width);
    ctx.fillStyle=palette.dim;ctx.fillRect(left,header+u*.026,width,u*.0015);
    ctx.font=`${size}px monospace`;
    ctx.shadowColor=palette.ink;
    ctx.shadowBlur=u*.008;
    for(const [r,row] of rows.entries()){
      const y=artTop+r*leading;
      for(let c=0;c<row.length;c++){
        if(row[c]===' ')continue;
        ctx.fillStyle=r===0?palette.hot:'.:-'.includes(row[c])?palette.dim:palette.ink;
        ctx.fillText(row[c],artLeft+c*step,y);
      }
    }
    if(Math.floor(t*2)%2===0){
      const current=rows.at(-1);
      ctx.fillStyle=palette.ink;
      ctx.fillRect(artLeft+current.length*step,artTop+(rows.length-1)*leading-type*.70,step*.81,type*.80);
    }
    ctx.shadowBlur=0;
    ctx.fillStyle=palette.dim;
    ctx.fillRect(left,status-u*.032,width,u*.0018);
    ctx.font=`600 ${u*.027}px monospace`;
    ctx.fillStyle=palette.ink;
    ctx.fillText(`LOG   ${model.status}`,left,status+u*.002,width);
    ctx.fillStyle='#0003';
    for(let y=top;y<bottom;y+=Math.max(3,u*.004)) ctx.fillRect(0,y,w,1);
    /* glass: corner falloff + a faint diagonal reflection, kept off text */
    const vig=ctx.createRadialGradient(w*.5,(top+bottom)/2,Math.min(w,h)*.34,w*.5,(top+bottom)/2,Math.max(w,h)*.72);
    vig.addColorStop(0,'rgba(0,0,0,0)');vig.addColorStop(1,'rgba(0,0,0,.5)');
    ctx.fillStyle=vig;ctx.fillRect(0,0,w,h);
    ctx.save();ctx.globalAlpha=.022;ctx.fillStyle='#fff';
    ctx.beginPath();
    ctx.moveTo(w*.66,top);ctx.lineTo(w*.84,top);ctx.lineTo(w*.64,bottom);ctx.lineTo(w*.5,bottom);
    ctx.closePath();ctx.fill();ctx.restore();
    ctx.restore();
  }});
})();
