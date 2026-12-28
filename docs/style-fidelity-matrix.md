# Style fidelity matrix — 100 Film styles

Original VES guardrail rules, one row per Film style, written from each style's medium and category. No upstream STYLE.md text is reproduced here; those guides stay in the user's local Lemo-Opuscar library and remain the production reference. This matrix is the brief/QA contract enforced by `scripts/style_fidelity.py` (generated from it; do not edit by hand — run `python style_fidelity.py --write-matrix docs/style-fidelity-matrix.md`).

## Validation contract (brief + QA)

A scene brief bounces, with a named fix, on:

- **style-mixing** — a foreign style's signature material or term in the brief, a declared style that is not the job style, or a transition outside the style vocabulary below.
- **saturation** — declared palette mean HSV saturation over the style cap, saturation-demanding wording in a muted style, or a sampled frame over its frame cap (cap + 0.05).
- **missing-transition** — no transition declared into the next scene (the final scene is exempt).
- **subject-absent** — no subject declared (a highlighted component counts), or the declared subject appears nowhere in the brief, components or model. For `backrooms` the subject is the room itself: declare it and describe it.

Negated mentions ("no neon tubes") and the brief `assumptions` field do not count as mixing. Saturation caps bound the palette mean, so one small accent may exceed the cap; a warning fires when a single colour is far over it.

## Summary

| Style | Category | Saturation cap | Transitions |
|---|---|---|---|
| `archive-lighttable` Archive Light Table | Instruments & Evidence | 0.35 | fade, slide, light-sweep, dissolve |
| `art-deco` Art Deco | Graphic & Type | 0.55 | iris, wipe, fade, curtain |
| `ascii-crt` CRT ASCII Terminal | Film & Tape | 0.45 | cut, scan, channel-change, glitch |
| `assembly-line-diagram` Assembly-Line Diagram | Line Diagrams | 0.45 | slide, push, wipe, pan |
| `backrooms` Liminal Found Footage | Film & Tape | 0.30 | cut, fade, dissolve |
| `barrio-sitcom` Comedia de barrio | Cartoons | 0.72 | cut, dissolve |
| `bauhaus-shapes` Bauhaus Shapes | Graphic & Type | 0.70 | slide, pop, wipe, spin |
| `blueprint` Blueprint | Line Diagrams | 0.40 | draw-on, wipe, fade, slide |
| `brick-toy` Brick Toy | 3D & Miniature | 0.75 | pop, slide, drop, wipe |
| `briefing-board` Engineering Briefing Board | Instruments & Evidence | 0.40 | slide, push, fade, stamp |
| `caption-news` Caption News | Edit & Documentary | 0.50 | cut, slide, wipe, push |
| `cel-anime-80s` 80s Cel Anime | Cartoons | 0.65 | cut, wipe, flash, pan |
| `chalkboard` Chalkboard | Sketch & Board | 0.25 | erase, draw-on, fade, wipe |
| `circuit-board` Circuit Board | Light & Lines | 0.60 | scan, draw-on, zoom, fade |
| `city-symphony` City Symphony | Edit & Documentary | 0.45 | cut, dissolve, wipe, match-cut |
| `colored-pencil` Colored-Pencil Science Illustration | Painting & Illustration | 0.50 | draw-on, fade, slide, dissolve |
| `comic-history` Comic History Cartoon | Cartoons | 0.55 | cut, page-turn, slide |
| `countdown` Live Countdown Split-screen | Edit & Documentary | 0.60 | cut, split, slide, flash |
| `crayon-book` Crayon Picture Book | Painting & Illustration | 0.60 | page-turn, draw-on, fade, slide |
| `crayon-world` Crayon World 3D | 3D & Miniature | 0.65 | push, pan, dissolve, page-turn |
| `dark-documentary` Radar Sweep Documentary | Instruments & Evidence | 0.35 | fade, scan, dissolve, cut |
| `dark-keynote` Dark Tech Keynote | Screens & Interfaces | 0.55 | fade, slide, zoom, push |
| `data-physical` Data Physicalization | Data & Maps | 0.55 | drop, rise, slide, push |
| `dataviz` Data Storytelling | Data & Maps | 0.55 | draw-on, wipe, fade, slide |
| `desktop-flythrough` Tabletop App Flythrough | Screens & Interfaces | 0.50 | pan, push, slide, zoom |
| `double-exposure` Double Exposure | Film & Tape | 0.45 | dissolve, fade, match-cut |
| `engraving` Copperplate Engraving | Print & Printmaking | 0.20 | draw-on, fade, wipe, page-turn |
| `firefly-pointillism` Firefly Pointillism | Light & Lines | 0.65 | fade, dissolve, drift, zoom |
| `flat-space-explainer` Scale Zoom Explainer | Graphic & Type | 0.55 | zoom, push, fade, slide |
| `flow-field` Flow-field Wind Lines | Light & Lines | 0.55 | draw-on, fade, drift, wipe |
| `game-show` Rhythm Game Show | Games | 0.80 | cut, flash, pop, split |
| `gilded-illumination` Gilded Illumination | Traditional Crafts | 0.55 | page-turn, fade, light-sweep, draw-on |
| `glass-product` Glass Product Render | 3D & Miniature | 0.45 | zoom, fade, slide, light-sweep |
| `halftone-dossier` Halftone Dossier | Print & Printmaking | 0.35 | stamp, slide, fade, page-turn |
| `hardcore-info` Line-Art Cutaway | Line Diagrams | 0.55 | draw-on, zoom, wipe, slide |
| `hd-2d` 2.5D Pixel Art | Games | 0.70 | pan, push, fade, slide |
| `hologram-hud` Sci-fi Hologram HUD | Screens & Interfaces | 0.65 | scan, zoom, fade, wipe |
| `impasto` Impasto Oil Painting | Painting & Illustration | 0.60 | fade, dissolve, push, wipe |
| `ink-wash` Chinese Ink Wash | Traditional Crafts | 0.30 | fade, dissolve, draw-on, drift |
| `instruction-manual` Instruction Manual Art | Line Diagrams | 0.40 | page-turn, slide, draw-on, pop |
| `ipad-sketch` Tablet Sketch Explainer | Sketch & Board | 0.50 | draw-on, fade, slide, wipe |
| `iso-infographic` Isometric Infographic | Line Diagrams | 0.55 | rise, slide, fade, push |
| `isometric-picture-book` Isometric People Scene | 3D & Miniature | 0.60 | pan, fade, slide, pop |
| `kino-montage` Constructivist Montage | Edit & Documentary | 0.35 | cut, wipe, match-cut, flash |
| `lidar-survey` LiDAR Survey | Instruments & Evidence | 0.55 | scan, zoom, fade, drift |
| `living-screencast` Mascot Screencast | Screens & Interfaces | 0.55 | slide, push, pop, fade |
| `lowpoly-island` Low-poly Isometric Island | 3D & Miniature | 0.65 | orbit, push, fade, rise |
| `manga-panels` Manga Panels | Cartoons | 0.42 | cut, page-turn, wipe |
| `map-explainer` 3D Map Explainer | Data & Maps | 0.50 | zoom, pan, route-draw, fade |
| `marker-paper` Marker on Paper | Sketch & Board | 0.55 | draw-on, page-turn, fade, slide |
| `memphis-diorama` Memphis Diorama | 3D & Miniature | 0.75 | pop, slide, spin, wipe |
| `microgame` Microgame Frenzy | Games | 0.80 | cut, flash, pop, split |
| `microscope` Under the Microscope | Instruments & Evidence | 0.45 | zoom, fade, drift, scan |
| `midcentury-toon` Mid-century Cartoon | Cartoons | 0.60 | wipe, pop, slide, iris |
| `neon-tubes` Neon Tubes | Light & Lines | 0.85 | fade, flash, draw-on, cut |
| `news-package` Broadcast News Package | Edit & Documentary | 0.50 | cut, slide, wipe, push |
| `newsreel` 1920s Newsreel | Edit & Documentary | 0.20 | cut, fade, iris, wipe |
| `one-bit-dither` 1-bit Dither | Screens & Interfaces | 0.15 | cut, pixelate, wipe, fade |
| `one-line` One-line Drawing | Sketch & Board | 0.35 | draw-on, fade, drift, wipe |
| `oscilloscope-math` Oscilloscope Math | Light & Lines | 0.60 | draw-on, scan, fade, zoom |
| `paper-lantern` Paper-cut Lightbox | Traditional Crafts | 0.55 | fade, drift, light-sweep, dissolve |
| `paper-popup` Paper Pop-up Book | 3D & Miniature | 0.60 | page-turn, pop, rise, fold |
| `papercut-red` Red Paper-cut | Traditional Crafts | 0.45 | fade, slide, wipe, draw-on |
| `pen-plotter` Pen Plotter | Line Diagrams | 0.40 | draw-on, fade, wipe, slide |
| `pictogram-motion` Pictogram Motion | Graphic & Type | 0.55 | pop, slide, wipe, match-cut |
| `pip-simulation` Blob Simulation | Data & Maps | 0.60 | fade, zoom, drift, split |
| `pixel-rpg` 16-bit Pixel RPG | Games | 0.70 | cut, fade, slide, pixelate |
| `pop-art` Pop Art | Print & Printmaking | 0.90 | pop, cut, flash, split |
| `precise-mechanism` Color-Coded Mechanism | Line Diagrams | 0.55 | draw-on, zoom, wipe, fade |
| `printed-long-take` Scratchboard Long Take | Print & Printmaking | 0.30 | drift, fade, dissolve, pan |
| `risograph` Risograph Print | Print & Printmaking | 0.65 | slide, fade, wipe, stamp |
| `rubber-hose` 1930s Rubber Hose Cartoon | Cartoons | 0.55 | iris, wipe, pop, fade |
| `satellite-briefing` Satellite Briefing | Instruments & Evidence | 0.45 | zoom, scan, fade, slide |
| `scifi-toon` Sci-Fi Sitcom Toon | Cartoons | 0.70 | cut, wipe, pop, flash |
| `scratch-film` Scratch Film | Film & Tape | 0.45 | cut, flash, scratch, fade |
| `security-xray` Security X-ray | Instruments & Evidence | 0.55 | scan, fade, zoom, cut |
| `shadow-puppet` Shadow Puppetry | Traditional Crafts | 0.35 | fade, drift, curtain, dissolve |
| `silent-film` 1920s Silent Film | Film & Tape | 0.20 | fade, iris, cut, curtain |
| `silhouette-rhythm` Silhouette Rhythm | Graphic & Type | 0.60 | cut, pop, slide, flash |
| `silkscreen-poster` Silkscreen Travel Poster | Print & Printmaking | 0.65 | slide, wipe, fade, stamp |
| `sketchnote` Sketchnote | Sketch & Board | 0.50 | draw-on, slide, fade, pop |
| `spreadsheet` Spreadsheet Film | Screens & Interfaces | 0.45 | slide, wipe, fade, push |
| `spy-titles` 60s Spy Title Sequence | Graphic & Type | 0.65 | wipe, slide, iris, fade |
| `stained-glass` Stained Glass | Traditional Crafts | 0.70 | fade, light-sweep, dissolve, iris |
| `stick-explainer` Stick-figure Explainer | Sketch & Board | 0.45 | draw-on, pop, slide, wipe |
| `swiss-motion` Swiss Motion Graphics | Graphic & Type | 0.50 | slide, wipe, push, cut |
| `teardown` Exploded Teardown | Line Diagrams | 0.50 | rise, slide, zoom, fade |
| `telestrator` Sports Telestrator | Edit & Documentary | 0.55 | draw-on, cut, freeze, wipe |
| `text-flash-cuts` Text Flash Cuts | Graphic & Type | 0.95 | cut, flash, match-cut |
| `thermal-camera` Thermal Camera | Instruments & Evidence | 0.75 | scan, fade, zoom, cut |
| `tilt-shift` Tilt-Shift Miniature | 3D & Miniature | 0.60 | pan, push, fade, drift |
| `transit-map` Transit Map | Data & Maps | 0.60 | route-draw, pan, zoom, slide |
| `ukiyoe` Ukiyo-e | Traditional Crafts | 0.50 | fade, drift, page-turn, wipe |
| `urban-sketch` Urban Sketch · Pen & Wash | Painting & Illustration | 0.50 | draw-on, fade, pan, dissolve |
| `vintage-collage` Vintage Engraving Collage | Print & Printmaking | 0.45 | slide, pop, fade, page-turn |
| `visual-investigation` Visual Investigation | Edit & Documentary | 0.40 | zoom, slide, fade, stamp |
| `watercolor` Watercolor Brush | Painting & Illustration | 0.50 | fade, dissolve, draw-on, drift |
| `white-model` Projection-Mapped Model | Data & Maps | 0.40 | orbit, fade, light-sweep, zoom |
| `whiteboard` Whiteboard Explainer | Sketch & Board | 0.35 | erase, draw-on, wipe, slide |
| `woodcut` Woodcut Print | Print & Printmaking | 0.35 | stamp, fade, page-turn, wipe |

