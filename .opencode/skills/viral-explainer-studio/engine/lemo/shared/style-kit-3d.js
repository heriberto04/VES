/* Shared procedural drawing kit for Lemo style adapters.
   Original VES code: caption-safe staging, typography helpers, print/screen
   textures and a vocabulary of recognizable pictorial elements that each
   adapter restyles in its own medium. Elements are drawn centered on (x, y)
   inside a square box of `size` pixels. */
(() => {
  const clamp = v => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
  const easeInOut = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const backOut = t => { t = clamp(t); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const stagger = (t, i, step = .09, span = .45) => clamp((t - i * step) / span);

  /* ---- continuous-motion timing --------------------------------------
     Time model for every adapter: draw(ctx, w, h, scene, t, p) where
     t = visual seconds inside the beat and p = beat progress 0..1.
     One-shot reveals MUST key off p (or a narration cue), never off t:
     stagger(t_seconds, ...) finishes in ~1s and the scene freezes for
     the rest of the narration. Cyclic/idle motion keys off t so it
     keeps moving at a constant real-time rate however long the beat is. */

  /* Reveal phase for something the narration mentions at cueAt (0..1 of
     the beat): 0 before the word, easing to 1 over `span` of the beat. */
  const cuePhase = (p, cueAt, span = .16) =>
    clamp(((p == null ? 1 : p) - (cueAt || 0)) / Math.max(span, .001));

  /* Item i of `count` reveals spread across the beat: first starts at
     `start`, last finishes at `end` (default 85% — the final 15% is
     settle + idle, never a frozen hold). Returns raw 0..1 phase. */
  function slotStart(i, count, opts = {}) {
    const start = opts.start == null ? .04 : opts.start;
    const end = opts.end == null ? .85 : opts.end;
    const n = Math.max(count || 1, 1);
    const span = opts.span == null
      ? Math.min(.22, Math.max(.1, (end - start) / Math.max(n, 2) * 1.6))
      : opts.span;
    return n === 1 ? start : start + (end - span - start) * (i / (n - 1));
  }
  function spreadStagger(p, i, count, opts = {}) {
    const n = Math.max(count || 1, 1);
    const span = opts.span == null
      ? Math.min(.22, Math.max(.1, ((opts.end == null ? .85 : opts.end) -
          (opts.start == null ? .04 : opts.start)) / Math.max(n, 2) * 1.6))
      : opts.span;
    return cuePhase(p, slotStart(i, count, opts), span);
  }

  /* Deterministic idle motion from seconds: gentle drift + breathing.
     Returns offsets in units of `amp` (pass st.u * .006 etc.) plus a
     scale multiplier around 1 and a tiny rotation. Same seed = same
     path on every frame/render; different seeds de-sync neighbours. */
  function idle(t, seed = 0, amp = 1) {
    const s = seed * 1.618;
    return {
      x: (Math.sin(t * 1.13 + s * 2.1) * .62 + Math.sin(t * .47 + s) * .38) * amp,
      y: (Math.cos(t * .91 + s * 1.7) * .58 + Math.sin(t * .53 + s * 2.9) * .42) * amp,
      scale: 1 + Math.sin(t * 1.57 + s * 3.3) * .012,
      rotate: Math.sin(t * .71 + s * 1.3) * .008,
    };
  }

  /* Slow camera drift/parallax for a whole stage: translate by x/y
     (fractions of st.u) and scale about the stage centre. Driven by p
     for the push-in (monotonic, ends settled) + t for a barely-there
     handheld sway. Keep amounts small: caption-safe by construction. */
  function cameraDrift(t, p, seed = 0) {
    const push = easeInOut(clamp(p == null ? 1 : p));
    return {
      x: (push - .5) * .012 + Math.sin(t * .43 + seed) * .0022,
      y: (push - .5) * -.008 + Math.cos(t * .37 + seed * 1.7) * .0018,
      scale: 1 + push * .028,
    };
  }
  /* Apply cameraDrift around (cx, cy); caller save()/restore()s. */
  function applyCamera(ctx, cam, cx, cy, u) {
    ctx.translate(cx + cam.x * u, cy + cam.y * u);
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-cx, -cy);
  }

  /* Travelling pulse 0..1 along a path/row: phase advances with real
     seconds (period ~1.6s), offset per index so a highlight visibly
     flows item to item instead of blinking in place. */
  const flowPulse = (t, i = 0, count = 1) => {
    const ph = ((t / 1.6) - (count > 1 ? i / count : 0)) % 1;
    const d = Math.min(ph < 0 ? ph + 1 : ph, 1 - (ph < 0 ? ph + 1 : ph));
    return Math.max(0, 1 - d * 3.2);
  };
  /* Beat-progress highlight sweep: intensity peaks when the narration
     reaches item i (its spreadStagger slot), then decays — use to ring
     or brighten the part currently being talked about. */
  function highlightTravel(p, i, count, opts = {}) {
    const start = opts.start == null ? .04 : opts.start;
    const end = opts.end == null ? .85 : opts.end;
    const n = Math.max(count || 1, 1);
    const at = n === 1 ? start : start + (end - start) * (i / (n - 1));
    const d = Math.abs((p == null ? 1 : p) - at);
    return Math.max(0, 1 - d / (opts.width || .16));
  }

  /* Resolve an item's narration cue (0..1) from, in order: item.cueAt,
     opts.cues as parallel array, opts.cues as {word|id|label: at} map,
     opts.cues/opts.words as [{word, at|cueAt}] matched on item.word
     (falling back to id/label). Returns null when uncued. */
  function resolveCue(item, i, opts = {}) {
    if (!item) return null;
    if (item.cueAt != null) return clamp(item.cueAt);
    const cues = opts.cues || opts.words;
    if (!cues) return null;
    if (Array.isArray(cues)) {
      const direct = cues[i];
      if (typeof direct === 'number') return clamp(direct);
      const key = String(item.word || item.id || item.label || '').toLowerCase();
      if (key) for (const c of cues) {
        if (c && String(c.word || c.id || c.label || '').toLowerCase() === key) {
          const at = c.at == null ? c.cueAt : c.at;
          if (at != null) return clamp(at);
        }
      }
      return null;
    }
    for (const key of [item.word, item.id, item.label]) {
      if (key != null && cues[key] != null) return clamp(cues[key]);
    }
    return null;
  }
  function rng(seed) {
    let state = (seed >>> 0) || 1;
    return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
  }
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* Caption-safe stage: title band on top, note band above the subtitle
     zone, drawing stage in between. Works for 9:16 and 16:9. */
  function stage(w, h) {
    const vertical = h > w, u = Math.min(w, h);
    // Reserve the right-hand action rail and the subtitle band in portrait.
    const left = w * .075, right = vertical ? w * .86 : w * .93;
    return {
      w, h, u, vertical,
      mx: left, mw: right - left,
      titleY: h * (vertical ? .16 : .11),
      x: left, y: h * (vertical ? .225 : .21),
      width: right - left, height: h * (vertical ? .365 : .49),
      noteY: h * (vertical ? .64 : .775),
    };
  }
  function wrap(ctx, text, maxWidth, maxLines = 3) {
    const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    const lines = []; let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines.slice(0, maxLines);
  }
  function title(ctx, st, text, color, opts = {}) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.textAlign = opts.align || 'left';
    ctx.font = `${opts.weight || 800} ${st.u * (opts.size || .058)}px ${opts.font || 'sans-serif'}`;
    const x = opts.align === 'center' ? st.mx + st.mw / 2 : st.mx;
    wrap(ctx, text, st.mw, 2).forEach((line, i) =>
      ctx.fillText(line, x, st.titleY + i * st.u * .068, st.mw));
    ctx.restore();
  }
  function note(ctx, st, text, color, opts = {}) {
    if (!text) return;
    ctx.save();
    ctx.fillStyle = color;
    ctx.textAlign = opts.align || 'left';
    ctx.font = `${opts.weight || 600} ${st.u * (opts.size || .03)}px ${opts.font || 'sans-serif'}`;
    const x = opts.align === 'center' ? st.mx + st.mw / 2 : st.mx;
    wrap(ctx, text, st.mw, 2).forEach((line, i) =>
      ctx.fillText(line, x, st.noteY + i * st.u * .04, st.mw));
    ctx.restore();
  }
  function rounded(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function grain(ctx, w, h, amount, seed = 7, color = '0,0,0') {
    const rand = rng(seed), count = Math.floor(w * h / 900 * amount);
    ctx.save();
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = `rgba(${color},${.04 + rand() * .1})`;
      ctx.fillRect(rand() * w, rand() * h, 1.6, 1.6);
    }
    ctx.restore();
  }
  function halftone(ctx, x, y, w, h, color, spacing, radiusAt) {
    ctx.save(); ctx.fillStyle = color;
    for (let row = 0, yy = y; yy < y + h; yy += spacing, row++) {
      for (let xx = x + (row % 2) * spacing / 2; xx < x + w; xx += spacing) {
        const r = radiusAt ? radiusAt((xx - x) / w, (yy - y) / h) : spacing * .28;
        if (r > .4) { ctx.beginPath(); ctx.arc(xx, yy, r, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    ctx.restore();
  }
  function vignette(ctx, w, h, strength = .45) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .42, w / 2, h / 2, Math.max(w, h) * .78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${strength})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  function scanlines(ctx, w, h, alpha = .12, step = 4) {
    ctx.save(); ctx.fillStyle = `rgba(0,0,0,${alpha})`;
    for (let y = 0; y < h; y += step) ctx.fillRect(0, y, w, 1);
    ctx.restore();
  }

  /* ---- pictorial elements ------------------------------------------- */
  function poly(ctx, pts) {
    ctx.beginPath();
    pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.closePath();
  }
  const ELEMENTS = {
    person(ctx, s) { // s = half-size; origin at center, feet at +s, crown at -s
      /* Anatomical pictogram proportions (height = 2s): head diameter .44s
         (~4.5 heads tall, readable at icon size), shoulders .62s wide,
         waist .38s, arms hang to mid-thigh with an elbow bend, legs split
         at the hip with knee and ankle joints and feet pointing out. */
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = ctx.fillStyle;
      // legs: hip -> knee -> ankle, then foot
      ctx.lineWidth = s * .17;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * s * .12, s * .14);
        ctx.lineTo(dir * s * .15, s * .54);
        ctx.lineTo(dir * s * .16, s * .9);
        ctx.stroke();
        ctx.lineWidth = s * .12;
        ctx.beginPath();
        ctx.moveTo(dir * s * .16, s * .94);
        ctx.lineTo(dir * s * .3, s * .96);
        ctx.stroke();
        ctx.lineWidth = s * .17;
      }
      // arms: shoulder -> elbow -> hand (hands end at mid-thigh)
      ctx.lineWidth = s * .14;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * s * .27, -s * .4);
        ctx.lineTo(dir * s * .41, -s * .04);
        ctx.lineTo(dir * s * .37, s * .3);
        ctx.stroke();
      }
      // torso: shoulders taper to waist, hips block joins legs
      poly(ctx, [[-s * .31, -s * .46], [s * .31, -s * .46], [s * .2, s * .1],
                 [s * .21, s * .24], [-s * .21, s * .24], [-s * .2, s * .1]]);
      ctx.fill();
      // neck + head
      ctx.fillRect(-s * .075, -s * .6, s * .15, s * .2);
      ctx.beginPath(); ctx.arc(0, -s * .77, s * .22, 0, Math.PI * 2); ctx.fill();
    },
    crowd(ctx, s) {
      for (const [dx, dy, k] of [[-.58, .22, .78], [0, -.02, 1], [.58, .22, .78]]) {
        ctx.save(); ctx.translate(dx * s, dy * s); ctx.scale(k, k);
        ELEMENTS.person(ctx, s * .7); ctx.restore();
      }
    },
    building(ctx, s) {
      ctx.fillRect(-s * .62, -s, s * 1.24, s * 2);
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++)
        if ((r * 3 + c) % 3) ctx.fillRect(-s * .44 + c * s * .34, -s * .78 + r * s * .44, s * .2, s * .26);
      ctx.restore();
    },
    house(ctx, s) {
      poly(ctx, [[-s * .85, -s * .15], [0, -s * .9], [s * .85, -s * .15]]); ctx.fill();
      ctx.fillRect(-s * .62, -s * .15, s * 1.24, s * 1.05);
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.fillRect(-s * .16, s * .25, s * .32, s * .65);
      ctx.fillRect(-s * .48, s * .05, s * .24, s * .24); ctx.fillRect(s * .24, s * .05, s * .24, s * .24);
      ctx.restore();
    },
    factory(ctx, s) {
      ctx.fillRect(-s * .9, -s * .05, s * 1.8, s * .95);
      poly(ctx, [[-s * .9, -s * .05], [-s * .45, -s * .5], [-s * .45, -s * .05]]); ctx.fill();
      poly(ctx, [[-s * .3, -s * .05], [s * .15, -s * .5], [s * .15, -s * .05]]); ctx.fill();
      ctx.fillRect(s * .42, -s * .95, s * .3, s * .9);
      ctx.beginPath(); ctx.arc(s * .6, -s * .98, s * .15, 0, Math.PI * 2); ctx.fill();
    },
    tree(ctx, s) {
      ctx.fillRect(-s * .09, -s * .1, s * .18, s * 1.1);
      for (const [dx, dy, r] of [[0, -s * .45, s * .55], [-s * .42, -s * .05, s * .4], [s * .42, -s * .05, s * .4]]) {
        ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
      }
    },
    mountain(ctx, s) {
      poly(ctx, [[-s, s * .85], [-s * .25, -s * .75], [s * .18, s * .05], [s * .45, -s * .42], [s, s * .85]]); ctx.fill();
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.9)';
      poly(ctx, [[-s * .25, -s * .75], [-s * .1, -s * .42], [-s * .22, -s * .5], [-s * .34, -s * .36], [-s * .42, -s * .48]]); ctx.fill();
      ctx.restore();
    },
    sun(ctx, s) {
      ctx.beginPath(); ctx.arc(0, 0, s * .48, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = s * .13; ctx.strokeStyle = ctx.fillStyle; ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * .66, Math.sin(a) * s * .66);
        ctx.lineTo(Math.cos(a) * s * .95, Math.sin(a) * s * .95); ctx.stroke();
      }
    },
    moon(ctx, s) {
      ctx.beginPath(); ctx.arc(0, 0, s * .8, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(s * .42, -s * .22, s * .68, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    },
    cloud(ctx, s) {
      for (const [dx, dy, r] of [[-s * .45, s * .18, s * .42], [0, -s * .12, s * .55], [s * .48, s * .18, s * .4]]) {
        ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillRect(-s * .82, s * .1, s * 1.64, s * .45);
    },
    wave(ctx, s) { // cresting wave curling right, scalloped base
      ctx.beginPath();
      ctx.moveTo(-s, s * .8);
      ctx.quadraticCurveTo(-s * .95, -s * .1, -s * .35, -s * .55);
      ctx.quadraticCurveTo(s * .35, -s * 1.0, s * .78, -s * .42);
      ctx.quadraticCurveTo(s * 1.02, -s * .05, s * .62, s * .12);
      ctx.quadraticCurveTo(s * .3, s * .26, s * .34, -s * .08);
      ctx.quadraticCurveTo(s * .1, s * .3, -s * .18, s * .42);
      ctx.quadraticCurveTo(-s * .45, s * .66, -s * .62, s * .8);
      ctx.closePath(); ctx.fill();
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.75)'; // foam lip
      ctx.beginPath(); ctx.arc(s * .66, -s * .3, s * .13, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * .44, -s * .52, s * .1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    },
    boat(ctx, s) {
      poly(ctx, [[-s * .9, s * .35], [s * .9, s * .35], [s * .58, s * .85], [-s * .58, s * .85]]); ctx.fill();
      ctx.fillRect(-s * .05, -s * .95, s * .1, s * 1.3);
      poly(ctx, [[s * .04, -s * .88], [s * .04, s * .34], [s * .72, s * .34]]); ctx.fill();
      poly(ctx, [[-s * .04, -s * .68], [-s * .04, s * .34], [-s * .62, s * .34]]); ctx.fill();
    },
    car(ctx, s) {
      poly(ctx, [[-s * .95, s * .45], [-s * .88, s * .05], [-s * .4, -s * .02], [-s * .18, -s * .45],
                 [s * .38, -s * .45], [s * .62, -s * .02], [s * .92, s * .08], [s * .95, s * .45]]); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(-s * .55, s * .48, s * .24, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * .58, s * .48, s * .24, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-s * .12, -s * .38, s * .42, s * .3); ctx.restore();
      ctx.beginPath(); ctx.arc(-s * .55, s * .48, s * .13, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * .58, s * .48, s * .13, 0, Math.PI * 2); ctx.fill();
    },
    plane(ctx, s) { // side profile: fuselage, nose right, tail fin, swept wing
      ctx.beginPath(); // fuselage
      ctx.moveTo(-s * .92, s * .18);
      ctx.quadraticCurveTo(-s * .95, -s * .12, -s * .6, -s * .16);
      ctx.lineTo(s * .45, -s * .2);
      ctx.quadraticCurveTo(s * .98, -s * .14, s, s * .08);
      ctx.quadraticCurveTo(s * .9, s * .3, s * .4, s * .32);
      ctx.lineTo(-s * .55, s * .34);
      ctx.quadraticCurveTo(-s * .9, s * .34, -s * .92, s * .18);
      ctx.fill();
      poly(ctx, [[-s * .92, -s * .05], [-s * .98, -s * .72], [-s * .68, -s * .7], [-s * .5, -s * .14]]); ctx.fill(); // tail fin
      poly(ctx, [[-s * .05, s * .28], [s * .32, s * .3], [s * .02, s * .88], [-s * .34, s * .86]]); ctx.fill(); // wing
      poly(ctx, [[-s * .88, s * .3], [-s * .6, s * .32], [-s * .72, s * .62], [-s * .98, s * .58]]); ctx.fill(); // tailplane
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.28)'; // window band
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.arc(-s * .34 + i * s * .22, -s * .02, s * .055, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    },
    rocket(ctx, s) {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.quadraticCurveTo(s * .55, -s * .35, s * .45, s * .45);
      ctx.lineTo(-s * .45, s * .45);
      ctx.quadraticCurveTo(-s * .55, -s * .35, 0, -s); ctx.fill();
      poly(ctx, [[-s * .45, s * .1], [-s * .85, s * .8], [-s * .4, s * .72]]); ctx.fill();
      poly(ctx, [[s * .45, s * .1], [s * .85, s * .8], [s * .4, s * .72]]); ctx.fill();
      poly(ctx, [[-s * .22, s * .36], [0, s * 1.05], [s * .22, s * .36]]); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(0, -s * .25, s * .2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    },
    gear(ctx, s) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, wdt = .21;
        for (const [ang, r] of [[a - wdt, s * .72], [a - wdt * .55, s], [a + wdt * .55, s], [a + wdt, s * .72]]) {
          const px = Math.cos(ang) * r, py = Math.sin(ang) * r;
          (i === 0 && ang === a - wdt) ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
      }
      ctx.closePath(); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(0, 0, s * .34, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    },
    bulb(ctx, s) {
      ctx.beginPath(); ctx.arc(0, -s * .18, s * .58, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-s * .22, s * .34, s * .44, s * .2);
      ctx.fillRect(-s * .22, s * .58, s * .44, s * .18);
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(0, -s * .18, s * .3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    },
    book(ctx, s) {
      poly(ctx, [[0, -s * .62], [-s * .92, -s * .9], [-s * .92, s * .92], [0, s * .66]]); ctx.fill(); // cover
      poly(ctx, [[0, -s * .62], [s * .92, -s * .9], [s * .92, s * .92], [0, s * .66]]); ctx.fill();
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.82)'; // pages
      poly(ctx, [[0, -s * .56], [-s * .8, -s * .8], [-s * .8, s * .78], [0, s * .54]]); ctx.fill();
      poly(ctx, [[0, -s * .56], [s * .8, -s * .8], [s * .8, s * .78], [0, s * .54]]); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.3)'; // text lines + spine
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(-s * .66, -s * .48 + i * s * .3, s * .48, s * .09);
        ctx.fillRect(s * .18, -s * .48 + i * s * .3, s * .48, s * .09);
      }
      ctx.fillRect(-s * .035, -s * .6, s * .07, s * 1.28);
      ctx.restore();
    },
    document(ctx, s) {
      ctx.fillRect(-s * .62, -s * .92, s * 1.24, s * 1.84);
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 5; i++) ctx.fillRect(-s * .42, -s * .55 + i * s * .3, s * (.84 - (i % 2) * .25), s * .11);
      ctx.restore();
    },
    chart(ctx, s) {
      const bars = [.45, .75, .55, 1];
      bars.forEach((v, i) => ctx.fillRect(-s * .85 + i * s * .46, s * .85 - v * s * 1.5, s * .32, v * s * 1.5));
      ctx.fillRect(-s * .95, s * .85, s * 1.9, s * .09);
    },
    arrow(ctx, s) {
      poly(ctx, [[-s * .95, -s * .28], [s * .25, -s * .28], [s * .25, -s * .68], [s, 0],
                 [s * .25, s * .68], [s * .25, s * .28], [-s * .95, s * .28]]); ctx.fill();
    },
    star(ctx, s) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * .45 : s;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    },
    heart(ctx, s) {
      ctx.beginPath();
      ctx.moveTo(0, s * .85);
      ctx.bezierCurveTo(-s * 1.15, s * .05, -s * .72, -s * .95, 0, -s * .35);
      ctx.bezierCurveTo(s * .72, -s * .95, s * 1.15, s * .05, 0, s * .85);
      ctx.fill();
    },
    pin(ctx, s) {
      ctx.beginPath(); ctx.arc(0, -s * .3, s * .58, 0, Math.PI * 2); ctx.fill();
      poly(ctx, [[-s * .42, s * .05], [s * .42, s * .05], [0, s]]); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(0, -s * .3, s * .26, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    },
    magnifier(ctx, s) {
      ctx.lineWidth = s * .2; ctx.strokeStyle = ctx.fillStyle;
      ctx.beginPath(); ctx.arc(-s * .18, -s * .22, s * .58, 0, Math.PI * 2); ctx.stroke();
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s * .28, s * .3); ctx.lineTo(s * .85, s * .9); ctx.stroke();
    },
    key(ctx, s) {
      ctx.lineWidth = s * .2; ctx.strokeStyle = ctx.fillStyle;
      ctx.beginPath(); ctx.arc(-s * .5, 0, s * .42, 0, Math.PI * 2); ctx.stroke();
      ctx.fillRect(-s * .12, -s * .1, s * 1.05, s * .2);
      ctx.fillRect(s * .55, s * .08, s * .18, s * .42);
      ctx.fillRect(s * .85, s * .08, s * .18, s * .3);
    },
    lock(ctx, s) {
      ctx.lineWidth = s * .18; ctx.strokeStyle = ctx.fillStyle;
      ctx.beginPath(); ctx.arc(0, -s * .28, s * .42, Math.PI, 0); ctx.stroke();
      rounded(ctx, -s * .62, -s * .28, s * 1.24, s * 1.1, s * .16); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(0, s * .22, s * .16, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-s * .07, s * .22, s * .14, s * .34); ctx.restore();
    },
    clock(ctx, s) {
      ctx.beginPath(); ctx.arc(0, 0, s * .92, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(0, 0, s * .74, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.lineWidth = s * .13; ctx.strokeStyle = ctx.fillStyle; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * .52); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * .4, s * .18); ctx.stroke();
    },
    phone(ctx, s) {
      rounded(ctx, -s * .48, -s * .95, s * .96, s * 1.9, s * .18); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.fillRect(-s * .36, -s * .68, s * .72, s * 1.28);
      ctx.beginPath(); ctx.arc(0, s * .78, s * .09, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    },
    screen(ctx, s) {
      rounded(ctx, -s * .95, -s * .72, s * 1.9, s * 1.25, s * .1); ctx.fill();
      poly(ctx, [[-s * .12, s * .53], [s * .12, s * .53], [s * .3, s * .88], [-s * .3, s * .88]]); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.fillRect(-s * .8, -s * .56, s * 1.6, s * .93); ctx.restore();
    },
    trophy(ctx, s) {
      ctx.beginPath();
      ctx.moveTo(-s * .55, -s * .9); ctx.lineTo(s * .55, -s * .9);
      ctx.quadraticCurveTo(s * .55, s * .05, 0, s * .18);
      ctx.quadraticCurveTo(-s * .55, s * .05, -s * .55, -s * .9); ctx.fill();
      ctx.lineWidth = s * .13; ctx.strokeStyle = ctx.fillStyle;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * s * .48, -s * .8);
        ctx.quadraticCurveTo(dir * s * 1.02, -s * .72, dir * s * .94, -s * .3);
        ctx.quadraticCurveTo(dir * s * .86, s * .08, dir * s * .34, s * .02);
        ctx.stroke();
      }
      ctx.fillRect(-s * .11, s * .15, s * .22, s * .42);
      ctx.fillRect(-s * .45, s * .57, s * .9, s * .2);
    },
    flag(ctx, s) {
      ctx.fillRect(-s * .78, -s, s * .12, s * 2);
      ctx.beginPath();
      ctx.moveTo(-s * .66, -s * .98);
      ctx.quadraticCurveTo(0, -s * 1.02, s * .85, -s * .8);
      ctx.quadraticCurveTo(0, -s * .48, -s * .66, -s * .3);
      ctx.closePath(); ctx.fill();
    },
    bridge(ctx, s) {
      ctx.fillRect(-s, s * .28, s * 2, s * .18);
      ctx.fillRect(-s * .62, -s * .75, s * .16, s * 1.2);
      ctx.fillRect(s * .46, -s * .75, s * .16, s * 1.2);
      ctx.lineWidth = s * .07; ctx.strokeStyle = ctx.fillStyle;
      ctx.beginPath(); ctx.moveTo(-s, s * .28);
      ctx.quadraticCurveTo(-s * .54, -s * .72, 0, s * .1);
      ctx.quadraticCurveTo(s * .54, -s * .72, s, s * .28); ctx.stroke();
      for (let i = -3; i <= 3; i++) {
        const x = i * s * .26, tt = Math.abs(x) / s;
        const cableY = ((1 - tt) * (1 - tt) * .1 + 2 * (1 - tt) * tt * -.72 + tt * tt * .28) * s;
        ctx.beginPath(); ctx.moveTo(x, cableY - s * .03);
        ctx.lineTo(x, s * .3); ctx.stroke();
      }
      ctx.fillRect(-s * .95, s * .62, s * .5, s * .38); ctx.fillRect(s * .45, s * .62, s * .5, s * .38);
    },
    leaf(ctx, s) {
      ctx.beginPath();
      ctx.moveTo(-s * .7, s * .85);
      ctx.quadraticCurveTo(-s * .85, -s * .55, s * .8, -s * .9);
      ctx.quadraticCurveTo(s * .75, s * .65, -s * .7, s * .85); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = s * .07; ctx.strokeStyle = '#000';
      ctx.beginPath(); ctx.moveTo(-s * .62, s * .78);
      ctx.quadraticCurveTo(0, 0, s * .68, -s * .78); ctx.stroke(); ctx.restore();
    },
    drop(ctx, s) {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * .72, -s * .05, s * .62, s * .85, 0, s * .88);
      ctx.bezierCurveTo(-s * .62, s * .85, -s * .72, -s * .05, 0, -s); ctx.fill();
    },
    bolt(ctx, s) {
      poly(ctx, [[s * .18, -s], [-s * .55, s * .22], [-s * .05, s * .22], [-s * .25, s],
                 [s * .62, -s * .3], [s * .08, -s * .3]]); ctx.fill();
    },
    shield(ctx, s) {
      ctx.beginPath();
      ctx.moveTo(0, -s * .95);
      ctx.quadraticCurveTo(s * .8, -s * .7, s * .8, -s * .1);
      ctx.quadraticCurveTo(s * .8, s * .65, 0, s);
      ctx.quadraticCurveTo(-s * .8, s * .65, -s * .8, -s * .1);
      ctx.quadraticCurveTo(-s * .8, -s * .7, 0, -s * .95); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = s * .16; ctx.strokeStyle = '#000'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-s * .38, -s * .02); ctx.lineTo(-s * .08, s * .32); ctx.lineTo(s * .44, -s * .34); ctx.stroke();
      ctx.restore();
    },
    target(ctx, s) {
      for (const r of [.95, .66, .38]) {
        ctx.beginPath(); ctx.arc(0, 0, s * r, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath(); ctx.arc(0, 0, s * (r - .17), 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      ctx.beginPath(); ctx.arc(0, 0, s * .16, 0, Math.PI * 2); ctx.fill();
    },
    speech(ctx, s) {
      rounded(ctx, -s * .92, -s * .78, s * 1.84, s * 1.25, s * .3); ctx.fill();
      poly(ctx, [[-s * .45, s * .42], [-s * .55, s * .95], [s * .05, s * .45]]); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      for (const dx of [-.45, 0, .45]) {
        ctx.beginPath(); ctx.arc(dx * s, -s * .16, s * .13, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    },
    music(ctx, s) {
      ctx.beginPath(); ctx.ellipse(-s * .42, s * .62, s * .34, s * .26, -.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(s * .52, s * .45, s * .34, s * .26, -.35, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-s * .14, -s * .75, s * .13, s * 1.38);
      ctx.fillRect(s * .78, -s * .92, s * .13, s * 1.38);
      poly(ctx, [[-s * .14, -s * .75], [s * .91, -s * .92], [s * .91, -s * .5], [-s * .14, -s * .33]]); ctx.fill();
    },
    camera(ctx, s) {
      rounded(ctx, -s * .95, -s * .5, s * 1.9, s * 1.25, s * .16); ctx.fill();
      ctx.fillRect(-s * .3, -s * .78, s * .6, s * .3);
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(0, s * .12, s * .42, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(0, s * .12, s * .24, 0, Math.PI * 2); ctx.fill();
    },
    satellite(ctx, s) {
      ctx.save(); ctx.rotate(-.55);
      ctx.fillRect(-s * .98, -s * .045, s * 1.96, s * .09); // boom
      ctx.fillRect(-s * 1.02, -s * .34, s * .58, s * .68); // left panel
      ctx.fillRect(s * .44, -s * .34, s * .58, s * .68); // right panel
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.25)'; // panel cell lines
      for (const px of [-1.02, .44]) for (let i = 1; i < 3; i++)
        ctx.fillRect(px * s + i * s * .19, -s * .34, s * .035, s * .68);
      ctx.restore();
      ctx.fillRect(-s * .27, -s * .44, s * .54, s * .88); // bus
      ctx.beginPath(); ctx.arc(0, s * .52, s * .17, 0, Math.PI); ctx.fill(); // dish
      ctx.restore();
      ctx.lineWidth = s * .08; ctx.strokeStyle = ctx.fillStyle; ctx.lineCap = 'round';
      for (const r of [.34, .56]) {
        ctx.beginPath(); ctx.arc(s * .3, s * .42, s * r, Math.PI * .12, Math.PI * .62); ctx.stroke();
      }
    },
    flask(ctx, s) {
      ctx.fillRect(-s * .2, -s * .95, s * .4, s * .16);
      poly(ctx, [[-s * .14, -s * .8], [s * .14, -s * .8], [s * .72, s * .8], [-s * .72, s * .8]]); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      poly(ctx, [[-s * .42, s * .28], [s * .42, s * .28], [s * .58, s * .66], [-s * .58, s * .66]]); ctx.fill();
      ctx.beginPath(); ctx.arc(-s * .18, s * .05, s * .1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * .22, -s * .18, s * .07, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    },
    atom(ctx, s) {
      ctx.lineWidth = s * .09; ctx.strokeStyle = ctx.fillStyle;
      for (const a of [0, Math.PI / 3, -Math.PI / 3]) {
        ctx.save(); ctx.rotate(a);
        ctx.beginPath(); ctx.ellipse(0, 0, s * .95, s * .38, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath(); ctx.arc(0, 0, s * .2, 0, Math.PI * 2); ctx.fill();
    },
    fish(ctx, s) {
      ctx.beginPath();
      ctx.moveTo(-s * .95, 0);
      ctx.quadraticCurveTo(-s * .2, -s * .68, s * .55, 0);
      ctx.quadraticCurveTo(-s * .2, s * .68, -s * .95, 0); ctx.fill();
      poly(ctx, [[s * .5, 0], [s, -s * .55], [s, s * .55]]); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(-s * .58, -s * .12, s * .1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    },
    bird(ctx, s) {
      ctx.beginPath();
      ctx.ellipse(-s * .08, s * .18, s * .68, s * .46, -.25, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * .55, -s * .38, s * .32, 0, Math.PI * 2); ctx.fill();
      poly(ctx, [[s * .82, -s * .42], [s * 1.15, -s * .28], [s * .8, -s * .16]]); ctx.fill();
      poly(ctx, [[-s * .5, s * .22], [-s * 1.05, s * .72], [-s * .32, s * .6]]); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(s * .62, -s * .46, s * .07, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath(); ctx.ellipse(-s * .16, s * .18, s * .3, s * .13, -.4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    },
    train(ctx, s) {
      rounded(ctx, -s * .95, -s * .55, s * 1.9, s * .95, s * .18); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 4; i++) ctx.fillRect(-s * .78 + i * s * .44, -s * .36, s * .32, s * .42);
      ctx.restore();
      ctx.beginPath(); ctx.arc(-s * .58, s * .62, s * .2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * .58, s * .62, s * .2, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-s, s * .82, s * 2, s * .09);
    },
    island(ctx, s) {
      poly(ctx, [[-s, s * .55], [-s * .45, s * .1], [s * .45, s * .1], [s, s * .55],
                 [s * .55, s * .95], [-s * .55, s * .95]]); ctx.fill();
      ctx.save(); ctx.translate(s * .18, -s * .32); ctx.scale(.72, .72); ELEMENTS.tree(ctx, s); ctx.restore();
    },
    volcano(ctx, s) {
      poly(ctx, [[-s, s * .9], [-s * .28, -s * .55], [s * .28, -s * .55], [s, s * .9]]); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      poly(ctx, [[-s * .12, -s * .55], [s * .05, s * .1], [-s * .05, s * .55], [s * .14, -s * .55]]); ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(-s * .08, -s * .7, s * .21, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * .24, -s * .9, s * .16, 0, Math.PI * 2); ctx.fill();
    },
    flame(ctx, s) {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * .75, -s * .25, s * .85, s * .45, s * .35, s * .85);
      ctx.quadraticCurveTo(0, s * 1.05, -s * .35, s * .85);
      ctx.bezierCurveTo(-s * .85, s * .4, -s * .4, -s * .2, 0, -s); ctx.fill();
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath();
      ctx.moveTo(0, -s * .15);
      ctx.bezierCurveTo(s * .4, s * .25, s * .35, s * .7, 0, s * .82);
      ctx.bezierCurveTo(-s * .35, s * .7, -s * .4, s * .25, 0, -s * .15); ctx.fill(); ctx.restore();
    },
    eye(ctx, s) {
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.quadraticCurveTo(0, -s * .95, s, 0);
      ctx.quadraticCurveTo(0, s * .95, -s, 0); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(0, 0, s * .42, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, s * .2, 0, Math.PI * 2); ctx.fill();
    },
    check(ctx, s) {
      ctx.lineWidth = s * .34; ctx.strokeStyle = ctx.fillStyle;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-s * .8, s * .02); ctx.lineTo(-s * .22, s * .62); ctx.lineTo(s * .85, -s * .68); ctx.stroke();
    },
    cross(ctx, s) {
      ctx.lineWidth = s * .32; ctx.strokeStyle = ctx.fillStyle; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-s * .65, -s * .65); ctx.lineTo(s * .65, s * .65); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * .65, -s * .65); ctx.lineTo(-s * .65, s * .65); ctx.stroke();
    },
    question(ctx, s) {
      ctx.lineWidth = s * .3; ctx.strokeStyle = ctx.fillStyle; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, -s * .42, s * .48, Math.PI * .95, Math.PI * 2.15); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * .42, -s * .28); ctx.quadraticCurveTo(s * .4, s * .18, 0, s * .3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, s * .3); ctx.lineTo(0, s * .52); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, s * .85, s * .16, 0, Math.PI * 2); ctx.fill();
    },
    flower(ctx, s) {
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * s * .48, Math.sin(a) * s * .48 - s * .15, s * .34, s * .2, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(0, -s * .15, s * .2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.fillRect(-s * .06, s * .02, s * .12, s * .98);
    },
    castle(ctx, s) {
      ctx.fillRect(-s * .85, -s * .35, s * .42, s * 1.3);
      ctx.fillRect(s * .43, -s * .35, s * .42, s * 1.3);
      ctx.fillRect(-s * .45, -s * .05, s * .9, s);
      for (const x of [-.85, -.67, -.49, .43, .61, .79]) ctx.fillRect(x * s, -s * .58, s * .16, s * .26);
      poly(ctx, [[-s * .92, -s * .55], [-s * .64, -s * 1.02], [-s * .36, -s * .55]]); ctx.fill();
      poly(ctx, [[s * .36, -s * .55], [s * .64, -s * 1.02], [s * .92, -s * .55]]); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(0, s * .95, s * .24, Math.PI, 0); ctx.fill();
      ctx.fillRect(-s * .24, s * .7, s * .48, s * .3); ctx.restore();
    },
    planet(ctx, s) {
      ctx.lineWidth = s * .13; ctx.strokeStyle = ctx.fillStyle;
      ctx.beginPath(); ctx.ellipse(0, s * .1, s * 1.0, s * .3, -.32, Math.PI, Math.PI * 2); ctx.stroke(); // ring behind
      ctx.beginPath(); ctx.arc(0, 0, s * .62, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.2)';
      ctx.beginPath(); ctx.arc(-s * .2, -s * .18, s * .14, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * .24, s * .22, s * .1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.ellipse(0, s * .1, s * 1.0, s * .3, -.32, 0, Math.PI); ctx.stroke(); // ring in front
    },
    door(ctx, s) {
      ctx.fillRect(-s * .52, -s * .95, s * 1.04, s * 1.9);
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.fillRect(-s * .36, -s * .78, s * .72, s * .62);
      ctx.fillRect(-s * .36, s * .02, s * .72, s * .74); ctx.restore();
      ctx.beginPath(); ctx.arc(s * .3, 0, s * .09, 0, Math.PI * 2); ctx.fill();
    },
    chair(ctx, s) { // front view: posts, two back slats, seat, legs + stretcher
      ctx.fillRect(-s * .58, -s * .98, s * .15, s * 1.06);
      ctx.fillRect(s * .43, -s * .98, s * .15, s * 1.06);
      ctx.fillRect(-s * .58, -s * .98, s * 1.16, s * .2);
      ctx.fillRect(-s * .58, -s * .52, s * 1.16, s * .17);
      ctx.fillRect(-s * .68, s * .06, s * 1.36, s * .17); // seat
      ctx.fillRect(-s * .58, s * .23, s * .15, s * .73);
      ctx.fillRect(s * .43, s * .23, s * .15, s * .73);
      ctx.fillRect(-s * .58, s * .66, s * 1.16, s * .1); // stretcher
    },
    truck(ctx, s) {
      ctx.fillRect(-s * 1.0, -s * .62, s * 1.15, s * .95);
      poly(ctx, [[s * .12, s * .33], [s * .12, -s * .3], [s * .62, -s * .3], [s * .98, s * .08], [s * .98, s * .33]]); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.fillRect(s * .32, -s * .18, s * .3, s * .3); ctx.restore();
      for (const x of [-.62, .62]) { ctx.beginPath(); ctx.arc(x * s, s * .48, s * .24, 0, Math.PI * 2); ctx.fill(); }
    },
    circle(ctx, s) { ctx.beginPath(); ctx.arc(0, 0, s * .9, 0, Math.PI * 2); ctx.fill(); },
    ring(ctx, s) {
      ctx.lineWidth = s * .3; ctx.strokeStyle = ctx.fillStyle;
      ctx.beginPath(); ctx.arc(0, 0, s * .72, 0, Math.PI * 2); ctx.stroke();
    },
    square(ctx, s) { ctx.fillRect(-s * .82, -s * .82, s * 1.64, s * 1.64); },
    triangle(ctx, s) { poly(ctx, [[0, -s * .92], [s * .9, s * .78], [-s * .9, s * .78]]); ctx.fill(); },
  };
  const KINDS = Object.keys(ELEMENTS);

  /* Draw one authored element. opts: {alpha, scale, rotate, outline, outlineWidth}
     Outline mode strokes the silhouette by drawing it offset in outline color
     on a scratch pass is expensive; instead adapters that need ink outlines
     draw the element twice: outline color slightly larger behind. */
  let scratch = null;
  function element(ctx, kind, x, y, size, color, opts = {}) {
    const draw = ELEMENTS[kind] || ELEMENTS.circle;
    /* Render offscreen so destination-out cutouts (windows, eyes, holes)
       stay transparent inside the element instead of erasing the scene. */
    const pad = size * .22, box = Math.ceil(size + pad * 2);
    if (!scratch) scratch = document.createElement('canvas');
    if (scratch.width < box || scratch.height < box) { scratch.width = box; scratch.height = box; }
    const sctx = scratch.getContext('2d');
    sctx.clearRect(0, 0, scratch.width, scratch.height);
    sctx.save();
    sctx.translate(box / 2, box / 2);
    if (opts.outline) {
      sctx.save();
      const grow = 1 + (opts.outlineWidth || .09);
      sctx.scale(grow, grow);
      sctx.fillStyle = opts.outline; sctx.strokeStyle = opts.outline;
      draw(sctx, size / 2);
      sctx.restore();
    }
    sctx.fillStyle = color; sctx.strokeStyle = color;
    draw(sctx, size / 2);
    sctx.restore();
    ctx.save();
    ctx.translate(x, y);
    if (opts.rotate) ctx.rotate(opts.rotate);
    const scale = (opts.scale == null ? 1 : opts.scale);
    ctx.scale(scale, scale);
    ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
    ctx.drawImage(scratch, 0, 0, box, box, -box / 2, -box / 2, box, box);
    ctx.restore();
  }
  function elementLabel(ctx, x, y, text, color, u, halo) {
    if (!text) return;
    ctx.save();
    ctx.fillStyle = color; ctx.textAlign = 'center';
    let size = u * .026;
    ctx.font = `700 ${size}px sans-serif`;
    const width = ctx.measureText(text).width;
    if (width > u * .42) { size *= (u * .42) / width; ctx.font = `700 ${size}px sans-serif`; }
    if (halo) { // keep labels readable over busy backgrounds
      ctx.lineWidth = Math.max(2, size * .32);
      ctx.strokeStyle = halo; ctx.lineJoin = 'round';
      ctx.strokeText(text, x, y);
    }
    ctx.fillText(text, x, y);
    ctx.restore();
  }
  /* Layout safeguard: authored placements sometimes stack elements on top
     of each other. Gently separate overlapping items (deterministic
     relaxation, capped displacement) and clamp them inside the stage so
     labels and focal elements stay distinguishable. Styles where overlap
     is the point (collage, specimen) pass opts.allowOverlap. */
  function separate(items, st, base) {
    const placed = items.map(item => ({
      item,
      x: st.x + item.at[0] / 100 * st.width,
      y: st.y + item.at[1] / 100 * st.height,
      r: base * (item.size || 26) / 100 * .5,
    }));
    for (let iter = 0; iter < 24; iter++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const a = placed[i], b = placed[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || .001;
          const min = (a.r + b.r) * 1.15 + st.u * .02;
          if (dist < min) {
            const push = Math.min((min - dist) / 2, base * .06);
            const ux = dx || dy ? dx / dist : 1, uy = dy / dist;
            a.x -= ux * push; a.y -= uy * push;
            b.x += ux * push; b.y += uy * push;
            moved = true;
          }
        }
      }
      for (const p of placed) {
        const pad = p.r * 1.23 + st.u * .01;
        p.x = Math.max(st.x + pad, Math.min(st.x + st.width - pad, p.x));
        p.y = Math.max(st.y + pad, Math.min(st.y + st.height - pad, p.y));
      }
      if (!moved) break;
    }
    return placed;
  }
  /* Place authored elements inside the stage, revealing as the
     narration reaches them and idling (never freezing) afterwards.
     item: {kind, at:[x,y] 0-100, size: percent of stage min dimension,
            tone, label, cueAt?, word?}. palette maps tone -> color.
     Timing — preferred call:
       elements(ctx, st, items, palette, p, { seconds: t, cues })
     where p = beat progress 0..1, t = visual seconds. Also accepted:
       elements(..., t, { progress: p, cues })   (seconds in arg 5)
       elements(..., t, { duration: secs })      (legacy: p = t/duration,
                                                  default duration 6s)
     Reveals spread to opts.end (default .85 of the beat) unless an item
     carries a narration cue (cueAt / word + opts.cues), in which case it
     appears when that word is spoken. After revealing, every element
     keeps a deterministic idle drift/breath from seconds (opts.idle:
     false to disable, number = amplitude multiplier). A highlight ring
     travels item to item with the narration (opts.highlight: false to
     disable). mode picks the entrance: pop|rise|drop|drift|pulse|spin. */
  function elements(ctx, st, items, palette, t, opts = {}) {
    const base = Math.min(st.width, st.height);
    const list = items || [];
    let p, seconds;
    if (opts.seconds != null) { p = clamp(t == null ? 1 : t); seconds = opts.seconds; }
    else if (opts.progress != null) { seconds = t || 0; p = clamp(opts.progress); }
    else { seconds = t || 0; p = clamp(seconds / (opts.duration || 6)); }
    const placed = opts.allowOverlap ? null : separate(list, st, base);
    const idleAmp = opts.idle === false ? 0
      : st.u * .007 * (typeof opts.idle === 'number' ? opts.idle : 1);
    list.forEach((item, i) => {
      const cue = resolveCue(item, i, opts);
      const raw = cue != null
        ? cuePhase(p, cue, opts.cueSpan == null ? .16 : opts.cueSpan)
        : spreadStagger(p, i, list.length, opts);
      const phase = easeOut(raw);
      if (phase <= 0) return;
      let x = placed ? placed[i].x : st.x + item.at[0] / 100 * st.width;
      let y = placed ? placed[i].y : st.y + item.at[1] / 100 * st.height;
      const size = base * (item.size || 26) / 100;
      let scale = 1, alpha = phase, rotate = 0;
      if (opts.mode === 'pop') scale = backOut(phase);
      else if (opts.mode === 'rise') y += (1 - phase) * st.u * .16;
      else if (opts.mode === 'drop') y -= (1 - easeInOut(phase)) * st.height * .55;
      else if (opts.mode === 'pulse')
        scale = 1 + Math.sin(seconds * 3.6 + i * 2.1) * .04 * phase;
      if (opts.mode === 'spin') rotate = (1 - phase) * .6;
      /* continuous idle after (and during the tail of) the reveal */
      if (idleAmp > 0 && phase > .35) {
        const idl = idle(seconds, i * 1.37 + (item.seed || 0), idleAmp * phase);
        x += idl.x; y += idl.y;
        scale *= idl.scale; rotate += idl.rotate;
      }
      /* travelling highlight: ring + slight lift on the item the
         narration is currently on */
      const hl = opts.highlight === false || list.length < 2 ? 0
        : highlightTravel(p, i, list.length, opts) * phase;
      if (hl > .04) {
        ctx.save();
        ctx.globalAlpha = hl * .55;
        ctx.strokeStyle = opts.highlightColor || palette.accent || '#e4572e';
        ctx.lineWidth = Math.max(1.6, st.u * .005);
        ctx.setLineDash([st.u * .02, st.u * .014]);
        ctx.lineDashOffset = -seconds * st.u * .05;
        ctx.beginPath();
        ctx.arc(x, y, size * (.62 + .05 * Math.sin(seconds * 3.1 + i)), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        scale *= 1 + hl * .05;
      }
      element(ctx, item.kind, x, y, size, palette[item.tone] || palette.main || '#222',
        { alpha, scale, rotate, outline: opts.outline, outlineWidth: opts.outlineWidth });
      /* label lands with its item's cue, not in a batch at the start */
      const labelPhase = cue != null
        ? cuePhase(p, cue + .05, .1)
        : clamp((raw - .55) / .45);
      if (labelPhase > 0 && item.label) {
        ctx.save(); ctx.globalAlpha = easeOut(labelPhase);
        elementLabel(ctx, x, y + size * .62 + st.u * .03 - (1 - easeOut(labelPhase)) * st.u * .012,
          item.label, opts.labelColor || palette.ink || '#222', st.u, opts.labelHalo);
        ctx.restore();
      }
    });
  }

  window.VESKit = {
    clamp, lerp, easeOut, easeInOut, backOut, stagger, rng, hash,
    cuePhase, spreadStagger, slotStart, idle, cameraDrift, applyCamera,
    flowPulse, highlightTravel, resolveCue,
    stage, wrap, title, note, rounded, grain, halftone, vignette, scanlines,
    element, elements, elementLabel, separate, KINDS,
  };
})();
