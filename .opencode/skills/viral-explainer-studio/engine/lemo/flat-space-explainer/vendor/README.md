# Scale Zoom Explainer — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/flat-space-explainer/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here
SVG engine: flat.js (palette, el/g, shaded/twoTone, stars/grain/sparkle/halo/text; call initFlat(svgEl) each frame, serialize SVG to #gl canvas), orbi.js (probe character), galaxy.js (galaxy/tinyGalaxy/nextRing/scaleRibbon/satellite/bacterium/rbc extracted from index.html). Jost/Noto OFL not in upstream git; not bundled — sans fallback in SVG text.

## Not ported
film.js/scenes.js (52s demo timeline), heroes.js/sheet.js (mascot sheet), shoot.mjs, voices/music.
