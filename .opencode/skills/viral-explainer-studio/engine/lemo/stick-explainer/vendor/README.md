# Stick-figure Explainer — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/stick-explainer/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

stick.js (figure skeleton/IK, hose/taper/one-line drawings, spring simulate(), rowTarget() wave, ground wire, paper, HUD text, idle/popS) extracted from demo index.html + generic helpers of full.js. createStick(ctx) binds the context.

## Not ported

Demo scenes in index.html, full.js film timeline/story/voices, Jost/Noto fonts (author may load Jost OFL; fallback sans).
