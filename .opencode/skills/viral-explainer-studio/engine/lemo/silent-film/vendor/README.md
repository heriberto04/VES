# 1920s Silent Film — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/silent-film/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

engine/ink.js, figure.js, heads.js, cards.js, redraw.js, film.js (FilmPost+damage), sets.js (street props), stage.js (shoot/gate pipeline: 4:3 gate in 16:9). Author your own characters with drawFigure + walkPose/runPose; intertitle() for cards. Fonts fall back to system serif unless the author loads OFL faces.

## Not ported

Demo characters, poses tied to them, shots/scenes/timeline/cardspecs (story), music.
