# Quality Control
Automated checks: ffprobe metadata (resolution/fps/duration/codec), black/freeze/silence detection, subtitle coverage/timing, narration manifest voice/language, scene/timeline schema, file existence. Produce quality-report.json with pass/fail/warn, severity, evidence, fix. Bounded correction loop (max passes from config). Never declare complete on critical fails.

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
