<div align="center">

# 🎬 Viral Explainer Studio

**Turn one idea into a narrated, captioned explainer video — rendered entirely on your machine.**

An [Agent Skills](https://agentskills.io/) skill with a local dashboard, a persistent
production queue, **99 visual styles**, style-matched caption fonts and a fully local
render pipeline. The only external piece is the AI model that writes the script,
storyboard and scene code; narration, animation, rendering, captions and encoding
all run locally.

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
- [🎨 The 99 styles](#-the-99-styles)
- [🧠 How it works](#-how-it-works)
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
- **🎨 99 visual styles** — every style in the Lemo-Opuscar catalog has a working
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
- **🎞️ Fully local rendering** — Chromium renders the animated scenes, FFmpeg
  encodes the MP4 (CPU works everywhere; optional NVENC is probed with CPU
  fallback). Output is 1080×1920 or 1920×1080 at 30 fps, with burned-in
  captions, a selectable subtitle track plus SRT sidecar, or no captions.
- **🎬 Film mode (Crayon World 3D)** — bespoke scene code per movie over
  the ported MIT crayon engine, directed from the upstream guides in your
  own local library copy, with style frames and a contact sheet on the job
  card before the full render. This is the mode that matches the official
  style gallery; fast mode (adapters, minutes) remains for all 99 styles.
  Film mode costs roughly 30–60 minutes of agent work for a short film.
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

## 🎨 The 99 styles

All 99 entries of the Lemo-Opuscar catalog render locally today
(**99 Limited / 0 unavailable**). "Limited" is an honest label, not a broken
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
<summary><strong>🖼️ Full contact sheet — all 99 styles, landscape</strong></summary>

![All 99 styles](docs/images/styles-contact-sheet.jpg)

</details>

<details>
<summary><strong>🧍 Figures and characters close-up</strong></summary>

Composite figures are drawn as single, correctly proportioned forms — the shared
kit person is anatomically proportioned, and styles that need real characters
draw their own (rubber-hose star, pixel sprites, dancing silhouettes, jointed
stick figure, game-show contestant, HD-2D hero, midcentury stride).

![Figures close-up](docs/images/figures.jpg)

</details>

## 🧠 How it works

The architecture rule is simple: **the AI model is the only external
dependency.** It executes the plan and creates the script, the storyboard and
the code that generates the images and scenes. Everything else — render
engine, video, elements, scenes, animations, narration, captions, encoding —
runs on your machine, offline.

```mermaid
flowchart LR
    A["💡 Your idea"] --> B["🖥️ Dashboard<br/>127.0.0.1:8768"]
    B --> C["🤖 AI model (external)<br/>script · storyboard · scene code"]
    C --> D["🎙️ VoiceStudio (local)<br/>narration"]
    D --> E["🎞️ Chromium render (local)<br/>99 style adapters"]
    E --> F["🔤 Captions (local)<br/>style-matched fonts"]
    F --> G["🎬 FFmpeg encode (local)"]
    G --> H["📦 MP4 + SRT<br/>projects/&lt;job&gt;/output/"]
```

1. **Idea → script.** The dashboard (or your agent) develops a viewer promise,
   hook, early evidence and payoff, then plans narration-led scenes for the
   selected orientation.
2. **Script → narration.** VoiceStudio synthesizes the English narration
   locally; the timeline is built from the measured audio, not estimates.
3. **Scenes → frames.** The selected style adapter renders each animated scene
   in headless Chromium — procedural elements, no remote assets, no web fonts,
   no network requests.
4. **Frames → video.** Captions are burned in (or muxed as a selectable track
   with an SRT sidecar) and FFmpeg encodes the final MP4, followed by export
   quality checks.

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
3. **Visual style** — browse the 99 Lemo-Opuscar styles with local preview
   images and their rendering status, or use the VES built-in styles.
4. **Captions** — burned in, selectable subtitles + SRT, or none; plus the
   caption-font picker (**Auto** matches the font to the style).
5. **Queue** — jobs run one at a time in a persistent queue with states
   (queued, running, blocked, failed, done), retry, per-job logs and output
   links. **Clear finished jobs** tidies the list while keeping project files.
   If VoiceStudio is not reachable, jobs block with a clear message instead of
   failing silently.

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
| Handwritten marker | Permanent Marker | Chalkboard, manga, sketchnotes |
| Clean minimal | Inter | Dataviz, transit maps, UI |

Every one of the 99 styles (plus the built-ins) is mapped to a matching font in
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
├── tests/                            # Offline Python unit tests
├── docs/images/                      # README images (rendered by VES itself)
└── .opencode/skills/viral-explainer-studio/
    ├── SKILL.md                      # Agent skill definition
    ├── dashboard/                    # Local dashboard UI + style previews
    ├── engine/                       # Animation/render engine
    │   └── lemo/                     # 99 style adapters (adapter.json + renderer)
    ├── scripts/                      # Dashboard server, production pipeline, QA
    ├── templates/                    # Style catalog, caption-font mapping, config
    ├── assets/
    │   ├── fonts/                    # 10 bundled caption fonts + licenses
    │   └── voices/                   # Optional synthetic narrator reference
    ├── references/                   # Authoring and integration references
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

CI runs both suites on every push and pull request. Useful audits while
developing styles:

```sh
# Coverage: which styles render, and each one's documented limitation
python .opencode/skills/viral-explainer-studio/scripts/lemo_styles.py coverage

# Environment sanity check (VoiceStudio, browser, FFmpeg, voice profile)
python .opencode/skills/viral-explainer-studio/scripts/check_environment.py
```

## ⚠️ Limitations

- **Styles are "Limited", honestly.** All 99 render end to end, but subsets are
  documented per adapter. Styles whose reference look depends on licensed
  footage/photography, character artwork, datasets, style audio/foley or true
  3D/camera passes are only as good as the local assets you supply; VES
  implements the workflow and procedural fallbacks instead of faking them.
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

Directions the project is heading (not promises): closing more of the
documented Limited subsets where they can be done procedurally and honestly,
richer style-native characters, and broader platform verification.

Contributions are welcome:

1. Fork the repo and create a branch.
2. Keep the architecture rule: only the AI model is external — no CDNs, web
   fonts, remote assets or cloud calls at render time.
3. Style work must be original implementations; upstream style definitions are
   references, and their code/assets are not copied in.
4. Render and visually inspect your change in both orientations, keep the
   tests green, and update coverage metadata honestly — never claim a style is
   verified without render evidence.
5. Open a pull request describing what changed and how you verified it.

Found a bug or have a style request? Open an issue with your platform, the
style involved and, if possible, a frame showing the problem.

## 📄 License

Original code and documentation are under the [MIT License](LICENSE).
Third-party components and media retain their own terms — see the
[third-party notices](.opencode/skills/viral-explainer-studio/docs/THIRD_PARTY_NOTICES.md)
and [`assets/fonts/FONTS.md`](.opencode/skills/viral-explainer-studio/assets/fonts/FONTS.md)
for font licenses. This repository does not include VoiceStudio, model
weights, project exports or upstream demo films; the one bundled voice
reference is a synthetic narrator created for this project.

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
      <sub>Style adapters, polish, dashboard & docs</sub>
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

- **Lemo-Opuscar by Lemomo (LemoLab)** — the 99-style catalog and style
  definitions this project adapts; adapted easing code retains its original
  MIT notice.
- **Natural Earth** — public-domain map outlines.
- **VoiceStudio** — the local narration backend (supplied by the user).
- The open-license font authors behind the bundled caption fonts.

<div align="center">

**If VES helps you ship videos, consider giving it a ⭐ — it genuinely helps.**

</div>

## ⭐ Star history

[![Star History Chart](https://api.star-history.com/svg?repos=heriberto04/VES&type=Date)](https://star-history.com/#heriberto04/VES&Date)
