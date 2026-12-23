# 1-bit Dither — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/one-bit-dither/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

kit.js (grey materials, canvas textures, Atkinson), pipe.js (Pipe 1-bit render + Present), noise.js. Renderer on #gl canvas; pipe.render(scene,camera,rt,opts) then present.draw(rt,null,0,false). Author your own sets; layers L_EDGE/L_FLAT/L_SCREEN.

## Not ported

Demo sets (moon/room/town/...), texts, timeline (story), audio.