## Instruments & Evidence

### `archive-lighttable` — Archive Light Table

- **Material:** Real archive objects (glass negatives, slides, letters, clippings) on a cool backlit light table; nothing drawn or generated stands in
- **Composition:** Objects at true proportions on the glowing table; one object chosen per beat, neighbours cropped at the edges
- **Camera:** Glide across the table, loupe lands on the object, push through the lens; inside, a photograph opens into parallax depth
- **Motion:** Loupe lands and lifts; inside the glass a negative turns positive, a line lights up, a number lifts off the page
- **Typography:** Mono catalogue numbers/dates/readings pinned to the object; sans labels on leaders; serif only for the one carried name
- **Colour:** Cool near-white table, archive greys and paper tones unregraded, exactly one signal colour for marks and readings
- **Do not:** No invented or generated archive objects, no vintage/sepia filter, no halftone dots, no charts, no keynote slides
- **Components:** Glass negative, loupe, catalogue tag, leader mark, caption plate
- **Transition:** Loupe lifts and glides to the next object; light sweep between folders
- **Machine checks:** saturation cap 0.35; transitions fade, slide, light-sweep, dissolve; signature terms "light table", "mesa de luz", "archive photo", "foto de archivo", "glass negative", "negativo de vidrio", "loupe", "lupa de archivo"

### `briefing-board` — Engineering Briefing Board

- **Material:** One physical whiteboard wall filmed: enamel, window light, ghosts of erased marker, frame and tray; cut-out photos of real things
- **Composition:** One continuous wall, no pages; every shot a crop of the final briefing, seen whole only in the closing pull-back
- **Camera:** Camera rides the marker lines fact to fact; push-in on the active exhibit, long pull-back to the whole wall at the end
- **Motion:** Cut-out photos land with weight and settle; magnets clack on, tags swing, marker ink draws itself, stamps land on verdicts
- **Typography:** Marker lettering drawn glyph by glyph; printed tags/cards in a sturdy sans, credits in mono
- **Colour:** Enamel and warm-grey wall; graphite ink names/rules, blue is water/measurement, red only for the decision (2-3 marks max)
- **Do not:** No invented data or generated photo as a real object, no pages or keynote headers, no dissolves, no hand-drawn whiteboard explainer
- **Components:** Cut-out photo, magnet, tag, steel ruler, stamp, dimension line
- **Transition:** Camera rides the line to the next exhibit; stamp closes a beat; final pull-back shows the whole wall
- **Machine checks:** saturation cap 0.40; transitions slide, push, fade, stamp; signature terms "briefing board", "tablero de evidencia", "pinned exhibit", "whiteboard wall", "pared pizarra", "enamel board"

### `dark-documentary` — Radar Sweep Documentary

- **Material:** Real documentary material under a radar-sweep / night-watch treatment
- **Composition:** Dark frame, subject caught in a sweep of light or scope ring
- **Camera:** Slow push or locked surveillance framing; sweep sets the tempo
- **Motion:** Radar sweep reveals, then darkness reclaims; blips mark findings
- **Typography:** Mono scope readouts, coordinates, timestamps at frame edges
- **Colour:** Near-black ground, phosphor/amber sweep, desaturated evidence
- **Do not:** No jump scares, no invented readings, no bright explainer palette
- **Components:** Scope ring, sweep wedge, blip, readout, evidence plate
- **Transition:** Sweep passes and the next scene is revealed in its wake
- **Machine checks:** saturation cap 0.35; transitions fade, scan, dissolve, cut; signature terms "radar sweep", "barrido de radar", "night documentary"

### `lidar-survey` — LiDAR Survey

- **Material:** Real LiDAR/scan point cloud with measured scale and readings
- **Composition:** Point-cloud terrain/object filling frame, survey grid beneath
- **Camera:** Orbit/drift through the cloud at survey height
- **Motion:** Scan sweeps accumulate points; measured features highlight in place
- **Typography:** Mono survey readouts: scale, coordinates, elevation values
- **Colour:** Elevation colour ramp on dark ground, white measurement marks
- **Do not:** No invented terrain, no solid mesh hiding the points, no fake readings
- **Components:** Point cloud, survey grid, scale bar, elevation label, scan sweep
- **Transition:** Sweep completes and the next survey area accumulates
- **Machine checks:** saturation cap 0.55; transitions scan, zoom, fade, drift; signature terms "lidar scan", "nube de puntos", "point cloud survey"

### `microscope` — Under the Microscope

- **Material:** Real microscopy imagery with scale bar and measured readings
- **Composition:** Circular/rectangular microscope field, subject organism/structure centre
- **Camera:** Slow drift across the field; zoom steps between magnifications
- **Motion:** Subject moves as recorded; focus plane shifts reveal layers
- **Typography:** Mono scale/readout labels at field edge, magnification stated
- **Colour:** Stain/imaging colours true to source, dark surround
- **Do not:** No invented organisms, no fake scale, no cartoon microbes as evidence
- **Components:** Microscope field, subject specimen, scale bar, magnification label
- **Transition:** Focus blur dissolves to the next magnification/field
- **Machine checks:** saturation cap 0.45; transitions zoom, fade, drift, scan; signature terms "microscopy field", "campo de microscopio", "magnification label"

### `satellite-briefing` — Satellite Briefing

- **Material:** Real satellite imagery/data with measured values, briefing overlays
- **Composition:** Imagery filling frame, subject site boxed, readout panel at edge
- **Camera:** Orbital push from region to site; locked for measurement beats
- **Motion:** Box locks on, measurements draw, change comparison wipes across
- **Typography:** Mono briefing labels, coordinates, dates, measured values
- **Colour:** Imagery true to source; overlay in one briefing accent
- **Do not:** No invented imagery or values, no decorative HUD clutter
- **Components:** Satellite plate, target box, measurement line, readout, date stamp
- **Transition:** Zoom/box moves to the next site; comparison wipe for change
- **Machine checks:** saturation cap 0.45; transitions zoom, scan, fade, slide; signature terms "satellite briefing", "imagen satelital", "satellite imagery"

### `security-xray` — Security X-ray

- **Material:** Real X-ray/scan imagery, or objects modelled as solids by density
- **Composition:** Scanned object centred in the inspection frame, contents layered by density
- **Camera:** Locked scanner view; slow push as the belt carries the object through
- **Motion:** Scan line sweeps, dense parts flare, layers separate by material class
- **Typography:** Mono inspection readouts; material labels only where density supports them
- **Colour:** Dual-energy palette: organics warm, metals blue/black, on dark ground
- **Do not:** No invented contents, no medical claims, no decorative glow outlines
- **Components:** Scanned object, density layer, scan line, material label, belt frame
- **Transition:** Belt carries the object out; next item enters the scanner
- **Machine checks:** saturation cap 0.55; transitions scan, fade, zoom, cut; signature terms "security x-ray", "rayos x de seguridad", "x-ray scan", "dual-energy"

### `thermal-camera` — Thermal Camera

- **Material:** Real thermal imagery with measured temperatures and scale
- **Composition:** Thermal field full frame, subject hotspot centred, scale bar at edge
- **Camera:** Locked thermal camera framing; slow push to hotspot
- **Motion:** Heat blooms and cools as recorded; measurement cursors track points
- **Typography:** Mono temperature readouts, scale gradient legend, timestamps
- **Colour:** Thermal palette (iron/rainbow) mapped to measured range only
- **Do not:** No fake temperatures, no decorative rainbow grade on normal footage
- **Components:** Thermal field, hotspot, temperature cursor, scale legend, timestamp
- **Transition:** Palette rescan/cut to the next thermal view
- **Machine checks:** saturation cap 0.75; transitions scan, fade, zoom, cut; signature terms "thermal camera", "cámara térmica", "thermal imagery"


## Graphic & Type

### `art-deco` — Art Deco

- **Material:** Flat gilded geometry: sunbursts, chevrons, stepped towers, inlay lines
- **Composition:** Strict bilateral symmetry around a central tower or figure
- **Camera:** Locked frontal or slow symmetrical dolly; no handheld drift
- **Motion:** Ornaments unfold in mirrored pairs; bulbs chase along outlines
- **Typography:** Tall geometric capitals, letterspaced, centred on the axis
- **Colour:** Black, cream, gold and one jewel tone; flat fills only
- **Do not:** No gradients-as-volume, no organic blobs, no photographic texture
- **Components:** Sunburst, chevron band, stepped frame, bulb row, mirrored figure
- **Transition:** Iris or stepped wipe opening from the centre axis
- **Machine checks:** saturation cap 0.55; transitions iris, wipe, fade, curtain; signature terms "art deco", "sunburst", "chevron dorado", "gilded geometry"

### `bauhaus-shapes` — Bauhaus Shapes

- **Material:** Primary geometric primitives: circle, triangle, square, bar, semicircle
- **Composition:** Asymmetric grid balance; shapes overlap on a strict module
- **Camera:** Locked flat frame; shapes move, camera does not
- **Motion:** Shapes slide, rotate a quarter-turn and snap to the grid on beat
- **Typography:** Geometric sans, lowercase, set as another block in the grid
- **Colour:** Red, yellow, blue, black and off-white; flat, unmodulated
- **Do not:** No gradients, no shadows-as-depth, no decorative curves
- **Components:** Circle, triangle, square, bar, grid lines, type block
- **Transition:** Shapes slide out and the next arrangement snaps in
- **Machine checks:** saturation cap 0.70; transitions slide, pop, wipe, spin; signature terms "bauhaus shapes", "primary shapes", "formas primarias"

### `flat-space-explainer` — Scale Zoom Explainer

- **Material:** Flat vector space: layered planes, scale-zoom from object to cosmos
- **Composition:** Subject centred, scale context rings/planes behind it
- **Camera:** Continuous zoom in/out through orders of magnitude
- **Motion:** Planes parallax past; subject scales while labels swap at thresholds
- **Typography:** Clean grotesque scale labels with real units
- **Colour:** Deep space navy, flat planet/object colours, white type
- **Do not:** No photoreal nebulae, no invented distances, no cluttered starfields
- **Components:** Subject plane, scale ring, unit label, background plane, marker
- **Transition:** Zoom carries through the subject into the next scale
- **Machine checks:** saturation cap 0.55; transitions zoom, push, fade, slide; signature terms "scale zoom", "zoom de escala", "flat space explainer"

### `pictogram-motion` — Pictogram Motion

- **Material:** Pictogram figures and symbols in motion, signage language
- **Composition:** Row/grid of pictograms acting out the sequence left to right
- **Camera:** Locked signage frame; pan along the pictogram row
- **Motion:** Figures morph pose to pose; symbols swap on the beat
- **Typography:** Signage grotesque captions under each pictogram
- **Colour:** Flat signage colours: black figures, one accent, white ground
- **Do not:** No detailed faces, no perspective scenes, no decorative illustration
- **Components:** Pictogram figure, symbol, caption, grid cell, arrow
- **Transition:** Pictogram morphs into the next symbol in sequence
- **Machine checks:** saturation cap 0.55; transitions pop, slide, wipe, match-cut; signature terms "pictogram figures", "figuras pictograma", "signage figures"

### `silhouette-rhythm` — Silhouette Rhythm

- **Material:** Bold silhouettes dancing/marching in rhythm against flat colour fields
- **Composition:** Figure row across frame, negative space as choreography
- **Camera:** Locked frontal stage; colour field swaps on the beat
- **Motion:** Figures cycle in rhythm, shapes multiply and mirror on accents
- **Typography:** Bold grotesque words timed to beats, part of the choreography
- **Colour:** Black silhouettes on saturated flat fields, field colour rotates
- **Do not:** No facial detail, no gradients, no off-beat motion
- **Components:** Silhouette figure, colour field, beat word, mirrored row
- **Transition:** Field colour cuts on beat to the next formation
- **Machine checks:** saturation cap 0.60; transitions cut, pop, slide, flash; signature terms "silhouette rhythm", "siluetas rítmicas", "dancing silhouettes"

