# Circuit Board — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/circuit-board/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

render.js (Board), geo.js, font.js+hanzi.js (routed silkscreen lettering), palette.js, parts.js (footprints), post.js, levels.js (nested boards). Author a world object {BOARD,TRACES,PADS,VIAS,KEEP,SILK,LABELS,DESIG} with parts builders; board.frame(cam, sc) with sc.glow per trace id.

## Not ported

Demo boards (corridor/city/house/charger/loss: story data and labels), voice (excluded service), facts.
