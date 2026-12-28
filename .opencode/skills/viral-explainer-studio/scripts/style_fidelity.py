"""Style-fidelity guardrails for the verified Film styles.

One authored row per style: material, composition, camera, motion,
typography, colour, what-not-to-do, components and transition, plus the
machine checks derived from that row (palette/frame saturation cap,
allowed transitions, signature terms). These are original VES rules
written from each style's medium and category; no upstream STYLE.md
text is reproduced here (those guides stay in the user's local library
and remain the production reference).

Brief/QA validation bounces, with a named fix, on:
  * style-mixing      a foreign style's signature material/term, a
                      declared style that is not the job style, or a
                      transition outside this style's vocabulary;
  * saturation        a palette (or sampled frame) whose mean HSV
                      saturation exceeds this style's cap;
  * missing-transition  no transition declared into the next scene
                      (the final scene is exempt);
  * subject-absent    no subject declared, or the declared subject is
                      nowhere in the brief/components/model.

``docs/style-fidelity-matrix.md`` at the repo root is generated from
this module (``python style_fidelity.py --write-matrix PATH``); a test
keeps the two in sync and checks coverage against film-engines.json.
Renderers and the style recommender are not touched by this module.
"""
import colorsys
import json
import re
import unicodedata
from pathlib import Path

SKILL = Path(__file__).resolve().parents[1]
FIELDS = ('material', 'composition', 'camera', 'motion', 'typography',
          'color', 'avoid', 'components', 'transition')

