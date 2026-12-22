# Lemo-Opuscar animation reference

Reference: https://github.com/lemomo-ai/lemo-opuscar, by Lemomo / LemoLab.

## VES selection and integration

Use `visual_styles.py` to recommend and persist a style as usual. The gallery
includes the pinned 99-style index and upstream preview links. `lemo_styles.py
catalog` reads the same index offline. A selection is a request, not proof
there is an installed renderer.

Run `python scripts/lemo_styles.py coverage` for all styles, verified status and
backend. Add `--require-ready` to make the full-coverage audit fail when even
one catalog style is missing or partial. Render evidence belongs to each
adapter's manifest. Limited adapters render only the documented subset of a
style. The Brick Toy adapter is the first WebGL 2 integration.
`coverage --priority --require-ready` checks the requested two styles in
each of the 15 categories plus the three already-started styles outside
that set. It uses the same readiness rules as the full catalog.

The audit covers all 99 pinned specifications and records renderer and dashboard
authoring coverage separately. A style can have a working renderer and still
need a per-beat authoring stage, as with Brick Toy, or genuine input assets,
such as licensed footage, a product's CAD files or a sourced dataset. The
engine uses WebGL when the specification needs real scene geometry and
perspective; a gallery category alone does not require 3D.

For a selected new style, run `lemo_styles.py spec --project <project> --style
lemo:<slug>`. This explicitly retrieves text references for that single style,
the upstream authoring guides and license information. Audit the local
renderer capabilities and installed packages. Write a project `TREATMENT.md`
with three numbered structures and the chosen structure before running
`lemo_styles.py demo --project <project> --style lemo:<slug> --source engine.js`
(use the actual upstream filenames). This command records the pre-demo
treatment hash and refuses a changed treatment when reusing that demo cache.
Review the applicable source only as an implementation reference. Never load
the downloaded source directly into a production render.

Implement and validate a local adapter in `engine/lemo/<slug>/`. Give script
sections authored `styleScene` data (`model`, `setting`, `subject`, `action`,
`background`), or add a reusable planner in `scripts/lemo_direction.py`.
The renderer loads only the
adapter selected by the timeline, with browser requests blocked. An adapter
must draw into VES's capture canvas; a WebGL adapter can render into a separate
local canvas and composite it into the capture canvas. Use `context: "webgl2"`
for a real spatial scene; choose Canvas 2D or SVG for flat compositions. WebGL
availability is checked in the offline capture browser. A WebGL failure stops
the selected style instead of sending it through a 2D approximation.
WebGL adapters can declare `shared/webgl-stage.js` for shared perspective,
depth testing, procedural meshes, simple materials and capture compositing.
Brick Toy adds its own camera, studs, materials and stop-motion placement
over that stage. Other adapters can declare ordered local scripts under
their `vendor/` directory.
No packages or assets are installed by selection. The narration, subtitle and encoding paths remain the
ordinary `produce.py` paths.

### Authored Blueprint and Watercolor plates

Dashboard jobs ask OpenCode to direct these shots separately from narration.
For manual projects, use the same `styleScene` contract as other Lemo plates.
Blueprint uses a figure number, a field note, and 2D polylines ordered as
`center`, `outline`, `detail`, `hatch`, then `dimension`. Watercolor's
`painted` view uses layered quadratic brushstrokes with explicit pigment
and width. It retains the existing named oak plates.

### Caption News evidence workflow

Place credited JPEG/PNG stills, document screenshots, and/or WebM excerpts in
the project's `assets/` directory. For a dashboard job, the job's folder is
under `projects/`; add `assets/evidence.json` there, then choose **Retry job**.
The manifest is an object keyed by stable evidence IDs:

```json
{
  "archive-photo": {
    "file": "archive.jpg",
    "description": "What the photo actually depicts",
    "source": "https://example.org/collection/item",
    "credit": "Archive / creator",
    "rights": "Applicable license or permission"
  }
}
```

Each scene selects one ID and supplies a short editorial caption with a
highlighted keyword. For WebM, supply `inSec` and `outSec`; the renderer plays
the excerpt without source audio at normal speed and holds the last frame
if the narration runs longer. A still document can use a normalized
`highlight` rectangle to show the actual source area. Check the asset rights,
the depicted evidence, and any highlight manually. The renderer decodes
local media offline; OpenCode receives only the inventory descriptions,
source URLs and clip durations for scene direction. Asset selection never
fetches URLs or replaces missing evidence with fabricated imagery.

