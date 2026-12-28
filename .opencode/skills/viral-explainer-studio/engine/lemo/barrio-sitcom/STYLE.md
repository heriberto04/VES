# Comedia de barrio / Neighborhood Sitcom

Original VES Film style. Use the locally installed module and draw a new cast for the story. The workshop exterior is a bundled background. For other locations use a local image in the project's artwork inventory.

```js
import { createFilm } from '/vendor/film.js';

const cast = {
  ines: { rig: 'mechanic', hair: '#383238', top: '#47737a', skin: '#cc8154' },
  teo: { rig: 'neighbor', top: '#855742', bottom: '#354563' },
  luz: { rig: 'visitor', hair: '#211d25', top: '#c398bd' }
};
export const DUR = 12;
export const SCENES = [
  { beatId: 'b1', start: 0, end: 4, subject: 'Inés y Teo', title: 'Inés y Teo',
    charactersPresent: ['ines', 'teo'], speakingCharacter: 'teo',
    shot: { type: 'wide', angle: 'three-quarter', movement: 'zoom-in', subject: ['ines', 'teo'] },
    model: { shot: 'wide', gesture: 'cup' }, transitionToNext: 'cut' },
  { beatId: 'b2', start: 4, end: 8, subject: 'Luz', title: 'Luz',
    charactersPresent: ['luz'], speakingCharacter: 'luz',
    shot: { type: 'medium', angle: 'three-quarter', movement: 'zoom-in', subject: 'luz' },
    model: { shot: 'medium', facing: 'left' }, transitionToNext: 'cut' },
  { beatId: 'b3', start: 8, end: 12, subject: 'Inés', title: 'Inés',
    charactersPresent: ['ines'], speakingCharacter: 'ines',
    shot: { type: 'close-up', angle: 'three-quarter', movement: 'zoom-in', subject: 'ines' },
    model: { shot: 'close', facing: 'right' } }
];
export const { init, frame } = createFilm(SCENES, cast);
```

- Use a stable cast keyed by the script's character IDs. Each character uses a rig named mechanic, neighbor or visitor. Customize skin, hair, top, bottom, lip and shoe with six-digit hex colors. Optional glasses are a boolean. Keep each character's identity and wardrobe consistent.
- List one to three visible IDs from left to right in charactersPresent. Use one speakingCharacter per beat, omitted for narration. Split dialogue into separate beats for each speaker. For non-dialogue scenes, use the same cast fields with your own IDs.
- Use wide for groups, or medium and close for a single character. A solo character faces right by default. Set model.facing to left when needed. Keep a consistent eyeline across cuts.
- The neighbor can hold a mug with model.gesture set to cup. The visitor gestures with the far arm. The mechanic rests a hand on the hip. The sleeve nearest the camera stays in front of the torso. The far shoulder sits behind it.
- Set model.background to a project artwork ID for a different setting. Supply a character-free, wide landscape plate with level ground. VES crops it to the stage. Omit the field for the workshop.
- Use cut or dissolve between beats. Use reaction shots and close-ups for timing. Review the portrait composition separately. The mouth cycles are illustrative, without phoneme synchronization.
