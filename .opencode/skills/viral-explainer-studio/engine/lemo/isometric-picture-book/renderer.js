/* Isometric picture book: a tiny cutaway street on a cream page, iso
   tile floor, storybook elements on extruded blocks, lots of air. */
(() => {
  'use strict';
  const P = { main: '#e07a5f', accent: '#3d8b6d', soft: '#e9c46a', deep: '#2f5d50', ink: '#33413c' };
  VES.registerStyle('lemo:isometric-picture-book', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    /* warm cream page with a soft spine shadow at the left */
    ctx.fillStyle = '#f6f1e7'; ctx.fillRect(0, 0, w, h);
    const spine = ctx.createLinearGradient(0, 0, w * .14, 0);
    spine.addColorStop(0, 'rgba(120,100,70,.28)'); spine.addColorStop(1, 'rgba(120,100,70,0)');
    ctx.fillStyle = spine; ctx.fillRect(0, 0, w * .14, h);
    /* faint printed text lines in the margins */
    ctx.save(); ctx.fillStyle = 'rgba(51,65,60,.16)';
    const rand = K.rng(71);
    if (st.vertical) for (let i = 0; i < 5; i++) ctx.fillRect(st.mx, h * .86 + i * st.u * .026, st.mw * (.55 + rand() * .4), st.u * .008);
    ctx.restore();
    /* iso floor diamond */
    const cx = w / 2, cy = st.y + st.height * (st.vertical ? .52 : .55);
    const iw = st.vertical ? st.width * .5 : Math.min(st.width * .44, st.height * 1.22);
    const ih = iw * .5, thick = st.u * .05;
    const top = [[cx, cy - ih], [cx + iw, cy], [cx, cy + ih], [cx - iw, cy]];
    const face = (pts, color, stroke) => {
      ctx.fillStyle = color; ctx.beginPath();
      pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath(); ctx.fill();
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1.2, st.u * .003); ctx.stroke(); }
    };
    ctx.save(); ctx.fillStyle = 'rgba(90,75,50,.14)';
    ctx.beginPath(); ctx.ellipse(cx + st.u * .02, cy + ih + thick * 1.4, iw * .9, ih * .3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    face([top[3], top[2], [cx, cy + ih + thick], [cx - iw, cy + thick]], '#e3d5ba', 'rgba(51,65,60,.35)');
    face([top[2], top[1], [cx + iw, cy + thick], [cx, cy + ih + thick]], '#d3bf9c', 'rgba(51,65,60,.35)');
    face(top, '#fbf7ec', 'rgba(51,65,60,.4)');
    /* iso tile grid + street band, clipped to the floor */
    ctx.save();
    ctx.beginPath(); top.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.clip();
    /* green park corner */
    face([[cx - iw, cy], [cx - iw * .25, cy - ih * .38], [cx + iw * .1, cy + ih * .06], [cx - iw * .55, cy + ih * .55]], '#cfe3c8');
    /* street running along the right iso axis */
    ctx.save();
    ctx.translate(cx, cy); ctx.transform(1, .5, -1, .5, 0, 0);
    ctx.fillStyle = '#8fa3a0'; ctx.fillRect(-iw * .62, ih * .18, iw * 1.85, ih * .42);
    ctx.strokeStyle = '#fdf6dd'; ctx.lineWidth = Math.max(1.6, st.u * .005);
    ctx.setLineDash([st.u * .045, st.u * .035]); ctx.lineDashOffset = -t * st.u * .25;
    ctx.beginPath(); ctx.moveTo(-iw * .62, ih * .39); ctx.lineTo(iw * 1.23, ih * .39); ctx.stroke();
    ctx.setLineDash([]);
    /* crosswalk stripes */
    ctx.fillStyle = 'rgba(253,246,221,.85)';
    for (let i = 0; i < 4; i++) ctx.fillRect(iw * .52, ih * (.2 + i * .1), iw * .09, ih * .05);
    ctx.restore();
    /* tile lines */
    ctx.strokeStyle = 'rgba(51,65,60,.14)'; ctx.lineWidth = 1;
    const tiles = 7;
    for (let i = 1; i < tiles; i++) {
      const f = i / tiles;
      ctx.beginPath();
      ctx.moveTo(cx - iw + iw * f, cy - ih * f + 0); /* left edge -> top */
      ctx.lineTo(cx + iw * f, cy + ih - ih * f);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + iw - iw * f, cy - ih * f);
      ctx.lineTo(cx - iw * f, cy + ih - ih * f);
      ctx.stroke();
    }
    ctx.restore();
    /* dotted story path joining the plinths, drawn on the slab surface */
    const seat = item => {
      const x = cx + (item.at[0] - 50) / 50 * iw * .9 +
        (['car', 'truck'].includes(item.kind) ? -iw * .04 : 0);
      const lane = ['house', 'building', 'castle', 'factory'].includes(item.kind) ? -.3
        : ['car', 'truck', 'train'].includes(item.kind) ? .22 : -.08;
      const gy = cy + ih * (.34 + lane) + (item.at[1] - 58) / 100 * ih * .7;
      return [x, gy];
    };
    if ((m.elements || []).length > 1) {
      ctx.save(); ctx.strokeStyle = P.main; ctx.lineWidth = Math.max(2, st.u * .005);
      ctx.lineCap = 'round'; ctx.setLineDash([st.u * .012, st.u * .02]);
      ctx.lineDashOffset = -t * st.u * .2;
      const pts = [...m.elements].sort((a, b) => a.at[0] - b.at[0]).map(seat);
      ctx.beginPath();
      pts.forEach(([x, y], i) => {
        if (!i) ctx.moveTo(x, y);
        else { const [px, py] = pts[i - 1];
          ctx.quadraticCurveTo((px + x) / 2, Math.min(py, y) - ih * .16, x, y); }
      });
      ctx.stroke(); ctx.restore();
    }
    /* elements standing on extruded iso plinths */
    const base = Math.min(st.width, st.height) * (st.vertical ? .86 : 1.26);
    const FOOT = {house:.45, tree:.5, car:.36, person:.5, building:.5, castle:.475, factory:.475, train:.455, truck:.36, mountain:.425, door:.475, chair:.48, flag:.5, pin:.5, bridge:.5};
    const items = [...(m.elements || [])].sort((a, b) => a.at[1] - b.at[1]);
    items.forEach((item, i) => {
      const phase = K.easeOut(K.stagger(rp, i, .13, .45));
      if (phase <= 0) return;
      const size = base * (item.size || 26) / 100 *
        (['car', 'truck'].includes(item.kind) ? 1.18 : 1);
      const [x, gy] = seat(item);
      /* element bottom registered to the plinth top centre */
      const y = gy - size * (FOOT[item.kind] == null ? .45 : FOOT[item.kind]);
      const pw = size * .84, ph = size * .22, py = gy;
      ctx.save(); ctx.globalAlpha = phase;
      const onPlinth = ['house', 'building', 'castle', 'factory', 'door'].includes(item.kind);
      if (onPlinth) {
        face([[x - pw / 2, py], [x, py + ph * .5], [x, py + ph], [x - pw / 2, py + ph * .5]], '#e8dcc2', 'rgba(51,65,60,.3)');
        face([[x, py + ph * .5], [x + pw / 2, py], [x + pw / 2, py + ph * .5], [x, py + ph]], '#d9c8a4', 'rgba(51,65,60,.3)');
        face([[x, py - ph * .5], [x + pw / 2, py], [x, py + ph * .5], [x - pw / 2, py]], '#fffdf4', 'rgba(51,65,60,.3)');
      } else { /* tree/car sit on the ground/street with a contact shadow */
        ctx.fillStyle = 'rgba(51,65,60,.22)';
        ctx.beginPath(); ctx.ellipse(x + size * .05, gy + st.u * .006, size * .4, size * .09, 0, 0, Math.PI * 2); ctx.fill();
      }
      const rise = (1 - K.backOut(phase)) * st.u * .07;
      if (onPlinth) /* iso side wall in shade behind the front face */
        K.element(ctx, item.kind, x + size * .085, y + rise - size * .042, size,
          'rgba(47,93,80,.32)');
      K.element(ctx, item.kind, x, y + rise, size, P[item.tone] || P.main,
        { outline: 'rgba(51,65,60,.75)', outlineWidth: .04 });
      ctx.restore();
      if (phase > .85 && item.label) {
        ctx.save(); ctx.textAlign = 'center';
        ctx.font = `italic 600 ${st.u * .027}px Georgia, serif`;
        const tw = ctx.measureText(item.label).width + st.u * .04;
        ctx.fillStyle = 'rgba(255,253,244,.92)';
        K.rounded(ctx, x - tw / 2, py + ph + st.u * .012, tw, st.u * .042, st.u * .01); ctx.fill();
        ctx.strokeStyle = 'rgba(51,65,60,.35)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = P.ink;
        ctx.fillText(item.label, x, py + ph + st.u * .042, st.u * .42);
        ctx.restore();
      }
    });
    /* paper sun + cloud in the page sky */
    ctx.save(); ctx.globalAlpha = .95;
    K.element(ctx, 'sun', w * .87, h * .15, st.u * .13, P.soft);
    K.element(ctx, 'cloud', w * .16 + Math.sin(t * 2.2) * st.u * .008, st.y - st.u * .015, st.u * .13, '#ffffff',
      { outline: 'rgba(51,65,60,.45)', outlineWidth: .05 });
    ctx.restore();
    /* chapter-style title + rule */
    ctx.save(); ctx.fillStyle = P.deep; ctx.textAlign = 'left';
    ctx.font = `700 ${st.u * .02}px Georgia, serif`;
    ctx.fillText('· CHAPTER ONE ·', st.mx, st.titleY - st.u * .052);
    ctx.restore();
    K.title(ctx, st, scene.title, P.ink, { weight: 700, font: 'Georgia, serif', size: .056 });
    ctx.fillStyle = P.soft;
    ctx.fillRect(st.mx, st.titleY + st.u * .03, st.u * .16 * K.easeOut(K.clamp(rp / .5)), st.u * .007);
    K.note(ctx, st, m.note, '#6a7a72', { font: 'Georgia, serif', weight: 500, size: .029 });
  }});
})();
