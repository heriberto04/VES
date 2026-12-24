/* Original tabletop brick style adapter. Style reference: Lemo-Opuscar Brick Toy. */
(() => {
  const {lerp,smooth,wrapLines}=VES.math;
  const colors={red:'#c91a09',blue:'#0055bf',yellow:'#f2cd37',
    green:'#237841',white:'#f2f2ee',charcoal:'#1b2a34'};
  let stage;
  /* --- narration cast + camera (style-fidelity) -----------------------
     The beat's protagonist is the subject the narration names, not the
     contract example: if the title/narration/visualContext names a
     drawable subject that the authored elements omit (e.g. "la Luna"
     over a generic city), it is cast as hero and the authored pieces
     demote to background support. The declared shot {type, angle,
     movement} drives a real reframing of the miniature (scale, focal
     offset, vertical squash, movement over the beat); title/note stay
     outside the camera so captions remain safe. */
  const foldTxt = s => String(s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const SUBJECT_WORDS = [
    ['moon', /\b(luna|moon)\b/, 'La Luna', 'The Moon'],
    ['wave', /\b(mareas?|tides?|olas?|waves?|oceano|ocean|mar)\b/, 'La marea', 'The tide'],
    ['sun', /\b(sol|sun|amanecer|sunrise)\b/, 'El Sol', 'The Sun'],
    ['planet', /\b(planeta|planet|tierra|earth)\b/, 'El planeta', 'The planet'],
    ['rocket', /\b(cohete|rocket|nave espacial)\b/, 'El cohete', 'The rocket'],
    ['satellite', /\b(satelite|satellite)\b/, 'El satelite', 'The satellite'],
    ['boat', /\b(barco|bote|boat|ship|velero)\b/, 'El barco', 'The boat'],
    ['fish', /\b(pez|peces|fish|tiburon|shark|ballena|whale)\b/, 'El pez', 'The fish'],
    ['plane', /\b(avion|plane|airplane)\b/, 'El avion', 'The plane'],
    ['train', /\b(tren|train)\b/, 'El tren', 'The train'],
    ['car', /\b(carro|coche|auto|car)\b/, 'El carro', 'The car'],
    ['tree', /\b(arbol|tree|bosque|forest|selva)\b/, 'El arbol', 'The tree'],
    ['mountain', /\b(montana|mountain|volcan|volcano)\b/, 'La montana', 'The mountain'],
    ['island', /\b(isla|island)\b/, 'La isla', 'The island'],
    ['bridge', /\b(puente|bridge)\b/, 'El puente', 'The bridge'],
    ['castle', /\b(castillo|castle)\b/, 'El castillo', 'The castle'],
    ['house', /\b(casa|house|hogar|home)\b/, 'La casa', 'The house'],
    ['building', /\b(edificio|building|ciudad|city)\b/, 'La ciudad', 'The city'],
    ['person', /\b(persona|person|heroe|hero|nina|nino|girl|boy|mujer|hombre)\b/, 'La protagonista', 'The hero'],
    ['star', /\b(estrella|star)\b/, 'La estrella', 'The star'],
    ['cloud', /\b(nube|cloud|lluvia|rain|tormenta|storm)\b/, 'La nube', 'The cloud'],
    ['flame', /\b(fuego|fire|llama|flame)\b/, 'El fuego', 'The fire'],
    ['drop', /\b(gota|drop)\b/, 'La gota', 'The drop'],
    ['flower', /\b(flor|flower)\b/, 'La flor', 'The flower'],
    ['bird', /\b(pajaro|ave|bird)\b/, 'El pajaro', 'The bird'],
    ['gear', /\b(engranaje|gear|maquina|machine|motor)\b/, 'El engranaje', 'The gear'],
    ['bulb', /\b(bombilla|bulb)\b/, 'La bombilla', 'The bulb'],
    ['book', /\b(libro|book)\b/, 'El libro', 'The book'],
    ['phone', /\b(telefono|phone|celular)\b/, 'El telefono', 'The phone'],
    ['camera', /\b(camara|camera|foto|photo)\b/, 'La camara', 'The camera'],
    ['key', /\b(llave|key)\b/, 'La llave', 'The key'],
    ['heart', /\b(corazon|heart)\b/, 'El corazon', 'The heart'],
    ['music', /\b(musica|music|cancion|song)\b/, 'La musica', 'The music'],
    ['clock', /\b(reloj|clock)\b/, 'El reloj', 'The clock'],
    ['trophy', /\b(trofeo|trophy|premio|prize)\b/, 'El trofeo', 'The trophy'],
  ];
  const SUBJECT_COLOR = { moon:'#f7e8a0', wave:'#2a9dcc', sun:'#f6d860',
    planet:'#4ea5d9', rocket:'#e8e8f0', satellite:'#c0c8d8', boat:'#c96f4a',
    fish:'#4ecdc4', plane:'#e8e8f0', train:'#3d8b6d', car:'#e4572e',
    tree:'#3d8b6d', mountain:'#8a7a9a', island:'#8fce6e', bridge:'#b07d4f',
    castle:'#9a7a68', house:'#e07a5f', building:'#7a8aa0', person:'#ff5d8f',
    star:'#ffd23f', cloud:'#ffffff', flame:'#ff7a45', drop:'#4ea5d9',
    flower:'#ff8fab', bird:'#4ecdc4', gear:'#aab7ae', bulb:'#ffd23f',
    book:'#7c5cff', phone:'#5a7aa8', camera:'#33415c', key:'#e9c46a',
    heart:'#ff3860', music:'#7c5cff', clock:'#e9c46a', trophy:'#ffd23f' };
  const SKY_KINDS = { moon: 1, sun: 1, planet: 1, star: 1, cloud: 1,
    satellite: 1, rocket: 1, plane: 1, bird: 1 };
  const WATER_KINDS = { wave: 1, boat: 1, fish: 1, drop: 1 };
  function beatCast(scene, m) {
    const vc = scene.visualContext || {};
    const text = foldTxt([scene.title, scene.narration, vc.subject,
      vc.action, scene.purpose].join(' '));
    const spanish = /\b(la|el|las|los|de|una|con)\b/.test(text);
    const mentioned = SUBJECT_WORDS.filter(([, re]) => re.test(text));
    const items = (m.elements || []).map(e => ({ ...e, at: [...(e.at || [50, 55])] }));
    /* cast up to two named-but-absent subjects, first named = hero */
    const cast = [];
    for (const [kind, , es, en] of mentioned.slice(0, 2)) {
      if (items.some(e => e.kind === kind)) continue;
      const it = { kind, at: WATER_KINDS[kind] ? [50, 80] : SKY_KINDS[kind] ? [50, 34] : [50, 56],
        size: kind === 'wave' ? 46 : 38, tone: 'soft',
        color: SUBJECT_COLOR[kind],
        label: spanish ? es : en, cueAt: .06 + cast.length * .34,
        narrated: true };
      items.unshift(it); cast.push(it);
    }
    const shot = (scene.shot && typeof scene.shot === 'object') ? scene.shot : {};
    const subjectName = foldTxt([].concat(shot.subject || []).join(' '));
    if (cast[1]) cast[1].cohero = true;
    let hero = cast[0]
      || items.find(e => e.highlight)
      || items.find(e => mentioned.some(([k]) => k === e.kind))
      || items.find(e => subjectName && (foldTxt(e.label) === subjectName
           || foldTxt(e.kind) === subjectName || foldTxt(e.id) === subjectName))
      || [...items].sort((a, b) => (b.size || 0) - (a.size || 0))[0] || null;
    for (const e of items) {
      e.hero = e === hero;
      if (e.hero) e.cueAt = Math.min(e.cueAt == null ? .06 : e.cueAt, .08);
    }
    const kinds = new Set([...mentioned.map(([k]) => k),
      ...(hero ? [hero.kind] : [])]);
    const setting = (kinds.has('moon') || kinds.has('wave')) ? 'night-coast'
      : (kinds.has('boat') || kinds.has('fish')) ? 'water'
      : [...kinds].some(k => SKY_KINDS[k]) ? 'sky'
      : (kinds.has('tree') || kinds.has('flower')) ? 'forest'
      : (kinds.has('building') || kinds.has('car') || kinds.has('train')) ? 'city'
      : 'stage';
    return { items, hero, setting, mentioned: [...kinds] };
  }
  function shotCam(scene, m, bp, t) {
    const raw = (scene.shot && typeof scene.shot === 'object') ? scene.shot
      : (scene.styleScene && scene.styleScene.shot)
      || (m.shot && typeof m.shot === 'object' ? m.shot : null)
      || (m.camera && typeof m.camera === 'object' ? m.camera : null) || {};
    const type = foldTxt(raw.type || raw.shotType || 'medium').replace(/\s+/g, '-');
    const angle = foldTxt(raw.angle || raw.cameraAngle || 'eye-level');
    const move = foldTxt(raw.movement || raw.cameraMovement || 'static');
    let scale = { wide: 1, establishing: 1, group: 1.05, medium: 1.13,
      'close-up': 1.31, closeup: 1.31, 'extreme-close-up': 1.46,
      detail: 1.43, insert: 1.43, reaction: 1.27, 'over-shoulder': 1.21,
      reverse: 1.17, contraplano: 1.17, aerial: 1.07, pov: 1.23 }[type] || 1.11;
    let sy = scale, rot = 0, dx = 0, dy = 0;
    if (/low|bajo/.test(angle)) { sy *= 1.06; dy += .035; }
    if (/high|alto/.test(angle)) { sy *= .94; dy -= .035; }
    if (/top|ceni/.test(angle) || type === 'aerial') { sy *= .8; dy -= .02; }
    if (/dutch|holandes/.test(angle)) rot += .035;
    if (/profile|perfil/.test(angle)) dx += .045;
    if (type === 'reverse' || type === 'contraplano') dx -= .055;
    if (type === 'over-shoulder') dx += .055;
    const e = bp * bp * (3 - 2 * bp); /* smoothstep over the beat */
    if (/zoom-in|push/.test(move)) scale *= .93 + .15 * e, sy *= .93 + .15 * e;
    else if (/zoom-out|pull/.test(move)) scale *= 1.08 - .13 * e, sy *= 1.08 - .13 * e;
    else if (/pan/.test(move)) dx += (.5 - e) * .1;
    else if (/travell|tracking|dolly/.test(move)) {
      dx += (.5 - e) * .12; dy += (e - .5) * .045;
      scale *= 1 + .05 * e; sy *= 1 + .05 * e;
    } else if (/orbit/.test(move)) { rot += (e - .5) * .055; dx += Math.sin(e * Math.PI) * .05; }
    else if (/crane/.test(move)) { dy += (.5 - e) * .09; sy *= .96 + .07 * e; }
    else if (/handheld/.test(move)) { dx += Math.sin(t * 2.1) * .005; dy += Math.cos(t * 1.7) * .004; }
    else { scale *= .985 + .03 * e; sy *= .985 + .03 * e; } /* settled push */
    return { sx: scale, sy, rot, dx, dy, type, angle, move };
  }
  function applyCam(ctx, cam, w, h, st) {
    const cx = w / 2, cy = st.y + st.height * .42;
    ctx.translate(cx + cam.dx * st.u, cy + cam.dy * st.u);
    ctx.rotate(cam.rot); ctx.scale(cam.sx, cam.sy); ctx.translate(-cx, -cy);
  }
  /* foreground depth: dark corner silhouettes (shore / foliage /
     rooftops) nearer than the hero, centre and captions kept clear */
  function foreDepth(ctx, w, h, st, setting, t) {
    ctx.save();
    ctx.fillStyle = setting === 'night-coast' || setting === 'water'
      ? 'rgba(8,32,54,.88)' : setting === 'forest' ? 'rgba(16,42,26,.85)'
      : 'rgba(24,24,38,.8)';
    for (const side of [0, 1]) {
      const bx = side ? w : 0, dir = side ? -1 : 1;
      ctx.beginPath(); ctx.moveTo(bx, h);
      for (let i = 0; i <= 5; i++) {
        const fx = bx + dir * st.u * (.34 * i / 5);
        const fy = h - st.u * (.028 + .05 * Math.abs(Math.sin(i * 1.7 + side * 2
          + (setting === 'night-coast' ? t * .9 : 0))));
        ctx.lineTo(fx, fy);
      }
      ctx.lineTo(bx + dir * st.u * .34, h); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  /* voxel protagonist: the narrated subject built from bricks beside
     the authored model (crescent moon, tide wave, sun, star...) */
  const VOXEL = {
    star: ['...X...','...X...','.XXXXX.','..XXX..','.XX.XX.','XX...XX'],
    heart: ['.XX.XX.','XXXXXXX','XXXXXXX','.XXXXX.','..XXX..','...X...'],
    tree: ['...X...','..XXX..','.XXXXX.','XXXXXXX','...X...','...X...'],
    rocket: ['...X...','..XXX..','..XXX..','.XXXXX.','.X.X.X.','X..X..X'],
    fish: ['....XX.','.XXXXXX','XXXXXXX','.XXXXXX','....XX.'],
    boat: ['...X...','...XX..','...XXX.','XXXXXXX','.XXXXX.'],
    house: ['...X...','..XXX..','.XXXXX.','XXXXXXX','XX.X.XX','XX.X.XX'],
    person: ['..XXX..','..XXX..','.XXXXX.','X.XXX.X','..X.X..','.X...X.'],
    planet: ['..XXX..','.XXXXX.','XXXXXXX','XXXXXXX','.XXXXX.','..XXX..'],
    cloud: ['..XXX..','.XXXXX.','XXXXXXX'],
    mountain: ['...X...','..XXX..','..XXX..','.XXXXX.','XXXXXXX'],
    car: ['..XXX..','.XXXXX.','XXXXXXX','X.X.X.X'],
    train: ['.XXXXX.','.XXXXX.','.XXXXX.','XXXXXXX','X.X.X.X'],
    plane: ['...X...','...X...','XXXXXXX','...X...','..XXX..'],
    flower: ['.X.X.X.','..XXX..','.XXXXX.','...X...','..XXX..'],
    bird: ['....XX.','..XXXX.','XXXX...','.XX....'],
    key: ['.XX....','X..X...','.XX.XX.','....X..','....XX.'],
    book: ['XXXXXXX','X.XXX.X','X.XXX.X','XXXXXXX'],
    phone: ['.XXXXX.','.X...X.','.X...X.','.XXXXX.'],
    camera: ['..XXX..','XXXXXXX','XX.X.XX','XXXXXXX'],
    gear: ['X.X.X.X','.XXXXX.','XXXXXXX','.XXXXX.','X.X.X.X'],
    bulb: ['..XXX..','.XXXXX.','.XXXXX.','..XXX..','..X.X..'],
    bridge: ['X.....X','X.XXX.X','XXXXXXX','X.....X'],
    island: ['...X...','..XXX..','.XXXXX.','XXXXXXX'],
    castle: ['X.X.X.X','XXXXXXX','XX.X.XX','XX.X.XX'],
    building: ['.XXXXX.','.X.X.X.','.XXXXX.','.X.X.X.','.XXXXX.'],
    clock: ['..XXX..','.X.X.X.','.XXXXX.','..XXX..'],
    trophy: ['XXXXXXX','.XXXXX.','..XXX..','..XXX..','.XXXXX.'],
    music: ['....XX.','....X.X','....X..','.XX.X..','XXXX...'],
    flame: ['...X...','..XX...','.XXXX..','XXXXXX.','.XXXX..'],
    drop: ['...X...','..XXX..','.XXXXX.','.XXXXX.','..XXX..'],
    satellite: ['XX...XX','.XXXXX.','..XXX..','.XXXXX.','XX...XX'],
  };
  const VOXEL_COLOR = { moon:'#f2cd37', wave:'#0055bf', sun:'#f2cd37',
    star:'#f2cd37', heart:'#c91a09', tree:'#237841', rocket:'#f2f2ee',
    fish:'#0055bf', boat:'#c91a09', house:'#c91a09', person:'#0055bf',
    planet:'#237841', cloud:'#f2f2ee', mountain:'#1b2a34', car:'#c91a09',
    train:'#237841', plane:'#f2f2ee', flower:'#c91a09', bird:'#0055bf' };
  function voxelSubject(s, kind, cx, baseY, cz, unit, t, bp) {
    const color = VOXEL_COLOR[kind] || '#f2cd37';
    const cube = (gx, gy, col) => s.draw('box',
      [cx + gx * unit, baseY + gy * unit, cz],
      [unit * .94, unit * .94, unit * .94], col, 1);
    if (kind === 'moon') { /* crescent: disc minus offset disc */
      for (let gy = -4; gy <= 4; gy++) for (let gx = -4; gx <= 4; gx++) {
        const d1 = Math.hypot(gx, gy), d2 = Math.hypot(gx - 2.4, gy + .7);
        if (d1 < 4.3 && d2 > 3.5) cube(gx, gy + 4, color);
      }
      return;
    }
    if (kind === 'sun') {
      for (let gy = -3; gy <= 3; gy++) for (let gx = -3; gx <= 3; gx++)
        if (Math.hypot(gx, gy) < 3.1) cube(gx, gy + 3, color);
      for (const [gx, gy] of [[0,7],[0,-1],[4,3],[-4,3],[3,6],[-3,6],[3,0],[-3,0]])
        cube(gx, gy, color);
      return;
    }
    if (kind === 'wave') { /* tide crest across the front, rises with bp */
      const rise = Math.floor(bp * 2.99);
      for (let gx = -7; gx <= 7; gx++) {
        const crest = 2 + Math.round(1.6 * Math.sin(gx * .75 + t * 2.2)) + rise;
        for (let gy = 0; gy < crest; gy++)
          cube(gx, gy, gy === crest - 1 ? '#f2f2ee' : color);
      }
      return;
    }
    const map = VOXEL[kind];
    if (!map) return;
    const rows = map.length, cols = Math.max(...map.map(r => r.length));
    map.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === 'X') cube(c - (cols - 1) / 2, rows - 1 - r, color);
    }));
  }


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
    /* narration cast: named subjects the brick model omits */
    const vc = scene.visualContext || {};
    const narrText = foldTxt([scene.title, scene.narration, vc.subject,
      vc.action, scene.purpose].join(' '));
    const mentioned = SUBJECT_WORDS.filter(([, re]) => re.test(narrText))
      .map(([k]) => k).slice(0, 2);
    const night = mentioned.includes('moon') || mentioned.includes('wave');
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
    const extent=Math.max(maxX-minX,maxZ-minZ,topY*1.6,3)
      * (mentioned.length ? 1.14 : 1);
    /* declared shot {type, angle, movement} drives the real camera;
       legacy lemo.shot low/overhead/orbit still maps onto it */
    const rawShot = (scene.shot && typeof scene.shot === 'object') ? scene.shot
      : (scene.styleScene && scene.styleScene.shot) || {};
    const shotType = foldTxt(rawShot.type || rawShot.shotType || 'medium');
    const shotAngle = foldTxt(rawShot.angle || rawShot.cameraAngle
      || (shot === 'overhead' ? 'top-down' : shot === 'low' ? 'low' : 'eye-level'));
    const shotMove = foldTxt(rawShot.movement || rawShot.cameraMovement
      || (shot === 'orbit' ? 'orbit' : 'static'));
    const typeDist = { wide: 1.1, establishing: 1.1, group: 1.05,
      medium: 1, 'close-up': .66, closeup: .66, 'extreme-close-up': .52,
      detail: .56, insert: .56, reaction: .74, 'over-shoulder': .8,
      reverse: .92, contraplano: .92, aerial: 1.12, pov: .78 }[shotType] || 1;
    let distance=(extent*(portrait?2.55:1.72)+3.6) * typeDist;
    /* hero build = tallest stack; close shots target it */
    let heroPiece = pieces[0] || { at: [0, 0, 0], height: 1.2 };
    for (const q of pieces)
      if (q.at[1] + q.height > heroPiece.at[1] + heroPiece.height) heroPiece = q;
    const closeShot = ['close-up','closeup','extreme-close-up','detail',
      'insert','reaction','over-shoulder','pov'].includes(shotType);
    const target=closeShot
      ? [heroPiece.at[0], Math.max(.7, (heroPiece.at[1] + heroPiece.height) * .55),
         heroPiece.at[2]]
      : [(minX+maxX)/2,Math.max(.7,topY*.42),(minZ+maxZ)/2];
    const e = smooth(bp);
    let angle = shotType === 'reverse' || shotType === 'contraplano' ? 2.75
      : shotType === 'over-shoulder' ? -.72
      : /profile|perfil/.test(shotAngle) ? 1.35 : .24;
    let elevation = /top|ceni/.test(shotAngle) || shotType === 'aerial' ? 1.22
      : /high|alto/.test(shotAngle) ? .86
      : /low|bajo/.test(shotAngle) ? .2 : .46;
    if (/orbit/.test(shotMove)) angle = lerp(angle - .55, angle + .55, e);
    else if (/zoom-in|push/.test(shotMove)) distance *= lerp(1.18, .84, e);
    else if (/zoom-out|pull/.test(shotMove)) distance *= lerp(.86, 1.16, e);
    else if (/travell|tracking|dolly/.test(shotMove)) {
      angle = lerp(angle - .4, angle + .25, e); distance *= lerp(1.08, .92, e);
      target[0] = lerp(target[0] - extent * .12, target[0] + extent * .1, e);
    } else if (/pan/.test(shotMove))
      target[0] = lerp(target[0] - extent * .16, target[0] + extent * .16, e);
    else if (/crane/.test(shotMove)) elevation = lerp(.24, .95, e);
    else if (/handheld/.test(shotMove)) {
      angle += Math.sin(t * 2.1) * .012; elevation += Math.cos(t * 1.7) * .01;
    } else angle = lerp(angle, angle - .18, e); /* settled drift */
    const radius=Math.cos(elevation)*distance;
    const eye=[target[0]+Math.sin(angle)*radius,
      Math.sin(elevation)*distance+target[1], target[2]+Math.cos(angle)*radius];
    stage.begin(width,height,eye,target, night ? '#2a3a63' : undefined);
    desk(stage,target,extent);
    /* preview harnesses pass t=progress with a 1s duration; treat that as
       a 4s scene so delays/travel read at production proportions */
    const dur=scene.durationSec>1.01?scene.durationSec:4;
    const tt=scene.durationSec>1.01?t:bp*dur;
    for(const piece of pieces) brick(stage,piece,tt,dur,pieces);
    /* narrated protagonist(s) in bricks: sky subjects float back-left,
       the tide rolls across the front, others stand beside the build */
    mentioned.forEach((kind, i) => {
      const unit = extent / 11;
      const reveal = smooth(Math.min(1, Math.max(0, (bp - .05 - i * .3) / .2)));
      if (reveal <= 0) return;
      const bob = Math.sin(t * 1.4 + i * 2) * unit * .18;
      if (kind === 'wave')
        voxelSubject(stage, kind, target[0], -.02, maxZ + extent * .2,
          unit * .68, t, bp);
      else if (SKY_KINDS[kind])
        voxelSubject(stage, kind, maxX + extent * .48,
          topY * .3 + bob - (1 - reveal) * extent * .3,
          minZ - extent * .05, unit * .55, t, bp);
      else
        voxelSubject(stage, kind, maxX + extent * .3,
          (1 - reveal) * -extent * .2, (minZ + maxZ) / 2,
          unit * 1.15, t, bp);
    });
    /* foreground depth: low brick stacks framing the front corners */
    for (const side of [-1, 1]) {
      const fx = target[0] + side * extent * 1.02, fz = maxZ + extent * .8;
      stage.draw('box', [fx, .18, fz], [extent * .26, .36, extent * .2],
        night ? '#1b2a4a' : '#746c65', 1);
      stage.draw('box', [fx + side * extent * .05, .52, fz],
        [extent * .18, .32, extent * .16], night ? '#24365e' : '#928576', 1);
    }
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
