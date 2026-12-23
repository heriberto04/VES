# Whiteboard Explainer — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/whiteboard/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

wb.js (dry-marker Stroke shapes, single-line text, Pen/Timeline, Camera, Board renderer with tray/magnets, marker/eraser drawing) + fonts/EMSTech.json (EMS Tech single-line glyphs, OFL; load via loadFont('tech','/vendor/fonts/EMSTech.json')).

## Not ported

Demo film.js/test.js story, lines/voices/music, subtitle font.
