# User guide

For each new production, ask whether the user wants a vertical YouTube Short
(1080×1920) or a horizontal long-form video (1920×1080), unless they already
specified it. Choose before scripting and storyboarding; adapt both separately
if both formats are requested.

Run from the workspace root. Put an original spoken script in
`projects/NAME/writing/script.json` under `narration` and a format-specific
storyboard in `direction/storyboard.long.json` or `direction/storyboard.short.json`.
The Short needs its own adapted script and storyboard. Create separate projects
for separate narrations.

For a new project with a script, `python "$s/produce.py" --project projects/NAME
--format long-form --quality production --burn-subtitles` runs the local stages,
reuses validated existing work, and refuses to overwrite conflicting partial
outputs. Set `$s` as below first. It exits nonzero while QA review is unresolved.

```powershell
$s = ".opencode/skills/viral-explainer-studio/scripts"
python "$s/create_project.py" --name "NAME" --topic "Topic" --format long-form
# Add script.json before continuing; skip storyboard generation if authored.
python "$s/storyboard_from_script.py" --project projects/NAME --format long-form
python "$s/generate_narration.py" --project projects/NAME
python "$s/build_timeline.py" --project projects/NAME --format long-form --director deterministic
python "$s/sync_subtitles.py" --project projects/NAME --format long-form
python "$s/render_video.py" --project projects/NAME --format long-form --quality production
python "$s/quality_check.py" --project projects/NAME --format long-form --quality production
```
The storyboard command is optional when an authored storyboard already exists.
It never overwrites one and marks automatically planned scenes for editorial
review. Shorts require a separately adapted script marked `"format":"short-form"`.

Start the local VoiceStudio backend (port 3900 by default) and set `VES_VOICE_NAME`
to the exact name of an installed English profile. Rendering defaults to JPEG pipe and libx264; pass `--capture
png` for the fallback, or `--encoder h264_nvenc` to probe and use NVENC with
CPU fallback. `VES_USE_NVENC=1` opts the auto encoder into the same probe.
`python "$s/encoder.py" --format long-form` tries a real encode and reports a
profile recommendation. `--profile balanced` keeps the default quantizer and
preset; `quality` raises encoding fidelity and retains full effects; `fast`
uses a faster preset and reduces secondary effects in the solar components.
Canvas JPEG capture is the default; `render_video.py --jpeg-source screenshot`
retains the original capture path for comparisons. Encode pipeline wall time
overlaps rendering and transfer, so it should not be added to those totals.
If NVENC fails during a normal render, the entire render retries on CPU.
Diagnostic renders using `--save-jpeg-stream` do not retry, to avoid
overwriting or confusing the captured reference stream.
The renderer overwrites its standard output files: use a new project or back
up outputs before rerunning. Narration generation refuses to overwrite
existing standard narration files. PNG frames are kept only
with `--keep-frames`, in a new per-run directory.
`--scene ID` writes a separate scene-named clip and report and offsets narration
to that scene; it does not replace or automatically reassemble the full video.

Director mode `auto` uses `VES_LOCAL_LLM_URL` and `VES_LOCAL_LLM_MODEL` if
configured; only loopback URLs are accepted. An unavailable or invalid model
response falls back to deterministic planning. No local model endpoint was
verified in this audit.

Subtitles are separate SRT/VTT sidecars and, when present, are also embedded as
a selectable MP4 subtitle track. Use `--burn-subtitles` to also draw them in
conservative screen-safe margins; player positioning of selectable text varies.
Burned captions use a bundled local font matched to the video style (serif for
documentary looks, pixel for retro games, marker for sketch styles, and so
on). `--caption-font auto` (the default in `produce.py` and `render_video.py`,
and the dashboard's Caption font picker) follows each scene's style; pass a
font id such as `typewriter` or `elegant-script` to override. The catalog and
per-style mapping live in `templates/caption-fonts.json`; fonts and licenses
are under `assets/fonts/` (see `FONTS.md` there). No web font is ever loaded.
Default timing is an estimate within each measured narration segment, not
word alignment. Use `sync_subtitles.py --output-dir PATH` to avoid overwriting
existing sidecars. The render timeline may also use word-proportional estimated
scene boundaries; inspect alignment before publication.

If faster-whisper and a model are already installed locally, run
`align_narration.py --project projects/NAME --model-path LOCAL_MODEL_DIRECTORY
--output projects/NAME/production/alignment.json` in that Python environment.
It never downloads a model. Pass `--alignment-json` to `build_timeline.py`,
and pass `--method local-alignment --alignment-json` to `sync_subtitles.py`.
These speech-recognition timestamps remain estimates; mismatched words are
interpolated and marked in the alignment file.
`build_timeline.py --max-scene-seconds 18 --alignment-json ...` can split
long scenes into visual fallbacks. These are marked `needsEditorialReview`;
they do not replace bespoke visual direction.

For geographic scenes, provide marker coordinates explicitly, for example
`"points":[{"label":"A","lon":-74,"lat":40},{"label":"B","lon":2,"lat":49}]`
and `"routes":[{"from":"A","to":"B"}]`. Country names or ISO codes can be
listed in `highlightCountries`. Unlocated labels are not geocoded.

QA scans the complete video and records `passed: false` for unverified
high-severity checks. A report alone does not establish subtitle safe areas,
actual spoken-word alignment, factual accuracy, or visual storytelling quality.
Inspect and correct these separately. `--report PATH` preserves older reports.
The current system does not automatically complete those reviews.
