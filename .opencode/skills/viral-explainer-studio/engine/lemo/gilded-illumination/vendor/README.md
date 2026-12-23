# Gilded Illumination — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/gilded-illumination/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

lib.js (pigments, gold-leaf squares/seams/glint mask, white-lead dots; shared math from /shared/lib.js, call initTextures()/setDim()/setZoom()), manuscript.js (flat pigment paint, spire clusters/mesa, gold star/sun, shrine, trees, clouds, aureole, lantern, patterned border). Author places pieces in a 4800x2700-style world and scales to #gl; fonts are author-loaded (shared IM Fell English is in /shared/fonts/).

## Not ported

Demo world layout, figures, plaque/title, story/film.js, voices/music, bundled fonts.
