# Crayon Picture Book — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/crayon-book/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

crayon.js (pressure-layer crayon strokes: line/fill/dab/text, CAM,
BOIL line-boil; its /core/lib.js import now points at /shared/lib.js),
gl.js (WebGL2 compositor: paper tooth adhesion, crayon resist wash,
emboss/vignette — makeComp(#gl), begin/crayon/wash/group/finish),
rig.js (knock/fill/outline groups, part occlusion, tube/curve),
pal.js (limited crayon-box palette). Set BOIL.step = floor(t*12) per
frame. Fonts are not bundled (upstream fetches OFL handwriting faces
at build time); text() falls back to system fonts unless the scene
loads one, e.g. FontFace from /shared/fonts/.

## Not ported

Demo characters/story/world/end-card/model-sheet (chars.js, world.js,
end.js, sheet.js, test.js), subtitles, voices, music.
