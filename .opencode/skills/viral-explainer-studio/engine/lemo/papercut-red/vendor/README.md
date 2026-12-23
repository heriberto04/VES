# Red Paper-cut — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/papercut-red/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

paper.js (red paper pieces, grain, cut/fill, shadows, transmitted light), rig.js (piece placement/pose solving), motifs.js (saw/crescent/swirl/plum/rosette/coin cut motifs), tuanhua.js (round paper-cut medallion + holes), light.js (lantern light pools, glow windows, bloom/rays), village.js (house/mountain/plum-tree/snow/lantern pieces). Pieces are pre-rendered canvases placed with rig.put().

## Not ported

Demo girl/beast characters, fold/climax/world/story, HUD/subtitles, voices/music, bundled fonts.
