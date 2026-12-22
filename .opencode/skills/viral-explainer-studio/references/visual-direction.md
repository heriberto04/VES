# Visual Direction / Style
Choose style by subject, tone, audience, complexity, emotion, pacing, format.
Presets: Cinematic Motion Graphics, 2D Illustrated Explainer, Procedural 3D Educational, Editorial Collage, Cinematic Data Visualization, Minimalist Geometric, Character-Driven Storytelling, Technical Diagram Animation, Documentary-Inspired Graphics, Hybrid Cinematic Explainer.
Each scene maps narration meaning to: concept, visual metaphor, objects, motion, camera, composition, text, transition, audio cue. No random unrelated visuals. Keep style consistent; change only with narrative reason.

Follow `semantic-scene-planning.md` and record `visualContext` and a detailed `visualBrief` for every
scene. Plan the location, background, subject and action together from the
actual narration; a generic landscape behind a relevant icon is not enough.
Inspect the scene itself for mismatches with the spoken meaning. `produce.py`
checks that a context record, structured shot brief and exact script quote exist, and that key visual
plan fields agree with an existing timeline. These checks cannot determine
whether the authored scene is truthful or actually depicts its stated plan.

Build the scene as a staged composition, not a title plus a lone symbol. Plan
a focal object and meaningful secondary objects, foreground/midground/background,
contrast, highlights and shadows, and motion linked to the spoken idea. Vary
wide, close-up, cutaway, and process shots when they communicate different
beats. Preserve negative space for readability. Do not invent data, geographic
features or causal claims to make a frame look busy.

`engine/src/renderer/illustrations.js` supplies local Canvas primitives for
layered landscapes and the water-cycle test; editorial scenes may use
`graphic: "landscape"` only where an illustrative landscape fits the topic, or
`graphic: "water-cycle", illustrationDetail: "layered"` for the detailed
water-cycle phases. For an explicit flow diagram, `graphic: "flow"` with
`illustrationDetail: "layered"` adds shaded stages and depth without changing
their data or invented numbers. The older renderer remains available. These graphics are
schematic, not scientific measurements. Review representative full-resolution
frames and transitions in both intended aspect ratios; avoid asserting that
automatic region checks establish visual quality.

For `water-cycle`, `seed-starting`, `flow`, `chart`, and topic-authored
`vector-scene`, `composition.visualMode: "full-bleed"` fills the frame
with background scenery and reserves an orientation-specific focal region for
animated content, plus separate title and caption areas. This is not a
universal automatic art director: other graphic kinds are flagged as unsupported.
For other subjects, author meaningful vector layers using `vector-scenes.md`.
Inspect movement throughout each scene, not just the measured midpoint, to
check that focal objects remain visible and text remains legible.

Do not repeat the same mountains, colors, or objects for unrelated subjects.
Fill each scene with a relevant,
locally drawn setting and place its animated subject large enough to explain
the narration. Design separate portrait and landscape focal regions; never
rely on clipping to hide an object that has moved outside the safe area.
Reserve caption and title areas, maintain contrast against changing scenery,
and inspect transitions plus early, middle and late moments of each scene.
