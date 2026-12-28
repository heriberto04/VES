# Visual Style System
Presets (original): Cinematic Motion Graphics; 2D Illustrated Explainer; Procedural 3D Educational; Editorial Collage; Cinematic Data Visualization; Minimalist Geometric; Character-Driven Storytelling; Technical Diagram Animation; Documentary-Inspired Graphics; Cinematic Explainer.
Each preset defines palette, typography, background, depth, camera, motion tempo, transitions, shape language, iconography, SFX/music mood, use/avoid cases. Output `style-config.json` with chosen preset + overrides.

## Style lock (one slug, never a combination)

Every video locks exactly **one** style slug (`styleLock` in intake
state, `direction/style-config.json`, job and authoring brief).
Combinations are rejected — no primary/secondary, no repeating
`--style`, no scene in a second style. "Line-Art Cutaway" is the
display name of `hardcore-info` (assembled subject cut in A-A section on warm paper, layers opening along the A-A axis registered to the section, hatched cut faces);
`teardown` is the exploded view (PBR parts physically separated on floating plates, dark studio). They are different compositions and
must never be blended or staged as each other. A style correction
invalidates the old brief/treatment/scenes (quarantined under
`authoring/invalidated/`) and re-authors in the new locked style.
Recommendations score all 100 catalog styles on topic, orientation,
duration and language, rotated by a per-session seed; "otras"/"more"
shows another set excluding the previous one.