### Data Storytelling

Put a source-backed series or explicitly labeled model in
`research/chart.json`. Provide `points` (2–100 ordered numeric `[x, y]`
pairs), `range` (`[minY, maxY]`), `xLabel`, `yLabel` and `source`.
The dashboard supplies the chart to the script writer and separately asks
the director for reveal indices. The renderer always uses the supplied
points. The prepared solar-angle Short carries its own chart.

Validated dashboard direction batches are saved under
`direction/authored-scenes.<format>.json`. Retrying after a failed batch
reuses earlier valid plans if the script and scene contract still match.

### Imported character and panel artwork

Text Flash Cuts, Manga Panels, and Comic History Cartoon use original or
licensed local JPEG/PNG files. The project owner can supply work from an
artist or their existing local art workflow. The skill does not send artwork
to an outside image service or make stand-in character designs.

Put the source images in the project `assets/` directory and register them
in `assets/artwork.json`. Use the same `file`, `description`, `source`,
`credit` and `rights` fields as the evidence manifest. For original artwork,
`source` can name the artist or local production process rather than a URL.
Set `"chromaKey": true` on images with an intentionally uniform green
background. For Comic History, supply an opaque period map and use either
green-screen or transparent PNG puppet poses as separate entries. For
Manga, use flat grayscale G-pen art and pure red on the one spot-color
subject; the adapter screens the grays locally. For Text Flash Cuts, provide
flat-color character poses and framing inserts; the renderer supplies the
symbolic architecture, flash cards, and held lettering.

After registering the assets, retry the job. The director chooses only
registered IDs. Production checks the selected files before narration and
keeps their sources and credits in the manifest.

### Board and monoline drawing

Whiteboard, Chalkboard and One-line Drawing take authored stroke coordinates,
not embedded images or text fonts. Whiteboard travels between drawn regions;
Chalkboard can wipe a previous figure before drawing the correction;
One-line Drawing joins adjacent beats into one path with an on-paper connector.

Swiss Motion Graphics validates authored rectangles on a fixed modular grid.
Bauhaus Shapes sizes its discs, squares and triangles by numerical area.
Pictogram Motion assembles an authored icon from discs and capsules above a
moving cell grid. Each adapter has its own input contract.
CRT ASCII Terminal types authored glyphs in a monochrome grid. Spreadsheet
Film evaluates its displayed operation locally from the supplied numbers.
Chinese Ink Wash layers wet and dry monochrome strokes; Shadow Puppetry
composites articulated dyed-hide pieces and carved holes on lit cloth.
Oscilloscope Math calculates its wave, formula and live cursor reading from
one set of analytic parameters. Flow-field Wind Lines integrates streamlines
for idealized fields and labels them as models; it does not substitute those
models for observational weather data.

`adapter.json` records status, backend, dependencies, version, validation and
known limitations. Mark only a fully validated adapter Ready; use Limited
for a rendered subset of the original style. Record `validatedModuleSha256`
for the exact renderer and any ordered vendor scripts. Revalidate when
those files change rather than carrying forward the old evidence.
`Integrating` is for development renders. Existing productions reject a
timeline whose adapter revision or scene model differs. Uninstalled styles
stop with their status and do not render with a substitute.
For each new adapter, render and decode fixtures in both orientations.
Inspect the actual encoded shots against the style specification, including
motion and transitions. For 3D, check perspective, occlusion, lighting and
the captured composite; list any missing style grammar in `limitation`.
Consult the upstream LICENSE and REUSE.toml for each file before adapting it:
code is generally MIT, Markdown is CC-BY-NC-4.0, and films, assets, and
third-party materials can have different restrictions. Do not assume one
license applies to the whole repository.

The renderer adapts the cubic-Bezier easing solver and Swiss-motion curve from
`styles/swiss-motion/demo/ease.js` (MIT); its notice is in
`engine/LEMO-OPUSCAR-MIT.txt`. Use this in a restrained way, with readable
holds and scene-specific visuals, rather than reproducing the demo or installing
the upstream plugin. Do not copy fonts, music, demo films or other assets.

The Swiss-motion demo also illustrates coordinated shot composition,
deterministic timelines, staged object reveals and holds. Use those ideas
without copying its particular poster or film.
