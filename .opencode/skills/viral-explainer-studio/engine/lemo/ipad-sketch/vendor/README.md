# Tablet Sketch Explainer — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/ipad-sketch/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

ves.js is ORIGINAL VES code (minimal honest layer): upstream film is one index.html with no separable module, so no upstream code is ported. Cream pencil page, re-traced sketch strokes, colour washes, swatch row, hand labels, process arrows, generic unbranded stylus (no tablet/OS UI).

## Not ported

Upstream page/story/objects, fonts, voices/music. Author draws their own objects; handwriting font is a system cursive fallback unless the author loads an OFL hand font.
