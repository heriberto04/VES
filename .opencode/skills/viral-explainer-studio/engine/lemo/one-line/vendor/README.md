# One-line Drawing — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/one-line/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

geom.js (SVG path sampling, arc-length head/pos), ink.js (ink ribbon renderer, blots), paper.js (procedural paper/tooth/vignette), hands.js (pen/hand shadows), cam.js (head-following camera). Author supplies one continuous path (SVG d strings per segment).

## Not ported

Demo face.js portrait path, shots/story/subs/main, fonts, voices/music.
