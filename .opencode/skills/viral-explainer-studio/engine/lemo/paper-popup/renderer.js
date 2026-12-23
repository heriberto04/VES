/* Paper pop-up book: storybook layers with thick brown outlines fold up
   from the page crease on paper tabs, over hills, a path and a pond. */
(() => {
  'use strict';
  const P = { main: '#e4572e', accent: '#3f9d4e', soft: '#ffb703', deep: '#5b3a29', ink: '#4a2f22' };
  VES.registerStyle('lemo:paper-popup', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* desk + open book page */
    ctx.fillStyle = '#c9a87c'; ctx.fillRect(0, 0, w, h);
    const page = { x: w * .035, y: h * .03, w: w * .93, h: h * .9 };
    ctx.save();
    ctx.shadowColor = 'rgba(80,55,25,.45)'; ctx.shadowBlur = st.u * .04; ctx.shadowOffsetY = st.u * .018;
    ctx.fillStyle = '#fdf6e3'; K.rounded(ctx, page.x, page.y, page.w, page.h, st.u * .02); ctx.fill();
    ctx.restore();
    ctx.save(); K.rounded(ctx, page.x, page.y, page.w, page.h, st.u * .02); ctx.clip();
    /* sky wash */
    const sky = ctx.createLinearGradient(0, page.y, 0, page.y + page.h * .7);
    sky.addColorStop(0, '#cfe8dd'); sky.addColorStop(1, '#fdf3d0');
    ctx.fillStyle = sky; ctx.fillRect(page.x, page.y, page.w, page.h * .72);
    /* paper clouds with brown outline */
    const cloud = (x, y, s) => {
      /* one smooth paper silhouette: bumps joined by arcs, flat base,
         no arc-join spikes */
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = P.deep; ctx.lineWidth = Math.max(1.6, st.u * .004);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * .72, s * .34);
      ctx.arc(-s * .42, s * .12, s * .3, Math.PI * .85, Math.PI * 1.75);
      ctx.arc(-s * .02, -s * .14, s * .4, Math.PI * 1.05, Math.PI * 2.02);
      ctx.arc(s * .44, s * .08, s * .28, Math.PI * 1.35, Math.PI * .45);
      ctx.lineTo(s * .72, s * .34);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    };
    cloud(w * .18 + Math.sin(t * 2) * st.u * .008, h * .15, st.u * .11);
    cloud(w * .86 + Math.cos(t * 1.7) * st.u * .008, h * .12, st.u * .09);
    /* layered paper hills */
    const hill = (baseY, amp, color, seed) => {
      ctx.beginPath(); ctx.moveTo(page.x, page.y + page.h);
      for (let x = page.x; x <= page.x + page.w; x += page.w / 36) {
        const f = (x - page.x) / page.w;
        ctx.lineTo(x, baseY - Math.sin(f * Math.PI * 1.6 + seed) * amp - Math.sin(f * Math.PI) * amp * .7);
      }
      ctx.lineTo(page.x + page.w, page.y + page.h); ctx.closePath();
      ctx.fillStyle = color; ctx.fill();
      ctx.strokeStyle = P.deep; ctx.lineWidth = Math.max(1.6, st.u * .004); ctx.stroke();
    };
    hill(st.y + st.height * .78, st.height * .1, '#a8d08d', 1.2);
    hill(st.y + st.height * .96, st.height * .09, '#7fb069', 3.4);
    /* winding path + pond */
    ctx.save(); ctx.globalAlpha = .25 + .75 * K.clamp((rp - .08) / .5);
    ctx.strokeStyle = '#ecd9a8'; ctx.lineCap = 'round';
    ctx.lineWidth = st.u * .04;
    const heroItem = (m.elements || []).find(e => ['castle', 'house', 'building'].includes(e.kind)) || (m.elements || [])[0];
    const heroX = heroItem ? st.x + heroItem.at[0] / 100 * st.width : w * .45;
    const heroBase = heroItem ? st.y + heroItem.at[1] / 100 * st.height +
      Math.min(st.width, st.height) * (st.vertical ? 1.14 : 1.5) * (heroItem.size || 26) / 100 * .52
      : st.y + st.height * .9;
    ctx.beginPath(); ctx.moveTo(w * .3, page.y + page.h);
    ctx.quadraticCurveTo(w * .4, st.y + st.height * 1.04, heroX, heroBase + st.u * .055);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(91,58,41,.45)'; ctx.lineWidth = Math.max(1.2, st.u * .0028);
    ctx.setLineDash([st.u * .012, st.u * .014]);
    ctx.beginPath(); ctx.moveTo(w * .3, page.y + page.h);
    ctx.quadraticCurveTo(w * .4, st.y + st.height * 1.04, heroX, heroBase + st.u * .055);
    ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    ctx.strokeStyle = P.deep; ctx.lineWidth = Math.max(1.4, st.u * .0035);
    ctx.beginPath(); ctx.ellipse(w * .79, st.y + st.height * 1.0, st.u * .135, st.u * .05, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#efe3bd'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(w * .79, st.y + st.height * 1.0, st.u * .12, st.u * .042, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7fc8e8'; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.ellipse(w * .76, st.y + st.height * .99, st.u * .06, st.u * .015, 0, Math.PI * .15, Math.PI * .85); ctx.stroke();
    ctx.restore();
    /* center crease + fold guides */
    ctx.save(); ctx.strokeStyle = 'rgba(91,58,41,.28)'; ctx.lineWidth = 1;
    ctx.setLineDash([st.u * .014, st.u * .012]);
    ctx.beginPath(); ctx.moveTo(w / 2, page.y + st.u * .02); ctx.lineTo(w / 2, page.y + page.h - st.u * .02); ctx.stroke();
    const crease = ctx.createLinearGradient(w / 2 - st.u * .05, 0, w / 2 + st.u * .05, 0);
    crease.addColorStop(0, 'rgba(91,58,41,0)'); crease.addColorStop(.5, 'rgba(91,58,41,.16)'); crease.addColorStop(1, 'rgba(91,58,41,0)');
    ctx.fillStyle = crease; ctx.fillRect(w / 2 - st.u * .05, page.y, st.u * .1, page.h);
    ctx.restore();
    /* elements fold up from their tabs */
    const base = Math.min(st.width, st.height) * (st.vertical ? 1.14 : 1.5);
    const items = [...(m.elements || [])].sort((a, b) => a.at[1] - b.at[1]);
    /* separate ground pieces whose paper silhouettes would stack (castle
       + tree in portrait): push later pieces right, shrink if boxed in */
    const placed = [];
    const layout = items.map(item => {
      const sky = ['sun', 'moon', 'cloud', 'star', 'planet', 'bird', 'plane', 'rocket'].includes(item.kind);
      let size = base * (item.size || 26) / 100;
      let x = st.x + item.at[0] / 100 * st.width;
      if (!sky) {
        for (const q of placed) {
          const need = (size + q.size) * .42;
          if (Math.abs(x - q.x) < need && Math.abs(item.at[1] - q.atY) < 26)
            x = q.x + need;
        }
        const maxX = page.x + page.w - size * .42;
        if (x > maxX) { size *= Math.max(.72, (maxX - (placed.length ? placed[placed.length - 1].x : x)) / (size * .84) || .72); x = Math.min(x, maxX); }
        placed.push({ x, size, atY: item.at[1] });
      }
      return { x, size };
    });
    items.forEach((item, i) => {
      const raw = K.clamp((rp - .08 - i * .14) / .5);
      if (raw <= 0) return;
      const unfold = K.backOut(raw);
      const x = layout[i].x;
      const y = st.y + item.at[1] / 100 * st.height;
      const size = layout[i].size;
      const baseY = y + size * .5;
      const skyKind = ['sun', 'moon', 'cloud', 'star', 'planet', 'bird', 'plane', 'rocket'].includes(item.kind);
      /* shadow on the page grows as it stands */
      if (!skyKind) { ctx.save(); ctx.fillStyle = 'rgba(74,47,34,.22)';
      ctx.beginPath(); ctx.ellipse(x + size * .1, baseY + st.u * .02, size * .52 * raw, size * .1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore(); }
      /* paper tab */
      if (!skyKind) { ctx.save();
      ctx.fillStyle = '#fffdf4'; ctx.strokeStyle = P.deep; ctx.lineWidth = Math.max(1.2, st.u * .003);
      ctx.beginPath();
      ctx.moveTo(x - size * .34, baseY); ctx.lineTo(x + size * .34, baseY);
      ctx.lineTo(x + size * .44, baseY + st.u * .035); ctx.lineTo(x - size * .44, baseY + st.u * .035);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore(); }
      /* fold-up: scaleY from the tab, slight overshoot wobble */
      const wobble = raw >= 1 ? Math.sin(t * 5 + i * 2) * .008 : 0;
      ctx.save();
      if (skyKind) { /* sky pieces pop uniformly, never squash to an oval */
        const pop = .55 + .45 * K.easeOut(raw);
        ctx.translate(x, y); ctx.scale(pop, pop); ctx.translate(-x, -y);
        ctx.globalAlpha = raw;
      } else {
        ctx.translate(x, baseY); ctx.scale(1, Math.max(.02, unfold)); ctx.rotate(wobble);
        ctx.translate(-x, -baseY);
      }
      K.element(ctx, item.kind, x, y, size, P[item.tone] || P.main,
        { outline: P.deep, outlineWidth: .075 });
      ctx.restore();
      if (raw > .9 && item.label) {
        ctx.save();
        ctx.font = `700 ${st.u * .026}px Georgia, serif`;
        const tw = ctx.measureText(item.label).width + st.u * .045;
        ctx.fillStyle = '#fff8e6'; ctx.strokeStyle = P.deep; ctx.lineWidth = Math.max(1.2, st.u * .003);
        K.rounded(ctx, x - tw / 2, baseY + st.u * .045, tw, st.u * .045, st.u * .01); ctx.fill(); ctx.stroke();
        ctx.fillStyle = P.ink; ctx.textAlign = 'center';
        ctx.fillText(item.label, x, baseY + st.u * .077, tw * .92);
        ctx.restore();
      }
    });
    ctx.restore(); /* unclip page */
    /* banner title */
    ctx.save();
    ctx.font = `800 ${st.u * .052}px Georgia, serif`;
    const titleLines = K.wrap(ctx, scene.title, st.mw * .8, 2);
    const bw2 = Math.min(st.mw, Math.max(...titleLines.map(l => ctx.measureText(l).width)) + st.u * .11);
    const bh2 = st.u * (.075 + titleLines.length * .062);
    const bx = w / 2 - bw2 / 2, by = st.titleY - st.u * .062;
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(bx - st.u * .035, by + bh2 * .18); ctx.lineTo(bx + st.u * .01, by + bh2 * .18);
    ctx.lineTo(bx + st.u * .01, by + bh2 * .52); ctx.lineTo(bx - st.u * .035, by + bh2 * .52);
    ctx.lineTo(bx - st.u * .018, by + bh2 * .35); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx + bw2 + st.u * .035, by + bh2 * .18); ctx.lineTo(bx + bw2 - st.u * .01, by + bh2 * .18);
    ctx.lineTo(bx + bw2 - st.u * .01, by + bh2 * .52); ctx.lineTo(bx + bw2 + st.u * .035, by + bh2 * .52);
    ctx.lineTo(bx + bw2 + st.u * .018, by + bh2 * .35); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'rgba(80,55,25,.3)'; ctx.shadowBlur = st.u * .02; ctx.shadowOffsetY = st.u * .008;
    ctx.fillStyle = '#fff8e6'; K.rounded(ctx, bx, by, bw2, bh2, st.u * .016); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = P.deep; ctx.lineWidth = Math.max(1.6, st.u * .004);
    K.rounded(ctx, bx, by, bw2, bh2, st.u * .016); ctx.stroke();
    ctx.fillStyle = P.ink; ctx.textAlign = 'center';
    titleLines.forEach((line, i) => ctx.fillText(line, w / 2, by + st.u * (.082 + i * .062)));
    ctx.restore();
    if (m.note) {
      ctx.save(); ctx.font = `600 ${st.u * .03}px Georgia, serif`;
      const nw = ctx.measureText(m.note).width + st.u * .07;
      ctx.fillStyle = 'rgba(255,248,230,.92)'; ctx.strokeStyle = P.deep; ctx.lineWidth = 1.4;
      K.rounded(ctx, w / 2 - nw / 2, st.noteY - st.u * .04, nw, st.u * .058, st.u * .012);
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
    K.note(ctx, st, m.note, P.ink, { align: 'center', font: 'Georgia, serif', weight: 600 });
  }});
})();