### `spy-titles` — 60s Spy Title Sequence

- **Material:** 60s spy title sequence: bold silhouettes, geometric patterns, mod type
- **Composition:** Figure silhouettes against op-art/geometry, title dominant
- **Camera:** Locked graphic frame; patterns slide behind figures
- **Motion:** Silhouettes strike poses, patterns pulse, titles slam in sequence
- **Typography:** Mod display lettering, huge, angled, part of the composition
- **Colour:** Black, white, red/orange mod palette, flat fields
- **Do not:** No photoreal actors, no muted palette, no small polite titles
- **Components:** Spy silhouette, geometric pattern, mod title, colour field
- **Transition:** Pattern wipe to the next title card
- **Machine checks:** saturation cap 0.65; transitions wipe, slide, iris, fade; signature terms "spy titles", "títulos de espía", "mod typography"

### `swiss-motion` — Swiss Motion Graphics

- **Material:** Swiss typographic motion: grid, grotesque type, red/black/white
- **Composition:** Strict grid layout, type blocks aligned to columns, subject as type/shape
- **Camera:** Locked grid frame; elements move on grid tracks only
- **Motion:** Type blocks slide along columns, rules extend, numbers count
- **Typography:** Helvetica-style grotesque, flush left, size hierarchy strict
- **Colour:** White ground, black type, Swiss red accent, grey rules
- **Do not:** No centred decorative layouts, no script fonts, no off-grid elements
- **Components:** Type block, grid column, rule line, red accent, numeral
- **Transition:** Blocks slide along the grid into the next layout
- **Machine checks:** saturation cap 0.50; transitions slide, wipe, push, cut; signature terms "swiss motion", "diseño suizo", "typographic grid"

### `text-flash-cuts` — Text Flash Cuts

- **Material:** Flat cel portraits, angular forms and high-contrast text
- **Composition:** A large isolated figure and a bold diagonal field
- **Camera:** Jump between silhouette, face and detail
- **Motion:** Snap poses on the beat with brief red and black accents
- **Typography:** Oversized display lettering on a solid field
- **Colour:** Signal red, off-white and near-black
- **Do not:** Avoid soft glows, texture and blurred edges
- **Components:** Cutout, title card, silhouette, hard shadow
- **Transition:** Cut between matching poses or punctuate an impact with a flash
- **Machine checks:** saturation cap 0.95; transitions cut, flash, match-cut; signature terms "text flash cut", "corte tipográfico", "cel portrait"


## Film & Tape

### `ascii-crt` — CRT ASCII Terminal

- **Material:** Monospace character cells on a curved CRT with scanlines and phosphor glow
- **Composition:** Subject built from glyph density, centred in a terminal frame
- **Camera:** Locked to the tube; occasional vertical roll or tracking slip
- **Motion:** Characters retype cell by cell; cursor blink drives the rhythm
- **Typography:** Monospace only, one cell grid, block characters for mass
- **Colour:** One phosphor hue (green or amber) on near-black, brightness is shading
- **Do not:** No proportional fonts, no smooth vector curves, no full-colour fills
- **Components:** Glyph field, cursor, scanline mask, status line, prompt
- **Transition:** Hard cut with a scanline roll or channel-change burst
- **Machine checks:** saturation cap 0.45; transitions cut, scan, channel-change, glitch; signature terms "ascii art", "crt screen", "scanlines", "phosphor glow", "terminal glyph"

### `backrooms` — Liminal Found Footage

- **Material:** Procedural liminal interior: yellowed walls, carpet, humming fluorescents
- **Composition:** Empty room, doorways receding off-axis; subject small or absent-by-design*
- **Camera:** Slow handheld drift at standing height, occasional wrong turn
- **Motion:** Near-stillness; light hum flicker and distant movement only
- **Typography:** No on-screen type except a found timestamp or camcorder overlay
- **Colour:** Sickly yellow-green, low saturation, blown ceiling panels
- **Do not:** No jump-scare monsters, no clean modern interiors, no saturated grade
- **Components:** Wall panels, carpet plane, ceiling lights, doorway, exit sign
- **Transition:** Hard cut to another empty room, or slow fade through a doorway
- **Machine checks:** saturation cap 0.30; transitions cut, fade, dissolve; signature terms "backrooms", "liminal space", "espacio liminal", "fluorescent hum"

### `double-exposure` — Double Exposure

- **Material:** User photograph blended inside a silhouette; two images, one shape
- **Composition:** Large profile/figure silhouette filled with the photographic scene
- **Camera:** Locked silhouette; inner photograph drifts slowly
- **Motion:** Inner scene pans within the mask; silhouette edges breathe
- **Typography:** Minimal caption outside the silhouette, never across the face
- **Colour:** Photographic tones unified by one duotone-leaning grade
- **Do not:** No stock silhouette without the user photo, no busy collage edges
- **Components:** Silhouette mask, inner photo, edge glow, caption strip
- **Transition:** Silhouette morphs/dissolves into the next figure
- **Machine checks:** saturation cap 0.45; transitions dissolve, fade, match-cut; signature terms "double exposure", "doble exposición", "silhouette photo"

### `scratch-film` — Scratch Film

- **Material:** Directly scratched/painted film stock: marks on emulsion, sprocket edge
- **Composition:** Abstract-to-subject marks filling frame, film edge visible
- **Camera:** Locked to the film strip; jitter and weave throughout
- **Motion:** Scratches dance frame to frame; painted shapes pulse and morph
- **Typography:** Scratched lettering directly on film, uneven and brief
- **Colour:** Emulsion colours and clear-film whites on black, high contrast
- **Do not:** No clean vector shapes, no stable digital framing, no photo realism
- **Components:** Scratch marks, painted blob, sprocket holes, film edge, jitter
- **Transition:** Scratch burst/flash into the next film segment
- **Machine checks:** saturation cap 0.45; transitions cut, flash, scratch, fade; signature terms "scratch film", "película rayada", "sprocket holes", "emulsion marks"

### `silent-film` — 1920s Silent Film

- **Material:** 1920s silent film: vignette, grain, intertitles, theatrical acting
- **Composition:** Stage-like framing, subject centred, painted backdrop flats
- **Camera:** Locked period camera with gate weave; iris for emphasis
- **Motion:** Exaggerated gesture at period speed; intertitles carry dialogue
- **Typography:** Serif intertitle cards with decorative borders
- **Colour:** Black-and-white, warm ageing, soft halation on highlights
- **Do not:** No colour, no sync-sound graphics, no modern camera moves
- **Components:** Intertitle card, vignette, backdrop flat, subject figure, grain
- **Transition:** Fade/iris to intertitle and back
- **Machine checks:** saturation cap 0.20; transitions fade, iris, cut, curtain; signature terms "silent film", "cine mudo", "intertitle card"


## Line Diagrams

### `assembly-line-diagram` — Assembly-Line Diagram

- **Material:** TRUE WebGL 3D factory line: perspective conveyor, volumetric station machines, workers, colour-coded pipes overhead
- **Composition:** Stations left to right along the belt, product gaining a part at each stop, plaques above machines
- **Camera:** Perspective three-quarter camera, lateral tracking following the workpiece station to station, orbit drift
- **Motion:** Workpiece advances in indexed steps; each station acts once, in order
- **Typography:** Station plaques with the process verb, numbered in sequence
- **Colour:** Diagram palette on paper ground, one accent for the active station
- **Do not:** No flat front elevation, no 2D rooms, no unlabelled stations
- **Components:** Belt, station frame, tool head, workpiece, step badge, arrow
- **Transition:** Belt carries the workpiece into the next station (push)
- **Machine checks:** saturation cap 0.45; transitions slide, push, wipe, pan; signature terms "assembly line", "línea de ensamblaje", "conveyor station"

### `blueprint` — Blueprint

- **Material:** White linework on cyanotype blue, dimension lines and hatch fills
- **Composition:** Orthographic views aligned on a grid: plan, elevation, section
- **Camera:** Locked drafting view; slow zoom into one detail callout
- **Motion:** Lines draw on in drafting order; dimensions extend and lock
- **Typography:** Technical lettering, all caps, dimension numerals with units
- **Colour:** Blueprint blue ground, white lines, one pale accent for the focus part
- **Do not:** No colour fills, no perspective rendering, no photo textures
- **Components:** Outline, centre line, dimension arrow, hatch, title block, callout
- **Transition:** New sheet wipes in, or lines redraw into the next view
- **Machine checks:** saturation cap 0.40; transitions draw-on, wipe, fade, slide; signature terms "blueprint blue", "cyanotype blue", "dimension lines", "title block"

### `hardcore-info` — Line-Art Cutaway

- **Material:** Line-art cutaway: a real-sized object traced live into black-line technical drawing on warm white paper, cut open in section
- **Composition:** Assembled subject centred on the sheet; A-A section plane explicit, layers open along the A-A axis staying registered to the section, never a floating exploded stack
- **Camera:** Object turns, camera zooms to the part being named and flies into the section; dimension lines measure in perspective
- **Motion:** Layers open one by one along the A-A axis on cue, cut faces hatched, accent travels the explained path, labels draw in
- **Typography:** Technical grotesque part names on dot-and-leader labels; mono specs with units; text writes on left to right
- **Colour:** Warm white paper, black ink line hierarchy, grey value tiers, exactly one accent colour for the explained path only
- **Do not:** No dark studio/PBR exploded teardown, no blueprint blue, no generic symbol for a part, no unlabelled internals, no shadows
- **Components:** Shell, named part, A-A section line, section hatch, leader, dimension line
- **Transition:** Layers close back into the assembled section and the cutaway redraws for the next system
- **Machine checks:** saturation cap 0.55; transitions draw-on, zoom, wipe, slide; signature terms "line-art cutaway", "corte técnico", "cutaway parts", "section a-a", "sección a-a", "hatched section"

### `instruction-manual` — Instruction Manual Art

- **Material:** Manual line art: numbered steps, exploded parts, warning pictograms
- **Composition:** One step per frame, parts laid out in assembly order
- **Camera:** Locked page view; push into the step being performed
- **Motion:** Part moves into place, arrow shows direction, checkmark confirms
- **Typography:** Manual sans, step numerals in circles, short imperative labels
- **Colour:** Black line on white, one accent for warnings and the active part
- **Do not:** No decorative scenes, no unnumbered steps, no invented warnings
- **Components:** Step numeral, part outline, direction arrow, screw callout, checkmark
- **Transition:** Page turn to the next numbered step
- **Machine checks:** saturation cap 0.40; transitions page-turn, slide, draw-on, pop; signature terms "instruction manual", "manual de instrucciones", "numbered steps"

### `iso-infographic` — Isometric Infographic

- **Material:** Isometric flat-shaded blocks and icons on a measured grid
- **Composition:** Isometric scene with subject building/object raised centre-grid
- **Camera:** Locked isometric angle; pan across the grid between zones
- **Motion:** Blocks rise from the grid, pins drop, routes draw between them
- **Typography:** Grotesque labels with pin numbers; numbers sourced or marked synthetic
- **Colour:** Flat isometric tints, consistent light direction, one accent zone
- **Do not:** No perspective distortion, no unsourced pin numbers, no photo texture
- **Components:** Iso block, grid tile, numbered pin, route line, label
- **Transition:** Camera pans the grid; blocks sink and rise as the next zone
- **Machine checks:** saturation cap 0.55; transitions rise, slide, fade, push; signature terms "isometric infographic", "infografía isométrica", "iso blocks"

### `pen-plotter` — Pen Plotter

- **Material:** Pen-plotter line work from real elevation data, credited
- **Composition:** Contour/line field filling sheet, subject ridge/valley centred
- **Camera:** Locked sheet view; follow the pen head on detail beats
- **Motion:** Pen draws line after line in plotter order; hatch density builds form
- **Typography:** Plotted mono labels, elevation values, credit line
- **Colour:** One or two pen inks on paper white; density is tone
- **Do not:** No filled colour washes, no invented elevation, no photo texture
- **Components:** Contour line, pen head, hatch field, elevation label, credit
- **Transition:** Pen lifts, sheet swaps, next plot begins
- **Machine checks:** saturation cap 0.40; transitions draw-on, fade, wipe, slide; signature terms "pen plotter", "trazador de pluma", "contour lines", "curvas de nivel"

### `precise-mechanism` — Color-Coded Mechanism

