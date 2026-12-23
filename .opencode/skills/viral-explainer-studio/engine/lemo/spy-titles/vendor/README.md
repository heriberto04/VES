# 60s Spy Title Sequence — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/spy-titles/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here
paper.js (paper-cut pieces, rough edges, silhouette layers, paperFinish; binds #gl at import), chars.js (generic agent/courier silhouettes + poses, key/keyhole — original, no Bond marks), glyph.js (paper-cut letters from font outlines; needs author-supplied opentype.js global + OFL font file, neither bundled: opentype.min.js is 167KB third-party and League Gothic/Spartan TTFs are not in upstream git).

## Not ported
title.js (demo title letterforms), scenes.js/frames.js/sheet.js/story.js/film.js (demo story), vendor/opentype.min.js, voices/music.
