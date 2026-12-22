# Viral Explainer Studio

An [Agent Skills](https://agentskills.io/) skill for producing locally narrated
explainer videos and Shorts. It includes a dashboard, a persistent production
queue, scriptwriting guidance, storyboarding, a browser renderer, captions
and export checks. It also runs directly from a terminal without an agent.

## What it does

- **Dashboard:** enter an idea or use **Suggest an idea** for a mix of live
  search trends from several markets, sourced evergreen explainers, and the
  regional YouTube popular-video chart when configured. Select a
  vertical Short or widescreen long-form video, choose a style and caption
  mode, and queue more videos while the current one runs. Keep the server
  running to process the queue; closing the tab does not stop it. Use
  **Clear finished jobs** to remove failed and exported entries from the list
  while keeping their project files.
- **Script and direction:** develop a viewer promise, hook, early evidence
  and payoff; plan narration-led scenes for the selected orientation.
- **Production:** synthesize English narration in local VoiceStudio, time the
  edit to the measured audio, and render through Chromium and FFmpeg. Styles
  that require real 3D use WebGL 2 and share the normal captions and export pipeline. Frames
  stream over a JPEG pipe by default. CPU encoding works without an NVIDIA
  GPU; optional NVENC is probed and can fall back to CPU. Supports
  1080×1920 and 1920×1080 at 30 fps, burned-in captions, selectable subtitles
  with an SRT sidecar, or no captions.
- **Review:** check media and sample timing, layout, geometry, motion and
  scene repetition. An exported preview or passed media check is not a
  substitute for editorial review and listening.

## Install in your agent

Clone or download the entire repository. Open the terminal in the checkout:

| Client | Install command | Invoke |
|---|---|---|
| OpenCode | Already included in `.opencode/skills/`; open this checkout as a workspace | Ask OpenCode to use `viral-explainer-studio` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `python install_skill.py claude` | `/viral-explainer-studio` |
| [Codex CLI, IDE or desktop](https://developers.openai.com/codex/build-skills) | `python install_skill.py codex` | `$viral-explainer-studio` or select it from Skills |
| [Hermes Agent](https://hermesagent.com/docs/user-guide/features/skills) | `python install_skill.py hermes` | `/viral-explainer-studio` |
| Other Agent Skills clients | `python install_skill.py other --skills-dir "<client skills directory>"` | Use the client's skill selector or its documented invocation method |

Claude Code and Codex install into the current workspace by default.
Add `--workspace "<path>"` for a different workspace. Hermes installs to
`$HERMES_HOME/skills` (or `~/.hermes/skills`), or use `--workspace` to
install into a Git project's `.hermes/skills/` and use Hermes's normal project
trust workflow. To install OpenCode into another workspace, run
`python install_skill.py opencode --workspace "<path>"`.

The installer copies supporting files as well as `SKILL.md`, does not install
dependencies, and refuses to overwrite an existing skill. Install from the
full checkout; importing `SKILL.md` alone omits the renderer and dashboard.
Use a **local terminal-enabled** client so it can reach VoiceStudio, Chromium and
FFmpeg on the machine running VES. Hosted or chat-only clients that cannot
reach those tools can use the script guidance, but cannot run local production.
For open-ended dashboard jobs, **Start creating** uses OpenCode V2's existing
model and sign-in for script and scene authoring. The selected provider receives
the brief; VoiceStudio and video rendering stay local. Install no separate local
model unless you specifically want to use one. An optional loopback authoring
endpoint can override OpenCode. Installing the skill does not change the
agent's model provider.

## Get started

1. Open the workspace where you want to create videos, and launch your local
   agent there if using one. The commands below use the bundled skill path;
   when using an installed copy, use the path printed by `install_skill.py`.
2. Install Python 3.10 or later and put `ffmpeg` and `ffprobe` on `PATH`.
   Start the compatible local VoiceStudio app/backend and select a voice
   profile that you own or are authorized to use. Node.js 20 or later is
   needed for the optional Node adapter and engine tests.
3. From the workspace root, install the Python dependencies into your
   environment and install Chromium for Playwright if you don't already
   have a compatible browser:

   ```sh
   python -m pip install -r .opencode/skills/viral-explainer-studio/requirements.txt
   python -m playwright install chromium
   ```

4. Choose an **English** VoiceStudio profile. The skill ships an optional
   synthetic narrator voice (`El Narrador - Ingles`, the default name); with
   VoiceStudio running, install it into your local backend only if you want
   to use it:

   ```sh
   python .opencode/skills/viral-explainer-studio/scripts/install_bundled_voice.py
   ```

   It asks for confirmation first and does nothing if the profile already
   exists. Prefer your own voice? Set `VES_VOICE_NAME` to the exact name of
   your installed English profile instead. The software looks up the ID on
   your local backend. For example, in PowerShell:

   ```powershell
   $env:VES_VOICE_NAME = "My English profile"
   python .opencode/skills/viral-explainer-studio/scripts/check_environment.py
   python .opencode/skills/viral-explainer-studio/scripts/dashboard.py
   ```

   In a POSIX shell, use `export VES_VOICE_NAME="My English profile"` before
   running the same Python commands. Launch your agent from a terminal with
   these settings so the skill inherits them. For Hermes, use a local
   terminal backend and pass the `VES_*` variables through if needed.

Invoke the skill in your agent, or open the dashboard directly with the
command above. It listens on `http://127.0.0.1:8768/` by default.
Generated files and the queue are stored under `projects/` in the workspace.
Each job has its own project folder with editable script and storyboard files,
narration, captions, quality reports and the MP4 under `output/`. To try the
pipeline without a local writing model, enter the prepared topic **Why Solar
Panels Still Work on Cloudy Days** with style **Auto**. See the
[user guide](.opencode/skills/viral-explainer-studio/docs/USER_GUIDE.md)
for direct production commands and
[troubleshooting](.opencode/skills/viral-explainer-studio/docs/TROUBLESHOOTING.md)
for common setup issues.

## Local paths and overrides

The skill discovers paths at runtime. It does not rewrite its source files
or require the original author's drive, account, browser cache, or profile ID.

| Setting | Default or purpose |
|---|---|
| `VES_WORKSPACE` | Current workspace; override it to place `projects/` elsewhere. The dashboard also accepts `--workspace`. |
| `VES_VOICE_NAME` | Exact name of an installed English VoiceStudio profile. |
| `VES_VOICESTUDIO_URL` | `http://127.0.0.1:3900`; another loopback HTTP origin is supported. |
| `VES_BROWSER_EXECUTABLE` | Auto-detected system Chromium/Chrome/Edge, then Playwright's installed Chromium. Set a full executable path to override. |
| `VES_VOICESTUDIO_EXECUTABLE` | Optional override for the Windows launcher in the Node adapter. |
| `VES_WHISPERX_EXECUTABLE` | Optional override; otherwise look for `whisperx` on `PATH`. |
| `VES_DASHBOARD_MODEL_URL`, `VES_DASHBOARD_MODEL` | Optional loopback chat-completions endpoint and model ID for custom dashboard scripts. |
| `VES_OPENCODE_EXECUTABLE` | Optional path to the OpenCode V2 CLI if desktop/PATH detection is unavailable. |
| `VES_TRENDS_REGION` | Two-letter country code for live trend research; defaults to `US`. |
| `VES_YOUTUBE_API_KEY` | Optional YouTube Data API key. Without it, **Suggest an idea** uses Google Trending Now. |

Optional faster-whisper alignment takes an explicit path to a locally installed
model with `produce.py --align-model`. The dashboard accepts `--port` if
another local service or workspace already uses port 8768.

## Coverage

Prepared ideas can run without inference. For other ideas, the dashboard uses
OpenCode to author the script and scenes; the chosen style still needs a
compatible renderer. The 99 Lemo-Opuscar entries are
discoverable. Urban Sketch, Data Storytelling, Watercolor Brush and WebGL 2
Brick Toy have limited local adapters; no Lemo adapter is marked Ready.
Run `python .opencode/skills/viral-explainer-studio/scripts/lemo_styles.py coverage`
to check local status. Official poster previews require internet
access; locally rendered built-in previews are available offline.

Windows is the tested production platform. Other platforms need compatible
local dependencies and have not been verified end to end.

## License and credits

Original code and documentation are under the [MIT License](LICENSE).
Third-party components and media retain their own terms. The style catalog
and linked official previews are credited to **Lemo-Opuscar by Lemomo
(LemoLab)**; the adapted easing code retains its original MIT notice.
Map outlines use **Natural Earth** public-domain data. Local narration runs
through **VoiceStudio**, supplied by the user. See the
[third-party notices](.opencode/skills/viral-explainer-studio/docs/THIRD_PARTY_NOTICES.md)
for upstream references and licensing details.

This repository does not include VoiceStudio, voice recordings, model weights,
project exports or upstream demo films.
