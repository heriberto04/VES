# Mid-century Cartoon — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/midcentury-toon/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

engine/toon.js (misregistered colour/ink cels on twos, dry-brush grain, ink with breaks, planes, starbursts, paper finish; call textures() + setClock(t) first), engine/chars.js (original owner/product rigs, hands, dock), engine/icons.js (icon set).

## Not ported

film.js story, sheet.js model sheet, content/lines/voices/music. Fonts (Oleo/Jost/Slab) not bundled; pass family names.
