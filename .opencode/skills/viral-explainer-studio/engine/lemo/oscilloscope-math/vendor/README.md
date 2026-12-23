# Oscilloscope Math — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/oscilloscope-math/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

ves.js is original VES code; upstream is a Python/Manim film. graticule(), trace() with phosphor persistence, epicycles(), readout(). Mathematics/formulas are the author's.

## Not ported

Upstream Python film, formula data, voices/music.
