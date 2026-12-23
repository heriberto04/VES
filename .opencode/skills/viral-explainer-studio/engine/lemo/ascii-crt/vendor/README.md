# CRT ASCII Terminal — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/ascii-crt/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

term.js (glyph atlas/cells), crt.js (monochrome phosphor CRT post, adapted upstream from core/post/crt.js), art.js (cell art + earthrise painter). VT323 font (OFL, in fonts/) must be loaded with FontFace from /vendor/fonts/VT323-Regular.ttf before initTerm(). Scene canvas convention: additive 'lighter', R = amber, G = earth blue; makeCRT(#gl).render(sceneCanvas, frame).

## Not ported

Demo story/timeline, lines, voices, music.
