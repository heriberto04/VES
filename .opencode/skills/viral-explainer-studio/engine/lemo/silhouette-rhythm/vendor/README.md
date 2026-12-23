# Silhouette Rhythm — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/silhouette-rhythm/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here
shapes.js: SHAPES {flamingo,flyer,gull,palm,reeds,boat} in local metres, y-up, alpha union. sky.js: SKY.make(glCanvas) WebGL sunset/sea/god-rays shader compositing silhouette+reflection+fx canvases (draw({T,hor,fpx,yaw,cx,ch,sunR,ph,pulse,flash,rays,sun,vs},[F,R,X])). Anton/Barlow/Noto OFL not in upstream git; not bundled.

## Not ported
film.js (Half a Beat demo timeline/poses), voices/music/events.
