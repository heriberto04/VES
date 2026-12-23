# Sci-Fi Sitcom Toon — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/scifi-toon/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

toon.js (affine cartoon engine, line boil; init(canvas), frame(t)), chars.js (original sitcom character rigs, eyes/mouth/hands/props), worlds.js (portal + per-universe backgrounds: lab, jelly, mug, teeth, pigeon, cafe).

## Not ported

main.js story shots, story.js, srt/voice tools, lines/voices/music. Original characters; no show likeness. Fonts not bundled.
