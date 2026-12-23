# Stained Glass — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/stained-glass/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

glass.js (coloured glass pieces, lead lines, brush paint, voronoi quarries, Pass), window.js (four lancets + rose, stone wall/tracery, mosaic/roundels/hills/castle/dove; author figures via st.after(P, base)), scene.js (camera, sun band, light shafts/dust, floor patch; renderScene(layers, comp, state)), comp.js (WebGL compositor makeComp(#gl)). Layers G/S/R/O/P are 1920x1080 canvases (P 1024x768).

## Not ported

Demo knight/dragon figures, story/frames, subtitles/banderole, voices/music, bundled fonts (inscription font falls back to serif unless author loads one).
