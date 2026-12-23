# Chinese Ink Wash — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/ink-wash/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

ink.js (bristle brush strokes, five tones, blot/mass), comp.js (xuan-paper WebGL compositor: makeComp(#gl) + layerSet() wet/dry/col layers, ink-bloom A/B transition), land.js (mountain layers, cun texture, cliff, pine, reed, ripple), wave.js (ink wave), seal.js (cinnabar seal). Draw into layerSet layers, then comp.render(...); see comp.js for parameters.

## Not ported

Demo hero/face/glyph/shots/world/story, subtitles (VES captions), voices/music, bundled fonts.
