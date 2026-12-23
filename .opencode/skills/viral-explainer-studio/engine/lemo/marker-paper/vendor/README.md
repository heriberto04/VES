# Marker on Paper — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/marker-paper/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

pen.js (felt-marker Stroke geometry, Ink density layers per colour, paper bake/compose, hand-lettering layout/write; glyph skeletons via setGlyphs(), Kalam/OFL font author-loaded).

## Not ported

Demo film.js story, glyphs.json skeleton data, fonts, voices/music.
