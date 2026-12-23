# Chat-first workflow

The chat is the only interface the user needs. The user asks in plain
language; you (the AI running this skill) ask only what is missing, once,
then create the video(s) yourself and report progress and results in the
same chat. No dashboard, no form, no page to open, and never a silent wait
where the user cannot tell whether anything is being created.

Match the user's language in every message. The examples below are in
Spanish because that is how the request often arrives; translate the same
flow, do not change its structure.

## Intake: detect first, ask once, then start

1. **Detect what the user already gave you** — in this message or earlier
   in the conversation: topic(s), how many videos, style, Short/Long,
   Fast/Film, captions, music bed. Anything already stated is answered;
   never re-ask it.
2. **Everything given → zero questions.** Go straight to the summary and
   start.
3. **Something missing → one grouped, numbered round**, only the missing
   items, simple language, each with a recommended default. The user can
   answer with just the numbers they want to change, or "todo
   recomendado". The full menu (ask only the missing lines):

   > Para arrancar solo me falta esto — si te sirven las opciones
   > recomendadas, dime "todo recomendado" y empiezo:
   > 1. ¿De qué tema(s) y cuántos videos? (Si no tienes tema, te sugiero
   >    ideas que la gente está buscando.)
   > 2. ¿Qué estilo quieres? Recomendados para este tema:
   >    1) Brick Toy — bloques de juguete en 3D, divertido y claro
   >       [Fast en Short (Film es solo 16:9)]
   >    2) Crayon World 3D — mundo dibujado en crayola sobre papel
   >       [Fast en Short (Film es solo 16:9)]
   >    3) Data Storytelling — gráficas y números grandes, claro y
   >       directo [Fast en Short (Film es solo 16:9)]
   >    4) Blueprint — plano técnico azul de ingeniería
   >       [Fast en Short (Film es solo 16:9)]
   >    5) Auto — escoge tú el que mejor pegue
   > 3. ¿**Short vertical 9:16** (recomendado para temas rápidos) o
   >    **video largo horizontal 16:9** (para explicar con más calma)?
   > 4. ¿**Fast** (recomendado: listo en minutos) o **Film** (escenas
   >    hechas a mano para ese video, se ve como las películas de la
   >    galería oficial, pero toma mucho más tiempo — y hoy Film es solo
   >    horizontal 16:9)?
   > 5. ¿Subtítulos visibles en el video (**recomendado**), solo pista
   >    seleccionable, o sin subtítulos?
   > 6. ¿Música de fondo **Auto** (recomendado: la escojo según el tema),
   >    una específica que me digas, o sin música?

4. **Brief summary, then start without waiting for another "yes":** one
   line per video (topic, format, style/Auto, Fast/Film, captions, bed),
   then "empiezo ahora" — and actually start in the same turn.
5. **Only real ambiguity or conflict stops the start**, with one short
   question offering the two concrete options, e.g.:
   - Film + Short: "Film hoy es solo horizontal. ¿Lo hacemos Short en
     Fast, o horizontal en Film?"
   - One of the 3 Fast-only styles (of 96; 93 are film-verified)
     requested in Film: "Ese estilo hoy solo va en Fast. ¿Fast con ese
     estilo, o Film con estilo Auto?"
   - Quantity/topic mismatch (two topics, "un video"): ask which one, or
     both.
   Everything else resolves on the recommended defaults. A summary is
   information, not a request for permission.

If the user has no topic, suggest ideas in chat (trending + evergreen,
sourced, honestly labeled — see `research-and-trend-analysis.md`) as a
short numbered list. Their pick is the topic answer; do not restart
intake, and do not re-ask anything already settled.

**Style is always asked when the user did not name one** — with at
least 4 recommended styles for the topic/format/mode (numbered, simple
name, one line on how it looks / why it fits, Film-verified or
Fast-only), plus Auto as an extra option, never as a substitute for
the 4. `plan_intake()` returns them as `recommendedStyles` (real
catalog slugs only); render that list in the grouped round. Long-form
prioritizes Film-verified styles; Shorts are recommended as Fast
because Film renders 16:9 only today. If the user already named a
style or said Auto, never re-ask. Rendered style previews are opt-in:
only if the user asks to see images, show the contact-sheet images
for the recommended styles and let them pick by number or name.

## Technical topics: honest component capability, before any project

When the topic needs its parts shown — how a mouse, motor or circuit
works inside, anything asking for piezas/componentes/teardown/cutaway —
intake checks semantic component capability first (`plan_intake()`
returns it as `semanticCapability`) and recommends the component
styles first, ordered by format:

