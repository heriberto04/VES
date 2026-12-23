# Low-poly Isometric Island — film engine vendor

Ported for VES film mode from Lemo-Opuscar
(https://github.com/lemomo-ai/lemo-opuscar, styles/lowpoly-island/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'. No network at render;
render(t) must be deterministic in t.

## What is here

world.js (hex-tile island, houses/trees/lighthouse/boat, growth schedule decoupled from demo story: default 96 BPM grid exported as T/BEAT/bar/noteAt), sea.js (waves/shallow map), post.js (bloom/GTAO/grade). buildWorld(scene).update(t, ctx) with ctx {night, amp, sea, winAmt, px, camBack}.

## Not ported

Demo story/shots/sky keyframes (scene supplies sky/lighting), voices/music.

Credit: Lemo-Opuscar by Lemomo (LemoLab).
