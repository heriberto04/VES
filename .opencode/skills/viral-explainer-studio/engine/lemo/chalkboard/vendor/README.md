# Chalkboard — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/chalkboard/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

chalk.js (chalk stroke engine: Stroke/bake/drawStroke, colours), r2d.js (grain deposit), stage.js (wall/slate bakes, grid), props.js (wipe/dust/front chalk), post.js (WebGL grade), hand.js (teacher/child hand profiles; glyph stroke data and SVG single-line font are author-supplied via setGlyphData()/loadSvgFont() — demo hz.js character data and EMS fonts are not bundled).

## Not ported

Demo story (film.js/app.js/lab.js), hz.js character data, ancient.js demo forms, voices/music/foley, subtitle fonts.
