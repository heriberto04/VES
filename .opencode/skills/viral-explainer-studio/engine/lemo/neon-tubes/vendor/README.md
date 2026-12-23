# Neon Tubes — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/neon-tubes/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

gl.js (glass-tube shading, facade light, bloom), lib.js (tubeFromStrokes, latin/hanzi tube lettering), world.js (GAS colours, artTube, street builder). Layer protocol: prof/tcol/ovl/add canvases at W x CHT, emit at half size, rain at W x H; gl.frame(C, u). Glyph/art JSON data are not bundled; author tube strokes directly.

## Not ported

Demo glyph/art data, story/timeline, audio.
