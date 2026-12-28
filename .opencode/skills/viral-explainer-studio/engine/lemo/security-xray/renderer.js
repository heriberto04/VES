/* Security x-ray: false-color density view of a bag on a conveyor,
   sweeping scan beam, one flagged item boxed. Illustrative only. */
(() => {
  const P = { ink: '#eaf2ff', main: '#37e08b', accent: '#ff8a3c', soft: '#4da3ff' };
  VES.registerStyle('lemo:security-xray', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0b1220'); bg.addColorStop(1, '#05080f');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    K.title(ctx, st, scene.title, P.ink, { weight: 700, size: .048, font: 'monospace' });
    ctx.fillStyle = '#7fb2e8'; ctx.font = `600 ${st.u * .024}px monospace`;
    ctx.fillText('BAGGAGE SCAN · ILLUSTRATIVE', st.mx, st.titleY + st.u * .058, st.mw);
    /* scanner tunnel frame */
    const fx = st.x - st.u * .03, fy = st.y + st.height * .02;
    const fw = st.width + st.u * .06;
    const fh = st.noteY - st.u * .09 - fy;
    ctx.fillStyle = '#0e1a2c';
    K.rounded(ctx, fx, fy, fw, fh, st.u * .03); ctx.fill();
    ctx.strokeStyle = 'rgba(127,178,232,.5)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save();
    K.rounded(ctx, fx, fy, fw, fh, st.u * .03); ctx.clip();
    /* density noise field */
    const rand = K.rng(97);
    for (let i = 0; i < 130; i++) {
      ctx.fillStyle = `rgba(77,163,255,${.02 + rand() * .045})`;
      ctx.beginPath();
      ctx.ellipse(fx + rand() * fw, fy + rand() * fh,
        st.u * (.02 + rand() * .08), st.u * (.015 + rand() * .05), rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    /* the bag: translucent shell with zipper and handle */
    const bx = fx + fw * .04, by = fy + fh * .07, bw = fw * .92, bh = fh * .7;
    ctx.fillStyle = 'rgba(120,170,230,.13)';
    K.rounded(ctx, bx, by, bw, bh, st.u * .05); ctx.fill();
    ctx.strokeStyle = 'rgba(180,215,255,.65)'; ctx.lineWidth = Math.max(2, st.u * .005); ctx.stroke();
    ctx.strokeStyle = 'rgba(180,215,255,.4)'; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(bx, by + bh * .16); ctx.lineTo(bx + bw, by + bh * .16); ctx.stroke();
    ctx.setLineDash([]);
    /* handle feet land exactly on the bag's top edge */
    ctx.lineWidth = Math.max(2, st.u * .007);
    ctx.beginPath(); ctx.arc(bx + bw / 2, by + bh * .02, bw * .1, Math.PI, 0); ctx.stroke();
    /* contents as glowing false-color density */
    const base = Math.min(bw, bh) * (st.vertical ? 1.18 : 2.05);
    let flag = null;
    const items = m.elements || [];
    const centroid = items.length
      ? items.reduce((a, e) => a + e.at[0], 0) / items.length : 50;
    items.forEach((item, i) => {
      const phase = K.easeOut(K.stagger(rp, i, .12, .42));
      if (phase <= 0) return;
      const size = base * (item.size || 26) / 100;
      /* spread contents across the bag so key and book do not stack */
      const spreadX = items.length > 1
        ? bx + bw * (.2 + .6 * i / (items.length - 1))
        : bx + bw / 2;
      const x = spreadX + (item.at[0] - centroid) / 100 * bw * .18;
      let y = by + bh * .5 + (item.at[1] - 56) / 100 * bh * .5;
      y = Math.max(by + size * .55, Math.min(y, by + bh - size * .68));
      const color = P[item.tone] || P.main;
      if (i === 0) flag = [x, y, size * .86];
      for (const [grow, alpha] of [[1.22, .16], [1.1, .3]])
        K.element(ctx, item.kind, x, y, size * grow, color, { alpha: alpha * phase });
      K.element(ctx, item.kind, x, y, size, color,
        { alpha: .95 * phase, outline: 'rgba(255,255,255,.55)', outlineWidth: .04 });
      if (phase > .85 && item.label) {
        ctx.font = `700 ${st.u * .024}px monospace`;
        const tw = ctx.measureText(item.label).width + st.u * .026;
        const lx = Math.max(bx + 4, Math.min(x - tw / 2, bx + bw - tw - 4));
        /* leader tick joins the chip to the item above it */
        ctx.strokeStyle = color; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, y + size * .5); ctx.lineTo(x, y + size * .62); ctx.stroke();
        ctx.fillStyle = 'rgba(5,10,18,.8)'; ctx.fillRect(lx, y + size * .62, tw, st.u * .04);
        ctx.fillStyle = color; ctx.textAlign = 'center';
        ctx.fillText(item.label.toUpperCase(), lx + tw / 2, y + size * .62 + st.u * .028);
        ctx.textAlign = 'left';
      }
    });
    /* scan beam sweeping the tunnel */
    const beamX = fx + fw * (.06 + .88 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2)));
    const grad = ctx.createLinearGradient(beamX - st.u * .07, 0, beamX + st.u * .07, 0);
    grad.addColorStop(0, 'rgba(120,220,255,0)');
    grad.addColorStop(.5, 'rgba(120,220,255,.4)');
    grad.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.fillStyle = grad; ctx.fillRect(beamX - st.u * .07, fy, st.u * .14, fh);
    /* conveyor belt: the bag rests exactly on its top edge, slats and
       rollers register inside the belt band */
    const beltY = by + bh, beltH = fy + fh - beltY;
    ctx.fillStyle = '#16263e'; ctx.fillRect(fx, beltY, fw, beltH);
    ctx.fillStyle = 'rgba(180,215,255,.35)';
    const slat = st.u * .07;
    const off = (t * st.u * .5) % slat;
    for (let x = fx - slat + off; x < fx + fw; x += slat)
      ctx.fillRect(x, beltY, slat * .5, beltH * .52);
    ctx.fillStyle = '#2b425f';
    const rollerR = Math.min(st.u * .02, beltH * .2);
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(fx + fw * (i + .5) / 7, beltY + beltH * .76, rollerR, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    /* flagged item box, late in the beat */
    const flagPhase = K.easeOut(K.clamp((rp - .5) / .3));
    if (flag && flagPhase > 0) {
      const [x, y, size] = flag;
      const bw2 = size * .92, bh2 = size * 1.18;
      ctx.save(); ctx.globalAlpha = flagPhase;
      ctx.strokeStyle = '#ff4040'; ctx.lineWidth = Math.max(2, st.u * .006);
      ctx.setLineDash([st.u * .02, st.u * .012]);
      ctx.strokeRect(x - bw2 / 2, y - bh2 / 2, bw2, bh2);
      ctx.setLineDash([]);
      ctx.fillStyle = '#ff4040';
      const label = 'FLAG — CHECK';
      ctx.font = `800 ${st.u * .024}px monospace`;
      const tw = ctx.measureText(label).width + st.u * .03;
      /* flag tab shares the box's top edge and left corner */
      const tabX = Math.max(st.u * .02, Math.min(x - bw2 / 2, w - tw - st.u * .02));
      ctx.fillRect(tabX, y - bh2 / 2 - st.u * .045, tw, st.u * .045);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, tabX + st.u * .015, y - bh2 / 2 - st.u * .014);
      ctx.restore();
    }
    /* density legend */
    const legend = [[P.accent, 'DENSE'], [P.main, 'METAL'], [P.soft, 'ORGANIC']];
    let lx = st.mx;
    ctx.font = `700 ${st.u * .021}px monospace`;
    legend.forEach(([color, text]) => {
      ctx.fillStyle = color; ctx.fillRect(lx, st.noteY - st.u * .052, st.u * .028, st.u * .02);
      ctx.fillStyle = P.ink; ctx.fillText(text, lx + st.u * .038, st.noteY - st.u * .035);
      lx += st.u * .038 + ctx.measureText(text).width + st.u * .05;
    });
    K.scanlines(ctx, w, h, .07, 4);
    K.note(ctx, st, m.note, P.ink, { font: 'monospace', size: .03 });
  }});
})();
