/* Semantic components: original schematic canvas drawings of real things
   (mouse, keyboard, phone, engine, heart, bridge, gears, ...) for the
   teardown / hardcore-info adapters and any style that wants a named part
   drawn as that part instead of a generic pictogram.

   Authoring contract (styleScene.components[], also read from
   scene.lemo.components / scene.styleScene.model.components):
     { id, label, kind?, x?, y?, scale?, layer?, highlight?,
       size?, tone?, side?, note?, dimension?, pin?, parts?, shape?, draw? }
   - kind: a known kind below (aliases + Spanish names accepted). When
     omitted it is inferred from id/label keywords ("Sensor óptico" ->
     optical-sensor). Unknown kinds still draw a specific, labelled
     cutaway form derived from the label, never an unlabelled symbol.
   - x, y: 0-100 inside the stage. Hardcore-info honours them exactly;
     teardown uses x for the column and `layer` for the exploded row
     (set pin:true to honour y exactly there too).
   - scale: size multiplier (default 1). size: explicit box width as a
     percent of the stage's smaller side, overrides the auto size.
   - layer: exploded order, ascending = top to bottom. Components that
     share a layer sit side by side on one plate.
   - highlight: accent ring + accent label, section line in hardcore.
   - parts: declarative custom component, primitives in a -50..50 box:
       {shape:'rect'|'roundRect'|'circle'|'ellipse'|'line'|'poly'|'arc'|'text',
        x,y,w,h,r,rx,ry,from:[x,y],to:[x,y],points:[[x,y],...],
        fill:'fill'|'soft'|'accent'|'paper'|'ink'|'metal'|'dark'|'#hex'|null,
        stroke:<role|hex|null>, width, text}
   - draw(ctx, pen, t, component): custom authored JS component; pen is
     the same unit-space helper the built-ins use (-50..50 box).

   Time model: t = visual SECONDS inside the beat, p = beat progress
   0..1. Cyclic motion (wheels, gears, heart, sensor beam, button
   presses, data flow) keys off t so it never freezes; one-shot
   reveals (charge filling, chart drawing, layers exploding, labels)
   key off p / narration cues spread to ~85% of the beat. Keying a
   reveal off t-seconds finishes it in ~1s and freezes the scene —
   that was the old bug. draw/drawComponents accept {t, progress};
   legacy callers passing only t<=1 are read as progress (old preview
   harnesses), t>1 as seconds over a nominal 6s beat. */