# slug: (saturation_cap, allowed_transitions, material, composition,
#        camera, motion, typography, color, avoid, components,
#        transition, signature_terms)
# saturation_cap bounds the MEAN HSV saturation of a declared palette.
ROWS = {
'archive-lighttable': (0.35, ('fade', 'slide', 'light-sweep', 'dissolve'),
 'Real archive objects (glass negatives, slides, letters, clippings) '
 'on a cool backlit light table; nothing drawn or generated stands in',
 'Objects at true proportions on the glowing table; one object chosen '
 'per beat, neighbours cropped at the edges',
 'Glide across the table, loupe lands on the object, push through '
 'the lens; inside, a photograph opens into parallax depth',
 'Loupe lands and lifts; inside the glass a negative turns positive, '
 'a line lights up, a number lifts off the page',
 'Mono catalogue numbers/dates/readings pinned to the object; sans '
 'labels on leaders; serif only for the one carried name',
 'Cool near-white table, archive greys and paper tones unregraded, '
 'exactly one signal colour for marks and readings',
 'No invented or generated archive objects, no vintage/sepia filter, '
 'no halftone dots, no charts, no keynote slides',
 'Glass negative, loupe, catalogue tag, leader mark, caption plate',
 'Loupe lifts and glides to the next object; light sweep between '
 'folders',
 ('light table', 'mesa de luz', 'archive photo', 'foto de archivo',
  'glass negative', 'negativo de vidrio', 'loupe', 'lupa de archivo')),
'art-deco': (0.55, ('iris', 'wipe', 'fade', 'curtain'),
 'Flat gilded geometry: sunbursts, chevrons, stepped towers, inlay lines',
 'Strict bilateral symmetry around a central tower or figure',
 'Locked frontal or slow symmetrical dolly; no handheld drift',
 'Ornaments unfold in mirrored pairs; bulbs chase along outlines',
 'Tall geometric capitals, letterspaced, centred on the axis',
 'Black, cream, gold and one jewel tone; flat fills only',
 'No gradients-as-volume, no organic blobs, no photographic texture',
 'Sunburst, chevron band, stepped frame, bulb row, mirrored figure',
 'Iris or stepped wipe opening from the centre axis',
 ('art deco', 'sunburst', 'chevron dorado', 'gilded geometry')),
'ascii-crt': (0.45, ('cut', 'scan', 'channel-change', 'glitch'),
 'Monospace character cells on a curved CRT with scanlines and phosphor glow',
 'Subject built from glyph density, centred in a terminal frame',
 'Locked to the tube; occasional vertical roll or tracking slip',
 'Characters retype cell by cell; cursor blink drives the rhythm',
 'Monospace only, one cell grid, block characters for mass',
 'One phosphor hue (green or amber) on near-black, brightness is shading',
 'No proportional fonts, no smooth vector curves, no full-colour fills',
 'Glyph field, cursor, scanline mask, status line, prompt',
 'Hard cut with a scanline roll or channel-change burst',
 ('ascii art', 'crt screen', 'scanlines', 'phosphor glow', 'terminal glyph')),
'assembly-line-diagram': (0.45, ('slide', 'push', 'wipe', 'pan'),
 'TRUE WebGL 3D factory line: perspective conveyor, volumetric '
 'station machines, workers, colour-coded pipes overhead',
 'Stations left to right along the belt, product gaining a part '
 'at each stop, plaques above machines',
 'Perspective three-quarter camera, lateral tracking following '
 'the workpiece station to station, orbit drift',
 'Workpiece advances in indexed steps; each station acts once, in order',
 'Station plaques with the process verb, numbered in sequence',
 'Diagram palette on paper ground, one accent for the active station',
 'No flat front elevation, no 2D rooms, no unlabelled stations',
 'Belt, station frame, tool head, workpiece, step badge, arrow',
 'Belt carries the workpiece into the next station (push)',
 ('assembly line', 'línea de ensamblaje', 'conveyor station')),
'backrooms': (0.30, ('cut', 'fade', 'dissolve'),
 'Procedural liminal interior: yellowed walls, carpet, humming fluorescents',
 'Empty room, doorways receding off-axis; subject small or absent-by-design*',
 'Slow handheld drift at standing height, occasional wrong turn',
 'Near-stillness; light hum flicker and distant movement only',
 'No on-screen type except a found timestamp or camcorder overlay',
 'Sickly yellow-green, low saturation, blown ceiling panels',
 'No jump-scare monsters, no clean modern interiors, no saturated grade',
 'Wall panels, carpet plane, ceiling lights, doorway, exit sign',
 'Hard cut to another empty room, or slow fade through a doorway',
 ('backrooms', 'liminal space', 'espacio liminal', 'fluorescent hum')),
'bauhaus-shapes': (0.70, ('slide', 'pop', 'wipe', 'spin'),
 'Primary geometric primitives: circle, triangle, square, bar, semicircle',
 'Asymmetric grid balance; shapes overlap on a strict module',
 'Locked flat frame; shapes move, camera does not',
 'Shapes slide, rotate a quarter-turn and snap to the grid on beat',
 'Geometric sans, lowercase, set as another block in the grid',
 'Red, yellow, blue, black and off-white; flat, unmodulated',
 'No gradients, no shadows-as-depth, no decorative curves',
 'Circle, triangle, square, bar, grid lines, type block',
 'Shapes slide out and the next arrangement snaps in',
 ('bauhaus shapes', 'primary shapes', 'formas primarias')),
'blueprint': (0.40, ('draw-on', 'wipe', 'fade', 'slide'),
 'White linework on cyanotype blue, dimension lines and hatch fills',
 'Orthographic views aligned on a grid: plan, elevation, section',
 'Locked drafting view; slow zoom into one detail callout',
 'Lines draw on in drafting order; dimensions extend and lock',
 'Technical lettering, all caps, dimension numerals with units',
 'Blueprint blue ground, white lines, one pale accent for the focus part',
 'No colour fills, no perspective rendering, no photo textures',
 'Outline, centre line, dimension arrow, hatch, title block, callout',
 'New sheet wipes in, or lines redraw into the next view',
 ('blueprint blue', 'cyanotype blue', 'dimension lines', 'title block')),
'brick-toy': (0.75, ('pop', 'slide', 'drop', 'wipe'),
 'Interlocking plastic bricks with studs, built in visible layers',
 'Miniature diorama on a baseplate, subject built brick by brick',
 'Low orbit around the build, tilt-shift feel, snap zooms',
 'Bricks drop and click into place; figures hop stud to stud',
 'Chunky rounded sans on tiles/signs only, sparingly',
 'Saturated primary plastic, even studio light, soft shadows',
 'No melted/organic forms, no photoreal humans, no studless surfaces',
 'Baseplate, brick stack, stud row, minifigure, tile sign',
 'Build pops apart and reassembles as the next scene',
 ('brick toy', 'ladrillos de juguete', 'baseplate', 'minifigure')),
'briefing-board': (0.40, ('slide', 'push', 'fade', 'stamp'),
 'One physical whiteboard wall filmed: enamel, window light, ghosts '
 'of erased marker, frame and tray; cut-out photos of real things',
 'One continuous wall, no pages; every shot a crop of the final '
 'briefing, seen whole only in the closing pull-back',
 'Camera rides the marker lines fact to fact; push-in on the active '
 'exhibit, long pull-back to the whole wall at the end',
 'Cut-out photos land with weight and settle; magnets clack on, '
 'tags swing, marker ink draws itself, stamps land on verdicts',
 'Marker lettering drawn glyph by glyph; printed tags/cards in a '
 'sturdy sans, credits in mono',
 'Enamel and warm-grey wall; graphite ink names/rules, blue is '
 'water/measurement, red only for the decision (2-3 marks max)',
 'No invented data or generated photo as a real object, no pages or '
 'keynote headers, no dissolves, no hand-drawn whiteboard explainer',
 'Cut-out photo, magnet, tag, steel ruler, stamp, dimension line',
 'Camera rides the line to the next exhibit; stamp closes a beat; '
 'final pull-back shows the whole wall',
 ('briefing board', 'tablero de evidencia', 'pinned exhibit',
  'whiteboard wall', 'pared pizarra', 'enamel board')),
'caption-news': (0.50, ('cut', 'slide', 'wipe', 'push'),
 'Sourced real footage/photos/documents under a caption-led layout',
 'Full-frame evidence with a bold caption band anchoring the lower third',
 'Locked or slow push on the evidence; captions carry the motion',
 'Caption lines replace on the spoken phrase; highlights sweep words',
 'Heavy grotesque captions, high contrast, keyword in accent colour',
 'Neutral evidence grade; caption band in black/white plus one accent',
 'No unsourced imagery, no decorative animation over evidence',
 'Evidence plate, caption band, source credit, keyword highlight',
 'Hard cut on the phrase; caption band slides to the next story',
 ('caption news', 'banda de subtítulos', 'caption band')),
'cel-anime-80s': (0.65, ('cut', 'wipe', 'flash', 'pan'),
 'Hand-painted cels over painted backgrounds, visible line boil',
 'Character foreground against a detailed painted establishing background',
 'Slow pan across background painting; held frames with mouth cycles',
 'Limited animation: holds, two-frame cycles, speed lines for action',
 'Period sans titles; no modern UI type inside the scene',
 'Warm cel palette, soft airbrush skies, slightly faded film blacks',
 'No smooth 3D camera, no vector-clean lines, no modern colour grading',
 'Character cel, background painting, speed lines, cel shadow, grain',
 'Cut or painted wipe; white flash for impact beats',
 ('cel anime', 'anime ochentero', 'speed lines', 'líneas de velocidad')),
'chalkboard': (0.25, ('erase', 'draw-on', 'fade', 'wipe'),
 'Chalk strokes and dust on a dark green/black board, smudged erasures',
 'One diagram built centre-board, margins kept for side notes',
 'Locked frontal board view; slight push as the diagram completes',
 'Chalk draws in stroke order; underlines and circles land on cue',
 'Hand-lettered chalk caps, uneven baseline, chalk underlines',
 'White/pale-yellow chalk on dark board; one coloured chalk accent max',
 'No digital glow, no perfect vector lines, no saturated colour fields',
 'Chalk diagram, arrow, circled term, dust smudge, eraser wipe',
 'Eraser smears the board clean into the next diagram',
 ('chalk strokes', 'trazos de tiza', 'chalk dust', 'polvo de tiza')),
'circuit-board': (0.60, ('scan', 'draw-on', 'zoom', 'fade'),
 'PCB substrate with copper traces, pads, silkscreen labels, real components',
 'Top-down board filling frame; subject component centred and labelled',
 'Overhead glide along traces, zoom into the active component',
 'Signal pulses travel traces; components seat and solder in sequence',
 'Silkscreen mono labels (R1, U2) beside each part, sourced values',
 'Solder-mask green/blue/black, copper/gold traces, white silkscreen',
 'No invented pinouts, no floating holograms, no cartoon chips',
 'Trace, pad, via, chip, silkscreen label, signal pulse',
 'Pulse races along a trace into the next board region',
 ('circuit board', 'placa de circuito', 'copper traces', 'pistas de cobre')),
'city-symphony': (0.45, ('cut', 'dissolve', 'wipe', 'match-cut'),
 'Real city footage/photos cut rhythmically: crowds, transit, facades',
 'Montage of city scales: skyline, street, hands, machines',
 'Travelling shots and locked frames alternating on the beat',
 'Rhythmic cutting accelerates; movement inside frames stays real',
 'Minimal intertitle-style captions, period grotesque',
 'Documentary grade, available light, restrained saturation',
 'No staged stock smiles, no drone-glamour grade, no fake city',
 'Skyline plate, crowd flow, tram/train, clock, intertitle',
 'Match-cut on movement direction between city fragments',
 ('city symphony', 'sinfonía urbana', 'city montage')),
'colored-pencil': (0.50, ('draw-on', 'fade', 'slide', 'dissolve'),
 'Layered coloured-pencil hatching on visible paper tooth',
 'Subject specimen centred with generous paper margin, study-sheet feel',
 'Locked sheet view; slow push into hatch detail',
 'Pencil strokes accumulate; colour builds in visible layers',
 'Handwritten pencil labels with thin leader lines',
 'Pigment colours muted by paper white showing through strokes',
 'No airbrush gradients, no ink outlines, no glossy digital fills',
 'Hatched form, paper grain, pencil label, swatch strip, shadow hatch',
 'Page turn or strokes dissolve into the next study',
 ('colored pencil', 'lápiz de color', 'pencil hatching', 'tramado a lápiz')),
'countdown': (0.60, ('cut', 'split', 'slide', 'flash'),
 'Real event material in split-screen with a live countdown clock',
 'Split panels: event wide, detail inset, clock dominant',
 'Locked panels; inset swaps while the clock never leaves frame',
 'Digits tick in real time; panels cut faster as zero approaches',
 'Tabular mono numerals, huge; small caps panel labels',
 'Broadcast neutrals with one alert accent reserved for the final seconds',
 'No fake urgency graphics, no clock that lies about remaining time',
 'Clock readout, event panel, inset, progress bar, alert flash',
 'Split panels reconfigure; flash at zero',
 ('countdown clock', 'cuenta regresiva', 'split-screen clock')),
'crayon-book': (0.60, ('page-turn', 'draw-on', 'fade', 'slide'),
 'Wax crayon on paper: waxy strokes, white gaps, childlike pressure changes',
 'Picture-book spread, subject large and simple, horizon low',
 'Locked page view; gentle push as if leaning over the book',
 'Crayon scribble fills in; elements wiggle with hand-drawn boil',
 'Hand-printed crayon letters, uneven sizes, on the page',
 'Crayon-box primaries softened by paper; no colour outside wax range',
 'No perfect shapes, no gradients, no photographic detail',
 'Crayon subject, scribble sky/ground, sun corner, hand letters',
 'Page turn to the next spread',
 ('crayon book', 'libro de crayones', 'wax crayon', 'cera de crayón')),
'crayon-world': (0.65, ('push', 'pan', 'dissolve', 'page-turn'),
 'Crayon-textured 3D world: waxy surfaces, paper sky, drawn edges',
 'Diorama landscape with foreground subject and layered crayon hills',
 'Slow dolly/orbit through the diorama at subject height',
 'World elements bob and sway; strokes shimmer as surfaces move',
 'Crayon hand letters on signs only; captions stay outside the world',
 'Crayon primaries over paper white; texture in every fill',
 'No smooth plastic 3D, no photoreal sky, no untextured surfaces',
 'Crayon terrain, subject figure, paper sky, stroke texture, sign',
 'Camera pushes through a crayon arch/hill into the next diorama',
 ('crayon world', 'mundo de crayón', 'crayon texture')),
'dark-documentary': (0.35, ('fade', 'scan', 'dissolve', 'cut'),
 'Real documentary material under a radar-sweep / night-watch treatment',
 'Dark frame, subject caught in a sweep of light or scope ring',
 'Slow push or locked surveillance framing; sweep sets the tempo',
 'Radar sweep reveals, then darkness reclaims; blips mark findings',
 'Mono scope readouts, coordinates, timestamps at frame edges',
 'Near-black ground, phosphor/amber sweep, desaturated evidence',
 'No jump scares, no invented readings, no bright explainer palette',
 'Scope ring, sweep wedge, blip, readout, evidence plate',
 'Sweep passes and the next scene is revealed in its wake',
 ('radar sweep', 'barrido de radar', 'night documentary')),
'dark-keynote': (0.55, ('fade', 'slide', 'zoom', 'push'),
 'User product/content on a dark stage with spotlight product lighting',
 'Hero product centred, one claim per slide, vast negative space',
 'Slow cinematic push/orbit around the product',
 'Product rotates or assembles; claim text fades up in sequence',
 'Large light sans, one line claims, generous letterspacing',
 'Charcoal stage, product colours true, one luminous accent',
 'No cluttered feature grids, no stock lifestyle filler, no clip-art',
 'Product hero, claim line, spec callout, spotlight pool',
 'Fade to black, next claim lights up',
 ('dark keynote', 'escenario oscuro', 'product spotlight')),
'data-physical': (0.55, ('drop', 'rise', 'slide', 'push'),
 'Data as physical objects: stacks, blocks, volumes with real proportions',
 'Subject quantity built as a physical pile/row beside its comparison',
 'Low orbit or locked three-quarter view of the physical build',
 'Units drop, stack and topple in counted groups tied to narration',
 'Labels on tags/plaques in the scene; values always sourced',
 'Material colours (wood, paper, metal) plus one data accent',
 'No unsourced series, no axis tricks, no decorative fake quantities',
 'Unit block, stack, scale figure, value plaque, comparison pile',
 'Stack collapses/rebuilds into the next quantity',
 ('data physicalization', 'datos físicos', 'physical data stack')),
'dataviz': (0.55, ('draw-on', 'wipe', 'fade', 'slide'),
 'Clean chart geometry from a sourced data series',
 'One chart per beat, title states the takeaway, axes honest',
 'Locked chart frame; zoom only to a labelled detail',
 'Bars grow, lines draw, points land on the spoken value',
 'Grotesque labels, tabular numerals, direct labelling over legends',
 'Neutral ground, one series accent, grey context series',
 'No truncated axes, no unsourced numbers, no chartjunk decoration',
 'Axis, series mark, value label, source line, highlight band',
 'Series morphs or wipes into the next chart state',
 ('data chart', 'gráfico de datos', 'chart series')),
'desktop-flythrough': (0.50, ('pan', 'push', 'slide', 'zoom'),
 'User app content on physical cards arranged on a tabletop',
 'Cards fanned on a desk surface, active card lifted centre',
 'Flythrough glide over the desk from card to card',
 'Cards lift, tilt and settle; cursor/highlight travels between them',
 'Real app type on cards; small desk labels for steps',
 'Desk neutrals, card whites, app accent colours kept true',
 'No redrawn third-party UI, no floating hologram panels',
 'Content card, desk surface, step label, highlight ring, shadow',
 'Camera glides to the next card on the desk',
 ('tabletop flythrough', 'tarjetas sobre escritorio', 'app cards')),
'double-exposure': (0.45, ('dissolve', 'fade', 'match-cut'),
 'User photograph blended inside a silhouette; two images, one shape',
 'Large profile/figure silhouette filled with the photographic scene',
 'Locked silhouette; inner photograph drifts slowly',
 'Inner scene pans within the mask; silhouette edges breathe',
 'Minimal caption outside the silhouette, never across the face',
 'Photographic tones unified by one duotone-leaning grade',
 'No stock silhouette without the user photo, no busy collage edges',
 'Silhouette mask, inner photo, edge glow, caption strip',
 'Silhouette morphs/dissolves into the next figure',
 ('double exposure', 'doble exposición', 'silhouette photo')),
'engraving': (0.20, ('draw-on', 'fade', 'wipe', 'page-turn'),
 'Copperplate burin lines: swelling strokes, cross-hatching, plate mark',
 'Subject modelled purely by line density inside a plate border',
 'Locked plate view; slow push into hatch detail',
 'Lines incise in order; tone builds hatch layer over hatch layer',
 'Engraved serif captions below the plate, small caps',
 'Black ink on warm paper; no colour, tone is line spacing',
 'No grey washes, no colour fills, no photographic gradients',
 'Burin line field, cross-hatch shadow, plate border, caption',
 'Plate wipes/page-turns to the next engraving',
 ('copperplate engraving', 'grabado en cobre', 'cross-hatching', 'buril')),
'firefly-pointillism': (0.65, ('fade', 'dissolve', 'drift', 'zoom'),
 'Subject formed by thousands of glowing points in darkness',
 'Point-cloud subject emerging from black, densest at focal features',
 'Slow orbit/drift through the point field',
 'Points drift, gather into form, scatter and regather on cue',
 'Faint light sans labels that never compete with the points',
 'Warm firefly golds/greens on deep blue-black',
 'No solid fills, no hard outlines, no daylight backgrounds',
 'Point cloud, glow sprite, dark ground, faint label, trail',
 'Points scatter and regather as the next subject',
 ('firefly pointillism', 'puntillismo de luciérnagas', 'glowing points')),
'flat-space-explainer': (0.55, ('zoom', 'push', 'fade', 'slide'),
 'Flat vector space: layered planes, scale-zoom from object to cosmos',
 'Subject centred, scale context rings/planes behind it',
 'Continuous zoom in/out through orders of magnitude',
 'Planes parallax past; subject scales while labels swap at thresholds',
 'Clean grotesque scale labels with real units',
 'Deep space navy, flat planet/object colours, white type',
 'No photoreal nebulae, no invented distances, no cluttered starfields',
 'Subject plane, scale ring, unit label, background plane, marker',
 'Zoom carries through the subject into the next scale',
 ('scale zoom', 'zoom de escala', 'flat space explainer')),
'flow-field': (0.55, ('draw-on', 'fade', 'drift', 'wipe'),
 'Sourced track/terrain data drawn as flowing streamlines',
 'Terrain/track field filling frame, subject path highlighted',
 'Overhead locked or slow drift along the flow direction',
 'Streamlines animate along the field; particles ride the current',
 'Small mono data labels, scale and source at frame edge',
 'Dark ground, luminous flow lines in a measured colour ramp',
 'No invented tracks, no decorative swirls unrelated to data',
 'Streamline, particle, terrain contour, scale bar, source tag',
 'Flow carries the eye into the next field state',
 ('flow field', 'campo de flujo', 'streamlines', 'líneas de corriente')),
'game-show': (0.80, ('cut', 'flash', 'pop', 'split'),
 'Rhythm game-show stage: lanes, targets, score bursts, studio lights',
 'Stage wide with play lanes centre and score readouts at edges',
 'Locked stage camera with punch-ins on hits',
 'Targets travel lanes on beat; hits burst, score ticks up',
 'Bold rounded display type for scores and verdicts',
 'Stage saturated primaries against dark backdrop, light beams',
 'No calm explainer pacing, no muted palette, no fake scores',
 'Lane, target note, hit burst, score counter, stage lights',
 'Flash/pop to the next round layout',
 ('game show', 'concurso rítmico', 'rhythm lanes')),
'gilded-illumination': (0.55, ('page-turn', 'fade', 'light-sweep', 'draw-on'),
 'Manuscript page: gold leaf, miniature painting, vine borders, parchment',
 'Framed miniature centre-page with inhabited border margins',
 'Locked page view; light sweeps across gold as page tilts slightly',
 'Gold shimmers, border vines grow, miniature figures gesture in holds',
 'Calligraphic initial capitals; rubricated red headings',
 'Parchment cream, lapis, vermilion and real gold highlights',
 'No printed-book cleanliness, no modern sans inside the page',
 'Gold ground, miniature frame, vine border, initial capital, rubric',
 'Page turn; gold light sweep opens the next miniature',
 ('gilded illumination', 'iluminación dorada', 'gold leaf', 'pan de oro')),
'glass-product': (0.45, ('zoom', 'fade', 'slide', 'light-sweep'),
 'Real product reference rendered as glass: refraction, caustics, studio light',
 'Product hero centre on seamless studio ground, reflection below',
 'Slow orbit with rack-focus feel between product details',
 'Light sweeps across glass; product rotates in measured steps',
 'Minimal luxury sans, spec lines aligned to product edges',
 'Clear glass, soft studio neutrals, one tinted accent',
 'No fake product geometry, no busy backgrounds, no plastic look',
 'Glass body, caustic pool, reflection, spec callout, backdrop',
 'Light sweep refracts into the next product angle',
 ('glass product', 'producto de cristal', 'caustics', 'cáusticas')),
'halftone-dossier': (0.35, ('stamp', 'slide', 'fade', 'page-turn'),
 'Halftone dot photographs and typewriter text in a case dossier',
 'Dossier page: dot-screen photo, typed findings, redacted bars',
 'Locked page view; push into the dot pattern for detail beats',
 'Pages stack, stamps land, redaction bars slide over lines',
 'Typewriter mono, stamped verdicts, file numbers',
 'Aged paper, black halftone dots, one red stamp accent',
 'No continuous-tone photos, no clean digital UI, no invented findings',
 'Halftone photo, typed block, redaction bar, stamp, file tab',
 'Page flips to the next dossier sheet; stamp closes the beat',
 ('halftone dossier', 'expediente de semitono', 'halftone dots', 'puntos de semitono')),
'hardcore-info': (0.55, ('draw-on', 'zoom', 'wipe', 'slide'),
 'Line-art cutaway: a real-sized object traced live into black-line '
 'technical drawing on warm white paper, cut open in section',
 'Assembled subject centred on the sheet; A-A section plane '
 'explicit, layers open along the A-A axis staying registered to '
 'the section, never a floating exploded stack',
 'Object turns, camera zooms to the part being named and flies '
 'into the section; dimension lines measure in perspective',
 'Layers open one by one along the A-A axis on cue, cut faces '
 'hatched, accent travels the explained path, labels draw in',
 'Technical grotesque part names on dot-and-leader labels; mono '
 'specs with units; text writes on left to right',
 'Warm white paper, black ink line hierarchy, grey value tiers, '
 'exactly one accent colour for the explained path only',
 'No dark studio/PBR exploded teardown, no blueprint blue, no '
 'generic symbol for a part, no unlabelled internals, no shadows',
 'Shell, named part, A-A section line, section hatch, leader, '
 'dimension line',
 'Layers close back into the assembled section and the cutaway '
 'redraws for the next system',
 ('line-art cutaway', 'corte técnico', 'cutaway parts',
  'section a-a', 'sección a-a', 'hatched section')),
'hd-2d': (0.70, ('pan', 'push', 'fade', 'slide'),
 'High-detail 2.5D pixel art: layered planes, depth of field, god rays',
 'Side-scrolling layered scene, subject plane sharp, fore/background soft',
 'Lateral pan with parallax; focus shifts between planes',
 'Sprites animate on pixel grid; light and particles drift between planes',
 'Pixel font for in-world signs; captions outside the pixel layer',
 'Rich but palette-limited pixel colours, warm light accents',
 'No smooth vector shapes, no off-grid rotation, no photo textures',
 'Pixel subject, parallax plane, light shaft, particle, tile ground',
 'Pan carries into the next plane arrangement',
 ('2.5d pixel art', 'pixel art hd', 'parallax planes')),
'hologram-hud': (0.65, ('scan', 'zoom', 'fade', 'wipe'),
 'User model/data as a translucent hologram inside a HUD frame',
 'Model centre-stage, HUD brackets and readouts at frame edges',
 'Slow orbit around the hologram; HUD stays screen-locked',
 'Model rotates, scan plane slices it, readouts update on cue',
 'Mono HUD labels, coordinates and measured values only',
 'Cyan/amber hologram light on dark ground, additive glow',
 'No invented telemetry, no solid photoreal model, no cluttered HUD',
 'Hologram model, HUD bracket, scan plane, readout, reticle',
 'Scan wipe rebuilds the hologram as the next model state',
 ('hologram hud', 'holograma hud', 'hud brackets')),
'impasto': (0.60, ('fade', 'dissolve', 'push', 'wipe'),
 'Thick oil paint: palette-knife ridges, visible bristle tracks, canvas weave',
 'Painterly subject filling frame, strokes follow form direction',
 'Locked canvas view; raking-light shift reveals paint relief',
 'Strokes lay down in slabs; wet edges blend only where forms meet',
 'Painted signature-style captions outside the impasto field',
 'Oil pigment colours, warm/cool contrast, no digital neon',
 'No smooth airbrush, no thin watery washes, no photographic detail',
 'Paint slab, knife ridge, canvas weave, stroke direction, highlight dab',
 'Wet paint smears/dissolves into the next canvas',
 ('thick impasto', 'óleo espeso', 'palette knife', 'espátula')),
'ink-wash': (0.30, ('fade', 'dissolve', 'draw-on', 'drift'),
 'Brush ink on rice paper: graded washes, dry-brush edges, reserved white',
 'Subject placed off-centre with large empty paper breathing room',
 'Locked scroll view; very slow vertical drift',
 'Brush strokes land in single gestures; wash blooms and settles',
 'Brush calligraphy column at one margin, seal stamp accent',
 'Ink blacks to pale grey washes on warm paper; one red seal',
 'No colour fills, no hard outlines everywhere, no crowded frame',
 'Brush stroke, wash pool, reserved white, calligraphy column, seal',
 'Wash fades into blank paper, next stroke begins',
 ('ink wash', 'tinta aguada', 'sumi-e', 'brush ink')),
'instruction-manual': (0.40, ('page-turn', 'slide', 'draw-on', 'pop'),
 'Manual line art: numbered steps, exploded parts, warning pictograms',
 'One step per frame, parts laid out in assembly order',
 'Locked page view; push into the step being performed',
 'Part moves into place, arrow shows direction, checkmark confirms',
 'Manual sans, step numerals in circles, short imperative labels',
 'Black line on white, one accent for warnings and the active part',
 'No decorative scenes, no unnumbered steps, no invented warnings',
 'Step numeral, part outline, direction arrow, screw callout, checkmark',
 'Page turn to the next numbered step',
 ('instruction manual', 'manual de instrucciones', 'numbered steps')),
'ipad-sketch': (0.50, ('draw-on', 'fade', 'slide', 'wipe'),
 'Tablet sketch strokes: pressure lines, undo-clean layers, paper texture',
 'Sketch subject centre-canvas with tool marks at the edges',
 'Locked canvas; slight tilt as if the tablet rests on a desk',
 'Strokes draw, fill scribbles in, layers toggle on/off to explain',
 'Handwritten sketch labels, casual caps, arrows',
 'Pencil/ink greys plus marker accents on digital paper white',
 'No print-perfect lines, no photo collage, no hidden layer tricks',
 'Sketch stroke, layer toggle, handwritten label, arrow, eraser ghost',
 'Canvas swipes to the next sketch layer/page',
 ('tablet sketch', 'boceto en tableta', 'sketch layers')),
'iso-infographic': (0.55, ('rise', 'slide', 'fade', 'push'),
 'Isometric flat-shaded blocks and icons on a measured grid',
 'Isometric scene with subject building/object raised centre-grid',
 'Locked isometric angle; pan across the grid between zones',
 'Blocks rise from the grid, pins drop, routes draw between them',
 'Grotesque labels with pin numbers; numbers sourced or marked synthetic',
 'Flat isometric tints, consistent light direction, one accent zone',
 'No perspective distortion, no unsourced pin numbers, no photo texture',
 'Iso block, grid tile, numbered pin, route line, label',
 'Camera pans the grid; blocks sink and rise as the next zone',
 ('isometric infographic', 'infografía isométrica', 'iso blocks')),
'isometric-picture-book': (0.60, ('pan', 'fade', 'slide', 'pop'),
 'Isometric illustrated people scene, storybook flat colour',
 'Diorama room/street corner, characters acting out the beat',
 'Locked isometric corner view; gentle pan to follow action',
 'Characters walk, gesture and handle props in simple cycles',
 'Storybook serif captions outside the diorama, never on walls',
 'Warm flat storybook palette, soft shadows on the floor plane',
 'No photoreal people, no perspective interiors, no UI overlays',
 'Iso room, character, prop, floor shadow, caption strip',
 'Pan to the next corner of the diorama world',
 ('isometric people', 'escena isométrica', 'picture book diorama')),
'kino-montage': (0.35, ('cut', 'wipe', 'match-cut', 'flash'),
 'Archive footage/photos in constructivist montage: diagonals, bold bars',
 'Diagonal compositions, subject cropped boldly, type as structure',
 'Locked frames cut rhythmically; occasional canted angle',
 'Hard rhythmic cuts, bars and circles slam in on the beat',
 'Huge grotesque words as graphic elements, diagonal baselines',
 'Black, white, red and archive greys; duotone treatment',
 'No smooth dissolves as default, no centred polite layouts',
 'Archive plate, diagonal bar, circle motif, giant word, red accent',
 'Hard cut on movement; bar wipe between montage phrases',
 ('constructivist montage', 'montaje constructivista', 'kino montage')),
'lidar-survey': (0.55, ('scan', 'zoom', 'fade', 'drift'),
 'Real LiDAR/scan point cloud with measured scale and readings',
 'Point-cloud terrain/object filling frame, survey grid beneath',
 'Orbit/drift through the cloud at survey height',
 'Scan sweeps accumulate points; measured features highlight in place',
 'Mono survey readouts: scale, coordinates, elevation values',
 'Elevation colour ramp on dark ground, white measurement marks',
 'No invented terrain, no solid mesh hiding the points, no fake readings',
 'Point cloud, survey grid, scale bar, elevation label, scan sweep',
 'Sweep completes and the next survey area accumulates',
 ('lidar scan', 'nube de puntos', 'point cloud survey')),
'living-screencast': (0.55, ('slide', 'push', 'pop', 'fade'),
 'User own-app content with a mascot guide reacting beside it',
 'App window centre, mascot at one edge pointing at the active control',
 'Locked screen view; zoom into the control being explained',
 'Cursor travels, clicks land, mascot reacts; UI states change for real',
 'Real app type; mascot speech in rounded sans bubbles',
 'App colours true, mascot palette complementary, clean ground',
 'No redrawn third-party UI, no fake clicks, no mascot covering controls',
 'App window, cursor, mascot, speech bubble, highlight ring',
 'Window slides to the next app state; mascot hops along',
 ('mascot screencast', 'mascota guía', 'screencast guide')),
'lowpoly-island': (0.65, ('orbit', 'push', 'fade', 'rise'),
 'Low-poly faceted island: flat triangles, stylised water and trees',
 'Island diorama centre, subject structure on its shore/peak',
 'Slow orbit around the island, gentle altitude change',
 'Water facets shimmer, trees sway in facets, subject builds up',
 'Minimal rounded sans labels floating off the island edge',
 'Flat facet colours, sky gradient, saturated but harmonious',
 'No smooth subdivided meshes, no photoreal water, no texture maps',
 'Facet terrain, low-poly tree, water plane, subject build, cloud blob',
 'Orbit carries to the next face of the island',
 ('low-poly island', 'isla low poly', 'faceted terrain')),
'map-explainer': (0.50, ('zoom', 'pan', 'route-draw', 'fade'),
 'Real geographic data: coastline, DEM relief, credited imagery',
 'Map filling frame, subject region highlighted, scale/north present',
 'Aerial push from region to locality; tilt for relief beats',
 'Route draws, borders highlight, markers drop on named places',
 'Map grotesque labels, real place names, credit line visible',
 'Terrain tints or imagery true to source; one route accent',
 'No synthetic terrain passed as real, no invented borders or places',
 'Coastline, relief shading, route line, place marker, scale bar, credit',
 'Zoom/route-draw carries into the next locality',
 ('map explainer', 'mapa 3d', 'terrain map')),
'marker-paper': (0.55, ('draw-on', 'page-turn', 'fade', 'slide'),
 'Felt-tip marker on paper: streaky fills, bleed at stroke ends',
 'Subject drawn large on the sheet, marker strokes visibly overlapping',
 'Locked sheet view, slight push as drawing completes',
 'Marker strokes lay down in passes; colour builds streak by streak',
 'Marker hand-lettering, bold caps, underlined key terms',
 'Marker palette primaries with paper white showing in streaks',
 'No smooth digital fills, no pencil-fine detail, no glow effects',
 'Marker stroke field, bleed edge, hand lettering, underline, paper margin',
 'Page turn; marker squeak wipe to the next sheet',
 ('marker on paper', 'marcador en papel', 'felt-tip marker')),
'memphis-diorama': (0.75, ('pop', 'slide', 'spin', 'wipe'),
 'Memphis pattern diorama: squiggles, confetti shapes, pastel geometry',
 'Playful stage set with pattern backdrop and geometric props',
 'Locked stage with punch-in zooms on subject props',
 'Shapes pop, bounce and rotate a quarter-turn on beat',
 'Chunky geometric sans, tilted baselines, pattern-filled letters sparingly',
 'Pastel ground, saturated confetti accents, black squiggle lines',
 'No muted corporate palette, no photoreal props, no symmetry worship',
 'Squiggle, confetti shape, geometric prop, pattern backdrop, subject',
 'Confetti burst wipes to the next stage arrangement',
 ('memphis diorama', 'diorama memphis', 'confetti shapes')),
'microgame': (0.80, ('cut', 'flash', 'pop', 'split'),
 'Microgame frenzy: tiny game vignettes, timers, score pops',
 'Full-frame mini-game with timer bar and score at edges',
 'Locked game frame; instant cuts between microgames',
 'Five-second actions: mash, dodge, catch; verdict stamps land fast',
 'Arcade display type, huge verdict words, tabular score',
 'Arcade saturated palette per vignette, dark frame border',
 'No slow explanation inside a vignette, no fake scores or timers',
 'Game sprite, timer bar, score pop, verdict stamp, lane/target',
 'Flash cut to the next microgame',
 ('microgame frenzy', 'microjuego relámpago', 'arcade vignette')),
'microscope': (0.45, ('zoom', 'fade', 'drift', 'scan'),
 'Real microscopy imagery with scale bar and measured readings',
 'Circular/rectangular microscope field, subject organism/structure centre',
 'Slow drift across the field; zoom steps between magnifications',
 'Subject moves as recorded; focus plane shifts reveal layers',
 'Mono scale/readout labels at field edge, magnification stated',
 'Stain/imaging colours true to source, dark surround',
 'No invented organisms, no fake scale, no cartoon microbes as evidence',
 'Microscope field, subject specimen, scale bar, magnification label',
 'Focus blur dissolves to the next magnification/field',
 ('microscopy field', 'campo de microscopio', 'magnification label')),
'midcentury-toon': (0.60, ('wipe', 'pop', 'slide', 'iris'),
 'Mid-century limited animation: flat shapes, atomic motifs, textured fills',
 'Character staged against flat backdrop shapes and starbursts',
 'Locked stage; background pans in flat layers',
 'Snappy limited cycles, pose-to-pose pops, shape morphs',
 'Period display lettering, angled baselines, starburst badges',
 'Mustard, teal, coral, cream; flat with print texture',
 'No full-animation smoothness, no modern gradients, no photoreal sets',
 'Flat character, atomic motif, backdrop shape, starburst, texture grain',
 'Shape wipe or iris to the next gag setup',
 ('midcentury cartoon', 'caricatura cincuentera', 'atomic motif')),
'neon-tubes': (0.85, ('fade', 'flash', 'draw-on', 'cut'),
 'Bent glass neon tubes: glowing strokes, mounts, dark wall behind',
 'Subject drawn as one continuous tube line, sign-like centre frame',
 'Locked frontal sign view; slow push into tube bends',
 'Tubes flicker on segment by segment; hum-glow pulses subtly',
 'Tube-script lettering formed by the neon itself',
 'Saturated neon hues on near-black; glow is the only fill',
 'No solid colour fills, no daylight scenes, no printed-text look',
 'Tube stroke, glow halo, mounting clip, dark wall, flicker segment',
 'Sign flickers out; next tube arrangement strikes on',
 ('neon tubes', 'tubos de neón', 'neon sign', 'letrero de neón')),
'news-package': (0.50, ('cut', 'slide', 'wipe', 'push'),
 'Broadcast package: real footage/graphics, lower-thirds, sourced data',
 'Anchor-style layout: footage window, lower-third, data panel',
 'Locked broadcast framing; footage cuts inside its window',
 'Lower-thirds slide in, data bars animate, footage cuts on phrases',
 'Broadcast grotesque, lower-third name/title, ticker discipline',
 'Channel neutrals with one brand accent; footage grade true',
 'No invented quotes/data, no decorative motion over evidence',
 'Footage window, lower-third, data panel, source credit, bug',
 'Broadcast wipe/slide to the next package segment',
 ('news package', 'paquete de noticias', 'lower-third')),
'newsreel': (0.20, ('cut', 'fade', 'iris', 'wipe'),
 '1920s archive film: grain, scratches, vignette, intertitles',
 'Archive subject centred in academy frame with rounded corners',
 'Locked period camera, slight gate weave throughout',
 'Real archive motion at period speed; intertitles punctuate beats',
 'Serif intertitle cards, centred, period wording',
 'Black-and-white with warm ageing, crushed blacks, blown highlights',
 'No colour, no modern graphics, no stabilised clean footage look',
 'Archive plate, intertitle card, grain/scratch overlay, vignette',
 'Cut to intertitle, then back to archive action',
 ('newsreel', 'noticiero antiguo', 'intertitle', 'tarjeta de título')),
'one-bit-dither': (0.15, ('cut', 'pixelate', 'wipe', 'fade'),
 '1-bit pixels with ordered dither patterns as the only tone',
 'Subject silhouette built from dither density, checker skies',
 'Locked pixel frame; stepped pans on the pixel grid',
 'Sprites step frame to frame; dither patterns crawl for shading',
 'Bitmap pixel font, one-bit, no anti-aliasing',
 'Pure black and white only; tone is dither density',
 'No grey pixels, no colour, no smooth curves or gradients',
 'Dither field, pixel sprite, checker pattern, bitmap label',
 'Dither dissolve/pixelate to the next scene',
 ('1-bit dither', 'dither de 1 bit', 'ordered dither')),
'one-line': (0.35, ('draw-on', 'fade', 'drift', 'wipe'),
 'Single continuous line drawing, pen never lifts from the paper',
 'Subject formed by one wandering line, generous white margin',
 'Locked sheet view; slow follow along the line path',
 'Line travels, loops back, completes the subject in one gesture',
 'Handwritten single-line labels only if the pen can reach them',
 'One ink colour on paper white; accent only as a second pen pass',
 'No filled shapes, no lifted-pen details, no colour fields',
 'Continuous line, loop detail, paper margin, pen tip',
 'Line exits frame and re-enters as the next subject',
 ('one-line drawing', 'dibujo de una línea', 'continuous line')),
'oscilloscope-math': (0.60, ('draw-on', 'scan', 'fade', 'zoom'),
 'Oscilloscope trace drawing mathematics: Lissajous, waveforms, graticule',
 'Trace centred on graticule, formula anchored at one corner',
 'Locked scope face; zoom into trace detail for proof beats',
 'Trace draws in real time as parameters sweep; formula terms highlight',
 'Mono scope readouts; formula in clean math typesetting',
 'Phosphor trace on dark graticule, one accent per parameter',
 'No decorative waveforms unrelated to the math, no fake readouts',
 'Trace, graticule, formula, parameter readout, axis ticks',
 'Trace collapses to a point and redraws as the next figure',
 ('oscilloscope', 'osciloscopio', 'lissajous', 'waveform trace')),
'paper-lantern': (0.55, ('fade', 'drift', 'light-sweep', 'dissolve'),
 'Paper-cut lightbox: layered cut paper backlit like a lantern',
 'Layered silhouette scene inside a lantern frame, depth by layer',
 'Locked lantern view; light intensity breathes slowly',
 'Layers sway subtly; light sweeps reveal cut details in sequence',
 'Cut-paper lettering silhouettes, backlit, sparing',
 'Warm lantern glow through coloured paper layers, dark surround',
 'No solid opaque fills, no daylight, no printed texture',
 'Cut layer, backlight glow, lantern frame, silhouette subject',
 'Light dims and relights on the next layered scene',
 ('paper lantern', 'farol de papel', 'paper-cut lightbox')),
'paper-popup': (0.60, ('page-turn', 'pop', 'rise', 'fold'),
 'Pop-up book engineering: folded card layers standing off the page',
 'Open spread with subject erected centre, fold lines visible',
 'Three-quarter view into the spread; slow orbit as pages open',
 'Layers unfold and stand as the page opens; tabs pull moving parts',
 'Printed storybook type on the page base, never on pop-up faces',
 'Printed card colours, white fold edges, soft page shadows',
 'No flat illustration pretending depth, no hidden fold mechanics',
 'Pop-up layer, fold crease, pull tab, page base, printed caption',
 'Page turn collapses one spread and erects the next',
 ('paper pop-up', 'libro desplegable', 'pop-up book')),
'papercut-red': (0.45, ('fade', 'slide', 'wipe', 'draw-on'),
 'Red paper-cut: single red sheet, knife-cut negative space',
 'Symmetrical folk composition, subject cut from one red sheet',
 'Locked flat view on contrasting ground',
 'Cut pieces lift slightly; new cuts reveal in sequence',
 'Cut-letter characters integrated into the sheet design',
 'One red paper tone on cream/dark ground; no other colour',
 'No multicolour fills, no printed gradients, no torn edges',
 'Red sheet, cut negative space, folk motif, cut lettering',
 'Sheet slides away; next cut sheet settles in',
 ('red paper-cut', 'papel recortado rojo', 'paper cutting')),
'pen-plotter': (0.40, ('draw-on', 'fade', 'wipe', 'slide'),
 'Pen-plotter line work from real elevation data, credited',
 'Contour/line field filling sheet, subject ridge/valley centred',
 'Locked sheet view; follow the pen head on detail beats',
 'Pen draws line after line in plotter order; hatch density builds form',
 'Plotted mono labels, elevation values, credit line',
 'One or two pen inks on paper white; density is tone',
 'No filled colour washes, no invented elevation, no photo texture',
 'Contour line, pen head, hatch field, elevation label, credit',
 'Pen lifts, sheet swaps, next plot begins',
 ('pen plotter', 'trazador de pluma', 'contour lines', 'curvas de nivel')),
'pictogram-motion': (0.55, ('pop', 'slide', 'wipe', 'match-cut'),
 'Pictogram figures and symbols in motion, signage language',
 'Row/grid of pictograms acting out the sequence left to right',
 'Locked signage frame; pan along the pictogram row',
 'Figures morph pose to pose; symbols swap on the beat',
 'Signage grotesque captions under each pictogram',
 'Flat signage colours: black figures, one accent, white ground',
 'No detailed faces, no perspective scenes, no decorative illustration',
 'Pictogram figure, symbol, caption, grid cell, arrow',
 'Pictogram morphs into the next symbol in sequence',
 ('pictogram figures', 'figuras pictograma', 'signage figures')),
'pip-simulation': (0.60, ('fade', 'zoom', 'drift', 'split'),
 'Flocked Pip characters run a real deterministic simulation on a '
 'warm paper lab board; one Pip = one individual, no inset window',
 'Board seen from above with printed grid/bars; crowd fills the '
 'board, one followed Pip readable in close-up',
 'Drop to one Pip (face and state), rise again to the whole board; '
 'real perspective and depth of field',
 'Pips move, eat, survive and reproduce by the coded rules with a '
 'fixed seed; at the end they line up into the chart themselves',
 'Rounded display face for the one big result number; clean sans '
 'labels printed on the board or in clean margins',
 'Team colours cobalt/violet/rose/tomato/butter as trait ramp, mint '
 'accent only for food/resource, ink type, warm paper board',
 'No inset window, no hand-placed outcomes, no floating '
 'chart panels, no icon people, no game HUD, no plastic/faceted bodies',
 'Pip, paper lab board, printed bar, trait ramp, food, result number',
 'Camera rises from the followed Pip to the board; crowd re-forms '
 'under the next stated rule',
 ('blob simulation', 'simulación de blobs', 'simulation parameters',
  'flocked pips', 'pips de felpa', 'paper lab board')),
'pixel-rpg': (0.70, ('cut', 'fade', 'slide', 'pixelate'),
 '16-bit pixel RPG: tile maps, sprites, dialogue boxes, ENDESGA-32 palette',
 'Tile world with hero sprite centre, dialogue box anchoring bottom',
 'Locked tile camera scrolling in pixel steps behind the hero',
 'Sprites walk cycles, dialogue types out, battle/menu states swap',
 'Pixel font dialogue, name tags, menu cursors',
 'ENDESGA-32 palette only, flat tile shading',
 'No off-palette colours, no smooth rotation, no vector UI',
 'Tile map, hero sprite, dialogue box, menu cursor, NPC sprite',
 'Screen fade/pixelate to the next map or battle state',
 ('pixel rpg', 'rpg de píxeles', 'tile map', 'dialogue box')),
'pop-art': (0.90, ('pop', 'cut', 'flash', 'split'),
 'Pop print: Ben-Day dots, comic outlines, flat saturated colour panels',
 'Subject panelled like a comic page, speech burst for the key term',
 'Locked panel framing; punch zooms between panels',
 'Panels pop in, dots pulse, burst words slam on cue',
 'Comic display lettering, burst words, caption boxes',
 'Saturated primaries plus Ben-Day dot tints, black outlines',
 'No muted realism, no gradients-as-volume, no photographic texture',
 'Comic panel, Ben-Day dots, speech burst, subject outline, caption box',
 'Panel pop/flash to the next comic arrangement',
 ('pop art', 'ben-day dots', 'puntos ben-day', 'comic burst')),
'precise-mechanism': (0.55, ('draw-on', 'zoom', 'wipe', 'fade'),
 'Colour-coded mechanism teaching movement; tooth counts stated',
 'Mechanism centred, each moving part in its own flat colour',
 'Locked technical view; zoom to the meshing point being explained',
 'Gears/linkages move at true relative rates; highlight follows force path',
 'Technical labels with counts/ratios, leader lines to each part',
 'Flat part colours on neutral ground, one highlight at a time',
 'No wrong gear ratios, no unlabelled parts, no decorative machinery',
 'Gear, linkage, axle, colour key, ratio label, force arrow',
 'Mechanism redraws into the next configuration',
 ('precise mechanism', 'mecanismo preciso', 'gear ratio')),
'printed-long-take': (0.30, ('drift', 'fade', 'dissolve', 'pan'),
 'Scratchboard long take: white lines scratched from black board',
 'One continuous scratched scene, subject revealed by line density',
 'Slow continuous drift across the board, no cuts inside the take',
 'Scratches accumulate; light areas grow as lines multiply',
 'Scratched hand lettering emerging from the black',
 'Black board, white scratch lines, one muted tint at most',
 'No colour fills, no grey washes, no cutaway editing inside the take',
 'Scratch line field, black board, subject highlight, scratched lettering',
 'Drift carries into the next region of the same board',
 ('scratchboard lines', 'tablero de rascar', 'scratched lines')),
'risograph': (0.65, ('slide', 'fade', 'wipe', 'stamp'),
 'Risograph print: spot-ink layers, misregistration, grainy coverage',
 'Poster composition in 2-3 ink layers, subject in the boldest ink',
 'Locked poster view; layers shift slightly to show registration',
 'Ink layers print in sequence, offsetting then settling',
 'Poster grotesque printed in spot ink, overprint where layers cross',
 'Fluoro/spot inks with overprint blends, paper white showing',
 'No CMYK realism, no perfect registration, no smooth gradients',
 'Ink layer, misregistration offset, grain field, poster type',
 'Next poster slides over; ink layers reprint',
 ('riso print', 'impresión riso', 'misregistration', 'spot ink layers')),
'rubber-hose': (0.55, ('iris', 'wipe', 'pop', 'fade'),
 '1930s rubber-hose cartoon: noodle limbs, pie eyes, bouncing cycles',
 'Character centre-stage on simple backdrop, props with faces',
 'Locked stage; background scrolls in loops for walks',
 'Bouncy walk cycles, limb stretches, squash-and-stretch gags',
 'Period cartoon lettering on signs; intertitle-style captions',
 'Warm limited palette, soft film grain, cream highlights',
 'No modern rigging stiffness, no photoreal sets, no neon palette',
 'Hose-limb character, pie eyes, gloved hands, backdrop loop, prop face',
 'Iris out/in or backdrop wipe to the next gag',
 ('rubber hose', 'caricatura años 30', 'pie eyes', 'noodle limbs')),
'satellite-briefing': (0.45, ('zoom', 'scan', 'fade', 'slide'),
 'Real satellite imagery/data with measured values, briefing overlays',
 'Imagery filling frame, subject site boxed, readout panel at edge',
 'Orbital push from region to site; locked for measurement beats',
 'Box locks on, measurements draw, change comparison wipes across',
 'Mono briefing labels, coordinates, dates, measured values',
 'Imagery true to source; overlay in one briefing accent',
 'No invented imagery or values, no decorative HUD clutter',
 'Satellite plate, target box, measurement line, readout, date stamp',
 'Zoom/box moves to the next site; comparison wipe for change',
 ('satellite briefing', 'imagen satelital', 'satellite imagery')),
'barrio-sitcom': (0.72, ('cut', 'dissolve'),
 'Original 2D neighborhood comedy with fine contours and flat color',
 'Three-quarter characters in a grounded street or interior setting',
 'Group establishing shot and individual reactions with consistent eyelines',
 'Blinking, speaking turns, articulated gestures and held props',
 'Keep dialogue in the caption track',
 'Warm skin tones and distinct clothing colors against a detailed set',
 'Avoid copied characters, mascot proportions and disconnected joints',
 'Original cast, character wardrobe, foreground gestures, local background',
 'Cut between speakers or dissolve between locations',
 ('neighborhood sitcom', 'comedia de barrio')),
'scifi-toon': (0.70, ('cut', 'wipe', 'pop', 'flash'),
 'Sci-fi sitcom cartoon: flat characters, retro-future sets, gag timing',
 'Sitcom stage framing: characters in a retro-future room set',
 'Locked multi-cam sitcom angles, cuts on punchlines',
 'Pose-to-pose acting, gadget gags, reaction holds',
 'Retro-future display lettering on signs and devices',
 'Saturated retro palette: teal, orange, cream, chrome accents',
 'No photoreal sci-fi, no grimdark grading, no modern UI realism',
 'Toon character, retro device, set backdrop, gag prop, sign lettering',
 'Cut on punchline; device wipe between set areas',
 ('sci-fi toon', 'caricatura sci-fi', 'retro-future set')),
'scratch-film': (0.45, ('cut', 'flash', 'scratch', 'fade'),
 'Directly scratched/painted film stock: marks on emulsion, sprocket edge',
 'Abstract-to-subject marks filling frame, film edge visible',
 'Locked to the film strip; jitter and weave throughout',
 'Scratches dance frame to frame; painted shapes pulse and morph',
 'Scratched lettering directly on film, uneven and brief',
 'Emulsion colours and clear-film whites on black, high contrast',
 'No clean vector shapes, no stable digital framing, no photo realism',
 'Scratch marks, painted blob, sprocket holes, film edge, jitter',
 'Scratch burst/flash into the next film segment',
 ('scratch film', 'película rayada', 'sprocket holes', 'emulsion marks')),
'security-xray': (0.55, ('scan', 'fade', 'zoom', 'cut'),
 'Real X-ray/scan imagery, or objects modelled as solids by density',
 'Scanned object centred in the inspection frame, contents layered by density',
 'Locked scanner view; slow push as the belt carries the object through',
 'Scan line sweeps, dense parts flare, layers separate by material class',
 'Mono inspection readouts; material labels only where density supports them',
 'Dual-energy palette: organics warm, metals blue/black, on dark ground',
 'No invented contents, no medical claims, no decorative glow outlines',
 'Scanned object, density layer, scan line, material label, belt frame',
 'Belt carries the object out; next item enters the scanner',
 ('security x-ray', 'rayos x de seguridad', 'x-ray scan', 'dual-energy')),
'shadow-puppet': (0.35, ('fade', 'drift', 'curtain', 'dissolve'),
 'Cut-out puppets silhouetted against a lit screen, rods visible',
 'Screen filling frame, puppet subject centre, scenery silhouettes layered',
 'Locked screen view; light warmth shifts with story beats',
 'Puppets glide on rods, joints articulate, scenery layers parallax',
 'No type inside the screen; captions below the frame edge',
 'Warm backlight gradient, black silhouettes, one coloured gel accent',
 'No facial detail, no colour-filled characters, no hidden mechanics',
 'Puppet silhouette, control rod, screen, scenery layer, joint pin',
 'Light dims; next silhouette arrangement fades up',
 ('shadow puppet', 'títeres de sombra', 'silhouette screen')),
'silent-film': (0.20, ('fade', 'iris', 'cut', 'curtain'),
 '1920s silent film: vignette, grain, intertitles, theatrical acting',
 'Stage-like framing, subject centred, painted backdrop flats',
 'Locked period camera with gate weave; iris for emphasis',
 'Exaggerated gesture at period speed; intertitles carry dialogue',
 'Serif intertitle cards with decorative borders',
 'Black-and-white, warm ageing, soft halation on highlights',
 'No colour, no sync-sound graphics, no modern camera moves',
 'Intertitle card, vignette, backdrop flat, subject figure, grain',
 'Fade/iris to intertitle and back',
 ('silent film', 'cine mudo', 'intertitle card')),
'silhouette-rhythm': (0.60, ('cut', 'pop', 'slide', 'flash'),
 'Bold silhouettes dancing/marching in rhythm against flat colour fields',
 'Figure row across frame, negative space as choreography',
 'Locked frontal stage; colour field swaps on the beat',
 'Figures cycle in rhythm, shapes multiply and mirror on accents',
 'Bold grotesque words timed to beats, part of the choreography',
 'Black silhouettes on saturated flat fields, field colour rotates',
 'No facial detail, no gradients, no off-beat motion',
 'Silhouette figure, colour field, beat word, mirrored row',
 'Field colour cuts on beat to the next formation',
 ('silhouette rhythm', 'siluetas rítmicas', 'dancing silhouettes')),
'silkscreen-poster': (0.65, ('slide', 'wipe', 'fade', 'stamp'),
 'Silkscreen travel poster: flat ink layers, simplified landscape',
 'Poster composition: landmark subject, sky band, title base',
 'Locked poster view; slow push into ink texture detail',
 'Ink layers print in sequence; sun/sky bands settle last',
 'Poster display lettering, destination name dominant',
 'Limited spot inks, flat shapes, paper texture in every layer',
 'No photographic detail, no gradient skies, no cluttered scenes',
 'Landmark silhouette, sky band, ink layer, poster title, paper grain',
 'Next poster slides over the wall',
 ('silkscreen poster', 'cartel de serigrafía', 'travel poster')),
'sketchnote': (0.50, ('draw-on', 'slide', 'fade', 'pop'),
 'Sketchnote page: hand-drawn icons, banners, containers, connectors',
 'Page divided into sketched zones, one idea per container',
 'Locked page view; pan down the page as zones fill',
 'Icons draw in, banners letter, connectors link zones on cue',
 'Hand-lettered caps, banner titles, small annotation script',
 'Black ink plus 1-2 marker accents on notebook white',
 'No typed text, no stock icons, no colour-everywhere filling',
 'Icon sketch, banner, container box, connector arrow, accent marker',
 'Pan/wipe down to the next sketchnote zone',
 ('sketchnote', 'apuntes visuales', 'sketch icons')),
'spreadsheet': (0.45, ('slide', 'wipe', 'fade', 'push'),
 'Author sourced data as a living spreadsheet: cells, formulas, highlights',
 'Grid filling frame, active range highlighted, formula bar visible',
 'Locked sheet view; scroll/pan between ranges',
 'Values type in, formulas resolve, conditional formats flare on results',
 'Cell mono/grotesque, column letters, row numbers, formula text',
 'Sheet white, grid greys, one accent for the active range',
 'No unsourced data, no chart replacing the sheet, no fake formulas',
 'Cell grid, formula bar, highlighted range, value, column header',
 'Scroll to the next range; sheet tab swap between datasets',
 ('spreadsheet grid', 'cuadrícula de hoja de cálculo', 'formula bar')),
'spy-titles': (0.65, ('wipe', 'slide', 'iris', 'fade'),
 '60s spy title sequence: bold silhouettes, geometric patterns, mod type',
 'Figure silhouettes against op-art/geometry, title dominant',
 'Locked graphic frame; patterns slide behind figures',
 'Silhouettes strike poses, patterns pulse, titles slam in sequence',
 'Mod display lettering, huge, angled, part of the composition',
 'Black, white, red/orange mod palette, flat fields',
 'No photoreal actors, no muted palette, no small polite titles',
 'Spy silhouette, geometric pattern, mod title, colour field',
 'Pattern wipe to the next title card',
 ('spy titles', 'títulos de espía', 'mod typography')),
'stained-glass': (0.70, ('fade', 'light-sweep', 'dissolve', 'iris'),
 'Leaded stained glass: coloured panes, black came lines, backlight',
 'Window composition: subject in central lancet, border panes around',
 'Locked window view; light intensity shifts as if sun moves',
 'Light sweeps across panes; colours glow in sequence on cue',
 'Glass-letter inscriptions in border panes, sparing',
 'Jewel glass colours separated by black lead lines, glowing',
 'No un-leaded colour areas, no photographic faces, no flat matte fills',
 'Glass pane, lead came line, lancet frame, border motif, backlight',
 'Light sweep/dissolve to the next window panel',
 ('stained glass', 'vitral', 'lead came', 'vidriera')),
'stick-explainer': (0.45, ('draw-on', 'pop', 'slide', 'wipe'),
 'Stick-figure explainer: minimal figures, props as simple outlines',
 'Figure and one prop centre frame, vast white space',
 'Locked whiteboard-like frame; zoom only for prop detail',
 'Figures act out the beat; props draw in when named',
 'Handwritten labels and speech lines, minimal',
 'Black line on white, one accent colour for the key prop',
 'No detailed anatomy, no scenery clutter, no colour fields',
 'Stick figure, outline prop, label, speech line, accent mark',
 'Figure walks off; next figure/prop draws in',
 ('stick figure', 'figura de palitos', 'stick explainer')),
'swiss-motion': (0.50, ('slide', 'wipe', 'push', 'cut'),
 'Swiss typographic motion: grid, grotesque type, red/black/white',
 'Strict grid layout, type blocks aligned to columns, subject as type/shape',
 'Locked grid frame; elements move on grid tracks only',
 'Type blocks slide along columns, rules extend, numbers count',
 'Helvetica-style grotesque, flush left, size hierarchy strict',
 'White ground, black type, Swiss red accent, grey rules',
 'No centred decorative layouts, no script fonts, no off-grid elements',
 'Type block, grid column, rule line, red accent, numeral',
 'Blocks slide along the grid into the next layout',
 ('swiss motion', 'diseño suizo', 'typographic grid')),
'teardown': (0.50, ('rise', 'slide', 'zoom', 'fade'),
 'Exploded teardown of a real product from reference/CAD, credited: '
 'photographed PBR layers on a dark studio sweep, not drawn line art',
 'Parts exploded along one axis, order preserved, labels beside parts',
 'Three-quarter orbit settling to the exploded axis view',
 'Shell lifts, parts separate in removal order, highlight on named part',
 'Technical labels with part names; credit for the reference',
 'Product-true PBR part colours on a dark graphite studio sweep, '
 'one accent for measured things',
 'No invented internals, no generic symbols for parts, no missing credit',
 'Shell, internal part, exploded axis, label, screw, credit line',
 'Parts restack and re-explode for the next subsystem',
 ('exploded teardown', 'despiece', 'exploded view')),
'telestrator': (0.55, ('draw-on', 'cut', 'freeze', 'wipe'),
 'Real match footage with telestrator drawing over frozen frames',
 'Footage full frame, drawing layer above, subject player circled',
 'Broadcast camera as recorded; freeze frames for analysis beats',
 'Play runs, freezes, arrows/routes draw, play resumes',
 'Broadcast labels for players/zones; hand-drawn telestrator marks',
 'Footage true to source; drawing in bright telestrator yellow/white',
 'No fake footage, no drawing over live motion without freeze logic',
 'Match footage, freeze frame, telestrator arrow, player circle, label',
 'Freeze/release cycle; cut to the next play',
 ('telestrator drawing', 'pizarra deportiva', 'match analysis drawing')),
'thermal-camera': (0.75, ('scan', 'fade', 'zoom', 'cut'),
 'Real thermal imagery with measured temperatures and scale',
 'Thermal field full frame, subject hotspot centred, scale bar at edge',
 'Locked thermal camera framing; slow push to hotspot',
 'Heat blooms and cools as recorded; measurement cursors track points',
 'Mono temperature readouts, scale gradient legend, timestamps',
 'Thermal palette (iron/rainbow) mapped to measured range only',
 'No fake temperatures, no decorative rainbow grade on normal footage',
 'Thermal field, hotspot, temperature cursor, scale legend, timestamp',
 'Palette rescan/cut to the next thermal view',
 ('thermal camera', 'cámara térmica', 'thermal imagery')),
'tilt-shift': (0.60, ('pan', 'push', 'fade', 'drift'),
 'Tilt-shift miniature: real scene blurred to model scale',
 'Miniature-looking subject centre, blur bands top and bottom',
 'High angle looking down, slow pan across the miniature world',
 'Real motion at model-like speed; focus band travels to subject',
 'Minimal captions outside the blur bands',
 'Saturated miniature colours, shallow focus falloff',
 'No CGI model substitution, no blur hiding the subject, no eye-level shots',
 'Miniature subject, blur band, focus strip, saturated ground',
 'Focus band/pan carries to the next miniature area',
 ('tilt-shift', 'efecto miniatura', 'miniature blur')),
'transit-map': (0.60, ('route-draw', 'pan', 'zoom', 'slide'),
 'Original transit diagram from real network data, credited',
 'Schematic network: lines at 45/90 degrees, subject route highlighted',
 'Locked diagram view; pan/zoom along the subject route',
 'Route draws station by station; interchange pulses on transfer beats',
 'Transit grotesque station labels, line badges, legend',
 'Line colours distinct and consistent; ground near-white',
 'No tracing an operator official map, no invented stations/lines',
 'Line, station dot, interchange ring, route highlight, legend, credit',
 'Route-draw carries into the next leg of the journey',
 ('transit map', 'mapa de tránsito', 'station diagram')),
'ukiyoe': (0.50, ('fade', 'drift', 'page-turn', 'wipe'),
 'Woodblock print: flat colour areas, key-block line, bokashi gradients',
 'Subject in flat planes with cropped composition, cartouche at margin',
 'Locked print view; slow drift across the sheet',
 'Colour blocks print in sequence; waves/clouds shift in flat bands',
 'Vertical cartouche calligraphy at one margin',
 'Muted mineral pigments, indigo/vermillion accents, paper cream',
 'No photographic shading, no Western perspective depth, no neon inks',
 'Key-block line, colour flat, bokashi band, cartouche, wave motif',
 'Print slides/page-turns to the next sheet',
 ('ukiyo-e print', 'grabado japonés', 'woodblock print', 'bokashi gradient')),
'urban-sketch': (0.50, ('draw-on', 'fade', 'pan', 'dissolve'),
 'Pen-and-wash urban sketch: ink line first, loose watercolour wash',
 'Street scene with subject building/figure, sketchbook margin visible',
 'Locked sketchbook view; pan across the spread for wide streets',
 'Ink lines draw, wash floods in loosely, details ink last',
 'Handwritten place/date notes in sketch margins',
 'Ink blacks, transparent wash colours, paper white highlights',
 'No ruler-perfect architecture, no opaque fills, no photo tracing look',
 'Ink linework, wash pool, sketchbook margin, handwritten note',
 'Page turn/pan to the next street sketch',
 ('urban sketch', 'boceto urbano', 'pen and wash', 'tinta y aguada')),
'vintage-collage': (0.45, ('slide', 'pop', 'fade', 'page-turn'),
 'Collage of supplied archive engravings/photos, cut edges visible',
 'Layered cut-outs on paper ground, subject engraving largest',
 'Locked collage view; slight parallax between paper layers',
 'Cut-outs slide in, tape/pin down, halftone scraps shuffle',
 'Vintage printed type scraps as captions, period faces',
 'Aged paper, engraving blacks, faded photo tones, one red accent',
 'No archive asset invented, no seamless Photoshop blending, no modern stock',
 'Engraving cut-out, photo scrap, tape strip, type scrap, paper ground',
 'Layers shuffle/slide into the next collage arrangement',
 ('vintage collage', 'collage vintage', 'engraving collage')),
'visual-investigation': (0.40, ('zoom', 'slide', 'fade', 'stamp'),
 'Real documents/evidence material under investigation treatment',
 'Evidence board/page with subject document enlarged, annotations around',
 'Push into document details; pan between linked exhibits',
 'Highlights sweep lines, circles land, timeline string connects exhibits',
 'Mono exhibit labels, timestamps, red annotation marks',
 'Paper/document neutrals, red annotation accent, dark surround',
 'No invented evidence, no conclusions the documents do not support',
 'Evidence document, highlight sweep, annotation circle, timeline, exhibit tag',
 'Zoom out and across to the next exhibit',
 ('visual investigation', 'investigación visual', 'evidence board')),
'watercolor': (0.50, ('fade', 'dissolve', 'draw-on', 'drift'),
 'Watercolour on paper: transparent washes, blooms, reserved whites',
 'Subject washed centre-sheet with paper margin and pigment pooling',
 'Locked sheet view; slow push into wash detail',
 'Washes flood, bloom and dry lighter; ink/pencil detail lands last',
 'Pencil handwritten labels in margins, never over wet wash areas',
 'Transparent pigment colours, paper white is the lightest value',
 'No opaque gouache fills, no hard digital edges, no saturated neon',
 'Wash pool, bloom edge, reserved white, pigment granulation, margin label',
 'Wash dissolves into blank paper; next wash begins',
 ('watercolor wash', 'lavado de acuarela', 'watercolour wash', 'pigment blooms')),
'white-model': (0.40, ('orbit', 'fade', 'light-sweep', 'zoom'),
 'Projection-mapped white model from real model/scan/building data, credited',
 'White physical model centre, projection painting its surfaces',
 'Orbit around the model; projection stays registered to geometry',
 'Projected colour/data sweeps across white surfaces in sequence',
 'Projected labels registered to model faces; credit line outside',
 'White model base, projected colour washes, dark room surround',
 'No invented building data, no unregistered projection, no missing credit',
 'White model, projection wash, registered label, plinth, credit',
 'Projection blacks out and relights the next model state',
 ('projection mapping', 'modelo blanco', 'white model projection')),
'whiteboard': (0.35, ('erase', 'draw-on', 'wipe', 'slide'),
 'Dry-erase marker on whiteboard: squeaky strokes, ghosting, hand in frame',
 'Diagram built centre-board, presenter hand/marker visible at edges',
 'Locked board view with slight reframing between sections',
 'Marker draws in real order; eraser clears zones for the next idea',
 'Marker hand-lettering, underlined headings, circled key terms',
 'White board, black/blue marker, one red accent marker',
 'No digital slide look, no perfect type, no colour-field backgrounds',
 'Marker diagram, hand with marker, eraser, ghost marks, circled term',
 'Eraser wipe clears into the next diagram',
 ('whiteboard marker', 'marcador de pizarra blanca', 'dry-erase marker')),
'woodcut': (0.35, ('stamp', 'fade', 'page-turn', 'wipe'),
 'Woodcut print: gouged white lines in black, bold carved shapes',
 'Subject carved bold centre-block, gouge texture in dark areas',
 'Locked print view; press-down moment for impression beats',
 'Block inks, presses, print lifts; carved lines reveal in sequence',
 'Carved lettering integrated into the block design',
 'Black ink on warm paper; one spot colour at most',
 'No fine engraving lines, no grey washes, no photographic tone',
 'Gouge line, black field, carved lettering, paper impression, block edge',
 'Print lifts; next block presses down',
 ('woodcut print', 'xilografía impresa', 'gouged lines', 'grabado en madera', 'woodblock print')),
'manga-panels': (0.42, ('cut', 'page-turn', 'wipe'),
 'Warm paper, black ink, angled panels and screened shadows',
 'Right-to-left reading order with clear gutters and a dominant panel',
 'Push into the drawing or pull back to reveal the sheet',
 'Timed panel reveals, speed lines and restrained camera travel',
 'Ink lettering inside the panel or a speech balloon',
 'Ivory, black and a single red accent',
 'Avoid gradients and full-colour paintings',
 'Ink panel, gutter, printed dots, spotlight colour',
 'Turn the sheet or cut on the subject',
 ('manga panel', 'viñeta manga', 'screentone')),
'comic-history': (0.55, ('cut', 'page-turn', 'slide'),
 'Paper cutouts, engraved maps and warm card stock',
 'Layered historical setting with a foreground silhouette and clear edges',
 'Track across the printed stage or push into a detail',
 'Pivot paper figures around their joints and move the cast shadows',
 'Period lettering on paper tags',
 'Muted print colours and warm ink',
 'Avoid translucent paper, gloss or invented geographic evidence',
 'Printed backdrop, hinged figure, card edge, cast shadow',
 'Slide another panel over the sheet or turn the page',
 ('paper puppet', 'títere de papel', 'mapa impreso')),
'text-flash-cuts': (0.95, ('cut', 'flash', 'match-cut'),
 'Flat cel portraits, angular forms and high-contrast text',
 'A large isolated figure and a bold diagonal field',
 'Jump between silhouette, face and detail',
 'Snap poses on the beat with brief red and black accents',
 'Oversized display lettering on a solid field',
 'Signal red, off-white and near-black',
 'Avoid soft glows, texture and blurred edges',
 'Cutout, title card, silhouette, hard shadow',
 'Cut between matching poses or punctuate an impact with a flash',
 ('text flash cut', 'corte tipográfico', 'cel portrait')),
}