- **Long 16:9:** Exploded Teardown (`teardown`) → Line-Art Cutaway
  (`hardcore-info`) → Blueprint (`blueprint`) → Data Storytelling
  (`dataviz`).
- **Short 9:16:** `hardcore-info` → `teardown` → `blueprint` →
  `dataviz` (a cutaway stacks vertically; an exploded teardown needs
  width).

Every recommended option is marked with whether it can actually show
parts, and the capability is stated in **one line**: Film 16:9 draws
the parts bespoke for that movie; Fast only promises parts with
authored components (`teardown`/`hardcore-info`/`blueprint`;
`dataviz` is data and labels only, and every other Fast style is a
generic illustration). **Never promise parts the chosen style/mode
cannot draw.** If the user already picked a style that cannot show
them in Fast but could in Film, stop at intake — before creating the
project — say it simply ("Ese estilo para este tema solo sale bien en
Film, no en Fast") and ask, numbered, recommended option marked:
**1. Cambiar a Film con el mismo estilo** (horizontal 16:9, más
tiempo de agente; recommended when it keeps the chosen long-form
format and style), **2. Cambiar a un estilo Fast que sí puede mostrar
las piezas** (at least four that actually can — authored components
`teardown`/`hardcore-info`/`blueprint` plus an authored schematic
diagram such as Whiteboard in a Short or Instruction Manual in
long-form, format-ordered; recommended for a vertical Short, since
Film would change the format), **3. Seguir en Fast esquemático,
aceptando la limitación** (no parts promise). Under Auto, intake
resolves Auto to the format's component style and the summary says
so.

**Adapt illustrations automatically, without asking.** Drawing the
actual components the narration names, restaging a scene so it shows
the beat, and fixing a generic illustration into a specific one are
your decisions. Ask the user only when adapting would require
changing the chosen style or format, or when you need real material
only they can supply (photo, footage, data, credited evidence).

> **User:** Hazme un Short de cómo funciona un mouse por dentro.
>
> **AI:** ¡Vamos! Es un tema de piezas, así que te recomiendo estilos
> que sí pueden mostrarlas. Solo me falta el estilo:
> 1) Line-Art Cutaway — corte transversal con las piezas internas
>    etiquetadas [Fast en Short (Film es solo 16:9); piezas:
>    componentes autorados]
> 2) Exploded Teardown — despiece explotado: cada pieza separada y
>    etiquetada [Fast en Short (Film es solo 16:9); piezas:
>    componentes autorados]
> 3) Blueprint — plano técnico azul con piezas y medidas [Fast en
>    Short (Film es solo 16:9); piezas: componentes autorados]
> 4) Data Storytelling — gráficas y números grandes [Fast en Short
>    (Film es solo 16:9); piezas: no, solo datos y etiquetas]
> 5) Auto — escoge tú el que mejor pegue
> Piezas técnicas: en Film 16:9 las dibujo a medida para este video;
> en Fast solo las prometo con componentes autorados (Exploded
> Teardown, Line-Art Cutaway, Blueprint; Data Storytelling solo datos
> y etiquetas). Lo demás va recomendado: Short vertical, Fast,
> subtítulos visibles, música Auto.
>
> **User:** Auto.
>
> **AI:** Perfecto: 1 Short de cómo funciona un mouse por dentro,
> estilo Line-Art Cutaway (Auto resuelto a un estilo de componentes
> para que sí se vean las piezas), Fast, subtítulos visibles, música
> Auto. Empiezo ahora — adapto las ilustraciones a cada pieza sin
> preguntarte; solo te preguntaría si hubiera que cambiar estilo o
> formato, o si necesitara material real tuyo.

Had the user asked for that Short in Crayon World Fast, intake stops
before creating the project with the style+topic+mode conflict:

> **User:** Hazme un Short de cómo funciona un mouse por dentro, en
> Crayon World, Fast.
>
> **AI:** Ese estilo para este tema solo sale bien en Film, no en
> Fast: con Crayon World 3D en Fast no puedo mostrar las piezas por
> dentro correctamente. Antes de crear el proyecto, escoge:
> 1. Cambiar a Film con el mismo estilo Crayon World 3D (horizontal
>    16:9, más tiempo de agente)
> 2. Cambiar a un estilo Fast que sí puede mostrar las piezas:
>    Line-Art Cutaway (componentes autorados), Exploded Teardown
>    (componentes autorados), Blueprint (componentes autorados),
>    Whiteboard Explainer (diagrama autorado esquemático con
>    etiquetas) — recomendado (mantiene el Short vertical)
> 3. Seguir en Fast con Crayon World 3D esquemático, aceptando la
>    limitación (sin promesa de piezas)

