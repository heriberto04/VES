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
adapter's manifest. Urban Sketch,
Data Storytelling and Watercolor Brush have limited subject and scene coverage.
The Brick Toy adapter is the first WebGL 2 integration. Three upstream styles
require generated imagery; they need a permitted local production workflow
before they can be marked renderable.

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