class StyleFidelityError(ValueError):
    """Brief/QA fidelity bounce; message names code, scene and fix."""


def normalize_style(style):
    slug = str(style or '').strip().lower()
    slug = slug.split(':', 1)[-1] if slug.startswith('lemo:') else slug
    return re.sub(r'[^a-z0-9]+', '-', slug).strip('-')


_CATALOG = None


def catalog():
    """slug -> film-engines entry (label/category/material/status)."""
    global _CATALOG
    if _CATALOG is None:
        path = SKILL / 'templates' / 'film-engines.json'
        data = json.loads(path.read_text(encoding='utf-8'))
        _CATALOG = {entry['slug']: entry for entry in data['styles']}
    return _CATALOG


def has_row(style):
    """True when style is one of the fidelity-row Film styles."""
    return normalize_style(style) in ROWS


def fidelity_row(style):
    slug = normalize_style(style)
    if slug not in ROWS:
        raise StyleFidelityError(
            f'unknown-style: "{style}" has no fidelity row; use one of '
            f'the {len(ROWS)} verified Film styles (lemo:<slug>).')
    (cap, transitions, material, composition, camera, motion,
     typography, color, avoid, components, transition,
     signature) = ROWS[slug]
    entry = catalog().get(slug, {})
    return {
        'slug': slug, 'label': entry.get('label', slug),
        'category': entry.get('category', ''),
        'saturationCap': cap, 'transitions': list(transitions),
        'material': material, 'composition': composition,
        'camera': camera, 'motion': motion, 'typography': typography,
        'color': color, 'avoid': avoid, 'components': components,
        'transition': transition, 'signatureTerms': list(signature),
    }


