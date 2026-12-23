# Rhythm Game Show — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/game-show/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

ves.js — MINIMAL HONEST LAYER (original VES code, marked in file): flat stage + scalloped curtain, original bean mascots, beat cue cards, judgement word, falling notes, confetti, audience silhouettes, score card. Upstream has no separable engine (three monolithic SVG story films naming AI products), so no upstream code is ported; only the style grammar/palette.

## Not ported

main.js/main_b.js/main_v1.js story films, product/person names, frame_head.html, voices/music, fetch_fonts.mjs. No real show/game branding. Fonts not bundled (rounded display reads best).
