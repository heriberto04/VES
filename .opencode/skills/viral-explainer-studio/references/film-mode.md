# Film — the only production mode

Film is the only mode VES offers: the agent writes bespoke scene code
for this one movie, following the local style guide, over a
ported MIT style engine — how the official gallery films are made.
**97 verified engines and 3 illustrated styles**, in **vertical 9:16
(1080×1920) and horizontal 16:9 (1920×1080)**, any duration from
**10 seconds to 30 minutes** in either orientation, Spanish or
English. Intake never asks about mode (see `chat-first.md`): topic →
orientation → duration → style with photos → language → captions →
sound → characters if a story, one question at a time. Some styles
need user-supplied material (footage, data, imagery): ask in chat,
never invent it; keep producing other batch videos meanwhile.
**Style lock:** one slug per film, never a combination/blend;
"Line-Art Cutaway" is `hardcore-info` (assembled subject cut in A-A section on warm paper, layers opening along the A-A axis registered to the section, hatched cut faces),
while `teardown` is the exploded view (PBR parts physically separated on floating plates, dark studio) — never stage one
as the other. Correcting the style invalidates the old brief/
treatment/scenes (quarantined, re-authored in the new lock).
Portrait composition: subject large and centered upper-middle, stack
on the vertical axis, keep text inside the safe zone clear of Shorts/
Reels UI (top ~230px, bottom ~345px, right rail), captions in the
calibrated safe band, motion continuous with `cueAt` timing.

## Illustrated styles with local ComfyUI

For Manga Panels, Comic History Cartoon and Text Flash Cuts, check for supplied character art and tell the user which images the story needs. Write `authoring/image-plan.json` for missing art before validating. Use one entry per shot or cutout, with size matching the panel and subject. Example

```json
{"hero":{"prompt":"Ink portrait of a young astronomer with a red scarf, with no lettering","size":[768,1024],"seed":13}}
```

Validation runs the local `Text to Image.json` MOSS-Image workflow through `comfy-mcp` and caches PNGs in `assets/artwork.json`. Use `chromaKey: true` for isolated figures on solid green. Keep real historical maps and documentary evidence sourced. Use the same asset ID for the same character. Review every image before resuming. An existing supplied asset takes priority. Changing the prompt or seed regenerates that image only.

In `scenes/film.js`, import `createFilm` from `/vendor/film.js`, declare `DUR` and `SCENES` with the usual shot, subject, palette, timing and transition fields, and give each scene an `asset` ID. Finish with `export const {init, frame} = createFilm(SCENES)`. Use `layers` for paper figures, `title` for short typography and `focus` to set the focal point. The engine accepts `fit: "cover"` when deliberate cropping is required. Keep the original artwork inside the composition. Check the frames on both sides of each transition.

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

For Comedia de barrio, use the bundled `engine/lemo/barrio-sitcom/STYLE.md` and the local `/vendor/film.js` cast renderer. The workshop has both landscape and portrait backgrounds.

A film job gets an internal authoring brief pointing at the guide
paths, and the agent authors it immediately in the chat session — never
left silently waiting. The agent writes, in the same project (never a
-v2):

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
   `three` via the harness import map). Read the dimensions from
   `#gl` for the selected orientation. For model-based scenes, import
   `createFilm` from `/shared/webgl-film.js` and export
   `const { init, frame } = createFilm(SCENES)`.

Each scene shows what the narration says in its beat window, with
continuous motion across the whole beat: reveals/actions land on the
narration word that names them (word cues spread across the scene,
last reveal near 85%), idle/camera/flow motion never stops, and no
static stretch exceeds ~1.5 s. The only intentional hold is a
bounded `dramaticPause` on that SCENES entry, declared sparingly as
`{at, seconds, reason}` with `seconds` ≤ 6, covering the hold and
`at` + `seconds` fitting inside the scene; bare
`dramaticPause: true` only covers a whole-scene hold up to 6 s. A
pause that does not cover the measured static stretch does not
exempt the scene. Reserve the bottom strip for burned
captions; no label plates. No network at render time.

## Validation and style frames

`agent_authoring.py validate <job-id>` checks the library, treatment,
scene contract and beat coverage, then renders five style frames per
scene (at 15%, 40%, 65%, 90% and 98% of the scene, so a freeze after
90% is seen) plus a repeated frame
(hash must match: determinism), blocks and reports any external
request, enforces a per-frame timeout, and writes
`authoring/style-frames/` with a contact sheet (one row of five frames
per scene). Consecutive frames are diffed (mean luminance change on a
160x90 grayscale downscale; threshold 0.002 per quarter-beat interval,
scaled down proportionally for the shorter 90%→98% tail interval). A
scene stalls — and bounces back with the exact fix — when ≥2
consecutive intervals are sub-threshold, the last interval is
sub-threshold, or one sub-threshold run spans over ~1.5 s of the
scene, unless its SCENES entry declares a bounded `dramaticPause`
covering that static stretch. Pillow (PIL) is required for this
measurement and the contact sheet; without it validation bounces
with the install fix instead of passing motion unmeasured.
Per-scene motion metrics land in
`authoring/film-validation.json`. Look at the frames
yourself, correct the scenes, re-validate — that correction round is
part of the fidelity; show frames to the user in chat only if useful.
Page errors return to authoring with the exact error; fix them in the
same project and resume the same job.

Job phases (treatment → style-frames → scenes → correction → render,
derived from project files) are what `chat_queue.py status` reports and
what you summarize in chat when the user asks how it is going.

## Production

After resume, everything local: VoiceStudio narration (preflight
first), captions from the narration manifest (burned into the bottom
safe strip, selectable track, or none), frame-by-frame Chromium render
of the scene code, ffmpeg encode, QA, and exactly one MP4 renamed to
its SEO slug in `output/`. GPU/ANGLE behavior must be verified on the
user's Windows PC with a still before a long render; SwiftShader is a
fallback for style frames, not for movies.