def all_rows():
    return [fidelity_row(slug) for slug in sorted(ROWS)]


def _norm(text):
    text = unicodedata.normalize('NFKD', str(text or ''))
    text = ''.join(c for c in text if not unicodedata.combining(c))
    return re.sub(r'\s+', ' ', text.lower()).strip()


_LEXICON = None


def _lexicon():
    """signature term (normalized) -> owner slugs."""
    global _LEXICON
    if _LEXICON is None:
        _LEXICON = {}
        for slug, row in ROWS.items():
            for term in row[-1]:
                _LEXICON.setdefault(_norm(term), set()).add(slug)
    return _LEXICON


_NEGATION = re.compile(
    r'\b(no|not|never|without|avoid|sin|nunca|evita|evitar)\b[^.;,]{0,24}$')
_SKIP_KEYS = {'assumptions', 'avoid', 'avoidance', 'negative',
              'negativeprompt', 'subject', 'subjects', 'style',
              'styleslug', 'transition', 'palette', 'colors', 'colours'}


def _scan_text(value, key=''):
    if key.replace('_', '').lower() in _SKIP_KEYS:
        return []
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        out = []
        for k, v in value.items():
            out += _scan_text(v, str(k))
        return out
    if isinstance(value, (list, tuple)):
        out = []
        for item in value:
            out += _scan_text(item, key)
        return out
    return []


