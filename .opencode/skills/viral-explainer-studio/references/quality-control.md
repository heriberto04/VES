# Quality Control
Automated checks: ffprobe metadata (resolution/fps/duration/codec), black/freeze/silence detection (freeze: warn over 1.5 s static, production fail over 2.5 s, segments mapped to timeline scenes in the report's `motion` block; a freeze segment is exempt only when a bounded declared `dramaticPause` covers it — declared `seconds` covering the segment inside its scene (authoring caps `seconds` at 6, fitting inside the scene, and bare `true` at a whole-scene hold up to 6 s)), subtitle coverage/timing, narration manifest voice/language, scene/timeline schema, file existence. Produce quality-report.json with pass/fail/warn, severity, evidence, fix. Bounded correction loop (max passes from config). Never declare complete on critical fails.

Semantic-components check (before render, in job validation): every real
part named in a beat's narration, English or Spanish, must be drawn and
labelled in `styleScene.components[]` (`{id, label, kind, x, y, scale,
layer, highlight}`; see references/semantic-scene-planning.md). Missing or
malformed components, generic symbol kinds, and a central generic symbol
standing in for undrawn parts block validation; a generic central symbol
beside valid components warns. In frame review, confirm each labelled part
is actually visible and readable — the structural check cannot see the
render.

Use `scripts/visual_review.py --project <path> --format <format>` after the
render. It collects encoded frames at 15%, 50%, and 85% of each scene, compares
sampled pixel change, and flags repeated visual structures and sampled caption
intersections when the renderer measured those bounds. Compare the rendered
frame against the associated narration in `scorecard.json`. Repetition is a
review prompt: it can be appropriate for a continuing explanation.

Review scene boundaries separately with `scripts/inspect_transitions.py`.
It samples rendered frame positions on both sides of the boundary.
Populate the scorecard with evidence and distinguish frame inspection, motion
playback, and listening. A media decode, speech-recognition match, or clean
contact sheet does not by itself verify motion or caption synchronization.

The encoded review also emits `similarity.json`: construction fingerprints
ignore title and palette changes on illustration plates; the image measure
compares luminance and edge crops of the protected visual region at three
times. Check the nearest matches and longest adjacent run by eye. Neither
measure proves narrative relevance or semantic diversity.

`scripts/playback_check.py --video <final.mp4> --output <report.json>` checks
playback at five points. Add `--continuous` to play through to the end at
normal speed and record stalls, dropped frames and decoded audio. The report
is tied to the MP4 by SHA-256. Use `verify_narration_export.py --master
<narration-master.wav> --video <final.mp4> --output <report.json>` to check
decoded narration correspondence and delay at five points. Neither check
substitutes for watching motion or listening against captions.

Use `diagnose_subtitle_sync.py` with a local word alignment to locate
caption timing disagreements. `create_sync_review_pack.py` produces
listening clips for the flagged cues. After a timing correction, rerender
burned captions while reusing the verified narration master, then diagnose
and review the new export. Report timing estimates as estimates.

Continuous-motion check (before render, in job validation): authored
`cueAt` values (0-1 of the beat, on components and model elements,
tied to the narration word that names each thing) are normalized and
missing cues derived from the narration; three or more cues all in
the first 20% of a beat block validation, missing/late cues warn, and
a bounded declared `dramaticPause` covering the hold is the only
static escape. Film validation diffs five style frames per scene
(15/40/65/90/98%) and bounces a stalled scene (≥2 consecutive
sub-threshold intervals, a sub-threshold last interval, or a static
run over ~1.5 s) unless that pause covers it. Pillow (PIL) is
required for the Film frame diff; without it validation bounces
rather than passing motion unmeasured. See
references/animation-techniques.md.

Style-fidelity check (brief + QA): every Film style has an authored row
in `docs/style-fidelity-matrix.md` (material, composition, camera,
motion, typography, colour, do-not, components, transition; generated
from `scripts/style_fidelity.py`, original VES rules — no upstream
STYLE.md text). Briefs validated with a style
(`scene_briefs.validate_brief(..., style=..., subject=..., palette=...,
transition=...)`) and QA (`style.fidelity` check in quality_check.py,
from the authored storyboard/script scenes) bounce on style mixing
(foreign signature material, wrong declared style, foreign transition),
palette/frame saturation over the style cap, a missing transition into
the next scene (final scene exempt), and an absent subject (none
declared, or declared but nowhere in brief/components/model). Legacy
projects whose scenes declare no fidelity metadata warn in QA instead
of failing blind. Manual check:
`python scripts/style_fidelity.py --style lemo:<slug> --brief scene.json`
(or `--scenes`, `--frame` for sampled-frame saturation).
