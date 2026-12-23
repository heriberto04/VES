# Pictogram Motion — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/pictogram-motion/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here
engine.js: G palette (5 hues x 5 tones), easing/rng, pictograms (umbrella/drop/cloud/sun/moon/bolt/foot/item), motif pattern grid, maskText/typeText/hair. Import { G }. Inter Tight/DM Mono/Noto OFL not in upstream git; not bundled — sans/mono fallback.

## Not ported
film.js (lost-umbrella demo story), voice/cues.js, voices/music.