def _term_hits(text_norm, term_norm):
    if term_norm not in text_norm:
        return []
    hits = []
    for match in re.finditer(
            r'(?<![a-z0-9])' + re.escape(term_norm) + r'(?![a-z0-9])',
            text_norm):
        before = text_norm[max(0, match.start() - 32):match.start()]
        if _NEGATION.search(before):
            continue
        hits.append(match.start())
    return hits


def _error(code, scene, detail, fix):
    return {'code': code, 'scene': scene, 'detail': detail, 'fix': fix}


_TRANSITION_ALIASES = {
    'crossfade': 'fade', 'cross-fade': 'fade', 'match': 'match-cut',
    'hard-cut': 'cut', 'page turn': 'page-turn', 'route draw': 'route-draw',
    'draw on': 'draw-on', 'light sweep': 'light-sweep',
    'whip pan': 'whip-pan', 'channel change': 'channel-change',
}
_MISSING_TRANSITIONS = {'', 'none', 'null', 'no', 'no-transition',
                        'sin-transicion', 'sin transición', 'n/a'}


def _normalize_transition(value):
    if isinstance(value, dict):
        value = value.get('type') or value.get('name') or ''
    text = _norm(value).replace('_', '-')
    text = _TRANSITION_ALIASES.get(text, text)
    return re.sub(r'\s+', '-', text)


