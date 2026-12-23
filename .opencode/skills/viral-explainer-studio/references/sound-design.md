# Sound design

All sound is synthesized in code (`scripts/sound_design.py`): no samples,
no licenses, no downloads, everything local. Evolved from Heriberto's
`sound.py`.

## SFX (47)

Families: UI/notification (soft-pop, bubble, glass-tap, chime, success,
error-soft, toggle, send, receive, like-sparkle), game menu (cursor-move,
select-confirm, back-cancel, panel-open/close, coin, level-up, unlock,
hover-blip, pause), transition/impact (whoosh, sweep-riser, downlifter,
boom-sub, cinematic-hit, stamp, paper-flip, page-turn), data/reveal
(ticks, ding-number, pop-pin, draw-line, chart-rise, typewriter, shutter,
scan-beep), material (chalk, pencil, brush, wood-block, metal-clink,
water-drop, wind, crayon-scratch, bell, step, shimmer).

Layered synthesis: transient + body + tail, FM/additive/Karplus-Strong
voices, envelope filters, generated-impulse convolution reverb (small
room / plate / hall), stereo width, seeded micro-variation so repetitions
are never identical, peak-normalized per sound, anti-click fades.

## Music beds (12)

Generative beds in different keys/tempos: documentary Dm 92, corporate
C 110, tech Am 124, playful G 100, cinematic Dm 80, lo-fi F 76, jazz
swing Bb 120, synthwave Em 118, nature C lydian 70, mystery C#m 90,
sports E 140, news Gm 128. Structure: sparse intro, build, varied loops
(long-form does not obviously repeat), outro resolve. Melody stays sparse
and out of the voice's way.

## Auto-selection

The bed choice comes from chat intake (see `chat-first.md`): Auto
(default, recommended) / manual (the user names a bed, mood or volumes
in chat) / Off, stored on the job. Auto maps style slug -> bed family
(every catalog style, with category fallback), topic keywords can override (mystery, money,
history, sport, tech, nature, play, news), short-form tempo x1.06,
long-form x0.97, film mode leans cinematic. Manual always wins. The
authoring brief states the chosen bed and why.

## Cues and mix

Cues derive from storyboard/timeline scenes: whoosh on some transitions
(minimum gap), material signature on reveals, counter ticks + ding on
numbers (rate-limited), map pins, one payoff reward at ~82%. Music ducks
~15 dB under narration via sidechain envelope, SFX duck gently too.
Final mix: two-pass loudnorm to -14 LUFS integrated, true peak <= -1 dBTP,
AAC 128k, video stream copied, one MP4. Report in
`reports/sound-design.json`; QA warns on loudness/true-peak/silence.

CLI: `sound_design.py catalog | select | mix`.
