/* Original tabletop brick style adapter. Style reference: Lemo-Opuscar Brick Toy. */
(() => {
  const {lerp,smooth,wrapLines}=VES.math;
  const colors={red:'#e03632',blue:'#206cb3',yellow:'#f2cd37',
    green:'#3a9763',white:'#e7dfd4',charcoal:'#343c47'};
  let stage;

  function desk(s) {
    s.draw('box',[0,-1.04,0],[100,2,100],'#ad7b56',2);
    s.draw('box',[1.5,.20,-12],[18,.46,6.8],'#746c65');
    s.draw('box',[1.9,.58,-11.9],[16.8,.33,6.5],'#ded3bc');
    s.draw('box',[1.5,.86,-12],[17.8,.26,6.8],'#928576');
    s.draw('cylinder',[-12,.45,-8],[5,.82,5],'#797e78');
    s.draw('cylinder',[-12,2.02,-8],[4,3.9,4],'#aab7ae',1);
    s.draw('cylinder',[-12,4.00,-8],[4,.11,4],'#666e68');
    s.draw('cylinder',[-12,4.07,-8],[3.68,.025,3.68],'#473e37');
  }

  function brick(s,piece,t,duration) {
    const [x,y,z]=piece.at, [columns,rows]=piece.studs;
    const start=piece.delay*duration;
    if(t<start) return;
    const steps=Math.floor((t-start)*12)/12;
    const travel=smooth(steps/.65);
    const height=piece.height;
    const color=colors[piece.color];
    const landing=5*(1-travel) + Math.max(0,1-Math.abs((steps-.64)*8))*.12;
    const offset=travel===1?0:Math.sin((1-travel)*Math.PI/2)*2.4;
    const cx=x+offset, cy=y+landing, cz=z-offset*.5;
    s.draw('plane',[cx+.15,-.029,cz-.15],[columns+1,1,rows+1],'#734f36',3);
    s.draw('box',[cx,cy+height/2,cz],[columns-.026,height,rows-.026],color,1);
    for(let i=0;i<columns;i++) for(let j=0;j<rows;j++){
      const xStud=cx+i-(columns-1)/2,zStud=cz+j-(rows-1)/2;
      s.draw('cylinder',[xStud,cy+height+.007,zStud],[.67,.018,.67],'#3a3032');
      s.draw('cylinder',[xStud,cy+height+.092,zStud],[.61,.17,.61],color,1);
    }
  }

  VES.registerStyle('lemo:brick-toy',{draw(ctx,width,height,scene,t,progress){
    if(!stage) stage=VES.webglStage.create();
    const portrait=height>width;
    const {shot,pieces}=scene.lemo;
    const distance=portrait?25:18;
    const angle=shot==='orbit'?lerp(-.45,.54,smooth(progress)):lerp(.24,.03,progress);
    const elevation=shot==='overhead'?1.19:shot==='low'?.24:.46;
    const radius=Math.cos(elevation)*distance;
    const eye=[Math.sin(angle)*radius, Math.sin(elevation)*distance+1.4, Math.cos(angle)*radius];
    stage.begin(width,height,eye,[0,1.75,0]);
    desk(stage);
    for(const piece of pieces) brick(stage,piece,t,scene.durationSec);
    stage.composite(ctx,width,height);

    const top=height*(portrait?.13:.15),left=width*.085;
    const size=Math.round(width*(portrait?.065:.045));
    ctx.fillStyle='#fff9ee';
    ctx.font=`bold ${size}px system-ui, sans-serif`;
    ctx.lineWidth=5;
    ctx.strokeStyle='#2b2222';
    ctx.lineJoin='round';
    ctx.save();
    ctx.globalAlpha=smooth(Math.floor(t*12)/12/.33);
    const lines=wrapLines(ctx,scene.title,width*.83,2);
    for(const [i,line] of lines.entries()){
      const y=top+i*size*1.12;
      ctx.strokeText(line,left,y);ctx.fillText(line,left,y);
    }
    ctx.restore();
    window.__VES_LAYOUT_REPORT__={engine:'lemo:brick-toy',valid:true,coverage:'title bounds',
      issues:[],illustrationLabels:[{x:left,y:top-size,w:width*.83,h:size*(lines.length+.2)}]};
  }});
})();
