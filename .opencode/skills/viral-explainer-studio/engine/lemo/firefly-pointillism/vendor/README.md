# Firefly Pointillism — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/firefly-pointillism/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

ves.js is original VES code; upstream is a Python film, not a JS engine. pointsFromDrawing() samples any drawn shape into light points; drawFireflies() renders them breathing over nightGround().

## Not ported

Upstream Python film, story, voices/music.