In long-form the same conflict marks option 1 recommended instead
("mantiene tu estilo"), because Film keeps both the 16:9 format and
the style the user chose.

## Internal engine (the user never runs or sees this)

`scripts/chat_queue.py` is the internal queue you operate from chat.
Check exact flags with `python scripts/chat_queue.py <subcommand> --help`
instead of guessing them:

- `intake` — record/check the answers chosen in chat; reports only what
  is still missing.
- `create-batch` — create one job/project per video, each with its
  internal authoring brief (`projects/<job>/authoring/AUTHORING.md` +
  `brief.json`, produced via `scripts/agent_authoring.py`).
- `run` — produce ready jobs one at a time, all local: VoiceStudio
  narration, captions, render (24fps), sound design, QA, SEO publish
  metadata.
- `status` — per-video state; read this to answer "¿cómo va?".
- `resume` — continue the same job/batch after a fix or interruption.
  Same project, never a -v2.

Authoring briefs are internal instructions to you. An internal state like
"waiting for authoring" means **you author it now, in this session** —
write the script (story structure, retention notes, SEO `publish`
block) and storyboard (or `scenes/film.js` in Film mode, then look at
the style frames + contact sheet yourself and correct), validate with
`agent_authoring.py validate <job-id>`, fix errors inside the same
project, then `run`/`resume`. Production does not depend on
`scripts/dashboard.py`; the dashboard is legacy, optional, read-only at
most (see `dashboard.md`). Never send the user there.

## Batches: author everything, ask nothing between videos

- Author and produce **every** video in the batch without asking the
  user anything between videos. Schematic/material decisions (structure,
  staging, Auto bed choice, caption font, composition) are yours, and
  **illustrations are adapted automatically** to the narration —
  including the actual components of a technical topic — without
  asking per scene or per video.
- Ask the user **only** for a decision that is theirs alone: adapting
  would require changing the chosen style or format, real documentary
  material only they can supply (footage, photos, data, credited
  evidence — never invent it), accepting terms/licenses,
  identity/voice-profile choices, or a genuine conflict with the request.
- While one video waits on that answer, **keep producing the others** in
  the batch whenever possible, and say in chat which video is paused and
  exactly what it needs.

## Progress reporting

The user must always be able to tell work is happening:

- **Start:** the intake summary + "empiezo ahora", naming each video.
- **Per video, per stage change:** guion listo → narrando → renderizando
  → revisando calidad → listo. One short line each; in a batch always
  name the video ("Video 2 de 3 — …"). No frame-by-frame spam.
- **"¿Cómo va?" / "how is it going?":** run `chat_queue.py status` and
  answer from it, in simple language: which videos are done, which one
  is producing now and at what stage, which is paused and what it needs,
  and what happens next. Never answer from memory or optimism, and never
  invent a percentage or a finish time the status does not support.
- **Final, per video:** publish title, MP4 path, file size (compact
  encode is roughly 86 MB for a 7-minute video — report the actual
  size), duration, music bed used (or off), voice/language confirmation,
  QA result, and any warnings or limitations. Include the SEO
  description/tags from `output/publish.json` in chat so the user can
  copy them from the conversation.

## Errors, in simple language

Never paste a stack trace or a raw tool error as the answer, and never go
silent. Every problem message has three parts: **what happened** in plain
words, **what you are doing about it**, and **whether the user needs to
do anything** (usually: nothing). Fix inside the same project and
`resume` the same job; a failure is never a reason to start a v2 or to
abandon the batch.

- Validation/QA failure: "El video 1 no pasó una revisión de calidad
  (los subtítulos se salían del área segura). Lo estoy corrigiendo en el
  mismo proyecto y sigo con el video 2 mientras tanto. No tienes que
  hacer nada."
- VoiceStudio not running / profile missing: "No pude narrar porque
  VoiceStudio no está abierto / no encuentro el perfil de voz en inglés.
  Ábrelo (o dime si instalo la voz incluida) y sigo desde donde iba; el
  guion ya está listo y no se pierde nada." This is a user-only step —
  say so plainly, keep other batch videos moving if they can.