- **Material:** Colour-coded mechanism teaching movement; tooth counts stated
- **Composition:** Mechanism centred, each moving part in its own flat colour
- **Camera:** Locked technical view; zoom to the meshing point being explained
- **Motion:** Gears/linkages move at true relative rates; highlight follows force path
- **Typography:** Technical labels with counts/ratios, leader lines to each part
- **Colour:** Flat part colours on neutral ground, one highlight at a time
- **Do not:** No wrong gear ratios, no unlabelled parts, no decorative machinery
- **Components:** Gear, linkage, axle, colour key, ratio label, force arrow
- **Transition:** Mechanism redraws into the next configuration
- **Machine checks:** saturation cap 0.55; transitions draw-on, zoom, wipe, fade; signature terms "precise mechanism", "mecanismo preciso", "gear ratio"

### `teardown` — Exploded Teardown

- **Material:** Exploded teardown of a real product from reference/CAD, credited: photographed PBR layers on a dark studio sweep, not drawn line art
- **Composition:** Parts exploded along one axis, order preserved, labels beside parts
- **Camera:** Three-quarter orbit settling to the exploded axis view
- **Motion:** Shell lifts, parts separate in removal order, highlight on named part
- **Typography:** Technical labels with part names; credit for the reference
- **Colour:** Product-true PBR part colours on a dark graphite studio sweep, one accent for measured things
- **Do not:** No invented internals, no generic symbols for parts, no missing credit
- **Components:** Shell, internal part, exploded axis, label, screw, credit line
- **Transition:** Parts restack and re-explode for the next subsystem
- **Machine checks:** saturation cap 0.50; transitions rise, slide, zoom, fade; signature terms "exploded teardown", "despiece", "exploded view"


## Cartoons

### `barrio-sitcom` — Comedia de barrio

- **Material:** Original 2D neighborhood comedy with fine contours and flat color
- **Composition:** Three-quarter characters in a grounded street or interior setting
- **Camera:** Group establishing shot and individual reactions with consistent eyelines
- **Motion:** Blinking, speaking turns, articulated gestures and held props
- **Typography:** Keep dialogue in the caption track
- **Colour:** Warm skin tones and distinct clothing colors against a detailed set
- **Do not:** Avoid copied characters, mascot proportions and disconnected joints
- **Components:** Original cast, character wardrobe, foreground gestures, local background
- **Transition:** Cut between speakers or dissolve between locations
- **Machine checks:** saturation cap 0.72; transitions cut, dissolve; signature terms "neighborhood sitcom", "comedia de barrio"

### `cel-anime-80s` — 80s Cel Anime

- **Material:** Hand-painted cels over painted backgrounds, visible line boil
- **Composition:** Character foreground against a detailed painted establishing background
- **Camera:** Slow pan across background painting; held frames with mouth cycles
- **Motion:** Limited animation: holds, two-frame cycles, speed lines for action
- **Typography:** Period sans titles; no modern UI type inside the scene
- **Colour:** Warm cel palette, soft airbrush skies, slightly faded film blacks
- **Do not:** No smooth 3D camera, no vector-clean lines, no modern colour grading
- **Components:** Character cel, background painting, speed lines, cel shadow, grain
- **Transition:** Cut or painted wipe; white flash for impact beats
- **Machine checks:** saturation cap 0.65; transitions cut, wipe, flash, pan; signature terms "cel anime", "anime ochentero", "speed lines", "líneas de velocidad"

### `comic-history` — Comic History Cartoon

- **Material:** Paper cutouts, engraved maps and warm card stock
- **Composition:** Layered historical setting with a foreground silhouette and clear edges
- **Camera:** Track across the printed stage or push into a detail
- **Motion:** Pivot paper figures around their joints and move the cast shadows
- **Typography:** Period lettering on paper tags
- **Colour:** Muted print colours and warm ink
- **Do not:** Avoid translucent paper, gloss or invented geographic evidence
- **Components:** Printed backdrop, hinged figure, card edge, cast shadow
- **Transition:** Slide another panel over the sheet or turn the page
- **Machine checks:** saturation cap 0.55; transitions cut, page-turn, slide; signature terms "paper puppet", "títere de papel", "mapa impreso"

### `manga-panels` — Manga Panels

- **Material:** Warm paper, black ink, angled panels and screened shadows
- **Composition:** Right-to-left reading order with clear gutters and a dominant panel
- **Camera:** Push into the drawing or pull back to reveal the sheet
- **Motion:** Timed panel reveals, speed lines and restrained camera travel
- **Typography:** Ink lettering inside the panel or a speech balloon
- **Colour:** Ivory, black and a single red accent
- **Do not:** Avoid gradients and full-colour paintings
- **Components:** Ink panel, gutter, printed dots, spotlight colour
- **Transition:** Turn the sheet or cut on the subject
- **Machine checks:** saturation cap 0.42; transitions cut, page-turn, wipe; signature terms "manga panel", "viñeta manga", "screentone"

### `midcentury-toon` — Mid-century Cartoon

- **Material:** Mid-century limited animation: flat shapes, atomic motifs, textured fills
- **Composition:** Character staged against flat backdrop shapes and starbursts
- **Camera:** Locked stage; background pans in flat layers
- **Motion:** Snappy limited cycles, pose-to-pose pops, shape morphs
- **Typography:** Period display lettering, angled baselines, starburst badges
- **Colour:** Mustard, teal, coral, cream; flat with print texture
- **Do not:** No full-animation smoothness, no modern gradients, no photoreal sets
- **Components:** Flat character, atomic motif, backdrop shape, starburst, texture grain
- **Transition:** Shape wipe or iris to the next gag setup
- **Machine checks:** saturation cap 0.60; transitions wipe, pop, slide, iris; signature terms "midcentury cartoon", "caricatura cincuentera", "atomic motif"

### `rubber-hose` — 1930s Rubber Hose Cartoon

- **Material:** 1930s rubber-hose cartoon: noodle limbs, pie eyes, bouncing cycles
- **Composition:** Character centre-stage on simple backdrop, props with faces
- **Camera:** Locked stage; background scrolls in loops for walks
- **Motion:** Bouncy walk cycles, limb stretches, squash-and-stretch gags
- **Typography:** Period cartoon lettering on signs; intertitle-style captions
- **Colour:** Warm limited palette, soft film grain, cream highlights
- **Do not:** No modern rigging stiffness, no photoreal sets, no neon palette
- **Components:** Hose-limb character, pie eyes, gloved hands, backdrop loop, prop face
- **Transition:** Iris out/in or backdrop wipe to the next gag
- **Machine checks:** saturation cap 0.55; transitions iris, wipe, pop, fade; signature terms "rubber hose", "caricatura años 30", "pie eyes", "noodle limbs"

### `scifi-toon` — Sci-Fi Sitcom Toon

- **Material:** Sci-fi sitcom cartoon: flat characters, retro-future sets, gag timing
- **Composition:** Sitcom stage framing: characters in a retro-future room set
- **Camera:** Locked multi-cam sitcom angles, cuts on punchlines
- **Motion:** Pose-to-pose acting, gadget gags, reaction holds
- **Typography:** Retro-future display lettering on signs and devices
- **Colour:** Saturated retro palette: teal, orange, cream, chrome accents
- **Do not:** No photoreal sci-fi, no grimdark grading, no modern UI realism
- **Components:** Toon character, retro device, set backdrop, gag prop, sign lettering
- **Transition:** Cut on punchline; device wipe between set areas
- **Machine checks:** saturation cap 0.70; transitions cut, wipe, pop, flash; signature terms "sci-fi toon", "caricatura sci-fi", "retro-future set"


## 3D & Miniature

### `brick-toy` — Brick Toy

- **Material:** Interlocking plastic bricks with studs, built in visible layers
- **Composition:** Miniature diorama on a baseplate, subject built brick by brick
- **Camera:** Low orbit around the build, tilt-shift feel, snap zooms
- **Motion:** Bricks drop and click into place; figures hop stud to stud
- **Typography:** Chunky rounded sans on tiles/signs only, sparingly
- **Colour:** Saturated primary plastic, even studio light, soft shadows
- **Do not:** No melted/organic forms, no photoreal humans, no studless surfaces
- **Components:** Baseplate, brick stack, stud row, minifigure, tile sign
- **Transition:** Build pops apart and reassembles as the next scene
- **Machine checks:** saturation cap 0.75; transitions pop, slide, drop, wipe; signature terms "brick toy", "ladrillos de juguete", "baseplate", "minifigure"

### `crayon-world` — Crayon World 3D

- **Material:** Crayon-textured 3D world: waxy surfaces, paper sky, drawn edges
- **Composition:** Diorama landscape with foreground subject and layered crayon hills
- **Camera:** Slow dolly/orbit through the diorama at subject height
- **Motion:** World elements bob and sway; strokes shimmer as surfaces move
- **Typography:** Crayon hand letters on signs only; captions stay outside the world
- **Colour:** Crayon primaries over paper white; texture in every fill
- **Do not:** No smooth plastic 3D, no photoreal sky, no untextured surfaces
- **Components:** Crayon terrain, subject figure, paper sky, stroke texture, sign
- **Transition:** Camera pushes through a crayon arch/hill into the next diorama
- **Machine checks:** saturation cap 0.65; transitions push, pan, dissolve, page-turn; signature terms "crayon world", "mundo de crayón", "crayon texture"

### `glass-product` — Glass Product Render

- **Material:** Real product reference rendered as glass: refraction, caustics, studio light
- **Composition:** Product hero centre on seamless studio ground, reflection below
- **Camera:** Slow orbit with rack-focus feel between product details
- **Motion:** Light sweeps across glass; product rotates in measured steps
- **Typography:** Minimal luxury sans, spec lines aligned to product edges
- **Colour:** Clear glass, soft studio neutrals, one tinted accent
- **Do not:** No fake product geometry, no busy backgrounds, no plastic look
- **Components:** Glass body, caustic pool, reflection, spec callout, backdrop
- **Transition:** Light sweep refracts into the next product angle
- **Machine checks:** saturation cap 0.45; transitions zoom, fade, slide, light-sweep; signature terms "glass product", "producto de cristal", "caustics", "cáusticas"

### `isometric-picture-book` — Isometric People Scene

- **Material:** Isometric illustrated people scene, storybook flat colour
- **Composition:** Diorama room/street corner, characters acting out the beat
- **Camera:** Locked isometric corner view; gentle pan to follow action
- **Motion:** Characters walk, gesture and handle props in simple cycles
- **Typography:** Storybook serif captions outside the diorama, never on walls
- **Colour:** Warm flat storybook palette, soft shadows on the floor plane
- **Do not:** No photoreal people, no perspective interiors, no UI overlays
- **Components:** Iso room, character, prop, floor shadow, caption strip
- **Transition:** Pan to the next corner of the diorama world
- **Machine checks:** saturation cap 0.60; transitions pan, fade, slide, pop; signature terms "isometric people", "escena isométrica", "picture book diorama"

### `lowpoly-island` — Low-poly Isometric Island

- **Material:** Low-poly faceted island: flat triangles, stylised water and trees
- **Composition:** Island diorama centre, subject structure on its shore/peak
- **Camera:** Slow orbit around the island, gentle altitude change
- **Motion:** Water facets shimmer, trees sway in facets, subject builds up
- **Typography:** Minimal rounded sans labels floating off the island edge
- **Colour:** Flat facet colours, sky gradient, saturated but harmonious
- **Do not:** No smooth subdivided meshes, no photoreal water, no texture maps
- **Components:** Facet terrain, low-poly tree, water plane, subject build, cloud blob
- **Transition:** Orbit carries to the next face of the island
- **Machine checks:** saturation cap 0.65; transitions orbit, push, fade, rise; signature terms "low-poly island", "isla low poly", "faceted terrain"

### `memphis-diorama` — Memphis Diorama

- **Material:** Memphis pattern diorama: squiggles, confetti shapes, pastel geometry
- **Composition:** Playful stage set with pattern backdrop and geometric props
- **Camera:** Locked stage with punch-in zooms on subject props
- **Motion:** Shapes pop, bounce and rotate a quarter-turn on beat
- **Typography:** Chunky geometric sans, tilted baselines, pattern-filled letters sparingly
- **Colour:** Pastel ground, saturated confetti accents, black squiggle lines
- **Do not:** No muted corporate palette, no photoreal props, no symmetry worship
- **Components:** Squiggle, confetti shape, geometric prop, pattern backdrop, subject
- **Transition:** Confetti burst wipes to the next stage arrangement
- **Machine checks:** saturation cap 0.75; transitions pop, slide, spin, wipe; signature terms "memphis diorama", "diorama memphis", "confetti shapes"

