/* Woodcut: a relief print that carves itself. Black is the wood,
   white is what the knife removed: light is carved, pictures
   appear by being carved stroke by stroke (coarse gouges first,
   fine lines after), never by fading. One colour at most, and
   only for the thing that burns. The block is a mirror: the
   print-pull reversal is the scene transition. */
(() => {
  const P = { paper: '#f1e9d6', ink: '#141210', main: '#f1e9d6', accent: '#d8c9a3', soft: '#ffffff', burn: '#c1271a' };
  VES.registerStyle('lemo:woodcut', { draw(ctx, w, h, scene, t, progress) {
    /* beat progress: bp = narration progress, rp spreads authored
       reveals across ~85% of the beat; t stays seconds for idle motion */
    const bp = progress == null
      ? Math.max(0, Math.min(1, t / Math.max(1, scene.durationSec || 5)))
      : Math.max(0, Math.min(1, progress));
    const rp = Math.min(1, bp / .85);
    const K = window.VESKit, st = K.stage(w, h), m = scene.lemo || {};
    const items0 = m.elements || [];
    const seedStr = String(scene.title || '') + '|' + String(m.note || '') +
      '|' + items0.map(e => e.kind).join(',');
    let seedH = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      seedH ^= seedStr.charCodeAt(i); seedH = Math.imul(seedH, 16777619);
    }
    const seed = seedH >>> 0;
    const prevSame = window.__PREV_SCENE__ &&
      window.__PREV_SCENE__.visualStyle === 'lemo:woodcut';
    /* laid paper, wider bottom margin holds the caption line */
    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    K.grain(ctx, w, h, .5, seed % 89 + 23);
    /* camera: slow push into the plate; margin and type stay */
    const camE = K.easeInOut(bp);
    ctx.save();
    ctx.translate(w / 2 + (seed % 2 ? 1 : -1) * (camE - .5) * st.u * .025, h * .44);
    const camS = 1.01 + camE * .035;
    ctx.scale(camS, camS);
    ctx.translate(-w / 2, -h * .44);
    /* the ink block: present from the first frame, ragged edge;
       the picture appears by carving, not by a wipe */
    const bx = st.x - st.u * .02, by = h * (st.vertical ? .11 : .12);
    const bw = st.width + st.u * .04;
    const bh = st.noteY - st.u * .1 - by;
    const carve = K.easeOut(K.clamp(rp / .85));
    ctx.save();
    ctx.beginPath();
    const edgeRand = K.rng(seed % 997 + 5);
    const ragged = (x0, y0, x1, y1, n) => {
      for (let i = 0; i <= n; i++) {
        const fx = x0 + (x1 - x0) * i / n, fy = y0 + (y1 - y0) * i / n;
        const j = (edgeRand() - .5) * st.u * .008;
        i === 0 && x0 === bx && y0 === by ? ctx.moveTo(fx, fy + j)
          : ctx.lineTo(fx + (y0 === y1 ? 0 : j), fy + (x0 === x1 ? 0 : j));
      }
    };
    ragged(bx, by, bx + bw, by, 24); ragged(bx + bw, by, bx + bw, by + bh, 16);
    ragged(bx + bw, by + bh, bx, by + bh, 24); ragged(bx, by + bh, bx, by, 16);
    ctx.closePath(); ctx.clip();
    ctx.fillStyle = P.ink; ctx.fillRect(bx - st.u * .02, by - st.u * .02, bw + st.u * .04, bh + st.u * .04);
    /* white gouge hatching in the sky, following contour bands */
    ctx.strokeStyle = 'rgba(241,233,214,.85)'; ctx.lineCap = 'round';
    const rand = K.rng(seed % 499 + 31);
    for (let row = 0; row < 16; row++) {
      const y = by + bh * .16 + row * bh * .032;
      ctx.lineWidth = st.u * (.0035 + rand() * .003);
      for (let x = bx + rand() * st.u * .05; x < bx + bw - st.u * .04; x += st.u * (.07 + rand() * .08)) {
        /* coarse gouges first, fine lines after: each cut grows */
        const grow = K.clamp(carve * 1.6 - row * .035 - rand() * .3);
        if (grow <= 0) continue;
        const len = st.u * (.035 + rand() * .05) * grow;
        ctx.beginPath();
        ctx.moveTo(x, y + Math.sin(x * .02 + row) * st.u * .004);
        ctx.lineTo(x + len, y - st.u * .006 + rand() * st.u * .008);
        ctx.stroke();
      }
    }
    /* carved mountain ridges, white-edged; the ridge runs edge to edge
       and its base tucks behind the snow ground */
    const ridge = [[bx, by + bh * .66]];
    for (let i = 0; i < 6; i++) {
      ridge.push([bx + bw * (i + .5) / 6, by + bh * (.4 + K.hash(seed + i * 13) * .1)]);
      ridge.push([bx + bw * (i + 1) / 6, by + bh * (.54 + K.hash(seed + i * 7) * .08)]);
    }
    ctx.fillStyle = '#241f1a';
    ctx.beginPath();
    ridge.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.lineTo(bx + bw, by + bh * .84); ctx.lineTo(bx, by + bh * .84);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.paper; ctx.lineWidth = st.u * .005;
    ctx.beginPath();
    ridge.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
    /* white snow ground with black gouge shadows */
    ctx.fillStyle = P.paper;
    ctx.beginPath();
    ctx.moveTo(bx, by + bh * .8);
    ctx.quadraticCurveTo(bx + bw * .35, by + bh * .73, bx + bw * .6, by + bh * .8);
    ctx.quadraticCurveTo(bx + bw * .85, by + bh * .86, bx + bw, by + bh * .79);
    ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx, by + bh);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,18,16,.75)';
    for (let i = 0; i < 22; i++) {
      const x = bx + K.hash(i * 41) * bw * .92, y = by + bh * (.84 + K.hash(i * 43) * .12);
      ctx.lineWidth = st.u * .004;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + st.u * .05, y - st.u * .005); ctx.stroke();
    }
    /* pine silhouettes at the block edges */
    ctx.fillStyle = P.ink;
    const pine = (x, base, s) => {
      ctx.beginPath();
      ctx.moveTo(x, base - s);
      ctx.lineTo(x + s * .32, base - s * .4); ctx.lineTo(x + s * .15, base - s * .4);
      ctx.lineTo(x + s * .4, base); ctx.lineTo(x - s * .4, base);
      ctx.lineTo(x - s * .15, base - s * .4); ctx.lineTo(x - s * .32, base - s * .4);
      ctx.closePath(); ctx.fill();
    };
    /* pines stand on the block's bottom edge, canopies inside the block */
    pine(bx + bw * .075, by + bh - st.u * .004, st.u * .15);
    pine(bx + bw * .925, by + bh - st.u * .004, st.u * .17);
    pine(bx + bw * .145, by + bh - st.u * .004, st.u * .095);
    /* extra white gouges in sky and ground, struck before the elements
       so they never slash across a silhouette */
    ctx.strokeStyle = 'rgba(241,233,214,.5)'; ctx.lineCap = 'round';
    const gr = K.rng(seed % 331 + 53);
    for (let i = 0; i < 36; i++) {
      const x = bx + gr() * bw, y = by + bh * .2 + gr() * bh * .55;
      ctx.lineWidth = st.u * .0035;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + st.u * (.02 + gr() * .04), y - st.u * .01); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(20,18,16,.4)'; ctx.lineCap = 'round';
    const wr = K.rng(seed % 211 + 71);
    for (let i = 0; i < 26; i++) {
      const x = bx + wr() * bw * .9, y = by + bh * (.8 + wr() * .16);
      ctx.lineWidth = st.u * .004;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + st.u * (.04 + wr() * .06), y - st.u * .004); ctx.stroke();
    }
    /* elements carved in paper-white; lower pieces meet the snow/sea
       line instead of floating on the ridge. Wave and boat are carved
       by hand here: the kit wave is a solid slab and its boat sails
       merge into one triangle. */
    const seaY = by + bh * .8;
    const base = Math.min(bw, bh) * (st.vertical ? 1.12 : 1.55);
    const carvedWave = (x, y, size, alpha) => {
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.strokeStyle = P.paper; ctx.lineCap = 'round';
      /* carved water: stacked sine cuts, longest at the waterline,
         each row offset half a wavelength from the one above */
      for (let row = 0; row < 4; row++) {
        const ry = y + size * (.02 + row * .15);
        const rw = size * (1.02 - row * .1);
        ctx.lineWidth = size * (.05 - row * .006);
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const fx = x - rw / 2 + rw * i / 40;
          const fy = ry + Math.sin(i / 40 * Math.PI * 5 + row * 1.7) * size * .045;
          i ? ctx.lineTo(fx, fy) : ctx.moveTo(fx, fy);
        }
        ctx.stroke();
      }
      ctx.restore();
    };
    const carvedBoat = (x, y, size, color, alpha) => {
      /* y is the waterline; hull below, mast and two separated sails above */
      ctx.save(); ctx.globalAlpha = alpha;
      const s = size / 2;
      ctx.fillStyle = color;
      /* main sail (right of mast) and jib (left), ink gap at the mast */
      ctx.beginPath();
      ctx.moveTo(x + s * .1, y - s * 1.72); ctx.lineTo(x + s * .1, y - s * .14);
      ctx.lineTo(x + s * .92, y - s * .14); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - s * .1, y - s * 1.42); ctx.lineTo(x - s * .1, y - s * .14);
      ctx.lineTo(x - s * .74, y - s * .14); ctx.closePath(); ctx.fill();
      /* gouge lines following each sail */
      ctx.strokeStyle = 'rgba(20,18,16,.55)'; ctx.lineWidth = Math.max(1.4, s * .035);
      for (const f of [.34, .6]) {
        ctx.beginPath();
        ctx.moveTo(x + s * (.14 + .62 * f), y - s * .2);
        ctx.lineTo(x + s * (.14 + .3 * f), y - s * (1.72 - 1.1 * f));
        ctx.stroke();
      }
      /* mast + pennant */
      ctx.fillStyle = P.paper;
      ctx.fillRect(x - s * .035, y - s * 1.86, s * .07, s * 1.86);
      ctx.beginPath();
      ctx.moveTo(x + s * .04, y - s * 1.86); ctx.lineTo(x + s * .42, y - s * 1.74);
      ctx.lineTo(x + s * .04, y - s * 1.62); ctx.closePath(); ctx.fill();
      /* hull with a carved waterline stripe */
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - s * 1.02, y); ctx.lineTo(x + s * 1.02, y);
      ctx.lineTo(x + s * .68, y + s * .52); ctx.lineTo(x - s * .68, y + s * .52);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = P.ink; ctx.lineWidth = Math.max(1.6, s * .05);
      ctx.beginPath(); ctx.moveTo(x - s * .9, y + s * .17); ctx.lineTo(x + s * .9, y + s * .17); ctx.stroke();
      ctx.restore();
    };
    const woodItems = m.elements || [];
    woodItems.forEach((item, i) => {
      const cue = K.resolveCue(item, i, {});
      const raw = cue != null ? K.cuePhase(bp, cue, .18)
        : K.spreadStagger(bp, i, woodItems.length);
      const phase = K.easeOut(raw);
      if (phase <= 0) return;
      const idl = K.idle(t, i * 1.37, st.u * .008 * phase);
      const size = base * (item.size || 26) / 100;
      const x = bx + bw * .05 + item.at[0] / 100 * bw * .9 + idl.x;
      let y = by + bh * .14 + item.at[1] / 100 * bh * .62;
      if (item.at[1] >= 55) y = seaY - size * .32;
      else if (item.at[1] >= 38) y = seaY - size * .48;
      y += (1 - phase) * st.u * .08 + idl.y * .6;
      if (item.kind === 'wave') {
        carvedWave(x, seaY - size * .34 + (1 - phase) * st.u * .08 + idl.y,
          size, phase);
      } else if (item.kind === 'boat') {
        carvedBoat(x, seaY - size * .06 + (1 - phase) * st.u * .08 + idl.y, size,
          P[item.tone] || P.accent, phase);
      } else {
        /* one colour at most, only for the thing that burns */
        const burning = item.kind === 'flame' || item.kind === 'fire';
        const flick = burning ? 1 + Math.sin(t * 11 + i * 3) * .06 : 1;
        K.element(ctx, item.kind, x, y, size * flick,
          burning ? P.burn : (P[item.tone] || P.main),
          { alpha: phase, outline: P.ink, outlineWidth: item.kind === 'sun' ? .03 : .07 });
        /* knife lines following the form, carved in as it appears */
        ctx.save(); ctx.globalAlpha = .35 * phase;
        ctx.strokeStyle = P.ink; ctx.lineCap = 'round';
        const hr = K.rng(seed % 101 + i * 17);
        for (let hl = 0; hl < 8; hl++) {
          const yy = y - size * .42 + hl * size * .12;
          ctx.lineWidth = st.u * (.003 + hr() * .003);
          ctx.beginPath();
          ctx.moveTo(x - size * .3 + hr() * size * .15, yy);
          ctx.lineTo(x + size * (.12 + hr() * .2), yy - size * .03);
          ctx.stroke();
        }
        ctx.restore();
      }
      const la = K.clamp((raw - .55) / .3);
      if (la > 0 && item.label) {
        ctx.save(); ctx.globalAlpha = la;
        ctx.font = `700 ${st.u * .024}px Georgia, serif`; ctx.textAlign = 'center';
        const tw = Math.min(st.u * .4, ctx.measureText(item.label).width);
        const lx = Math.max(bx + tw / 2 + 8, Math.min(x, bx + bw - tw / 2 - 8));
        const ly = Math.min(item.kind === 'boat' ? seaY + size * .36
          : item.kind === 'wave' ? seaY + size * .3
          : y + size * .64, by + bh - st.u * .02);
        ctx.fillStyle = 'rgba(20,18,16,.88)';
        ctx.fillRect(lx - tw / 2 - 5, ly - st.u * .027, tw + 10, st.u * .038);
        ctx.fillStyle = P.paper;
        ctx.fillText(item.label, lx, ly, st.u * .4);
        ctx.restore();
      }
    });
    ctx.restore();
    /* block edge */
    ctx.strokeStyle = P.ink; ctx.lineWidth = st.u * .008;
    ctx.strokeRect(bx, by, bw, bh);
    /* title in serif capitals inside the top of the block */
    ctx.save();
    ctx.fillStyle = P.paper; ctx.textAlign = 'center';
    ctx.font = `700 ${st.u * .047}px Georgia,"Times New Roman",serif`;
    K.wrap(ctx, scene.title.toUpperCase(), bw * .88, 2).forEach((line, i) =>
      ctx.fillText(line, w / 2, by + st.u * .062 + i * st.u * .056));
    ctx.restore();
    ctx.restore(); /* camera */
    K.note(ctx, st, m.note, P.ink,
      { font: 'Georgia,serif', weight: 600, align: 'center' });
    /* scene entrance: the paper is pulled from the mirrored block;
       the fresh print flips from mirror-image to reading correctly */
    if (prevSame && bp < .18) {
      const flip = K.easeInOut(bp / .18);
      ctx.save();
      ctx.globalAlpha = 1 - flip;
      ctx.translate(w / 2, 0); ctx.scale(-(1 - flip * 2) || .01, 1); ctx.translate(-w / 2, 0);
      ctx.fillStyle = P.ink; ctx.textAlign = 'center';
      ctx.font = `700 ${st.u * .047}px Georgia,serif`;
      ctx.fillText(String(scene.title || '').toUpperCase(), w / 2, by + st.u * .062, bw * .88);
      ctx.restore();
    }
  }});
})();
