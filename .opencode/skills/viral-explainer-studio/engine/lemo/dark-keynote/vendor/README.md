# Dark Tech Keynote — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/dark-keynote/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

engine.js only: dark stage, glow, grid, panels, icons, notifications, windows. Demo-product logo/wordmark removed in port; draw the user's own product/content. Fonts fall back unless author loads OFL faces (Inter/JetBrains Mono names).

## Not ported

Demo film/world/timeline/frames (story content), voices/music.
