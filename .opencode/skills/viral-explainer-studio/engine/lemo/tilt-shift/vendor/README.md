# Tilt-Shift Miniature — film engine vendor

Ported for VES film mode from Lemo-Opuscar
(https://github.com/lemomo-ai/lemo-opuscar, styles/tilt-shift/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'. No network at render;
render(t) must be deterministic in t.

## What is here

city.js (procedural miniature city; rooftop sign text is a buildCity(scene, signLines) parameter), geo.js (geometry batcher), sky.js (dawn sky/sun state), traffic.js (traffic sim, fleet, trails, walkers), train.js, ducks.js, post.js (tilt-shift DOF/bloom/GTAO).

## Not ported

Demo story/shots/subtitles, voices/music, fonts (family names only).

Credit: Lemo-Opuscar by Lemomo (LemoLab).
