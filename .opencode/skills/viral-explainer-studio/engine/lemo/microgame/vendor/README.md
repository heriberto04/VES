# Microgame Frenzy — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/microgame/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

toon.js (thick-outline flat toon parts), chars.js (original cadet/host rigs), stage.js (sunburst stage, marquee, TV, podium, lives), hud.js (fuse, command word, stamp, lives, stage badge), glpass.js (GL print passes), g_crayon/g_ink/g_ascii/g_riso/g_pixel/g_blue/g_swiss.js (seven sub-look engines, each with its cadet + scene primitive). setCtx(g) before drawing.

## Not ported

film.js/timeline.js story sequencing, frames.js sheets, g_boss.js boss scene, lines/voices/music. Original characters; format grammar only. Fonts not bundled.
