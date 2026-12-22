# Scene Library

Reusable scene components live in `engine/src/renderer/scenes.js` and are selected by `engine/src/renderer/director.js` / `engine/src/director/visual_director.mjs`.

## Components
- `title` (`drawTitle`): cinematic hook/opening, orbit/emblem motif, kinetic headline/subtitle.
- `diagram` (`drawDiagram`): central concept + radial nodes/arrows + supporting notes; for abstract explanations.
- `cause-effect` (`drawCauseEffect`): stepped chain/cascade with animated connectors; for mechanisms/processes.
- `timeline` (`drawTimeline`): horizontal/vertical milestones with reveal; for history/progression.
- `chart` (`drawChart`): animated bars/data cards with labels/values; for stats/data storytelling.
- `comparison` (`drawComparison`): side-by-side (or stacked for vertical) before/after vs panels.
- `quote` (`drawQuote`): large typographic quote + byline.
- `map` (`drawMap`): stylized map grid/blobs + labeled points + animated route.
- `kinetic` (`drawKinetic`): big kinetic typography blocks for emphasis.
- `character` (`drawCharacter`): procedural character with gesture + info card for human/story moments.
- `reveal` (`drawReveal`): spotlight/reveal conclusion/payoff.
- `generic` (`drawScene`): fallback cards/layout when scene type is unknown.
- `illustration-plate` (editorial renderer): authored layered environments, reusable detailed assets, separate portrait placement, and object-specific animation. See [illustration plate contract](../references/illustration-plates.md).

## Input contract (scene JSON)
Common fields: `type`, `heading/title/subtitle`, `narration/caption`, `onScreenText[]`, `visualElements[]`, `durationSec`, `camera`, `transition`, `palette/style`.
Type-specific: `timeline[]`, `data[]` (`label`,`value`), `left/right` (`label`,`points[]`), `points[]` (`label`,`x`,`y`), `quote/byline`, `centerLabel`.

## Reuse rules
- No demo-topic hardcoding; visuals derive from scene fields.
- Unknown/missing type falls back to inference then generic diagram/cards.
- Works in 16:9 and 9:16 (layout adapts via `R.isVert()`).
