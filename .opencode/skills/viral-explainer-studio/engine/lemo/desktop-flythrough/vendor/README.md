# Tabletop App Flythrough — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/desktop-flythrough/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

anim.js, camera.js (rig), cards.js (card faces), post.js (DOF accumulation post; set accum.setSub), world.js (dotted-paper desk, card(), pill()). makeWorld creates its own canvas: copy renderer.domElement onto #gl after composer.render(). Content is the user's app material on cards.

## Not ported

Demo film/shots/vo/captions (story), voxel mascot, voice (excluded service), music.
