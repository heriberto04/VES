# Spreadsheet Film — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/spreadsheet/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

ves.js is original VES code; upstream film lives in one index.html and tl.js is only its story timeline (excluded). drawSheet() renders a neutral unbranded sheet with selection, formula bar and in-cell bars over author-supplied sourced data.

## Not ported

Upstream page, story data/timeline, voices/music.
