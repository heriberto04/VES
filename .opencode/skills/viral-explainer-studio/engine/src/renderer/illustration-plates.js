/* Layered art direction for editorial scenes. Assets and scenery are cached independently. */
(function () {
  const VES=window.VES, M=VES.math;
  const {assets,articulate,resolveVehicle,shape,box,oval,grad,ink,map,shadow}=VES.illustrationAssets;
  const sets=new Set(['street','junction','dispatch','office','field','site','orbit','limb','bench','paper','exchange']);
  const actions=new Set(['still','drive','gesture','track','stale','offline','uncertain','local','reacquire','tick','time','orbit','reveal']);
  const views=new Set(['wide','macro','overhead','detail','profile','split']);
  const environments=new Map(), sprites=new Map();
  const vehicleRigs=new WeakMap();
  const stats={environmentHits:0,environmentMisses:0,assetHits:0,assetMisses:0};
  const W=1200,H=700;
  function cached(store,key,limit,w,h,painter) {
    if(store.has(key)){
      stats[store===environments?'environmentHits':'assetHits']++;
      const canvas=store.get(key);store.delete(key);store.set(key,canvas);return canvas;
    }
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    stats[store===environments?'environmentMisses':'assetMisses']++;
    painter(canvas.getContext('2d'));
    store.set(key,canvas);
    if(store.size>limit) store.delete(store.keys().next().value);
    return canvas;
  }
  function validate(plate){
    if(!plate||!sets.has(plate.setting)||!views.has(plate.view)||!Array.isArray(plate.objects)||
       plate.objects.length<1||plate.objects.length>8)
      return 'Illustration plate requires a supported environment, view and one to eight assets';
    const ids=new Set();
    for(const ob of plate.objects){
      if(!ob||!Object.hasOwn(assets,ob.asset)||!actions.has(ob.action)||typeof ob.id!=='string'||
         !ob.id||ids.has(ob.id)||![ob.at,ob.portrait??ob.at].every(point=>Array.isArray(point)&&point.length===2&&
         point.every(v=>Number.isFinite(v)&&v>=.08&&v<=.92))||
         !Number.isFinite(ob.size)||ob.size<.12||ob.size>(ob.action==='orbit'?.83:.91))
        return 'Invalid illustration object, scale or placement';
      ids.add(ob.id);
      if(ob.asset==='truck'||ob.asset==='tractor'){
        const rig=resolveVehicle(ob.asset,ob.geometry);
        if(rig.issues.length) return `${ob.id}: ${rig.issues.join('; ')}`;
      }else if(ob.geometry!=null) return `${ob.id}: this asset does not accept geometry overrides`;
      if((ob.asset==='person'||ob.asset==='engineer')&&!VES.illustrationAssets.shoulderAttached)
        return `${ob.id}: shoulder anchor does not join the arm and torso`;
    }
    if(plate.connections!=null && (!Array.isArray(plate.connections)||plate.connections.length>12||
      plate.connections.some(edge=>!Array.isArray(edge)||edge.length!==2||edge[0]===edge[1]||
        !edge.every(id=>ids.has(id))))) return 'Illustration connections must join two authored objects';
    if(plate.signal!=null&&!['flow','weak','lost','time','hold'].includes(plate.signal)) return 'Unknown signal state';
    if(plate.secondary!=null&&!sets.has(plate.secondary)) return 'Unknown split-view environment';
    return null;
  }
  function facade(c,x,base,w,h,pale,index,style){
    const top=base-h, depth=Math.max(13,w*.18), glass=style==='modern-motion'?'#9dc5b7':'#4c777b';
    shape(c,`M${x} ${top}l${depth} ${-12-index%7}h${w}l${-depth} ${12+index%7}Z`,pale?'#d3bda2':'#718c89');
    shape(c,`M${x+w} ${top}l${depth} -12v${h-10}l${-depth} 22Z`,pale?'#9f9285':'#324d5b');
    box(c,x,top,w,h,grad(c,x,top,x+w,base,[[0,pale?'#c5b6a0':'#688c88'],[1,pale?'#877b74':'#33515e']]));
    const columns=Math.max(2,Math.floor(w/24)), rows=Math.floor((h-18)/23);
    for(let r=0;r<rows;r++)for(let col=0;col<columns;col++){
      const cell=w/columns,u=x+col*cell+cell*.19,v=top+12+r*23;
      box(c,u-1,v-1,cell*.62,14,'#263e4a');
      box(c,u,v,cell*.52,12,(r+col*3+index)%7<2?'#d3ae79':glass);
      shape(c,`M${u+cell*.26} ${v}v12 M${u} ${v+8}h${cell*.52}`,null,'#e4ebd66e',.9);
    }
    for(let row=1;row<=rows;row++)box(c,x,top+row*23,w,1,'#e6d9bb40');
    box(c,x+w*.12,base-31,w*.76,30,'#283b45');
    box(c,x+w*.09,base-33,w*.82,4,'#c8b996');
    shape(c,`M${x+w*.52} ${base-27}v26`,null,'#a89d84',2);
  }
  function skyline(c,style,variant,pale){
    const street=variant!=='junction';
    const horizon=street?446:380;
    const vx=street?780:543;
    for(let i=0;i<26;i++){
      const x=i*51-16, h=25+M.hash(i+9)*155;
      box(c,x,horizon-h,32+M.hash(i+4)*36,h,pale?'#a9afa4':'#466775');
      if(i%4===0) shape(c,`M${x+14} ${horizon-h}v-22`,null,'#99b0ac',1.5);
    }
    for(let i=0;i<12;i++){
      const x=i*108-40,h=53+M.hash(i+(street?17:111))*200;
      if(Math.abs(x-vx)<110) continue;
      facade(c,x,horizon+24,61+M.hash(i+24)*38,h,pale,i,style);
    }
    shape(c,`M0 ${horizon+3}H1200V700H0Z`,pale?'#a49982':'#465658');
    shape(c,`M${vx-50} ${horizon}H${vx+32}L1180 700H117Z`,pale?'#6e7980':'#283a44','#a6aa91',2);
    for(let i=1;i<=9;i++){
      const k=i/9,t=k*k,y=M.lerp(horizon,700,t),x=M.lerp(vx-10,679,t),w=2+t*19;
      shape(c,`M${x-w} ${y}H${x+w}l4 ${2+t*9}h${-w*2-5}Z`,'#dec799');
    }
    for(let i=0;i<7;i++){
      const x=M.lerp(vx-51,28,i/6),y=M.lerp(horizon,668,i/6);
      shape(c,`M${x} ${y}v${-20-i*12}q4 -10 ${8+i*3} -10h${13+i*3}`,null,'#273e48',2+i*.7);
      oval(c,x+26+i*6,y-30-i*12,6+i,2+i*.3,'#f1cd91');
    }
    if(!street){
      for(let i=0;i<8;i++)shape(c,`M${395+i*47} 532h26l26 21h-30Z`,'#d9d1b7b0');
      shape(c,'M974 592V401H1044 M993 409v37h40v-37Z',null,'#263a42',8);
      oval(c,1014,433,8,8,'#9ec69a');
    }
  }
  function workstation(c,style,setting,pale) {
    const bench=setting==='bench';
    const wall=pale?'#b8b9a7':bench?'#203c50':'#293f47';
    const top=bench?305:385;
    box(c,0,123,W,390,wall);
    if(bench){
      for(let x=0;x<W;x+=22)for(let y=123;y<top;y+=19) oval(c,x,y,1.8,1.8,'#b5ceb668');
      for(let i=0;i<7;i++){
        const x=90+i*58;
        shape(c,`M${x} 140v89l7 17l7 -17v-89`,null,i%2?'#aa8e63':'#7f9c9d',4);
      }
    }else{
      box(c,53,80,880,333,'#58777f');
      for(let i=0;i<24;i++){
        const x=60+i*37, h=28+M.hash(i+62)*150;
        facade(c,x,402,23+M.hash(i)*21,h,pale,i,style);
      }
      for(let i=0;i<5;i++){
        box(c,51+i*222,72,9,343,'#273941');
        box(c,61+i*222,79,3,324,'#9ab0a1');
      }
      box(c,40,407,920,13,'#243846');
    }
    if(bench || setting==='dispatch'){
      const count=bench?3:2;
      for(let j=0;j<count;j++){
        const x=(bench?783:143)+j*(bench?136:268), y=bench?160:202;
        box(c,x-5,y-6,bench?119:184,bench?245:121,'#162932');
        for(let i=0;i<(bench?11:5);i++){
          const yy=y+i*19;
          box(c,x,yy,bench?107:168,12,'#425d60');
          for(let k=0;k<6;k++)box(c,x+4+k*9,yy+4,5,2,'#20383f');
          oval(c,x+94,yy+6,2.5,2.5,(i+j)%3?'#92c4a5':'#d39e72');
        }
      }
    }
    shape(c,`M0 ${top+163}L940 ${top+83}L1200 ${top+139}V700H0Z`,
      grad(c,300,top+80,430,700,[[0,pale?'#c9af86':'#aa8b68'],[1,'#455458']]),'#b69d7e',2);
    for(let i=0;i<28;i++){
      const y=top+176+M.hash(i+12)*137,x=M.hash(i+92)*1160;
      shape(c,`M${x} ${y}l${15+M.hash(i+25)*97} ${-3-M.hash(i+95)*10}`,null,'#ceb99236',1.6);
    }
  }
  function shop(c,style,pale) {
    const warm=pale?'#cfb796':'#766d5e';
    box(c,0,103,W,498,grad(c,0,105,0,600,[[0,warm],[1,'#3c5254']]));
    shape(c,'M0 99L1019 121L1200 57V0H0Z','#35474a','#a6997a',2);
    for(let i=0;i<6;i++){
      const x=120+i*153,y=97+i*4;
      shape(c,`M${x} 0v${y-14}`,null,'#35474d',3);
      shape(c,`M${x-17} ${y}l8 -17h19l8 17Z`,'#8d694b','#d1ac7b',1.6);
      oval(c,x,y,16,4,'#f8d797');
    }
    // Open-shelf product silhouettes vary by packaging and occupy real shelves.
    for(let bay=0;bay<5;bay++){
      const x=26+bay*216;
      box(c,x,153,200,309,'#31454a');box(c,x+9,165,182,274,'#506567');
      for(let shelf=0;shelf<4;shelf++){
        const floor=220+shelf*71;
        box(c,x+5,floor,190,7,'#9d9673');
        for(let j=0;j<9;j++){
          if((bay+shelf+j)%9===4) continue;
          const u=x+16+j*19,h=16+M.hash(bay*72+shelf*22+j)*34;
          const fill=['#aa7557','#c1ac79','#789c94','#9a806e'][(j+bay+shelf)%4];
          if(j%3===0){
            shape(c,`M${u} ${floor}v${-h+5}l4 -4v-5h5v5l4 4v${h-5}Z`,fill,'#34464c',.7);
            box(c,u+2,floor-h*.56,9,h*.32,'#dbd0a4');
          }else{
            box(c,u,floor-h,13+(j%3),h,fill);box(c,u+1,floor-h+3,11,h*.26,'#e5c99b7c');
          }
        }
      }
      box(c,x+3,151,194,11,'#99876b');
    }
    shape(c,'M0 539L449 478L1200 552V700H0Z',
      grad(c,0,486,0,700,[[0,'#d9b784'],[.48,'#8d775b'],[1,'#5d5651']]),'#c8ab7e',2);
    shape(c,'M0 584L449 532L1200 603',null,'#f5dca34f',3);
    shape(c,'M0 604L445 548L1200 619',null,'#483e3552',8);
    shape(c,'M574 541L643 526L790 548L720 574Z','#dee0c6','#9e9d7e',2);
    for(let i=0;i<6;i++)shape(c,`M${601+i*7} ${541+i*3}l93 12`,null,'#6b8176',1);
  }
  function land(c,style,setting,pale){
    for(let i=0;i<3;i++){
      const y=301+i*48;
      shape(c,`M0 ${y}Q120 ${y-87} 267 ${y-38}T547 ${y-19}T881 ${y-28}T1200 ${y-55}V700H0Z`,
        [pale?'#a5ac98':'#709487','#5b7c69','#405d58'][i]);
    }
    const farm=setting==='field';
    shape(c,'M0 418Q465 371 1200 460V700H0Z',grad(c,0,399,0,700,[[0,farm?'#a9a271':'#aa9b83'],[1,farm?'#62553d':'#64655d']]));
    for(let k=0;k<19;k++){
      const x=18+k*68,far=624+(x-624)*.24;
      shape(c,`M${far} 424Q${(x+far)*.5} 520 ${x} 700`,null,farm?'#d8bb766e':'#c9b69c53',3+k%4);
    }
    if(farm){
      for(let k=0;k<37;k++){
        const x=22+k*35,y=462+M.hash(k+18)*226;
        shape(c,`M${x} ${y}q-7 -9 -12 -18 M${x} ${y}q10 -13 13 -21`,null,'#9faa6a',1.5);
      }
      shape(c,'M127 393V327L218 287L298 324V389Z','#966e59','#be9a73',2);
      shape(c,'M105 333L220 277L317 328L295 341L218 303L129 344Z','#4f5650','#b0a48a',2);
      box(c,199,344,51,46,'#424945');shape(c,'M202 345l44 41 M245 346l-42 38',null,'#89755d',2);
    }else{
      shape(c,'M184 437V174H200V437 M129 197H546V182H129Z','#a89872','#c5a775',2);
      for(let i=0;i<10;i++)shape(c,`M${142+i*33} 195l32 -12`,null,'#4b534c',2);
      shape(c,'M488 194v126q18 9 15 -9',null,'#394a4b',2);
      for(let i=0;i<4;i++) facade(c,30+i*116,401,96,81+i*22,pale,i,style);
    }
  }
  function sky(c,style,setting,pale){
    const limb=setting==='limb';
    for(let i=0;i<94;i++){
      const x=M.hash(i+31)*W,y=M.hash(i+121)*H*.68;
      oval(c,x,y,i%14===0?2:1.1,i%14===0?2:1.1,pale?'#4866746b':'#c8e2dbb0');
    }
    const y=limb?410:471;
    shape(c,`M0 ${y+151}Q576 ${y-235} 1200 ${y+26}V700H0Z`,
      grad(c,0,y-80,0,700,[[0,'#7fc9cd'],[.25,'#307b89'],[1,'#132e44']]));
    shape(c,`M0 ${y+161}Q536 ${y-189} 1200 ${y+37}`,null,'#bde0c87c',5);
    for(let i=0;i<8;i++){
      const x=42+i*162,k=y+30+Math.abs(4-i)*10;
      shape(c,`M${x} ${k+49}q39 -49 83 -33t104 -15q-32 43 -68 45t-119 3Z`,
        i%2?'#77a29b75':'#a3b9a079');
    }
  }
  function environment(setting,style,w,h){
    // Source images retain detail at delivery size without retaining unbounded large canvases.
    const wide=w>=h, dim=wide?[1536,896]:[896,1536];
    return cached(environments,`${setting}:${style}:${wide}`,10,...dim,c=>{
      c.scale(dim[0]/W,dim[1]/H);
      const pale=['modern-motion','editorial-cutout','hand-drawn'].includes(style);
      const paper=setting==='paper', skySet=setting==='orbit'||setting==='limb';
      const top=paper?'#b7af9c':pale?'#e8d9b5':style==='premium-25d'?'#22435c':'#0f202e';
      const base=paper?'#a2947c':pale?'#adb9a0':skySet?'#214353':'#789087';
      box(c,0,0,W,H,grad(c,100,0,1080,H,[[0,top],[.55,base],[1,top]]));
      if(skySet) sky(c,style,setting,pale);
      else if(setting==='street'||setting==='junction') skyline(c,style,setting,pale);
      else if(setting==='field'||setting==='site') land(c,style,setting,pale);
      else if(setting==='exchange') shop(c,style,pale);
      else if(!paper) workstation(c,style,setting,pale);
      else{
        c.save();c.translate(235,125);c.rotate(-.11);
        map(c,0,0,810,475);c.restore();
        shape(c,'M930 105L1188 235L969 580L731 439Z','#dfd3b5','#8f8978',3);
        for(let i=0;i<16;i++)shape(c,`M${930-i*12} ${137+i*17}l186 101`,null,'#7b9186',1.7);
      }
      if(style==='premium-infographic'||style==='modern-motion'){
        const grid=style==='premium-infographic'?'#73cac32c':'#fbebca70';
        for(let i=1;i<24;i++)shape(c,`M${i*50} 0V700`,null,grid,.9);
        for(let i=1;i<14;i++)shape(c,`M0 ${i*50}H1200`,null,grid,.9);
      }
      if(style==='editorial-cutout'){
        shape(c,'M-12 503L105 478L201 501L319 478L426 506L576 493L719 525L903 501L1001 531L1210 499V701H-12Z',
          '#a39b7585','#f0dfb880',3);
      }
      if(style==='hand-drawn'){
        for(let i=0;i<90;i++){
          const x=M.hash(i+451)*W,y=450+M.hash(i+352)*248;
          shape(c,`M${x} ${y}l8 -5`,null,'#213f472f',1);
        }
      }
      // Static print grain binds facets into a single surface.
      for(let i=0;i<3600;i++){
        const x=M.hash(i+611)*W,y=M.hash(i+901)*H;
        box(c,x,y,.8+M.hash(i+1223)*2.4,.7,i%2?'#fff1cc22':'#101e3023');
      }
    });
  }
  function sprite(asset,style){
    return cached(sprites,`${asset}:${style}`,24,520,520,c=>{
      c.translate(260,260);c.scale(2.05,2.05);
      if(style==='editorial-cutout'){c.shadowColor='#1f2b3880';c.shadowOffsetX=4;c.shadowOffsetY=6;c.shadowBlur=3;}
      assets[asset](c,asset,style);
      if(style==='detailed-3d-inspired'){
        c.globalCompositeOperation='source-atop';
        box(c,-120,-120,240,240,grad(c,-130,-120,104,120,
          [[0,'#ffdc9a9f'],[.38,'#ffbe6600'],[.67,'#28386500'],[1,'#152743a4']]));
      }
      if(style==='hand-drawn'){
        // Work on the cached sprite once. Use local color edges as ink lines
        // and stipple the shadows, preserving transparent cutouts and figures.
        const image=c.getImageData(0,0,520,520),d=image.data;
        const luma=new Uint8Array(520*520);
        for(let i=0;i<luma.length;i++) luma[i]=Math.round(d[4*i]*.27+d[4*i+1]*.56+d[4*i+2]*.17);
        for(let y=1;y<519;y++) for(let x=1;x<519;x++){
          const j=y*520+x,i=j*4;
          if(d[i+3]<30) continue;
          const edges=Math.abs(luma[j+1]-luma[j-1])+Math.abs(luma[j+520]-luma[j-520]);
          const hatch=luma[j]<145&&(x+y*2)%10<=1?18:0;
          const wash=luma[j]<71?.14:.34;
          const ink=Math.min(38,edges*.38)+hatch;
          d[i]=d[i]*(1-wash)+244*wash-ink;
          d[i+1]=d[i+1]*(1-wash)+225*wash-ink;
          d[i+2]=d[i+2]*(1-wash)+183*wash-ink;
        }
        c.putImageData(image,0,0);
      }
    });
  }
  function staged(region,objects,portrait,view,p) {
    const byId=new Map(), inset=Math.min(region.w,region.h);
    for(const o of objects){
      let [x,y]=portrait&&o.portrait?o.portrait:o.at;
      const size=inset*o.size;
      const orbit=o.action==='orbit'?Math.sin(p*2.3)*.075-.037:0;
      const turn=o.action==='orbit'?(p-.5)*.23:0;
      const isVehicle=o.asset==='truck'||o.asset==='tractor';
      const edge=o.action==='orbit'?.60:.525;
      const insetX=size*edge/region.w,insetY=size*edge/region.h;
      const minX=M.clamp(x-.105,insetX,1-insetX),maxX=M.clamp(x+.105,insetX,1-insetX);
      const drift=(x-.5)*(view==='wide'?.039:.019)*(p-.5);
      const px=o.action==='drive'&&isVehicle?M.lerp(minX,maxX,M.easeInOut(p)):
        M.clamp(x+drift+orbit,insetX,1-insetX);
      const py=M.clamp(y,insetY,1-insetY);
      if(isVehicle&&!vehicleRigs.has(o)) vehicleRigs.set(o,resolveVehicle(o.asset,o.geometry));
      byId.set(o.id,{...o,x:region.x+region.w*px,y:region.y+region.h*py,size,turn,
        travel:isVehicle&&o.action==='drive'?(px-minX)*region.w*240/size:0,rig:vehicleRigs.get(o)});
    }
    return byId;
  }
  function foreground(c,setting,w,h,p) {
    const drift=(p-.5)*w*.034;
    c.save();c.translate(drift,0);c.scale(w/W,h/H);
    if(setting==='street'||setting==='junction'){
      shape(c,'M-72 681L105 615L356 700H-72Z','#263c47','#84918f',3);
      for(let k=0;k<6;k++)shape(c,`M${k*37-17} ${678-k*6}l40 12`,null,'#b5b09a65',3);
      shape(c,'M1100 700L1091 568L1110 539L1140 541V560L1115 568L1120 700Z',
        grad(c,1090,600,1123,600,[[0,'#293d46'],[1,'#728180']]),'#374952',2);
      oval(c,1127,556,14,5,'#e2bd80');
    }else if(setting==='dispatch'||setting==='office'||setting==='exchange'||setting==='bench'){
      shape(c,'M87 645L289 622L379 652L179 684Z','#102939','#a3967e',2);
      for(let i=0;i<4;i++)for(let j=0;j<9;j++)
        shape(c,`M${107+j*20+i*13} ${646-j*2+i*7}l14 -2l7 3l-14 2Z`,'#82938f');
      shape(c,'M1000 640Q1082 614 1208 653V706H830Z','#213541','#566869',2);
    }else if(setting==='field'||setting==='site'){
      for(let i=0;i<14;i++){
        const x=(i<7?i*28:1014+(i-7)*27), y=704-M.hash(i+38)*51;
        shape(c,`M${x} 703q-7 -28 -11 ${y-703} M${x+5} 703q5 -19 19 ${y-711}`,null,'#2e483f',3.3);
      }
    }
    c.restore();
  }
  function signal(c,a,b,t,mode,style){
    const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)||1;
    const x=a.x+dx*Math.min(.36,a.size*.38/length), y=a.y+dy*Math.min(.36,a.size*.38/length);
    const u=b.x-dx*Math.min(.36,b.size*.31/length), v=b.y-dy*Math.min(.36,b.size*.31/length);
    const off=mode==='lost'||mode==='hold', weak=mode==='weak';
    const color=off?'#e59971':mode==='time'?'#f7dca0':'#93e5d8';
    const bow=weak?Math.min(length*.3,84):style==='premium-infographic'?5:Math.min(length*.14,35);
    const cx=(x+u)/2-bow*dy/length,cy=(y+v)/2+bow*dx/length;
    c.save();c.setLineDash(off?[5,10]:weak?[14,6]:[]);
    shape(c,`M${x} ${y}Q${cx} ${cy} ${u} ${v}`,null,color+'a0',off?2:3);
    c.restore();
    const count=off?1:3;
    for(let i=0;i<count;i++){
      let f=(t*.58+i/count)%1;
      if(off)f=.25;
      if(weak)f*=.79;
      const q=1-f,px=q*q*x+2*q*f*cx+f*f*u,py=q*q*y+2*q*f*cy+f*f*v;
      oval(c,px,py,off?5:8,off?5:8,color+'44');oval(c,px,py,off?2.6:3.7,off?2.6:3.7,color);
    }
  }
  function placeLabels(objects,region,font){
    const chosen=[];
    for(const o of objects.values()){
      if(!o.label) continue;
      const width=Math.min(region.w*.61,Math.max(font*4,o.label.length*font*.58));
      const x=M.clamp(o.x,region.x+width/2,region.x+region.w-width/2);
      const bottom=region.y+region.h-font*.82, top=region.y+font*.85;
      const intended=M.clamp(o.y+o.size*.48,top,bottom);
      const candidates=[intended,intended-font*1.8,intended+font*1.8,o.y-o.size*.45];
      const y=candidates.map(value=>M.clamp(value,top,bottom)).find(value=>
        chosen.every(other=>Math.abs(other.y-value)>=font*1.65||Math.abs(other.x-x)>=(other.width+width)/2+font*.3));
      if(y!=null) chosen.push({id:o.id,text:o.label,x,y,width});
    }
    return chosen;
  }
  function inspectObjectPlacement(objects,region){
    const sprites=[...objects.values()];
    const hard=[], soft=[];
    for(const o of sprites){
      // Sprite coordinates include whitespace; reserve the occupied 240-unit
      // art envelope and additional room for the orbit rotation.
      const half=o.size*(o.turn ? .60 : .50), tolerance=.5;
      if(o.x-half<region.x-tolerance || o.y-half<region.y-tolerance ||
         o.x+half>region.x+region.w+tolerance || o.y+half>region.y+region.h+tolerance)
        hard.push(`${o.id}: artwork envelope escapes the protected region`);
    }
    for(let i=0;i<sprites.length;i++) for(let j=i+1;j<sprites.length;j++){
      const a=sprites[i],b=sprites[j];
      const range=(a.size+b.size)*.26;
      if(Math.abs(a.x-b.x)<range&&Math.abs(a.y-b.y)<range)
        soft.push(`${a.id}/${b.id}: focal subjects are close; verify intended overlap`);
    }
    return {hard,soft};
  }
  function draw(c,w,h,region,scene,t,p,palette){
    const plate=scene.illustration, style=scene.visualStyle||'cinematic-documentary';
    const textOnly=window.__VES_TEXT_ONLY__;
    if(!textOnly){
      const bg=environment(plate.setting,style,w,h), pad=Math.max(8,w*.02);
      c.drawImage(bg,-pad+(p-.5)*pad*.65,0,w+2*pad,h);
      if(plate.secondary){
        const portrait=h>w, boundary=portrait?region.y+region.h*.54:region.x+region.w*.51;
        c.save();c.beginPath();
        if(portrait){
          c.moveTo(0,boundary+h*.025);c.lineTo(w,boundary-h*.029);c.lineTo(w,h);c.lineTo(0,h);
        }else{
          c.moveTo(boundary+w*.033,0);c.lineTo(w,0);c.lineTo(w,h);c.lineTo(boundary-w*.039,h);
        }
        c.closePath();c.clip();
        c.drawImage(environment(plate.secondary,style,w,h),-pad-(p-.5)*pad*.42,0,w+2*pad,h);
        c.restore();
        shape(c,portrait?`M0 ${boundary+h*.025}L${w} ${boundary-h*.029}`:
          `M${boundary+w*.033} 0L${boundary-w*.039} ${h}`,null,'#b9aa8272',2);
      }
      const light=['modern-motion','editorial-cutout','hand-drawn'].includes(style);
      const side=region.x>w*.25;
      const scrim=grad(c,0,0,w,0,side?
        [[0,light?'#f3ead5f0':'#101b2aed'],[.37,light?'#eaddbde0':'#132332dc'],[.74,'#13233200']]:
        [[0,'#10202e00'],[.45,'#13233222'],[.93,light?'#f3ead5f0':'#101b2aee']]);
      box(c,0,0,w,h,scrim);
      if(h>w){
        box(c,0,0,w,h,grad(c,0,0,0,h,[[0,light?'#f3ead5ee':'#101e2eea'],[.23,'#10203000'],[.62,'#101e2e30'],[1,'#0b1928e8']]));
      }else{
        box(c,0,h*.68,w,h*.32,grad(c,0,h*.68,0,h,[[0,'#101e2e00'],[1,'#0b1928df']]));
      }
      if(style==='detailed-3d-inspired'){
        const x=region.x+region.w*.48,y=region.y+region.h*.46,r=region.w*.70;
        const lamp=c.createRadialGradient(x,y,0,x,y,r);
        lamp.addColorStop(0,'#ffc98548');lamp.addColorStop(1,'#f0af6800');
        oval(c,x,y,r,r,lamp);
      }
      if(style==='editorial-cutout'){
        const x=region.x,y=region.y,rx=x+region.w,by=y+region.h;
        shape(c,`M${x} ${y+25}L${rx-13} ${y+8}L${rx} ${by-24}L${x+21} ${by}Z`,
          '#b5ad8d55','#e6d1a29a',2);
      }
      foreground(c,plate.secondary||plate.setting,w,h,p);
    }
    const objects=staged(region,plate.objects,h>w,plate.view,p);
    if(window.__VES_LAYOUT_REPORT__ && !textOnly){
      const placement=inspectObjectPlacement(objects,region);
      if(placement.hard.length){
        window.__VES_LAYOUT_REPORT__.valid=false;
        window.__VES_LAYOUT_REPORT__.issues.push(...placement.hard.map(message=>
          ({code:'illustration-placement',severity:'critical',component:'visual',message})));
      }
      window.__VES_LAYOUT_REPORT__.geometry={
        placementWarnings:placement.soft,
        rigged:[...objects.values()].filter(o=>o.rig).map(o=>({
          id:o.id,groundY:o.y+o.size*o.rig.design.ground/240,
          wheels:o.rig.wheels.map(w=>({x:o.x+w.x*o.size/240,y:o.y+w.y*o.size/240,r:w.r*o.size/240})),
          warnings:o.rig.warnings
        }))
      };
    }
    c.save();c.beginPath();c.rect(region.x,region.y,region.w,region.h);c.clip();
    if(!textOnly){
      for(const [from,to] of plate.connections||[])signal(c,objects.get(from),objects.get(to),t,plate.signal,style);
      for(const o of objects.values()){
        c.save();c.translate(o.x,o.y);c.rotate(o.turn);c.scale(o.size/240,o.size/240);
        const art=sprite(o.asset,style);
        if(style==='premium-infographic'){
          shape(c,'M-96 -83H-112V-65 M96 -83H112V-65 M-96 83H-112V65 M96 83H112V65',
            null,'#80c8c5b0',1.1);
        }
        if(o.action==='reveal')c.globalAlpha=M.easeOut(M.clamp(p*4));
        c.drawImage(art,-126.83,-126.83,253.66,253.66);
        if(!window.__VES_HIDE_EDITORIAL_TEXT__ || !['phone','receiver','monitor'].includes(o.asset)){
          articulate(c,o.asset,o,t,p);
        }else{
          articulate(c,o.asset,{...o,action:'still'},t,p);
        }
        c.restore();
      }
    }
    if(!window.__VES_HIDE_EDITORIAL_TEXT__){
      const font=Math.max(13,Math.min(w,h)*.015);
      const labels=placeLabels(objects,region,font);
      if(window.__VES_LAYOUT_REPORT__&&!textOnly)
        window.__VES_LAYOUT_REPORT__.illustrationLabels=labels.map(({id,x,y,width})=>
          ({id,x:x-width/2,y:y-font*.81,w:width,h:font*1.54}));
      for(const {text,x,y,width} of labels){
        const paper=['modern-motion','editorial-cutout','hand-drawn'].includes(style);
        box(c,x-width/2,y-font*.81,width,font*1.54,paper?'#f3e4c6ee':'#132c3beb');
        box(c,x-width/2,y-font*.81,width,Math.max(1,font*.08),palette[2]);
        c.save();c.beginPath();c.rect(x-width/2+2,y-font*.8,width-4,font*1.6);c.clip();
        ink(c,text,x,y,paper?'#253a3d':'#fbebce',font*.84,'center');c.restore();
      }
    }
    c.restore();
  }
  VES.illustrationPlates={draw,validate,staged,stats:()=>({...stats,environments:environments.size,assets:sprites.size})};
})();
