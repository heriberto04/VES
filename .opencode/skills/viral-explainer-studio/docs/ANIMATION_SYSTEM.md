# Animation System

## Implemented systems (real, used by renderer)

### Camera (`engine/src/renderer/template.html`, `engine/src/animation/camera.mjs`)
- Deterministic camera plans per scene: `slow-push`/zoom, pull-back, pan-left/right, tilt, orbit, drift, locked.
- Applied as canvas transform per frame (`translate/scale/rotate`) so every frame is time-based and independent.

### Transitions (`engine/src/renderer/template.html`, `engine/src/animation/transitions.mjs`)
- Fade, slide/wipe/push (directional offset), zoom, match, cut, glitch (bounded offset/flash).
- Transition envelope computed from local scene time and duration (in/out easing).

### Depth / parallax / atmosphere (`engine/src/renderer/components.js`)
- Layered gradient background, radial glow, star/dust parallax layers, haze bands, subtle grid.
- Vignette + frame accents for cinematic finish.

### Procedural particles/environment (`engine/src/renderer/components.js`, `engine/src/animation/particles.mjs`)
- Deterministic particle field (hash/noise-driven), configurable count/speed/alpha/dir/size.
- Used by scenes/background to add motion without external assets.

### Kinetic typography (`engine/src/renderer/components.js`)
- Modes: fade-up, word-pop (spring scale), type-on.
- Line wrapping, max-lines clamp, configurable size/weight/color.

### Procedural shapes/diagrams/characters (`engine/src/renderer/scenes.js`)
- Reusable primitives: nodes/arrows/cards/labels/timeline markers/routes/bars.
- Procedural character (simple rig-like body parts with idle/gesture motion) for character scenes.

### Scene rendering
- `drawTitle`, `drawDiagram`, `drawCauseEffect`, `drawTimeline`, `drawChart`, `drawComparison`, `drawQuote`, `drawMap`, `drawKinetic`, `drawCharacter`, `drawReveal`, `drawGeneric`.
- All draw from scene data (`narration`, `visualElements`, `onScreenText`, `timeline`, `data`, `points`, `left/right`, etc.).

### Audio-sync / timing
- Scene durations come from narration manifest segment durations when available (`build_timeline.py`), so visual scene timing matches narration.
- Subtitles are generated from actual manifest segment durations (`sync_subtitles.py`) for preview-friendly sync.

## Determinism
- No random per-render state; motion uses scene time (`t`) + deterministic hash/noise.
- Frame N can be rendered without rendering frame N-1.
