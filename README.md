<div align="center">

# 🎬 Viral Explainer Studio

**Turn one idea into a narrated, captioned explainer video — rendered entirely on your machine.**

An [Agent Skills](https://agentskills.io/) skill with a local dashboard, a persistent
production queue, **96 visual styles**, two production modes (**Fast** adapters
and bespoke **Film** mode), style-matched caption fonts, a turbo local render
engine and compact encodes. Every final video is **24 fps**. The only external
piece is the AI model that writes the script, storyboard and scene code;
narration, animation, rendering, captions and encoding all run locally.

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
- [🎨 The 96 styles](#-the-96-styles)
- [🎥 Production modes: Fast vs Film](#-production-modes-fast-vs-film)
- [🧠 How it works](#-how-it-works)
- [⚡ Render performance and file size](#-render-performance-and-file-size)
- [🚀 Quickstart](#-quickstart)
- [🖥️ Dashboard guide](#-dashboard-guide)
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

- **🖥️ Local dashboard** — enter an idea (or use **Suggest an idea** for a mix of
  live search trends, evergreen explainers and, when configured, the regional
  YouTube popular-video chart), pick a vertical Short or widescreen long-form
  format, choose a style and caption mode, and queue more videos while the
  current one renders. The queue is persistent: closing the tab does not stop
  production, and jobs survive a server restart.
- **🎨 96 visual styles** — every style in the Lemo-Opuscar catalog has a working
  local adapter: original Canvas 2D renderers on a shared procedural style kit,
  authored scene contracts for the dashboard, and validators. Both orientations
  (9:16 and 16:9) are supported, with caption-safe layouts.
- **🔤 Caption fonts that match the style** — 10 bundled open-license fonts,
  auto-selected per style (pixel retro for Pixel RPG, handwritten marker for
  Chalkboard, elegant script for Watercolor…), with a manual picker in the
  dashboard. No web fonts are ever loaded at render time.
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
  local library copy, with style frames and a contact sheet on the job
  card before the full render. This is the mode that matches the official
  style gallery; fast mode (adapters, minutes) remains for all 96 styles.
  Film mode costs roughly 30–60 minutes of agent work for a short film,
  more for long-form. **93 of 96 styles are film-verified** with style
  frames inspected against the official gallery; 3 are ported but not
  verified (halftone-dossier, vintage-collage, colored-pencil) and stay
  Fast-only, with the reason on the dashboard. The three upstream styles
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
  (manual override and Off in the dashboard), cues follow the storyboard,
  music ducks under narration, and the mix lands at −14 LUFS. See
  `references/sound-design.md` in the skill.
- **🔎 SEO publish package** — every finished video gets a keyword-first
  publish title, short description and tags in `output/publish.json`, with
  copy buttons on the job card; the single MP4 is named after the title.
- **🧠 Agent authoring, no authoring service** — the AI agent running the
  skill (OpenCode, Claude Code, Codex, Hermes…) writes the script, storyboard
  and scenes itself. The dashboard parks each new job in **Waiting for AI
  agent** with an instruction package on disk and a copyable instruction on
  the job card; the agent claims it, authors, validates and resumes, and
  narration/render/QA run locally. No model endpoint to saturate, no 502/503
  authoring failures, any model you already use works.
- **✅ Review built in** — media checks sample timing, layout, geometry, motion
  and scene repetition before export. (An exported preview is not a substitute
  for editorial review and listening.)
- **⌨️ Terminal-friendly** — everything also runs directly from a terminal
  without an agent; see the
  [user guide](.opencode/skills/viral-explainer-studio/docs/USER_GUIDE.md).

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

The dashboard asks for a production mode when you create a job, with the
expected cost shown before you commit:

| | **Fast** | **Film** |
|---|---|---|
| How scenes are made | Parameterized style adapters on a shared procedural kit | Bespoke scene code written per movie by your AI agent |
| Styles | All 96, honestly labeled **Limited** | **93 verified** with style frames vs the official gallery; 3 ported, Fast-only |
| Agent time | Minutes | ~30–60 min for a short film, more for long-form |
| Look | Recognizable style approximation | Matches the official style gallery material: real wax-crayon tracing over a 3D world, fixed paper sheet, camera direction |
| Review gate | Export QA + your editorial review | Style frames + contact sheet on the job card, correction round, then full render |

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
Fast-only and the dashboard says why. Documentary styles are verified as
treatments over labelled test material — a real film still needs your
real footage/photos/documents, requested honestly, never invented.

## 🧠 How it works

The architecture rule is simple: **the AI model is the only external
dependency.** It executes the plan and creates the script, the storyboard and
the code that generates the images and scenes. Everything else — render
engine, video, elements, scenes, animations, narration, captions, encoding —
runs on your machine, offline.

```mermaid
flowchart LR
    A["💡 Your idea"] --> B["🖥️ Dashboard<br/>127.0.0.1:8768"]
    B --> C["⏳ Waiting for AI agent<br/>brief on disk"]
    C --> D["🤖 AI model (external)<br/>script · storyboard · scene code"]
    D --> E["✅ Local validation<br/>story warnings · style frames"]
    E --> F["🎙️ VoiceStudio (local)<br/>narration"]
    F --> G["⚡ Turbo render (local)<br/>WebCodecs · parallel chunks"]
    G --> H["🔤 Captions + compact encode (local)"]
    H --> I["📦 One MP4 + publish.json<br/>projects/&lt;job&gt;/output/"]
```

1. **Idea → waiting job.** The dashboard writes an instruction package for
   the job (format, style, mode, beat map, exact files to write) and parks
   it in **Waiting for AI agent**. There is no authoring service to fail:
   no endpoint, no 502/503, any model you already run works.
2. **Agent authors, VES validates.** Your agent writes the script (with the
   SEO publish block), storyboard or bespoke `scenes/film.js`, then
   validates. Invalid work bounces back on the same job with the exact
   error; soft story-structure warnings advise without blocking.
3. **Script → narration.** VoiceStudio synthesizes the English narration
   locally; the timeline is built from the measured audio, not estimates.
   Scripts are word-count checked *before* rendering, so a script that
   cannot meet the duration target is fixed in the same project instead of
   rendering a doomed video.
4. **Scenes → frames.** Fast adapters or the Film engine render in headless
   Chromium — no remote assets, no web fonts, no network requests. Turbo
   capture encodes in-page via WebCodecs and parallel chunks are joined
   without re-encoding.
5. **Frames → one compact MP4.** Captions are burned in (or muxed as a
   selectable track with an SRT sidecar), the encode targets the size
   budget, export QA runs, and `output/` holds a single MP4 named after
   the SEO publish title, plus `publish.json`.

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

## 🚀 Quickstart

**Requirements:** Python 3.10+, `ffmpeg` and `ffprobe` on `PATH`, a local
VoiceStudio backend, and Node.js 20+ for the optional engine tests. Windows is
the tested production platform; other platforms need compatible local
dependencies and have not been verified end to end.

```sh
# 1. Clone the repository
git clone https://github.com/heriberto04/VES.git
cd VES

# 2. Install Python dependencies and Chromium for Playwright
python -m pip install -r .opencode/skills/viral-explainer-studio/requirements.txt
python -m playwright install chromium

# 3. Install the bundled synthetic narrator into your local VoiceStudio
#    backend (skip only if you already have an English profile and set
#    VES_VOICE_NAME below — otherwise step 4 fails). Asks for confirmation,
#    no-op if it already exists. Start VoiceStudio first.
python .opencode/skills/viral-explainer-studio/scripts/install_bundled_voice.py

# 4. Verify your environment, then start the dashboard
python .opencode/skills/viral-explainer-studio/scripts/check_environment.py
python .opencode/skills/viral-explainer-studio/scripts/dashboard.py
```

Open **http://127.0.0.1:8768/**, enter an idea, pick a format, style and
caption mode, and press **Start creating**. The job parks in **Waiting for
AI agent**: copy the instruction on its card and paste it to your AI agent
(the one running this skill), or just ask that agent to create the video and
it will claim/author/resume the job itself. Keep the dashboard terminal
window open while jobs run. Narration and captions are generated in **English**,
whatever language the idea is typed in. When the job shows **"Exported ·
review needed"** it finished successfully — that state means automated checks
ran and editorial review is yours. Your MP4 is the single production file in `projects/<job>/output/`,
alongside the editable script, storyboard, narration, captions and quality
reports. Every finished video also gets an **SEO publish title** — keyword
first, curiosity hook, honest, ≤60 characters — written by the same AI
agent in the same step that authors the script (no extra service). The job card shows
the title, a short keyword description and tags, each with a copy button;
they persist in `output/publish.json`, the MP4 itself is renamed after the
title (e.g. `why-solar-panels-still-work-on-cloudy-days.mp4` — one file,
no duplicate), and the dashboard download uses that name.

**The way most people run it:** download the repo folder, open it in your
AI agent (OpenCode, Claude Code, Codex…), and just ask. For example, Fast:

> Use the viral-explainer-studio skill to create a long-form 16:9 video,
> "Why most coasts get two high tides per day", style lemo:transit-map,
> burned captions. Author the script and storyboard yourself from the
> brief, validate, resume the job, and monitor until it says
> "Exported · review needed". Report the publish title, the MP4 path and
> its final size. One job = one project, never create a `-v2`.

Or Film mode (any verified style, e.g. Crayon World 3D long-form):

> Use the viral-explainer-studio skill in FILM MODE to create the video
> "Why most coasts get two high tides per day", long-form 16:9, style
> lemo:crayon-world, burned captions. If the local guide library is
> missing, download it with the setup command in the brief (never copy
> the guides into VES). Create the film job, read the brief and guides,
> write the treatment, script (900–1100 words, SEO publish block) and
> bespoke scene code in `scenes/film.js`, validate to render style
> frames, inspect the contact sheet, fix scenes until each beat shows
> what the narration says, then resume. Monitor until
> "Exported · review needed" and report publish title, MP4 path, size
> and total render time. One job = one project, never a `-v2`.

> 💡 **No agent handy?** Enter the prepared topic
> **"Why Solar Panels Still Work on Cloudy Days"** (exact text) with style **Auto**
> and format **Short** to try
> the full pipeline without inference.

Prefer your own voice? Set `VES_VOICE_NAME` to the exact name of your installed
English VoiceStudio profile instead of using the bundled narrator:

```powershell
# PowerShell
$env:VES_VOICE_NAME = "My English profile"
python .opencode/skills/viral-explainer-studio/scripts/dashboard.py
```

```sh
# POSIX shell
export VES_VOICE_NAME="My English profile"
python .opencode/skills/viral-explainer-studio/scripts/dashboard.py
```

## 🖥️ Dashboard guide

![VES dashboard](docs/images/dashboard.jpg)

The dashboard is a loopback-only production desk (`127.0.0.1`, port 8768 by
default; `--port` and `--workspace` are supported):

1. **Video idea** — type your own, or **Suggest an idea** for trend-backed and
   evergreen topics.
2. **Video format** — vertical Short (9:16) or widescreen long-form (16:9).
   Each format gets its own adapted script and storyboard.
3. **Visual style** — browse the 96 Lemo-Opuscar styles with local preview
   images and their rendering status, or use the VES built-in styles.
4. **Production mode** — **Fast** (style adapters, render in minutes) or
   **Film** (bespoke scene code, 30–60 min of agent work for a short).
   Film is enabled for the 93 verified styles; the 3 ported-but-unverified
   styles stay Fast-only and the card says why.
5. **Captions** — burned in, selectable subtitles + SRT, or none; plus the
   caption-font picker (**Auto** matches the font to the style).
6. **Sound** — music bed **Auto** (picked by style family and topic), a
   manual bed, or **Off**, plus music/SFX volume sliders. SFX cues follow
   the storyboard and everything ducks under narration at −14 LUFS.
7. **Queue** — jobs run in a persistent queue with states (waiting for AI
   agent, queued, running, blocked, failed, done), retry, per-job logs and
   output links. Film cards show phases
   (treatment → style frames → scenes → correction → render), the style
   frame contact sheet, soft story-structure warnings, render progress
   with workers/ETA, the SEO publish package with copy buttons, and the
   final MP4 size. **Clear finished jobs** tidies the list while keeping
   project files. If VoiceStudio is not reachable, jobs block early with a
   clear message instead of failing after expensive authoring.

Keep the server running to process the queue; closing the browser tab does not
stop it.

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
`templates/caption-fonts.json`, and the skill picks it automatically. Override
per job with the dashboard's **Caption font** picker, or on the command line
with `--caption-font <id>` (`auto` is the default). Size, weight, outline and
shadow are tuned per font so captions stay legible inside the caption-safe
zone in both orientations; word timing and the SRT are unchanged. Selectable
subtitle tracks cannot carry a font, so the picker affects burned-in captions.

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
- **Your own voice:** set `VES_VOICE_NAME` to the exact name of an installed
  English profile you own or are authorized to use. The software looks up the
  profile ID on your local backend at runtime — no IDs are hardcoded.

## 🤖 Install in your agent

Clone or download the entire repository and open the terminal in the checkout:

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
checkout — importing `SKILL.md` alone omits the renderer and dashboard. Use a
**local, terminal-enabled** client so it can reach VoiceStudio, Chromium and
FFmpeg; hosted or chat-only clients can use the script guidance but cannot run
local production. Installing the skill does not change your agent's model
provider: for open-ended dashboard jobs, your agent itself authors the script
and scenes from the brief the dashboard writes (the brief stays on disk;
VoiceStudio and rendering stay local). There is no authoring endpoint and no
separate local model to install.

## ⚙️ Configuration

Paths are discovered at runtime; VES never rewrites its own source files and
does not require the original author's drive, account, browser cache or
profile ID. Generated files and the queue live under `projects/` in the
workspace.

| Setting | Default or purpose |
|---|---|
| `VES_WORKSPACE` | Current workspace; override to place `projects/` elsewhere. The dashboard also accepts `--workspace`. |
| `VES_VOICE_NAME` | Exact name of an installed English VoiceStudio profile. |
| `VES_VOICESTUDIO_URL` | `http://127.0.0.1:3900`; another loopback HTTP origin is supported. |
| `VES_BROWSER_EXECUTABLE` | Auto-detected system Chromium/Chrome/Edge, then Playwright's Chromium. Set a full path to override. |
| `VES_VOICESTUDIO_EXECUTABLE` | Optional override for the Windows launcher in the Node adapter. |
| `VES_WHISPERX_EXECUTABLE` | Optional override; otherwise `whisperx` is looked up on `PATH`. |
| `VES_TRENDS_REGION` | Two-letter country code for live trend research; defaults to `US`. |
| `VES_YOUTUBE_API_KEY` | Optional YouTube Data API key. Without it, **Suggest an idea** uses Google Trending Now. |
| `VES_RENDER_WORKERS` | Override parallel render workers. Default is auto-sized from cores/GPU/RAM; more workers is not always faster. |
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
├── tests/                            # Offline Python unit tests (137)
├── docs/                             # Turbo/compact-encode notes + README images
└── .opencode/skills/viral-explainer-studio/
    ├── SKILL.md                      # Agent skill definition
    ├── dashboard/                    # Local dashboard UI + style previews
    ├── engine/                       # Animation/render engine
    │   └── lemo/                     # 96 style adapters + film engines in lemo/<style>/vendor (MIT, attributed)
    ├── scripts/                      # Dashboard, agent authoring, turbo render, QA, benchmarks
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

Current suite: **137 Python tests** (1 skip where Playwright is absent) and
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
  scene) and its render is not yet faster than realtime. Some engines
  need author-supplied fonts or material (noted per style in
  `docs/film-engines.md`); some display fonts fall back to system glyphs,
  and verification frames were rendered with SwiftShader software WebGL in
  a VM, so per-engine GPU render times on real hardware are not yet
  measured for every style.
- **Trend suggestions are the one online extra.** **Suggest an idea** can
  query live trend sources; production itself — authoring brief, narration,
  render, captions, encode — stays local.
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
2. Keep the architecture rule: only the AI model is external — no CDNs, web
   fonts, remote assets or cloud calls at render time.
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
