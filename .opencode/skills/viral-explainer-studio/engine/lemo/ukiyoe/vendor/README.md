# Ukiyo-e — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/ukiyoe/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

print.js (woodblock textures, bokashi/kasumi gradients, stamp/reveal, seal, cartouche, print grain; call buildTextures()), nature.js (mountain/snow, pine, rock, rain, goose, claw), wave.js (sea + great wave geometry/foam), traveler.js (kasa traveller figure, author-posed). Stamp layers onto #gl 2d context inside print FR frame.

## Not ported

Demo views/story/main composition, subtitles, voices/music, bundled fonts (cartouche/seal text uses author-loaded or serif fallback fonts).
