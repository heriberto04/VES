# Bauhaus Shapes — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/bauhaus-shapes/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here
kit.js: generic primitives extracted from upstream index.html (palettes klein/sorbet, disc/poly/rect/line/arc/ring/cross/text/measure/runs, seeded ink-on-card tooth finish) via makeKit(ctx,palette). Jost/Noto fonts OFL but not in upstream git; not bundled — sans fallback or FontFace in init().

## Not ported
film.js (compound-interest demo story/shots), index.html still layouts, cues.mjs (voice-cue tool), voices/music.
