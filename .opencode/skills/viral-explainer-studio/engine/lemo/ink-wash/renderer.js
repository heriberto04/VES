/* Monochrome loaded brushstrokes on a single unrolling paper surface. */
(() => {
  const {hash,smooth}=VES.math;
  const paper='#f2ecde', ink='#221f1c', tones=[.16,.34,.60,.82,.96];
  const grain=document.createElement('canvas');
  grain.width=grain.height=192;
  const fiber=grain.getContext('2d');
  for(let i=0;i<2200;i++){
    fiber.fillStyle=i%8?'#7c695714':'#fff9ec94';
    fiber.fillRect(hash(i+200)*192,hash(i+6001)*192,1+hash(i+109)*4,1);
  }
  const clamp01=v=>Math.max(0,Math.min(1,v));
  function brush(ctx, stroke, w, h, amount, seed, seconds=0){
    if(amount<=0) return;
    const pts=Array.isArray(stroke.points)&&stroke.points.length>=3
      ?stroke.points:[[20,60],[50,35],[80,60]];
    const [a,b,c]=pts;
    const tone=tones[Math.max(0,Math.min(4,stroke.tone|0))];
    const unit=Math.min(w,h)/100;
    /* wet-ink drift: a painted stroke keeps bleeding almost
       imperceptibly — samples wander on seeded slow phases and the
       wet halo breathes, so finished mountains are never frozen.
       Deterministic in seconds; amplitude grows with amount. */
    const drift=amount*unit*.16;
    const samples=Array.from({length:26},(_,i)=>{
      const t=i/25*amount,v=1-t;
      const x=(a[0]*v*v+2*b[0]*v*t+c[0]*t*t)*w/100
        +Math.sin(seconds*.62+seed*.37+i*.41)*drift;
      const y=(a[1]*v*v+2*b[1]*v*t+c[1]*t*t)*h/100
        +Math.cos(seconds*.53+seed*.29+i*.33)*drift*.7;
      const dx=((b[0]-a[0])*v+(c[0]-b[0])*t)*w;
      const dy=((b[1]-a[1])*v+(c[1]-b[1])*t)*h;
      const length=Math.hypot(dx,dy)||1;
      const radius=stroke.width*unit*(.04+.5*Math.sin(Math.PI*t)**1.15)
        *(.86+.28*hash(seed+i))
        *(1+.05*Math.sin(seconds*.8+seed+i*.5)*amount);
      return {x,y,rx:-dy/length*radius,ry:dx/length*radius};
    });
    ctx.save();
    ctx.fillStyle=ctx.strokeStyle=ink;
    if(stroke.medium==='wet'){
      for(const [scale,alpha] of [[1.26,.18],[.86,.42],[.67,.56]]){
        ctx.globalAlpha=tone*alpha;
        ctx.beginPath();
        for(const [i,{x,y,rx,ry}] of samples.entries()){
          const edge=scale*(1+(.5-hash(seed+i*2))*.23);
          ctx.lineTo(x+rx*edge,y+ry*edge);
        }
        for(const {x,y,rx,ry} of [...samples].reverse())ctx.lineTo(x-rx*scale,y-ry*scale);
        ctx.closePath();
        ctx.fill();
      }
    }
    const bristles=stroke.medium==='wet'?4:14;
    for(let i=0;i<bristles;i++){
      const offset=-.86+1.72*i/(bristles-1);
      ctx.globalAlpha=tone*(.20+.49*hash(seed+i*43));
      ctx.lineWidth=unit*(.13+.19*hash(seed+i*75));
      ctx.beginPath();
      let down=false;
      for(const [j,{x,y,rx,ry}] of samples.entries()){
        const cell=Math.floor(j*amount*.62);
        const mark=hash(seed+i*53+cell*113)>(stroke.medium==='dry'?.32:.12);
        if(mark && down)ctx.lineTo(x+rx*offset,y+ry*offset);
        else ctx.moveTo(x+rx*offset,y+ry*offset);
        down=mark;
      }
      ctx.stroke();
    }
    /* bloom drift: a soft wet pool travels slowly along the stroke
       (and pools at the leading tip while it is still painting), so
       ink keeps moving after the stroke itself is complete. Radial
       gradient only — no hard edge anywhere. */
    const travel=amount<1?1:((seconds*.055+hash(seed*3.1))%1);
    const at=samples[Math.min(25,Math.floor(travel*25))];
    const poolR=unit*(2.1+stroke.width*.16)*(1+.16*Math.sin(seconds*1.1+seed));
    const pool=ctx.createRadialGradient(at.x,at.y,0,at.x,at.y,poolR);
    const poolAlpha=(amount<1?.30:.20)*tone*amount;
    pool.addColorStop(0,`rgba(34,31,28,${poolAlpha.toFixed(3)})`);
    pool.addColorStop(.55,`rgba(34,31,28,${(poolAlpha*.45).toFixed(3)})`);
    pool.addColorStop(1,'rgba(34,31,28,0)');
    ctx.globalAlpha=1;ctx.fillStyle=pool;
    ctx.beginPath();ctx.arc(at.x,at.y,poolR,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }

  /* --- narration cast + declared shot (style-fidelity wave 2A) -------
     The protagonist is the subject the narration names, not the contract
     example: a named-but-absent drawable subject (e.g. "la Luna" over a
     generic city) is cast as hero (+co-hero), authored pieces demote to
     smaller support. The declared shot {type, angle, movement} drives a
     real reframing of the world layer; title/note stay outside it. */
  const foldTxt = s => String(s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const SUBJECT_WORDS = [
    ['moon', /\b(luna|moon)\b/, 'La Luna', 'The Moon'],
    ['wave', /\b(mareas?|tides?|olas?|waves?|oceano|ocean)\b/, 'La marea', 'The tide'],
    ['sun', /\b(sol|sun|amanecer|sunrise)\b/, 'El Sol', 'The Sun'],
    ['planet', /\b(planeta|planet|tierra|earth)\b/, 'El planeta', 'The planet'],
    ['rocket', /\b(cohete|rocket)\b/, 'El cohete', 'The rocket'],
    ['satellite', /\b(satelite|satellite)\b/, 'El satelite', 'The satellite'],
    ['boat', /\b(barco|bote|boat|ship|velero)\b/, 'El barco', 'The boat'],
    ['fish', /\b(pez|peces|fish|tiburon|shark|ballena|whale)\b/, 'El pez', 'The fish'],
    ['plane', /\b(avion|plane|airplane)\b/, 'El avion', 'The plane'],
    ['train', /\b(tren|train)\b/, 'El tren', 'The train'],
    ['tree', /\b(arbol|tree|bosque|forest|selva)\b/, 'El arbol', 'The tree'],
    ['mountain', /\b(montana|mountain|volcan|volcano)\b/, 'La montana', 'The mountain'],
    ['island', /\b(isla|island)\b/, 'La isla', 'The island'],
    ['bridge', /\b(puente|bridge)\b/, 'El puente', 'The bridge'],
    ['castle', /\b(castillo|castle)\b/, 'El castillo', 'The castle'],
    ['person', /\b(persona|person|heroe|hero|nina|nino|girl|boy|mujer|hombre)\b/, 'La protagonista', 'The hero'],
    ['star', /\b(estrella|star)\b/, 'La estrella', 'The star'],
    ['cloud', /\b(nube|cloud|lluvia|rain|tormenta|storm)\b/, 'La nube', 'The cloud'],
    ['flame', /\b(fuego|fire|llama|flame)\b/, 'El fuego', 'The fire'],
    ['drop', /\b(gota|drop|agua|water)\b/, 'La gota', 'The drop'],
    ['flower', /\b(flor|flower)\b/, 'La flor', 'The flower'],
    ['bird', /\b(pajaro|ave|bird)\b/, 'El pajaro', 'The bird'],
    ['gear', /\b(engranaje|gear|maquina|machine|motor)\b/, 'El engranaje', 'The gear'],
    ['bulb', /\b(bombilla|bulb|idea)\b/, 'La bombilla', 'The bulb'],
    ['book', /\b(libro|book)\b/, 'El libro', 'The book'],
    ['phone', /\b(telefono|phone|celular)\b/, 'El telefono', 'The phone'],
    ['camera', /\b(camara|camera|foto|photo)\b/, 'La camara', 'The camera'],
    ['key', /\b(llave|key)\b/, 'La llave', 'The key'],
    ['heart', /\b(corazon|heart)\b/, 'El corazon', 'The heart'],
    ['music', /\b(musica|music|cancion|song)\b/, 'La musica', 'The music'],
    ['clock', /\b(reloj|clock|tiempo|time)\b/, 'El reloj', 'The clock'],
    ['trophy', /\b(trofeo|trophy|premio|prize)\b/, 'El trofeo', 'The trophy'],
  ];
  const SKY_KINDS = { moon: 1, sun: 1, planet: 1, star: 1, cloud: 1,
    satellite: 1, rocket: 1, plane: 1, bird: 1 };
  const WATER_KINDS = { wave: 1, boat: 1, fish: 1, drop: 1 };
  function castItems(scene, elements) {
    const vc = scene.visualContext || {};
    const text = foldTxt([scene.title, scene.narration, vc.subject,
      vc.action, scene.purpose].join(' '));
    const spanish = /\b(la|el|las|los|de|una|con)\b/.test(text);
    const mentioned = SUBJECT_WORDS.filter(([, re]) => re.test(text));
    const items = (elements || []).map(e =>
      ({ ...e, at: [...(e.at || [50, 55])] }));
    const cast = [];
    for (const [kind, , es, en] of mentioned.slice(0, 2)) {
      if (items.some(e => e.kind === kind)) continue;
      const hero = cast.length === 0;
      const it = { kind,
        at: WATER_KINDS[kind] ? [hero ? 50 : 74, 76]
          : SKY_KINDS[kind] ? [hero ? 50 : 76, 30] : [hero ? 50 : 74, 52],
        size: kind === 'wave' ? 44 : hero ? 42 : 34,
        tone: hero ? 'soft' : 'accent', label: spanish ? es : en,
        cueAt: hero ? .05 : .3, narrated: true, hero, cohero: !hero };
      cast.push(it);
    }
    if (cast.length) items.unshift(...cast);
    if (cast.length) {
      /* authored pieces the narration never names demote to a smaller
         support row, clear of the hero/co-hero staging */
      const support = items.filter(e => !e.narrated &&
        !mentioned.some(([k]) => k === e.kind));
      support.forEach((e, i) => {
        e.size = Math.round((e.size || 26) * .58);
        e.at = [[16, 84, 30, 70, 50][i % 5], 86];
        e.support = true;
      });
    }
    const hero = cast[0] || items.find(e => e.highlight)
      || items.find(e => mentioned.some(([k]) => k === e.kind))
      || [...items].sort((a, b) => (b.size || 0) - (a.size || 0))[0] || null;
    if (hero) hero.hero = true;
    return { items, hero, cast, mentioned: mentioned.map(([k]) => k) };
  }
  function shotCam(scene, bp, t) {
    const raw = (scene.shot && typeof scene.shot === 'object') ? scene.shot
      : (scene.styleScene && scene.styleScene.shot)
      || ((scene.lemo || {}).shot) || {};
    const type = foldTxt(raw.type || raw.shotType || 'medium')
      .replace(/\s+/g, '-');
    const angle = foldTxt(raw.angle || raw.cameraAngle || 'eye-level');
    const move = foldTxt(raw.movement || raw.cameraMovement || 'static');
    let scale = { wide: .94, establishing: .94, group: 1, medium: 1.08,
      'close-up': 1.24, closeup: 1.24, 'extreme-close-up': 1.48,
      detail: 1.44, insert: 1.44, reaction: 1.26,
      'over-shoulder': 1.2 }[type] || 1.08;
    let dx = Math.sin(t * .43) * .004, dy = Math.cos(t * .37) * .003;
    let squash = 1;
    if (angle === 'high' || angle === 'overhead' || angle === 'aerial') {
      squash = .9; dy += .025;
    } else if (angle === 'low') { squash = 1.07; dy -= .02; }
    if (/zoom-in|push|dolly-in/.test(move)) scale *= .92 + .16 * bp;
    else if (/zoom-out|pull|dolly-out/.test(move)) scale *= 1.1 - .18 * bp;
    else if (/travelling|tracking|pan|orbit|fly/.test(move))
      dx += (bp - .5) * .07;
    return { scale, dx, dy, squash, type, angle, move };
  }
  function applyShot(ctx, cam, cx, cy, u) {
    ctx.translate(cx + cam.dx * u, cy + cam.dy * u);
    ctx.scale(cam.scale, cam.scale * cam.squash);
    ctx.translate(-cx, -cy);
  }

  /* Fallback painting: a scene authored with generic elements (or no
     strokes at all) used to crash on item.lemo.strokes.entries. Derive
     loaded-brush strokes from the narration cast instead: hero large in
     the blank paper, co-hero below, support as a small ridge row. */
  function strokesFor(scene, item) {
    const authored = item && item.lemo && item.lemo.strokes;
    if (Array.isArray(authored) && authored.length) return authored;
    const casted = castItems(scene, (item && item.lemo && item.lemo.elements) || []);
    const strokes = [];
    const push = (points, width, tone, medium, cueAt) =>
      strokes.push({ points, width, tone, medium, cueAt });
    casted.items.forEach((e, idx) => {
      const hero = e.hero, co = e.cohero;
      const cx = hero ? 46 : co ? 60 : e.at[0];
      const cy = hero ? 36 : co ? 70 : 84;
      const r = hero ? 17 : co ? 15 : 6;
      const cue = e.cueAt == null ? .08 + idx * .12 : e.cueAt;
      if (e.kind === 'moon') {
        push([[cx + r * .5, cy - r], [cx - r * 1.15, cy], [cx + r * .5, cy + r]], 7, 3, 'wet', cue);
        push([[cx + r * .72, cy - r * .82], [cx - r * .28, cy], [cx + r * .72, cy + r * .82]], 4, 1, 'wet', cue + .08);
      } else if (e.kind === 'wave' || e.kind === 'boat' || e.kind === 'fish') {
        for (let k = 0; k < 3; k++)
          push([[cx - r * 1.7, cy + k * r * .42], [cx - r * .2, cy - r * .55 + k * r * .42],
                [cx + r * 1.7, cy + r * .1 + k * r * .42]],
               7 - k * 1.6, 3 - k, k === 2 ? 'dry' : 'wet', cue + k * .07);
        push([[cx + r * 1.55, cy + r * .15], [cx + r * 1.95, cy - r * .5],
              [cx + r * 1.35, cy - r * .72]], 5, 3, 'wet', cue + .2);
      } else if (e.kind === 'sun' || e.kind === 'star' || e.kind === 'planet') {
        push([[cx - r, cy], [cx, cy - r * 1.25], [cx + r, cy]], 6, 3, 'wet', cue);
        push([[cx + r, cy], [cx, cy + r * 1.25], [cx - r, cy]], 6, 2, 'wet', cue + .08);
      } else if (e.kind === 'person' || e.kind === 'crowd') {
        push([[cx, cy - r], [cx + r * .18, cy], [cx - r * .1, cy + r * 1.2]], 6, 4, 'wet', cue);
        push([[cx - r * .8, cy - r * .2], [cx, cy + r * .1], [cx + r * .85, cy - r * .45]], 4, 2, 'dry', cue + .08);
      } else {
        /* ridge / roof / gesture: two loaded diagonals and a dry base */
        push([[cx - r * 1.25, cy + r * .8], [cx - r * .15, cy - r], [cx + r * .55, cy + r * .35]],
             hero ? 8 : 5, 3, 'wet', cue);
        push([[cx + r * .2, cy - r * .35], [cx + r * .8, cy + r * .3], [cx + r * 1.3, cy + r * .85]],
             hero ? 6 : 4, 1, 'dry', cue + .08);
        push([[cx - r * 1.4, cy + r * 1.05], [cx, cy + r * .92], [cx + r * 1.4, cy + r * 1.05]],
             3.5, 2, 'dry', cue + .14);
      }
    });
    if (!strokes.length)
      push([[28, 62], [50, 30], [74, 60]], 8, 3, 'wet', .06);
    return strokes;
  }
  VES.registerStyle('lemo:ink-wash',{draw(ctx,w,h,scene,t,progress){
    const vertical=h>w,u=Math.min(w,h),old=window.__PREV_SCENE__;
    const comesFromPaper=old?.visualStyle==='lemo:ink-wash';
    const slide=comesFromPaper?Math.min(.54,scene.durationSec*.28):0;
    const offset=slide?(1-smooth(t/slide))*w:0; /* slide is seconds */
    /* beat progress drives painting (never raw seconds): strokes are
       cue-aware (stroke.cueAt / lemo.cues) or spread so the last one
       finishes at ~85% of the beat; t only drives mist/bloom drift */
    const dur=Math.max(1,scene.durationSec||5);
    const bp=progress==null?clamp01(t/dur):clamp01(progress);
    const slideFrac=slide/dur;
    const phase=clamp01((bp-slideFrac)/Math.max(.2,1-slideFrac));
    const cam=shotCam(scene,bp,t);
    const strokePhase=(item,stroke,i)=>{
      const n=Math.max(1,strokesFor(scene,item).length);
      const cues=item.lemo&&(item.lemo.cues||item.lemo.words);
      let cue=stroke.cueAt!=null?clamp01(stroke.cueAt):null;
      if(cue==null&&Array.isArray(cues)){
        if(typeof cues[i]==='number')cue=clamp01(cues[i]);
        else{const key=String(stroke.word||stroke.id||stroke.label||'').toLowerCase();
          for(const c of cues)if(c&&String(c.word||c.id||c.label||'').toLowerCase()===key&&key){
            const at=c.at==null?c.cueAt:c.at;if(at!=null){cue=clamp01(at);break;}}}}
      if(cue==null&&cues&&!Array.isArray(cues))
        for(const key of [stroke.word,stroke.id,stroke.label])
          if(key!=null&&cues[key]!=null){cue=clamp01(cues[key]);break;}
      if(cue!=null)return smooth(clamp01((phase-cue)/(cue>.78?Math.max(.07,.92-cue):.16)));
      const start=.04,end=.85;
      const span=Math.min(.2,Math.max(.09,(end-start)/Math.max(n,2)*1.7));
      const at=n===1?start:start+(end-span-start)*(i/(n-1));
      return smooth(clamp01((phase-at)/span));
    };
    ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
    const edge=ctx.createRadialGradient(w*.5,h*.44,u*.30,w*.5,h*.44,h*.82);
    edge.addColorStop(0,'#fff0');edge.addColorStop(1,'#9e825d29');
    ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
    ctx.fillStyle=ctx.createPattern(grain,'repeat');ctx.fillRect(0,0,w,h);
    /* authored 0-100 coordinates are square: keep the sheet near-square
       (capped ratio) so a unified painting is not squashed flat in
       landscape, and scale it up to fill the stage height */
    const height=h*(vertical?.66:.7);
    const width=Math.min(w*.9,height*(vertical?.94:1.14));
    const top=h*(vertical?.09:.07);
    function sheet(item,x,sheetPhase,seconds){
      ctx.save();
      /* sheet breathing: a barely-there scale/drift around its centre
         keeps every ink edge alive after painting completes */
      const breathe=1+Math.sin(seconds*.5)*.0045;
      ctx.translate(x+w/2+cam.dx*u,top+height/2+cam.dy*u);
      /* declared shot: wide unrolls the whole sheet, close-up leans
         into the hero stroke; angle squashes the paper plane */
      ctx.scale(breathe*cam.scale,breathe*cam.scale*cam.squash);
      ctx.translate(-width/2+Math.sin(seconds*.43)*u*.004,
        -height/2+Math.cos(seconds*.37)*u*.003);
      ctx.globalCompositeOperation='multiply';
      for(const [i,stroke] of strokesFor(scene,item).entries()){
        const amount=sheetPhase>=1?1:strokePhase(item,stroke,i);
        brush(ctx,stroke,width,height,amount,523*i+43,seconds);
      }
      ctx.globalCompositeOperation='source-over';
      ctx.fillStyle=ink;ctx.font=`italic 600 ${u*.044}px Georgia, serif`;
      /* title + seal sign the sheet late, fading in as painting ends */
      const signAlpha=sheetPhase>=1?1:smooth(clamp01((phase-.76)/.14));
      if(signAlpha>0){
        ctx.globalAlpha=signAlpha;
        /* title + seal registered together at the sheet's lower edge */
        ctx.fillText(item.title||'',0,height+u*.08,w*.72);
        const tw=Math.min(ctx.measureText(item.title||'').width,w*.72);
        ctx.fillStyle='#a63228';
        ctx.fillRect(tw+u*.025,height+u*.045,u*.03,u*.036);
        ctx.strokeStyle='rgba(242,236,222,.9)';ctx.lineWidth=Math.max(1,u*.003);ctx.lineCap='round';
        const sx=tw+u*.025,sy=height+u*.045;
        ctx.beginPath();
        ctx.moveTo(sx+u*.007,sy+u*.012);ctx.lineTo(sx+u*.023,sy+u*.012);
        ctx.moveTo(sx+u*.015,sy+u*.006);ctx.lineTo(sx+u*.015,sy+u*.03);
        ctx.stroke();
        ctx.globalAlpha=1;
      }
      ctx.restore();
    }
    if(offset>0)sheet(old,offset-w,1,t);
    sheet(scene,offset,phase,t);
    /* continuous motion: mist drifting across the sheet as soft
       radial-gradient ellipses — alpha reaches zero at every edge,
       so there is no band/rectangle artifact (the old linear-gradient
       fillRect left a hard vertical edge on the paper). Centres stay
       in the upper sheet, clear of the title/seal and caption zone. */
    ctx.save();
    for(let i=0;i<3;i++){
      const rx=w*(.34+i*.07),ry=h*(.15+i*.025);
      const span=w+rx*2;
      const mx=(((t*(.028+i*.009)+i*.47)%1)*span)-rx;
      const my=h*(.30+i*.11)+Math.sin(t*.4+i*2.2)*h*.02;
      ctx.save();
      ctx.translate(mx,my);ctx.scale(1,ry/rx);
      const mist=ctx.createRadialGradient(0,0,0,0,0,rx);
      const a=.15-i*.03;
      mist.addColorStop(0,`rgba(108,128,138,${a.toFixed(3)})`);
      mist.addColorStop(.55,`rgba(108,128,138,${(a*.45).toFixed(3)})`);
      mist.addColorStop(1,'rgba(108,128,138,0)');
      ctx.fillStyle=mist;
      ctx.beginPath();ctx.arc(0,0,rx,0,Math.PI*2);ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }});
})();