def _check_transition(row, value, scene, is_final, errors):
    transition = _normalize_transition(value)
    if transition in _MISSING_TRANSITIONS:
        if not is_final:
            errors.append(_error(
                'missing-transition', scene,
                f'no transition declared into the next scene for '
                f'{row["slug"]}',
                'declare one of: ' + ', '.join(row['transitions']) +
                f' ({row["transition"]})'))
        return
    allowed = set(row['transitions'])
    # fade/dissolve are one family; a style allowing either allows both.
    if transition in ('fade', 'dissolve') and allowed & {'fade', 'dissolve'}:
        return
    if transition not in allowed:
        errors.append(_error(
            'style-mixing', scene,
            f'transition "{transition}" is outside the {row["slug"]} '
            f'vocabulary',
            'use one of: ' + ', '.join(row['transitions'])))


def _parse_color(value):
    if isinstance(value, dict):
        value = value.get('color') or value.get('hex') or value.get('value')
    if isinstance(value, (list, tuple)) and len(value) >= 3:
        r, g, b = (float(c) for c in value[:3])
        if max(r, g, b) > 1:
            r, g, b = r / 255, g / 255, b / 255
        return r, g, b
    text = str(value or '').strip().lower()
    match = re.fullmatch(r'#?([0-9a-f]{3}|[0-9a-f]{6})', text)
    if match:
        hexpart = match.group(1)
        if len(hexpart) == 3:
            hexpart = ''.join(c * 2 for c in hexpart)
        return tuple(int(hexpart[i:i + 2], 16) / 255 for i in (0, 2, 4))
    match = re.fullmatch(r'rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)', text)
    if match:
        return tuple(int(c) / 255 for c in match.groups())
    return None


