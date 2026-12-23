# Urban Sketch · Pen & Wash — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/urban-sketch/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

engine.js only: penStroke/drawPen/rasterPen ink lines, wash/reserve/
dab watercolour, foliage(), arrivalField/sampleField colour-bloom
field, compositor() GL paper×colour×ink composite, figure()/hat()/
bike() projected primitives, handwrite(), sketchShape()/sparkle().
Canvas2D drawPrims() path needs no GL. Fonts are not bundled
(upstream fetches OFL Caveat/Reenie Beanie at build time); handwrite()
falls back to system cursive unless the scene loads a face.

## Not ported

Demo park world/story (world.js, film.js, sheet.js, look.js, api.js),
demo character looks/poses (poses.js), audio, subtitles.
