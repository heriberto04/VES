/* Urban sketch: a sketchbook page drawn on location. Fine sepia
   fineliner that wobbles, overshoots and never quite closes, loose
   transparent wash dropped on top, misregistered from the line,
   spilling past it, paper white left for highlights. Line and
   wash, both, always. */
(() => {
  const {hash, lerp, smooth, wrapLines} = VES.math;
  const ink = '#413126';
  const paper = '#f4ebd9';
  let grain;
  const pages = new WeakMap();

  function paperPattern(ctx) {
    if (grain) return grain;
    const tile = document.createElement('canvas');
    tile.width = tile.height = 256;
    const material = tile.getContext('2d');
    const pixels = material.createImageData(256,256);
    for (let i=0;i<65536;i++) {
      pixels.data[i*4] = 83;
      pixels.data[i*4+1] = 60;
      pixels.data[i*4+2] = 43;
      pixels.data[i*4+3] = Math.round(hash(i)*16);
    }
    material.putImageData(pixels,0,0);
    grain=ctx.createPattern(tile,'repeat');
    return grain;
  }

  function trace(ctx, pts, close=false) {
    ctx.beginPath();
    pts.forEach(([x,y],i)=> i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    if (close) ctx.closePath();
  }

  function pen(ctx, pts, progress, seed, width=1.8, color=ink) {
    if (progress<=0) return;
    const steps=pts.length-1;
    const visible=Math.min(steps,progress*steps);
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for(let i=0;i<Math.ceil(visible);i++) {
      const [x,y]=pts[i], [a,b]=pts[i+1];
      const fraction=Math.min(1,visible-i);
      const length=Math.hypot(a-x,b-y);
      const n=Math.max(1,Math.ceil(length/12));
      for(let j=1;j<=Math.ceil(n*fraction);j++){
        const q=Math.min(j/n,fraction);
        const wobble=(hash(seed+i*19+j)-.5)*2.5*Math.sin(Math.PI*q);
        ctx.lineTo(lerp(x,a,q)+wobble,lerp(y,b,q)-wobble);
      }
    }
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.lineCap='round';
    ctx.lineJoin='round';
    ctx.stroke();
  }

  function glaze(ctx, mark, seed, progress) {
    if (progress<=0) return;
    const {p:polygon,c:color}=mark;
    const [x,y]=polygon[0];
    ctx.save();
    if(progress<1) {
      const reach=Math.max(...polygon.map(([a,b])=>Math.hypot(a-x,b-y)));
      const fringe=Array.from({length:28},(_,i)=>{
        const a=i*Math.PI/14;
        const r=(reach+16)*progress*(.96+.1*hash(seed+i));
        return [x+Math.cos(a)*r,y+Math.sin(a)*r];
      });
      trace(ctx,fringe,true); ctx.clip();
    }
    ctx.globalCompositeOperation='multiply';
    ctx.fillStyle=color;
    mark.glazes ??= Array.from({length:3},(_,pass)=>{
      const offset=2+pass*2;
      const edge=polygon.flatMap(([a,b],i)=>{
        const [c,d]=polygon[(i+1)%polygon.length];
        const steps=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)/17));
        return Array.from({length:steps},(_,j)=>{
          const jolt=(hash(seed+i*37+j+pass*153)-.5)*11;
          return [lerp(a,c,j/steps)+offset+jolt,lerp(b,d,j/steps)+offset-jolt];
        });
      });
      const shape=new Path2D();
      edge.forEach(([a,b],i)=>i?shape.lineTo(a,b):shape.moveTo(a,b));
      shape.closePath();
      return shape;
    });
    mark.glazes.forEach((shape,pass)=>{
      ctx.globalAlpha=.19-pass*.036;
      ctx.fill(shape);
      if (pass===0) {ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke(shape);}
    });
    ctx.restore();
  }

  function plate(mode, detail, portrait) {
    const marks=[];
    const shape=(p,c,w)=>marks.push({p,c,w});
    const line=(p,w)=>shape(p,null,w);
    const closed=(p,c,w)=>shape([...p,p[0]],c,w);
    const clouds=(x,y,k,night=false)=>{
      const outline=[[0,25],[20,19],[38,-4],[64,-13],[92,-7],[112,9],[142,-12],[171,-11],
        [201,7],[218,18],[251,17],[280,33],[274,48],[233,53],[190,46],[144,56],[103,49],[66,55],[23,47]];
      closed(outline.map(([a,b])=>[x+a*k,y+b*k]),night?'#515879':'#b4c2c6',1.35);
      line([[x+35*k,y+42*k],[x+90*k,y+43*k],[x+139*k,y+50*k]],1);
    };
    const panel=(x,y,k)=>{
      const point=(u,v)=>[x+k*(u*260+v*63),y+k*(-u*40+v*116)];
      closed([point(0,0),point(1,0),point(1,1),point(0,1)],'#41697f',2.7);
      line([point(0,1),[x+k*63,y+k*126],[x+k*324,y+k*85],point(1,1)],2);
      for(let i=1;i<6;i++) line([point(i/6,0),point(i/6,1)],1.32);
      for(let i=1;i<4;i++) line([point(0,i/4),point(1,i/4)],1.32);
      for(let i=0;i<6;i++) line([point((i+.22)/6,.17),point((i+.48)/6,.28)],.85);
    };
    const home=(x,y,k,solar=false)=>{
      const pos=p=>p.map(([a,b])=>[x+a*k,y+b*k]);
      closed(pos([[0,75],[88,6],[195,0],[275,58],[176,83],[88,19],[0,86]]),'#ad7656',1.9);
      closed(pos([[6,83],[88,22],[174,83],[171,168],[6,161]]),'#c6a57a',1.65);
      closed(pos([[174,83],[270,59],[267,144],[171,168]]),'#8f8592',1.5);
      for(let i=0;i<3;i++){
        const a=24+i*53;
        closed(pos([[a,103],[a+27,104],[a+27,139],[a,137]]),'#8297a2',1.55);
        line(pos([[a+13,104],[a+13,137],[a,121],[a+27,122]]),1);
      }
      for(let i=0;i<4;i++) line(pos([[12+i*32,152],[26+i*32,153]]),1);
      if(solar) panel(x+128*k,y+16*k,k*.35);
    };
    const tree=(x,y,k)=>{
      line([[x,y+107*k],[x+4*k,y+35*k],[x-28*k,y+9*k]],2.6);
      const canopy=Array.from({length:25},(_,i)=>{
        const a=i*Math.PI/12.5,r=(45+hash(i+detail*7)*24)*k;
        return [x+Math.cos(a)*r,y+Math.sin(a)*r*.75];
      });
      closed(canopy,'#7a8750',1.18);
      for(let i=0;i<18;i++){
        const a=hash(i+7)*78*k,b=hash(i+73)*62*k;
        line([[x+a-40*k,y+b-31*k],[x+a-31*k,y+b-36*k]],.9);
      }
    };

    if(mode==='compare'){
      const stations=portrait?[[145,82],[241,311]]:[[30,100],[493,100]];
      stations.forEach(([x,y],i)=>{
        if(i) clouds(x+27,y-5,.95);
        else {
          const sun=Array.from({length:22},(_,j)=>[x+178+34*Math.cos(j*Math.PI/11),y+8+34*Math.sin(j*Math.PI/11)]);
          closed(sun,'#d5a84b',1.6);
        }
        panel(x+3,y+114,.98);
        for(let n=0;n<(i?3:6);n++){
          const a=x+69+n*29;
          line([[a,y+58],[a+21,y+116]],i?1.1:1.8);
        }
      });
    }else if(mode==='cell'){
      const x=portrait?124:95, y=portrait?138:116, k=portrait?1.6:1.95;
      for(let i=4;i>=0;i--){
        const row=y+i*28*k;
        closed([[x,row],[x+235*k,row-21*k],[x+302*k,row+29*k],[x+62*k,row+53*k]],
          ['#849ba5','#5e788d','#a88a70','#936e66','#abb3ac'][i],1.9);
        line([[x+62*k,row+53*k],[x+62*k,row+65*k],[x+302*k,row+40*k],[x+302*k,row+29*k]],1.5);
      }
      for(let i=0;i<9;i++) line([[x+(33+i*22)*k,y-7*k],[x+(94+i*22)*k,y+43*k]],1.2);
      line([[x+62*k,y+168*k],[x+8*k,y+180*k],[x+8*k,y+212*k],[x+318*k,y+184*k],[x+302*k,y+160*k]],2);
    }else if(mode==='circuit'){
      home(portrait?70:120,116,portrait?1.35:1.5,true);
      const x=portrait?560:600;
      closed([[x,281],[x+91,277],[x+91,351],[x,355]],'#8198a0',2.5);
      line([[portrait?330:430,207],[portrait?332:432,260],[x+44,254],[x+44,281]],3.1);
      line([[x+46,353],[x+46,389],[x+170,372]],3.1);
      for(let i=0;i<4;i++) line([[x+12,320+i*6],[x+43,319+i*6]],1.1);
    }else if(mode==='scatter'){
      const x=portrait?145:180,y=portrait?361:271,k=portrait?1.52:1.65;
      clouds(38,112,1.61);
      clouds(257,78,1.87);
      clouds(383,143,1.34);
      closed([[61,y+87],[x+248,y-46],[755,y+50],[701,y+115],[143,y+129]],'#b5886f',1.6);
      panel(x+30,y-34,k*.8);
    }else if(mode==='roof'){
      clouds(78,108,1.38);
      clouds(356,73,.97);
      const x=portrait?116:112,y=portrait?270:244,k=portrait?1.68:1.87;
      closed([[37,y+118],[427,y-29],[794,y+62],[747,y+156],[151,y+170]],'#b18267',1.6);
      for(let i=0;i<12;i++) line([[113+i*28,y+125],[446+i*19,y+13]],.95);
      const pk=k*.82, px=x+40, py=y-26;
      panel(px,py,pk);
      for(const u of [.12,.5,.88]){
        const lx=px+pk*(u*260+63), ly=py+pk*(-u*40+116);
        line([[lx,ly],[lx-3,ly+30]],2.4);
      }
    }else{
      const night=mode==='night';
      if(night){
        closed([[35,139],[133,79],[246,56],[398,73],[519,59],[641,98],[746,87],
          [790,219],[730,331],[533,361],[341,344],[145,319],[42,247]],'#939bc0',.25);
        const moon=[[693,91],[680,108],[678,126],[687,139],[707,145],[724,137],[710,153],
          [687,159],[669,149],[658,129],[662,110],[674,95]].map(([a,b])=>[a+52,b-38]);
        closed(moon,'#d8b672',1.12);
      }
      clouds(54,97,1.37,night);
      clouds(356,74,1.34,night);
      if(night) clouds(153,139,1.9,true);
      line([[36,272],[764,258]],1.4);
      for(let i=0;i<4;i++){
        const x=64+i*168;
        home(x+(i===2?detail*5:0),172+(i%2)*14,.42,false);
      }
      const mainK=portrait?1.38:1.5, mainY=portrait?252:222;
      home(portrait?190:235,mainY,mainK,true);
      const groundY=mainY+168*mainK;
      tree(mode==='shade'?618:112,groundY-(mode==='shade'?1.45:1.0)*107,
           mode==='shade'?1.45:1.0);
      line([[26,groundY],[269,groundY-2],[495,groundY-8],[779,groundY-26]],2);
      for(let i=0;i<21;i++){
        const x=46+i*33,y=groundY+9-i*.92;
        line([[x,y],[x+10,y-3],[x+19,y-3]],.85);
      }
    }
    return marks;
  }

  VES.registerStyle('lemo:urban-sketch',{draw(ctx,W,H,scene,t,progress){
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const portrait=H>W, {view,detail=1,note}=scene.lemo;
    const seedStr=String(scene.title||'')+'|'+String(view||'')+'|'+detail;
    let seedH=2166136261;
    for(let i=0;i<seedStr.length;i++){seedH^=seedStr.charCodeAt(i);seedH=Math.imul(seedH,16777619);}
    const seed=seedH>>>0;
    const prevSame=window.__PREV_SCENE__&&
      window.__PREV_SCENE__.visualStyle==='lemo:urban-sketch';
    const key=view==='field'?`${scene.id}/${portrait}`:`${view}/${detail}/${portrait}`;
    let byContext=pages.get(ctx);
    if(!byContext){byContext=new Map();pages.set(ctx,byContext);}
    if(!byContext.has(key)){
      const marks=view==='field'?scene.lemo.marks.map(({points,wash})=>{
        const path=points.map(([x,y])=>[165+x*4.7,18+y*4.7]);
        const filled=wash && path.length>=3;
        return {p:filled?[...path,path[0]]:path,c:filled?wash:null,w:filled?1.8:1.35};
      }):plate(view,detail,portrait);
      byContext.set(key,marks);
    }
    const marks=byContext.get(key);
    /* cream cold-press sheet, tint per page, deckle edge + tape */
    ctx.fillStyle=['#f4ebd9','#f6eedd','#f2e7d0'][seed%3];ctx.fillRect(0,0,W,H);
    ctx.save();
    ctx.strokeStyle='rgba(120,92,54,.35)';ctx.lineWidth=2;
    ctx.strokeRect(10,10,W-20,H-20);
    ctx.fillStyle='rgba(232,220,180,.75)';
    for(const tx of [W*.06,W*.86]){
      ctx.save();ctx.translate(tx,H*.035);ctx.rotate(tx<W/2?-.5:.5);
      ctx.fillRect(-Math.min(W,H)*.055,-Math.min(W,H)*.016,Math.min(W,H)*.11,Math.min(W,H)*.032);
      ctx.restore();
    }
    ctx.restore();
    const s=Math.min(W/(portrait?760:980),H/(portrait?900:600));
    ctx.font=`italic ${Math.round(s*22)}px Georgia`;
    ctx.fillStyle='#765a46';
    ctx.fillText('FIELD NOTES  /  '+String(scene.id).split('-').at(-1),W*.09,H*.095);
    ctx.font=`italic ${Math.round(s*(portrait?58:55))}px Georgia`;
    ctx.fillStyle=ink;
    wrapLines(ctx,scene.title,W*.82,2).forEach((line,i)=>ctx.fillText(line,W*.09,H*.16+i*s*60));
    ctx.translate(W/2,H*(portrait?.5:.54));
    const reveal=smooth(rp);
    const pan = (seed%2?1:-1)*(bp-.5)*26+(detail%3-1)*9*bp;
    const camera=s*(1+bp*(view==='cell'?.065:.055));
    ctx.scale(camera,camera);
    /* pan across the page as it is drawn; artwork centred on its
       plate bounds and lifted clear of the caption zone */
    ctx.translate(-405+pan,
      -(portrait?285:228));
    marks.forEach((mark,i)=>{
      const start=.42*i/marks.length;
      const inkP = smooth((rp - start) / .36);
      const colorP = smooth((rp - start - .27) / .67);
      if (scene.native) {
        const { penStroke, drawPen, wash } = scene.native;
        if (mark.c && colorP > 0) {
          const rgb = [1, 3, 5].map(offset => parseInt(mark.c.slice(offset, offset + 2), 16));
          wash(ctx, mark.p, rgb, { seed: i + 13, a: .65 * colorP, j: 4 });
        }
        drawPen(ctx, penStroke(mark.p, { seed: i + 21, w: mark.w, smooth: false }), inkP);
        return;
      }
      pen(ctx, mark.p, inkP, i + 21, mark.w);
      if (mark.c) glaze(ctx, mark, 13 + i, colorP);
    });
    if(view==='scatter'||view==='cell'||view==='circuit'||view==='roof'){
      const paths=view==='scatter'?[[[158,174],[209,228],[portrait?243:267,portrait?352:263]],
          [[411,167],[410,229],[408,portrait?326:243]],[[646,181],[573,229],[portrait?548:567,portrait?306:224]]]:
        view==='cell'?[[[portrait?223:288,portrait?407:381],[portrait?137:111,portrait?426:400],[portrait?137:111,portrait?477:466],[portrait?633:715,portrait?433:474],[portrait?607:684,portrait?394:428]]]:
        view==='circuit'?[[[portrait?330:430,207],[portrait?332:432,259],[portrait?604:644,254],[portrait?604:644,279]]]:
        [[[238,150],[266,224],[276,256]],[[529,142],[503,210],[489,240]]];
      paths.forEach((path,i)=>{
        ctx.globalAlpha=.64*reveal;
        pen(ctx,path,smooth((rp-.37-i*.14)/.84),i,3.1,'#b37b42');
      });
      ctx.globalAlpha=1;
    }
    /* idle life on the page: pen birds drift, wash pools breathe */
    ctx.save();
    ctx.strokeStyle='rgba(65,49,38,.65)';ctx.lineWidth=2;ctx.lineCap='round';
    for(let i=0;i<6;i++){
      const bx2=120+((hash(seed+i*7)+t*.012*(1+i*.2))%1)*560;
      const by2=90+hash(seed+i*13)*90+Math.sin(t*2.1+i*1.7)*5;
      const flap=Math.sin(t*7+i*2.3)*4;
      ctx.beginPath();
      ctx.moveTo(bx2-16,by2+flap);
      ctx.quadraticCurveTo(bx2-3,by2-6,bx2,by2);
      ctx.quadraticCurveTo(bx2+4,by2-8,bx2+16,by2+flap);
      ctx.stroke();
    }
    ctx.restore();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle=paperPattern(ctx);ctx.fillRect(0,0,W,H);
    /* handwritten note at the page foot, above the caption zone */
    if(note){
      ctx.save();
      ctx.fillStyle='#5d4632';
      ctx.font=`italic 600 ${Math.round(s*27)}px Georgia`;
      wrapLines(ctx,note,W*.8,1).forEach(line=>
        ctx.fillText(line,W*.09,H*(portrait?.74:.845)));
      ctx.restore();
    }
    /* scene entrance: page turn, shadow sweeping the sheet */
    if(prevSame&&bp<.16){
      const turn=bp/.16;
      ctx.save();
      const gx=W*(1-turn);
      const g=ctx.createLinearGradient(gx-Math.min(W,H)*.14,0,gx+Math.min(W,H)*.05,0);
      g.addColorStop(0,'rgba(90,64,34,0)');
      g.addColorStop(.75,`rgba(90,64,34,${.4*(1-turn)})`);
      g.addColorStop(1,'rgba(244,235,217,.95)');
      ctx.fillStyle=g;ctx.fillRect(gx-Math.min(W,H)*.14,0,W-gx+Math.min(W,H)*.14,H);
      ctx.restore();
    }
    const title={x:W*.09,y:H*.073,w:W*.82,h:H*.18};
    const artwork={x:W/2+(-405+pan)*camera,
      y:H*(portrait?.5:.54)-(portrait?285:228)*camera,w:800*camera,h:(portrait?510:445)*camera};
    const valid=[title,artwork].every(r=>r.x>=0&&r.y>=0&&r.x+r.w<=W&&r.y+r.h<=H);
    window.__VES_LAYOUT_REPORT__={engine:'lemo:urban-sketch',valid,coverage:'adapter composition bounds',
      issues:[],illustrationLabels:[title]};
  }});
})();
