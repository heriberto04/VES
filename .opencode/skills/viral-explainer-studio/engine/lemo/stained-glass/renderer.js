/* Stained glass: dark stone interior, one glowing lancet window of
   jewel panes with lead lines, rose window above, light on the floor. */
(() => {
  const P = { ink: '#f0e2c4', main: '#2e9e5b', accent: '#2b5fc7', soft: '#f2b01e', deep: '#8e2434' };
  VES.registerStyle('lemo:stained-glass', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo;
    /* per-scene seed: consecutive scenes get a different palette /
       composition variant, camera direction and dressing layout */
    const seedStr = String(scene.title || '') + '|' + String(m.note || '') +
      '|' + (m.elements || []).map(e => e.kind).join(',');
    let seedH = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      seedH ^= seedStr.charCodeAt(i); seedH = Math.imul(seedH, 16777619);
    }
    const seed = seedH >>> 0;
    const prevSame = window.__PREV_SCENE__ &&
      window.__PREV_SCENE__.visualStyle === 'lemo:stained-glass';
    /* camera over the sheet: slow push + pan, direction from the seed,
       plus a barely-there handheld sway; never a locked frame */
    const camE = K.easeInOut(bp), camDir = seed % 2 ? 1 : -1;
    ctx.save();
    ctx.translate(w / 2 + camDir * (camE - .5) * st.u * 0.04,
      h * .46 + (camE - .5) * st.u * -0.03 +
      Math.sin(t * .45 + seed % 7) * st.u * .002);
    const camS = 1.03 + camE * 0.045;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .46);

    ctx.fillStyle = '#0d0b12'; ctx.fillRect(0, 0, w, h);
    /* stone wall: faint block courses */
    ctx.strokeStyle = 'rgba(240,226,196,.06)'; ctx.lineWidth = 2;
    const bh = st.u * .09;
    for (let y = bh; y < h; y += bh) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      for (let x = ((y / bh) % 2) * st.u * .11; x < w; x += st.u * .22) {
        ctx.beginPath(); ctx.moveTo(x, y - bh); ctx.lineTo(x, y); ctx.stroke();
      }
    }
    const arch = (cx, top, aw, ah) => {
      ctx.beginPath();
      ctx.moveTo(cx - aw / 2, top + ah);
      ctx.lineTo(cx - aw / 2, top + ah * .34);
      ctx.quadraticCurveTo(cx - aw / 2, top + ah * .06, cx, top);
      ctx.quadraticCurveTo(cx + aw / 2, top + ah * .06, cx + aw / 2, top + ah * .34);
      ctx.lineTo(cx + aw / 2, top + ah);
      ctx.closePath();
    };
    const winW = st.width * (st.vertical ? .62 : .34);
    const winH = st.height * .98;
    const winX = w / 2 + (st.vertical ? 0 : st.width * [-.13, 0, .13][seed % 3]);
    const winY = st.y - st.u * .03;
    /* dark neighbouring lancets */
    for (const dx of [-1, 1]) {
      const cx = winX + dx * winW * 1.12;
      if (cx < -winW * .3 || cx > w + winW * .3) continue;
      arch(cx, winY + winH * .07, winW * .8, winH * .93);
      ctx.fillStyle = '#17131f'; ctx.fill();
      ctx.strokeStyle = 'rgba(240,226,196,.14)'; ctx.lineWidth = st.u * .006; ctx.stroke();
    }
    /* glow spilling from the lit window */
    const flicker = .94 + Math.sin(t * 6) * .04;
    const glow = ctx.createRadialGradient(winX, winY + winH * .45, 0,
      winX, winY + winH * .45, winW * 1.9);
    glow.addColorStop(0, `rgba(242,176,30,${(.2 + .18 * bp) * flicker})`);
    glow.addColorStop(.5, `rgba(43,95,199,${.13 * flicker})`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
    /* the lit window: jewel panes */
    ctx.save();
    arch(winX, winY, winW, winH); ctx.clip();
    const jewelBase = [P.accent, P.deep, P.soft, P.main, '#5b2ea6', '#1f8a9e'];
    const jewels = jewelBase.map((_, i) => jewelBase[(i + seed % 6) % 6]);
    const rows = st.vertical ? 9 : 6;
    const cols = Math.max(3, Math.round(winW / (winH / rows)));
    const cw = winW / cols, chh = winH / rows;
    const light = K.easeOut(K.clamp(rp / .55));
    for (let rI = 0; rI < rows; rI++) for (let cI = 0; cI < cols; cI++) {
      const c = jewels[Math.floor(K.hash(rI * 17 + cI * 29) * jewels.length)];
      ctx.globalAlpha = (.26 + .4 * K.hash(rI * 7 + cI * 3)) * (.35 + .65 * light);
      ctx.fillStyle = c;
      const x = winX - winW / 2 + cI * cw, y = winY + rI * chh;
      if ((rI + cI) % 2) { /* diamond pane */
        ctx.beginPath();
        ctx.moveTo(x + cw / 2, y); ctx.lineTo(x + cw, y + chh / 2);
        ctx.lineTo(x + cw / 2, y + chh); ctx.lineTo(x, y + chh / 2);
        ctx.closePath(); ctx.fill();
      } else ctx.fillRect(x, y, cw, chh);
    }
    ctx.globalAlpha = 1;
    /* lead lines */
    ctx.strokeStyle = '#0a0a0e'; ctx.lineWidth = Math.max(2, st.u * .005);
    for (let cI = 0; cI <= cols; cI++) {
      ctx.beginPath();
      ctx.moveTo(winX - winW / 2 + cI * cw, winY);
      ctx.lineTo(winX - winW / 2 + cI * cw, winY + winH); ctx.stroke();
    }
    for (let rI = 0; rI <= rows; rI++) {
      ctx.beginPath();
      ctx.moveTo(winX - winW / 2, winY + rI * chh);
      ctx.lineTo(winX + winW / 2, winY + rI * chh); ctx.stroke();
    }
    /* elements as leaded figures inside the glass */
    const inner = { ...st, x: winX - winW * .44, y: winY + winH * .08,
                    width: winW * .88, height: winH * .84 };
    const mapped = (m.elements || []).map(it => ({
      ...it, size: (it.size || 26) * (st.vertical ? 1.42 : 1.34),
      at: [50 + (it.at[0] - 50) * 1.12, 50 + (it.at[1] - 50) * 1.3],
    }));
    /* pale light halo behind each figure so it separates from the busy
       jewel panes behind it */
    const ibase = Math.min(inner.width, inner.height);
    mapped.forEach((it, i) => {
      const cue = K.resolveCue(it, i, {});
      const raw = cue != null ? K.cuePhase(bp, cue, .16)
        : K.spreadStagger(bp, i, mapped.length);
      const phase = K.easeOut(raw);
      if (phase <= 0) return;
      const idl = K.idle(t, i * 1.37, st.u * .007 * phase);
      const hx = inner.x + it.at[0] / 100 * inner.width + idl.x;
      const hy = inner.y + it.at[1] / 100 * inner.height
        + (1 - phase) * st.u * .16 + idl.y;
      const hr = ibase * it.size / 100 * .72;
      const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
      hg.addColorStop(0, `rgba(255,244,205,${.42 * phase})`);
      hg.addColorStop(1, 'rgba(255,244,205,0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
    });
    K.elements(ctx, inner, mapped, P, bp,
      { seconds: t, mode: 'rise', outline: '#0a0a0e', outlineWidth: .09,
        labelColor: '#fff6dd', labelHalo: 'rgba(10,10,14,.85)' });
    /* diagonal light shaft */
    /* the sun is the clock: the shaft rakes across as the beat plays */
    const shaft = (bp - .5) * winW * .55;
    ctx.fillStyle = `rgba(255,240,200,${.1 * flicker})`;
    ctx.beginPath();
    ctx.moveTo(winX - winW * .4 + shaft * .4, winY);
    ctx.lineTo(winX + winW * .1 + shaft * .4, winY);
    ctx.lineTo(winX + winW * .95 + shaft, winY + winH);
    ctx.lineTo(winX + winW * .3 + shaft, winY + winH);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    /* window frame + mullion */
    arch(winX, winY, winW, winH);
    ctx.strokeStyle = '#050508'; ctx.lineWidth = st.u * .016; ctx.stroke();
    ctx.strokeStyle = 'rgba(240,226,196,.35)'; ctx.lineWidth = st.u * .004; ctx.stroke();
    /* rose window above */
    const roseR = st.u * .052, roseX = winX, roseY = winY - roseR * 1.15;
    if (roseY - roseR > st.u * .02) {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + t * .05;
        ctx.fillStyle = jewels[i % jewels.length];
        ctx.globalAlpha = .55 + .4 * light;
        ctx.beginPath();
        ctx.ellipse(roseX + Math.cos(a) * roseR * .58, roseY + Math.sin(a) * roseR * .58,
          roseR * .34, roseR * .2, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#050508'; ctx.lineWidth = st.u * .008;
      ctx.beginPath(); ctx.arc(roseX, roseY, roseR, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = P.soft;
      ctx.beginPath(); ctx.arc(roseX, roseY, roseR * .26, 0, Math.PI * 2); ctx.fill();
      ctx.stroke();
    }
    /* sill ledge + coloured light pool registered under the window */
    ctx.fillStyle = '#1c1626';
    ctx.fillRect(winX - winW * .56, winY + winH, winW * 1.12, st.u * .022);
    ctx.strokeStyle = 'rgba(240,226,196,.3)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(winX - winW * .56, winY + winH, winW * 1.12, st.u * .022);
    const poolY = winY + winH + st.u * .052;
    jewels.slice(0, 4).forEach((c, i) => {
      ctx.globalAlpha = .16 * flicker; ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(winX + (i - 1.5) * winW * .22, poolY + i * st.u * .008,
        winW * .3, st.u * .02, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    K.title(ctx, st, scene.title, P.ink,
      { font: 'Georgia,"Times New Roman",serif', weight: 700 });
    K.note(ctx, st, m.note, P.ink,
      { font: 'Georgia,serif', weight: 600, align: 'center' });
    K.vignette(ctx, w, h, .55);
    ctx.restore(); /* camera */
    /* scene entrance: fade in from the material colour when the
       previous beat used this style (adapter-owned transition) */
    if (prevSame && bp < .14) {
      ctx.save();
      ctx.globalAlpha = (1 - bp / .14) * .88;
      ctx.fillStyle = '#0d0b12';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }});
})();
