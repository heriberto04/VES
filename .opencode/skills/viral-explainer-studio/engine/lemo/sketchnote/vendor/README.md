# Sketchnote — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/sketchnote/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

ves.js is ORIGINAL VES code (minimal honest layer): upstream film is one index.html with no separable module, so no upstream code is ported. Dot-grid page, ribbon banner, numbered step boxes, chunky arrows, marker highlight, stat callouts, doodles.

## Not ported

Upstream page/story/doodles, fonts, voices/music. Author supplies topic/icons/numbers; hand font is system cursive fallback unless author loads an OFL hand font.
