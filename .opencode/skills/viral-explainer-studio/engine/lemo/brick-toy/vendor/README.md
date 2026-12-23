# Brick Toy — film engine vendor

Ported for VES film mode from Lemo-Opuscar
(https://github.com/lemomo-ai/lemo-opuscar, styles/brick-toy/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'. No network at render;
render(t) must be deterministic in t.

## What is here

bricks.js (studded brick/plate/round/cone/slope geometry, plastic material), actors.js (poseable brick astronaut figure + walk pose). Build on a baseplate/desk in scene code; shared three-post for DOF/AO, RoomEnvironment for reflections.

## Not ported

Demo story, rockets.js/set.js (story timeline + Poly Haven HDRI/GLTF desk props), voices/music. Generic interlocking bricks only: no brand logos, no minifigure design.

Credit: Lemo-Opuscar by Lemomo (LemoLab).
