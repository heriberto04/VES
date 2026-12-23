# Memphis Diorama — film engine vendor

Ported for VES film mode from Lemo-Opuscar
(https://github.com/lemomo-ai/lemo-opuscar, styles/memphis-diorama/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'. No network at render;
render(t) must be deterministic in t.

## What is here

memphis.js (flat patterned ShaderMaterial, outline+grainy-frame composite Diorama class, season/night/lamp uniforms, sign textures), people.js (distant figures + walk). Diorama(glCanvas, ctx2d): render GL offscreen, composite into the capture canvas 2D context.

## Not ported

Demo town/seasons story (main.js), voices/music, fonts (family names only).

Credit: Memphis Diorama by EianLu (Eian), contributed to Lemo-Opuscar by Lemomo (LemoLab).
