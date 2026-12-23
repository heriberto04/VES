# Impasto Oil Painting — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/impasto/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

engine/impasto.js (WebGL2 palette-knife stroke renderer: Impasto
class, Strokes builder, POST_DEFAULT light/grade; one deterministic
patch — Strokes.push default seed no longer uses Math.random) and
engine/plate.js (Ref flat-illustration plate + paintRef() Hertzmann
coarse-to-fine stroke laying, strokePath()). Draw a value-planned
Ref, paintRef() it once (seeded), batch the strokes, then
begin()/under()/draw()/finish() per frame; ss=1 is plenty on
software GL, ss=2 upstream default.

## Not ported

Demo scenes/timeline/test (scenes/*, timeline.js, test.js), fonts,
voices, music.
