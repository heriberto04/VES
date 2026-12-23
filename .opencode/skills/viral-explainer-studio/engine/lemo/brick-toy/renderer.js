/* Original tabletop brick style adapter. Style reference: Lemo-Opuscar Brick Toy. */
(() => {
  const {lerp,smooth,wrapLines}=VES.math;
  const colors={red:'#c91a09',blue:'#0055bf',yellow:'#f2cd37',
    green:'#237841',white:'#f2f2ee',charcoal:'#1b2a34'};
  let stage;

  function desk(s,target,extent) {
    /* desk top surface is y=-0.04. Props sit behind the build, scaled to
       it, so they read as room landscape instead of cropped slabs at the
       frame edge (checked against the orbit sweep). */
    s.draw('box',[target[0],-1.04,target[2]],[120,2,120],'#ad7b56',2);
    const bx=target[0]+extent*.55,bz=target[2]-extent*2.35,bw=extent*.8;
    s.draw('box',[bx,.16,bz],[bw,.4,bw*.44],'#746c65');
    s.draw('box',[bx+bw*.04,.5,bz+.1],[bw*.94,.28,bw*.42],'#ded3bc');
    s.draw('box',[bx,.76,bz],[bw*.98,.24,bw*.44],'#928576');
    const mx=target[0]-extent*1.0,mz=target[2]-extent*1.8,mr=extent*.3;
    s.draw('cylinder',[mx,.07,mz],[mr*1.25,.14,mr*1.25],'#797e78');
    s.draw('cylinder',[mx,mr*.62,mz],[mr,mr*1.1,mr],'#aab7ae',1);
    s.draw('cylinder',[mx,mr*1.18,mz],[mr,.06,mr],'#666e68');
    s.draw('cylinder',[mx,mr*1.22,mz],[mr*.88,.03,mr*.88],'#473e37');
    /* mug handle: three short segments joining the wall top and bottom */
    s.draw('box',[mx-mr*.62,mr*.92,mz],[mr*.34,.16,.16],'#aab7ae',1);
    s.draw('box',[mx-mr*.76,mr*.62,mz],[.16,mr*.62,.16],'#aab7ae',1);
    s.draw('box',[mx-mr*.62,mr*.32,mz],[mr*.34,.16,.16],'#aab7ae',1);
  }

  function brick(s,piece,t,duration,pieces) {
    const [x,y,z]=piece.at, [columns,rows]=piece.studs;
    const start=piece.delay*duration;
    if(t<start) return;
    const steps=Math.floor((t-start)*12)/12;
    const travel=smooth(steps/.65);
    const height=piece.height;
    const color=colors[piece.color];
    const landing=3.1*(1-travel) + Math.max(0,1-Math.abs((steps-.64)*8))*.045;
    const offset=travel===1?0:Math.sin((1-travel)*Math.PI/2)*1.5;
    const cx=x+offset, cy=y+landing, cz=z-offset*.5;
    /* contact shadow only under grounded pieces, registered to the footprint */
    if(piece.at[1]===0)
      s.draw('plane',[cx+.12,-.029,cz-.12],[columns+.7,1,rows+.7],'#734f36',3);
    s.draw('box',[cx,cy+height/2,cz],[columns-.026,height,rows-.026],color,1);
    for(let i=0;i<columns;i++) for(let j=0;j<rows;j++){
      const xStud=cx+i-(columns-1)/2,zStud=cz+j-(rows-1)/2;
      /* a stud under a settled piece above is inside that piece: drawing
         it makes the stack look separated by a row of pegs */
      const covered=travel===1&&pieces.some(q=>q!==piece&&
        Math.abs(q.at[1]-(y+height))<.01&&
        Math.abs((x+i-(columns-1)/2)-q.at[0])<q.studs[0]/2&&
        Math.abs((z+j-(rows-1)/2)-q.at[2])<q.studs[1]/2);
      if(covered) continue;
      s.draw('cylinder',[xStud,cy+height+.007,zStud],[.67,.018,.67],'#3a3032');
      s.draw('cylinder',[xStud,cy+height+.092,zStud],[.61,.17,.61],color,1);
    }
  }

  VES.registerStyle('lemo:brick-toy',{draw(ctx,width,height,scene,t,progress){
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    if(!stage) stage=VES.webglStage.create();
    const portrait=height>width;
    const {shot,pieces}=scene.lemo;
    /* frame the authored build itself: camera distance and target derive
       from the pieces' footprint/height so the model fills the shot in
       both orientations instead of sitting small on a big desk */
    let minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9,topY=0;
    for(const p of pieces){
      minX=Math.min(minX,p.at[0]-p.studs[0]/2); maxX=Math.max(maxX,p.at[0]+p.studs[0]/2);
      minZ=Math.min(minZ,p.at[2]-p.studs[1]/2); maxZ=Math.max(maxZ,p.at[2]+p.studs[1]/2);
      topY=Math.max(topY,p.at[1]+p.height);
    }
    if(!pieces.length){minX=-2;maxX=2;minZ=-2;maxZ=2;topY=1.2;}
    const extent=Math.max(maxX-minX,maxZ-minZ,topY*1.6,3);
    const distance=extent*(portrait?2.55:1.72)+3.6;
    const target=[(minX+maxX)/2,Math.max(.7,topY*.42),(minZ+maxZ)/2];
    const angle=shot==='orbit'?lerp(-.45,.54,smooth(bp)):lerp(.24,.03,bp);
    const elevation=shot==='overhead'?1.19:shot==='low'?.24:.46;
    const radius=Math.cos(elevation)*distance;
    const eye=[target[0]+Math.sin(angle)*radius,
      Math.sin(elevation)*distance+target[1], target[2]+Math.cos(angle)*radius];
    stage.begin(width,height,eye,target);
    desk(stage,target,extent);
    /* preview harnesses pass t=progress with a 1s duration; treat that as
       a 4s scene so delays/travel read at production proportions */
    const dur=scene.durationSec>1.01?scene.durationSec:4;
    const tt=scene.durationSec>1.01?t:bp*dur;
    for(const piece of pieces) brick(stage,piece,tt,dur,pieces);
    stage.composite(ctx,width,height);

    const top=height*(portrait?.13:.15),left=width*.085;
    const size=Math.round(width*(portrait?.065:.045));
    ctx.fillStyle='rgba(43,34,34,.55)';
    const pillW=Math.min(width*.9,Math.max(...wrapLines(ctx,scene.title,width*.83,2)
      .map(l=>ctx.measureText(l).width))+size*1.1);
    ctx.beginPath();ctx.roundRect(left-size*.45,top-size*1.25,pillW,size*1.75,size*.35);ctx.fill();
    ctx.fillStyle='#fff9ee';
    ctx.font=`bold ${size}px system-ui, sans-serif`;
    ctx.lineWidth=5;
    ctx.strokeStyle='#2b2222';
    ctx.lineJoin='round';
    ctx.save();
    ctx.globalAlpha=smooth(Math.floor(tt*12)/12/.33);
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
