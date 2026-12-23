<div align="center">

# 🎬 Viral Explainer Studio

**Turn one idea into a narrated, captioned explainer video — rendered entirely on your machine.**

An [Agent Skills](https://agentskills.io/) skill you use by **talking to your
AI agent**: describe the video you want, answer only the questions that matter,
approve a short summary, and ask **“¿cómo va?”** (“how's it going?”) whenever
you want progress. It has a persistent production queue, **96 visual styles**,
two production modes (**Fast** adapters and bespoke **Film** mode),
style-matched caption fonts, a turbo local render engine and compact encodes.
Every final video is **24 fps**. The only external piece is the AI model that
writes the script, storyboard and scene code; narration, animation, rendering,
captions and encoding all run locally. No web page, form or port is part of
the normal creation flow.

[![CI](https://github.com/heriberto04/VES/actions/workflows/ci.yml/badge.svg)](https://github.com/heriberto04/VES/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://www.python.org/)
[![Node 20+](https://img.shields.io/badge/Node-20%2B-green.svg)](https://nodejs.org/)
[![GitHub stars](https://img.shields.io/github/stars/heriberto04/VES?style=social)](https://github.com/heriberto04/VES/stargazers)
[![Last commit](https://img.shields.io/github/last-commit/heriberto04/VES)](https://github.com/heriberto04/VES/commits)

![Viral Explainer Studio styles](docs/images/hero.jpg)

*Real frames rendered locally by VES: Transit Map, Pixel RPG, Risograph, Rubber Hose,
News Package, Stained Glass, Dark Keynote and Ukiyo-e.*

</div>

## Table of contents

- [✨ Features](#-features)
- [🚀 Quickstart: just ask in chat](#-quickstart-just-ask-in-chat)
- [🎨 The 96 styles](#-the-96-styles)
- [🎥 Production modes: Fast vs Film](#-production-modes-fast-vs-film)
- [🧠 How it works](#-how-it-works)
- [⚡ Render performance and file size](#-render-performance-and-file-size)
- [💬 Queue and progress in chat](#-queue-and-progress-in-chat)
- [🔤 Caption fonts](#-caption-fonts)
- [🎙️ Narration and voice](#-narration-and-voice)
- [🤖 Install in your agent](#-install-in-your-agent)
- [⚙️ Configuration](#-configuration)
- [🗂️ Project structure](#-project-structure)
- [🧪 Development and tests](#-development-and-tests)
- [⚠️ Limitations](#-limitations)
- [🛣️ Roadmap and contributing](#-roadmap-and-contributing)
- [📄 License](#-license)
- [👥 Contributors](#-contributors)
- [🙏 Acknowledgements](#-acknowledgements)
- [⭐ Star history](#-star-history)

## ✨ Features

- **💬 Chat-first creation** — tell your AI agent the idea in plain language
  (or ask it to suggest ideas from live search trends, evergreen explainers
  and, when configured, the regional YouTube popular-video chart). It asks
  only the necessary questions — destination/format, length, style or mood,
  Fast vs Film, captions, voice and sound — proposes sensible defaults for
  the rest, and shows a short summary before production starts. Ask for one
  video or a batch of several; the persistent queue keeps their order and
  state, and you can ask **“¿cómo va?”** at any time instead of watching a
  page. There is no silent waiting state: the agent reports each phase and
  any blocker in the conversation.
- **🎨 96 visual styles** — every style in the Lemo-Opuscar catalog has a working
  local adapter: original Canvas 2D renderers on a shared procedural style kit,
  authored scene contracts and validators. Fast mode supports both
  orientations (9:16 and 16:9) with caption-safe layouts; Film mode is
  verified in 16:9.
- **🔩 Honest technical-parts intake** — ask how a mouse, motor or circuit
  works inside and intake checks, before creating any project, whether the
  chosen style/mode can actually show the parts. It recommends the component
  styles first, ordered by format (16:9: Exploded Teardown, Line-Art Cutaway,
  Blueprint, Data Storytelling; 9:16: Cutaway first), marks each option's
  component capability, and states it in one line: Film 16:9 draws parts
  bespoke for that movie, Fast only promises them with authored components
  (Teardown/Cutaway/Blueprint; Data Storytelling is data and labels only).
  A style that cannot show parts in Fast but could in Film is never
  promised as if it could — intake says so plainly ("that style for this
  topic only works in Film, not Fast") and asks, numbered with the
  recommended option marked: 1) Film with the same style (16:9, more agent
  time), 2) a Fast style that can show the parts (at least four), or
  3) Fast schematic accepting the limitation. Illustrations are then
  adapted to the narration
  automatically; the agent asks only about a style/format change or real
  material only you can supply.
- **🔤 Caption fonts that match the style** — 10 bundled open-license fonts,
  auto-selected per style (pixel retro for Pixel RPG, handwritten marker for
  Chalkboard, elegant script for Watercolor…). Want a different one? Just
  ask in chat — “use the typewriter caption font” — and the agent applies it
  to that video. No web fonts are ever loaded at render time.
- **🎙️ Local narration** — English narration is synthesized by your local
  [VoiceStudio](#-narration-and-voice) backend, and the edit is timed to the
  measured audio. An optional synthetic narrator voice ships with the skill.
- **🎞️ Fully local turbo rendering** — WebCodecs capture with
  `prefer-hardware`, parallel render chunks with work-stealing joined
  without re-encoding, and encoders detected by real probe
  (NVENC > QSV > AMF > libx264, CPU fallback). Output is 1080×1920 or
  1920×1080 at **exactly 24 fps** in every mode and format, with burned-in
  captions, a selectable subtitle track plus SRT sidecar, or no captions.
- **📦 Compact encodes** — capped-VBR targeting about **86 MB per
  7 minutes** at 1080p24 (instead of the 855 MB an uncapped encode produced
  in testing), H.264 by default for browser-preview compatibility, with
  AV1/HEVC opt-in when re-encoding for upload. A QA size-budget check warns
  if an export grows past budget; it never fails the job for size alone.
- **🎬 Film mode (93 styles verified)** — bespoke scene code per movie over
  the style engines that ship in this repo (ported MIT upstream engines,
  attributed per style), directed from the upstream guides in your own
  local library copy, with style frames and a contact sheet shown to you in
  chat before the full render. This is the mode that matches the official
  style gallery; fast mode (adapters, minutes) remains for all 96 styles.
  Film mode costs roughly 30–60 minutes of agent work for a short film,
  more for long-form. **93 of 96 styles are film-verified** with style
  frames inspected against the official gallery; 3 are ported but not
  verified (halftone-dossier, vintage-collage, colored-pencil) and stay
  Fast-only; if you ask for one in Film mode, the agent explains why in chat
  and offers the Fast route or a verified alternative. The three upstream styles
  that need a separate image generator were removed from VES entirely.
- **📖 Measured story structure** — the authoring brief carries a beat map
  adapted from measured retention structure: premise in the first seconds,
  central question with an open loop, three causal blocks that close on a
  result, payoff reserved for 75–90%, consequence at the end, short
  sentences, sourced numbers only. Soft warnings flag a long hook, runaway
  sentences or an early payoff without blocking a good script.
- **🎧 Synthesized sound design** — 47 professional SFX (platform-UI,
  game-menu, transition, data and material families) and 12 generative
  music beds in different keys/tempos, all made in code: no samples, no
  licenses, no downloads. The bed auto-selects by style family and topic
  (ask in chat for a different bed or for music off), cues follow the
  storyboard, music ducks under narration, and the mix lands at −14 LUFS. See
  `references/sound-design.md` in the skill.
- **🔎 SEO publish package** — every finished video gets a keyword-first
  publish title, short description and tags in `output/publish.json`. The
  agent reports them in chat when the video is done — ask it to copy or
  re-send any of them — and the single MP4 is named after the title.
- **🧠 Agent authoring, no authoring service** — the same AI agent you are
  talking to (OpenCode, Claude Code, Codex, Hermes…) writes the script,
  storyboard and scenes itself, right after you approve the summary. Nothing
  is parked in a silent “waiting” state for some other agent to notice: the
  brief lives on disk for reproducibility, the agent authors and validates
  it, and narration/render/QA run locally while it reports progress. No model
  endpoint to saturate, no 502/503 authoring failures, any model you already
  use works.
- **✅ Review built in** — media checks sample timing, layout, geometry, motion
  and scene repetition before export. (An exported preview is not a substitute
  for editorial review and listening.)
- **🎞️ Continuous motion, no frozen beats** — every reveal/action is cued
  (`cueAt`, 0-1 of the beat) to the narration word that names it, spread
  across the whole beat with the last reveal near 85%, while idle/camera/flow
  motion runs continuously. Validation rejects front-loaded cues, Film
  validation diffs five style frames per scene (15/40/65/90/98%) and
  bounces stalled scenes (≥2 consecutive sub-threshold intervals, a
  sub-threshold last interval, or a static run over ~1.5 s; Pillow
  required for the frame diff), and production QA warns over 1.5 s
  static and fails over 2.5 s (a bounded declared `dramaticPause`
  covering the hold is the only intentional hold).
- **⌨️ No terminal needed** — setup checks, production and progress all happen
  through the conversation. A terminal route still exists for developers;
  see the [user guide](.opencode/skills/viral-explainer-studio/docs/USER_GUIDE.md).

## 🚀 Quickstart: just ask in chat

You do not need to learn VES controls, style IDs, commands or settings.
Open this repository folder in your AI agent (OpenCode, Claude Code, Codex,
Hermes…) and talk to it like a person. On first use, ask it to set VES up
and check your machine; it runs the checks itself and only asks you about
choices that are really yours (for example, whether to install the bundled
narrator voice or use your own). Narration and captions are generated in
**English** by default, whatever language you chat in — the agent will say
so in the summary if that matters for your video.

### One video

> I want a video about why solar panels still work on cloudy days.
> Ask me only the questions you need, propose defaults for the rest,
> show me a short summary before you start, and keep me posted.

The agent asks only what changes the result — for example where the video
will be published (vertical Short or widescreen long-form), roughly how
long, Fast or Film, captions on or off, and whether you have real
photos, footage or data it should use. **If you didn't name a style, it
always asks, showing at least 4 recommended styles for your topic** —
numbered, with a one-line description of how each looks and whether it
is Film-verified or Fast-only — plus an Auto option if you'd rather it
choose. For a technical topic that needs its parts shown ("how a mouse
works inside"), those recommendations lead with the component styles
for your format, each marked with whether it can show parts, and the
agent will not promise parts a Fast style cannot draw — it offers the
alternative at intake, before any project exists. For everything else,
if you don't care, say so and it picks a sensible default. Then it shows a short summary
(topic, format, style, mode, captions, voice, sound) and starts authoring
as soon as you approve it. You never copy instructions between tools and
nothing waits silently: the agent reports authoring, narration, rendering
and QA as they happen, and tells you immediately if something blocks.

Prefer to specify everything up front? That works too:

> Use the viral-explainer-studio skill to create a long-form 16:9 video,
> "Why most coasts get two high tides per day", style lemo:transit-map,
> burned captions. Author the script and storyboard yourself, validate,
> produce it locally, and report the publish title, the MP4 path and its
> final size. One job = one project, never create a `-v2`.

Or Film mode (any of the 93 verified styles, 16:9 — e.g. Crayon World 3D):

> Use the viral-explainer-studio skill in FILM MODE for "Why most coasts
> get two high tides per day", long-form 16:9, style lemo:crayon-world,
> burned captions. If the local guide library is missing, set it up as
> the brief describes (never copy the guides into VES). Write the
> treatment, script (900–1100 words, with the SEO publish block) and
> bespoke scene code, render style frames, inspect the contact sheet,
> fix scenes until each beat shows what the narration says, then render.
> Report progress as you go, and finish with the publish title, MP4 path,
> size and total render time. One job = one project, never a `-v2`.

### A batch of videos

Ask for several at once — two or three topics is a comfortable batch:

> Make me three videos: (1) why the Moon looks bigger near the horizon,
> (2) how noise-cancelling headphones work, (3) why bridges have
> expansion joints. Same style family for all three, vertical Shorts,
> burned captions. Ask me anything you need, summarize the batch, then
> queue them in that order.

The agent confirms the batch in one summary, queues the videos in order,
and reports each one as it finishes — you don't have to babysit the queue
or re-ask for the next video. You can also add another idea to the queue
while one is rendering; just say so in chat.

### Checking progress

At any moment, ask:

> ¿Cómo va? / How's it going?

The agent answers from the real queue state: which video is in which phase
(authoring, narration, rendering with measured progress, QA, exported),
what is queued behind it, anything blocked and what it needs from you, and
an honest time estimate when one can be measured — never a made-up ETA.
When a video finishes, the final report gives you the SEO publish title,
description and tags, the MP4 path and its size; ask the agent to copy or
re-send any of those whenever you need them. **"Exported · review needed"**
means automated checks passed and editorial review is yours: watch and
listen before publishing. Your MP4 is the single production file in
`projects/<job>/output/`, alongside the editable script, storyboard,
narration, captions and quality reports.

<details>
<summary><strong>First-time setup details (your agent handles this)</strong></summary>

**Requirements:** Python 3.10+, `ffmpeg` and `ffprobe` on `PATH`, a local
VoiceStudio backend, and Node.js 20+ for the optional engine tests. Windows is
the tested production platform; other platforms need compatible local
dependencies and have not been verified end to end.

If you prefer to run setup yourself instead of asking your agent:

```sh
# 1. Clone the repository
git clone https://github.com/heriberto04/VES.git
cd VES

# 2. Install Python dependencies and Chromium for Playwright
python -m pip install -r .opencode/skills/viral-explainer-studio/requirements.txt
python -m playwright install chromium

# 3. Install the bundled synthetic narrator into your local VoiceStudio
#    backend (skip only if you already have an English profile and set
#    VES_VOICE_NAME — see Configuration). Asks for confirmation, no-op if
#    it already exists. Start VoiceStudio first.
python .opencode/skills/viral-explainer-studio/scripts/install_bundled_voice.py

# 4. Verify your environment
python .opencode/skills/viral-explainer-studio/scripts/check_environment.py
```

That is all: no server to start, no page to open, no port to remember.
Open the folder in your agent and ask for a video. Prefer your own voice?
Tell the agent the exact name of your installed English VoiceStudio
profile, or set `VES_VOICE_NAME` yourself (see
[Configuration](#-configuration)).

</details>

## 🎨 The 96 styles

All 96 entries of the Lemo-Opuscar catalog render locally today
(**96 Limited / 0 unavailable**). "Limited" is an honest label, not a broken
one: each style renders end to end, and its `adapter.json` documents the exact
subset that is implemented — for example, a style whose reference look needs
licensed footage, character artwork, style-specific audio/foley or a true 3D
camera pass keeps a local workflow for user-supplied assets instead of faking
those inputs procedurally. No style claims "Ready" where that would be untrue.

![Styles gallery](docs/images/styles-gallery.jpg)

The catalog spans 15 categories:

| Category | Styles | Category | Styles |
|---|---:|---|---:|
| Edit & Documentary | 8 | Sketch & Board | 7 |
| Print & Printmaking | 8 | Traditional Crafts | 7 |
| Graphic & Type | 8 | Cartoons | 6 |
| Line Diagrams | 8 | Screens & Interfaces | 6 |
| 3D & Miniature | 8 | Data & Maps | 6 |
| Instruments & Evidence | 8 | Painting & Illustration | 5 |
| Film & Tape | 5 | Light & Lines | 5 |
| Games | 4 | | |

Check the live coverage report yourself:

```sh
python .opencode/skills/viral-explainer-studio/scripts/lemo_styles.py coverage
```

<details>
<summary><strong>🖼️ Full contact sheet — all 96 styles, landscape</strong></summary>

![All 96 styles](docs/images/styles-contact-sheet.jpg)

</details>

<details>
<summary><strong>🧍 Figures and characters close-up</strong></summary>

Composite figures are drawn as single, correctly proportioned forms — the shared
kit person is anatomically proportioned, and styles that need real characters
draw their own (rubber-hose star, pixel sprites, dancing silhouettes, jointed
stick figure, game-show contestant, HD-2D hero, midcentury stride).

![Figures close-up](docs/images/figures.jpg)

</details>

## 🎥 Production modes: Fast vs Film

Your agent recommends a production mode in the summary before you commit,
with the expected cost stated up front — or just name the mode you want:

| | **Fast** | **Film** |
|---|---|---|
| How scenes are made | Parameterized style adapters on a shared procedural kit | Bespoke scene code written per movie by your AI agent |
| Styles | All 96, honestly labeled **Limited** | **93 verified** with style frames vs the official gallery; 3 ported, Fast-only |
| Format | 9:16 Short or 16:9 long-form | 16:9 (the verified orientation) |
| Agent time | Minutes | ~30–60 min for a short film, more for long-form |
| Look | Recognizable style approximation | Matches the official style gallery material: real wax-crayon tracing over a 3D world, fixed paper sheet, camera direction |
| Review gate | Export QA + your editorial review | Style frames + contact sheet shown in chat, correction round, then full render |

Film mode exists because a parameterized adapter cannot reproduce a style
whose look is a material and a camera, not a set of shapes. The engines in
this repo are the upstream MIT demo engines, ported family by family with
attribution (e.g. **Crayon World 3D by 2nd1st** and **Memphis Diorama by
EianLu**, in Lemo-Opuscar by Lemomo (LemoLab)); shared core/three/fonts
ship once in `engine/shared-film/`. The
upstream direction guides (`DIRECTOR.md`, `TECHNIQUE.md`, `STYLE.md`) are
CC BY-NC and are **never bundled into VES**: the brief points your agent at
your own local library copy (`~/lemo-opuscar`, downloaded only on explicit
setup), and scene code is validated locally for determinism, no network
access and per-frame timeouts before anything renders. Errors bounce back
to the agent on the same job — one job, one project, never a `-v2` copy.

Every kept style's engine ships with the repo, so Film mode needs no
engine-creation wait. A style is film-enabled only at status `verified`
in `templates/film-engines.json`; the 3 ported-but-unverified styles stay
Fast-only and your agent explains why in chat if you ask for one.
Documentary styles are verified as treatments over labelled test material — a real film still needs your
real footage/photos/documents, requested honestly, never invented.

## 🧠 How it works

The architecture rule is simple: **the AI model is the only external
dependency.** It executes the plan and creates the script, the storyboard and
the code that generates the images and scenes. Everything else — render
engine, video, elements, scenes, animations, narration, captions, encoding —
runs on your machine, offline.

```mermaid
flowchart LR
    A["💬 You describe the video<br/>in chat"] --> B["❓ Agent asks only<br/>the necessary questions"]
    B --> C["📋 Short summary<br/>you approve"]
    C --> D["🤖 AI model (external)<br/>script · storyboard · scene code"]
    D --> E["✅ Local validation<br/>story warnings · style frames"]
    E --> F["🎙️ VoiceStudio (local)<br/>narration"]
    F --> G["⚡ Turbo render (local)<br/>WebCodecs · parallel chunks"]
    G --> H["🔤 Captions + compact encode (local)"]
    H --> I["📦 One MP4 + publish.json<br/>reported in chat"]
```

1. **Chat → questions → summary.** You describe the idea (one video or a
   batch); the agent asks only what changes the result, proposes defaults
   for the rest, and shows a short summary. Nothing is produced before you
   approve it, and nothing then sits in a silent waiting state — the same
   agent starts authoring and reports each phase, or tells you at once if
   something blocks and what it needs from you.
2. **Agent authors, VES validates.** Your agent writes the script (with the
   SEO publish block), storyboard or bespoke `scenes/film.js`, then
   validates. Invalid work bounces back on the same job with the exact
   error; soft story-structure warnings advise without blocking. Film
   style frames and the contact sheet are shown in chat before the full
   render.
3. **Script → narration.** VoiceStudio synthesizes the English narration
   locally; the timeline is built from the measured audio, not estimates.
   Scripts are word-count checked *before* rendering, so a script that
   cannot meet the duration target is fixed in the same project instead of
   rendering a doomed video.
4. **Scenes → frames.** Fast adapters or the Film engine render in headless
   Chromium — no remote assets, no web fonts, no network requests. Turbo
   capture encodes in-page via WebCodecs and parallel chunks are joined
   without re-encoding.
5. **Frames → one compact MP4 → report.** Captions are burned in (or muxed
   as a selectable track with an SRT sidecar), the encode targets the size
   budget, export QA runs, and `output/` holds a single MP4 named after
   the SEO publish title, plus `publish.json`. The agent reports the
   title, description, tags, MP4 path and size in chat — ask “¿cómo va?”
   at any point before that for live queue and phase progress.

## ⚡ Render performance and file size

Measured, not promised. Ratio is render wall time ÷ video duration;
below 1.0 means faster than realtime.

| Where | Mode | Result |
|---|---|---|
| 4-core VM, no GPU | Fast, 12 s 1080p, captions burned | **9.0 s, ratio 0.75** (was 24.8 s / 2.06 before turbo) |
| Creator PC, NVENC | Fast, 12 s 1080p | **ratio 0.42–0.45**, 68–71 effective fps, `h264_nvenc` |
| Creator PC | Film benchmark, 12 s | ratio 1.29 before the film-route fix; re-measurement pending |
| Creator PC | First real Film long-form, 424.6 s narration | render 717.5 s, **ratio 1.69** — looks great, not yet faster than realtime |

Fast mode is faster than realtime even without a GPU. Film mode's cost is
the crayon engine drawing and capturing each unique frame (12 drawings per
second at 24 fps); closing that gap on GPU hardware is active work, and
this README will not claim it until it is measured.

File size is capped by design: capped VBR targets ~1.49 Mbps video +
128 kbps AAC at 1080p24, about **86 MB for 7 minutes**. Re-encode an
existing MP4 without re-rendering:

```sh
python .opencode/skills/viral-explainer-studio/scripts/compact_encode.py "path/to/video.mp4" --codec h264
# --codec hevc|av1|auto for upload destinations; original untouched unless --replace
```

Benchmark your own machine (no network, no VoiceStudio needed):

```sh
python .opencode/skills/viral-explainer-studio/scripts/benchmark_turbo.py --mode both --seconds 12 --format long-form --workers 1,2,4 --repeats 3 --out benchmark-pc.json
```

## 💬 Queue and progress in chat

The queue lives in the conversation, not on a page. Everything you used to
need controls for is now something you simply ask for:

- **Idea** — describe your own, or ask the agent to suggest ideas from
  trend-backed and evergreen topics.
- **Format** — vertical Short (9:16) or widescreen long-form (16:9); each
  format gets its own adapted script and storyboard. Film mode is verified
  in 16:9.
- **Visual style** — name one of the 96 Lemo-Opuscar styles, describe a
  mood (“warm paper collage”, “retro game”) and let the agent propose, or
  ask what fits your topic. The agent states each style's honest status:
  Fast for all 96, Film for the 93 verified, and why the 3 ported styles
  stay Fast-only.
- **Production mode** — **Fast** (style adapters, render in minutes) or
  **Film** (bespoke scene code, 30–60 min of agent work for a short), with
  the expected cost in the summary before you commit.
- **Captions** — burned in, selectable subtitles + SRT, or none; the
  caption font auto-matches the style, and you can ask in chat for a
  different one.
- **Multi-voice dialogue** — cartoon/story characters each get a distinct VoiceStudio voice auto-cast by gender/age/language, lines placed in turn order with speaker captions; casting announced in chat and overridable there.
- **Sound** — music bed auto-picked by style family and topic, a specific
  bed if you ask for one, or music off; SFX cues follow the storyboard and
  everything ducks under narration at −14 LUFS. Ask in chat to change
  music/SFX balance for a video.
- **Queue and progress** — ask **“¿cómo va?”** any time. The agent reports
  every queued video with its state (authoring, queued, rendering with
  measured progress and workers, blocked, failed, done), Film phases
  (treatment → style frames → scenes → correction → render), soft
  story-structure warnings, an honest ETA only when it can be measured,
  and — when finished — the SEO publish package and final MP4 size. Ask it
  to copy or re-send the title, description or tags whenever you need
  them. If VoiceStudio is not reachable, the agent says so up front
  instead of failing after expensive authoring.

Jobs are persistent: closing the chat does not lose the queue, and asking
“¿cómo va?” in a later conversation picks the state back up from disk.

<details>
<summary><strong>Legacy dashboard (optional, read-only, not required)</strong></summary>

Older VES versions created videos from a local dashboard page. That page is
now **legacy**: it is not needed to create, queue or follow videos, it is
kept only as an optional read-only view of existing jobs and outputs, and
the chat queue above is the source of truth. You never need to start a
server, open a port or keep a terminal window open for normal use — if you
ever want the legacy view, ask your agent to open it for you.

![Legacy VES dashboard (optional read-only view)](docs/images/dashboard.jpg)

</details>

## 🔤 Caption fonts

Burned-in captions used to be one hardcoded font. Now VES ships **10 locally
bundled, open-license caption fonts** (Latin/Latin-1 subsets, so Spanish
á é í ó ú ñ ¡ ¿ are covered), embedded into the render page as data URIs —
rendering never loads a web font and works fully offline.

| Caption font | Upstream font | Pairs well with |
|---|---|---|
| Bold grotesque | Archivo Black | News, posters, bold explainers |
| Condensed poster | Anton | Keynotes, headlines |
| Serif editorial | Playfair Display | Documentary, editorial |
| Typewriter | Special Elite | Dossiers, archives, evidence |
| Rounded friendly | Fredoka | Friendly, educational |
| Stencil industrial | Black Ops One | Teardowns, industrial |
| Elegant script | Dancing Script | Watercolor, paper lantern |
| Pixel retro | VT323 | Pixel RPG, ASCII/CRT |
| Handwritten marker | Permanent Marker | Chalkboard, sketchnotes |
| Clean minimal | Inter | Dataviz, transit maps, UI |

Every one of the 96 styles (plus the built-ins) is mapped to a matching font in
`templates/caption-fonts.json`, and the skill picks it automatically. Want a
different one for a video? Ask in chat — “use the typewriter caption font” —
and the agent applies it (`--caption-font <id>` on the command line;
`auto` is the default). Size, weight, outline and shadow are tuned per font
so captions stay legible inside the caption-safe zone in both orientations;
word timing and the SRT are unchanged. Selectable subtitle tracks cannot
carry a font, so the choice affects burned-in captions.

![Caption fonts specimen](docs/images/caption-fonts.jpg)

Font sources and licenses are documented in
[`assets/fonts/FONTS.md`](.opencode/skills/viral-explainer-studio/assets/fonts/FONTS.md).

## 🎙️ Narration and voice

Narration is synthesized by **VoiceStudio running on your machine**
(`http://127.0.0.1:3900` by default) — no voice data leaves your computer.

- **Bundled narrator (optional):** the skill ships a synthetic English narrator
  reference (`El Narrador - Ingles`, created for this project — not a real
  person's voice). Install it into your local backend only if you want it:

  ```sh
  python .opencode/skills/viral-explainer-studio/scripts/install_bundled_voice.py
  ```

  It asks for confirmation first (`--yes` skips the prompt, `--check` only
  reports) and does nothing if the profile already exists.
- **Your own voice:** tell your agent the exact name of an installed
  English profile you own or are authorized to use (it sets
  `VES_VOICE_NAME` for you), or set it yourself. The software looks up the
  profile ID on your local backend at runtime — no IDs are hardcoded.

## 🤖 Install in your agent

Clone or download the entire repository and open the checkout in your agent
(the install commands below are for your agent to run, or for you if you
prefer):

| Client | Install command | Invoke |
|---|---|---|
| OpenCode | Already included in `.opencode/skills/`; open this checkout as a workspace | Ask OpenCode to use `viral-explainer-studio` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `python install_skill.py claude` | `/viral-explainer-studio` |
| [Codex CLI, IDE or desktop](https://developers.openai.com/codex/build-skills) | `python install_skill.py codex` | `$viral-explainer-studio` or select it from Skills |
| [Hermes Agent](https://hermesagent.com/docs/user-guide/features/skills) | `python install_skill.py hermes` | `/viral-explainer-studio` |
| Other Agent Skills clients | `python install_skill.py other --skills-dir "<client skills directory>"` | Use the client's skill selector |

Claude Code and Codex install into the current workspace by default; add
`--workspace "<path>"` for a different workspace. Hermes installs to
`$HERMES_HOME/skills` (or `~/.hermes/skills`), or use `--workspace` to install
into a Git project's `.hermes/skills/`. To install OpenCode into another
workspace, run `python install_skill.py opencode --workspace "<path>"`.

The installer copies supporting files as well as `SKILL.md`, does not install
dependencies, and refuses to overwrite an existing skill. Install from the full
checkout — importing `SKILL.md` alone omits the renderer and production
tools. Use a **local, terminal-enabled** client so it can reach VoiceStudio, Chromium and
FFmpeg; hosted or chat-only clients can use the script guidance but cannot run
local production. Installing the skill does not change your agent's model
provider: for each chat request, your agent itself authors the script and
scenes from a brief it writes to disk for reproducibility (VoiceStudio and
rendering stay local). There is no authoring endpoint and no separate local
model to install.

## ⚙️ Configuration

Most people never touch configuration: your agent discovers paths at
runtime, checks the environment, and asks you only about real choices such
as which voice to use. There is no port to configure or keep open for
normal chat-first use. VES never rewrites its own source files and does not
require the original author's drive, account, browser cache or profile ID.
Generated files and the queue live under `projects/` in the workspace. The
settings below exist for technical users and for your agent to set when you
ask for a change in chat.

| Setting | Default or purpose |
|---|---|
| `VES_WORKSPACE` | Current workspace; set it to place `projects/` elsewhere. |
| `VES_VOICE_NAME` | Exact name of an installed English VoiceStudio profile. |
| `VES_VOICESTUDIO_URL` | `http://127.0.0.1:3900`; another loopback HTTP origin is supported. |
| `VES_BROWSER_EXECUTABLE` | Auto-detected system Chromium/Chrome/Edge, then Playwright's Chromium. Set a full path to override. |
| `VES_VOICESTUDIO_EXECUTABLE` | Optional override for the Windows launcher in the Node adapter. |
| `VES_WHISPERX_EXECUTABLE` | Optional override; otherwise `whisperx` is looked up on `PATH`. |
| `VES_TRENDS_REGION` | Two-letter country code for live trend research; defaults to `US`. |
| `VES_YOUTUBE_API_KEY` | Optional YouTube Data API key. Without it, asking the agent for ideas uses Google Trending Now. |
| `VES_RENDER_WORKERS` | Parallel render workers. Default is auto-sized from cores/GPU/RAM; more workers is not always faster. |
| `VES_LEMO_LIBRARY` | Film-mode guide library location; default `~/lemo-opuscar`. Downloaded only on explicit `lemo_library.py setup --yes`; guides are never bundled into VES. |
| `VES_USE_NVENC` | Set to `1` to let the auto encoder probe NVENC (with CPU fallback). |

Optional faster-whisper alignment takes an explicit path to a locally installed
model via `produce.py --align-model`. See
[troubleshooting](.opencode/skills/viral-explainer-studio/docs/TROUBLESHOOTING.md)
for common setup issues and the
[installation guide](.opencode/skills/viral-explainer-studio/docs/INSTALLATION.md)
for the long version.

## 🗂️ Project structure

```text
VES/
├── install_skill.py                  # Install the skill into your agent client
├── tests/                            # Offline Python unit tests (172)
├── docs/                             # Turbo/compact-encode notes + README images
└── .opencode/skills/viral-explainer-studio/
    ├── SKILL.md                      # Agent skill definition
    ├── dashboard/                    # Legacy optional read-only UI + style previews (not required)
    ├── engine/                       # Animation/render engine
    │   └── lemo/                     # 96 style adapters + film engines in lemo/<style>/vendor (MIT, attributed)
    ├── scripts/                      # Chat queue, agent authoring, turbo render, QA, benchmarks
    ├── templates/                    # Style catalog, caption-font mapping, config
    ├── assets/
    │   ├── fonts/                    # 10 bundled caption fonts + licenses
    │   └── voices/                   # Optional synthetic narrator reference
    ├── references/                   # Film mode, story structure, authoring references
    ├── integrations/                 # VoiceStudio integration notes
    └── docs/                         # User guide, architecture, troubleshooting
```

Each production job gets its own folder under `projects/<job>/` with editable
script and storyboard files, narration, captions, quality reports and the MP4
under `output/`.

## 🧪 Development and tests

```sh
# Python: compile everything and run the offline unit tests
python -m compileall -q .opencode/skills/viral-explainer-studio/scripts install_skill.py
python -m unittest discover -s tests -v

# Engine (Node 20+)
cd .opencode/skills/viral-explainer-studio/engine
npm test
```

Current suite: **172 Python tests** (1 skip where Playwright is absent) and
**24 engine Node tests**. CI runs both on every push and pull request.
Useful audits while developing styles:

```sh
# Coverage: which styles render, and each one's documented limitation
python .opencode/skills/viral-explainer-studio/scripts/lemo_styles.py coverage

# Environment sanity check (VoiceStudio, browser, FFmpeg, voice profile)
python .opencode/skills/viral-explainer-studio/scripts/check_environment.py
```

## ⚠️ Limitations

- **Styles are "Limited", honestly.** All 96 render end to end in Fast mode,
  but subsets are documented per adapter. Styles whose reference look depends
  on licensed footage/photography, character artwork, datasets, style
  audio/foley or true 3D/camera passes are only as good as the local assets
  you supply; VES implements the workflow and procedural fallbacks instead
  of faking them.
- **Film mode: 93 verified, 3 ported.** halftone-dossier, vintage-collage
  and colored-pencil have no separable upstream engine and their honest
  layers did not reach gallery standard, so they stay Fast-only. Film
  long-form costs real agent time (hours if every beat is a new bespoke
  scene) and its render is not yet faster than realtime. Film verification
  is 16:9; a vertical Film video is not claimed as verified — Fast mode
  covers 9:16 for all 96 styles. Some engines need author-supplied fonts or material (noted per style in
  `docs/film-engines.md`); some display fonts fall back to system glyphs,
  and verification frames were rendered with SwiftShader software WebGL in
  a VM, so per-engine GPU render times on real hardware are not yet
  measured for every style.
- **Trend suggestions are the one online extra.** Asking the agent for
  ideas can query live trend sources; production itself — authoring brief,
  narration, render, captions, encode — stays local.
- **English narration.** The bundled narrator and the production defaults are
  English; caption fonts cover Latin/Latin-1 (including Spanish), and other
  scripts fall back to system glyphs.
- **Windows is the tested platform.** Other platforms need compatible local
  dependencies and have not been verified end to end.
- **VoiceStudio is not included.** You supply the local backend and any voice
  profile you use; the bundled narrator is a synthetic reference you may
  optionally install into it.
- **Editorial review still matters.** Automated checks sample timing, layout
  and motion, but a passed export is not a substitute for watching and
  listening before you publish.

## 🛣️ Roadmap and contributing

Directions the project is heading (not promises): closing Film render
time toward faster-than-realtime on
GPU hardware, richer style-native characters, and broader platform
verification.

Contributions are welcome:

1. Fork the repo and create a branch.
2. Keep the architecture rules: only the AI model is external — no CDNs, web
   fonts, remote assets or cloud calls at render time — and creation stays
   chat-first: no required web page, form or port between the user and
   their agent, and no silent waiting state.
3. Style work must be original implementations, or MIT-licensed upstream
   engine code ported with its copyright notice and attribution intact.
   Upstream style guides are CC BY-NC: never bundle them into this repo —
   they live in the user's local library copy.
4. Render and visually inspect your change in both orientations, keep the
   tests green, and update coverage metadata honestly — never claim a style is
   verified without render evidence.
5. Open a pull request describing what changed and how you verified it.

Found a bug or have a style request? Open an issue with your platform, the
style involved and, if possible, a frame showing the problem.

## 📄 License

Original code and documentation are under the [MIT License](LICENSE).
Ported upstream engine code (the film engines in `engine/lemo/*/vendor/`) is MIT
with its notice preserved in
[`engine/LEMO-OPUSCAR-MIT.txt`](.opencode/skills/viral-explainer-studio/engine/LEMO-OPUSCAR-MIT.txt).
Third-party components and media retain their own terms — see the
[third-party notices](.opencode/skills/viral-explainer-studio/docs/THIRD_PARTY_NOTICES.md)
and [`assets/fonts/FONTS.md`](.opencode/skills/viral-explainer-studio/assets/fonts/FONTS.md)
for font licenses. Upstream style guides (CC BY-NC) are not included and
must not be added; they are read from the user's local library. This
repository does not include VoiceStudio, model weights, project exports or
upstream demo films; the one bundled voice reference is a synthetic
narrator created for this project. Films you make are yours.

## 👥 Contributors

VES is built by Heriberto with AI collaborators. Official accounts:

<table>
  <tr>
    <td align="center" width="25%">
      <a href="https://github.com/heriberto04">
        <img src="https://github.com/heriberto04.png" width="80" alt="Heriberto Pérez" /><br />
        <sub><b>Heriberto Pérez</b></sub>
      </a><br />
      <sub>Creator & maintainer</sub>
    </td>
    <td align="center" width="25%">
      <a href="https://github.com/meta-models">
        <img src="https://github.com/meta-models.png" width="80" alt="Meta" /><br />
        <sub><b>Lucas — Muse by Meta</b></sub>
      </a><br />
      <sub>Style adapters, film mode, turbo render & docs</sub>
    </td>
    <td align="center" width="25%">
      <a href="https://github.com/anomalyco">
        <img src="https://github.com/anomalyco.png" width="80" alt="OpenCode" /><br />
        <sub><b>OpenCode</b></sub>
      </a><br />
      <sub>Agent runtime for authoring</sub>
    </td>
    <td align="center" width="25%">
      <a href="https://github.com/openai">
        <img src="https://github.com/openai.png" width="80" alt="OpenAI" /><br />
        <sub><b>ChatGPT / OpenAI</b></sub>
      </a><br />
      <sub>AI model collaboration</sub>
    </td>
  </tr>
</table>

## 🙏 Acknowledgements

- **Lemo-Opuscar by Lemomo (LemoLab)** — the 96-style catalog and style
  definitions this project adapts. **Crayon World 3D by 2nd1st**, in
  Lemo-Opuscar by Lemomo (LemoLab) — its MIT demo engine is ported for
  Film mode with attribution. Adapted easing code retains its original
  MIT notice.
- **Natural Earth** — public-domain map outlines.
- **VoiceStudio** — the local narration backend (supplied by the user).
- The open-license font authors behind the bundled caption fonts.

<div align="center">

**If VES helps you ship videos, consider giving it a ⭐ — it genuinely helps.**

</div>

## ⭐ Star history

[![Star History Chart](https://api.star-history.com/svg?repos=heriberto04/VES&type=Date)](https://star-history.com/#heriberto04/VES&Date)
