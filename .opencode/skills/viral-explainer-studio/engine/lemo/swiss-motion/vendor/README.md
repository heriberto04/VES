# Swiss Motion Graphics — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/swiss-motion/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here
ease.js (upstream: precise cubic-bezier(.7,0,.2,1) E, snap/lin/steps/track, 120bpm grid) + grid.js (original VES layer: palette, 12-col frame grid, poster grid constants, revealText/rule). Archivo OFL not in upstream git; not bundled — sans fallback.

## Not ported
film.js/main.js (Five Rules demo story/score/layouts), lines/voices/music.
