# 16-bit Pixel RPG — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/pixel-rpg/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

px.js (320x180 indexed framebuffer FB, ENDESGA-32 palette, LUT colour-depth swaps, makeOut presenter x6), font.js (pixel font), sprites.js (character rig/poses), props.js (save crystal, halo, pedestal, gate door), ui.js (dialog/battle/save windows, hand cursor, file list, status).

## Not ported

scenes.js/memscenes.js demo scenes, portraits.js/memsprites.js character-specific art, timeline/lines/voices/music. Palette: ENDESGA 32 (public colour list). No fonts needed (pixel font in code).