### `paper-popup` — Paper Pop-up Book

- **Material:** Pop-up book engineering: folded card layers standing off the page
- **Composition:** Open spread with subject erected centre, fold lines visible
- **Camera:** Three-quarter view into the spread; slow orbit as pages open
- **Motion:** Layers unfold and stand as the page opens; tabs pull moving parts
- **Typography:** Printed storybook type on the page base, never on pop-up faces
- **Colour:** Printed card colours, white fold edges, soft page shadows
- **Do not:** No flat illustration pretending depth, no hidden fold mechanics
- **Components:** Pop-up layer, fold crease, pull tab, page base, printed caption
- **Transition:** Page turn collapses one spread and erects the next
- **Machine checks:** saturation cap 0.60; transitions page-turn, pop, rise, fold; signature terms "paper pop-up", "libro desplegable", "pop-up book"

### `tilt-shift` — Tilt-Shift Miniature

- **Material:** Tilt-shift miniature: real scene blurred to model scale
- **Composition:** Miniature-looking subject centre, blur bands top and bottom
- **Camera:** High angle looking down, slow pan across the miniature world
- **Motion:** Real motion at model-like speed; focus band travels to subject
- **Typography:** Minimal captions outside the blur bands
- **Colour:** Saturated miniature colours, shallow focus falloff
- **Do not:** No CGI model substitution, no blur hiding the subject, no eye-level shots
- **Components:** Miniature subject, blur band, focus strip, saturated ground
- **Transition:** Focus band/pan carries to the next miniature area
- **Machine checks:** saturation cap 0.60; transitions pan, push, fade, drift; signature terms "tilt-shift", "efecto miniatura", "miniature blur"


## Edit & Documentary

### `caption-news` — Caption News

- **Material:** Sourced real footage/photos/documents under a caption-led layout
- **Composition:** Full-frame evidence with a bold caption band anchoring the lower third
- **Camera:** Locked or slow push on the evidence; captions carry the motion
- **Motion:** Caption lines replace on the spoken phrase; highlights sweep words
- **Typography:** Heavy grotesque captions, high contrast, keyword in accent colour
- **Colour:** Neutral evidence grade; caption band in black/white plus one accent
- **Do not:** No unsourced imagery, no decorative animation over evidence
- **Components:** Evidence plate, caption band, source credit, keyword highlight
- **Transition:** Hard cut on the phrase; caption band slides to the next story
- **Machine checks:** saturation cap 0.50; transitions cut, slide, wipe, push; signature terms "caption news", "banda de subtítulos", "caption band"

### `city-symphony` — City Symphony

- **Material:** Real city footage/photos cut rhythmically: crowds, transit, facades
- **Composition:** Montage of city scales: skyline, street, hands, machines
- **Camera:** Travelling shots and locked frames alternating on the beat
- **Motion:** Rhythmic cutting accelerates; movement inside frames stays real
- **Typography:** Minimal intertitle-style captions, period grotesque
- **Colour:** Documentary grade, available light, restrained saturation
- **Do not:** No staged stock smiles, no drone-glamour grade, no fake city
- **Components:** Skyline plate, crowd flow, tram/train, clock, intertitle
- **Transition:** Match-cut on movement direction between city fragments
- **Machine checks:** saturation cap 0.45; transitions cut, dissolve, wipe, match-cut; signature terms "city symphony", "sinfonía urbana", "city montage"

### `countdown` — Live Countdown Split-screen

- **Material:** Real event material in split-screen with a live countdown clock
- **Composition:** Split panels: event wide, detail inset, clock dominant
- **Camera:** Locked panels; inset swaps while the clock never leaves frame
- **Motion:** Digits tick in real time; panels cut faster as zero approaches
- **Typography:** Tabular mono numerals, huge; small caps panel labels
- **Colour:** Broadcast neutrals with one alert accent reserved for the final seconds
- **Do not:** No fake urgency graphics, no clock that lies about remaining time
- **Components:** Clock readout, event panel, inset, progress bar, alert flash
- **Transition:** Split panels reconfigure; flash at zero
- **Machine checks:** saturation cap 0.60; transitions cut, split, slide, flash; signature terms "countdown clock", "cuenta regresiva", "split-screen clock"

### `kino-montage` — Constructivist Montage

- **Material:** Archive footage/photos in constructivist montage: diagonals, bold bars
- **Composition:** Diagonal compositions, subject cropped boldly, type as structure
- **Camera:** Locked frames cut rhythmically; occasional canted angle
- **Motion:** Hard rhythmic cuts, bars and circles slam in on the beat
- **Typography:** Huge grotesque words as graphic elements, diagonal baselines
- **Colour:** Black, white, red and archive greys; duotone treatment
- **Do not:** No smooth dissolves as default, no centred polite layouts
- **Components:** Archive plate, diagonal bar, circle motif, giant word, red accent
- **Transition:** Hard cut on movement; bar wipe between montage phrases
- **Machine checks:** saturation cap 0.35; transitions cut, wipe, match-cut, flash; signature terms "constructivist montage", "montaje constructivista", "kino montage"

### `news-package` — Broadcast News Package

- **Material:** Broadcast package: real footage/graphics, lower-thirds, sourced data
- **Composition:** Anchor-style layout: footage window, lower-third, data panel
- **Camera:** Locked broadcast framing; footage cuts inside its window
- **Motion:** Lower-thirds slide in, data bars animate, footage cuts on phrases
- **Typography:** Broadcast grotesque, lower-third name/title, ticker discipline
- **Colour:** Channel neutrals with one brand accent; footage grade true
- **Do not:** No invented quotes/data, no decorative motion over evidence
- **Components:** Footage window, lower-third, data panel, source credit, bug
- **Transition:** Broadcast wipe/slide to the next package segment
- **Machine checks:** saturation cap 0.50; transitions cut, slide, wipe, push; signature terms "news package", "paquete de noticias", "lower-third"

### `newsreel` — 1920s Newsreel

- **Material:** 1920s archive film: grain, scratches, vignette, intertitles
- **Composition:** Archive subject centred in academy frame with rounded corners
- **Camera:** Locked period camera, slight gate weave throughout
- **Motion:** Real archive motion at period speed; intertitles punctuate beats
- **Typography:** Serif intertitle cards, centred, period wording
- **Colour:** Black-and-white with warm ageing, crushed blacks, blown highlights
- **Do not:** No colour, no modern graphics, no stabilised clean footage look
- **Components:** Archive plate, intertitle card, grain/scratch overlay, vignette
- **Transition:** Cut to intertitle, then back to archive action
- **Machine checks:** saturation cap 0.20; transitions cut, fade, iris, wipe; signature terms "newsreel", "noticiero antiguo", "intertitle", "tarjeta de título"

### `telestrator` — Sports Telestrator

- **Material:** Real match footage with telestrator drawing over frozen frames
- **Composition:** Footage full frame, drawing layer above, subject player circled
- **Camera:** Broadcast camera as recorded; freeze frames for analysis beats
- **Motion:** Play runs, freezes, arrows/routes draw, play resumes
- **Typography:** Broadcast labels for players/zones; hand-drawn telestrator marks
- **Colour:** Footage true to source; drawing in bright telestrator yellow/white
- **Do not:** No fake footage, no drawing over live motion without freeze logic
- **Components:** Match footage, freeze frame, telestrator arrow, player circle, label
- **Transition:** Freeze/release cycle; cut to the next play
- **Machine checks:** saturation cap 0.55; transitions draw-on, cut, freeze, wipe; signature terms "telestrator drawing", "pizarra deportiva", "match analysis drawing"

### `visual-investigation` — Visual Investigation

- **Material:** Real documents/evidence material under investigation treatment
- **Composition:** Evidence board/page with subject document enlarged, annotations around
- **Camera:** Push into document details; pan between linked exhibits
- **Motion:** Highlights sweep lines, circles land, timeline string connects exhibits
- **Typography:** Mono exhibit labels, timestamps, red annotation marks
- **Colour:** Paper/document neutrals, red annotation accent, dark surround
- **Do not:** No invented evidence, no conclusions the documents do not support
- **Components:** Evidence document, highlight sweep, annotation circle, timeline, exhibit tag
- **Transition:** Zoom out and across to the next exhibit
- **Machine checks:** saturation cap 0.40; transitions zoom, slide, fade, stamp; signature terms "visual investigation", "investigación visual", "evidence board"


## Sketch & Board

### `chalkboard` — Chalkboard

- **Material:** Chalk strokes and dust on a dark green/black board, smudged erasures
- **Composition:** One diagram built centre-board, margins kept for side notes
- **Camera:** Locked frontal board view; slight push as the diagram completes
- **Motion:** Chalk draws in stroke order; underlines and circles land on cue
- **Typography:** Hand-lettered chalk caps, uneven baseline, chalk underlines
- **Colour:** White/pale-yellow chalk on dark board; one coloured chalk accent max
- **Do not:** No digital glow, no perfect vector lines, no saturated colour fields
- **Components:** Chalk diagram, arrow, circled term, dust smudge, eraser wipe
- **Transition:** Eraser smears the board clean into the next diagram
- **Machine checks:** saturation cap 0.25; transitions erase, draw-on, fade, wipe; signature terms "chalk strokes", "trazos de tiza", "chalk dust", "polvo de tiza"

### `ipad-sketch` — Tablet Sketch Explainer

- **Material:** Tablet sketch strokes: pressure lines, undo-clean layers, paper texture
- **Composition:** Sketch subject centre-canvas with tool marks at the edges
- **Camera:** Locked canvas; slight tilt as if the tablet rests on a desk
- **Motion:** Strokes draw, fill scribbles in, layers toggle on/off to explain
- **Typography:** Handwritten sketch labels, casual caps, arrows
- **Colour:** Pencil/ink greys plus marker accents on digital paper white
- **Do not:** No print-perfect lines, no photo collage, no hidden layer tricks
- **Components:** Sketch stroke, layer toggle, handwritten label, arrow, eraser ghost
- **Transition:** Canvas swipes to the next sketch layer/page
- **Machine checks:** saturation cap 0.50; transitions draw-on, fade, slide, wipe; signature terms "tablet sketch", "boceto en tableta", "sketch layers"

### `marker-paper` — Marker on Paper

- **Material:** Felt-tip marker on paper: streaky fills, bleed at stroke ends
- **Composition:** Subject drawn large on the sheet, marker strokes visibly overlapping
- **Camera:** Locked sheet view, slight push as drawing completes
- **Motion:** Marker strokes lay down in passes; colour builds streak by streak
- **Typography:** Marker hand-lettering, bold caps, underlined key terms
- **Colour:** Marker palette primaries with paper white showing in streaks
- **Do not:** No smooth digital fills, no pencil-fine detail, no glow effects
- **Components:** Marker stroke field, bleed edge, hand lettering, underline, paper margin
- **Transition:** Page turn; marker squeak wipe to the next sheet
- **Machine checks:** saturation cap 0.55; transitions draw-on, page-turn, fade, slide; signature terms "marker on paper", "marcador en papel", "felt-tip marker"

### `one-line` — One-line Drawing

- **Material:** Single continuous line drawing, pen never lifts from the paper
- **Composition:** Subject formed by one wandering line, generous white margin
- **Camera:** Locked sheet view; slow follow along the line path
- **Motion:** Line travels, loops back, completes the subject in one gesture
- **Typography:** Handwritten single-line labels only if the pen can reach them
- **Colour:** One ink colour on paper white; accent only as a second pen pass
- **Do not:** No filled shapes, no lifted-pen details, no colour fields
- **Components:** Continuous line, loop detail, paper margin, pen tip
- **Transition:** Line exits frame and re-enters as the next subject
- **Machine checks:** saturation cap 0.35; transitions draw-on, fade, drift, wipe; signature terms "one-line drawing", "dibujo de una línea", "continuous line"

### `sketchnote` — Sketchnote

