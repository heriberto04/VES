/* Hand-authored Canvas artwork. Asset coordinates are centered on a 240-unit stage. */
(function () {
  const VES=window.VES;
  const {hash}=VES.math;
  function shape(c,d,fill,stroke,width=1) {
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}
  }
  function box(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
  function oval(c,x,y,w,h,color){
    c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function grad(c,x,y,u,v,stops){
    const g=c.createLinearGradient(x,y,u,v);
    stops.forEach(([at,color])=>g.addColorStop(at,color));return g;
  }
  function ink(c,text,x,y,color='#ebf5ed',size=10,align='left'){
    c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.font=`700 ${size}px "Segoe UI", sans-serif`;
    c.fillText(text,x,y);
  }
  function shadow(c,x,y,w,h) {
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'#081019a0');g.addColorStop(1,'#08101900');
    c.save();c.translate(x,y);c.scale(w,h);oval(c,0,0,1,1,g);c.restore();
  }
  function panel(c,x,y,w,h,fill,edge='#56747d'){
    const p=new Path2D(); p.roundRect(x,y,w,h,Math.min(w,h)*.055);
    c.fillStyle=fill;c.fill(p);c.lineWidth=1.5;c.strokeStyle=edge;c.stroke(p);
  }
  function screws(c,points){
    points.forEach(([x,y])=>{
      oval(c,x,y,2.6,2.6,'#739095');shape(c,`M${x-1.6} ${y+1}l3 -2`,null,'#253747',.8);
    });
  }
  function map(c,x,y,w,h) {
    c.save();c.translate(x,y);c.scale(w/180,h/120);
    box(c,0,0,180,120,'#d9dace');
    for(let i=0;i<12;i++){
      const a=hash(i+55)*162,b=hash(i+96)*104;
      box(c,a,b,10+hash(i+8)*8,9+hash(i+12)*6,i%3?'#bcc9b9':'#8eb2a1');
    }
    shape(c,'M0 76Q32 64 55 76T100 76T139 45T180 22',null,'#67a7b3',13);
    shape(c,'M3 20L172 88 M22 2L38 117 M63 0L84 119 M111 0L102 120 M165 1L140 117 M4 49L174 65 M0 98L180 101',
          null,'#f6efda',3.4);
    shape(c,'M12 46L55 51L67 68L100 75L126 55L158 56',null,'#285669',2.2);
    c.restore();
  }
  function receiver(c,kind,style){
    const phone=kind==='phone';
    const monitor=kind==='monitor';
    const w=phone?118:202,h=phone?208:monitor?139:155,x=-w/2,y=-h/2;
    shadow(c,0,monitor?93:101,110,12);
    if(monitor){
      shape(c,'M-11 63H11L17 86H48L54 95H-54L-48 86H-17Z',
            grad(c,0,58,0,97,[[0,'#546975'],[1,'#27353f']]),'#82939a');
    }
    panel(c,x+4,y+4,w,h,'#1f333d','#182632');
    panel(c,x,y,w,h,grad(c,x,y,x+w,y+h,[[0,'#485967'],[.18,'#29343f'],[1,'#141e2a']]),'#7f969a');
    panel(c,x+6,y+7,w-12,h-18,'#1c4147','#111d28');
    if(phone || monitor) {
      const margin=phone?10:13;
      map(c,x+margin,y+13,w-2*margin,h-30);
      box(c,x+margin,y+h-30,w-2*margin,13,'#143340');
      if(phone) panel(c,-19,y+7,38,6,'#212d37');
      else shape(c,`M${x+17} ${y+16}h${w-39}`,null,'#f9f4e9a0');
    }else{
      panel(c,-83,-55,138,95,'#102830','#779290');
      for(let i=0;i<4;i++){
        panel(c,65,-46+i*22,16,14,'#576f6e','#819695');box(c,69,-41+i*22,8,2,'#d8d6b4');
      }
      for(let i=0;i<7;i++) box(c,-66+i*12,56,7,2,'#7b8e9a');
      screws(c,[[-92,-68],[92,-68],[-92,66],[92,66]]);
    }
    shape(c,`M${x+7} ${y+20}L${x+19} ${y+8}h${w*.28}`,null,'#d9ffff64',1.5);
  }
  function wheel(c,x,y,r,angle){
    c.save();c.translate(x,y);c.rotate(angle);
    oval(c,0,0,r,r,'#18232b');oval(c,0,0,r*.84,r*.84,'#31424a');
    for(let k=0;k<12;k++){
      c.save();c.rotate(k*Math.PI/6);
      shape(c,`M${r*.79} -2h${r*.16}`,null,'#84958c80',1.4);c.restore();
    }
    oval(c,0,0,r*.64,r*.64,'#9dacaa');oval(c,0,0,r*.49,r*.49,'#435962');
    for(let k=0;k<6;k++){
      c.save();c.rotate(k*Math.PI/3);shape(c,`M1 0h${r*.48}`,null,'#aabbb9',2);c.restore();
    }
    oval(c,0,0,r*.19,r*.19,'#d4c9a9');c.restore();
  }
  const vehicleDesigns={
    truck:{
      body:'M-113 7L-109 -44Q-109 -52 -100 -52H33Q41 -52 42 -43V-32H74Q84 -30 91 -18L106 4L115 10V38L95 44H-112Z',
      windows:[[[53,-24],[73,-24],[94,1],[53,1]]],
      ground:59, hubY:38, wheels:[{x:-66,r:21},{x:79,r:21}], paired:true,
    },
    tractor:{
      body:'M-104 12L-99 -20Q-91 -28 -71 -29H-44L-31 -71Q-28 -77 -15 -78H30Q42 -78 46 -64L56 -25L92 -20Q105 -17 106 -1L108 34L64 42L-95 37Z',
      windows:[[[-25,-66],[-36,-28],[43,-28],[33,-64]]],
      ground:70, hubY:38, wheels:[{x:-58,r:32},{x:72,r:23}], paired:false,
      exception:'A tractor has a larger rear drive tire. Both axle mounts bridge the chassis to the shared ground plane.',
    },
  };
  const geometryCtx=document.createElement('canvas').getContext('2d');
  const outlines=Object.fromEntries(Object.entries(vehicleDesigns).map(([id,d])=>[id,new Path2D(d.body)]));
  const torsoOutline='M-63 94L-53 41L-32 13L-18 8L29 12L48 31L66 101H-65Z';
  const armOutline='M-9 -8Q7 -13 16 -1L37 27L54 45L43 58L23 44L-3 16Z';
  const shoulder={x:39,y:39};
  const shoulderAttached=geometryCtx.isPointInPath(new Path2D(torsoOutline),shoulder.x,shoulder.y)&&
    geometryCtx.isPointInPath(new Path2D(armOutline),0,0);
  function resolveVehicle(kind,overrides){
    const base=vehicleDesigns[kind];
    if(!base) return {issues:['Unknown vehicle design']};
    if(overrides!=null && (typeof overrides!=='object'||Array.isArray(overrides)||
      Object.keys(overrides).some(key=>key!=='wheels'))) return {issues:['Only wheel overrides are supported']};
    const wheels=overrides?.wheels??base.wheels, issues=[], warnings=[];
    if(!Array.isArray(wheels)||wheels.length!==2||
       !wheels.every(w=>w&&Number.isFinite(w.x)&&Number.isFinite(w.r)&&w.r>=14&&w.r<=38)){
      return {issues:['A vehicle requires two finite wheels with supported radii']};
    }
    const [rear,front]=wheels;
    if(base.paired && Math.abs(rear.r-front.r)>.01) issues.push('Paired wheel sizes differ');
    if(front.x-rear.x<rear.r+front.r+8) issues.push('Axles are reversed or wheels intersect');
    const resolved=wheels.map(w=>{
      const y=base.ground-w.r, anchorY=Math.min(base.hubY,y);
      if(!geometryCtx.isPointInPath(outlines[kind],w.x,anchorY)||
         !geometryCtx.isPointInPath(outlines[kind],w.x-4,anchorY-3)||
         !geometryCtx.isPointInPath(outlines[kind],w.x+4,anchorY-3)||
         y-anchorY>w.r*.45) issues.push('Wheel axle is disconnected from the chassis');
      if(w.x-w.r < -121 || w.x+w.r>121) issues.push('Wheel escapes its vehicle bounds');
      return {...w,y,anchorY};
    });
    for(const window of base.windows)
      if(window.some(([x,y])=>!geometryCtx.isPointInPath(outlines[kind],x,y)))
        issues.push('Window escapes the vehicle silhouette');
    if(!base.paired&&rear.r!==front.r) warnings.push(base.exception);
    return {design:base,wheels:resolved,issues,warnings};
  }
  function wheelTurn(distance,radius){return distance/radius;}
  function truck(c,kind,style){
    const farm=kind==='tractor', accent=farm?'#d6a44c':'#c37454';
    const design=vehicleDesigns[kind];
    shadow(c,0,design.ground,116,13);
    if(farm){
      shape(c,design.body,
        grad(c,0,-75,28,46,[[0,'#f8d18a'],[.48,accent],[1,'#805331']]),'#52392d',2);
      shape(c,`M${design.windows[0].map(point=>point.join(' ')).join('L')}Z`,grad(c,-35,-68,40,-27,[[0,'#b9d7cc'],[1,'#3d6c78']]),'#3b565d',3);
      shape(c,'M7 -65V-26 M30 -61L-3 -32 M-20 -76H28 M-94 -17H-55 M61 -11H98 M96 -4H107',
        null,'#f6dda175',2.5);
      shape(c,'M65 -38V-65H73V-25 M-18 -23L-10 18L31 14L44 -22 M-16 10H25',null,'#443f33',2.6);
      for(let i=0;i<6;i++) shape(c,`M${65+i*5} -4v14`,null,'#784f3b',1.5);
    }else{
      shape(c,design.body,
        grad(c,-113,-50,0,45,[[0,'#efd5ad'],[.40,accent],[1,'#854731']]),'#503731',2);
      shape(c,'M-102 -43H33V17H-102Z',grad(c,0,-42,0,19,[[0,'#df9c74'],[1,'#a4513f']]),'#f2c8a1');
      for(let j=0;j<7;j++) shape(c,`M-101 ${-35+j*7}H31`,null,'#643c3c55',1);
      shape(c,`M${design.windows[0].map(point=>point.join(' ')).join('L')}Z`,grad(c,52,-25,85,2,[[0,'#d3e8dc'],[1,'#447681']]),'#563e37',2);
      shape(c,'M59 -22L79 -2 M51 7V32H84 M63 11H73 M77 -13H89L92 -9 M-107 28H107',
        null,'#734b3c',2);
      box(c,-99,22,128,4,'#ffe8b3');box(c,102,16,12,8,'#f8de93');box(c,-113,19,7,11,'#ea7660');
      shape(c,'M93 32H116V40H94', '#42505a','#9c9b87');
    }
  }
  function satellite(c,kind,style){
    const arrays=kind==='satellite-b'?[-98,30]:[-111,22];
    arrays.forEach(x=>{
      shape(c,`M${x} -35 l83 -9 l12 74 l-83 9Z`,'#839393','#c2d3c9',1.5);
      c.save();c.translate(x+4,-32);c.transform(1,-.11,.15,1,0,0);
      for(let col=0;col<6;col++)for(let row=0;row<4;row++){
        const u=col*13,v=row*17;
        box(c,u,v,11,15,grad(c,u,v,u+10,v+14,[[0,'#8fc5cf'],[.35,'#427c9d'],[1,'#222f5c']]));
        shape(c,`M${u+3} ${v+1}v13 M${u+7} ${v+1}v13`,null,'#a1cce546',.65);
      }
      c.restore();
    });
    shape(c,'M-31 -38L18 -43L39 -23L33 33L-15 42L-39 20Z',
      grad(c,-35,-38,33,44,[[0,'#f9e3a4'],[.37,'#b88e52'],[.65,'#edce8d'],[1,'#85644d']]),'#dfc896',2);
    shape(c,'M-31 -38L-11 -17L39 -23 M-11 -17L-15 41 M-28 -5L-18 6L19 0 M-21 -32L23 -34',
      null,'#705a4c',1.7);
    for(let i=0;i<7;i++)shape(c,`M-7 ${-12+i*6}l39 -6`,null,'#876c416e',1.8);
    oval(c,19,14,13,9,'#304956');oval(c,20,13,9,5,'#99b6ad');
    shape(c,'M0 -37L9 -53L23 -62 M-1 38L-7 59',null,'#dacaa5',2.7);
    oval(c,28,-63,19,9,'#dad6ba');shape(c,'M28 -63L38 -74',null,'#f2d8a0',2);
  }
  function person(c,kind,style){
    const technician=kind==='engineer';
    const fabric=technician?'#9e614b':'#396c77';
    shadow(c,2,101,78,14);
    shape(c,torsoOutline,
      grad(c,-48,11,53,110,[[0,'#a0b3a4'],[.29,fabric],[1,'#263645']]),'#252e37',2);
    shape(c,'M-18 -13L-20 17L-1 31L19 16L17 -16Z','#9e604b','#6b3e36');
    shape(c,'M-39 -51Q-43 -83 -13 -94Q21 -105 37 -77L43 -52L32 -32L21 -15L6 -4L-13 -10L-29 -26L-39 -45Z',
      grad(c,-39,-83,40,-12,[[0,'#e6b58b'],[.48,'#c58c6c'],[1,'#885348']]),'#62483f',1.8);
    shape(c,'M-41 -57Q-48 -87 -23 -99Q6 -112 32 -94L42 -74L34 -53L27 -69Q9 -75 -1 -69Q-17 -57 -32 -57L-33 -40Z',
      grad(c,-39,-105,40,-45,[[0,'#62605a'],[1,'#242b34']]),'#27303a');
    shape(c,'M-27 -48Q-19 -51 -10 -47 M7 -50Q17 -56 25 -51 M-1 -48L2 -33L10 -32 M-5 -24Q7 -21 15 -27',
      null,'#73494a',2);
    oval(c,-17,-46,2.6,2.1,'#27363d');oval(c,17,-48,2.6,2.1,'#27363d');
    oval(c,-37,-42,6,11,'#b77560');shape(c,'M-39 -48q9 -1 5 12',null,'#7b5148',1.5);
    shape(c,'M-16 15L-3 31L-25 43L-33 25Z M18 15L2 31L22 42L34 26Z','#ddcfad','#637779');
    shape(c,'M-3 32V98 M-48 40L-53 86 M38 37L49 79 M19 58H36V76H19Z',null,'#d5d2aa72',1.8);
    if(technician){
      shape(c,'M-43 -72Q-38 -110 -12 -112Q20 -119 40 -90L48 -76Q20 -65 -46 -63Z',
        grad(c,0,-114,18,-64,[[0,'#fae2a4'],[1,'#bc824b']]),'#744c3c',1.4);
      shape(c,'M-48 -70Q-11 -62 49 -77 M-21 -108L-25 -77',null,'#ffdf9b',2);
    }
  }
  function clock(c,kind,style){
    shadow(c,0,84,92,15);
    oval(c,0,0,83,83,'#182d37');oval(c,0,0,78,78,grad(c,-61,-62,65,62,[[0,'#dae1c9'],[1,'#687e79']]));
    oval(c,0,0,70,70,'#e0d8b7');oval(c,0,0,65,65,'#d7d8be');
    for(let i=0;i<60;i++){
      c.save();c.rotate(i*Math.PI/30);
      shape(c,`M0 -62v${i%5?3:8}`,null,'#2d454e',i%5?1:2.8);c.restore();
    }
    for(const [v,x,y] of [['12',0,-48],['3',49,0],['6',0,49],['9',-49,0]])ink(c,v,x,y,'#304850',11,'center');
    shape(c,'M-52 -34Q-20 -68 28 -48',null,'#fff4d9aa',2);
  }
  function bank(c,kind,style){
    shadow(c,0,78,118,18);
    shape(c,'M-95 -36L-44 -79L93 -58V56L43 75L-95 60Z',
      grad(c,-90,-69,70,65,[[0,'#d6c7a3'],[.5,'#a9a68a'],[1,'#617875']]),'#455b5a',2);
    shape(c,'M43 -41L93 -57V56L43 75Z','#647f7c','#536d6d');
    shape(c,'M-106 -32L-34 -89L49 -41L95 -59L17 -96L-34 -89Z','#a88062','#e0c298',2);
    for(let i=0;i<4;i++){
      const x=-85+i*34;
      shape(c,`M${x} -28h16v82h-16Z`,grad(c,x,0,x+16,0,[[0,'#ddd3ad'],[1,'#8f9884']]),'#5f7168');
      box(c,x-2,-29,21,5,'#cabc9a');
    }
    for(let i=0;i<5;i++)shape(c,`M-105 ${57+i*4}L46 ${64+i*4}L94 ${50+i*4}`,null,'#5b6863',2);
    shape(c,'M-102 -31L-33 -82L43 -38Z','#b39775','#ecd1a4',1.7);
    ink(c,'BANK',-33,-46,'#273d42',14,'center');
  }
  function relay(c,kind,style){
    shadow(c,0,96,101,12);
    shape(c,'M-74 91L-19 -78H20L75 91 M-49 91L-12 -79H12L52 91 M-63 56H63 M-48 17H48 M-34 -26H34',
      null,'#829991',4.6);
    shape(c,'M-72 89L49 18L-47 17L31 -27H-34L19 -68 M71 89L-49 18L47 17L-31 -27H34L-19 -68',null,'#4f6c72',2.4);
    [[-27,-74,0],[18,-71,0],[-10,-53,0]].forEach(([x,y])=>{
      panel(c,x,y,15,32,grad(c,x,y,x+15,y,[[0,'#e1dac3'],[1,'#819294']]));
      shape(c,`M${x+4} ${y+3}v25`,null,'#fbede2',2);
    });
  }
  function notebook(c,kind,style){
    shadow(c,0,77,108,17);
    shape(c,'M-104 -47L-37 -77L46 -60L107 -66V61L42 78L-35 65L-104 74Z','#414d4b','#9e9881',2);
    shape(c,'M-99 -52L-36 -79L0 -65L48 -68L100 -72V54L49 69L0 57L-37 55L-99 64Z',
      grad(c,-99,-69,95,62,[[0,'#fff3ce'],[.52,'#d6c6a5'],[.55,'#f5e5be'],[1,'#dcceac']]),'#625b4c');
    for(let i=0;i<7;i++){
      shape(c,`M-91 ${-39+i*13}L-40 ${-55+i*13}L-7 ${-46+i*13} M7 ${-50+i*13}L48 ${-56+i*13}L90 ${-59+i*13}`,
        null,'#6f978b80',1.2);
    }
    shape(c,'M-94 2L-58 -18L-33 15L-10 7L16 13L43 -18L77 -27L94 -18',null,'#b4614b',3);
    shape(c,'M0 -66V58',null,'#867655',2.3);
  }
  function payment(c,kind,style) {
    shadow(c,4,70,111,18);
    shape(c,'M-77 -26L80 -66L109 16L-49 54Z','#81836f','#b5b197',2);
    shape(c,'M-96 -43L58 -80L84 2L-70 41Z',
      grad(c,-90,-47,62,25,[[0,'#d2dfb4'],[.5,'#91b296'],[1,'#6a8973']]),'#435d55',2);
    c.save();c.translate(-4,-19);c.rotate(-.234);
    shape(c,'M-70 -31H69V31H-70Z',null,'#39594f',1.3);
    for(let i=0;i<9;i++){
      c.strokeStyle='#d8e4af94';c.lineWidth=.8;
      c.beginPath();c.ellipse(2,0,42,12,i*Math.PI/9,0,Math.PI*2);c.stroke();
    }
    ink(c,'ILLUSTRATIVE NOTE',-60,21,'#2b514a',7);c.restore();
    shape(c,'M41 -25L100 -16L88 69L27 59Z','#f3e1bd','#847b67',1.6);
    c.save();c.translate(68,9);c.rotate(.139);
    ink(c,'RECEIPT',0,-20,'#2c4c52',8,'center');
    for(let i=0;i<5;i++)box(c,-23,-7+i*6,31+(i%2)*9,1.2,'#7b8b7b');
    for(let i=0;i<19;i++)box(c,-23+i*2.15,29,i%3===0?1.5:.7,12,'#39494a');
    c.restore();
  }
  function instrument(c,kind,style){
    shadow(c,0,96,96,12);
    shape(c,'M-18 3L-70 97M12 7L55 97M-2 6L-1 101',null,'#8c9890',8);
    shape(c,'M-16 3L-69 95M10 12L54 95M-3 8V98',null,'#d9b584',2.4);
    shape(c,'M-30 -66Q2 -83 33 -61L47 -25L33 20H-40L-48 -28Z',
       grad(c,-46,-61,32,28,[[0,'#ebc587'],[.65,'#b47b4d'],[1,'#78573d']]),'#4c3d36',2);
    oval(c,-1,-41,36,27,'#56686b');oval(c,-1,-41,28,22,'#243a50');oval(c,-7,-48,16,10,'#80c3bd');
    panel(c,-23,-2,31,13,'#263e45','#686a62');screws(c,[[-32,10],[34,9]]);
  }
  function sun(c,kind,style){
    const g=c.createRadialGradient(-20,-16,7,0,0,110);
    [[0,'#fff4ba'],[.41,'#efb758'],[.68,'#e58050'],[.72,'#de7546a0'],[1,'#e5854200']].forEach(([t,v])=>g.addColorStop(t,v));
    oval(c,0,0,113,113,g);c.save();c.beginPath();c.arc(0,0,72,0,Math.PI*2);c.clip();
    for(let i=0;i<31;i++){
      const x=hash(i+8)*144-72,y=hash(i+123)*145-72;
      shape(c,`M${x} ${y}q12 -12 24 -5t23 1`,null,i%3?'#bc543c36':'#ffeb9d92',1.8);
    }c.restore();
  }
  function globe(c,kind,style){
    const g=c.createRadialGradient(-35,-24,5,5,1,94);
    [[0,'#3c8f9c'],[.7,'#225364'],[1,'#102b42']].forEach(([t,v])=>g.addColorStop(t,v));
    oval(c,0,0,87,86,'#6bb8c94f');oval(c,0,0,83,82,g);
    c.save();c.beginPath();c.arc(0,0,82,0,Math.PI*2);c.clip();
    shape(c,'M-69 -54Q-27 -83 -8 -52L-2 -35L-13 -19L-31 -14L-34 1L-48 -3L-55 -25L-80 -35Z M-35 7L-12 15L5 33L-12 57L-24 78L-29 43L-43 23Z M21 -49L46 -62L83 -43L82 -16L56 -9L35 -19L16 -12L9 -27Z M62 24L90 31L93 51L67 56L53 43Z',
      '#8cb7a1','#bdd2a386',1);
    for(let i=-2;i<=2;i++){
      shape(c,`M-86 ${i*23}Q0 ${i*32+13} 86 ${i*23} M0 -83Q${i*68} 0 0 83`,
        null,'#8cd2d87c',1.2);
    }c.restore();
  }

  const assets={
    phone:receiver, monitor:receiver, receiver, truck, tractor:truck, satellite,
    'satellite-b':satellite, person, engineer:person, clock, bank, relay, notebook,
    instrument, sun, globe, payment,
  };
  function articulate(c,asset,a,t,progress) {
    if(asset==='truck'||asset==='tractor'){
      const rig=a.rig||resolveVehicle(asset,a.geometry);
      if(rig.issues.length) throw new Error(rig.issues.join('; '));
      for(const {x,y,r,anchorY} of rig.wheels){
        if(y>anchorY) shape(c,`M${x-6} ${anchorY-3}h12v${y-anchorY+4}h-12Z`,'#303e43');
        wheel(c,x,y,r,wheelTurn(a.travel||0,r));
      }
    }else if(asset==='person'||asset==='engineer'){
      const p=a.action==='gesture'?VES.math.easeInOut(Math.min(1,progress*1.7)):0;
      c.save();c.translate(shoulder.x,shoulder.y);c.rotate(-p*.94);
      shape(c,armOutline,
        grad(c,-12,-9,27,46,[[0,'#a6a591'],[1,asset==='engineer'?'#90614a':'#3b6d76']]),'#39474b',2);
      shape(c,'M42 42L54 41L61 33Q65 32 64 39L59 46L72 43Q76 45 72 49L61 58L45 59Z',
        '#c88e6e','#765850',1.1);c.restore();
    }else if(asset==='clock'){
      c.save();c.rotate(a.action==='tick'?t*.55:0);
      shape(c,'M-2 12L0 -50L2 12Z','#ad5a47');c.restore();
      shape(c,'M0 4L-34 -18 M0 5L18 -36',null,'#24414c',4);oval(c,0,0,4,4,'#734a49');
    }else if(asset==='receiver'){
      const n=a.action==='reacquire'?Math.floor(progress*3.99):a.action==='offline'?0:3;
      ink(c,n?'SIGNAL':'SEARCH',-69,-36,n?'#b2d5c4':'#e6ad79',11);
      for(let i=0;i<4;i++)box(c,-66+i*23,21-(i+1)*9,14,(i+1)*9,i<=n&&n?'#75bbc1':'#374e52');
    }else if(asset==='monitor'||asset==='phone'){
      const x=asset==='phone'?3:0,y=asset==='phone'?-10:-9;
      const radius=a.action==='uncertain'?5+progress*22:6;
      const off=a.action==='offline'||a.action==='stale';
      const pos=a.action==='track'?(-36+progress*72):0;
      const color=off?'#a95b49':'#267e8b';
      oval(c,x+pos,y,radius+4,radius+4,color+'40');
      oval(c,x+pos,y,4,4,color);
      const text={offline:'GPS UNAVAILABLE',stale:'LAST KNOWN FIX',uncertain:'LOW CONFIDENCE',
        track:'LIVE POSITION',local:'MAP STORED LOCALLY',time:'TIME REFERENCE',reacquire:'VERIFY FIX'}[a.action];
      if(text) ink(c,text,0,asset==='phone'?81:48,'#f7dcb0',asset==='phone'?6.4:8,'center');
    }
  }
  VES.illustrationAssets={assets,articulate,resolveVehicle,wheelTurn,shoulderAttached,shape,box,oval,grad,ink,map,shadow};
})();