(() => {
  'use strict';
  const clamp = v => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
  const easeInOut = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const TAU = Math.PI * 2;
  const hash = str => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };

  /* Reveal timing, mirroring VESKit (kept local: this file must not
     depend on load order). Slot i of count starts spread across the
     beat and the last reveal finishes at 85%. */
  const cuePhase = (p, cueAt, span = .16) =>
    clamp(((p == null ? 1 : p) - (cueAt || 0)) / Math.max(span, .001));
  function slotStart(i, count, start = .04, end = .85) {
    const n = Math.max(count || 1, 1);
    const span = Math.min(.22, Math.max(.1, (end - start) / Math.max(n, 2) * 1.6));
    return n === 1 ? start : start + (end - span - start) * (i / (n - 1));
  }
  const spreadPhase = (p, i, count) => {
    const n = Math.max(count || 1, 1);
    const span = Math.min(.22, Math.max(.1, (.85 - .04) / Math.max(n, 2) * 1.6));
    return cuePhase(p, slotStart(i, count), span);
  };
  /* Authored cues can run to .97 (last narration word), which left the
     final layers exploding unnamed: their label phase never completed
     inside the beat. Compress cues piecewise — early cues keep ~94% of
     their narration position, the tail squeezes harder — so the last
     cue lands ~.80 and its label (cue + .02, span .09) completes ~.91,
     before the beat ends. Order is preserved. */
  const compressCue = cue => cue == null ? null
    : clamp(cue) <= .7 ? clamp(cue) * .94
    : .658 + (clamp(cue) - .7) * .53;
  /* Normalise {t, progress} opts to {seconds, p} (see header). */
  function timing(o) {
    const t = o.t == null ? 0 : o.t;
    if (o.progress != null) return { seconds: o.seconds == null ? t : o.seconds, p: clamp(o.progress) };
    if (o.seconds != null) return { seconds: o.seconds, p: clamp(o.seconds / (o.duration || 6)) };
    if (t <= 1) return { seconds: t * (o.duration || 6), p: clamp(t) };
    return { seconds: t, p: clamp(t / (o.duration || 6)) };
  }

  const DEFAULT_PALETTE = {
    ink: '#22262c', fill: '#dfe3e8', soft: '#9fb3c4', accent: '#e4572e',
    paper: '#ffffff', metal: '#b9c0c8', dark: '#343a42',
    label: '#22262c', leader: 'rgba(34,38,44,.55)', halo: null,
  };

  /* Unit-space pen: origin at component centre, box is -50..50. Roles
     resolve through the palette so one drawing serves the dark teardown
     stage and the white hardcore sheet. */
  function pen(ctx, palette, t, comp, variant, progress) {
    const P = Object.assign({}, DEFAULT_PALETTE, palette || {});
    const role = r => (r == null ? null : (P[r] || r));
    const c = {
      ctx, P, t, p: progress == null ? clamp(t) : clamp(progress),
      comp: comp || {}, variant: variant || 'plain',
      role,
      fill(r) { ctx.fillStyle = role(r); },
      stroke(r, w, dash) {
        ctx.strokeStyle = role(r); ctx.lineWidth = w == null ? 2.2 : w;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.setLineDash(dash || []);
      },
      path(fn, fill, stroke, w) {
        ctx.beginPath(); fn(ctx);
        if (fill) { ctx.fillStyle = role(fill); ctx.fill(); }
        if (stroke) { c.stroke(stroke, w); ctx.stroke(); ctx.setLineDash([]); }
      },
      line(x1, y1, x2, y2, r, w, dash) {
        c.stroke(r || 'ink', w, dash);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.setLineDash([]);
      },
      rect(x, y, w, h, fill, stroke, lw) {
        c.path(g => g.rect(x, y, w, h), fill, stroke, lw);
      },
      rr(x, y, w, h, r, fill, stroke, lw) {
        r = Math.min(r, w / 2, h / 2);
        c.path(g => {
          g.moveTo(x + r, y);
          g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
          g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
        }, fill, stroke, lw);
      },
      circ(x, y, r, fill, stroke, lw) {
        c.path(g => g.arc(x, y, r, 0, TAU), fill, stroke, lw);
      },
      ell(x, y, rx, ry, fill, stroke, lw, rot) {
        c.path(g => g.ellipse(x, y, rx, ry, rot || 0, 0, TAU), fill, stroke, lw);
      },
      poly(pts, fill, stroke, lw) {
        c.path(g => { pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.closePath(); },
          fill, stroke, lw);
      },
      /* Section hatching clipped to a path: the hardcore "cut" language,
         also used sparingly on teardown cut faces. */
      hatch(fn, spacing, r, angle) {
        ctx.save();
        ctx.beginPath(); fn(ctx); ctx.clip();
        ctx.translate(0, 0); ctx.rotate(angle == null ? Math.PI / 4 : angle);
        c.stroke(r || 'ink', 1.1);
        ctx.globalAlpha *= .5;
        const s = spacing || 6;
        ctx.beginPath();
        for (let d = -90; d <= 90; d += s) { ctx.moveTo(d, -90); ctx.lineTo(d, 90); }
        ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      },
      text(str, x, y, size, r, align, weight) {
        ctx.save();
        ctx.fillStyle = role(r || 'ink');
        ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
        ctx.font = `${weight || 700} ${size}px Arial, sans-serif`;
        ctx.fillText(str, x, y);
        ctx.restore();
      },
      /* Fit text into maxW units by shrinking, never by overflowing. */
      fitText(str, x, y, size, maxW, r, align, weight) {
        ctx.save();
        ctx.font = `${weight || 700} ${size}px Arial, sans-serif`;
        const w = ctx.measureText(str).width;
        ctx.restore();
        c.text(str, x, y, w > maxW ? size * maxW / w : size, r, align, weight);
      },
      screwHead(x, y, r) {
        c.circ(x, y, r, 'metal', 'ink', 1.6);
        c.line(x - r * .62, y, x + r * .62, y, 'ink', 1.6);
        c.line(x, y - r * .62, x, y + r * .62, 'ink', 1.6);
      },
      gearPath(x, y, r, teeth, rot) {
        const pts = [];
        for (let i = 0; i < teeth; i++) {
          const a = rot + i * TAU / teeth, wdt = TAU / teeth * .21;
          for (const [ang, rad] of [[a - wdt, r * .8], [a - wdt * .55, r], [a + wdt * .55, r], [a + wdt, r * .8]])
            pts.push([x + Math.cos(ang) * rad, y + Math.sin(ang) * rad]);
        }
        return pts;
      },
      gear(x, y, r, teeth, rot, fill) {
        c.poly(c.gearPath(x, y, r, teeth, rot), fill || 'metal', 'ink', 2);
        c.circ(x, y, r * .55, 'paper', 'ink', 1.8);
        for (let i = 0; i < 4; i++) {
          const a = rot + i * Math.PI / 2 + .4;
          c.circ(x + Math.cos(a) * r * .38, y + Math.sin(a) * r * .38, r * .11, 'soft', 'ink', 1.2);
        }
        c.circ(x, y, r * .17, 'dark', 'ink', 1.6);
      },
    };
    return c;
  }

  /* ---- kind registry, aliases, label inference ---------------------- */
  const DRAW = {};
  const ALIASES = {
    'raton': 'mouse', 'ratón': 'mouse', 'computer-mouse': 'mouse',
    'carcasa': 'mouse-shell', 'shell': 'mouse-shell', 'top-shell': 'mouse-shell',
    'carcasa-superior': 'mouse-shell', 'mouse-top': 'mouse-shell',
    'base': 'mouse-base', 'base-inferior': 'mouse-base', 'bottom-shell': 'mouse-base',
    'boton': 'mouse-button', 'botón': 'mouse-button', 'button': 'mouse-button',
    'buttons': 'mouse-button', 'botones': 'mouse-button',
    'rueda': 'scroll-wheel', 'wheel': 'scroll-wheel', 'scroll': 'scroll-wheel',
    'sensor': 'optical-sensor', 'sensor-optico': 'optical-sensor',
    'sensor-óptico': 'optical-sensor', 'optical': 'optical-sensor',
    'lente': 'lens', 'placa': 'pcb', 'board': 'pcb', 'circuito': 'pcb',
    'motherboard': 'motherboard', 'placa-base': 'motherboard',
    'placa-madre': 'motherboard', 'mainboard': 'motherboard',
    'interruptor': 'switch', 'microswitch': 'switch', 'micro-interruptor': 'switch',
    'superficie': 'surface', 'alfombrilla': 'surface', 'mousepad': 'surface',
    'desk': 'surface', 'escritorio': 'surface',
    'teclado': 'keyboard', 'telefono': 'phone', 'teléfono': 'phone',
    'movil': 'phone', 'móvil': 'phone', 'celular': 'phone', 'smartphone': 'phone',
    'computadora': 'computer', 'ordenador': 'computer', 'pc': 'computer',
    'laptop': 'computer', 'portatil': 'computer', 'portátil': 'computer',
    'corazon': 'heart', 'corazón': 'heart', 'ojo': 'eye', 'planta': 'plant',
    'puente': 'bridge', 'avion': 'plane', 'avión': 'plane', 'airplane': 'plane',
    'cohete': 'rocket', 'bombilla': 'bulb', 'foco': 'bulb', 'lampara': 'bulb',
    'lámpara': 'bulb', 'bateria': 'battery', 'batería': 'battery',
    'pila': 'battery', 'cell': 'battery',
    'engranaje': 'gears', 'engranajes': 'gears', 'gear': 'gears',
    'polea': 'pulleys', 'poleas': 'pulleys', 'pulley': 'pulleys',
    'tornillo': 'screw', 'procesador': 'chip', 'mcu': 'chip', 'cpu': 'chip',
    'resorte': 'spring', 'muelle': 'spring', 'alambre': 'wire',
    'motor-electrico': 'electric-motor', 'motor-eléctrico': 'electric-motor',
  };
  const INFER = [
    [/sensor|óptic|optic/, 'optical-sensor'],
    [/lente|lens/, 'lens'],
    [/encoder|codificador/, 'encoder'],
    [/rueda|scroll|wheel/, 'scroll-wheel'],
    [/bot[oó]n|button|click/, 'mouse-button'],
    [/carcasa|shell|tapa superior/, 'mouse-shell'],
    [/base inferior|bottom|tapa inferior/, 'mouse-base'],
    [/switch|interruptor/, 'switch'],
    [/superficie|alfombrilla|mousepad|surface|desk/, 'surface'],
    [/bater|pila|battery/, 'battery'],
    [/cable/, 'cable'],
    [/placa madre|motherboard|mainboard/, 'motherboard'],
    [/pcb|placa|board|circuito/, 'pcb'],
    [/chip|procesador|microcontrolador|mcu|cpu/, 'chip'],
    [/rat[oó]n|mouse/, 'mouse'],
    [/teclado|keyboard/, 'keyboard'],
    [/tel[eé]fono|m[oó]vil|celular|phone/, 'phone'],
    [/computadora|ordenador|computer|laptop/, 'computer'],
    [/motor el[eé]ctrico|electric motor/, 'electric-motor'],
    [/motor|engine/, 'engine'],
    [/coraz[oó]n|heart/, 'heart'],
    [/\bojo\b|eye/, 'eye'],
    [/planta|plant|hoja/, 'plant'],
    [/puente|bridge/, 'bridge'],
    [/avi[oó]n|plane|aircraft/, 'plane'],
    [/cohete|rocket/, 'rocket'],
    [/bombilla|foco|bulb|l[aá]mpara/, 'bulb'],
    [/engranaje|gear/, 'gears'],
    [/polea|pulley/, 'pulleys'],
    [/tornillo|screw/, 'screw'],
    [/resorte|muelle|spring/, 'spring'],
    [/\bled\b/, 'led'],
  ];
  function normalizeKind(kind, label, id) {
    const raw = String(kind || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
    if (raw && DRAW[raw]) return raw;
    if (raw && ALIASES[raw] && DRAW[ALIASES[raw]]) return ALIASES[raw];
    if (raw === 'custom') return 'custom';
    const hay = `${id || ''} ${label || ''} ${raw}`.toLowerCase();
    for (const [re, k] of INFER) if (re.test(hay)) return k;
    return raw || null; /* unknown but named: labelled specific form */
  }

  /* Unknown kind: a specific cutaway part, not a generic symbol. Shape,
     ports, ribs and fasteners derive deterministically from the label so
     the same part always looks like itself, and the label is drawn on
     the part as well as in the callout. */
  function drawUnknown(c, comp) {
    const t = c.t;
    const label = String(comp.label || comp.id || comp.kind || 'Part');
    const h1 = hash(label), h2 = hash(label + '#2'), h3 = hash(label + '#3');
    const w = 62 + h1 * 26, hh = 40 + h2 * 34;
    const cyl = h3 > .66; /* some parts read as turned/cylindrical */
    if (cyl) {
      c.rr(-w / 2, -hh / 2, w, hh, hh / 2, 'fill', 'ink', 2.4);
      c.ell(-w / 2 + 4, 0, 7, hh / 2 - 2, 'soft', 'ink', 1.8);
      c.ell(w / 2 - 4, 0, 7, hh / 2 - 2, 'metal', 'ink', 1.8);
      for (let i = 1; i <= 3; i++)
        c.line(-w / 2 + w * i / 4, -hh / 2 + 3, -w / 2 + w * i / 4, hh / 2 - 3, 'ink', 1.2);
    } else {
      c.rr(-w / 2, -hh / 2, w, hh, 5, 'fill', 'ink', 2.4);
      c.hatch(g => g.rect(-w / 2, hh * .08, w, hh * .42), 6, 'ink');
      c.line(-w / 2, hh * .08, w / 2, hh * .08, 'ink', 1.6);
      const ribs = 2 + Math.floor(h2 * 3);
      for (let i = 0; i < ribs; i++) {
        const x = -w / 2 + 9 + i * (w - 18) / Math.max(ribs - 1, 1);
        c.line(x, -hh / 2 + 5, x, hh * .08 - 4, 'ink', 1.3);
      }
      /* ports on the right face, count from the label hash */
      const ports = 1 + Math.floor(h3 * 3);
      for (let i = 0; i < ports; i++)
        c.circ(w / 2, -hh / 4 + i * hh / 4, 3.4, 'dark', 'ink', 1.4);
      c.screwHead(-w / 2 + 8, -hh / 2 + 8, 3.6);
      c.screwHead(w / 2 - 8, hh / 2 - 8, 3.6);
    }
    /* scan highlight travelling across the part, forever */
    const scanX = -w / 2 + ((t * .28 + h1) % 1) * w;
    c.ctx.save(); c.ctx.globalAlpha *= .5;
    c.line(scanX, -hh / 2 + 2, scanX, hh / 2 - 2, 'accent', 2.6);
    c.ctx.restore();
    c.fitText(label.toUpperCase(), 0, cyl ? 0 : -hh * .2, 9.5, w - 20, 'ink', 'center', 800);
    if (comp.kind) c.fitText(String(comp.kind), 0, hh / 2 + 9, 7.5, 92, 'accent', 'center', 700);
  }

  /* Declarative custom component: authored primitives, -50..50 box. */
  function drawParts(c, parts) {
    for (const p of parts || []) {
      if (!p || typeof p !== 'object') continue;
      const fill = p.fill === undefined ? 'fill' : p.fill;
      const stroke = p.stroke === undefined ? 'ink' : p.stroke;
      const lw = p.width || 2.2;
      switch (p.shape) {
        case 'rect': c.rect(p.x || 0, p.y || 0, p.w || 20, p.h || 20, fill, stroke, lw); break;
        case 'roundRect': c.rr(p.x || 0, p.y || 0, p.w || 20, p.h || 20, p.r || 4, fill, stroke, lw); break;
        case 'circle': c.circ(p.x || 0, p.y || 0, p.r || 12, fill, stroke, lw); break;
        case 'ellipse': c.ell(p.x || 0, p.y || 0, p.rx || 16, p.ry || 10, fill, stroke, lw, p.rotate); break;
        case 'line': c.line((p.from || [0, 0])[0], (p.from || [0, 0])[1],
          (p.to || [20, 0])[0], (p.to || [20, 0])[1], stroke || 'ink', lw, p.dash); break;
        case 'poly': c.poly(p.points || [], fill, stroke, lw); break;
        case 'arc': c.path(g => g.arc(p.x || 0, p.y || 0, p.r || 16,
          p.from == null ? 0 : p.from, p.to == null ? TAU : p.to), fill, stroke, lw); break;
        case 'text': c.fitText(String(p.text || ''), p.x || 0, p.y || 0,
          p.size || 10, p.maxW || 92, fill || 'ink', p.align, p.weight); break;
        default: break;
      }
    }
  }

  /* ---- mouse family -------------------------------------------------- */
  /* Whole mouse, top view: shell, split L/R buttons, wheel in its slot,
     side buttons, cable with strain relief leaving the nose. */
  DRAW.mouse = (c, t) => {
    const ctx = c.ctx;
    /* cable */
    c.stroke('dark', 5);
    ctx.beginPath(); ctx.moveTo(0, -44);
    ctx.bezierCurveTo(2, -58, 26, -56, 38, -46); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 3; i++) c.line(-3.4, -46 + i * 3.4, 3.4, -46 + i * 3.4, 'ink', 1.6);
    /* shell: egg plan, narrower at the nose (top) */
    const shell = g => {
      g.moveTo(0, -46);
      g.bezierCurveTo(24, -46, 34, -26, 35, 2);
      g.bezierCurveTo(36, 30, 24, 47, 0, 47);
      g.bezierCurveTo(-24, 47, -36, 30, -35, 2);
      g.bezierCurveTo(-34, -26, -24, -46, 0, -46);
      g.closePath();
    };
    c.path(shell, 'fill', 'ink', 2.6);
    /* button split + finger grooves */
    c.line(0, -46, 0, -14, 'ink', 2);
    c.path(g => { g.moveTo(-33, -12); g.quadraticCurveTo(0, -4, 33, -12); }, null, 'ink', 2);
    for (const s of [-1, 1]) {
      c.path(g => { g.moveTo(s * 8, -40); g.quadraticCurveTo(s * 20, -30, s * 21, -16); },
        null, 'soft', 3);
      /* side buttons */
      c.rr(s > 0 ? 33 : -39, -2, 6, 15, 3, 'soft', 'ink', 1.8);
    }
    /* wheel slot + ridged wheel, turning with t */
    c.rr(-6.5, -40, 13, 27, 6, 'dark', 'ink', 2);
    const rot = t * TAU * .7;
    for (let i = 0; i < 5; i++) {
      const y = -36 + ((i * 5.4 + (rot * 4) % 5.4) % 21);
      c.line(-5, y, 5, y, 'metal', 2.4);
    }
    c.circ(0, 16, 7, 'soft', 'ink', 1.8); /* logo / DPI mark */
    c.circ(0, 16, 2.6, 'accent', null);
    /* sensor glow hint under the palm */
    const pulse = .5 + .5 * Math.sin(t * TAU * 1.1);
    ctx.save(); ctx.globalAlpha *= .25 + .3 * pulse;
    c.circ(0, 34, 9, 'accent', null); ctx.restore();
  };

  /* Top shell as an exploded layer: dome profile, button seams and the
     wheel cut-out read from above, screw posts underneath. */
  DRAW['mouse-shell'] = (c, t) => {
    const ctx = c.ctx;
    const dome = g => {
      g.moveTo(-46, 16);
      g.bezierCurveTo(-44, -14, -24, -26, 0, -26);
      g.bezierCurveTo(24, -26, 44, -14, 46, 16);
      g.quadraticCurveTo(0, 26, -46, 16); g.closePath();
    };
    c.path(dome, 'fill', 'ink', 2.6);
    c.hatch(g => { g.moveTo(-46, 16); g.quadraticCurveTo(0, 26, 46, 16);
      g.lineTo(46, 21); g.quadraticCurveTo(0, 31, -46, 21); g.closePath(); }, 5, 'ink');
    /* button seams across the dome + centre split */
    c.path(g => { g.moveTo(-40, -2); g.quadraticCurveTo(0, -12, 40, -2); }, null, 'ink', 1.8);
    c.line(0, -25, 0, -8, 'ink', 1.8);
    /* wheel cut-out */
    c.rr(-7, -24, 14, 15, 6, 'dark', 'ink', 2);
    /* screw posts hanging below the rim */
    for (const x of [-34, 34]) {
      c.rect(x - 3.4, 18, 6.8, 11, 'metal', 'ink', 1.6);
      c.circ(x, 29, 2, 'dark', null);
    }
    ctx.save(); ctx.globalAlpha *= .55;
    c.path(g => { g.moveTo(-30, -16); g.quadraticCurveTo(0, -24, 30, -16); }, null, 'paper', 3);
    ctx.restore();
    /* sheen sweeping the dome + alternating button-press shading */
    const sheenX = -44 + ((t * .22) % 1) * 88;
    ctx.save(); ctx.beginPath();
    ctx.moveTo(-46, 16); ctx.bezierCurveTo(-44, -14, -24, -26, 0, -26);
    ctx.bezierCurveTo(24, -26, 44, -14, 46, 16);
    ctx.quadraticCurveTo(0, 26, -46, 16); ctx.closePath(); ctx.clip();
    ctx.globalAlpha *= .16;
    c.poly([[sheenX - 9, 24], [sheenX + 3, -28], [sheenX + 13, -28], [sheenX + 1, 24]], 'paper', null);
    const pressSide = Math.sin(t * TAU * .55) > 0 ? -1 : 1;
    ctx.globalAlpha = .16 + .14 * Math.abs(Math.sin(t * TAU * .55));
    c.rect(pressSide > 0 ? 0 : -46, -26, 46, 22, 'accent', null);
    ctx.restore();
  };

  /* Bottom shell: shallow tray, sensor aperture with lens, glide feet,
     battery door, power slider, screws. */
  DRAW['mouse-base'] = (c, t) => {
    c.path(g => {
      g.moveTo(-46, -6);
      g.bezierCurveTo(-44, 14, -24, 24, 0, 24);
      g.bezierCurveTo(24, 24, 44, 14, 46, -6);
      g.quadraticCurveTo(0, -16, -46, -6); g.closePath();
    }, 'fill', 'ink', 2.6);
    /* glide feet */
    for (const x of [-32, 32]) c.rr(x - 9, 8, 18, 7, 3.5, 'paper', 'ink', 1.6);
    /* battery door + slider */
    c.rr(-38, -12, 24, 13, 3, 'soft', 'ink', 1.6);
    c.rr(20, -11, 15, 6, 3, 'dark', 'ink', 1.4);
    c.circ(24 + 7 * (0.5 + 0.5 * Math.sin(t * TAU)), -8, 2.6, 'accent', null);
    /* sensor aperture */
    c.circ(0, 6, 10, 'dark', 'ink', 2);
    c.ctx.save(); c.ctx.globalAlpha *= .3 + .35 * (.5 + .5 * Math.sin(t * TAU * 1.1));
    c.circ(0, 6, 8.6, 'accent', null); c.ctx.restore();
    c.circ(0, 6, 5.5, 'accent', 'ink', 1.6);
    c.circ(-1.8, 4.2, 1.8, 'paper', null);
    c.screwHead(-40, 14, 3.4); c.screwHead(40, 14, 3.4);
  };

  /* One click button (side:'left'|'right'): finger plate, hinge at the
     back, plunger stem that strikes the switch. */
  DRAW['mouse-button'] = (c, t, comp) => {
    const dir = (comp.side === 'right' || comp.side === 'R') ? -1 : 1;
    /* travel sized to read at clip scale (~5.5 units), not a caricature */
    const press = Math.pow(Math.max(0, Math.sin(t * TAU * .55 + (dir > 0 ? 0 : Math.PI))), 2) * 5.5;
    c.ctx.save(); c.ctx.scale(dir, 1);
    /* hinge stays fixed so the cap/stem travel reads against it */
    c.rect(28, 2, 8, 12, 'metal', 'ink', 1.6);
    c.ctx.translate(0, press);
    c.path(g => {
      g.moveTo(-38, 6); g.quadraticCurveTo(-36, -16, -8, -20);
      g.lineTo(30, -14); g.quadraticCurveTo(40, -12, 38, 2);
      g.quadraticCurveTo(0, 10, -38, 6); g.closePath();
    }, 'fill', 'ink', 2.4);
    c.path(g => { g.moveTo(-28, -8); g.quadraticCurveTo(0, -15, 28, -8); }, null, 'soft', 3);
    /* plunger stem + foot strike downward with the cap */
    c.rect(-16, 6, 7, 15, 'accent', 'ink', 1.8);
    c.rect(-18.5, 19, 12, 4.5, 'dark', 'ink', 1.4);
    c.ctx.restore();
    c.text(dir > 0 ? 'L' : 'R', dir * -2, -4 + press, 13, 'ink', 'center', 800);
  };

  /* Scroll wheel with its rotary encoder disc on the same axle. */
  DRAW['scroll-wheel'] = (c, t) => {
    const rot = t * TAU * .8;
    /* encoder disc (slotted) behind the tyre */
    c.circ(24, 0, 19, 'soft', 'ink', 2);
    for (let i = 0; i < 12; i++) {
      const a = rot + i * TAU / 12;
      c.line(24 + Math.cos(a) * 11, Math.sin(a) * 11,
             24 + Math.cos(a) * 17.5, Math.sin(a) * 17.5, 'dark', 3);
    }
    c.circ(24, 0, 5, 'metal', 'ink', 1.6);
    /* tyre with tread */
    c.circ(-14, 0, 30, 'dark', 'ink', 2.6);
    c.circ(-14, 0, 21, 'fill', 'ink', 2);
    for (let i = 0; i < 16; i++) {
      const a = rot + i * TAU / 16;
      c.line(-14 + Math.cos(a) * 24, Math.sin(a) * 24,
             -14 + Math.cos(a) * 29.5, Math.sin(a) * 29.5, 'metal', 3.2);
    }
    for (let i = 0; i < 5; i++) {
      const a = rot + i * TAU / 5;
      c.line(-14, 0, -14 + Math.cos(a) * 19, Math.sin(a) * 19, 'ink', 3);
    }
    c.circ(-14, 0, 6.5, 'metal', 'ink', 1.8);
    /* axle joining wheel and encoder */
    c.line(-14, 0, 24, 0, 'ink', 3);
    c.line(24, 0, 40, 0, 'ink', 3);
    c.rect(38, -5, 7, 10, 'accent', 'ink', 1.6); /* encoder fork sensor */
  };

  DRAW.encoder = (c, t) => {
    const rot = t * TAU * .8;
    c.circ(0, 0, 34, 'soft', 'ink', 2.4);
    for (let i = 0; i < 18; i++) {
      const a = rot + i * TAU / 18;
      c.line(Math.cos(a) * 20, Math.sin(a) * 20,
             Math.cos(a) * 32, Math.sin(a) * 32, 'dark', 4);
    }
    c.circ(0, 0, 12, 'fill', 'ink', 2);
    c.circ(0, 0, 4.5, 'metal', 'ink', 1.6);
    /* optical fork straddling the rim */
    c.path(g => { g.moveTo(24, -40); g.lineTo(42, -40); g.lineTo(42, -14);
      g.lineTo(33, -14); g.lineTo(33, -30); g.lineTo(24, -30); g.closePath(); },
      'accent', 'ink', 2);
    c.circ(37.5, -22, 2.6, 'paper', null);
  };

  /* Optical sensor: package, pins, lens window, LED and the light cone
     down to the surface it images. */
  DRAW['optical-sensor'] = (c, t) => {
    const ctx = c.ctx;
    const pulse = .5 + .5 * Math.sin(t * TAU * 1.1);
    /* light cone to the surface */
    ctx.save(); ctx.globalAlpha *= .18 + .22 * pulse;
    c.poly([[-8, 16], [8, 16], [26, 44], [-26, 44]], 'accent', null);
    ctx.restore();
    const scanX = Math.sin(t * TAU * .45) * 20;
    c.ctx.save(); c.ctx.globalAlpha *= .55 + .35 * pulse;
    c.ell(scanX, 44, 9, 2.6, 'accent', null); c.ctx.restore();
    c.line(-34, 44, 34, 44, 'ink', 2.4);
    for (let i = -3; i <= 3; i++) c.line(i * 9, 44, i * 9 - 4, 49, 'ink', 1.4);
    /* package + pins */
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++)
      c.rect(s > 0 ? 26 : -34, -24 + i * 11, 8, 4.5, 'metal', 'ink', 1.2);
    c.rr(-26, -30, 52, 46, 5, 'dark', 'ink', 2.4);
    c.circ(-18, -22, 3, 'paper', null); /* pin-1 dot */
    /* pixel array window */
    c.rr(-13, -16, 26, 26, 3, 'paper', 'ink', 1.8);
    for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++)
      c.rect(-10 + col * 5.4, -13 + r * 5.4, 3.6, 3.6,
        (r * 4 + col + Math.floor(t * 6)) % 5 ? 'soft' : 'accent', null);
    /* LED beside the window */
    ctx.save(); ctx.globalAlpha *= .35 + .65 * pulse;
    c.circ(19, 4, 6, 'accent', null); ctx.restore();
    c.circ(19, 4, 3.4, 'accent', 'ink', 1.4);
    c.fitText('OPTICAL', 0, -36, 8, 70, 'ink', 'center', 800);
  };

  DRAW.lens = (c, t) => {
    /* biconvex lens in its barrel, rays bending through it */
    const ctx = c.ctx;
    ctx.save(); ctx.globalAlpha *= .8;
    for (const y of [-22, -11, 0, 11, 22]) {
      c.line(-46, y, -6, y * .82, 'accent', 1.8);
      c.line(6, y * .82, 34, -y * .25, 'accent', 1.8);
    }
    ctx.restore();
    for (let i = 0; i < 5; i++) {
      const y = -22 + i * 11, ph = (t * .5 + i * .17) % 1;
      const x = ph < .55 ? lerp(-46, -6, ph / .55) : lerp(6, 34, (ph - .55) / .45);
      const yy = ph < .55 ? lerp(y, y * .82, ph / .55) : lerp(y * .82, -y * .25, (ph - .55) / .45);
      c.circ(x, yy, 2.2, 'paper', 'accent', 1.4);
    }
    c.circ(36, 0, 3.4, 'accent', 'ink', 1.4); /* focal point */
    c.path(g => {
      g.moveTo(0, -34);
      g.quadraticCurveTo(15, 0, 0, 34);
      g.quadraticCurveTo(-15, 0, 0, -34); g.closePath();
    }, 'soft', 'ink', 2.4);
    ctx.save(); ctx.globalAlpha *= .5;
    c.path(g => { g.moveTo(-4, -24); g.quadraticCurveTo(4, 0, -4, 24); }, null, 'paper', 3.4);
    ctx.restore();
    c.line(0, -42, 0, 42, 'ink', 1.2, [5, 4]); /* optical axis */
  };

  /* Microswitch: housing cut away to show plunger, spring and contact. */
  DRAW.switch = (c, t) => {
    /* plunger + contact lever travel ~6.5 units: legible at clip scale,
       lever tip lands on the fixed contact at full press */
    const press = Math.pow(Math.max(0, Math.sin(t * TAU * .55)), 2) * 6.5;
    /* terminals */
    for (const x of [-20, 0, 20]) c.rect(x - 3, 26, 6, 16, 'metal', 'ink', 1.4);
    c.rr(-32, -18, 64, 46, 5, 'fill', 'ink', 2.4);
    c.hatch(g => g.rect(-32, 14, 64, 14), 6, 'ink');
    /* contact leaf + fixed contact */
    c.line(-24, 10, 16, 2 + press, 'accent', 3.4);
    c.circ(20, 8, 4, 'metal', 'ink', 1.6);
    /* spring */
    c.path(g => {
      g.moveTo(-18, 24);
      for (let i = 1; i <= 6; i++) g.lineTo(-18 + (i % 2 ? 7 : -7), 24 - i * 4.4);
    }, null, 'ink', 2);
    /* plunger */
    c.rect(-7, -34 + press, 14, 18, 'accent', 'ink', 2);
    c.rect(-11, -38 + press, 22, 6, 'dark', 'ink', 1.6);
    /* contact closes: accent dot blooms on the fixed contact */
    if (press > 4.5) {
      c.ctx.save(); c.ctx.globalAlpha *= (press - 4.5) / 2;
      c.circ(20, 8, 6.5, 'accent', null); c.ctx.restore();
    }
    c.fitText('CLICK', 0, 47, 7.5, 60, 'ink', 'center', 800);
  };

  /* PCB: board in shallow perspective, traces, vias, MCU, caps, connector. */
  DRAW.pcb = (c, t) => {
    const board = g => {
      g.moveTo(-48, -8); g.lineTo(30, -24); g.lineTo(48, 8); g.lineTo(-30, 24);
      g.closePath();
    };
    c.path(board, 'soft', 'ink', 2.4);
    /* traces */
    const traces = [[-40, 2, -14, -4, 6, -12], [-34, 12, -6, 6, 18, 0],
      [-20, -12, 2, -18, 24, -14], [-8, 16, 14, 10, 34, 4]];
    for (const [x1, y1, x2, y2, x3, y3] of traces) {
      c.path(g => { g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); }, null, 'paper', 2);
      c.circ(x1, y1, 2.2, 'accent', null); c.circ(x3, y3, 2.2, 'accent', null);
    }
    for (let i = 0; i < 10; i++)
      c.circ(-38 + (i % 5) * 17, -14 + Math.floor(i / 5) * 26 + (i % 2) * 4, 1.7, 'metal', 'ink', .8);
    /* MCU */
    c.poly([[-16, -8], [8, -15], [16, 0], [-8, 7]], 'dark', 'ink', 2);
    c.circ(-8, -6, 2, 'paper', null);
    for (let i = 0; i < 5; i++) {
      c.line(-16 + i * 6, -8 - i * 1.4, -20 + i * 6, -12 - i * 1.4, 'metal', 2);
      c.line(-8 + i * 6, 7 - i * 1.4, -4 + i * 6, 11 - i * 1.4, 'metal', 2);
    }
    /* capacitors + crystal + connector */
    for (const [x, y] of [[26, -12], [34, -2]]) {
      c.ell(x, y, 5.5, 3.4, 'metal', 'ink', 1.6);
      c.rect(x - 5.5, y, 11, 7, 'fill', 'ink', 1.6);
    }
    c.rr(-44, -16, 15, 8, 3, 'metal', 'ink', 1.6);
    const pulse = .5 + .5 * Math.sin(t * TAU * 1.1);
    c.ctx.save(); c.ctx.globalAlpha *= .4 + .6 * pulse;
    c.circ(20, 12, 3.2, 'accent', null); c.ctx.restore();
    /* data packets flowing along each trace */
    traces.forEach(([x1, y1, x2, y2, x3, y3], i) => {
      const ph = (t * .42 + i * .27) % 1;
      const [x, y] = ph < .5
        ? [lerp(x1, x2, ph * 2), lerp(y1, y2, ph * 2)]
        : [lerp(x2, x3, ph * 2 - 1), lerp(y2, y3, ph * 2 - 1)];
      c.circ(x, y, 2.6, 'accent', 'ink', 1);
    });
  };

  DRAW.cable = (c, t) => {
    const ctx = c.ctx, sway = Math.sin(t * TAU) * 3;
    c.stroke('dark', 7);
    ctx.beginPath(); ctx.moveTo(-44, 26);
    ctx.bezierCurveTo(-16, 30 + sway, -6, -16, 22, -20 + sway); ctx.stroke();
    ctx.setLineDash([]);
    c.stroke('soft', 2);
    ctx.beginPath(); ctx.moveTo(-44, 23);
    ctx.bezierCurveTo(-16, 27 + sway, -6, -19, 22, -23 + sway); ctx.stroke();
    ctx.setLineDash([]);
    /* USB plug */
    c.ctx.save(); c.ctx.translate(30, -21 + sway); c.ctx.rotate(-.12);
    c.rr(-9, -8, 20, 16, 3, 'fill', 'ink', 2.2);
    c.rect(11, -6.5, 17, 13, 'metal', 'ink', 2);
    c.rect(15, -3.5, 9, 3, 'dark', null); c.rect(15, 1.5, 9, 3, 'dark', null);
    c.ctx.restore();
    /* strain-relief ribs at the mouse end */
    for (let i = 0; i < 4; i++) c.line(-44 + i * 5, 20, -42 + i * 5, 32, 'ink', 2);
  };

  /* The surface the sensor reads: pad plane with texture + edge. */
  DRAW.surface = (c, t) => {
    c.poly([[-48, 6], [26, -16], [48, 6], [-26, 28]], 'fill', 'ink', 2.4);
    c.poly([[-26, 28], [48, 6], [48, 13], [-26, 35]], 'soft', 'ink', 2);
    /* texture the sensor images, drifting as the mouse moves */
    const off = (t * 26) % 13;
    for (let r = 0; r < 4; r++) for (let col = 0; col < 7; col++) {
      const x = -38 + col * 12 + r * 5 + off * .4, y = 14 - r * 7 + col * 1.6;
      if (x < 42) c.circ(x, y, 1.5, 'ink', null);
    }
    /* sensor spot */
    const pulse = .5 + .5 * Math.sin(t * TAU * 1.1);
    c.ctx.save(); c.ctx.globalAlpha *= .3 + .4 * pulse;
    c.ell(0, 6, 13, 5, 'accent', null); c.ctx.restore();
    c.ell(0, 6, 5, 2.2, 'accent', 'ink', 1.2);
  };

  DRAW.chip = (c, t) => {
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++)
      c.rect(s > 0 ? 26 : -36, -30 + i * 11, 10, 5, 'metal', 'ink', 1.3);
    c.rr(-26, -36, 52, 72, 5, 'dark', 'ink', 2.4);
    c.circ(-17, -27, 3.4, 'paper', null);
    c.fitText('MCU', 0, -8, 13, 44, 'paper', 'center', 800);
    for (let i = 0; i < 3; i++)
      c.rect(-15, 4 + i * 9, (30 - i * 7) * (.55 + .45 * (.5 + .5 * Math.sin(t * TAU * .9 + i * 2.1))), 4, 'soft', null);
    const hotPin = Math.floor(t * 5) % 12;
    c.circ(hotPin < 6 ? -31 : 31, -27.5 + (hotPin % 6) * 11, 2.6, 'accent', null);
  };

  DRAW.screw = (c, t) => {
    c.ctx.save(); c.ctx.rotate(Math.sin(t * TAU) * .06);
    c.rr(-20, -40, 40, 14, 6, 'metal', 'ink', 2.2);
    c.line(-13, -33, 13, -33, 'ink', 3.4);
    c.line(0, -40, 0, -26, 'ink', 3.4);
    c.path(g => { g.moveTo(-10, -26); g.lineTo(10, -26); g.lineTo(4, 38);
      g.lineTo(0, 46); g.lineTo(-4, 38); g.closePath(); }, 'fill', 'ink', 2.2);
    for (let i = 0; i < 7; i++) {
      const y = -18 + i * 8.4, w = 10 - i * .8;
      c.line(-w, y, w, y + 5, 'ink', 2.2);
    }
    c.ctx.restore();
  };

  DRAW.led = (c, t) => {
    const pulse = .5 + .5 * Math.sin(t * TAU * 1.1);
    c.ctx.save(); c.ctx.globalAlpha *= .16 + .3 * pulse;
    c.circ(0, -12, 34, 'accent', null); c.ctx.restore();
    c.path(g => { g.moveTo(-17, 12); g.lineTo(-17, -8);
      g.arc(0, -8, 17, Math.PI, 0); g.lineTo(17, 12); g.closePath(); },
      'accent', 'ink', 2.4);
    c.rect(-20, 12, 40, 7, 'dark', 'ink', 1.8);
    c.line(-8, 19, -8, 44, 'metal', 4); c.line(8, 19, 8, 34, 'metal', 4);
    c.text('+', -8, 26, 11, 'ink'); c.text('−', 8, 26, 11, 'ink');
    c.path(g => { g.moveTo(-6, -18); g.quadraticCurveTo(0, -26, 7, -17); }, null, 'paper', 3.4);
  };

  /* ---- devices ------------------------------------------------------- */
  DRAW.keyboard = (c, t) => {
    c.rr(-48, -26, 96, 52, 6, 'fill', 'ink', 2.6);
    c.rr(-48, 20, 96, 6, 3, 'soft', 'ink', 1.6);
    const rows = [12, 12, 11];
    rows.forEach((n, r) => {
      for (let i = 0; i < n; i++) {
        const x = -43 + i * (86 / n), w = 86 / n - 1.6, y = -20 + r * 11.5;
        const hot = (r * 12 + i) === Math.floor(t * 7) % 35;
        c.rr(x, y, w, 8.6, 1.8, hot ? 'accent' : 'paper', 'ink', 1.2);
        if (!hot) c.rect(x + w / 2 - 1.3, y + 3, 2.6, 2.6, 'soft', null);
      }
    });
    /* bottom row: modifiers + spacebar */
    c.rr(-43, 14.5, 13, 8.6, 1.8, 'paper', 'ink', 1.2);
    c.rr(-27, 14.5, 54, 8.6, 1.8, 'paper', 'ink', 1.2);
    c.rr(30, 14.5, 13, 8.6, 1.8, 'paper', 'ink', 1.2);
    for (let i = 0; i < 3; i++) c.circ(34 + i * 6, -22 + 0, 1.8, i ? 'soft' : 'accent', null);
    /* cable */
    c.stroke('dark', 4);
    c.ctx.beginPath(); c.ctx.moveTo(-30, -26);
    c.ctx.bezierCurveTo(-34, -40, -16, -44, -4, -40); c.ctx.stroke(); c.ctx.setLineDash([]);
  };

  DRAW.phone = (c, t) => {
    c.rr(-26, -48, 52, 96, 9, 'dark', 'ink', 2.6);
    c.rr(-21, -42, 42, 84, 5, 'paper', 'ink', 1.8);
    /* status bar + camera */
    c.circ(0, -37, 2.6, 'dark', null);
    c.rect(-17, -39, 9, 3.4, 'soft', null);
    for (let i = 0; i < 4; i++) c.rect(9 + i * 3.4, -36.4 - i * .9, 2.2, 2.6 + i * .9, 'ink', null);
    /* app grid, one tile lit by t */
    for (let r = 0; r < 4; r++) for (let col = 0; col < 3; col++) {
      const hot = (r * 3 + col) === Math.floor(t * 3) % 12;
      c.rr(-17 + col * 12.4, -28 + r * 13.4, 10, 10, 3,
        hot ? 'accent' : (r + col) % 2 ? 'soft' : 'fill', 'ink', 1.2);
    }
    /* chart card + home bar */
    c.rr(-17, 27, 34, 11, 3, 'fill', 'ink', 1.2);
    c.path(g => { g.moveTo(-14, 35); g.lineTo(-6, 30 + Math.sin(t * TAU) * 1.6);
      g.lineTo(2, 33); g.lineTo(13, 29.4); }, null, 'accent', 2.4);
    c.rr(-8, 43.4, 16, 2.6, 1.3, 'soft', null);
    /* side buttons */
    c.rect(26, -26, 3.4, 13, 'metal', 'ink', 1.2);
    c.rect(26, -9, 3.4, 8, 'metal', 'ink', 1.2);
    /* battery layer hinted through the back edge */
    c.ctx.save(); c.ctx.globalAlpha *= .5;
    c.rr(-21, -42, 5, 84, 2, 'accent', null); c.ctx.restore();
  };

  DRAW.computer = (c, t) => {
    /* monitor */
    c.rr(-48, -40, 66, 48, 4, 'dark', 'ink', 2.6);
    c.rect(-43, -35, 56, 38, 'paper', 'ink', 1.6);
    c.rect(-43, -35, 56, 7, 'soft', null);
    for (let i = 0; i < 3; i++) c.circ(-38 + i * 6, -31.5, 1.9, i ? 'paper' : 'accent', null);
    /* window content: chart drawing itself with t */
    c.line(-38, -2, 8, -2, 'ink', 1.6); c.line(-38, -2, -38, -24, 'ink', 1.6);
    const p = easeOut(clamp(c.p / .8));
    c.path(g => {
      g.moveTo(-36, -6);
      g.lineTo(lerp(-36, -22, p), lerp(-6, -16, p));
      if (p > .4) g.lineTo(lerp(-22, -8, (p - .4) / .6), lerp(-16, -11, (p - .4) / .6));
      if (p > .75) g.lineTo(lerp(-8, 5, (p - .75) / .25), lerp(-11, -22, (p - .75) / .25));
    }, null, 'accent', 3);
    c.poly([[-14, 8], [-4, 8], [-1, 20], [-17, 20]], 'metal', 'ink', 2);
    c.rr(-24, 20, 30, 4.4, 2.2, 'dark', 'ink', 1.6);
    /* tower with fan + vents */
    c.rr(26, -34, 22, 58, 3, 'fill', 'ink', 2.4);
    c.circ(37, -14, 8.5, 'paper', 'ink', 1.8);
    const rot = t * TAU * 1.6;
    for (let i = 0; i < 5; i++) {
      const a = rot + i * TAU / 5;
      c.path(g => { g.moveTo(37, -14);
        g.quadraticCurveTo(37 + Math.cos(a + .7) * 7, -14 + Math.sin(a + .7) * 7,
          37 + Math.cos(a) * 7.6, -14 + Math.sin(a) * 7.6); }, null, 'soft', 3.4);
    }
    c.circ(37, -14, 2.6, 'dark', null);
    for (let i = 0; i < 4; i++) c.line(30, 2 + i * 5, 44, 2 + i * 5, 'ink', 1.6);
    c.circ(37, -29, 2.4, 'accent', 'ink', 1.2);
    /* keyboard deck */
    c.poly([[-44, 34], [16, 34], [22, 44], [-38, 44]], 'fill', 'ink', 2);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++)
      c.rect(-38 + i * 6.6 + r * 2, 36.4 + r * 4.4, 5, 3, 'paper', 'ink', .8);
  };

  DRAW.motherboard = (c, t) => {
    c.rr(-48, -42, 96, 84, 5, 'soft', 'ink', 2.6);
    /* CPU socket + cooler */
    c.rr(-42, -36, 34, 34, 3, 'paper', 'ink', 2);
    c.circ(-25, -19, 12, 'fill', 'ink', 2);
    const rot = t * TAU * 1.6;
    for (let i = 0; i < 7; i++) {
      const a = rot + i * TAU / 7;
      c.line(-25, -19, -25 + Math.cos(a) * 10.5, -19 + Math.sin(a) * 10.5, 'ink', 3);
    }
    c.circ(-25, -19, 3.6, 'dark', null);
    /* RAM slots with sticks */
    for (let i = 0; i < 4; i++) {
      const x = 2 + i * 10.5;
      c.rect(x, -38, 6.4, 44, i % 2 ? 'fill' : 'dark', 'ink', 1.5);
      for (let j = 0; j < 4; j++) c.rect(x + 1.2, -34 + j * 10, 4, 6, 'metal', null);
    }
    /* PCIe slots + chipset + caps */
    for (const y of [16, 27]) {
      c.rect(-42, y, 58, 6, 'dark', 'ink', 1.5);
      for (let i = 0; i < 9; i++) c.line(-38 + i * 6.4, y, -38 + i * 6.4, y + 6, 'metal', 1.4);
    }
    c.rr(24, 12, 18, 18, 2, 'dark', 'ink', 1.8);
    c.fitText('PCH', 33, 21, 7.5, 16, 'paper');
    for (const [x, y] of [[-2, -32], [-2, -20], [22, -2], [34, -2]]) {
      c.circ(x, y, 4.6, 'metal', 'ink', 1.5);
      c.line(x - 3, y, x + 3, y, 'ink', 1.4);
    }
    /* rear I/O ports */
    for (let i = 0; i < 3; i++) c.rect(-48, -34 + i * 0, 0, 0, null, null);
    c.rr(28, 31, 16, 7, 2, 'paper', 'ink', 1.5);
    c.fitText('USB', 36, 34.5, 6.5, 15, 'ink');
    for (const [x, y] of [[-43, -37], [43, -37], [-43, 37], [43, 37]]) c.screwHead(x, y, 3.2);
    /* traces */
    c.path(g => { g.moveTo(-8, -2); g.lineTo(14, -2); g.lineTo(14, 10); }, null, 'paper', 2);
    c.path(g => { g.moveTo(-42, 8); g.lineTo(-16, 8); g.lineTo(-16, 14); }, null, 'paper', 2);
  };

  DRAW.battery = (c, t) => {
    /* cylindrical cell, charge level = t, plates inside the cut band */
    c.rr(-42, -20, 78, 40, 7, 'fill', 'ink', 2.6);
    c.rect(36, -9, 8, 18, 'metal', 'ink', 2); /* positive nub */
    const charge = .18 + .78 * easeInOut(clamp(c.p)) + .015 * Math.sin(t * TAU * .8);
    c.ctx.save();
    c.ctx.beginPath(); c.ctx.rect(-38, -16, 70 * charge, 32); c.ctx.clip();
    c.rect(-38, -16, 70, 32, 'accent', null);
    c.ctx.restore();
    /* internal plate stack visible over the charge */
    for (let i = 0; i < 6; i++) c.line(-30 + i * 11, -16, -30 + i * 11, 16, 'ink', 1.5);
    c.rr(-42, -20, 78, 40, 7, null, 'ink', 2.6);
    c.text('+', 40, -26, 15, 'accent', 'center', 800);
    c.text('−', -38, -26, 15, 'ink', 'center', 800);
    c.fitText('Li-ion', -4, 0, 11, 52, 'paper', 'center', 800);
    /* bolt */
    c.poly([[2, 24], [-6, 38], [0, 38], [-3, 48], [8, 34], [2, 34]], 'accent', 'ink', 1.6);
  };

  /* ---- machines, body, world ---------------------------------------- */
  /* Combustion engine cutaway: head, valves, piston stroking with t,
     connecting rod on the crank, flywheel, exhaust. */
  DRAW.engine = (c, t) => {
    const a = t * TAU * 1.1;                     /* crank angle */
    const crankX = 2, crankY = 26, crankR = 13;
    const pinX = crankX + Math.cos(a) * crankR, pinY = crankY + Math.sin(a) * crankR;
    const pistonY = -16 + Math.sin(a) * 9;
    /* block + oil pan */
    c.path(g => { g.moveTo(-34, -34); g.lineTo(38, -34); g.lineTo(38, 30);
      g.lineTo(24, 42); g.lineTo(-22, 42); g.lineTo(-34, 30); g.closePath(); },
      'fill', 'ink', 2.6);
    c.hatch(g => g.rect(-34, 30, 72, 12), 6, 'ink');
    /* cylinder bore (cut) */
    c.rect(-16, -34, 36, 44, 'paper', 'ink', 2);
    /* head + valves + spark plug */
    c.rr(-38, -46, 80, 13, 4, 'metal', 'ink', 2.2);
    for (const x of [-8, 14]) {
      c.line(x, -33, x, -24, 'ink', 3);
      c.poly([[x - 6, -24], [x + 6, -24], [x, -18]], 'dark', 'ink', 1.4);
    }
    c.rect(0, -56, 7, 12, 'paper', 'ink', 1.8);
    c.line(3.5, -56, 3.5, -62, 'ink', 2.4);
    const spark = Math.sin(a) > .92;
    if (spark) {
      c.poly([[0, -20], [7, -20], [3, -12]], 'accent', null);
    }
    /* piston + rings + rod */
    c.rr(-14, pistonY - 8, 32, 17, 3, 'metal', 'ink', 2.2);
    for (const dy of [-4, 0]) c.line(-14, pistonY + dy, 18, pistonY + dy, 'ink', 1.6);
    c.circ(2, pistonY + 4, 3.6, 'dark', null);
    c.line(2, pistonY + 4, pinX, pinY, 'accent', 6);
    c.circ(pinX, pinY, 4.4, 'dark', 'ink', 1.6);
    /* crankshaft + counterweight + flywheel */
    c.circ(crankX, crankY, 17, 'soft', 'ink', 2);
    c.path(g => { g.arc(crankX, crankY, 17, a + 2.2, a + 4.1); g.closePath(); }, 'dark', 'ink', 1.6);
    c.circ(crankX, crankY, 4.6, 'metal', 'ink', 1.6);
    c.circ(39, 26, 13, 'dark', 'ink', 2.2);
    for (let i = 0; i < 6; i++) {
      const aa = a + i * TAU / 6;
      c.circ(39 + Math.cos(aa) * 8, 26 + Math.sin(aa) * 8, 2.4, 'paper', null);
    }
    /* intake + exhaust */
    c.path(g => { g.moveTo(-38, -40); g.quadraticCurveTo(-52, -38, -50, -22); }, null, 'soft', 7);
    c.path(g => { g.moveTo(42, -38); g.quadraticCurveTo(54, -30, 50, -8); }, null, 'dark', 7);
    c.ctx.save(); c.ctx.globalAlpha *= .35 + .3 * Math.sin(t * TAU * 2.2);
    c.circ(50, 2, 5, 'soft', null); c.circ(54, 10, 7, 'soft', null); c.ctx.restore();
  };

  DRAW['electric-motor'] = (c, t) => {
    const rot = t * TAU * 1.6;
    /* stator housing + cooling fins */
    c.circ(0, 0, 40, 'fill', 'ink', 2.6);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      c.line(Math.cos(a) * 40, Math.sin(a) * 40, Math.cos(a) * 46, Math.sin(a) * 46, 'ink', 3);
    }
    /* windings */
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      c.circ(Math.cos(a) * 30, Math.sin(a) * 30, 7.5, i % 2 ? 'accent' : 'soft', 'ink', 1.8);
      c.circ(Math.cos(a) * 30, Math.sin(a) * 30, 3, 'paper', 'ink', 1.2);
    }
    /* rotor with magnets, turning */
    c.circ(0, 0, 20, 'metal', 'ink', 2.2);
    for (let i = 0; i < 4; i++) {
      const a = rot + i * Math.PI / 2;
      c.path(g => { g.arc(0, 0, 19, a, a + 1.1); g.arc(0, 0, 11, a + 1.1, a, true);
        g.closePath(); }, i % 2 ? 'dark' : 'accent', 'ink', 1.4);
    }
    c.circ(0, 0, 5.5, 'dark', 'ink', 1.6);
    c.line(0, 0, Math.cos(rot) * 5.5, Math.sin(rot) * 5.5, 'paper', 2.4);
    /* terminals */
    c.rect(-16, -52, 9, 10, 'metal', 'ink', 1.6);
    c.rect(7, -52, 9, 10, 'metal', 'ink', 1.6);
    c.text('+', -11.5, -58, 12, 'accent'); c.text('−', 11.5, -58, 12, 'ink');
  };

  /* Anatomical heart: aorta arch, great vessels, chambers, valves.
     Pulses with t (lub-dub: two beats per cycle). */
  DRAW.heart = (c, t) => {
    const beat = Math.pow(Math.max(0, Math.sin(t * TAU * 1.15)), 3) * .05 +
                 Math.pow(Math.max(0, Math.sin(t * TAU * 1.15 + .9)), 3) * .03;
    c.ctx.save(); c.ctx.translate(0, 5); c.ctx.scale(.94 + beat, .94 + beat);
    /* aorta arch + branches */
    c.stroke('accent', 11);
    c.ctx.beginPath(); c.ctx.moveTo(6, -18);
    c.ctx.bezierCurveTo(8, -44, -22, -46, -26, -26); c.ctx.stroke(); c.ctx.setLineDash([]);
    c.stroke('accent', 6);
    for (const x of [-16, -4, 8]) {
      c.ctx.beginPath(); c.ctx.moveTo(x, -40); c.ctx.lineTo(x - 2, -54); c.ctx.stroke();
    }
    c.ctx.setLineDash([]);
    /* pulmonary artery + vena cava */
    c.stroke('soft', 9);
    c.ctx.beginPath(); c.ctx.moveTo(-14, -14);
    c.ctx.bezierCurveTo(-30, -24, -40, -20, -46, -30); c.ctx.stroke(); c.ctx.setLineDash([]);
    c.rr(22, -44, 13, 34, 6, 'soft', 'ink', 2);
    /* body: atria + ventricles tapering to the apex */
    c.path(g => {
      g.moveTo(-30, -16);
      g.bezierCurveTo(-44, 2, -34, 30, -6, 48);
      g.bezierCurveTo(2, 52, 10, 46, 22, 30);
      g.bezierCurveTo(38, 8, 36, -14, 20, -20);
      g.bezierCurveTo(2, -27, -18, -26, -30, -16); g.closePath();
    }, 'accent', 'ink', 2.6);
    /* chamber septum + valve lines */
    c.path(g => { g.moveTo(2, -20); g.quadraticCurveTo(-2, 12, -4, 44); }, null, 'paper', 2.6);
    c.path(g => { g.moveTo(-30, 2); g.quadraticCurveTo(-14, 10, 0, 4); }, null, 'paper', 2.2);
    c.path(g => { g.moveTo(34, 0); g.quadraticCurveTo(18, 8, 4, 3); }, null, 'paper', 2.2);
    /* coronary vessels */
    c.path(g => { g.moveTo(-24, -6); g.quadraticCurveTo(-18, 16, -10, 34); }, null, 'dark', 2.4);
    c.path(g => { g.moveTo(24, -8); g.quadraticCurveTo(18, 12, 8, 30); }, null, 'dark', 2.4);
    c.ctx.save(); c.ctx.globalAlpha *= .5;
    c.path(g => { g.moveTo(-28, -10); g.quadraticCurveTo(-36, 8, -24, 28); }, null, 'paper', 4);
    c.ctx.restore();
    c.ctx.restore();
  };

  /* Eye in section: cornea, iris, pupil tracking t, lens, retina,
     optic nerve, light rays converging on the fovea. */
  DRAW.eye = (c, t) => {
    const look = Math.sin(t * TAU) * 4;
    /* rays */
    c.ctx.save(); c.ctx.globalAlpha *= .75;
    for (const y of [-26, -13, 0, 13, 26]) {
      c.line(-52, y, -30, y * .55, 'accent', 1.8);
      c.line(-24, y * .5, 30, -y * .18, 'accent', 1.8);
    }
    c.ctx.restore();
    /* sclera + retina */
    c.circ(2, 0, 38, 'paper', 'ink', 2.6);
    c.path(g => { g.arc(2, 0, 32, -1.15, 1.15); }, null, 'accent', 5);
    c.path(g => { g.arc(2, 0, 27, -1.05, 1.05); }, null, 'soft', 2.4);
    /* vitreous hint */
    c.ctx.save(); c.ctx.globalAlpha *= .35;
    c.circ(10, 0, 24, 'soft', null); c.ctx.restore();
    /* lens */
    c.path(g => { g.moveTo(-22, -15); g.quadraticCurveTo(-11, 0, -22, 15);
      g.quadraticCurveTo(-30, 0, -22, -15); g.closePath(); }, 'soft', 'ink', 2.2);
    /* iris + pupil */
    c.path(g => { g.moveTo(-31, -20); g.quadraticCurveTo(-24, 0, -31, 20);
      g.lineTo(-27, 20); g.quadraticCurveTo(-21, 0, -27, -20); g.closePath(); },
      'accent', 'ink', 1.8);
    c.ell(-27 + look * .3, look, 3.4, 8.5, 'dark', null);
    /* cornea bulge */
    c.path(g => { g.moveTo(-33, -21); g.quadraticCurveTo(-46, 0, -33, 21); }, null, 'ink', 2.6);
    /* optic nerve */
    c.path(g => { g.moveTo(36, -8); g.lineTo(52, -12); g.lineTo(52, 12); g.lineTo(36, 8);
      g.closePath(); }, 'soft', 'ink', 2);
    for (const y of [-5, 0, 5]) c.line(38, y, 50, y * 1.5, 'ink', 1.3);
    /* eyelids */
    c.path(g => { g.moveTo(-44, -26); g.quadraticCurveTo(-6, -48, 34, -30); }, null, 'ink', 3.4);
    c.path(g => { g.moveTo(-44, 26); g.quadraticCurveTo(-6, 48, 34, 30); }, null, 'ink', 3.4);
  };

  DRAW.plant = (c, t) => {
    const sway = Math.sin(t * TAU) * 2.4;
    /* soil line + roots */
    c.line(-48, 26, 48, 26, 'ink', 2.6);
    c.hatch(g => g.rect(-48, 26, 96, 22), 7, 'ink');
    const roots = [[0, 26, -16, 44], [0, 26, 0, 48], [0, 26, 17, 43],
      [-8, 34, -26, 40], [9, 33, 27, 38]];
    for (const [x1, y1, x2, y2] of roots)
      c.path(g => { g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) / 2, y1 + 8, x2, y2); },
        null, 'soft', 2.6);
    /* stem with xylem line */
    c.path(g => { g.moveTo(0, 26); g.quadraticCurveTo(sway, -6, sway * 1.6, -30); },
      null, 'accent', 5);
    c.path(g => { g.moveTo(0, 26); g.quadraticCurveTo(sway, -6, sway * 1.6, -30); },
      null, 'paper', 1.6);
    /* leaves with veins, growing in with t */
    const grow = .55 + .45 * easeOut(clamp(c.p / .7));
    const leaf = (x, y, dir, s) => {
      c.ctx.save(); c.ctx.translate(x, y); c.ctx.scale(dir * s * grow, s * grow);
      c.path(g => { g.moveTo(0, 0); g.quadraticCurveTo(16, -14, 34, -8);
        g.quadraticCurveTo(20, 8, 0, 0); g.closePath(); }, 'soft', 'ink', 2);
      c.path(g => { g.moveTo(1, -1); g.quadraticCurveTo(16, -6, 31, -8); }, null, 'ink', 1.5);
      for (let i = 1; i <= 3; i++)
        c.line(6 + i * 7, -3 - i, 11 + i * 7, -9 - i, 'ink', 1.1);
      c.ctx.restore();
    };
    leaf(sway * .4, 8, -1, 1); leaf(sway * .8, -6, 1, 1.05);
    leaf(sway * 1.2, -18, -1, .8); leaf(sway * 1.5, -27, 1, .62);
    /* flower */
    const fx = sway * 1.6, fy = -38;
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + t * .6;
      c.ell(fx + Math.cos(a) * 8, fy + Math.sin(a) * 8, 7, 4.4, 'accent', 'ink', 1.6, a);
    }
    c.circ(fx, fy, 5, 'paper', 'ink', 1.8);
    /* sun rays + water drop travelling up the stem */
    c.ctx.save(); c.ctx.globalAlpha *= .8;
    for (const [x, y] of [[-40, -42], [-30, -30], [38, -44]]) {
      c.line(x, y, x + 7, y + 7, 'accent', 2.4);
    }
    c.ctx.restore();
    const dy = lerp(24, -26, (t * .35) % 1);
    c.circ(sway * (26 - dy) / 52, dy, 3, 'soft', 'ink', 1.2);
  };

  DRAW.bridge = (c, t) => {
    /* water */
    for (let r = 0; r < 2; r++) {
      c.path(g => {
        g.moveTo(-50, 38 + r * 9);
        for (let x = -50; x < 50; x += 12.5)
          g.quadraticCurveTo(x + 6.25, 33 + r * 9 + Math.sin(t * TAU + x) * 1.4, x + 12.5, 38 + r * 9);
      }, null, 'soft', 2.4);
    }
    /* abutments + piers */
    c.poly([[-50, 12], [-38, 12], [-34, 36], [-50, 36]], 'soft', 'ink', 2);
    c.poly([[38, 12], [50, 12], [50, 36], [34, 36]], 'soft', 'ink', 2);
    for (const x of [-26, 26]) {
      c.rect(x - 4, 12, 8, 26, 'fill', 'ink', 2);
      c.hatch(g => g.rect(x - 4, 26, 8, 12), 4.5, 'ink');
    }
    /* deck with road markings */
    c.rect(-50, 6, 100, 7, 'dark', 'ink', 2.2);
    for (let i = 0; i < 7; i++) c.rect(-44 + i * 14, 8.8, 7, 1.8, 'paper', null);
    /* towers */
    for (const x of [-26, 26]) {
      c.rect(x - 3.4, -42, 6.8, 48, 'fill', 'ink', 2.2);
      c.line(x - 3.4, -24, x + 3.4, -24, 'ink', 2);
      c.line(x - 3.4, -6, x + 3.4, -6, 'ink', 2);
    }
    /* main cable + suspenders */
    const cableY = x => {
      const ax = Math.abs(x);
      return ax <= 26 ? -42 + 40 * Math.pow(1 - ax / 26, 2) * .92 + 2
                      : lerp(-40, 4, (ax - 26) / 24);
    };
    c.path(g => {
      g.moveTo(-50, 4);
      for (let x = -50; x <= 50; x += 4) g.lineTo(x, cableY(x));
    }, null, 'accent', 3.2);
    for (let x = -44; x <= 44; x += 8) {
      if (Math.abs(Math.abs(x) - 26) < 4) continue;
      c.line(x, cableY(x), x, 6, 'ink', 1.4);
    }
    /* car crossing with t */
    const carX = lerp(-44, 38, (t * .22) % 1);
    c.rr(carX, -4, 17, 7, 2.4, 'accent', 'ink', 1.8);
    c.poly([[carX + 3, -4], [carX + 6, -9], [carX + 12, -9], [carX + 14, -4]], 'accent', 'ink', 1.8);
    c.circ(carX + 4, 3.4, 2.8, 'dark', null); c.circ(carX + 13, 3.4, 2.8, 'dark', null);
  };

  DRAW.plane = (c, t) => {
    const bob = Math.sin(t * TAU * .9) * 1.6;
    c.ctx.save(); c.ctx.translate(0, bob);
    /* fuselage */
    c.path(g => {
      g.moveTo(-46, 8);
      g.quadraticCurveTo(-48, -6, -34, -9);
      g.lineTo(26, -12);
      g.quadraticCurveTo(48, -10, 50, 0);
      g.quadraticCurveTo(46, 10, 24, 12);
      g.lineTo(-34, 13); g.quadraticCurveTo(-45, 13, -46, 8); g.closePath();
    }, 'fill', 'ink', 2.6);
    /* tail fin + tailplane */
    c.poly([[-44, -6], [-48, -34], [-34, -33], [-26, -10]], 'accent', 'ink', 2.2);
    c.poly([[-44, 10], [-30, 11], [-36, 24], [-50, 22]], 'soft', 'ink', 2);
    /* wing + engine nacelle with spinning fan */
    c.poly([[-4, 10], [14, 10], [2, 38], [-16, 36]], 'soft', 'ink', 2.2);
    c.rr(-8, 22, 24, 11, 5.5, 'dark', 'ink', 2);
    c.ell(16, 27.5, 3.6, 5.5, 'paper', 'ink', 1.8);
    const rot = t * TAU * 4;
    for (let i = 0; i < 3; i++) {
      const a = rot + i * TAU / 3;
      c.line(16, 27.5, 16 + Math.cos(a) * 1.8, 27.5 + Math.sin(a) * 4.6, 'ink', 1.8);
    }
    /* windows, door, cockpit, cheatline */
    for (let i = 0; i < 8; i++) c.circ(-26 + i * 7.6, -3, 2.3, 'dark', null);
    c.rr(30, -8, 8, 17, 3, null, 'ink', 1.8);
    c.path(g => { g.moveTo(36, -11); g.quadraticCurveTo(46, -9, 48, -3);
      g.lineTo(38, -3); g.closePath(); }, 'dark', 'ink', 1.6);
    c.line(-44, 5, 44, 5, 'accent', 2.6);
    /* rivet row + cargo door */
    for (let i = 0; i < 10; i++) c.circ(-38 + i * 8, 10.4, .9, 'ink', null);
    c.rr(-20, 6, 13, 6, 2, null, 'ink', 1.3);
    c.ctx.restore();
    /* speed lines */
    c.ctx.save(); c.ctx.globalAlpha *= .55;
    for (const [y, len] of [[-18, 16], [2, 22], [20, 13]]) {
      const x = -50 + ((t * 90 + y * 3) % 26);
      c.line(x, y, x + len, y, 'soft', 2.4);
    }
    c.ctx.restore();
  };

  DRAW.rocket = (c, t) => {
    const bob = Math.sin(t * TAU * .9) * 1.8;
    c.ctx.save(); c.ctx.translate(0, bob);
    /* flame, flickering */
    const fl = 16 + Math.sin(t * TAU * 9) * 4 + Math.sin(t * TAU * 23) * 2;
    c.poly([[-9, 34], [0, 34 + fl], [9, 34]], 'accent', 'ink', 1.8);
    c.poly([[-4.5, 34], [0, 34 + fl * .62], [4.5, 34]], 'paper', null);
    /* fins */
    c.poly([[-15, 8], [-32, 36], [-14, 34]], 'accent', 'ink', 2.2);
    c.poly([[15, 8], [32, 36], [14, 34]], 'accent', 'ink', 2.2);
    /* body with tank bands (cutaway levels) */
    c.path(g => {
      g.moveTo(0, -50);
      g.quadraticCurveTo(17, -30, 16, 6); g.lineTo(15, 34); g.lineTo(-15, 34);
      g.lineTo(-16, 6); g.quadraticCurveTo(-17, -30, 0, -50); g.closePath();
    }, 'fill', 'ink', 2.6);
    c.line(-16, -16, 16, -16, 'ink', 1.8);
    c.line(-15.6, 12, 15.6, 12, 'ink', 1.8);
    /* propellant levels */
    c.ctx.save();
    c.ctx.beginPath(); c.ctx.rect(-15, -15, 30, 26); c.ctx.clip();
    c.rect(-15, -15 + 26 * (1 - .75 * clamp(c.p)), 30, 26, 'soft', null);
    c.ctx.restore();
    c.ctx.save();
    c.ctx.beginPath(); c.ctx.rect(-15, 13, 30, 20); c.ctx.clip();
    c.rect(-15, 13 + 20 * (1 - .6 * clamp(c.p)), 30, 20, 'accent', null);
    c.ctx.restore();
    /* window + nose stripe + nozzle */
    c.circ(0, -30, 7.5, 'paper', 'ink', 2.2);
    c.circ(-2.4, -32.4, 2.4, 'soft', null);
    c.path(g => { g.moveTo(-11, -38); g.quadraticCurveTo(0, -43, 11, -38); }, null, 'accent', 3.4);
    c.poly([[-10, 34], [10, 34], [14, 44], [-14, 44]], 'dark', 'ink', 2);
    c.ctx.restore();
    /* stars / exhaust puffs */
    for (const [x, y] of [[-40, -38], [38, -26], [-36, 6], [42, 14]])
      c.poly([[x, y - 4], [x + 1.6, y - 1.6], [x + 4, y], [x + 1.6, y + 1.6],
        [x, y + 4], [x - 1.6, y + 1.6], [x - 4, y], [x - 1.6, y - 1.6]], 'soft', null);
  };

  DRAW.bulb = (c, t) => {
    const glow = (.35 + .65 * easeOut(clamp(c.p / .6))) * (.88 + .12 * Math.sin(t * TAU * 1.3));
    c.ctx.save(); c.ctx.globalAlpha *= .18 * glow;
    c.circ(0, -14, 42, 'accent', null); c.ctx.restore();
    /* rays */
    c.ctx.save(); c.ctx.globalAlpha *= glow;
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + .39;
      if (Math.sin(a) > .72) continue; /* keep the base clear */
      c.line(Math.cos(a) * 36, -14 + Math.sin(a) * 36,
             Math.cos(a) * 45, -14 + Math.sin(a) * 45, 'accent', 3.4);
    }
    c.ctx.restore();
    /* glass envelope */
    c.path(g => {
      g.arc(0, -14, 29, Math.PI * .72, Math.PI * 2.28);
      g.lineTo(13, 22); g.lineTo(-13, 22); g.closePath();
    }, 'paper', 'ink', 2.6);
    /* filament on support wires, lit with t */
    c.line(-9, 22, -6, 2, 'ink', 2); c.line(9, 22, 6, 2, 'ink', 2);
    c.path(g => {
      g.moveTo(-9, -2);
      for (let i = 1; i <= 6; i++) g.lineTo(-9 + i * 3, -2 + (i % 2 ? -7 : 0));
    }, null, 'accent', 2.6 + glow * 1.6);
    c.ctx.save(); c.ctx.globalAlpha *= .5;
    c.path(g => { g.moveTo(-19, -30); g.quadraticCurveTo(-25, -14, -18, 2); }, null, 'soft', 4);
    c.ctx.restore();
    /* screw base */
    for (let i = 0; i < 3; i++)
      c.rr(-13, 22 + i * 7, 26, 6, 3, 'metal', 'ink', 1.8);
    c.poly([[-7, 43], [7, 43], [0, 51]], 'dark', 'ink', 1.8);
  };

  DRAW.gears = (c, t) => {
    const a = t * TAU * .55;
    /* three meshing gears: ratios from tooth counts, directions alternate */
    c.gear(-24, 14, 27, 14, a, 'metal');
    c.gear(13, -12, 20, 10, -a * 14 / 10 + .31, 'soft');
    c.gear(34, 24, 15, 8, a * 14 / 8 + .2, 'accent');
    /* axles + frame posts */
    for (const [x, y] of [[-24, 14], [13, -12], [34, 24]]) {
      c.line(x, y, x, 48, 'ink', 2, [4, 4]);
    }
    c.line(-48, 48, 48, 48, 'ink', 2.6);
    /* rotation arrows */
    c.path(g => g.arc(-24, 14, 34, -2.4, -1.5), null, 'accent', 2.6);
    c.poly([[-24 + Math.cos(-1.5) * 34, 14 + Math.sin(-1.5) * 34],
      [-24 + Math.cos(-1.5) * 34 - 7, 14 + Math.sin(-1.5) * 34 - 2],
      [-24 + Math.cos(-1.5) * 34 - 1, 14 + Math.sin(-1.5) * 34 + 6]], 'accent', null);
  };

  DRAW.pulleys = (c, t) => {
    const rot = t * TAU * .6;
    /* support beam + hangers */
    c.rect(-48, -46, 96, 7, 'dark', 'ink', 2);
    for (let i = 0; i < 6; i++) c.line(-42 + i * 16, -46, -36 + i * 16, -39, 'paper', 1.6);
    const wheel = (x, y, r, dir) => {
      c.line(x, -39, x, y - r, 'ink', 3.4);
      c.circ(x, y, r, 'fill', 'ink', 2.6);
      c.circ(x, y, r * .78, null, 'ink', 1.6); /* groove */
      for (let i = 0; i < 5; i++) {
        const a = dir * rot * (26 / r) + i * TAU / 5;
        c.line(x, y, x + Math.cos(a) * r * .74, y + Math.sin(a) * r * .74, 'ink', 3);
      }
      c.circ(x, y, r * .2, 'metal', 'ink', 1.8);
    };
    /* belt between the two wheels */
    c.line(-26, -18 - 24, 24, -8 - 15, 'accent', 3.4);
    c.line(-26, -18 + 24, 24, -8 + 15, 'accent', 3.4);
    wheel(-26, -18, 24, 1);
    wheel(24, -8, 15, 1);
    /* rope + hook + load rising with t */
    const lift = easeInOut(clamp(c.p)) * 12 + Math.sin(t * TAU * .5) * 1.2;
    c.line(39, -8, 39, 22 - lift, 'ink', 2.6);
    c.path(g => { g.arc(39, 26 - lift, 4.6, Math.PI * .9, Math.PI * 2.3); }, null, 'ink', 2.8);
    c.rr(24, 30 - lift, 30, 17, 3, 'soft', 'ink', 2.2);
    c.hatch(g => g.rect(24, 30 - lift, 30, 17), 6, 'ink');
    c.fitText('LOAD', 39, 38.5 - lift, 8, 27, 'ink', 'center', 800);
    /* free rope end on the big wheel */
    c.line(-50, -18, -50, 18, 'ink', 2.6);
    c.circ(-50, 22, 4, 'accent', 'ink', 1.6);
  };

  DRAW.spring = (c, t) => {
    const squeeze = 1 - .28 * Math.pow(Math.max(0, Math.sin(t * TAU * .8)), 1.5);
    c.rect(-26, -46, 52, 8, 'dark', 'ink', 2);
    const top = -38, bot = top + 72 * squeeze;
    c.path(g => {
      g.moveTo(0, top);
      const coils = 7;
      for (let i = 1; i <= coils * 2; i++)
        g.lineTo(i % 2 ? 20 : -20, top + (bot - top) * i / (coils * 2));
      g.lineTo(0, bot);
    }, null, 'metal', 5);
    c.path(g => {
      g.moveTo(0, top);
      const coils = 7;
      for (let i = 1; i <= coils * 2; i++)
        g.lineTo(i % 2 ? 20 : -20, top + (bot - top) * i / (coils * 2));
      g.lineTo(0, bot);
    }, null, 'ink', 1.6);
    c.rect(-26, bot, 52, 8, 'dark', 'ink', 2);
    c.line(36, top, 36, bot, 'accent', 2, [4, 3]);
    c.poly([[36, bot], [31, bot - 7], [41, bot - 7]], 'accent', null);
  };

  DRAW.wire = (c, t) => {
    const ctx = c.ctx;
    for (const [dy, role] of [[-7, 'accent'], [0, 'dark'], [7, 'soft']]) {
      c.stroke(role, 4.6);
      ctx.beginPath(); ctx.moveTo(-48, 14 + dy);
      ctx.bezierCurveTo(-18, -22 + dy, 16, 26 + dy, 46, -12 + dy); ctx.stroke();
      ctx.setLineDash([]);
    }
    /* current pulses travelling along the middle conductor */
    for (let i = 0; i < 4; i++) {
      const p = (t * .55 + i / 4) % 1;
      const x = lerp(-48, 46, p), y = Math.sin(p * Math.PI * 1.7) * 17 * (1 - p * .3);
      c.circ(x, y, 3.2, 'accent', 'ink', 1.2);
    }
    c.rr(-52, 2, 10, 24, 3, 'fill', 'ink', 2);
    c.rr(42, -24, 10, 24, 3, 'fill', 'ink', 2);
  };

  /* ---- single component ---------------------------------------------- */
  function draw(ctx, comp, opts) {
    const o = opts || {};
    const { seconds, p: prog } = timing(o);
    const size = o.size || 160;
    const kind = normalizeKind(comp && comp.kind, comp && comp.label, comp && comp.id);
    ctx.save();
    ctx.translate(o.x || 0, o.y || 0);
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (o.highlight || (comp && comp.highlight)) {
      const pulse = .55 + .45 * Math.sin(seconds * TAU * 1.1);
      ctx.save(); ctx.globalAlpha *= pulse;
      ctx.strokeStyle = (o.palette && o.palette.accent) || DEFAULT_PALETTE.accent;
      ctx.lineWidth = Math.max(1.6, size * .016);
      ctx.setLineDash([size * .05, size * .035]);
      ctx.lineDashOffset = -seconds * size * .07; /* ring marches, never static */
      const r = size * .58;
      ctx.beginPath(); ctx.roundRect(-r, -r * .72, r * 2, r * 1.44, size * .07); ctx.stroke();
      ctx.restore();
    }
    ctx.scale(size / 100, size / 100);
    const c = pen(ctx, o.palette, seconds, comp, o.variant, prog);
    /* custom draw(ctx, pen, tSeconds, comp): pen.p = beat progress */
    if (comp && typeof comp.draw === 'function') comp.draw(ctx, c, seconds, comp);
    else if (comp && Array.isArray(comp.parts) && comp.parts.length) drawParts(c, comp.parts);
    else if (kind && DRAW[kind]) DRAW[kind](c, seconds, comp || {});
    else drawUnknown(c, comp || {});
    ctx.restore();
    return kind;
  }

  function extract(scene) {
    if (!scene) return null;
    const lists = [
      scene.lemo && scene.lemo.components,
      scene.styleScene && scene.styleScene.components,
      scene.styleScene && scene.styleScene.model && scene.styleScene.model.components,
      scene.lemo && scene.lemo.model && scene.lemo.model.components,
      scene.components,
    ];
    for (const list of lists) if (Array.isArray(list) && list.length) return list;
    return null;
  }

  /* ---- exploded / section layout with callouts ----------------------- */
  function dimensionH(ctx, x0, x1, y, text, P, u, progress) {
    const p = easeInOut(clamp(progress == null ? 1 : progress));
    if (p <= 0) return;
    ctx.save();
    ctx.strokeStyle = P.ink; ctx.fillStyle = P.ink; ctx.lineWidth = 1;
    for (const x of [x0, x1]) {
      ctx.beginPath(); ctx.moveTo(x, y - u * .016); ctx.lineTo(x, y + u * .016); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(lerp(x0, x1, p), y); ctx.stroke();
    for (const [x, dir] of [[x0, 1], [x1, -1]]) {
      if (dir < 0 && p < 1) continue;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + dir * u * .02, y - u * .008);
      ctx.lineTo(x + dir * u * .02, y + u * .008); ctx.closePath(); ctx.fill();
    }
    if (text && p > .6) {
      ctx.font = `700 ${u * .021}px 'Courier New', monospace`;
      ctx.textAlign = 'center';
      if (P.halo) { ctx.lineWidth = 4; ctx.strokeStyle = P.halo; ctx.lineJoin = 'round';
        ctx.strokeText(text, (x0 + x1) / 2, y - u * .014); }
      ctx.fillStyle = P.label; ctx.fillText(text, (x0 + x1) / 2, y - u * .014);
    }
    ctx.restore();
  }
  function dimensionV(ctx, x, y0, y1, text, P, u, progress) {
    const p = easeInOut(clamp(progress == null ? 1 : progress));
    if (p <= 0) return;
    ctx.save();
    ctx.strokeStyle = P.ink; ctx.fillStyle = P.ink; ctx.lineWidth = 1;
    for (const y of [y0, y1]) {
      ctx.beginPath(); ctx.moveTo(x - u * .016, y); ctx.lineTo(x + u * .016, y); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, lerp(y0, y1, p)); ctx.stroke();
    for (const [y, dir] of [[y0, 1], [y1, -1]]) {
      if (dir < 0 && p < 1) continue;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x - u * .008, y + dir * u * .02);
      ctx.lineTo(x + u * .008, y + dir * u * .02); ctx.closePath(); ctx.fill();
    }
    if (text && p > .6) {
      ctx.translate(x - u * .02, (y0 + y1) / 2); ctx.rotate(-Math.PI / 2);
      ctx.font = `700 ${u * .021}px 'Courier New', monospace`;
      ctx.textAlign = 'center';
      if (P.halo) { ctx.lineWidth = 4; ctx.strokeStyle = P.halo; ctx.lineJoin = 'round';
        ctx.strokeText(text, 0, 0); }
      ctx.fillStyle = P.label; ctx.fillText(text, 0, 0);
    }
    ctx.restore();
  }

  function wrapLabel(ctx, text, maxW, maxLines) {
    const words = String(text).split(/\s+/).filter(Boolean);
    const lines = []; let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines.slice(0, maxLines || 2);
  }

  /* Draw a whole components[] scene: exploded rows by layer (teardown)
     or section stack / authored placement (hardcore-info), with leader
     lines, labels, highlight and dimension lines. Returns placements. */
  function drawComponents(ctx, components, opts) {
    const o = opts || {};
    const st = o.st;
    const { seconds: t, p: prog } = timing(o.t == null && o.progress == null
      ? Object.assign({}, o, { t: 1 }) : o);
    const variant = o.variant || 'teardown';
    const P = Object.assign({}, DEFAULT_PALETTE, o.palette || {});
    const area = o.area || {
      x: st.x, y: st.y, width: st.width,
      height: Math.max(st.height, st.noteY - st.y - st.u * .11),
    };
    /* Portrait hardcore: the width dimension sits below the stack and
       used to strike through the note line. Reserve its band by ending
       the stack higher (parts are rowFit-bound, so they keep their
       size; rows just tighten) — dimension, note and the caption zone
       below stay clear of each other. */
    if (!o.area && variant === 'hardcore' && st.vertical && o.widthLabel) {
      area.height = Math.min(area.height,
        Math.max(st.height * .8, st.noteY - st.u * .16 - area.y));
    }
    const comps = (components || []).map((comp, i) => Object.assign({}, comp, {
      _i: i, layer: comp.layer == null ? i : comp.layer,
    }));
    const free = variant === 'hardcore' &&
      comps.every(comp => comp.x != null && comp.y != null);
    const layers = [...new Set(comps.map(comp => comp.layer))].sort((a, b) => a - b);
    const rows = Math.max(layers.length, 1);
    const axisX = area.x + area.width * (st.vertical ? .31 : .34);
    const labelX = area.x + area.width * (st.vertical ? .63 : .64);
    const labelW = area.x + area.width - labelX;
    const rowGap = area.height / rows;
    const maxRow = Math.max(...layers.map(layer =>
      comps.filter(comp => comp.layer === layer).length), 1);
    /* widest row must fit between the stage edge and the label column */
    const rowFit = Math.min(labelX - st.u * .04 - axisX, axisX - area.x - st.u * .01) /
      ((maxRow - 1) / 2 * 1.04 + .58);
    const baseSize = Math.min(rowGap * (rows >= 6 ? 2.05 : rows === 5 ? 1.65 : 1.3), area.width * (st.vertical ? .4 : .38),
      free ? Infinity : rowFit);
    /* overall explode follows progress; each row also has its own
       spread/cue phase below so layers separate as narration reaches them */
    const explode = easeInOut(cuePhase(prog, .02, .8));
    const cy = area.y + area.height / 2;

    const placed = comps.map(comp => {
      const row = layers.indexOf(comp.layer);
      const rowComps = comps.filter(other => other.layer === comp.layer);
      const idx = rowComps.indexOf(comp);
      const sizeOf = other => other.size != null
        ? Math.min(st.width, st.height) * other.size / 100
        : baseSize * clamp(other.scale == null ? 1 : other.scale, .2, 3);
      const size = sizeOf(comp);
      const rowSize = Math.max(...rowComps.map(sizeOf));
      /* reveal phase: narration cue if authored (compressed so late
         layers and their labels finish inside the beat), else spread */
      const cue = compressCue(comp.cueAt != null ? comp.cueAt
        : (o.cues && comp.word != null && o.cues[comp.word] != null
            ? o.cues[comp.word] : null));
      const raw = cue != null ? cuePhase(prog, cue, .16)
                              : spreadPhase(prog, row, rows);
      const rowExplode = easeInOut(raw);
      let x, y;
      if (free) {
        x = area.x + comp.x / 100 * area.width;
        y = area.y + comp.y / 100 * area.height + (1 - easeOut(raw)) * st.u * .05;
      } else {
        const rowY = area.y + rowGap * (row + .5);
        const e = variant === 'teardown'
          ? Math.max(.16 + .84 * Math.max(explode * .55, rowExplode),
                     Math.min(1, size * .72 / rowGap))
          : .45 + .55 * Math.max(explode * .55, rowExplode);
        y = cy + (rowY - cy) * e;
        if (comp.pin && comp.y != null) y = area.y + comp.y / 100 * area.height;
        x = comp.x != null
          ? area.x + comp.x / 100 * area.width
          : axisX + (idx - (rowComps.length - 1) / 2) * rowSize * 1.04;
      }
      /* hero (first layer) is present from p≈0 — the assembled shell the
         stack explodes from — instead of an empty stage until its cue;
         its label still arrives on cue */
      const alpha = Math.max(easeOut(clamp(raw * 1.5)), row === 0 ? .82 : 0);
      /* idle float once revealed: parts hover, plates follow the row */
      const floatY = alpha > .4
        ? Math.sin(t * 1.05 + row * 1.9 + idx * .8) * st.u * .0045 * alpha : 0;
      const floatX = alpha > .4
        ? Math.cos(t * .83 + row * 2.4 + idx) * st.u * .0028 * alpha : 0;
      return { comp, x: x + floatX, y: y + floatY, size, row, alpha, raw, cue,
               kind: normalizeKind(comp.kind, comp.label, comp.id) };
    }).sort((a, b) => a.row - b.row || a.x - b.x);

    /* exploded axis */
    if (!free && placed.length > 1) {
      ctx.save();
      ctx.strokeStyle = P.leader; ctx.lineWidth = 1;
      ctx.setLineDash([st.u * .012, st.u * .012]);
      ctx.lineDashOffset = -t * st.u * .02;
      ctx.beginPath();
      ctx.moveTo(axisX, area.y + rowGap * .18);
      ctx.lineTo(axisX, area.y + area.height - rowGap * .18);
      ctx.stroke(); ctx.restore();
    }

    /* floating plate per row (teardown) / section hatch (hardcore) */
    if (!free) {
      for (const layer of layers) {
        const rowPlaced = placed.filter(p => p.comp.layer === layer);
        if (!rowPlaced.length || rowPlaced[0].alpha <= 0) continue;
        const y = rowPlaced[0].y, size = Math.max(...rowPlaced.map(p => p.size));
        const x0 = Math.min(...rowPlaced.map(p => p.x)) - size * .56;
        const x1 = Math.max(...rowPlaced.map(p => p.x)) + size * .56;
        if (variant === 'teardown') {
          const py = y + size * .3, skew = size * .09, ph = size * .15;
          ctx.save(); ctx.globalAlpha = rowPlaced[0].alpha;
          const plate = (dy, col) => {
            ctx.fillStyle = col; ctx.beginPath();
            ctx.moveTo(x0 + skew, py + dy); ctx.lineTo(x1 + skew, py + dy);
            ctx.lineTo(x1 - skew, py + ph + dy); ctx.lineTo(x0 - skew, py + ph + dy);
            ctx.closePath(); ctx.fill();
          };
          plate(st.u * .014, P.dark); plate(0, P.metal);
          ctx.strokeStyle = P.leader; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x0 + skew, py); ctx.lineTo(x1 + skew, py);
          ctx.lineTo(x1 - skew, py + ph); ctx.lineTo(x0 - skew, py + ph);
          ctx.closePath(); ctx.stroke();
          ctx.fillStyle = 'rgba(0,0,0,.3)';
          for (const p of rowPlaced) {
            ctx.beginPath();
            ctx.ellipse(p.x, py + ph * .4, p.size * .34, p.size * .05, 0, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        } else if (rowPlaced.some(p => p.comp.highlight)) {
          const p = rowPlaced.find(q => q.comp.highlight) || rowPlaced[0];
          ctx.save(); ctx.globalAlpha = .75 * p.alpha;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * .62, 0, TAU); ctx.clip();
          ctx.strokeStyle = P.leader; ctx.lineWidth = 1;
          for (let d = -p.size; d < p.size; d += st.u * .018) {
            ctx.beginPath();
            ctx.moveTo(p.x + d, p.y - p.size * .7);
            ctx.lineTo(p.x + d + p.size * .7, p.y + p.size * .7);
            ctx.stroke();
          }
          ctx.restore();
          ctx.save(); ctx.strokeStyle = P.leader; ctx.lineWidth = 1;
          ctx.setLineDash([st.u * .014, st.u * .008, st.u * .004, st.u * .008]);
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * .62, 0, TAU); ctx.stroke();
          ctx.restore();
        }
      }
    }

    /* the parts themselves */
    for (const p of placed) {
      if (p.alpha <= 0) continue;
      draw(ctx, p.comp, { x: p.x, y: p.y, size: p.size, t, progress: prog,
        palette: P, variant, alpha: p.alpha });
      if (p.comp.dimension) {
        dimensionH(ctx, p.x - p.size / 2, p.x + p.size / 2,
          p.y + p.size * .56, String(p.comp.dimension), P, st.u,
          cuePhase(prog, .55, .25));
      }
    }

    /* section line A—A through the highlighted part (hardcore) */
    if (variant === 'hardcore') {
      const hero = placed.find(p => p.comp.highlight) || placed[0];
      if (hero) {
        const lp = easeOut(cuePhase(prog, .3, .4));
        if (lp > 0) {
          ctx.save(); ctx.globalAlpha = lp;
          ctx.strokeStyle = P.accent; ctx.lineWidth = 1.2;
          ctx.setLineDash([st.u * .03, st.u * .012, st.u * .008, st.u * .012]);
          ctx.lineDashOffset = -t * st.u * .03;
          const x0 = area.x + st.u * .01, x1 = area.x + area.width - st.u * .01;
          ctx.beginPath(); ctx.moveTo(x0, hero.y);
          ctx.lineTo(lerp(x0, x1, lp), hero.y); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = P.accent;
          ctx.font = `800 ${st.u * .026}px 'Courier New', monospace`;
          ctx.textAlign = 'left'; ctx.fillText('A', x0, hero.y - st.u * .016);
          if (lp > .9) { ctx.textAlign = 'right'; ctx.fillText('A', x1, hero.y - st.u * .016); }
          ctx.restore();
        }
      }
      if (!free && placed.length > 1) {
        const first = placed[0], last = placed[placed.length - 1];
        const stackLeft = Math.min(...placed.map(p => p.x - p.size * .58));
        dimensionV(ctx, Math.max(area.x + st.u * .035, stackLeft - st.u * .045),
          first.y, last.y, o.dimensionLabel || '100', P, st.u,
          cuePhase(prog, .5, .3));
        dimensionH(ctx, axisX - first.size / 2, axisX + first.size / 2,
          area.y + area.height + st.u * .045, o.widthLabel || null, P, st.u,
          cuePhase(prog, .62, .25));
      }
    }

    /* Labels with leader lines; de-collided in the label column with
       space reserved for EVERY labelled layer from the start (total
       known), so late labels slot into their row instead of pushing
       the column down or never arriving. Label phase starts just
       after its (compressed) cue and completes ~.91 for the last cue. */
    const labelled = placed.filter(p => p.comp.label);
    const minGap = st.u * .056;
    let cursor = -Infinity;
    for (const p of labelled) {
      p.labelY = Math.max(p.y, cursor + minGap);
      cursor = p.labelY;
    }
    const overflow = cursor - (area.y + area.height);
    if (overflow > 0) for (const p of labelled) p.labelY -= overflow;
    labelled.filter(p => p.alpha > 0).forEach((p) => {
      const lp = easeOut(cuePhase(prog,
        (p.cue != null ? p.cue : slotStart(p.row, rows)) + .02, .09));
      if (lp <= 0) return;
      const freeSide = free && p.comp.x >= 50;
      const lx = free ? p.x + (freeSide ? -1 : 1) * p.size * .66 : labelX;
      const ly = free ? p.y : p.labelY;
      const rowRight = Math.max(...placed.filter(q => q.row === p.row).map(q => q.x));
      const inner = !free && p.x < rowRight - 1;
      const sx = inner ? p.x + p.size * .16
        : p.x + (freeSide ? -1 : 1) * p.size * .44;
      const sy = inner ? p.y - p.size * .34 : p.y;
      ctx.save(); ctx.globalAlpha = lp;
      ctx.strokeStyle = P.leader; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx, sy);
      const elbowX = free ? lx + (freeSide ? st.u * .02 : -st.u * .02)
                          : lx - st.u * .055;
      ctx.lineTo(lerp(sx, elbowX, lp), lerp(sy, ly, lp));
      ctx.lineTo(lerp(sx, lx - (freeSide ? -st.u * .012 : st.u * .012), lp), ly);
      ctx.stroke();
      ctx.fillStyle = P.accent;
      ctx.beginPath(); ctx.arc(sx, sy, st.u * .0075, 0, TAU); ctx.fill();
      if (lp > .65) {
        const mono = variant === 'hardcore';
        let fs = st.u * (st.vertical ? .026 : .028);
        const text = mono ? String(p.comp.label).toUpperCase() : String(p.comp.label);
        ctx.font = `700 ${fs}px ${mono ? "'Courier New', monospace" : 'Arial, sans-serif'}`;
        const maxW = free ? st.u * .34 : labelW;
        const lines = wrapLabel(ctx, text, maxW, 2);
        ctx.textAlign = freeSide ? 'right' : 'left';
        ctx.fillStyle = p.comp.highlight ? P.accent : P.label;
        lines.forEach((line, li) => {
          const ty = ly + (li - (lines.length - 1) / 2) * fs * 1.12 + fs * .34;
          if (P.halo) {
            ctx.lineWidth = 3; ctx.strokeStyle = P.halo; ctx.lineJoin = 'round';
            ctx.strokeText(line, lx, ty);
          }
          ctx.fillText(line, lx, ty);
        });
        const sub = p.comp.note ||
          (variant === 'teardown' ? 'LAYER ' + String(p.row + 1).padStart(2, '0') : p.kind);
        if (sub) {
          ctx.fillStyle = P.leader;
          ctx.font = `600 ${st.u * .019}px ${mono ? "'Courier New', monospace" : 'Arial, sans-serif'}`;
          ctx.fillText(mono ? String(sub).toUpperCase() : String(sub),
            lx, ly + lines.length * fs * .62 + st.u * .02);
        }
      }
      ctx.restore();
    });
    return placed;
  }

  /* Ready-made mouse teardown: every named part, in exploded order. */
  function mouseAssembly(lang) {
    const es = lang === 'es';
    const L = (en, esText) => es ? esText : en;
    return [
      { id: 'shell', label: L('Top shell', 'Carcasa superior'), kind: 'mouse-shell', layer: 0, scale: 1.22 },
      { id: 'button-left', label: L('L / R buttons', 'Botones L / R'), kind: 'mouse-button', side: 'left', layer: 1 },
      { id: 'wheel', label: L('Wheel + encoder', 'Rueda + encoder'), kind: 'scroll-wheel', layer: 1, highlight: true, scale: .95 },
      { id: 'button-right', kind: 'mouse-button', side: 'right', layer: 1 },
      { id: 'switch-left', label: L('Microswitches', 'Microinterruptores'), kind: 'switch', layer: 2, scale: .85 },
      { id: 'battery', label: L('Battery', 'Batería'), kind: 'battery', layer: 2 },
      { id: 'switch-right', kind: 'switch', layer: 2, scale: .85 },
      { id: 'pcb', label: L('PCB + MCU', 'PCB + MCU'), kind: 'pcb', layer: 3, scale: 1.28 },
      { id: 'sensor', label: L('Optical sensor', 'Sensor óptico'), kind: 'optical-sensor', layer: 4, scale: .9 },
      { id: 'lens', label: L('Lens', 'Lente'), kind: 'lens', layer: 4, scale: .85 },
      { id: 'base', label: L('Bottom shell', 'Base inferior'), kind: 'mouse-base', layer: 5, scale: 1.22 },
      { id: 'surface', label: L('Surface', 'Superficie'), kind: 'surface', layer: 6, scale: 1.28 },
    ];
  }

  window.VESSemantic = {
    version: 2, cuePhase, compressCue, slotStart, spreadPhase, timing,
    draw, drawComponents, extract, normalizeKind, mouseAssembly, pen,
    kinds: () => Object.keys(DRAW).sort(),
    has: kind => Boolean(DRAW[normalizeKind(kind)]),
    register: (kind, fn) => { DRAW[String(kind).toLowerCase()] = fn; },
  };
})();