- **Material:** Sketchnote page: hand-drawn icons, banners, containers, connectors
- **Composition:** Page divided into sketched zones, one idea per container
- **Camera:** Locked page view; pan down the page as zones fill
- **Motion:** Icons draw in, banners letter, connectors link zones on cue
- **Typography:** Hand-lettered caps, banner titles, small annotation script
- **Colour:** Black ink plus 1-2 marker accents on notebook white
- **Do not:** No typed text, no stock icons, no colour-everywhere filling
- **Components:** Icon sketch, banner, container box, connector arrow, accent marker
- **Transition:** Pan/wipe down to the next sketchnote zone
- **Machine checks:** saturation cap 0.50; transitions draw-on, slide, fade, pop; signature terms "sketchnote", "apuntes visuales", "sketch icons"

### `stick-explainer` — Stick-figure Explainer

- **Material:** Stick-figure explainer: minimal figures, props as simple outlines
- **Composition:** Figure and one prop centre frame, vast white space
- **Camera:** Locked whiteboard-like frame; zoom only for prop detail
- **Motion:** Figures act out the beat; props draw in when named
- **Typography:** Handwritten labels and speech lines, minimal
- **Colour:** Black line on white, one accent colour for the key prop
- **Do not:** No detailed anatomy, no scenery clutter, no colour fields
- **Components:** Stick figure, outline prop, label, speech line, accent mark
- **Transition:** Figure walks off; next figure/prop draws in
- **Machine checks:** saturation cap 0.45; transitions draw-on, pop, slide, wipe; signature terms "stick figure", "figura de palitos", "stick explainer"

### `whiteboard` — Whiteboard Explainer

- **Material:** Dry-erase marker on whiteboard: squeaky strokes, ghosting, hand in frame
- **Composition:** Diagram built centre-board, presenter hand/marker visible at edges
- **Camera:** Locked board view with slight reframing between sections
- **Motion:** Marker draws in real order; eraser clears zones for the next idea
- **Typography:** Marker hand-lettering, underlined headings, circled key terms
- **Colour:** White board, black/blue marker, one red accent marker
- **Do not:** No digital slide look, no perfect type, no colour-field backgrounds
- **Components:** Marker diagram, hand with marker, eraser, ghost marks, circled term
- **Transition:** Eraser wipe clears into the next diagram
- **Machine checks:** saturation cap 0.35; transitions erase, draw-on, wipe, slide; signature terms "whiteboard marker", "marcador de pizarra blanca", "dry-erase marker"


## Light & Lines

### `circuit-board` — Circuit Board

- **Material:** PCB substrate with copper traces, pads, silkscreen labels, real components
- **Composition:** Top-down board filling frame; subject component centred and labelled
- **Camera:** Overhead glide along traces, zoom into the active component
- **Motion:** Signal pulses travel traces; components seat and solder in sequence
- **Typography:** Silkscreen mono labels (R1, U2) beside each part, sourced values
- **Colour:** Solder-mask green/blue/black, copper/gold traces, white silkscreen
- **Do not:** No invented pinouts, no floating holograms, no cartoon chips
- **Components:** Trace, pad, via, chip, silkscreen label, signal pulse
- **Transition:** Pulse races along a trace into the next board region
- **Machine checks:** saturation cap 0.60; transitions scan, draw-on, zoom, fade; signature terms "circuit board", "placa de circuito", "copper traces", "pistas de cobre"

### `firefly-pointillism` — Firefly Pointillism

- **Material:** Subject formed by thousands of glowing points in darkness
- **Composition:** Point-cloud subject emerging from black, densest at focal features
- **Camera:** Slow orbit/drift through the point field
- **Motion:** Points drift, gather into form, scatter and regather on cue
- **Typography:** Faint light sans labels that never compete with the points
- **Colour:** Warm firefly golds/greens on deep blue-black
- **Do not:** No solid fills, no hard outlines, no daylight backgrounds
- **Components:** Point cloud, glow sprite, dark ground, faint label, trail
- **Transition:** Points scatter and regather as the next subject
- **Machine checks:** saturation cap 0.65; transitions fade, dissolve, drift, zoom; signature terms "firefly pointillism", "puntillismo de luciérnagas", "glowing points"

### `flow-field` — Flow-field Wind Lines

- **Material:** Sourced track/terrain data drawn as flowing streamlines
- **Composition:** Terrain/track field filling frame, subject path highlighted
- **Camera:** Overhead locked or slow drift along the flow direction
- **Motion:** Streamlines animate along the field; particles ride the current
- **Typography:** Small mono data labels, scale and source at frame edge
- **Colour:** Dark ground, luminous flow lines in a measured colour ramp
- **Do not:** No invented tracks, no decorative swirls unrelated to data
- **Components:** Streamline, particle, terrain contour, scale bar, source tag
- **Transition:** Flow carries the eye into the next field state
- **Machine checks:** saturation cap 0.55; transitions draw-on, fade, drift, wipe; signature terms "flow field", "campo de flujo", "streamlines", "líneas de corriente"

### `neon-tubes` — Neon Tubes

- **Material:** Bent glass neon tubes: glowing strokes, mounts, dark wall behind
- **Composition:** Subject drawn as one continuous tube line, sign-like centre frame
- **Camera:** Locked frontal sign view; slow push into tube bends
- **Motion:** Tubes flicker on segment by segment; hum-glow pulses subtly
- **Typography:** Tube-script lettering formed by the neon itself
- **Colour:** Saturated neon hues on near-black; glow is the only fill
- **Do not:** No solid colour fills, no daylight scenes, no printed-text look
- **Components:** Tube stroke, glow halo, mounting clip, dark wall, flicker segment
- **Transition:** Sign flickers out; next tube arrangement strikes on
- **Machine checks:** saturation cap 0.85; transitions fade, flash, draw-on, cut; signature terms "neon tubes", "tubos de neón", "neon sign", "letrero de neón"

### `oscilloscope-math` — Oscilloscope Math

- **Material:** Oscilloscope trace drawing mathematics: Lissajous, waveforms, graticule
- **Composition:** Trace centred on graticule, formula anchored at one corner
- **Camera:** Locked scope face; zoom into trace detail for proof beats
- **Motion:** Trace draws in real time as parameters sweep; formula terms highlight
- **Typography:** Mono scope readouts; formula in clean math typesetting
- **Colour:** Phosphor trace on dark graticule, one accent per parameter
- **Do not:** No decorative waveforms unrelated to the math, no fake readouts
- **Components:** Trace, graticule, formula, parameter readout, axis ticks
- **Transition:** Trace collapses to a point and redraws as the next figure
- **Machine checks:** saturation cap 0.60; transitions draw-on, scan, fade, zoom; signature terms "oscilloscope", "osciloscopio", "lissajous", "waveform trace"


## Painting & Illustration

### `colored-pencil` — Colored-Pencil Science Illustration

- **Material:** Layered coloured-pencil hatching on visible paper tooth
- **Composition:** Subject specimen centred with generous paper margin, study-sheet feel
- **Camera:** Locked sheet view; slow push into hatch detail
- **Motion:** Pencil strokes accumulate; colour builds in visible layers
- **Typography:** Handwritten pencil labels with thin leader lines
- **Colour:** Pigment colours muted by paper white showing through strokes
- **Do not:** No airbrush gradients, no ink outlines, no glossy digital fills
- **Components:** Hatched form, paper grain, pencil label, swatch strip, shadow hatch
- **Transition:** Page turn or strokes dissolve into the next study
- **Machine checks:** saturation cap 0.50; transitions draw-on, fade, slide, dissolve; signature terms "colored pencil", "lápiz de color", "pencil hatching", "tramado a lápiz"

### `crayon-book` — Crayon Picture Book

- **Material:** Wax crayon on paper: waxy strokes, white gaps, childlike pressure changes
- **Composition:** Picture-book spread, subject large and simple, horizon low
- **Camera:** Locked page view; gentle push as if leaning over the book
- **Motion:** Crayon scribble fills in; elements wiggle with hand-drawn boil
- **Typography:** Hand-printed crayon letters, uneven sizes, on the page
- **Colour:** Crayon-box primaries softened by paper; no colour outside wax range
- **Do not:** No perfect shapes, no gradients, no photographic detail
- **Components:** Crayon subject, scribble sky/ground, sun corner, hand letters
- **Transition:** Page turn to the next spread
- **Machine checks:** saturation cap 0.60; transitions page-turn, draw-on, fade, slide; signature terms "crayon book", "libro de crayones", "wax crayon", "cera de crayón"

### `impasto` — Impasto Oil Painting

- **Material:** Thick oil paint: palette-knife ridges, visible bristle tracks, canvas weave
- **Composition:** Painterly subject filling frame, strokes follow form direction
- **Camera:** Locked canvas view; raking-light shift reveals paint relief
- **Motion:** Strokes lay down in slabs; wet edges blend only where forms meet
- **Typography:** Painted signature-style captions outside the impasto field
- **Colour:** Oil pigment colours, warm/cool contrast, no digital neon
- **Do not:** No smooth airbrush, no thin watery washes, no photographic detail
- **Components:** Paint slab, knife ridge, canvas weave, stroke direction, highlight dab
- **Transition:** Wet paint smears/dissolves into the next canvas
- **Machine checks:** saturation cap 0.60; transitions fade, dissolve, push, wipe; signature terms "thick impasto", "óleo espeso", "palette knife", "espátula"

### `urban-sketch` — Urban Sketch · Pen & Wash

- **Material:** Pen-and-wash urban sketch: ink line first, loose watercolour wash
- **Composition:** Street scene with subject building/figure, sketchbook margin visible
- **Camera:** Locked sketchbook view; pan across the spread for wide streets
- **Motion:** Ink lines draw, wash floods in loosely, details ink last
- **Typography:** Handwritten place/date notes in sketch margins
- **Colour:** Ink blacks, transparent wash colours, paper white highlights
- **Do not:** No ruler-perfect architecture, no opaque fills, no photo tracing look
- **Components:** Ink linework, wash pool, sketchbook margin, handwritten note
- **Transition:** Page turn/pan to the next street sketch
- **Machine checks:** saturation cap 0.50; transitions draw-on, fade, pan, dissolve; signature terms "urban sketch", "boceto urbano", "pen and wash", "tinta y aguada"

### `watercolor` — Watercolor Brush

- **Material:** Watercolour on paper: transparent washes, blooms, reserved whites
- **Composition:** Subject washed centre-sheet with paper margin and pigment pooling
- **Camera:** Locked sheet view; slow push into wash detail
- **Motion:** Washes flood, bloom and dry lighter; ink/pencil detail lands last
- **Typography:** Pencil handwritten labels in margins, never over wet wash areas
- **Colour:** Transparent pigment colours, paper white is the lightest value
- **Do not:** No opaque gouache fills, no hard digital edges, no saturated neon
- **Components:** Wash pool, bloom edge, reserved white, pigment granulation, margin label
- **Transition:** Wash dissolves into blank paper; next wash begins
- **Machine checks:** saturation cap 0.50; transitions fade, dissolve, draw-on, drift; signature terms "watercolor wash", "lavado de acuarela", "watercolour wash", "pigment blooms"


## Screens & Interfaces

### `dark-keynote` — Dark Tech Keynote

- **Material:** User product/content on a dark stage with spotlight product lighting
- **Composition:** Hero product centred, one claim per slide, vast negative space
- **Camera:** Slow cinematic push/orbit around the product
- **Motion:** Product rotates or assembles; claim text fades up in sequence
- **Typography:** Large light sans, one line claims, generous letterspacing
- **Colour:** Charcoal stage, product colours true, one luminous accent
- **Do not:** No cluttered feature grids, no stock lifestyle filler, no clip-art
- **Components:** Product hero, claim line, spec callout, spotlight pool
- **Transition:** Fade to black, next claim lights up
- **Machine checks:** saturation cap 0.55; transitions fade, slide, zoom, push; signature terms "dark keynote", "escenario oscuro", "product spotlight"

### `desktop-flythrough` — Tabletop App Flythrough

- **Material:** User app content on physical cards arranged on a tabletop
- **Composition:** Cards fanned on a desk surface, active card lifted centre
- **Camera:** Flythrough glide over the desk from card to card
- **Motion:** Cards lift, tilt and settle; cursor/highlight travels between them
- **Typography:** Real app type on cards; small desk labels for steps
- **Colour:** Desk neutrals, card whites, app accent colours kept true
- **Do not:** No redrawn third-party UI, no floating hologram panels
- **Components:** Content card, desk surface, step label, highlight ring, shadow
- **Transition:** Camera glides to the next card on the desk
- **Machine checks:** saturation cap 0.50; transitions pan, push, slide, zoom; signature terms "tabletop flythrough", "tarjetas sobre escritorio", "app cards"

