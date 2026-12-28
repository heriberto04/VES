# Chat-first workflow — Film only, one question at a time

The chat is the only interface. **Film is the only production mode**:
bespoke scene code per movie, 97 verified styles and 3 illustrated styles, vertical
9:16 (1080×1920) or horizontal 16:9 (1920×1080), any duration from
**10 seconds to 30 minutes** in either orientation, Spanish or
English. There is no mode question, ever. No dashboard, no form, and
never a silent wait.

Match the user's language in every message.

## Intake: ONE question per message, in this order

Detect what the user already gave (this message or earlier). **Skip
every question already answered.** Ask the next missing one — exactly
one question per message, never a grouped round:

1. **Topic** — "¿De qué trata el video?"
2. **Orientation** — "¿Vertical 9:16 u horizontal 16:9?"
3. **Duration** — "¿Cuánto debe durar? Corto (10–90 s), largo
   (más de 90 s hasta 30 min), o una duración exacta."
4. **Style** — at least **4 recommended styles with a photo of each**
   (numbered, simple name, one line on how it looks/why it fits, photo
   from `dashboard/previews/<slug>.jpg` / its GitHub raw URL), **plus
   a link to the contact sheet of ALL styles**:
   https://github.com/heriberto04/VES/blob/main/docs/images/styles-contact-sheet.jpg
   The user picks a number, writes a style name, says Auto (extra
   option, never a substitute for the 4), or says "otras"/"more"
   for another set excluding the previous one. All 100 styles are
   scored on topic + orientation + duration + language and rotated
   by a per-session seed stored in intake state, so different
   topics/sessions get different sets with topic-specific reasons —
   no fixed pools or fillers.
5. **Language** — "¿En español o en inglés?" (topic written in Spanish
   suggests Spanish; announce it, easy to change). Script, captions,
   scene labels, SEO title/description/tags and voices all follow it.
6. **Captions** — burned-in (recommended), selectable track, or none.
7. **Sound/music bed** — Auto (recommended), a named bed/mood, or off.
8. **Characters/voices — only if it is a story** with people talking:
   who speaks, gender/age if not clear. Distinct VoiceStudio voice per
   character in the chosen language; announce the casting.

Typical total: **7 questions, 8 with a story** — fewer whenever the
user already gave answers. Everything given up front → zero questions.
`plan_intake()` returns `nextQuestion` (one) plus `answers`/`state`;
feed the answer back and ask the next one.

Then a **brief summary** (topic, orientation, duration, style,
language, captions, bed) and **start immediately** — the summary is
information, not a request for another "yes".

Technical topics that need parts shown (mouse/motor/circuit inside):
recommend component styles first (teardown, hardcore-info, blueprint,
dataviz) with photos; Film draws the parts bespoke in any style and
orientation. Adapt illustrations/components automatically without
asking; ask only if adapting changes the chosen style/orientation or
needs real material only the user can supply (photo, footage, data,
credited evidence — never invent it).

**Style lock — one slug, never a mix.** The picked/Auto-resolved
style is locked (`styleLock` in intake state, job and brief); every
scene follows that one style. Combinations ("teardown + blueprint",
two `--style` flags, a list) are rejected and re-asked as a single
pick. "Line-Art Cutaway" is the display name of `hardcore-info`:
assembled subject cut in A-A section on warm paper, layers
**opening along the A-A axis** registered to the section, hatched
cut faces. `teardown` is the exploded view: PBR parts
**physically separated** on floating plates, dark studio. Never stage one as the
other. If the user corrects the style, the old brief/treatment/
scenes/style-frames are invalidated and quarantined
(`authoring/invalidated/`) and re-authored in the new locked style
in the same project — never blended, never a -v2.

Spanish voices: casting requires a Spanish VoiceStudio voice (never
assign English silently). If no suitable Spanish voice exists, the
flow proposes creating one in VoiceStudio's voice creator (language
Spanish, gender, age, description, exact profile name) and asks for
confirmation in chat first — never create a profile silently.

## Example — step by step

> **User:** Quiero hacer un video.
> **AI:** ¡Vamos! ¿De qué trata el video?
> **User:** De cómo funciona un mouse por dentro.
> **AI:** ¿Vertical 9:16 u horizontal 16:9?
> **User:** Vertical.
> **AI:** ¿Cuánto debe durar? Corto (10–90 s), largo (hasta 30 min),
> o una duración exacta.
> **User:** 45 segundos.
> **AI:** ¿Qué estilo quieres? Recomendados para este tema:
> 1) Line-Art Cutaway — corte con las piezas etiquetadas [foto]
> 2) Exploded Teardown — despiece explotado [foto]
> 3) Blueprint — plano técnico azul [foto]
> 4) Data Storytelling — gráficas y números [foto]
> 5) Auto — escoge tú
> Y aquí puedes ver **todos los estilos**:
> https://github.com/heriberto04/VES/blob/main/docs/images/styles-contact-sheet.jpg
> **User:** El 1.
> **AI:** ¿En español o en inglés?
> **User:** Español.
> **AI:** ¿Subtítulos visibles en el video (recomendado), solo pista
> seleccionable, o sin subtítulos?
> **User:** Visibles.
> **AI:** ¿Música Auto (recomendado), una específica, o sin música?
> **User:** Auto.
> **AI:** Perfecto: vertical 45 s, Line-Art Cutaway, español,
> subtítulos visibles, música Auto. Empiezo ahora.

## Internal engine (the user never runs or sees this)

`scripts/chat_queue.py`: `intake` / `create-batch` / `run` / `status` /
`resume`. Author every video yourself (script + treatment +
`scenes/film.js`), validate style frames and look at them, fix in the
same project, never a -v2. Production does not depend on the legacy
dashboard; never send the user there.

Batches: author and produce every video without asking between videos.
Ask only for user-only decisions (real material, terms, voice
creation confirmation, genuine conflict); keep other videos moving.

## Progress and errors

Report per video per stage: guion listo → narrando → renderizando →
revisando calidad → listo. "¿Cómo va?" is answered from
`chat_queue.py status`, never from memory. Final per video: publish
title, MP4 path, size, duration, bed, voice/language, QA, warnings,
SEO description/tags from `output/publish.json`.

Errors in simple language: what happened, what you are doing, whether
the user must do anything. Never a stack trace, never silence, never
claim done/queued when it is not.
