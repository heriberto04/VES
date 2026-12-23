# Liminal Found Footage — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/backrooms/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

tex.js/world.js (liminal space, lights), figures.js/thing2d.js (silhouette), osd.js (camcorder OSD), vhs.js (VHS shader pass). Use /shared/three-post.js makePost + ShaderPass(VHS); copy renderer canvas onto #gl. User photo/video material may be composited by the author; the space itself is procedural.

## Not ported

Demo story/camera path, subtitles module (VES captions instead), test sheet, voices/music.
