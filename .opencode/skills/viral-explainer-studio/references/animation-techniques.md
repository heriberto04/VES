# Animation Techniques
Use deterministic time-based rendering. Components: kinetic text, counters, charts, timelines, diagrams, maps-as-vector shapes, character rigs (SVG/Canvas), 2D/3D scenes, particles, parallax, camera moves, masks/transitions. Match motion to meaning (scale for magnitude, flow for process, split for comparison, zoom for detail).

Favor slightly exaggerated, readable motion over barely perceptible drift:
use clear, bounded travel, easing, coordinated entrances and visible
process-specific motion. Animate composite objects as one unit; avoid
separating their parts or using unrelated movement merely to defeat freeze
detection. Preserve factual meaning, captions and safe areas in both
orientations. Sample early/middle/late frames and transitions, then watch the
motion in real time. A detector cannot decide whether movement is effective.

## Continuous motion: the cueAt contract

A scene that finishes animating in the first milliseconds/seconds and
then sits frozen while the narration continues is a defect, in Fast
and Film mode alike.

- **cueAt** is a normalized fraction of the beat, 0-1, never seconds.
  It goes on every `styleScene.components[]` entry and every
  `styleScene.model.elements[]` entry that is revealed or acts, tied
  to the exact narration word/phrase that names it (`cueWord` writes
  that phrase out): the thing appears/acts when the speaker says its
  name. A part/element with no cueAt whose label/kind is named in the
  narration is cued automatically at that word's position.
- **Spread the cues across the whole beat**, last reveal near cueAt
  0.85. With three or more authored cues all inside the first 20% of
  the beat, validation rejects the scene with the exact fix (same
  project). Missing cues on a multi-part scene, and a last cue before
  halfway, warn.
- **Idle/camera/flow motion runs continuously** underneath the
  reveals (breathing, drift, flow, particles, slow camera), so no
  static stretch exceeds ~1.5 s. Production QA warns over 1.5 s
  static and fails over 2.5 s, with freeze segments mapped to scenes
  in the report's `motion` block.
- **dramaticPause** is the only intentional hold, and it is bounded:
  `{"at": 0.6, "seconds": 2, "reason": "..."}` on the styleScene in
  Fast mode, on the SCENES entry in Film mode, with `seconds` ≤ 6,
  covering the hold and fitting inside the scene; bare
  `"dramaticPause": true` only covers a whole-scene hold up to 6 s.
  Declare it sparingly; validation and QA honour it only for the
  static stretch it actually covers, everything else must move.
- **Film mode** stages bespoke reveals/actions on the narration word
  that names them, spread across the scene window. Validation renders
  five frames per scene (15/40/65/90/98%), diffs consecutive frames
  (0.002 mean luminance change per quarter-beat interval on a 160x90
  grayscale downscale, scaled down for the shorter 90%→98% tail), and
  bounces a stalled scene — ≥2 consecutive sub-threshold intervals, a
  sub-threshold last interval, or a sub-threshold run over ~1.5 s —
  unless a bounded dramaticPause covers the static stretch. Pillow
  (PIL) is required for this check; without it Film validation
  bounces instead of passing motion unmeasured.

Mouse example: "The scroll wheel turns an encoder while the optical
sensor reads the desk, and the battery feeds the circuit board" cues
scroll-wheel ~0.05, encoder ~0.25, optical-sensor ~0.45, battery
~0.70, circuit-board ~0.85. Each part appears as it is named, the
wheel keeps turning and the sensor keeps scanning between reveals,
and the last words land on new motion instead of a frozen plate.
