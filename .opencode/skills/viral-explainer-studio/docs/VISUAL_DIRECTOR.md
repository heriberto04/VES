# Visual Director

## Purpose
Convert script/story intent into executable, deterministic scene instructions for the renderer.

## Inputs
- Script (`writing/script.json`): sections, narration, visualDirection, purpose.
- Storyboard (`direction/storyboard.*.json`): scene-level visual plan.
- Style config (`direction/style-config.json`): palette/mood/preset.
- Narration manifest (optional): actual segment durations.

## Output
Timeline scene objects (`production/timeline.<format>.json`) containing:
- `type` + `visual.type` (resolved scene kind)
- `scenePlan` (renderer, sceneType, format, deterministic, timingSource)
- `camera` default (`slow-push`, `pan-right`, `drift`, etc.) when not specified
- `transition` default (`fade`, `slide`, `wipe`, `match`, `zoom`, `cut`)
- `animation` defaults
- `directorPlan` records important objects, pacing, motion rate and neighboring
  scene IDs; the renderer applies motion rate without changing narration timing.
- `durationSec/startSec` (from narration manifest when available)

## Decision logic (rule-based, local)
1. Use explicit `scene.visual.type` / `scene.type` when provided.
2. Otherwise infer from structured fields and text cues (timeline/compare/data/map/cause-effect/character/title/kinetic).
3. Map type to renderer component and safe cinematic defaults.
4. Preserve explicit author choices (camera/transition/on-screen text) when already set.

## APIs
- Python: `scripts/build_timeline.py` (authoritative for project timelines).
- JS module: `engine/src/director/visual_director.mjs` (`inferSceneType`, `resolveScene`, `planScenesFromScript`).
- Browser runtime mirror: `engine/src/renderer/director.js` (used by template).

## Notes
- Deterministic planning is the default. `--director auto` can use a configured
  loopback-only `VES_LOCAL_LLM_URL` and `VES_LOCAL_LLM_MODEL`, with deterministic
  fallback. A mock local HTTP endpoint has been tested; an actual model request
  has not been verified. Automatic scenes still require editorial review.
