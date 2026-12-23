# Isometric People Scene — film engine vendor

Ported for VES film mode from Lemo-Opuscar
(https://github.com/lemomo-ai/lemo-opuscar, styles/isometric-picture-book/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'. No network at render;
render(t) must be deterministic in t.

## What is here

engine.js (Canvas2D iso projection, facets, people, icons, pins/rings), kit.js (palette, floor type, person/seated/case drawing, subtitles helpers). Fonts not bundled: pass family names (defaults fall back).

## Not ported

Demo film/places/plane (airport story), lines, voices/music.

Credit: Lemo-Opuscar by Lemomo (LemoLab).
