/* Living screencast (illustrative UI only): a friendly minimal app
   window, cursor traveling between UI cards that respond to clicks. */
(() => {
  const P = { ink: '#2b2b2b', main: '#4f7cff', accent: '#ff8a3d', soft: '#2fbf71' };
  VES.registerStyle('lemo:living-screencast', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const pr = bp;
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* calm desktop gradient */
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#e8e2d4'); g.addColorStop(.55, '#ddd3c0'); g.addColorStop(1, '#cbbfa8');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    /* app window */
    const wx = st.x - st.u * .02, wy = h * (st.vertical ? .07 : .09);
    const ww = st.width + st.u * .04, wh = h * (st.vertical ? .74 : .72);
    ctx.save();
    ctx.shadowColor = 'rgba(60,45,25,.35)'; ctx.shadowBlur = st.u * .05; ctx.shadowOffsetY = st.u * .02;
    ctx.fillStyle = '#fdfbf6';
    K.rounded(ctx, wx, wy, ww, wh, st.u * .028); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(80,65,45,.25)'; ctx.lineWidth = 1.5;
    K.rounded(ctx, wx, wy, ww, wh, st.u * .028); ctx.stroke();
    /* title bar with traffic dots */
    ctx.save();
    K.rounded(ctx, wx, wy, ww, wh, st.u * .028); ctx.clip();
    ctx.fillStyle = '#f3efe4'; ctx.fillRect(wx, wy, ww, st.u * .062);
    ctx.fillStyle = 'rgba(80,65,45,.18)'; ctx.fillRect(wx, wy + st.u * .062, ww, 1.5);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(wx + st.u * (.04 + i * .045), wy + st.u * .031, st.u * .013, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#8a7d68'; ctx.font = `600 ${st.u * .024}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('workspace — untitled', wx + ww / 2, wy + st.u * .04);
    /* sidebar */
    const sideW = ww * .2;
    ctx.fillStyle = '#f7f3e8'; ctx.fillRect(wx, wy + st.u * .062, sideW, wh);
    ctx.fillStyle = 'rgba(80,65,45,.15)'; ctx.fillRect(wx + sideW, wy + st.u * .062, 1.5, wh);
    const navLabels = ['Home', 'Search', 'Library', 'Projects', 'Shared', 'Settings'];
    const navActive = Math.min(navLabels.length - 1, 1 + Math.floor(K.clamp(bp / .85) * 3));
    for (let i = 0; i < navLabels.length; i++) {
      const iy = wy + st.u * .125 + i * Math.min(st.u * .092, (wh - st.u * .26) / 5);
      const active = i === navActive;
      if (active) {
        ctx.fillStyle = 'rgba(79,124,255,.15)';
        K.rounded(ctx, wx + st.u * .012, iy - st.u * .021, sideW - st.u * .024, st.u * .044, st.u * .011); ctx.fill();
      }
      ctx.fillStyle = active ? P.main : '#c2b49c';
      ctx.beginPath(); ctx.arc(wx + st.u * .036, iy, st.u * .010, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = active ? '#33302a' : '#9a8c74';
      ctx.font = `${active ? 700 : 600} ${st.u * .023}px sans-serif`; ctx.textAlign = 'left';
      ctx.fillText(navLabels[i], wx + st.u * .058, iy + st.u * .008, sideW - st.u * .066);
    }
    ctx.restore();
    /* serif headline inside the window, like a welcome screen */
    ctx.save(); ctx.textAlign = 'center';
    ctx.font = `600 ${st.u * .048}px Georgia, serif`;
    ctx.fillStyle = P.ink;
    const headLines = K.wrap(ctx, scene.title, ww * .68, 2);
    headLines.forEach((line, i) =>
      ctx.fillText(line, wx + sideW + (ww - sideW) / 2, wy + st.u * .155 + i * st.u * .058));
    ctx.restore();
    /* element cards in the content area */
    const items = m.elements || [];
    const content = {
      ...st,
      x: wx + sideW + ww * .04, width: (ww - sideW) * .92,
      y: wy + st.u * .235 + headLines.length * st.u * .058,
      height: wh - st.u * .375 - headLines.length * st.u * .058,
    };
    /* cards form one registered row filling the content area: equal
       widths, shared baseline, no overlaps or stray small cards */
    const gapC = st.u * .03;
    /* portrait stacks the cards in a column filling the tall window;
       landscape uses one row */
    const cardW = !items.length ? 0 : st.vertical
      ? content.width * .78
      : Math.min((content.width - gapC * (items.length - 1)) / items.length, content.height * .94);
    const cardH = !items.length ? 0 : st.vertical
      ? Math.min((content.height - st.u * .13 - gapC * (items.length - 1)) / items.length, cardW * .72)
      : Math.min(cardW * 1.1, content.height);
    const rowW = cardW * items.length + gapC * Math.max(0, items.length - 1);
    const colH = cardH * items.length + gapC * Math.max(0, items.length - 1);
    const centers = items.map((it, i) => ({
      x: st.vertical ? content.x + content.width / 2
        : content.x + (content.width - rowW) / 2 + cardW / 2 + i * (cardW + gapC),
      y: st.vertical
        ? content.y + (content.height - st.u * .13 - colH) / 2 + cardH / 2 + i * (cardH + gapC)
        : content.y + content.height / 2,
      size: cardW * .66, it,
    }));
    /* cursor path: visits each card in turn, arriving at the last by 85% */
    const travel = K.clamp((bp - .06) / .79);
    const seg = Math.min(centers.length - 1, Math.floor(travel * Math.max(1, centers.length)));
    let cursor = { x: wx + ww * .3, y: wy + wh * .3 };
    let clickPulse = 0;
    if (centers.length) {
      const local = K.clamp(travel * centers.length - seg);
      const from = seg === 0 ? { x: wx + ww * .28, y: wy + wh * .34 } : centers[seg - 1];
      const to = centers[seg];
      const move = K.easeInOut(K.clamp(local / .62));
      cursor = {
        x: K.lerp(from.x, to.x, move) + Math.sin(move * Math.PI) * st.u * .03,
        y: K.lerp(from.y, to.y, move) - Math.sin(move * Math.PI) * st.u * .04,
      };
      clickPulse = K.clamp((local - .68) / .2);
      /* after arrival the cursor keeps idling around the final card and
         re-clicks on a slow cycle instead of freezing for the tail */
      const idleAmp = st.u * (.006 + .02 * K.clamp((bp - .78) / .12));
      const idl = K.idle(t, 3.7, idleAmp);
      cursor.x += idl.x; cursor.y += idl.y;
      if (travel >= 1) clickPulse = (t * .625) % 1;
    }
    centers.forEach((c, i) => {
      const phase = K.easeOut(K.spreadStagger(bp, i, centers.length, { end: .85 }));
      if (phase <= 0) {
        ctx.save(); ctx.strokeStyle = 'rgba(80,65,45,.28)'; ctx.lineWidth = 1.5;
        ctx.setLineDash([st.u * .012, st.u * .012]);
        K.rounded(ctx, c.x - cardW / 2, c.y - cardH / 2, cardW, cardH, st.u * .024); ctx.stroke();
        ctx.restore(); return;
      }
      const clicked = travel * centers.length > i + .68;
      const hovered = i === seg && travel < 1;
      const lift = (hovered ? st.u * .01 : 0) + (clicked ? st.u * .004 : 0)
        + K.flowPulse(t, i, centers.length) * st.u * .007 * phase;
      const cw = cardW, ch = cardH;
      ctx.save();
      ctx.globalAlpha = phase;
      ctx.translate(c.x, c.y - lift + (1 - phase) * st.u * .05);
      const pop = K.backOut(phase);
      ctx.scale(pop, pop);
      ctx.shadowColor = 'rgba(60,45,25,.28)';
      ctx.shadowBlur = st.u * (hovered ? .04 : .02);
      ctx.shadowOffsetY = st.u * .012;
      ctx.fillStyle = '#ffffff';
      K.rounded(ctx, -cw / 2, -ch / 2, cw, ch, st.u * .024); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = clicked ? P.soft : hovered ? P.main : 'rgba(80,65,45,.22)';
      ctx.lineWidth = st.u * (clicked || hovered ? .006 : .003);
      K.rounded(ctx, -cw / 2, -ch / 2, cw, ch, st.u * .024); ctx.stroke();
      /* travelling highlight ring: idle life on every revealed card */
      ctx.save();
      ctx.globalAlpha = .45 * K.flowPulse(t, i, centers.length) * phase;
      ctx.strokeStyle = P[c.it.tone] || P.main; ctx.lineWidth = st.u * .005;
      K.rounded(ctx, -cw / 2 - st.u * .008, -ch / 2 - st.u * .008,
        cw + st.u * .016, ch + st.u * .016, st.u * .03); ctx.stroke();
      ctx.restore();
      const optical = { check: .58, document: .78, chart: .92, bolt: .8, shield: .84, clock: .86 }[c.it.kind] || .88;
      K.element(ctx, c.it.kind, 0, -ch * .12, Math.min(cw, ch) * .6 * optical, P[c.it.tone] || P.main);
      if (c.it.label) {
        ctx.fillStyle = '#4a4234'; ctx.font = `700 ${st.u * .026}px sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(c.it.label, 0, ch * .38, cw * .88);
      }
      if (clicked) {
        ctx.fillStyle = P.soft;
        ctx.beginPath(); ctx.arc(cw / 2 - st.u * .012, -ch / 2 + st.u * .012, st.u * .024, 0, Math.PI * 2); ctx.fill();
        K.element(ctx, 'check', cw / 2 - st.u * .012, -ch / 2 + st.u * .012, st.u * .032, '#ffffff');
      }
      ctx.restore();
    });
    /* prompt bar at window bottom, note typed into it */
    const barY = wy + wh - st.u * .105, barX = wx + sideW + ww * .05, barW = (ww - sideW) * .9;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = 'rgba(80,65,45,.3)'; ctx.lineWidth = 1.5;
    K.rounded(ctx, barX, barY, barW, st.u * .072, st.u * .02); ctx.fill(); ctx.stroke();
    const typed = String(m.note || '');
    const shown = typed.slice(0, Math.floor(typed.length * K.clamp((bp - .06) / .79)));
    ctx.fillStyle = '#4a4234'; ctx.font = `500 ${st.u * .027}px sans-serif`; ctx.textAlign = 'left';
    ctx.fillText(shown || 'Ask anything…', barX + st.u * .03, barY + st.u * .046, barW - st.u * .13);
    if (Math.floor(t * 2.2) % 2 === 0) {
      const tw = Math.min(barW - st.u * .13, ctx.measureText(shown).width);
      ctx.fillStyle = P.main;
      ctx.fillRect(barX + st.u * .032 + tw, barY + st.u * .018, 3.5, st.u * .038);
    }
    /* send button */
    ctx.fillStyle = P.accent;
    ctx.beginPath(); ctx.arc(barX + barW - st.u * .042, barY + st.u * .036, st.u * .026, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `800 ${st.u * .03}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('↑', barX + barW - st.u * .042, barY + st.u * .047);
    /* send-button pulse ring, always cycling */
    ctx.save();
    const sendPulse = K.flowPulse(t, 0, 1);
    ctx.globalAlpha = .5 * sendPulse;
    ctx.strokeStyle = P.accent; ctx.lineWidth = st.u * .004;
    ctx.beginPath();
    ctx.arc(barX + barW - st.u * .042, barY + st.u * .036,
      st.u * (.03 + .014 * sendPulse), 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    /* pixel mascot: the software made visible. Square pixels on one grid,
       feet planted exactly on the top edge of the card being worked on,
       hopping (squash + arc) to the next card as the cursor moves. */
    if (centers.length) {
      const segF = Math.min(centers.length - 1, travel * centers.length);
      const i0 = Math.floor(segF), i1 = Math.min(centers.length - 1, i0 + 1);
      const hop = K.clamp((segF - i0 - .55) / .45);
      const topY = c => c.y - cardH / 2;
      /* portrait cards stack with no headroom, so there the mascot stands
         on the prompt bar's top edge and hops along it as text is typed;
         landscape it stands on each card's top edge, clear of the badge */
      const barTop = wy + wh - st.u * .105;
      const mxp = st.vertical
        ? K.lerp(barX + barW * .16, barX + barW * .76, K.easeInOut(K.clamp(travel)))
        : K.lerp(centers[i0].x - cardW * .36, centers[i1].x - cardW * .36, K.easeInOut(hop));
      const myp = (st.vertical ? barTop
        : K.lerp(topY(centers[i0]), topY(centers[i1]), K.easeInOut(hop)))
        - Math.sin((st.vertical ? K.clamp(travel * 3 % 1) : hop) * Math.PI) * st.u * .045;
      const px = st.u * .0105;
      /* helper idle: breathing squash + bob keyed off seconds, so it
         never freezes once the hopping tour ends */
      const squash = hop > 0 && hop < 1 ? 1 + Math.sin(hop * Math.PI) * .14
        : 1 + Math.sin(t * 3.1) * .045;
      const helperIdle = K.idle(t, 7.3, st.u * .007);
      const rows = [
        '..X....X..',
        '.XXXXXXXX.',
        'XXXXXXXXXX',
        'XXWWXXWWXX',
        'XXWKXXWKXX',
        'XXXXXXXXXX',
        '.XXLLLLXX.',
        '.XXXXXXXX.',
        '..XX..XX..',
      ];
      const cols = { X: P.accent, W: '#ffffff', K: '#26221c', L: '#ffe3c2' };
      ctx.save();
      ctx.translate(mxp + helperIdle.x, myp + helperIdle.y);
      ctx.scale(2 - squash > 1.14 ? .93 : 1 / Math.sqrt(squash), squash);
      /* soft contact shadow only when planted */
      if (hop === 0 || hop === 1) {
        ctx.fillStyle = 'rgba(60,45,25,.22)';
        ctx.beginPath(); ctx.ellipse(0, px * .18, px * 4.4, px * .55, 0, 0, Math.PI * 2); ctx.fill();
      }
      rows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
          const ch2 = row[rx];
          if (ch2 === '.') continue;
          ctx.fillStyle = cols[ch2];
          ctx.fillRect((rx - row.length / 2) * px, (ry - rows.length) * px, px + .5, px + .5);
        }
      });
      ctx.restore();
    }
    /* click ripple + cursor arrow */
    if (clickPulse > 0 && clickPulse < 1) {
      ctx.strokeStyle = `rgba(79,124,255,${1 - clickPulse})`;
      ctx.lineWidth = st.u * .005;
      ctx.beginPath();
      ctx.arc(cursor.x, cursor.y, st.u * .02 + clickPulse * st.u * .055, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(cursor.x, cursor.y);
    const press = clickPulse > 0 && clickPulse < .5 ? .88 : 1;
    ctx.scale(press, press);
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = st.u * .012; ctx.shadowOffsetY = st.u * .006;
    ctx.fillStyle = '#111'; ctx.strokeStyle = '#fff'; ctx.lineWidth = st.u * .005; ctx.lineJoin = 'round';
    const cs = st.u * .052;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, cs); ctx.lineTo(cs * .3, cs * .74);
    ctx.lineTo(cs * .48, cs * 1.08); ctx.lineTo(cs * .66, cs * .98);
    ctx.lineTo(cs * .48, cs * .66); ctx.lineTo(cs * .82, cs * .66);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    /* the note already lives in the prompt bar; no duplicate below */
  }});
})();
