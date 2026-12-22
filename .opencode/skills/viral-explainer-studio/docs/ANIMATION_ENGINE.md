# Animation Engine Architecture

## Overview
The engine renders explainer scenes deterministically from a timeline JSON. Python (`scripts/render_video.py`) drives Playwright headlessly, captures one PNG frame per timestep, then assembles audio/video with FFmpeg.

## Runtime flow
1. `build_timeline.py` reads storyboard + narration manifest and emits `production/timeline.<format>.json` (scene durations, camera/transition defaults, scenePlan metadata).
2. `render_video.py` loads `engine/src/renderer/template.html`, inlines local renderer scripts (`engine.js`, `components.js`, `scenes.js`, `director.js`), and exposes `window.__renderFrame(timeSec)`.
3. For each scene/frame, Python sets `window.__SCENE__` and calls `__renderFrame(t)` (deterministic; no dependence on previous frame).
4. FFmpeg encodes frames (NVENC when available for production, libx264 fallback) and muxes narration audio.

## Renderer modules (`engine/src/renderer/`)
- `engine.js` - math/utilities (clamp/lerp/easing/spring/hash/noise), text wrapping, rounded rect helpers.
- `components.js` - shared visual primitives: background/parallax layers, particles, vignette/frame, caption/heading, kinetic text, bullets/labels.
- `director.js` - browser-side scene type inference + defaults (renderer/camera/transition). Maps scene type to draw function.
- `scenes.js` - reusable scene renderers (title, diagram, chart, timeline, comparison, cause-effect, quote, map, kinetic, character, reveal, generic).
- `template.html` - deterministic frame entrypoint; applies camera transform, transition envelope, scene render, overlays.

## Python-side director/planning (`engine/src/director/visual_director.mjs`, `scripts/build_timeline.py`)
- Infers scene type from explicit type or narration/visual cues.
- Produces executable scene instructions: type, renderer, camera, transition, animation defaults, on-screen text fallback, timing source.
- `planScenesFromScript()` can generate a starter storyboard scene plan from script sections (used as planning aid; existing storyboard files remain authoritative when present).

## Determinism / performance
- All visuals are procedural (Canvas/SVG-style drawing in Canvas API; no external assets required).
- Frame rendering is based only on scene config + local time `t`.
- Existing Playwright + FFmpeg workflow preserved.
- Production/preview presets and encoder selection handled in `render_video.py`.
