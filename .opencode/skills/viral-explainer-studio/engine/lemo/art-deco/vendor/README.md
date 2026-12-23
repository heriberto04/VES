# Art Deco — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/art-deco/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here
deco.js (palette, gold line/gradients, sunburst/fan/arch ornaments), type.js (goldText, titleBar, decoDigits, yearBadge, dial, clockFace, subtitleCard, icons), bulbs.js (buildSign/drawSign/litSequence bulb lettering), cam.js (makeCam/cardTransform). All take ctx `g` first, 1920x1080. Fonts Limelight/Poiret/Josefin/Italiana are OFL but not in upstream git (fetched by build); not bundled — load via FontFace in init() or accept serif/sans fallback.

## Not ported
Demo story: chars.js (bellboy/dancer), scenes/, shots_*.js, frames.js, timeline.js, lines/voices/music/stills.