### `hologram-hud` — Sci-fi Hologram HUD

- **Material:** User model/data as a translucent hologram inside a HUD frame
- **Composition:** Model centre-stage, HUD brackets and readouts at frame edges
- **Camera:** Slow orbit around the hologram; HUD stays screen-locked
- **Motion:** Model rotates, scan plane slices it, readouts update on cue
- **Typography:** Mono HUD labels, coordinates and measured values only
- **Colour:** Cyan/amber hologram light on dark ground, additive glow
- **Do not:** No invented telemetry, no solid photoreal model, no cluttered HUD
- **Components:** Hologram model, HUD bracket, scan plane, readout, reticle
- **Transition:** Scan wipe rebuilds the hologram as the next model state
- **Machine checks:** saturation cap 0.65; transitions scan, zoom, fade, wipe; signature terms "hologram hud", "holograma hud", "hud brackets"

### `living-screencast` — Mascot Screencast

- **Material:** User own-app content with a mascot guide reacting beside it
- **Composition:** App window centre, mascot at one edge pointing at the active control
- **Camera:** Locked screen view; zoom into the control being explained
- **Motion:** Cursor travels, clicks land, mascot reacts; UI states change for real
- **Typography:** Real app type; mascot speech in rounded sans bubbles
- **Colour:** App colours true, mascot palette complementary, clean ground
- **Do not:** No redrawn third-party UI, no fake clicks, no mascot covering controls
- **Components:** App window, cursor, mascot, speech bubble, highlight ring
- **Transition:** Window slides to the next app state; mascot hops along
- **Machine checks:** saturation cap 0.55; transitions slide, push, pop, fade; signature terms "mascot screencast", "mascota guía", "screencast guide"

### `one-bit-dither` — 1-bit Dither

- **Material:** 1-bit pixels with ordered dither patterns as the only tone
- **Composition:** Subject silhouette built from dither density, checker skies
- **Camera:** Locked pixel frame; stepped pans on the pixel grid
- **Motion:** Sprites step frame to frame; dither patterns crawl for shading
- **Typography:** Bitmap pixel font, one-bit, no anti-aliasing
- **Colour:** Pure black and white only; tone is dither density
- **Do not:** No grey pixels, no colour, no smooth curves or gradients
- **Components:** Dither field, pixel sprite, checker pattern, bitmap label
- **Transition:** Dither dissolve/pixelate to the next scene
- **Machine checks:** saturation cap 0.15; transitions cut, pixelate, wipe, fade; signature terms "1-bit dither", "dither de 1 bit", "ordered dither"

### `spreadsheet` — Spreadsheet Film

- **Material:** Author sourced data as a living spreadsheet: cells, formulas, highlights
- **Composition:** Grid filling frame, active range highlighted, formula bar visible
- **Camera:** Locked sheet view; scroll/pan between ranges
- **Motion:** Values type in, formulas resolve, conditional formats flare on results
- **Typography:** Cell mono/grotesque, column letters, row numbers, formula text
- **Colour:** Sheet white, grid greys, one accent for the active range
- **Do not:** No unsourced data, no chart replacing the sheet, no fake formulas
- **Components:** Cell grid, formula bar, highlighted range, value, column header
- **Transition:** Scroll to the next range; sheet tab swap between datasets
- **Machine checks:** saturation cap 0.45; transitions slide, wipe, fade, push; signature terms "spreadsheet grid", "cuadrícula de hoja de cálculo", "formula bar"


## Data & Maps

### `data-physical` — Data Physicalization

- **Material:** Data as physical objects: stacks, blocks, volumes with real proportions
- **Composition:** Subject quantity built as a physical pile/row beside its comparison
- **Camera:** Low orbit or locked three-quarter view of the physical build
- **Motion:** Units drop, stack and topple in counted groups tied to narration
- **Typography:** Labels on tags/plaques in the scene; values always sourced
- **Colour:** Material colours (wood, paper, metal) plus one data accent
- **Do not:** No unsourced series, no axis tricks, no decorative fake quantities
- **Components:** Unit block, stack, scale figure, value plaque, comparison pile
- **Transition:** Stack collapses/rebuilds into the next quantity
- **Machine checks:** saturation cap 0.55; transitions drop, rise, slide, push; signature terms "data physicalization", "datos físicos", "physical data stack"

### `dataviz` — Data Storytelling

- **Material:** Clean chart geometry from a sourced data series
- **Composition:** One chart per beat, title states the takeaway, axes honest
- **Camera:** Locked chart frame; zoom only to a labelled detail
- **Motion:** Bars grow, lines draw, points land on the spoken value
- **Typography:** Grotesque labels, tabular numerals, direct labelling over legends
- **Colour:** Neutral ground, one series accent, grey context series
- **Do not:** No truncated axes, no unsourced numbers, no chartjunk decoration
- **Components:** Axis, series mark, value label, source line, highlight band
- **Transition:** Series morphs or wipes into the next chart state
- **Machine checks:** saturation cap 0.55; transitions draw-on, wipe, fade, slide; signature terms "data chart", "gráfico de datos", "chart series"

### `map-explainer` — 3D Map Explainer

- **Material:** Real geographic data: coastline, DEM relief, credited imagery
- **Composition:** Map filling frame, subject region highlighted, scale/north present
- **Camera:** Aerial push from region to locality; tilt for relief beats
- **Motion:** Route draws, borders highlight, markers drop on named places
- **Typography:** Map grotesque labels, real place names, credit line visible
- **Colour:** Terrain tints or imagery true to source; one route accent
- **Do not:** No synthetic terrain passed as real, no invented borders or places
- **Components:** Coastline, relief shading, route line, place marker, scale bar, credit
- **Transition:** Zoom/route-draw carries into the next locality
- **Machine checks:** saturation cap 0.50; transitions zoom, pan, route-draw, fade; signature terms "map explainer", "mapa 3d", "terrain map"

### `pip-simulation` — Blob Simulation

- **Material:** Flocked Pip characters run a real deterministic simulation on a warm paper lab board; one Pip = one individual, no inset window
- **Composition:** Board seen from above with printed grid/bars; crowd fills the board, one followed Pip readable in close-up
- **Camera:** Drop to one Pip (face and state), rise again to the whole board; real perspective and depth of field
- **Motion:** Pips move, eat, survive and reproduce by the coded rules with a fixed seed; at the end they line up into the chart themselves
- **Typography:** Rounded display face for the one big result number; clean sans labels printed on the board or in clean margins
- **Colour:** Team colours cobalt/violet/rose/tomato/butter as trait ramp, mint accent only for food/resource, ink type, warm paper board
- **Do not:** No inset window, no hand-placed outcomes, no floating chart panels, no icon people, no game HUD, no plastic/faceted bodies
- **Components:** Pip, paper lab board, printed bar, trait ramp, food, result number
- **Transition:** Camera rises from the followed Pip to the board; crowd re-forms under the next stated rule
- **Machine checks:** saturation cap 0.60; transitions fade, zoom, drift, split; signature terms "blob simulation", "simulación de blobs", "simulation parameters", "flocked pips", "pips de felpa", "paper lab board"

### `transit-map` — Transit Map

- **Material:** Original transit diagram from real network data, credited
- **Composition:** Schematic network: lines at 45/90 degrees, subject route highlighted
- **Camera:** Locked diagram view; pan/zoom along the subject route
- **Motion:** Route draws station by station; interchange pulses on transfer beats
- **Typography:** Transit grotesque station labels, line badges, legend
- **Colour:** Line colours distinct and consistent; ground near-white
- **Do not:** No tracing an operator official map, no invented stations/lines
- **Components:** Line, station dot, interchange ring, route highlight, legend, credit
- **Transition:** Route-draw carries into the next leg of the journey
- **Machine checks:** saturation cap 0.60; transitions route-draw, pan, zoom, slide; signature terms "transit map", "mapa de tránsito", "station diagram"

### `white-model` — Projection-Mapped Model

- **Material:** Projection-mapped white model from real model/scan/building data, credited
- **Composition:** White physical model centre, projection painting its surfaces
- **Camera:** Orbit around the model; projection stays registered to geometry
- **Motion:** Projected colour/data sweeps across white surfaces in sequence
- **Typography:** Projected labels registered to model faces; credit line outside
- **Colour:** White model base, projected colour washes, dark room surround
- **Do not:** No invented building data, no unregistered projection, no missing credit
- **Components:** White model, projection wash, registered label, plinth, credit
- **Transition:** Projection blacks out and relights the next model state
- **Machine checks:** saturation cap 0.40; transitions orbit, fade, light-sweep, zoom; signature terms "projection mapping", "modelo blanco", "white model projection"


## Print & Printmaking

### `engraving` — Copperplate Engraving

- **Material:** Copperplate burin lines: swelling strokes, cross-hatching, plate mark
- **Composition:** Subject modelled purely by line density inside a plate border
- **Camera:** Locked plate view; slow push into hatch detail
- **Motion:** Lines incise in order; tone builds hatch layer over hatch layer
- **Typography:** Engraved serif captions below the plate, small caps
- **Colour:** Black ink on warm paper; no colour, tone is line spacing
- **Do not:** No grey washes, no colour fills, no photographic gradients
- **Components:** Burin line field, cross-hatch shadow, plate border, caption
- **Transition:** Plate wipes/page-turns to the next engraving
- **Machine checks:** saturation cap 0.20; transitions draw-on, fade, wipe, page-turn; signature terms "copperplate engraving", "grabado en cobre", "cross-hatching", "buril"

### `halftone-dossier` — Halftone Dossier

- **Material:** Halftone dot photographs and typewriter text in a case dossier
- **Composition:** Dossier page: dot-screen photo, typed findings, redacted bars
- **Camera:** Locked page view; push into the dot pattern for detail beats
- **Motion:** Pages stack, stamps land, redaction bars slide over lines
- **Typography:** Typewriter mono, stamped verdicts, file numbers
- **Colour:** Aged paper, black halftone dots, one red stamp accent
- **Do not:** No continuous-tone photos, no clean digital UI, no invented findings
- **Components:** Halftone photo, typed block, redaction bar, stamp, file tab
- **Transition:** Page flips to the next dossier sheet; stamp closes the beat
- **Machine checks:** saturation cap 0.35; transitions stamp, slide, fade, page-turn; signature terms "halftone dossier", "expediente de semitono", "halftone dots", "puntos de semitono"

### `pop-art` — Pop Art

- **Material:** Pop print: Ben-Day dots, comic outlines, flat saturated colour panels
- **Composition:** Subject panelled like a comic page, speech burst for the key term
- **Camera:** Locked panel framing; punch zooms between panels
- **Motion:** Panels pop in, dots pulse, burst words slam on cue
- **Typography:** Comic display lettering, burst words, caption boxes
- **Colour:** Saturated primaries plus Ben-Day dot tints, black outlines
- **Do not:** No muted realism, no gradients-as-volume, no photographic texture
- **Components:** Comic panel, Ben-Day dots, speech burst, subject outline, caption box
- **Transition:** Panel pop/flash to the next comic arrangement
- **Machine checks:** saturation cap 0.90; transitions pop, cut, flash, split; signature terms "pop art", "ben-day dots", "puntos ben-day", "comic burst"

### `printed-long-take` — Scratchboard Long Take

- **Material:** Scratchboard long take: white lines scratched from black board
- **Composition:** One continuous scratched scene, subject revealed by line density
- **Camera:** Slow continuous drift across the board, no cuts inside the take
- **Motion:** Scratches accumulate; light areas grow as lines multiply
- **Typography:** Scratched hand lettering emerging from the black
- **Colour:** Black board, white scratch lines, one muted tint at most
- **Do not:** No colour fills, no grey washes, no cutaway editing inside the take
- **Components:** Scratch line field, black board, subject highlight, scratched lettering
- **Transition:** Drift carries into the next region of the same board
- **Machine checks:** saturation cap 0.30; transitions drift, fade, dissolve, pan; signature terms "scratchboard lines", "tablero de rascar", "scratched lines"

### `risograph` — Risograph Print

