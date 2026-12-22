# Layered illustration plates

Choose `graphic: "illustration-plate"` with
`composition: {"engine":"editorial-v1","visualMode":"full-bleed"}`.
Author an `illustration` object with `setting`, `view`, `side` (where the
illustration sits in landscape), `objects`, and optional `connections`.
A `secondary` setting creates a comparison split. Each object specifies:

```json
{
  "id": "dispatch",
  "asset": "monitor",
  "action": "stale",
  "label": "Last known fix",
  "at": [0.22, 0.52],
  "portrait": [0.35, 0.29],
  "size": 0.54
}
```

Coordinates are relative to the protected visual region. `size` is relative
to its shorter dimension. A connection is a pair of object IDs in the
direction of travel; `signal` supports `flow`, `weak`, `lost`, `time` and
`hold`. Do not draw links that imply an unsupported physical relationship.

- Environments: `street`, `junction`, `dispatch`, `office`, `exchange`,
  `field`, `site`, `orbit`, `limb`, `bench`, `paper`.
- Assets: `person`, `engineer`, `truck`, `tractor`, `phone`, `monitor`,
  `receiver`, `satellite`, `satellite-b`, `clock`, `bank`, `payment`, `relay`,
  `notebook`, `instrument`, `sun`, `globe`.
- Cues: `drive` advances a truck or tractor and turns the wheels; `gesture`
  articulates a figure's arm; `track`, `stale`, `offline`, `uncertain`, and
  `local` change an appropriate device display; `reacquire` advances receiver
  status; `tick` turns the clock hand; `orbit` moves related satellite artwork.
  Use `still` when explaining a stable structure. `reveal` enters a complete
  asset together. A cue on an unrelated asset does not invent an interaction.

Background plates and asset sprites have separate bounded caches. Their colors,
light, text and finish can change with the existing style; moving foregrounds,
links, labels and articulated parts are rendered separately. Check legibility
at actual preview and delivery sizes. Preserve the editable JSON and note
where diagrams substitute for literal geography or real interfaces.

The truck and tractor are related vehicle assemblies. Their silhouettes,
window outlines, axle positions and ground coordinates drive the actual draw
calls. A malformed wheel pair or broken chassis connection is rejected before
encoding. The tractor's intentional front/rear radius difference is reported
separately; both tires meet the same projected ground line. The wheel angle
is derived from traveled distance and radius. Person/engineer gestures rotate
about a shared shoulder point inside both the torso and sleeve silhouettes.
These checks do not constitute a physics solver for arbitrary uploaded art.

The generated illustration style gallery
(`projects/ves-illustration-showcase/style-plates/index.html` in the workspace)
uses the same three scenes for comparison. Examples do not replace authoring
the user's actual subject.
