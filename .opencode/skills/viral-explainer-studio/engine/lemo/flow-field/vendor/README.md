# Flow-field Wind Lines — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/flow-field/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

field.js (Holland vortex wind model; makeStorm(trackRows)), camera.js, wind.js (streamlines), overlay.js (chart text), chartgl.js (terrain chart GL; needs author-supplied terrain grids). Track/terrain data are the author's sourced data.

## Not ported

Demo track/coastline data (third-party datasets), story, timeline, voices/music.
