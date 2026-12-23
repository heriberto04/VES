# Scratch Film — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/scratch-film/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

base.js: needle-scratch/dye/hatch marks, line camera, emulsion/dust/grain. Upstream classic-script globals exported as ESM (only adaptation). Draw at 15 drawings/s (dn=floor(t*15)), boil via rs(seed) per drawing, halation blur passes on composite.

## Not ported

Demo creatures and shots (story), subtitles, voices/music.
