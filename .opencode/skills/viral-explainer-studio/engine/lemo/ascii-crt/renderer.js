/* A monochrome terminal: actual authored glyphs, emitted at a fixed cell spacing. */
(() => {
  const phosphors={
    amber:{dark:'#160e07',dim:'#875222',ink:'#ffc17b',hot:'#ffe7bd'},
    green:{dark:'#07130c',dim:'#2b6b40',ink:'#94f39f',hot:'#d7ffcd'},
  };
  VES.registerStyle('lemo:ascii-crt',{draw(ctx,w,h,scene,t,progress){
    const model=scene.lemo, palette=phosphors[model.phosphor],u=Math.min(w,h);
    const margin=u*.038, top=h*.072, bottom=h*.84;
    ctx.fillStyle='#181818';
    ctx.fillRect(0,0,w,h);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(margin,top,w-2*margin,bottom-top,u*.052);
    ctx.clip();
    const glass=ctx.createRadialGradient(w*.52,h*.39,0,w*.5,h*.47,Math.max(w,h)*.59);
    glass.addColorStop(0,palette.dark);glass.addColorStop(.70,palette.dark);glass.addColorStop(1,'#020302');
    ctx.fillStyle=glass;ctx.fillRect(0,0,w,h);
    const left=w*.1, width=w*.8, header=h*.158, status=h*(h>w?.675:.725);
    const cols=Math.max(20,model.prompt.length+2,...model.rows.map(row=>row.length));
    const step=Math.min(width/cols,((h>w?.38:.43)*h)/(model.rows.length*1.65));
    const type=step*1.60;
    const leading=step*1.65;
    const size=type*(1+.05*Math.sin(Math.PI*progress));
    const display=[`> ${model.prompt}`,...model.rows].join('\n');
    const emitted=Math.floor(Math.min(1,t/Math.min(scene.durationSec*.65,display.length/60+.2))*display.length);
    const rows=display.slice(0,emitted).split('\n');
    const content=Math.max(h*.23,header+u*.072);
    ctx.fillStyle=palette.hot;
    ctx.font=`600 ${u*.037}px monospace`;
    ctx.fillText(scene.title,left,header,width);
    ctx.fillStyle=palette.dim;ctx.fillRect(left,header+u*.026,width,u*.0015);
    ctx.font=`${size}px monospace`;
    ctx.shadowColor=palette.ink;
    ctx.shadowBlur=u*.008;
    for(const [r,row] of rows.entries()){
      const y=content+r*leading;
      for(let c=0;c<row.length;c++){
        if(row[c]===' ')continue;
        ctx.fillStyle=r===0?palette.hot:'.:-'.includes(row[c])?palette.dim:palette.ink;
        ctx.fillText(row[c],left+c*step,y);
      }
    }
    if(Math.floor(t*2)%2===0){
      const current=rows.at(-1);
      ctx.fillStyle=palette.ink;
      ctx.fillRect(left+Math.min(cols-1,current.length)*step,content+(rows.length-1)*leading-type*.70,step*.81,type*.80);
    }
    ctx.shadowBlur=0;
    ctx.fillStyle=palette.dim;
    ctx.fillRect(left,status-u*.029,width,u*.0018);
    ctx.font=`600 ${u*.023}px monospace`;
    ctx.fillText(`LOG   ${model.status}`,left,status+u*.002,width);
    ctx.fillStyle='#0003';
    for(let y=top;y<bottom;y+=Math.max(3,u*.004)) ctx.fillRect(0,y,w,1);
    ctx.restore();
  }});
})();
