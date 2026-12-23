# 2.5D Pixel Art — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/hd-2d/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

px.js (pixel texture painters, ramps, billboards, glow), kit.js (world-UV pixel materials, house/crate/barrel/fire/ridge), fx.js (sky, stars, sea, particles, rain, light shafts), chars.js (pixel character atlases, makeChar), forest_art.js (pixel forest painters), post_ts.js (DOF + bloom + vignette/tilt-shift post; three via bare 'three' / 'three/addons/...' from /shared).

## Not ported

harbor.js/forest.js/cliff.js demo scene builds, ui.js story overlay, story.js, lines/voices/music. Fonts not bundled.