- **Material:** Risograph print: spot-ink layers, misregistration, grainy coverage
- **Composition:** Poster composition in 2-3 ink layers, subject in the boldest ink
- **Camera:** Locked poster view; layers shift slightly to show registration
- **Motion:** Ink layers print in sequence, offsetting then settling
- **Typography:** Poster grotesque printed in spot ink, overprint where layers cross
- **Colour:** Fluoro/spot inks with overprint blends, paper white showing
- **Do not:** No CMYK realism, no perfect registration, no smooth gradients
- **Components:** Ink layer, misregistration offset, grain field, poster type
- **Transition:** Next poster slides over; ink layers reprint
- **Machine checks:** saturation cap 0.65; transitions slide, fade, wipe, stamp; signature terms "riso print", "impresión riso", "misregistration", "spot ink layers"

### `silkscreen-poster` — Silkscreen Travel Poster

- **Material:** Silkscreen travel poster: flat ink layers, simplified landscape
- **Composition:** Poster composition: landmark subject, sky band, title base
- **Camera:** Locked poster view; slow push into ink texture detail
- **Motion:** Ink layers print in sequence; sun/sky bands settle last
- **Typography:** Poster display lettering, destination name dominant
- **Colour:** Limited spot inks, flat shapes, paper texture in every layer
- **Do not:** No photographic detail, no gradient skies, no cluttered scenes
- **Components:** Landmark silhouette, sky band, ink layer, poster title, paper grain
- **Transition:** Next poster slides over the wall
- **Machine checks:** saturation cap 0.65; transitions slide, wipe, fade, stamp; signature terms "silkscreen poster", "cartel de serigrafía", "travel poster"

### `vintage-collage` — Vintage Engraving Collage

- **Material:** Collage of supplied archive engravings/photos, cut edges visible
- **Composition:** Layered cut-outs on paper ground, subject engraving largest
- **Camera:** Locked collage view; slight parallax between paper layers
- **Motion:** Cut-outs slide in, tape/pin down, halftone scraps shuffle
- **Typography:** Vintage printed type scraps as captions, period faces
- **Colour:** Aged paper, engraving blacks, faded photo tones, one red accent
- **Do not:** No archive asset invented, no seamless Photoshop blending, no modern stock
- **Components:** Engraving cut-out, photo scrap, tape strip, type scrap, paper ground
- **Transition:** Layers shuffle/slide into the next collage arrangement
- **Machine checks:** saturation cap 0.45; transitions slide, pop, fade, page-turn; signature terms "vintage collage", "collage vintage", "engraving collage"

### `woodcut` — Woodcut Print

- **Material:** Woodcut print: gouged white lines in black, bold carved shapes
- **Composition:** Subject carved bold centre-block, gouge texture in dark areas
- **Camera:** Locked print view; press-down moment for impression beats
- **Motion:** Block inks, presses, print lifts; carved lines reveal in sequence
- **Typography:** Carved lettering integrated into the block design
- **Colour:** Black ink on warm paper; one spot colour at most
- **Do not:** No fine engraving lines, no grey washes, no photographic tone
- **Components:** Gouge line, black field, carved lettering, paper impression, block edge
- **Transition:** Print lifts; next block presses down
- **Machine checks:** saturation cap 0.35; transitions stamp, fade, page-turn, wipe; signature terms "woodcut print", "xilografía impresa", "gouged lines", "grabado en madera", "woodblock print"


## Games

### `game-show` — Rhythm Game Show

- **Material:** Rhythm game-show stage: lanes, targets, score bursts, studio lights
- **Composition:** Stage wide with play lanes centre and score readouts at edges
- **Camera:** Locked stage camera with punch-ins on hits
- **Motion:** Targets travel lanes on beat; hits burst, score ticks up
- **Typography:** Bold rounded display type for scores and verdicts
- **Colour:** Stage saturated primaries against dark backdrop, light beams
- **Do not:** No calm explainer pacing, no muted palette, no fake scores
- **Components:** Lane, target note, hit burst, score counter, stage lights
- **Transition:** Flash/pop to the next round layout
- **Machine checks:** saturation cap 0.80; transitions cut, flash, pop, split; signature terms "game show", "concurso rítmico", "rhythm lanes"

### `hd-2d` — 2.5D Pixel Art

- **Material:** High-detail 2.5D pixel art: layered planes, depth of field, god rays
- **Composition:** Side-scrolling layered scene, subject plane sharp, fore/background soft
- **Camera:** Lateral pan with parallax; focus shifts between planes
- **Motion:** Sprites animate on pixel grid; light and particles drift between planes
- **Typography:** Pixel font for in-world signs; captions outside the pixel layer
- **Colour:** Rich but palette-limited pixel colours, warm light accents
- **Do not:** No smooth vector shapes, no off-grid rotation, no photo textures
- **Components:** Pixel subject, parallax plane, light shaft, particle, tile ground
- **Transition:** Pan carries into the next plane arrangement
- **Machine checks:** saturation cap 0.70; transitions pan, push, fade, slide; signature terms "2.5d pixel art", "pixel art hd", "parallax planes"

### `microgame` — Microgame Frenzy

- **Material:** Microgame frenzy: tiny game vignettes, timers, score pops
- **Composition:** Full-frame mini-game with timer bar and score at edges
- **Camera:** Locked game frame; instant cuts between microgames
- **Motion:** Five-second actions: mash, dodge, catch; verdict stamps land fast
- **Typography:** Arcade display type, huge verdict words, tabular score
- **Colour:** Arcade saturated palette per vignette, dark frame border
- **Do not:** No slow explanation inside a vignette, no fake scores or timers
- **Components:** Game sprite, timer bar, score pop, verdict stamp, lane/target
- **Transition:** Flash cut to the next microgame
- **Machine checks:** saturation cap 0.80; transitions cut, flash, pop, split; signature terms "microgame frenzy", "microjuego relámpago", "arcade vignette"

### `pixel-rpg` — 16-bit Pixel RPG

- **Material:** 16-bit pixel RPG: tile maps, sprites, dialogue boxes, ENDESGA-32 palette
- **Composition:** Tile world with hero sprite centre, dialogue box anchoring bottom
- **Camera:** Locked tile camera scrolling in pixel steps behind the hero
- **Motion:** Sprites walk cycles, dialogue types out, battle/menu states swap
- **Typography:** Pixel font dialogue, name tags, menu cursors
- **Colour:** ENDESGA-32 palette only, flat tile shading
- **Do not:** No off-palette colours, no smooth rotation, no vector UI
- **Components:** Tile map, hero sprite, dialogue box, menu cursor, NPC sprite
- **Transition:** Screen fade/pixelate to the next map or battle state
- **Machine checks:** saturation cap 0.70; transitions cut, fade, slide, pixelate; signature terms "pixel rpg", "rpg de píxeles", "tile map", "dialogue box"


## Traditional Crafts

### `gilded-illumination` — Gilded Illumination

- **Material:** Manuscript page: gold leaf, miniature painting, vine borders, parchment
- **Composition:** Framed miniature centre-page with inhabited border margins
- **Camera:** Locked page view; light sweeps across gold as page tilts slightly
- **Motion:** Gold shimmers, border vines grow, miniature figures gesture in holds
- **Typography:** Calligraphic initial capitals; rubricated red headings
- **Colour:** Parchment cream, lapis, vermilion and real gold highlights
- **Do not:** No printed-book cleanliness, no modern sans inside the page
- **Components:** Gold ground, miniature frame, vine border, initial capital, rubric
- **Transition:** Page turn; gold light sweep opens the next miniature
- **Machine checks:** saturation cap 0.55; transitions page-turn, fade, light-sweep, draw-on; signature terms "gilded illumination", "iluminación dorada", "gold leaf", "pan de oro"

### `ink-wash` — Chinese Ink Wash

- **Material:** Brush ink on rice paper: graded washes, dry-brush edges, reserved white
- **Composition:** Subject placed off-centre with large empty paper breathing room
- **Camera:** Locked scroll view; very slow vertical drift
- **Motion:** Brush strokes land in single gestures; wash blooms and settles
- **Typography:** Brush calligraphy column at one margin, seal stamp accent
- **Colour:** Ink blacks to pale grey washes on warm paper; one red seal
- **Do not:** No colour fills, no hard outlines everywhere, no crowded frame
- **Components:** Brush stroke, wash pool, reserved white, calligraphy column, seal
- **Transition:** Wash fades into blank paper, next stroke begins
- **Machine checks:** saturation cap 0.30; transitions fade, dissolve, draw-on, drift; signature terms "ink wash", "tinta aguada", "sumi-e", "brush ink"

### `paper-lantern` — Paper-cut Lightbox

- **Material:** Paper-cut lightbox: layered cut paper backlit like a lantern
- **Composition:** Layered silhouette scene inside a lantern frame, depth by layer
- **Camera:** Locked lantern view; light intensity breathes slowly
- **Motion:** Layers sway subtly; light sweeps reveal cut details in sequence
- **Typography:** Cut-paper lettering silhouettes, backlit, sparing
- **Colour:** Warm lantern glow through coloured paper layers, dark surround
- **Do not:** No solid opaque fills, no daylight, no printed texture
- **Components:** Cut layer, backlight glow, lantern frame, silhouette subject
- **Transition:** Light dims and relights on the next layered scene
- **Machine checks:** saturation cap 0.55; transitions fade, drift, light-sweep, dissolve; signature terms "paper lantern", "farol de papel", "paper-cut lightbox"

### `papercut-red` — Red Paper-cut

- **Material:** Red paper-cut: single red sheet, knife-cut negative space
- **Composition:** Symmetrical folk composition, subject cut from one red sheet
- **Camera:** Locked flat view on contrasting ground
- **Motion:** Cut pieces lift slightly; new cuts reveal in sequence
- **Typography:** Cut-letter characters integrated into the sheet design
- **Colour:** One red paper tone on cream/dark ground; no other colour
- **Do not:** No multicolour fills, no printed gradients, no torn edges
- **Components:** Red sheet, cut negative space, folk motif, cut lettering
- **Transition:** Sheet slides away; next cut sheet settles in
- **Machine checks:** saturation cap 0.45; transitions fade, slide, wipe, draw-on; signature terms "red paper-cut", "papel recortado rojo", "paper cutting"

### `shadow-puppet` — Shadow Puppetry

- **Material:** Cut-out puppets silhouetted against a lit screen, rods visible
- **Composition:** Screen filling frame, puppet subject centre, scenery silhouettes layered
- **Camera:** Locked screen view; light warmth shifts with story beats
- **Motion:** Puppets glide on rods, joints articulate, scenery layers parallax
- **Typography:** No type inside the screen; captions below the frame edge
- **Colour:** Warm backlight gradient, black silhouettes, one coloured gel accent
- **Do not:** No facial detail, no colour-filled characters, no hidden mechanics
- **Components:** Puppet silhouette, control rod, screen, scenery layer, joint pin
- **Transition:** Light dims; next silhouette arrangement fades up
- **Machine checks:** saturation cap 0.35; transitions fade, drift, curtain, dissolve; signature terms "shadow puppet", "títeres de sombra", "silhouette screen"

### `stained-glass` — Stained Glass

- **Material:** Leaded stained glass: coloured panes, black came lines, backlight
- **Composition:** Window composition: subject in central lancet, border panes around
- **Camera:** Locked window view; light intensity shifts as if sun moves
- **Motion:** Light sweeps across panes; colours glow in sequence on cue
- **Typography:** Glass-letter inscriptions in border panes, sparing
- **Colour:** Jewel glass colours separated by black lead lines, glowing
- **Do not:** No un-leaded colour areas, no photographic faces, no flat matte fills
- **Components:** Glass pane, lead came line, lancet frame, border motif, backlight
- **Transition:** Light sweep/dissolve to the next window panel
- **Machine checks:** saturation cap 0.70; transitions fade, light-sweep, dissolve, iris; signature terms "stained glass", "vitral", "lead came", "vidriera"

### `ukiyoe` — Ukiyo-e

- **Material:** Woodblock print: flat colour areas, key-block line, bokashi gradients
- **Composition:** Subject in flat planes with cropped composition, cartouche at margin
- **Camera:** Locked print view; slow drift across the sheet
- **Motion:** Colour blocks print in sequence; waves/clouds shift in flat bands
- **Typography:** Vertical cartouche calligraphy at one margin
- **Colour:** Muted mineral pigments, indigo/vermillion accents, paper cream
- **Do not:** No photographic shading, no Western perspective depth, no neon inks
- **Components:** Key-block line, colour flat, bokashi band, cartouche, wave motif
- **Transition:** Print slides/page-turns to the next sheet
- **Machine checks:** saturation cap 0.50; transitions fade, drift, page-turn, wipe; signature terms "ukiyo-e print", "grabado japonés", "woodblock print", "bokashi gradient"