def palette_saturation(palette):
    """(mean, max, count) HSV saturation of a declared palette."""
    values = []
    for item in palette or []:
        rgb = _parse_color(item)
        if rgb is not None:
            values.append(colorsys.rgb_to_hsv(*rgb)[1])
    if not values:
        return None, None, 0
    return (round(sum(values) / len(values), 4),
            round(max(values), 4), len(values))


_SATURATION_PHRASES = ('oversaturated', 'over-saturated', 'hiper saturado',
                       'hipersaturado', 'sobresaturado', 'neon rainbow',
                       'arcoiris neon', 'vivid saturated',
                       'saturacion maxima', 'maximum saturation')


def _check_saturation(row, palette, text_norm, scene, errors, warnings):
    cap = row['saturationCap']
    mean, peak, count = palette_saturation(palette)
    if count:
        if mean > cap:
            errors.append(_error(
                'saturation', scene,
                f'palette mean saturation {mean:.2f} exceeds the '
                f'{row["slug"]} cap {cap:.2f} ({count} colours)',
                f'desaturate toward the style colour rule: {row["color"]}'))
        elif peak > min(1.0, cap + 0.45):
            warnings.append(
                f'{scene}: one palette colour saturates at {peak:.2f} '
                f'against a {cap:.2f} mean cap for {row["slug"]}; '
                'keep it a small accent.')
    if cap < 0.60:
        for phrase in _SATURATION_PHRASES:
            if _term_hits(text_norm, phrase):
                errors.append(_error(
                    'saturation', scene,
                    f'brief asks for "{phrase}" but {row["slug"]} caps '
                    f'mean saturation at {cap:.2f}',
                    f'follow the style colour rule: {row["color"]}'))
                break


_STOPWORDS = {
    'the', 'a', 'an', 'of', 'and', 'or', 'with', 'in', 'on', 'at', 'to',
    'el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'y', 'o', 'con',
    'en', 'su', 'sus', 'main', 'subject', 'principal', 'sujeto'}


def _subject_tokens(subject):
    if isinstance(subject, dict):
        subject = subject.get('name') or subject.get('label') or \
            subject.get('id') or ''
    tokens = [t for t in re.findall(r'[a-z0-9]+', _norm(subject))
              if len(t) > 2 and t not in _STOPWORDS]
    return tokens


def _token_present(token, corpus_norm):
    stem = token[:-1] if token.endswith('s') and len(token) > 3 else token
    return bool(re.search(r'(?<![a-z0-9])' + re.escape(stem) +
                          r's?(?![a-z0-9])', corpus_norm))


def _check_subject(subjects, corpus_norm, scene, errors):
    declared = []
    for subject in subjects or []:
        tokens = _subject_tokens(subject)
        if tokens:
            declared.append((subject, tokens))
    if not declared:
        errors.append(_error(
            'subject-absent', scene,
            'no subject declared for this scene',
            'declare subject (or a highlighted component) and draw it: '
            'the narration subject must be visible, not implied'))
        return
    for subject, tokens in declared:
        head = tokens[-1]
        if not _token_present(head, corpus_norm):
            name = subject.get('name') if isinstance(subject, dict) \
                else subject
            errors.append(_error(
                'subject-absent', scene,
                f'declared subject "{name}" is nowhere in the brief, '
                'components or model',
                f'put the {name} in foreground/action and in '
                'components/model, labelled; a backdrop alone is not '
                'the subject'))


def _check_mixing(row, declared_style, text_norm, scene, errors):
    if declared_style:
        other = normalize_style(declared_style)
        if other and other != row['slug']:
            errors.append(_error(
                'style-mixing', scene,
                f'scene declares style "{declared_style}" inside a '
                f'{row["slug"]} job',
                f'author every scene in {row["slug"]} only; one job, '
                'one style'))
    own_terms = [_norm(t) for t in row['signatureTerms']]
    foreign = []
    for term, owners in _lexicon().items():
        if row['slug'] in owners:
            continue
        if any(term in own or own in term for own in own_terms):
            continue
        if term in text_norm and _term_hits(text_norm, term):
            foreign.append((term, sorted(owners)))
    for term, owners in sorted(foreign)[:6]:
        errors.append(_error(
            'style-mixing', scene,
            f'"{term}" is signature material of {", ".join(owners)}, '
            f'not {row["slug"]}',
            f'restage it in {row["slug"]} material: {row["material"]}'))


def _as_list(value):
    if value is None:
        return []
    return value if isinstance(value, list) else [value]


def _first(*values):
    for value in values:
        if value not in (None, '', [], {}):
            return value
    return None


