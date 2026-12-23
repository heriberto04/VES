# Watercolor Brush — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/watercolor/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

engine.js (brush-stroke engine: mk() dry-brush strokes with bristle
feibai, drawS/drawList, clump(), sprite(), seeded RNG via withSeed())
and plants.js (generic plant generators returning stroke lists:
gum, rfTree, treeFern, spinifex, mulga, cloud, shrub, ...). Upstream
both were classic scripts sharing globals; the port only adds
import/export lines, no logic changed. Wrap generation in
withSeed(seed, ...) for determinism; draw with drawList(ctx, S, p)
after translating to the plant's ground point.

## Not ported

Demo map/story (aus.js coastline data, scene.js, main.js), font/map
fetch tools (extract_aus.mjs, fetch_fonts.mjs), voices, music.
