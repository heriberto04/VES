/* Desktop flythrough: app screens as printed paper cards on a dotted mat
   over a wooden desk. Cards have thickness and long soft shadows, a
   dotted route links the stops, and a small pixel helper hops along it.
   No cursor, no dock, no OS chrome — the desk is the world. */
(() => {
  'use strict';
  const P = { main: '#2f6fed', accent: '#ff8a3d', soft: '#7c5cff', ink: '#22304a' };
  const MONO = 'ui-monospace, Menlo, Consolas, monospace';
  VES.registerStyle('lemo:desktop-flythrough', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const p = bp;
    /* wooden desk: warm planks with faint grain */
    const desk = ctx.createLinearGradient(0, 0, w, h);
    desk.addColorStop(0, '#e3cda6'); desk.addColorStop(1, '#cdb088');
    ctx.fillStyle = desk; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.strokeStyle = 'rgba(150,110,60,.22)'; ctx.lineWidth = 1.5;
    const plank = st.u * .24;
    for (let y = plank; y < h; y += plank) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    const grain = K.rng(7);
    ctx.strokeStyle = 'rgba(150,110,60,.13)'; ctx.lineWidth = 1;
    for (let i = 0; i < 46; i++) {
      const y = grain() * h, x = grain() * w, len = st.u * (.1 + grain() * .3);
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len / 2, y + (grain() - .5) * 5, x + len, y); ctx.stroke();
    }
    ctx.restore();
    /* dotted paper mat */
    const mat = { x: w * .045, y: h * (st.vertical ? .135 : .15),
                  w: w * .91, h: h * (st.vertical ? .66 : .68) };
    ctx.save();
    ctx.shadowColor = 'rgba(90,65,30,.4)'; ctx.shadowBlur = st.u * .04;
    ctx.shadowOffsetX = st.u * .02; ctx.shadowOffsetY = st.u * .03;
    ctx.fillStyle = '#f2f0e9';
    K.rounded(ctx, mat.x, mat.y, mat.w, mat.h, st.u * .02); ctx.fill();
    ctx.restore();
    ctx.save();
    K.rounded(ctx, mat.x, mat.y, mat.w, mat.h, st.u * .02); ctx.clip();
    /* warm window-light patch under the cards */
    const sun = ctx.createRadialGradient(mat.x + mat.w * .3, mat.y + mat.h * .25, 0,
      mat.x + mat.w * .3, mat.y + mat.h * .25, mat.w * .75);
    sun.addColorStop(0, 'rgba(255,214,150,.35)'); sun.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = sun; ctx.fillRect(mat.x, mat.y, mat.w, mat.h);
    ctx.fillStyle = 'rgba(90,110,150,.34)';
    const dotStep = st.u * .052;
    for (let x = mat.x + dotStep; x < mat.x + mat.w - 4; x += dotStep)
      for (let y = mat.y + dotStep; y < mat.y + mat.h - 4; y += dotStep) {
        ctx.beginPath(); ctx.arc(x, y, Math.max(1, st.u * .0026), 0, Math.PI * 2); ctx.fill();
      }
    ctx.restore();
    /* sticky note pinned on the mat corner, with ruled lines */
    ctx.save();
    ctx.translate(mat.x + mat.w - st.u * .085, mat.y + st.u * .075); ctx.rotate(.09);
    ctx.shadowColor = 'rgba(90,65,30,.35)'; ctx.shadowBlur = st.u * .014;
    ctx.shadowOffsetX = st.u * .012; ctx.shadowOffsetY = st.u * .016;
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(-st.u * .052, -st.u * .052, st.u * .104, st.u * .104);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(140,110,20,.55)'; ctx.lineWidth = Math.max(1, st.u * .003);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-st.u * .036, -st.u * .02 + i * st.u * .026);
      ctx.lineTo(st.u * (.036 - i * .014), -st.u * .02 + i * st.u * .026); ctx.stroke();
    }
    ctx.restore();
    /* coffee ring on the desk, clear of the mat's note lane */
    ctx.save(); ctx.strokeStyle = 'rgba(130,85,35,.38)'; ctx.lineWidth = st.u * .007;
    ctx.beginPath(); ctx.arc(mat.x + st.u * .07, mat.y + mat.h - st.u * .07, st.u * .038, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    /* cards: authored stops, capped size, separation so slabs never stack */
    const items = m.elements || [];
    const base = Math.min(st.width, st.height) * (st.vertical ? .92 : 1.3);
    const placed = items.map(item => {
      const size = Math.min(base * (item.size || 26) / 100, st.u * .36);
      return { item, size, pw: size * 1.34, ph: size * 1.22,
        x: mat.x + item.at[0] / 100 * mat.w,
        y: mat.y + item.at[1] / 100 * mat.h * (st.vertical ? 1.12 : .98) };
    });
    const clampPlaced = q => {
      q.x = Math.max(mat.x + q.pw / 2 + 6, Math.min(mat.x + mat.w - q.pw / 2 - 6, q.x));
      q.y = Math.max(mat.y + q.ph / 2 + 6, Math.min(mat.y + mat.h - q.ph / 2 - st.u * .05, q.y));
    };
    for (let iter = 0; iter < 48; iter++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i], b = placed[j];
        const overlapX = (a.pw + b.pw) / 2 + st.u * .03 - Math.abs(b.x - a.x);
        const overlapY = (a.ph + b.ph) / 2 + st.u * .11 - Math.abs(b.y - a.y);
        if (overlapX > 0 && overlapY > 0) {
          if (overlapX < overlapY) {
            const push = overlapX / 2 * Math.sign(b.x - a.x || 1);
            a.x -= push; b.x += push;
          } else {
            const push = overlapY / 2 * Math.sign(b.y - a.y || 1);
            a.y -= push; b.y += push;
          }
          moved = true;
        }
      }
      placed.forEach(clampPlaced);
      if (!moved) break;
    }
    const camX = Math.sin(p * Math.PI * 2) * st.u * .006;
    /* dotted route between stops, drawn on the mat under the cards'
       edges but visible in the gaps */
    if (placed.length > 1) {
      ctx.save(); ctx.strokeStyle = P.main; ctx.globalAlpha = .75;
      ctx.lineWidth = Math.max(2.5, st.u * .007); ctx.lineCap = 'round';
      ctx.setLineDash([.1, st.u * .026]); ctx.lineDashOffset = -t * st.u * .06;
      ctx.beginPath();
      placed.forEach((q, i) => {
        const x = q.x + camX, y = q.y;
        if (!i) ctx.moveTo(x, y);
        else {
          const prev = placed[i - 1];
          ctx.quadraticCurveTo((prev.x + x) / 2, Math.min(prev.y, y) - st.u * .1, x, y);
        }
      });
      ctx.stroke(); ctx.restore();
    }
    const current = Math.min(placed.length - 1, Math.floor(p * Math.max(1, placed.length)));
    placed.forEach((q, i) => {
      const { item, size, pw, ph } = q;
      const phase = K.easeOut(K.stagger(p, i, .13, .42));
      /* reserved footprint while the card is still landing */
      if (phase <= 0) {
        ctx.save(); ctx.strokeStyle = 'rgba(90,110,150,.4)'; ctx.lineWidth = 1.5;
        ctx.setLineDash([st.u * .012, st.u * .012]);
        K.rounded(ctx, q.x - pw / 2, q.y - ph / 2, pw, ph, st.u * .018); ctx.stroke();
        ctx.restore(); return;
      }
      const x = q.x + camX, y = q.y - (1 - phase) * st.u * .07;
      ctx.save(); ctx.globalAlpha = phase;
      ctx.translate(x, y); ctx.rotate((i % 2 ? 1 : -1) * .018);
      const pop = 1 + Math.sin(phase * Math.PI) * .03;
      ctx.scale(pop, pop);
      /* long soft shadow + slab thickness (bottom/right edges) */
      ctx.shadowColor = 'rgba(80,60,35,.38)'; ctx.shadowBlur = st.u * .032;
      ctx.shadowOffsetX = st.u * .028; ctx.shadowOffsetY = st.u * .038;
      ctx.fillStyle = '#d9d4c6';
      K.rounded(ctx, -pw / 2, -ph / 2 + st.u * .012, pw, ph, st.u * .018); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#fdfcf8';
      K.rounded(ctx, -pw / 2, -ph / 2, pw, ph, st.u * .018); ctx.fill();
      ctx.strokeStyle = i === current ? P.accent : 'rgba(90,110,150,.3)';
      ctx.lineWidth = i === current ? Math.max(2, st.u * .005) : 1.2;
      K.rounded(ctx, -pw / 2, -ph / 2, pw, ph, st.u * .018); ctx.stroke();
      /* printed head: mono caps label + thin rule (every card labelled) */
      const label = (item.label || item.kind || '').toUpperCase();
      ctx.fillStyle = P.ink; ctx.textAlign = 'left';
      ctx.font = `700 ${st.u * .024}px ${MONO}`;
      ctx.fillText(label, -pw / 2 + st.u * .03, -ph / 2 + st.u * .048, pw - st.u * .1);
      ctx.fillStyle = 'rgba(90,110,150,.35)';
      ctx.fillRect(-pw / 2 + st.u * .03, -ph / 2 + st.u * .062, pw - st.u * .06, 1.5);
      /* step badge */
      ctx.fillStyle = i === current ? P.accent : '#c8d2e6';
      ctx.beginPath(); ctx.arc(pw / 2 - st.u * .038, -ph / 2 + st.u * .04, st.u * .021, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.font = `800 ${st.u * .024}px sans-serif`;
      ctx.fillText(String(i + 1), pw / 2 - st.u * .038, -ph / 2 + st.u * .048);
      /* printed icon, optically normalised */
      const optical = { screen: .92, document: .74, music: .82, chart: .9, check: .6 }[item.kind] || .86;
      K.element(ctx, item.kind, 0, ph * .14, size * .8 * optical, P[item.tone] || P.main);
      ctx.restore();
    });
    /* pixel helper hopping the route, feet on each card's top edge */
    if (placed.length) {
      const segF = K.clamp(p * 1.08) * (placed.length - 1);
      const i0 = Math.min(placed.length - 2, Math.floor(segF));
      const f = placed.length > 1 ? segF - i0 : 0;
      const a = placed[Math.max(0, i0)], b = placed[Math.min(placed.length - 1, i0 + 1)];
      const hop = K.easeInOut(K.clamp((f - .35) / .5));
      const hx = K.lerp(a.x - a.pw * .3, b.x - b.pw * .3, hop) + camX;
      const hy = K.lerp(a.y - a.ph / 2, b.y - b.ph / 2, hop)
        - Math.sin(hop * Math.PI) * st.u * .075;
      const px = st.u * .011;
      const squash = hop > 0 && hop < 1 ? 1 + Math.sin(hop * Math.PI) * .13 : 1;
      const rows = [
        '..X....X..', '.XXXXXXXX.', 'XXXXXXXXXX', 'XXWWXXWWXX', 'XXWKXXWKXX',
        'XXXXXXXXXX', '.XXLLLLXX.', '.XXXXXXXX.', '..XX..XX..',
      ];
      const cols = { X: P.main, W: '#ffffff', K: '#1c2434', L: '#cfe0ff' };
      ctx.save(); ctx.translate(hx, hy);
      ctx.scale(1 / Math.sqrt(squash), squash);
      if (hop === 0 || hop === 1) {
        ctx.fillStyle = 'rgba(80,60,35,.25)';
        ctx.beginPath(); ctx.ellipse(0, px * .2, px * 4.4, px * .55, 0, 0, Math.PI * 2); ctx.fill();
      }
      rows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
          if (row[rx] === '.') continue;
          ctx.fillStyle = cols[row[rx]];
          ctx.fillRect((rx - row.length / 2) * px, (ry - rows.length) * px, px + .5, px + .5);
        }
      });
      ctx.restore();
    }
    K.title(ctx, st, scene.title, P.ink, { weight: 800 });
    ctx.fillStyle = P.accent;
    ctx.fillRect(st.mx, st.titleY + st.u * .028, st.u * .09 * K.easeOut(K.clamp(p / .35)), st.u * .008);
    /* note printed on the mat's lower-left, inside the sheet */
    if (m.note) {
      ctx.save(); ctx.fillStyle = '#5a6a8a';
      ctx.font = `600 ${st.u * .028}px sans-serif`;
      ctx.fillText(m.note, mat.x + st.u * .13, mat.y + mat.h - st.u * .045, mat.w - st.u * .18);
      ctx.restore();
    }
  }});
})();
