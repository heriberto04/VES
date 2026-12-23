# Glass Product Render — film engine vendor

Ported for VES film mode from Lemo-Opuscar
(https://github.com/lemomo-ai/lemo-opuscar, styles/glass-product/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'. No network at render;
render(t) must be deterministic in t.

## What is here

product.js (glass/frosted physical materials, light-guide pulse material, generic unbranded glass earbuds + swing-lid case, explode), studio.js (strip-light env bake, reflective caustic floor). Material: real product reference for a real product film; the vendored buds/case are a fictional unbranded stand-in.

## Not ported

Demo story/shots, brand name/text, voices/music.

Credit: Lemo-Opuscar by Lemomo (LemoLab).