def validate_scene_fidelity(style, scene, *, is_final=False,
                            scene_id=None):
    """Fidelity report for one authored scene/brief. Never raises on
    content problems (unknown style raises); inspect report['errors'].

    Scene shape is the authored one already in use: optional
    visualBrief/visualContext, styleScene{components,model}, plus
    subject/subjects, palette/colors, transition, style declarations
    at scene, brief or styleScene level.
    """
    row = fidelity_row(style)
    scene = scene if isinstance(scene, dict) else {}
    brief = scene.get('visualBrief') if isinstance(
        scene.get('visualBrief'), dict) else scene
    context = scene.get('visualContext') if isinstance(
        scene.get('visualContext'), dict) else {}
    style_scene = scene.get('styleScene') if isinstance(
        scene.get('styleScene'), dict) else {}
    label = str(scene_id or scene.get('id') or scene.get('beatId')
                or 'scene')
    errors, warnings = [], []

    components = _as_list(_first(scene.get('components'),
                                 style_scene.get('components')))
    model = _first(scene.get('model'), style_scene.get('model')) or {}
    elements = _as_list(model.get('elements')) if isinstance(
        model, dict) else []
    corpus_parts = _scan_text(brief) + _scan_text(context)
    for item in components + elements:
        if isinstance(item, dict):
            corpus_parts += [str(item.get(k) or '') for k in
                             ('label', 'kind', 'id', 'name')]
    corpus = _norm(' '.join(corpus_parts))

    declared_style = _first(scene.get('style'), scene.get('styleSlug'),
                            brief.get('style'), style_scene.get('style'))
    _check_mixing(row, declared_style, corpus, label, errors)

    palette = _first(scene.get('palette'), scene.get('colors'),
                     scene.get('colours'), brief.get('palette'),
                     style_scene.get('palette'))
    _check_saturation(row, _as_list(palette), corpus, label,
                      errors, warnings)

    transition = _first(scene.get('transition'),
                        scene.get('transitionToNext'),
                        brief.get('transition'),
                        style_scene.get('transition'))
    _check_transition(row, transition, label, is_final, errors)

    subjects = []
    for source in (scene.get('subjects'), scene.get('subject'),
                   context.get('subject'), brief.get('subjects'),
                   brief.get('subject'), style_scene.get('subject')):
        subjects += _as_list(source)
    if not subjects:
        highlighted = [c for c in components if isinstance(c, dict)
                       and c.get('highlight')]
        subjects = [c.get('label') or c.get('kind')
                    for c in highlighted]
    _check_subject(subjects, corpus, label, errors)

    return {'style': row['slug'], 'scene': label,
            'ok': not errors, 'errors': errors, 'warnings': warnings}


def validate_brief_fidelity(style, brief, *, subject=None, palette=None,
                            transition=None, is_final=False,
                            scene_id=None):
    """Brief-level entry point (visualBrief dict + declared extras)."""
    scene = {'visualBrief': brief if isinstance(brief, dict) else {}}
    if isinstance(brief, dict):
        for key in ('subject', 'subjects', 'palette', 'colors',
                    'transition', 'style', 'components', 'model'):
            if brief.get(key) is not None:
                scene[key] = brief[key]
    if subject is not None:
        scene['subject'] = subject
    if palette is not None:
        scene['palette'] = palette
    if transition is not None:
        scene['transition'] = transition
    return validate_scene_fidelity(style, scene, is_final=is_final,
                                   scene_id=scene_id)


def validate_scenes_fidelity(style, scenes):
    """All scenes; only the final scene may omit its transition."""
    row = fidelity_row(style)
    scenes = scenes if isinstance(scenes, list) else []
    if not scenes:
        error = _error('subject-absent', 'scenes',
                       'no scenes to validate',
                       'author at least one scene with its subject '
                       'drawn and labelled')
        return {'style': row['slug'], 'ok': False, 'errors': [error],
                'warnings': [], 'scenes': []}
    reports = [validate_scene_fidelity(
        style, scene, is_final=index == len(scenes) - 1)
        for index, scene in enumerate(scenes)]
    errors = [e for report in reports for e in report['errors']]
    warnings = [w for report in reports for w in report['warnings']]
    return {'style': row['slug'], 'ok': not errors, 'errors': errors,
            'warnings': warnings, 'scenes': reports}


def frame_saturation(image_path):
    """Mean HSV saturation of a frame image; None without Pillow."""
    try:
        from PIL import Image
    except ImportError:
        return None
    with Image.open(image_path) as image:
        small = image.convert('HSV').resize((96, 96))
        data = list(small.getdata())
    return round(sum(pixel[1] for pixel in data) / (len(data) * 255), 4)


def validate_frame_fidelity(style, image_path, *, scene_id=None):
    """QA saturation check on a sampled frame (subject/transition are
    brief-level checks; a frame cannot prove them)."""
    row = fidelity_row(style)
    label = str(scene_id or Path(image_path).name)
    errors, warnings = [], []
    mean = frame_saturation(image_path)
    cap = min(0.92, row['saturationCap'] + 0.05)
    if mean is None:
        errors.append(_error(
            'saturation', label,
            'frame saturation unmeasured: Pillow (PIL) unavailable',
            'install Pillow into the Python running VES, then '
            're-run QA; saturation is not passed blind'))
    elif mean > cap:
        errors.append(_error(
            'saturation', label,
            f'frame mean saturation {mean:.2f} exceeds the '
            f'{row["slug"]} frame cap {cap:.2f}',
            f'grade back toward the style colour rule: {row["color"]}'))
    return {'style': row['slug'], 'scene': label, 'ok': not errors,
            'errors': errors, 'warnings': warnings,
            'frameSaturation': mean, 'frameCap': cap}


def assert_fidelity(report):
    """Raise StyleFidelityError with every bounce, or return report."""
    if report.get('errors'):
        lines = [f'[{e["code"]}] {e["scene"]}: {e["detail"]}. '
                 f'Fix: {e["fix"]}' for e in report['errors']]
        raise StyleFidelityError(
            'Style fidelity bounce:\n- ' + '\n- '.join(lines))
    return report


_FIDELITY_KEYS = ('visualBrief', 'visualContext', 'subject', 'subjects',
                  'palette', 'colors', 'transition', 'styleScene',
                  'components')


def qa_report_for_project(project):
    """QA entry point: fidelity report from a project's authored files.

    Style comes from authoring/brief.json (or script.json); scenes from
    the storyboard, film-validation or script sections, whichever
    carries fidelity metadata. Returns None when the job style is not
    a Film style; a warn-status report when no scene declares fidelity
    metadata (legacy projects are not failed blind, but the gap is
    named); otherwise the validate_scenes_fidelity report.
    """
    project = Path(project)
    style = None
    for relative in ('authoring/brief.json', 'writing/script.json'):
        path = project / relative
        if path.is_file():
            try:
                data = json.loads(path.read_text(encoding='utf-8-sig'))
            except (OSError, ValueError):
                continue
            style = data.get('style') or style
            if style:
                break
    if normalize_style(style) not in ROWS:
        return None
    scenes = []
    candidates = [project / 'direction' / f'storyboard.{tag}.json'
                  for tag in ('short', 'long')]
    candidates += [project / 'authoring' / 'film-validation.json',
                   project / 'writing' / 'script.json']
    for path in candidates:
        if not path.is_file():
            continue
        try:
            data = json.loads(path.read_text(encoding='utf-8-sig'))
        except (OSError, ValueError):
            continue
        found = data.get('scenes') or data.get('sections') or []
        scenes = [s for s in found if isinstance(s, dict)
                  and any(s.get(k) for k in _FIDELITY_KEYS)]
        if scenes:
            break
    if not scenes:
        return {'style': normalize_style(style), 'ok': True,
                'status': 'warn', 'errors': [],
                'warnings': ['no scene declares fidelity metadata '
                             '(subject/palette/transition/visualBrief); '
                             'style fidelity unmeasured in QA'],
                'scenes': []}
    report = validate_scenes_fidelity(style, scenes)
    report['status'] = 'pass' if report['ok'] else 'fail'
    return report


def render_matrix():
    rows = all_rows()
    categories = []
    for row in rows:
        if row['category'] not in categories:
            categories.append(row['category'])
    lines = [
        '# Style fidelity matrix — 100 Film styles', '',
        'Original VES guardrail rules, one row per Film style, '
        'written from each style\'s medium and category. No upstream '
        'STYLE.md text is reproduced here; those guides stay in the '
        'user\'s local Lemo-Opuscar library and remain the production '
        'reference. This matrix is the brief/QA contract enforced by '
        '`scripts/style_fidelity.py` (generated from it; do not edit '
        'by hand — run `python style_fidelity.py --write-matrix '
        'docs/style-fidelity-matrix.md`).', '',
        '## Validation contract (brief + QA)', '',
        'A scene brief bounces, with a named fix, on:', '',
        '- **style-mixing** — a foreign style\'s signature material or '
        'term in the brief, a declared style that is not the job '
        'style, or a transition outside the style vocabulary below.',
        '- **saturation** — declared palette mean HSV saturation over '
        'the style cap, saturation-demanding wording in a muted '
        'style, or a sampled frame over its frame cap (cap + 0.05).',
        '- **missing-transition** — no transition declared into the '
        'next scene (the final scene is exempt).',
        '- **subject-absent** — no subject declared (a highlighted '
        'component counts), or the declared subject appears nowhere '
        'in the brief, components or model. For `backrooms` the '
        'subject is the room itself: declare it and describe it.', '',
        'Negated mentions ("no neon tubes") and the brief '
        '`assumptions` field do not count as mixing. Saturation caps '
        'bound the palette mean, so one small accent may exceed the '
        'cap; a warning fires when a single colour is far over it.', '',
        '## Summary', '',
        '| Style | Category | Saturation cap | Transitions |',
        '|---|---|---|---|',
    ]
    for row in rows:
        lines.append(
            f'| `{row["slug"]}` {row["label"]} | {row["category"]} | '
            f'{row["saturationCap"]:.2f} | '
            f'{", ".join(row["transitions"])} |')
    labels = {'material': 'Material', 'composition': 'Composition',
              'camera': 'Camera', 'motion': 'Motion',
              'typography': 'Typography', 'color': 'Colour',
              'avoid': 'Do not', 'components': 'Components',
              'transition': 'Transition'}
    for category in categories:
        lines += ['', f'## {category}', '']
        for row in [r for r in rows if r['category'] == category]:
            lines += [f'### `{row["slug"]}` — {row["label"]}', '']
            for field in FIELDS:
                lines.append(f'- **{labels[field]}:** {row[field]}')
            lines += [
                f'- **Machine checks:** saturation cap '
                f'{row["saturationCap"]:.2f}; transitions '
                f'{", ".join(row["transitions"])}; signature terms '
                + ', '.join(f'"{t}"' for t in row['signatureTerms']),
                '']
    return '\n'.join(lines).rstrip() + '\n'


def main(argv=None):
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--style', help='lemo:<slug> or <slug>')
    parser.add_argument('--brief', help='JSON visualBrief/scene file')
    parser.add_argument('--scenes', help='JSON list of scenes file')
    parser.add_argument('--frame', help='frame image for QA saturation')
    parser.add_argument('--write-matrix', metavar='PATH')
    parser.add_argument('--check-matrix', metavar='PATH')
    parser.add_argument('--list', action='store_true')
    args = parser.parse_args(argv)
    if args.list:
        print(json.dumps([r['slug'] for r in all_rows()], indent=2))
        return 0
    if args.write_matrix:
        Path(args.write_matrix).write_text(render_matrix(),
                                           encoding='utf-8')
        print(f'wrote {args.write_matrix} ({len(ROWS)} styles)')
        return 0
    if args.check_matrix:
        current = Path(args.check_matrix).read_text(encoding='utf-8')
        if current != render_matrix():
            print('matrix out of sync; regenerate with --write-matrix')
            return 1
        print(f'matrix in sync ({len(ROWS)} styles)')
        return 0
    if not args.style:
        parser.error('--style is required for brief/scenes/frame checks')
    if args.frame:
        report = validate_frame_fidelity(args.style, args.frame)
    elif args.scenes:
        data = json.loads(Path(args.scenes).read_text(
            encoding='utf-8-sig'))
        report = validate_scenes_fidelity(
            args.style, data.get('scenes', data)
            if isinstance(data, dict) else data)
    elif args.brief:
        data = json.loads(Path(args.brief).read_text(
            encoding='utf-8-sig'))
        report = validate_scene_fidelity(args.style, data)
    else:
        parser.error('one of --brief, --scenes or --frame is required')
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report['ok'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
