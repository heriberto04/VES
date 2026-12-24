/* Backrooms (fictional framing): endless yellow office in one-point
   perspective, fluorescent flicker, camcorder overlay, liminal furniture. */
(() => {
  const P = { ink: '#4a3a14', main: '#8a6d2f', accent: '#6b5a34', soft: '#fff3b0' };
  VES.registerStyle('lemo:backrooms', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* slow handheld drift */
    /* handheld: walking gait bob + breathing + small roll */
    const driftX = Math.sin(t * 1.9) * st.u * .012;
    const driftY = Math.abs(Math.sin(t * 3.4)) * st.u * .01
      + Math.sin(t * 1.7) * st.u * .004;
    ctx.save();
    ctx.translate(w / 2 + driftX, h / 2 + driftY);
    ctx.rotate(Math.sin(t * 1.3) * .006);
    ctx.translate(-w / 2, -h / 2);
    /* vanishing point + back wall */
    const vx = w * .52, vy = h * .44;
    const bw = w * .3, bh = h * .3;
    const bx = vx - bw / 2, by = vy - bh / 2;
    /* ceiling */
    ctx.fillStyle = '#d8c98a';
    ctx.beginPath();
    ctx.moveTo(-w * .05, -h * .05); ctx.lineTo(w * 1.05, -h * .05);
    ctx.lineTo(bx + bw, by); ctx.lineTo(bx, by);
    ctx.closePath(); ctx.fill();
    /* floor carpet */
    ctx.fillStyle = '#a8894a';
    ctx.beginPath();
    ctx.moveTo(-w * .05, h * 1.05); ctx.lineTo(w * 1.05, h * 1.05);
    ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx, by + bh);
    ctx.closePath(); ctx.fill();
    /* side walls, mono-yellow wallpaper */
    for (const side of [0, 1]) {
      ctx.fillStyle = side ? '#c9b26a' : '#d3ba72';
      ctx.beginPath();
      if (side) {
        ctx.moveTo(w * 1.05, -h * .05); ctx.lineTo(w * 1.05, h * 1.05);
        ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by);
      } else {
        ctx.moveTo(-w * .05, -h * .05); ctx.lineTo(-w * .05, h * 1.05);
        ctx.lineTo(bx, by + bh); ctx.lineTo(bx, by);
      }
      ctx.closePath(); ctx.fill();
    }
    /* wallpaper stripes converging + baseboards */
    ctx.strokeStyle = 'rgba(122,96,40,.35)'; ctx.lineWidth = st.u * .003;
    for (let i = 1; i < 7; i++) {
      const f = i / 7;
      for (const side of [0, 1]) {
        const edgeX = side ? w * 1.05 : -w * .05;
        const wallX = side ? bx + bw : bx;
        const sx = edgeX + (wallX - edgeX) * f * f;
        ctx.beginPath();
        ctx.moveTo(sx, -h * .05 + (by + h * .05) * f * f);
        ctx.lineTo(sx, h * 1.05 - (h * 1.05 - (by + bh)) * f * f);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(74,58,20,.65)'; ctx.lineWidth = st.u * .006;
    ctx.beginPath(); ctx.moveTo(-w * .05, h * 1.02); ctx.lineTo(bx, by + bh); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w * 1.05, h * 1.02); ctx.lineTo(bx + bw, by + bh); ctx.stroke();
    /* back wall with a dark opening */
    ctx.fillStyle = '#cdb36c'; ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(74,58,20,.5)'; ctx.lineWidth = st.u * .004;
    ctx.strokeRect(bx, by, bw, bh);
    /* dark opening with a frame and a lit inner edge, base on the floor */
    ctx.fillStyle = '#5d4a22';
    ctx.fillRect(vx - bw * .135, vy - bh * .2, bw * .27, bh * .7);
    ctx.fillStyle = '#1d1406';
    ctx.fillRect(vx - bw * .11, vy - bh * .18, bw * .22, bh * .68);
    ctx.fillStyle = 'rgba(255,240,180,.35)';
    ctx.fillRect(vx + bw * .085, vy - bh * .18, bw * .025, bh * .68);
    /* exactly one saturated colour in the room: the alarm lamp */
    const alarm = .55 + .45 * Math.sin(t * 2.2);
    ctx.fillStyle = `rgba(230,30,20,${.75 * alarm + .25})`;
    ctx.beginPath(); ctx.arc(vx, vy - bh * .26, Math.max(3, st.u * .011), 0, Math.PI * 2); ctx.fill();
    const alarmGlow = ctx.createRadialGradient(vx, vy - bh * .26, 0, vx, vy - bh * .26, st.u * .09);
    alarmGlow.addColorStop(0, `rgba(230,30,20,${.35 * alarm})`);
    alarmGlow.addColorStop(1, 'rgba(230,30,20,0)');
    ctx.fillStyle = alarmGlow;
    ctx.beginPath(); ctx.arc(vx, vy - bh * .26, st.u * .09, 0, Math.PI * 2); ctx.fill();
    /* far areas fall dark: fog follows local light, not a bright rectangle */
    const fog = ctx.createRadialGradient(vx, vy, bw * .2, vx, vy, w * .62);
    fog.addColorStop(0, 'rgba(43,32,10,.42)');
    fog.addColorStop(.45, 'rgba(43,32,10,.14)');
    fog.addColorStop(1, 'rgba(43,32,10,0)');
    ctx.fillStyle = fog; ctx.fillRect(0, 0, w, h);
    /* ceiling tile grid + fluorescent panels receding */
    const frame = Math.floor(t * 30);
    for (let i = 0; i < 5; i++) {
      const f = i / 5, f2 = (i + .55) / 5;
      const y1 = -h * .02 + (by + h * .02) * f * f;
      const y2 = -h * .02 + (by + h * .02) * f2 * f2;
      /* panel half-width follows the ceiling plane: wide at the camera,
         exactly the back wall's half-width where the ceiling meets it */
      const spread1 = (w * .5 + (bw * .5 - w * .5) * f * f) / .34 * .34;
      const spread2 = (w * .5 + (bw * .5 - w * .5) * f2 * f2) / .34 * .34;
      /* one panel flickers hard */
      const flicker = i === 1 ? (K.hash(frame) > .42 ? 1 : .25) : .92 + K.hash(frame + i * 9) * .08;
      ctx.fillStyle = `rgba(255,248,205,${.95 * flicker})`;
      ctx.strokeStyle = 'rgba(100,84,40,.7)'; ctx.lineWidth = st.u * .003;
      ctx.beginPath();
      ctx.moveTo(vx - spread1 * .34, y1); ctx.lineTo(vx + spread1 * .34, y1);
      ctx.lineTo(vx + spread2 * .34, y2); ctx.lineTo(vx - spread2 * .34, y2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      /* glow wash under panel */
      const glow = ctx.createRadialGradient(vx, (y1 + y2) / 2, 0, vx, (y1 + y2) / 2, spread1 * .8);
      glow.addColorStop(0, `rgba(255,240,180,${.16 * flicker})`);
      glow.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(vx, (y1 + y2) / 2, spread1 * .8, 0, Math.PI * 2); ctx.fill();
    }
    /* carpet stains, kept on the floor plane */
    const floorYAt = x => x < bx
      ? h * 1.05 + (by + bh - h * 1.05) * (x + w * .05) / (bx + w * .05)
      : x > bx + bw
        ? h * 1.05 + (by + bh - h * 1.05) * (w * 1.05 - x) / (w * 1.05 - bx - bw)
        : by + bh;
    const ceilYAt = x => x < bx
      ? -h * .05 + (by + h * .05) * (x + w * .05) / (bx + w * .05)
      : x > bx + bw
        ? -h * .05 + (by + h * .05) * (w * 1.05 - x) / (w * 1.05 - bx - bw)
        : by;
    ctx.fillStyle = 'rgba(90,68,28,.16)';
    for (let i = 0; i < 6; i++) {
      const sx = w * (.22 + K.hash(i * 4.7) * .56);
      const sy = floorYAt(sx) + (h - floorYAt(sx)) * (.18 + K.hash(i * 9.3) * .7);
      ctx.beginPath();
      ctx.ellipse(sx, sy, st.u * (.04 + K.hash(i) * .055), st.u * .014, K.hash(i * 2) * .6, 0, Math.PI * 2);
      ctx.fill();
    }
    /* pillars: quads whose top edge lies on the ceiling slope and whose
       bottom edge lies on the floor slope, so they register with the room */
    for (const side of [0, 1]) {
      const fx0 = side ? w * .86 : w * .05, fx1 = side ? w * .95 : w * .14;
      const ceilY = x => -h * .05 + (by + h * .05) * ((side ? w * 1.05 - x : x + w * .05) / (side ? w * 1.05 - (bx + bw) : bx + w * .05));
      const floorY = x => h * 1.05 - (h * 1.05 - (by + bh)) * ((side ? w * 1.05 - x : x + w * .05) / (side ? w * 1.05 - (bx + bw) : bx + w * .05));
      ctx.fillStyle = '#bfa55e';
      ctx.beginPath();
      ctx.moveTo(fx0, ceilY(fx0)); ctx.lineTo(fx1, ceilY(fx1));
      ctx.lineTo(fx1, floorY(fx1)); ctx.lineTo(fx0, floorY(fx0));
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(74,58,20,.35)';
      const sx0 = side ? fx0 : fx1 - (fx1 - fx0) * .22, sx1 = side ? fx0 + (fx1 - fx0) * .22 : fx1;
      ctx.beginPath();
      ctx.moveTo(sx0, ceilY(sx0)); ctx.lineTo(sx1, ceilY(sx1));
      ctx.lineTo(sx1, floorY(sx1)); ctx.lineTo(sx0, floorY(sx0));
      ctx.closePath(); ctx.fill();
    }
    /* liminal furniture elements with long shadows */
    const base = Math.min(st.width, st.height);
    (m.elements || []).forEach((it, i) => {
      const phase = K.easeOut(K.stagger(rp, i, .14, .5));
      if (phase <= 0) return;
      /* remap into the room: compress toward the vanishing point in
         portrait, spread in landscape; lower = nearer = larger */
      const ax = 50 + (it.at[0] - 50) * (st.vertical ? .8 : 1.05);
      const cx = st.x + ax / 100 * st.width;
      const depth = .55 + (it.at[1] / 100) * .75;
      /* furniture scale capped against the back wall's height so a door
         or chair never outgrows the room's architecture */
      const cap = it.kind === 'door' ? bh * .85 : it.kind === 'chair' ? bh * .55 : bh * 1.1;
      const size = Math.min(cap,
        base * (it.size || 26) / 100 * depth * (st.vertical ? .62 : 1.02));
      /* furniture stands on the floor plane at its own x; the bulb hangs */
      const bottoms = { door: .5, chair: .48, person: .5, crowd: .5,
        building: .5, house: .45, tree: .5, train: .46, car: .36 };
      const cy = bottoms[it.kind] != null
        ? floorYAt(cx) - size * bottoms[it.kind]
        : st.y + it.at[1] / 100 * st.height;
      if (it.kind === 'bulb') { /* cord joining bulb to the ceiling plane */
        ctx.strokeStyle = 'rgba(74,58,20,.8)'; ctx.lineWidth = Math.max(1.5, st.u * .004);
        ctx.beginPath(); ctx.moveTo(cx, cy - size * .42);
        ctx.lineTo(cx + (vx - cx) * .1, ceilYAt(cx)); ctx.stroke();
      }
      if (it.kind !== 'bulb') { /* ground shadow only for grounded things */
        ctx.fillStyle = 'rgba(60,44,14,.4)';
        ctx.beginPath();
        ctx.ellipse(cx + size * .1, cy + size * .5, size * .5, size * .09, .08, 0, Math.PI * 2);
        ctx.fill();
      }
      /* furniture in the room's own sickly family, never clean pictograms */
      const toneCol = { main: '#6f5a2c', accent: '#5d4a22', soft: '#8a763c' }[it.tone] || '#6f5a2c';
      K.element(ctx, it.kind, cx, cy, size, toneCol,
        { alpha: phase, outline: P.ink, outlineWidth: .06 });
      /* no on-screen type in the room: labels would break the tape */
    });
    ctx.restore();
    /* camcorder overlay: REC, timestamp, title as tape label */
    ctx.save();
    ctx.font = `700 ${st.u * .03}px monospace`;
    if (Math.floor(t * 2) % 2 === 0) {
      ctx.fillStyle = '#e33';
      ctx.beginPath(); ctx.arc(w - st.mx - st.u * .085, st.titleY - st.u * .01, st.u * .013, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowColor = 'rgba(255,243,176,.85)'; ctx.shadowBlur = st.u * .012;
    ctx.fillStyle = 'rgba(40,30,8,.92)';
    ctx.fillText('REC', w - st.mx - st.u * .06, st.titleY);
    ctx.textAlign = 'right';
    /* timestamp above the note plate: below it sat in the subtitle zone */
    ctx.fillText('PM 11:58', w - st.mx, st.noteY - st.u * .075);
    ctx.fillText('SEP. 27 1996', w - st.mx, st.noteY - st.u * .035);
    ctx.shadowBlur = 0;
    ctx.restore();
    /* no title type on tape: only OSD and closed captions */
    /* note as subtitle plate */
    if (m.note) {
      ctx.save();
      let noteSize = st.u * .028;
      ctx.font = `600 ${noteSize}px monospace`;
      while (ctx.measureText(m.note).width > st.mw - st.u * .05 && noteSize > st.u * .017) {
        noteSize *= .92; ctx.font = `600 ${noteSize}px monospace`;
      }
      const tw = Math.min(st.mw, ctx.measureText(m.note).width + st.u * .05);
      ctx.fillStyle = 'rgba(20,14,4,.82)';
      ctx.fillRect((w - tw) / 2, st.noteY - st.u * .036, tw, st.u * .054);
      ctx.fillStyle = '#f5eeda'; ctx.textAlign = 'center';
      ctx.fillText(m.note, w / 2, st.noteY);
      ctx.restore();
    }
    K.grain(ctx, w, h, .8, frame + 2);
    /* tape, not CRT: no scanlines */
    K.vignette(ctx, w, h, .55);
  }});
})();
