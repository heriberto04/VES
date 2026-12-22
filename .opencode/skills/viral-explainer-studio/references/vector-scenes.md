# Topic-independent full-frame vector scenes

Use `graphic: "vector-scene"` and
`composition: {"engine":"editorial-v1","visualMode":"full-bleed"}` to
author subject-specific local Canvas art for a new topic. This is a drawing
system, not a claim that arbitrary topics are automatically researched or
beautifully illustrated. The agent must author appropriate layers, inspect
them, check factual meaning, and revise. Do not default to water scenery for
unrelated topics or use unrelated decorative filler.
The background is part of the meaning: author a recognizable setting
appropriate to the specific script and action, not a reusable generic backdrop.

`artwork` uses `version: "vector-v1"`, `background: {top, bottom}` with
six-digit hex colors, and 2–80 `layers` in painter's order. Each layer has:

* A unique `id`, a meaningful `semantic` description, `role` (`background`
  spans the full frame; `focal` is inside the protected animated-subject
  region), and `shape` (`rect`, `ellipse`, `path`, `text`).
* `frame: {x,y,w,h}` normalized to the chosen region. Optional
  `variants: {portrait: {...}, landscape: {...}}` overrides its frame per
  orientation. Do not crop a meaningful object to fit a composition.
* Hex `fill` and/or `stroke`; optional `strokeWidth` is a fraction of the
  smaller region dimension, `opacity` is 0–1.
  Add `highlight` (hex color) to a filled shape for a directional material
  gradient from the highlight to the base fill.
* For a path, `commands` is an array of normalized `M`, `L`, `Q`, `C` and
  `Z` commands, for example `[["M",0,0],["L",1,0],["L",.5,1],["Z"]]`.
  Text layers require explicit `text` (maximum 80 characters).
* Optional `motion` is `{type:"reveal"}`, `{type:"none"}`, or
  `{type:"float",axis:"x"|"y",amplitude:0.02,speed:1}`. All positions,
  including float amplitude and stroke margin, must stay inside their region
  in both orientations. A `slow-push` camera gently scales focal objects
  inward from the region boundary.
  For a narrated action with a destination, use
  `{type:"travel",axis:"x",from:-0.07,to:0.11,start:0.12,end:0.92}`.
  Offsets are fractions of the layer region; `start` and `end` are fractions
  of the scene duration. Motion eases in and out and holds its end state.
  Group the object's layers so its materials and components move together.

For one recognizable object built from multiple layers (cloud, bus, seed
packet, etc.), assign each consecutive component the same `group` ID and
declare it in `artwork.groups`, e.g.
`"groups":{"bus":{"entrance":"reveal","motion":{"type":"float","axis":"x","amplitude":0.02,"speed":1}}}`.
All group components must have the same role, be consecutive in painter's
order, and omit individual `motion`. They are assembled before the shared
entrance and move together, including overlap regions. A group must contain at
least two layers. Use a single path instead when appropriate. Unrelated
objects should not be grouped merely because they are near each other.

Use a scene palette whose headline color contrasts with the actual background.
The runtime validates allowed shapes, colors, paths, variants and movement
bounds; invalid vector scenes are refused before encoding. Background layers
may intentionally extend behind text, so inspect actual contrast manually.
The frame geometry and midpoint diagnostics cannot prove semantic correctness,
readability or acceptable motion.

The production renderer blends consecutive scenes by default, over up to
0.5 seconds, without changing narration or total duration. The outgoing
scene's time-based motion continues as it fades; editorial titles fade
sequentially rather than overlapping. Inspect motion, object overlap, labels
and meaning rather than assuming a crossfade is always artistically seamless. The
low-level renderer offers `--transition-mode scene` for legacy scene-specific
transitions; do not use it merely to bypass motion review.

Reusable full-frame alternatives currently include `water-cycle`,
`seed-starting`, `flow` and `chart`; chart data and flow labels must be
explicit and sourced where factual. No chart values, locations, labels or
subject relationships should be invented merely for decoration.
