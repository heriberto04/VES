# Lemo-Opuscar animation reference

Reference: https://github.com/lemomo-ai/lemo-opuscar, by Lemomo / LemoLab.

## VES selection and integration

Use `visual_styles.py` to recommend and persist a style as usual. The gallery
includes the pinned 99-style index and upstream preview links. `lemo_styles.py
catalog` reads the same index offline. A selection is a request, not proof
there is an installed renderer.

The December 21 validation found two Limited adapters: Urban Sketch · Pen &
Wash for solar scenes and Data Storytelling for sourced or explicitly modeled
line series. Neither is Ready. Three styles are Blocked because the upstream
visual grammar requires generated imagery and no compatible local workflow
is configured. The other 94 are Available for selection and individual
assessment. Consult the registry for current status rather than assuming
these counts are permanent. See `docs/DEVELOPMENT_LOG.md` for render evidence.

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
local canvas and composite it into the capture canvas. SVG or WebGL adapters
must bring their own tested local implementation. An adapter can declare
ordered, locally provisioned browser scripts under its `vendor/` directory.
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
