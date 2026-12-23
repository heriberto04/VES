# Shadow Puppetry — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/shadow-puppet/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

carve.js (carved hide pieces + cut motifs), gl.js (screen compositor: makeGL(#gl), lamp light field x transmittance x cloth weave + glow), scenery.js (mountains, ground, river, tree, hut, flames; drawLand), stage.js (wooden frame, audience, pillars, plaque(lines) with author lines), backstage.js (hands, lamp, flame, smoke silhouettes), suns.js (carved sun/crow pieces). Draw pieces multiply onto a white transmittance canvas, frame/audience onto a foreground canvas, then gl.render(tr, front, opts).

## Not ported

Demo archer character/poses/story, HUD/subtitles, voices/music, bundled fonts.
