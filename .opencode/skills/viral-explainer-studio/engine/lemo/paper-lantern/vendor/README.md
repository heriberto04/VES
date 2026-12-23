# Paper-cut Lightbox — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/paper-lantern/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

paper.js (paper sheets, sky panel, moon, glow/burst, text on paper), stage.js (three.js stage/camera), post.js (Pipe: bloom + grade), world.js (generic peaks/firs/viaduct/carriage set pieces + track helpers). Render with three via bare 'three'/'three/addons/...' (shared), Pipe to #gl canvas; SSAA in upstream was 2.

## Not ported

Demo scene/shots/timeline/sign strip, subtitles, voices/music, bundled fonts; src/lib.js is the shared /shared/lib.js.
