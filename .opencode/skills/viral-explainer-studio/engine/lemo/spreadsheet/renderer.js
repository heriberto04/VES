/* Fictional spreadsheet shell. Numeric results use a closed set of local operations. */
(() => {
  const operations={
    SUM: values=>values.reduce((a,b)=>a+b,0),
    AVERAGE: values=>values.reduce((a,b)=>a+b,0)/values.length,
    MIN: values=>Math.min(...values),
    MAX: values=>Math.max(...values),
    COUNT: values=>values.length,
  };
  const ink='#232420', shell='#e5e5df', ruled='#d7d7d0', sea='#a4bddd';
  const fmt=v=>String(Number(v.toPrecision(7)));
  VES.registerStyle('lemo:spreadsheet',{draw(ctx,w,h,scene,t,progress){
    const {functionName,values,label}=scene.lemo;
    const u=Math.min(w,h),vertical=h>w;
    const x=w*.043,y=h*.075,bottom=h*(vertical?.665:.715),width=w*.914;
    const titleH=u*.067,barH=u*.059,footerH=u*.042,rowHeader=u*.046;
    const gridY=y+titleH+barH,gridH=bottom-gridY-footerH;
    const columns=vertical?4:7,colW=(width-rowHeader)/columns;
    const rowH=Math.min(colW/2.9,gridH/(values.length+4));
    const rows=Math.floor(gridH/rowH);
    const gridX=x+rowHeader, formula=`=${functionName}(A2:A${values.length+1})`;
    const typed=clamp((t-.09)/Math.min(.96,scene.durationSec*.42));
    const result=fmt(operations[functionName](values));
    ctx.fillStyle='#b1b5b6';ctx.fillRect(0,0,w,h);
    ctx.fillStyle=shell;ctx.fillRect(x,y,width,bottom-y);
    ctx.fillStyle='#353f4c';ctx.fillRect(x,y,width,titleH);
    ctx.fillStyle='#fff';ctx.font=`600 ${u*.029}px sans-serif`;
    ctx.fillText(scene.title,x+u*.021,y+titleH*.66,width*.89);
    ctx.fillStyle='#fff';ctx.fillRect(gridX,y+titleH,width-rowHeader,barH);
    ctx.fillStyle=ink;ctx.font=`600 ${u*.026}px monospace`;
    ctx.fillText('B2',x+u*.007,y+titleH+barH*.67,rowHeader*.80);
    const visible=formula.slice(0,Math.ceil(typed*formula.length));
    ctx.fillText(`fx  ${visible}${typed<1 && Math.floor(t*8)%2===0?'|':''}`,
      gridX+u*.019,y+titleH+barH*.67,width-rowHeader-u*.035);
    ctx.save();
    ctx.beginPath();ctx.rect(x,gridY,width,gridH);ctx.clip();
    ctx.fillStyle='#fff';ctx.fillRect(gridX,gridY+rowH,width-rowHeader,gridH);
    ctx.fillStyle=shell;ctx.fillRect(gridX,gridY,width-rowHeader,rowH);
    ctx.strokeStyle=ruled;ctx.lineWidth=Math.max(1,u*.001);
    for(let c=0;c<=columns;c++){
      ctx.beginPath();ctx.moveTo(gridX+c*colW,gridY);ctx.lineTo(gridX+c*colW,gridY+gridH);ctx.stroke();
      if(c<columns){
        ctx.fillStyle=ink;ctx.font=`600 ${Math.min(rowH*.64,u*.024)}px monospace`;
        ctx.fillText(String.fromCharCode(65+c),gridX+(c+.48)*colW,gridY+rowH*.75);
      }
    }
    for(let r=1;r<=rows+1;r++){
      ctx.beginPath();ctx.moveTo(x,gridY+r*rowH);ctx.lineTo(x+width,gridY+r*rowH);ctx.stroke();
      ctx.fillStyle=ink;ctx.font=`${Math.min(rowH*.60,u*.021)}px monospace`;
      ctx.fillText(String(r),x+u*.007,gridY+(r+.72)*rowH,rowHeader*.8);
    }
    ctx.font=`600 ${rowH*.60}px monospace`;
    ctx.fillText('INPUT',gridX+u*.013,gridY+rowH*1.72,colW-u*.024);
    ctx.fillText('RESULT',gridX+colW+u*.013,gridY+rowH*1.72,colW-u*.024);
    for(const [i,value] of values.entries()){
      const cy=gridY+(i+2)*rowH;
      if(typed===1 && progress>=.32+i*.021){
        ctx.fillStyle=value>=0?sea:'#edb0a6';ctx.fillRect(gridX+1,cy+1,colW-2,rowH-2);
      }
      ctx.fillStyle=ink;ctx.fillText(fmt(value),gridX+u*.013,cy+rowH*.72,colW-u*.024);
    }
    const sx=gridX+colW,sy=gridY+rowH*2;
    if(typed===1){
      ctx.fillStyle='#b9e195';ctx.fillRect(sx+1,sy+1,colW-2,rowH-2);
      ctx.fillStyle=ink;ctx.fillText(result,sx+u*.013,sy+rowH*.72,colW-u*.024);
    }
    ctx.strokeStyle='#224837';ctx.lineWidth=u*.0026;ctx.strokeRect(sx,sy,colW,rowH);
    ctx.fillStyle='#224837';ctx.fillRect(sx+colW-u*.007,sy+rowH-u*.007,u*.014,u*.014);
    ctx.restore();
    ctx.fillStyle=ink;ctx.font=`600 ${u*.023}px sans-serif`;
    ctx.fillText(`Sheet 1   /   ${label}`,x+u*.016,bottom-footerH*.30,width-u*.032);
  }});
  function clamp(n){return Math.max(0,Math.min(1,n));}
})();
