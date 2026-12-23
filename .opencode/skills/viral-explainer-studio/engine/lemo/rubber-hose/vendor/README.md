# 1930s Rubber Hose Cartoon — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/rubber-hose/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

toon.js (affine cartoon engine, line boil, flat fill + hard shadow; init(canvas), frame(t)), chars.js (original mug/cube rigs, pie eyes, gloves, hose limbs), cast.js (kitchen cast props), bg.js (painted kitchen/cupboard plates, wash), ui.js (fat title, mic, subtitle plate), film.js (4:3 gate, weave, scratches, dust post). Draw into makeFilm(#gl).scene, then post(F, t).

## Not ported

scenes.js story shots, sheet.js, story.js/events, lines/voices/music. Original characters only. Fonts not bundled.
