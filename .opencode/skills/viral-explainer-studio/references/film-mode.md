# Film mode

Two production modes share the dashboard queue:

- **Fast mode** (default): the agent authors a script and storyboard
  against a style adapter's scene contract; rendering takes minutes.
  All 96 catalog styles work this way, honestly labeled Limited.
- **Film mode**: the agent writes bespoke scene code for this one movie,
  following the upstream Lemo-Opuscar guides, over a ported MIT style
  engine. This is how the official gallery films are made, and it is
  the only mode that looks like them. Expect roughly 30–60 minutes of
  agent work for a 30–60 s film, more for long-form.

Film mode is verified today only for **Crayon World 3D**
(`lemo:crayon-world`), long-form 1920×1080 (the vendored engine is
fixed at that size). Other styles reject film jobs at creation with an
honest message until their engine is ported and verified; some styles
also need user-supplied material (footage, data, generated imagery)
and must ask for it, never invent it.

## Guides live in the user's local library, never in VES

`DIRECTOR.md`, `TECHNIQUE.md` and each `STYLE.md` are CC BY-NC 4.0
with an extra permission to read/follow/adapt them to make your own
films. They must not be copied into VES. They live in the user's local
library copy (default `~/lemo-opuscar`, override `VES_LEMO_LIBRARY`),
downloaded once on explicit setup:

```bash
python scripts/lemo_library.py setup --yes   # explicit first-use download
python scripts/lemo_library.py status        # ready? guide paths?
```

Engine code is MIT and is vendored with credit (see
`engine/LEMO-OPUSCAR-MIT.txt`; Crayon World 3D by 2nd1st, in
Lemo-Opuscar by Lemomo (LemoLab)).

## Authoring contract

A film job parks in Waiting for AI agent with a brief pointing at the
guide paths. The agent writes, in the same project (never a -v2):

1. `authoring/TREATMENT.md` — structure, shot list per beat, camera
   grammar, how each beat visualizes its narration line.
2. `writing/script.json` — same script rules as fast mode, including
   the SEO `publish` block and word counts.
3. `scenes/film.js` — an ES module exporting:
   - `DUR`: total seconds (> 0)
   - `SCENES`: `[{beatId, start, end}]` covering every script beat in
     order
   - optional async `init()`
   - `frame(t)` (or `render(t)`), deterministic in `t` (the renderer flushes the raster and warms up two discarded frames before capture, in the same task as `frame(t)`; scene code must NOT add its own flush/warmup workaround): no
     `Date.now`, no unseeded `Math.random`, no state between frames

   Import the vendored engine by absolute path (`/vendor/gl.js`,
   `/vendor/crayon.js`, `/vendor/npr.js`, `/vendor/lib.js`, and
   `three` via the harness import map). The canvas is `#gl` at
   1920×1080. `engine/lemo/crayon-world/film-pilot/tides.js` is a
   worked example of the form, not content to copy.

Each scene shows what the narration says in its beat window. Reserve
the bottom strip for burned captions; no label plates. No network at
render time.

## Validation and style frames

`agent_authoring.py validate <job-id>` checks the library, treatment,
scene contract and beat coverage, then renders two style frames per
scene plus a repeated frame (hash must match: determinism), blocks and
reports any external request, enforces a per-frame timeout, and writes
`authoring/style-frames/` with a contact sheet the job card shows.
Look at the frames, correct the scenes, re-validate — that correction
round is part of the fidelity. Page errors bounce back to Waiting with
the exact error.

Job phases on the card: treatment → style-frames → scenes →
correction → render, derived from project files.

## Production

After resume, everything local: VoiceStudio narration (preflight
first), captions from the narration manifest (burned into the bottom
safe strip, selectable track, or none), frame-by-frame Chromium render
of the scene code, ffmpeg encode, QA, and exactly one MP4 renamed to
its SEO slug in `output/`. GPU/ANGLE behavior must be verified on the
user's Windows PC with a still before a long render; SwiftShader is a
fallback for style frames, not for movies.
