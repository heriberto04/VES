# Editorial composition experiment

The Canvas renderer supports an **opt-in** `composition: {"engine":
"editorial-v1"}` scene property. Existing scenes keep the legacy path.
The editorial path measures headline, eyebrow and supporting text in Canvas,
reserves primary regions, and reports out-of-bounds regions, region
collisions, text overflow, approximate palette contrast, and some malformed
graphic inputs. It supports the `orbit`, `chart`, `flow`, `map`, `character`,
`word`, `landscape` and `water-cycle` graphic values. Use explicit `data` for charts and `visualElements`
for flows; examples are in `scripts/render_editorial_showcase.py`.

`composition.visualMode: "full-bleed"` supports `water-cycle`, `seed-starting`,
`flow`, `chart`, and author-defined `vector-scene` graphics. The background covers the whole frame;
the reported visual region is the protected focal-object area, not the
full-frame background. The renderer flags unsupported full-bleed graphics
instead of silently treating a bounded graphic as full-frame. For other topics,
create an appropriate local full-frame renderer; do not reuse water scenery
when it misrepresents the subject. See `references/vector-scenes.md` for
topic-independent local vector composition. `illustrationDetail: "layered"` is available
for water-cycle scenes and opt-in flow diagrams. Review sampled frames across
time, not just region geometry.

Burned captions use outlined, shadowed text without an opaque box. Ask for
`--subtitle-mode burned`, `selectable`, or `none` before a new production unless
already specified. `none` omits the selectable video track as well as burned
captions; subtitle sidecars can still be retained.

Render reports contain one primary-region diagnostic at each scene midpoint.
The quality checker accepts this evidence only if the report covers the complete
timeline and the video SHA-256 matches. Legacy scenes are marked unmanaged.
Passing these checks does **not** establish typography readability on a device,
the safety of every graphic label, moving objects, actual subtitle bounds,
factual correctness, narration alignment, or editorial quality. Visual and
audio reviews remain required; diagnostics do not repair invalid scenes.
The sampled subtitle region assumes the current caption renderer's typical
up-to-three-line geometry, not arbitrary captions or player overlays.

`scripts/render_editorial_showcase.py --output <new-directory>` makes 36
production-resolution stills and contact sheets. The showcase uses illustrative
data, not factual research. It is not a video, a motion test, or production
acceptance. The presets now have different region arrangements, type families,
backgrounds and component treatments, but still share graphics and the Canvas
composition engine. Manually inspect the examples: differences between
directions do not establish production quality or a fully developed scene
library. The `composition.variant` property selects supported variations.
An explicit scene palette takes precedence; `composition.usePresetPalette:
false` opts out of the editorial preset palettes.

For phrase-sized synthesis, `generate_narration.py --segment-lines` uses each
nonempty text line as a separate VoiceStudio request. The subtitle method
`segment-audio-bounds` checks each segment and declared digital-silence gap
against the PCM master byte for byte, and creates one cue per entire segment.
It does not infer words within a segment and requires listening review.
`diagnose_subtitle_sync.py` records actual WAV duration, audio hash, signal
levels and optional recognizer disagreements, but cannot approve timing.
