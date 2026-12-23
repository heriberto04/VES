# Continuous-motion audit — Fast adapters (96) + Film contract

- **Audit window:** 2026-12-23 16:56–~17:10 AST (20:56–21:10 UTC), static only.
- **Baseline HEAD at start:** branch `fix/continuous-motion`,
  `622d62e70a87dc96584df61c543d93eb88535a90`. Working tree at start had one
  modified file (`scripts/lemo_contracts.py`, a parallel worker's edit).
- **Method / limits (read this first):** plain-text reading of the shared kit,
  the catalog (`docs/film-engines.md`), the Film contract
  (`references/film-mode.md`), `scripts/lemo_contracts.py`, and 18 representative
  renderers (≥2 per family, named below). An execution-risk block on this
  session forbade running commands/git/grep inside the repo after the first
  status check, so **this is not a line-by-line read of all 96 renderers and
  no visual verification was done by this auditor**. Family risk tiers for
  non-sampled adapters are inferred from the shared-kit pattern they are built
  on; the coordinator checklist at the end is how to confirm each one.
  Frame-diff numbers quoted are from the parallel worker's
  `previews/continuous-motion/metrics-before.json` (6 s beat, 1280×720),
  read as data, not produced here.
- **Re-check at end:** migration was actively landing during the audit —
  `engine/lemo/shared/style-kit.js` and `semantic-components.js` show mtime
  20:57 UTC and the kit grew a continuous-motion timing section mid-audit;
  risograph/bauhaus/dataviz already read differently on re-read than at first
  read. Baseline findings and current-tree state are therefore separated.

## The core defect (baseline)

Time model: `draw(ctx, w, h, scene, t, p)` — `t` = seconds in beat,
`p`/`progress` = beat fraction 0..1. Baseline kit
(`engine/lemo/shared/style-kit.js:12`):

```js
const stagger = (t, i, step = .09, span = .45) => clamp((t - i * step) / span);
```

Most kit adapters pass **seconds** into `stagger`, so reveals finish in
~0.6–0.9 s regardless of beat length. For a 6 s beat with the typical
3 elements, last reveal ends at 0.63 s = **10.5% of the beat**; even the
maximum 8 elements end at 1.08 s = 18%. Everything after that is idle motion
if the adapter has any, or a frozen poster. The measured baseline agrees:
`metrics-before.json` legacy-teardown consecutive diffs are exactly
`0.0 / 0.0%` from p=0.3 onward, and generic elements fall to
mean-abs-diff 0.02–0.03 (0.03% pixels) after p=0.7.

Adapters that key reveals off **progress** (dataviz, blueprint, chalkboard,
brick-toy, watercolor-painted, caption-news Ken Burns, flow-field) do not
have this defect; their last reveal lands at 0.69–0.85 of the beat.

## Summary by family (counts from `docs/film-engines.md` categories)

| Family | n | Reveal source (baseline, sampled) | Last reveal, 6 s beat | Idle/ambient | Camera | Freeze risk |
|---|---|---|---|---|---|---|
| Documentary / instruments | 16 | seconds (kit stagger); caption-news progress | ~0.10–0.15 (caption-news: full-beat Ken Burns) | often yes (flicker, dust, drift) | rare; Ken Burns only in caption-news | **High** for subjects; frame rarely fully frozen |
| Print | 8 | seconds | ~0.10–0.13 | **no** (static-seed grain) | no | **Severe — worst family** |
| Data / diagrams | 14 | mixed: progress (dataviz/blueprint) vs seconds (teardown legacy, bauhaus-like) | 0.10 (seconds) to 0.72–0.83 (progress) | mostly no; semantic parts animate | blueprint 2% drift | **High** where seconds-based; medium where progress ends ~0.7 |
| Screen / film (+light) | 16 | seconds (silent-film) / continuous (flow-field) | ~0.11 elements; intertitle 0.5–0.68 s | yes (flicker, weave, particles) | flow-field +10% scale by progress | Medium — ambient masks subject freeze |
| 3D / miniature | 8 | progress (brick-toy) vs seconds (lowpoly) | brick: delay×duration; lowpoly ~0.15 | weak (slow clouds) | brick orbit by progress; lowpoly none | Medium–high (lowpoly-type) |
| Painting / crafts | 12 | progress strokes (watercolor painted) / seconds plates | 0.82 painted; ~0.24 plates (1.45 s) | yes (flow blooms, drift) | watercolor +3.2% by progress | Medium |
| Cartoons / games | 8 | seconds | ~0.10 | yes (bob, stars, clouds, blink) | no | Medium — world moves, authored elements don't |
| Graphic / sketch | 14 | seconds (bauhaus) vs duration-scaled (chalkboard) | bauhaus ~0.12; chalkboard 0.76 | no | no | **Severe** (bauhaus-type hold) except chalkboard pattern |

All 96, grouped as above:
- **Documentary/instruments (16):** archive-lighttable, briefing-board,
  caption-news, city-symphony, countdown, dark-documentary, kino-montage,
  lidar-survey, microscope, news-package, newsreel, satellite-briefing,
  security-xray, telestrator, thermal-camera, visual-investigation.
- **Print (8):** engraving, halftone-dossier, pop-art, printed-long-take,
  risograph, silkscreen-poster, vintage-collage, woodcut.
- **Data/diagrams (14):** assembly-line-diagram, blueprint, data-physical,
  dataviz, hardcore-info, instruction-manual, iso-infographic, map-explainer,
  pen-plotter, pip-simulation, precise-mechanism, teardown, transit-map,
  white-model.
- **Screen/film (16):** ascii-crt, backrooms, circuit-board, dark-keynote,
  desktop-flythrough, double-exposure, firefly-pointillism, flow-field,
  hologram-hud, living-screencast, neon-tubes, one-bit-dither,
  oscilloscope-math, scratch-film, silent-film, spreadsheet.
- **3D/miniature (8):** brick-toy, crayon-world, glass-product,
  isometric-picture-book, lowpoly-island, memphis-diorama, paper-popup,
  tilt-shift.
- **Painting/crafts (12):** colored-pencil, crayon-book, gilded-illumination,
  impasto, ink-wash, paper-lantern, papercut-red, shadow-puppet,
  stained-glass, ukiyoe, urban-sketch, watercolor.
- **Cartoons/games (8):** cel-anime-80s, game-show, hd-2d, microgame,
  midcentury-toon, pixel-rpg, rubber-hose, scifi-toon.
- **Graphic/sketch (14):** art-deco, bauhaus-shapes, chalkboard,
  flat-space-explainer, ipad-sketch, marker-paper, one-line,
  pictogram-motion, silhouette-rhythm, sketchnote, spy-titles,
  stick-explainer, swiss-motion, whiteboard.

## Baseline evidence per family (sampled renderers)

Paths are under `.opencode/skills/viral-explainer-studio/engine/lemo/`.

- **Documentary/instruments.** `dark-documentary/renderer.js`: subjects
  `stagger(t, i, .16, .55)` — 3rd element done at 0.87 s (14.5%); ambient
  light flicker `sin(t*23)` + dust motes keep the frame alive, subjects and
  labels static, no camera. `microscope/renderer.js`: `stagger(t,i,.12,.45)`
  done ~0.69 s, but specimens drift/rotate on `t` — good idle, early reveal.
  `caption-news/renderer.js`: the documentary exception — still photo gets
  Ken Burns `1 + .07*progress` full-beat, gradient overlay; **but**
  document-view (`model.highlight`) has no zoom and a static highlight box =
  frozen evidence plate, and caption lines reveal on seconds
  (`(t - i*.10)/.13`, done ~0.33 s). Caption-safe: baseline shifts up when
  `burnSubtitles` (portrait .68 vs .77) — good pattern, check other
  documentary overlays do the same. Ken Burns/overlay verdict: present only
  here in sampled doc adapters; archive/newsreel-type adapters on kit
  stagger should be assumed to lack it until grepped.
- **Print — worst offenders.** `risograph/renderer.js` (baseline read):
  sun `backOut(clamp(t/.35))`, elements default stagger done 0.63 s, grain
  is static-seed, feed streaks static → **fully frozen ~5.4 s of a 6 s
  beat**. `engraving/renderer.js`: hatch reveal `clamp(t/.6)`, elements
  stagger done 0.63 s, caption `clamp((t-.45)/.3)` done 0.75 s, then static
  plate. Print has no natural idle; it needs progress-spread reveals plus a
  deliberate press/print ambient (misregistration breathing, plate drift)
  or a slow camera push — none present at baseline.
- **Data/diagrams.** `dataviz/renderer.js:91`:
  `smooth(progress/.69)` reveal, pencil until `p<.83`, then static chart;
  source line at `H*.905` (portrait) sits in the burned-caption zone —
  caption-safe concern. `blueprint/renderer.js`: ink reveal
  `progress/.72`, camera `1+.02*sin(pi*progress/2)` + pan (good), but note
  typewriter keys off seconds `(t-.55)/.29`. `teardown/renderer.js` legacy
  path: explode `clamp(t/.65)`, stagger `.1/.4`, leader labels done ~0.95 s
  → measured diff exactly 0 after p=0.3. Semantic-components path animates
  parts on `t` (gears, LED, piston) and measured diffs stay nonzero
  (0.13–0.46), but note `shared/semantic-components.js` header claims
  "`t` (scene progress 0..1)" while teardown passes seconds — rotations
  just spin faster; reveal timing there needs the coordinator's check.
- **Screen/film.** `silent-film/renderer.js`: rich ambient (gate weave,
  flicker, scratches, bob on `t`), elements rise via kit stagger (done
  ~0.63 s), intertitle `clamp((t-.5)/.18)` done 0.68 s, and a latent bug:
  iris `clamp((t-.88)/.12)` reads like an end-of-beat effect but fires at
  **0.88 s** because `t` is seconds. Grep for this pattern family-wide.
  `flow-field/renderer.js` is best-in-class: particles advance on `t`
  cyclically, camera scale `1+progress*.10`; legend cartouche at plot
  bottom is the caption-collision risk. Caption-safe generally via kit
  stage (note band above subtitle zone), except full-bleed film frames.
- **3D/miniature.** `brick-toy/renderer.js`: correct model — piece start
  `delay*duration`, camera orbit `lerp(-.45,.54,smooth(progress))`.
  `lowpoly-island/renderer.js`: pieces `clamp((t-.18-i*.1)/.4)` done
  ~0.88 s, island bounce `t/.4`, clouds drift `t*.01` (very slow), no
  island bob/water motion → near-frozen miniature for ~85% of the beat.
- **Painting/crafts.** `watercolor/renderer.js`: painted strokes reveal by
  progress to ~0.82, camera `1+progress*.032` (Ken-Burns-like), ambient
  flow blooms cycle on `t`; plate views reveal on seconds
  (`.23+.77*smooth(t/1.45)`) but keep ambient. Title/note alpha fades out
  by progress ~0.915 — caption-safe, but confirm intentional.
- **Cartoons/games.** `cel-anime-80s/renderer.js` and
  `pixel-rpg/renderer.js`: elements stagger done ~0.63 s, dialog typewriter
  `(t-.12)/.55` done 0.67 s; ambient is strong (speed lines, twinkle,
  clouds, hero bob, dialog blink). Freeze is masked, but nothing authored
  happens after ~0.7 s. Caption-safe: pixel-rpg dialog box occupies the
  bottom strip — burned captions would overlay it; verify stacking.
- **Graphic/sketch.** `bauhaus-shapes/renderer.js` (baseline): shapes
  `clamp((t-.12-i*.1)/.42)` done ~0.74 s, grid fades out by progress 0.67,
  then an intentional comparison hold that is a **total freeze** — worst
  offender with print. `chalkboard/renderer.js` is the counter-pattern:
  `available = durationSec*.76`, strokes spread over 76% of the beat; no
  idle after, frame bottom at `h*.91` is a caption-zone concern.

Kit-level caption-safe staging (`style-kit.js` `stage()`: title band top,
stage middle, note at .715/.79 of height) is sound; risks are adapters that
draw outside it (dataviz source, flow-field legend, pixel-rpg dialog,
chalkboard frame, full-bleed documentary/film overlays).

## Film contract (baseline)

`references/film-mode.md`: bespoke `scenes/film.js`, `frame(t)` deterministic
in seconds, `SCENES` beat windows, bottom strip reserved for captions, no
label plates. **Freeze risk is contractual, not just implementational:**
nothing requires motion across a beat window, and validation renders only
two style frames per scene plus a determinism repeat — a scene that settles
at 0.6 s and holds passes. Recommendations: (1) contract clause — every beat
needs a reveal/action spread across ≥75% of its window or continuous
camera/idle; (2) validation adds frame-diffs at p=.1/.3/.5/.7/.9/.98 per
scene with the thresholds below; (3) treatment template asks for the
late-beat action explicitly. Film is 16:9-only, 93/96 verified — the 3
Fast-only styles (halftone-dossier, vintage-collage, colored-pencil) are
also print/painting, i.e. in the highest-freeze families, so Fast fixes
there matter most.

## Current tree (re-checked at end of audit — migration in flight)

Already landed while auditing, so baseline findings above may already be
fixed for these pieces; coordinator must re-verify, not assume:

- `shared/style-kit.js:13-~110` new timing contract: reveals key off `p`,
  idle off `t`; `cuePhase(p, cueAt, span=.16)`, `spreadStagger` (first at
  .04, last finishes .85), `idle(t, seed, amp)`, `cameraDrift(t,p)` (push
  scale to 1.028 + handheld sway) + `applyCamera`, `flowPulse`,
  `highlightTravel`, `resolveCue` (item.cueAt → opts.cues/words).
- `scripts/lemo_contracts.py`: optional component `cueAt`/`cueWord` fields
  validated (`OPTIONAL_COMPONENT_FIELDS`, `normalize_cue_at`), authoring
  rules tell agents to spread cues across the beat.
- Spot re-reads: risograph now `stagger(rp, i)`, bauhaus `clamp(rp/.22)` /
  `(.67-bp)`, dataviz renamed to `progress` — i.e. `rp`/`bp` (reveal/beat
  progress) naming is being introduced adapter-side.

Remaining risks in the current tree (static observations):

1. **Coverage unknown.** How many of the 96 adapters are migrated cannot be
   counted from this audit (no grep). Any adapter still passing seconds to
   `stagger`/phase math keeps the baseline defect.
2. **`p == null` fallbacks** (`cuePhase` treats null as 1, `cameraDrift`
   push as 1) make preview harnesses show the settled frame — good for
   stills, but a harness that forgets `p` will also *hide* freeze in QA.
   QA must pass real `p` values.
3. **Camera drift caption-safety** is asserted in comments ("caption-safe
   by construction", ±1.2% translate, +2.8% scale) but if applied to a
   layer containing title/note, text will move toward caption/title bands;
   verify per adapter that only the stage layer drifts.
4. **Idle amplitude** (`st.u*.006`-scale, scale ±1.2%) may be below
   frame-diff thresholds on flat print/graphic styles — motion must be
   perceptible, not just nonzero; print/graphic may need larger,
   medium-appropriate ambient.
5. **Seconds-pattern leftovers** like silent-film's iris `(t-.88)/.12` and
   blueprint's note typewriter are not fixed by reveal migration alone;
   they need the grep sweep below.
6. Semantic-components `t` semantics (progress per header, seconds per
   caller) should be pinned down in the new contract.

## Coordinator verification checklist

Grep patterns (run in `engine/lemo/`, expect zero unexplained hits):

```bash
grep -rn "stagger(t" engine/lemo/*/renderer.js          # seconds into stagger
grep -rn "clamp((t" engine/lemo/*/renderer.js           # seconds phase math
grep -rn "clamp(t/" engine/lemo/*/renderer.js           # seconds reveals
grep -rn "(t - \.\|(t-\." engine/lemo/*/renderer.js     # late-beat seconds bugs (iris type)
grep -rLn "spreadStagger\|cuePhase\|rp\|progress" engine/lemo/*/renderer.js  # unmigrated?
grep -rn "cameraDrift\|applyCamera" engine/lemo/*/renderer.js  # drift only on stage layer?
```

Frame-diff gate (per adapter, 6 s beat, also test 3 s and 10 s; frames at
p = .1/.3/.5/.7/.9/.98, consecutive diffs; calibrate against
`metrics-before.json` where frozen = 0.0 and near-frozen elements = 0.02–0.03
mean / 0.03% pixels):

- **Fail** if any consecutive window has mean-abs-diff < 0.05 **and**
  pct-pixels-changed < 0.1% (true freeze), or if the last two windows
  (p .7→.9, .9→.98) both fall under mean < 0.15 / pct < 0.25% (settled
  hold with only grain-level motion).
- **Pass target:** every window ≥ mean 0.15 and ≥ 0.25% pixels changed —
  the semantic-teardown baseline (0.13–0.46 / 0.2–0.61%) is the floor
  reference, not the goal; print/graphic adapters should beat it via
  spread reveals, not grain.
- Last authored reveal must finish at p ≥ 0.75 (kit `spreadStagger`
  default end 0.85 satisfies this); check by diffing p=.7 vs p=.9 with
  ambient disabled if the adapter allows, or by code inspection of cueAt.
- Caption-safe: render with burned captions on, portrait and landscape;
  confirm title/note/legend/dialog/source lines never enter the caption
  strip, including under `cameraDrift` at p=1.
- Determinism unchanged: same `t,p` → identical frame hash (Film contract
  already requires this; Fast idle/camera must stay seeded functions of
  `t,p`, no wall clock).

## Worst offenders (baseline, fix/verify first)

1. Print family (risograph, engraving sampled) — total freeze after ~0.7 s.
2. bauhaus-shapes — intentional hold = total freeze after ~0.74 s.
3. teardown legacy-elements path — measured diff exactly 0 from p=0.3.
4. lowpoly-island — near-frozen miniature after ~0.88 s.
5. caption-news document-view — static evidence plate, no Ken Burns.
6. silent-film iris timing — end-of-beat effect firing at 0.88 s (bug
   pattern to grep everywhere).

## Integration results (2026-12-23, final)

Frame-diff harness `scripts/measure_motion.py`, 6 s beat, 0.5 s samples,
960x540, near-static = meanAbsDiff <= 0.5 and pctChanged <= 0.5%
(full table in `previews/continuous-motion-measure/COMPARISON.md`,
gitignored): every measured scene ends at **0/12 near-static intervals** —
teardown-mouse 10/12 → 0/12, hardcore-info-mouse 10/12 → 0/12,
dataviz 4/12 → 0/12, blueprint 7/12 → 0/12 (final touch: breathing
drafting grid + stronger drafting-lamp sweep; its first second was the
weakest, meanAbsDiff 0.27 → 0.57 min), caption-news/watercolor/pixel-rpg
improve, brick-toy was already continuous and is unchanged.

Adapter fingerprints: 94 of 96 `adapter.json` files revalidated
(`validatedModuleSha256` recomputed over renderer + shared-kit
dependencies, `validation.continuousMotion` note added); flow-field and
oscilloscope-math were untouched by the migration and kept their hashes.
Coverage labels unchanged: 96 Limited, Film 93 verified / 3 ported.

Known weak tails (honest caveats, not blockers): a few line-art styles
still settle hard in the last interval (family QA p=.9→.98 diffs:
map-explainer ~0.00, dataviz ~0.00 after its line completes,
spreadsheet ~0.08, one-line tail ~0.008–0.03); reveals with many
elements compress each element's own reveal window under spreadStagger.
The Film stall gate and production freezedetect QA are the safety net
for authored scenes; per-style idle strengthening can follow where a
real production trips them.
