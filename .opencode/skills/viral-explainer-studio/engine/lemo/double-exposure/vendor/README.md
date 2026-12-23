# Double Exposure — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/double-exposure/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

ves.js is original VES code; upstream has no separable module (one index.html with fetched photos/silhouettes). composite() puts the user's photograph inside a Path2D silhouette with grain/vignette. Real films need user photography + silhouette.

## Not ported

Upstream page, photos, silhouettes, story, voices/music.
