# Mascot Screencast (generic grammar only) — film engine vendor

Ported for VES film mode from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar (styles/living-screencast/demo/).
Engine code is MIT; see ../../LEMO-OPUSCAR-MIT.txt. The STYLE.md
guide is CC BY-NC and lives only in the user's local library, never
in VES. Import from /vendor/... in scenes/film.js; shared pieces
from /shared/ (lib.js, three-post.js, crt.js), three via the bare
specifiers 'three' and 'three/addons/...'.

## What is here

ves.js is original VES code. Upstream modules draw a third-party mascot and redraw a third-party app interface (not licensed), so nothing upstream is ported. Generic own-app screencast: appWindow, sidebar, card, inputField, cursor/cursorAt. Bring the user's own app content; never redraw a third-party UI.

## Not ported

Everything upstream: mascot, third-party UI, story, voices/music.
