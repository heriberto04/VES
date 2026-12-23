# Sci-fi Hologram HUD — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/hologram-hud/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

engine/holo.js (wireframe hologram, scan plane, pad, loadModel/prepModel/normalizeModel), engine/hud.js (chrome, spec cards, chips), models/mkmodel.mjs (model builder). Model/data are the user's; build parts/pieces or load a model JSON from the project.

## Not ported

Demo product models (kite/volt generators + JSON), frames, content, voices/music.
