# Paper Pop-up Book — film engine vendor

Ported for VES film mode from Lemo-Opuscar
(https://github.com/lemomo-ai/lemo-opuscar, styles/paper-popup/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'. No network at render;
render(t) must be deterministic in t.

## What is here

paper.js (paper grain, cut-out finish), art.js (generic paper cut-outs: hills/trees/house/sun/cloud/fence/waves/boat/whale/crumple; demo sprite excluded), book.js (pop-up book, cover canvases with caller icon), cutmesh.js (cut-out meshes, blob shadows, thread, particles), post.js.

## Not ported

Demo story/sets/actors/HUD, sprite character, Poly Haven desk HDRI/models, voices/music, fonts (family names only).

Credit: Lemo-Opuscar by Lemomo (LemoLab).