- Missing real material: "Para este estilo necesito la foto/documento
  real que se va a mostrar; no lo puedo inventar. Súbelo cuando puedas —
  mientras tanto sigo con los demás videos."
- Render/machine failure: "El render se detuvo por [causa simple: falta
  de espacio / se cerró el navegador de render]. Ya [acción que tomaste];
  retomo el mismo video, no empiezo de cero."

If you truly cannot finish a video, say so plainly, say what exists so
far (script, narration, partial render) and where, and what would unblock
it. Never claim a video is done, rendering, or queued when it is not.

## Example 1 — one Short, non-technical user

> **User:** Hazme un video de por qué el cielo es azul.
>
> **AI:** ¡Vamos! Solo me falta esto — si te sirve lo recomendado, dime
> "todo recomendado" y empiezo:
> 1. ¿Qué estilo quieres? Recomendados para este tema:
>    1) Crayon World 3D — mundo dibujado en crayola sobre papel
>       [Fast en Short (Film es solo 16:9)]
>    2) Watercolor Brush — acuarela suave y luminosa
>       [Fast en Short (Film es solo 16:9)]
>    3) Ukiyo-e — grabado japonés clásico
>       [Fast en Short (Film es solo 16:9)]
>    4) Data Storytelling — gráficas y números grandes, claro y directo
>       [Fast en Short (Film es solo 16:9)]
>    5) Auto — escoge tú el que mejor pegue
> 2. ¿**Short vertical** (recomendado) o video largo horizontal?
> 3. ¿**Fast** (recomendado, minutos) o **Film** (hecho a mano, mucho
>    más tiempo y solo horizontal)?
> 4. ¿Subtítulos visibles (**recomendado**), solo pista, o sin
>    subtítulos?
> 5. ¿Música **Auto** (recomendado), una específica, o sin música?
>
> **User:** El 1, y todo lo demás recomendado.
>
> **AI:** Perfecto. Hago 1 Short vertical de "por qué el cielo es
> azul", estilo Crayon World 3D, Fast, subtítulos visibles y música
> Auto. Empiezo
> ahora.
> *(…produces, reporting stage changes…)*
> Guion listo. Narrando… Renderizando… Revisando calidad…
> ✅ Listo: **"Why the Sky Is Blue, Explained Simply"**
> 📁 `projects/why-sky-blue/output/why-the-sky-is-blue-explained-simply.mp4`
> (18 MB, 0:47, música Auto: nature, voz en inglés confirmada, QA
> aprobado sin avisos). Descripción y tags para publicar: …

Note what did **not** happen: the topic was already given, so it was not
re-asked; one grouped round covered everything else; the summary did not
wait for a second "yes"; progress and the final path/size/bed/warnings
all landed in chat.

## Example 2 — batch of 2 Shorts, everything given up front

> **User:** Hazme dos Shorts: uno del triángulo de las Bermudas y otro
> de por qué soñamos. Estilo Auto, Fast, subtítulos visibles, música
> Auto.
>
> **AI:** Recibido — no me falta nada. Hago 2 Shorts verticales, estilo
> Auto, Fast, subtítulos visibles, música Auto:
> 1. El triángulo de las Bermudas
> 2. Por qué soñamos
> Empiezo ahora con el 1; te aviso según avance cada uno.
> Video 1 de 2 — guion listo. Narrando… Renderizando…
> ✅ Video 1 de 2 listo: **"The Bermuda Triangle Mystery, Explained"**
> 📁 `projects/bermuda-triangle/output/the-bermuda-triangle-mystery-explained.mp4`
> (21 MB, 0:55, música Auto: mystery, QA aprobado).
> Video 2 de 2 — guion listo. Narrando…
>
> **User:** ¿Cómo va?
>
> **AI:** El video 1 ya está listo (ruta arriba). El 2 va narrando;
> después renderiza y pasa revisión de calidad. No necesito nada de ti.
> *(…continues without asking anything…)*
> ✅ Video 2 de 2 listo: **"Why We Dream, Explained in a Minute"**
> 📁 `projects/why-we-dream/output/why-we-dream-explained-in-a-minute.mp4`
> (19 MB, 0:51, música Auto: lo-fi, QA aprobado con un aviso menor:
> un subtítulo largo se partió en dos líneas). Los dos videos están en
> sus carpetas `output/`, un solo MP4 por video.

Zero intake questions (everything was given), no questions between
videos, "¿cómo va?" answered from `chat_queue.py status`, and the final
report carries path, size, bed and warnings per video.
