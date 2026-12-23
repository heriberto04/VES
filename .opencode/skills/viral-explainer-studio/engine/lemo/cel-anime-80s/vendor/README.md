# 80s Cel Anime — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/cel-anime-80s/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

cel.js (cel paths/fills, ribbons, airbrush), pal.js (per-time-of-day colour models), bg.js (neon street/skyline plates, reflections, smear), fx.js (rain, speed lines, flare, lamp, trail), post.js (videotape/CRT WebGL2 post: bloom, chroma bleed, scanlines), head80.js + rider.js + hands.js (original character/bike rigs, expressions). Scene canvas + glow canvas, then makePost(#gl).render(scene, glow, frame, subsCanvas, opts). Sign lettering uses Kanit / Dela Gothic One if the scene loads them; fonts not bundled (fallback sans otherwise).

## Not ported

Demo story/shots (scenes1-4, shots.js), hud.js subtitles, story.js, test.js, lines/voices/music. All characters original; generic sign words only.
