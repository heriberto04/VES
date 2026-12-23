# Colored-Pencil Science Illustration — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/colored-pencil/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

ves.js is ORIGINAL VES code: upstream has ZERO
separable engine modules (the demo is one monolithic main.js bound to
its story, voice lines, glyph data and fetch() calls), so no upstream
code is ported. ves.js provides only generic colored-pencil primitives
— paper(), hatch()/shade() layered pencil fills, outline() jittered
multi-pass lines, scribbleBlob() foliage, branch() recursive
branch/root lines, leaf() veined leaves, plate()/scaleBar()/label()
science-plate furniture — all seeded and deterministic, with
`progress` reveal for draw-on animation and sway() idle motion.

## Not ported

Upstream main.js (story/world/voice), glyphs, fonts, music, stills.
