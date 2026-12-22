# Production dashboard

Run `python .opencode/skills/viral-explainer-studio/scripts/dashboard.py` from
the workspace. It opens a browser at `http://127.0.0.1:8768/`. Use `--no-open`
to start the server without opening a browser. Keep the server running while
jobs are active; the browser tab can be closed and reopened.

The dashboard replaces chat intake for an interactive run. **Suggest an idea**
checks Google Trending Now's public RSS on each click across the preferred
market and the U.S., Canada, U.K. and Australia. It mixes these results with
clearly labeled evergreen explainers backed by public references. The next
suggestion favors categories shown less often in the current tab.
If `VES_YOUTUBE_API_KEY` is set before launching the server, the button also
checks the official YouTube Data API regional popular-video chart. Set
`VES_TRENDS_REGION` to a two-letter country code (default `US`). The button
does not replay previously shown topics in the same tab or change the selected
style or captions. Evergreen topics remain available when live feeds return
nothing. A job submitted with an unedited suggestion keeps its source reference
in `research/trend-signal.json`.

Google's feed reports recent search spikes and estimated volumes, not absolute
search rankings across the internet. YouTube's chart is a regional sample;
reported video counts are cumulative views, not current velocity or a
forecast. Research requests use the configured region, not the user's draft.

The default cards show original posters from the pinned
Lemo-Opuscar repository and link directly to each style’s published demo.
Poster images require internet access; the dashboard, queue, and VES renders
remain local. The VES built-ins tab shows offline, locally rendered examples.
The style field accepts a built-in name, an upstream Lemo-Opuscar name, or its
`lemo:<slug>` ID. An official preview does not mean VES can yet render that
style unattended; check the status on the card.

**Start creating** adds the brief to the queue with the selected format, style
and caption mode. The Caption font picker controls burned-in captions: **Auto**
(the default) matches a bundled local font to the chosen visual style, or pick
a specific font (bold grotesque, condensed poster, serif editorial, typewriter,
rounded friendly, stencil industrial, elegant script, pixel retro, handwritten
marker, clean minimal) to override. The choice is stored on the job; jobs
queued before caption fonts existed read back as Auto. The worker prepares the project, retrieves the selected
style's reference when needed, and attempts scripting. When a matching renderer
and script are available it continues through scene planning, VoiceStudio,
captions, rendering and automated QA.
Jobs execute in submission order, one at a time, and each gets its own
project folder. The sidebar measures wait time before a job starts and
production time thereafter. The queue survives server restarts. Work that
was active when the server stopped is marked Interrupted; its project files
remain available, and submissions that were still queued continue. An
**Exported · review needed** state means there is a playable file and the
production QA report still requires review.

**Clear finished jobs** removes failed, complete and exported jobs from the
queue list. It leaves queued, running, interrupted and preparation-needed jobs
in place. All project folders, exports and logs are kept on disk.

Prepared ideas can reuse script packages. For open-ended ideas the dashboard
automatically sends the brief to OpenCode V2, using the selected model when
launched from an OpenCode session and the workspace default otherwise. It uses
OpenCode's existing sign-in. VoiceStudio narration, artwork drawing and video
encoding stay local. A separate local model is not required. To use a local
authoring endpoint instead, set `VES_DASHBOARD_MODEL_URL` and
`VES_DASHBOARD_MODEL`. Use `VES_OPENCODE_EXECUTABLE` only if the dashboard
cannot discover the V2 CLI. If the workspace default model keeps returning
errors (for example a saturated free model answering HTTP 503) even after
switching models in the OpenCode UI, pin the authoring model explicitly with
`VES_OPENCODE_MODEL=provider/model` before starting the dashboard; transient
5xx responses are retried automatically and then fall back to the default.
The author uses the [scriptwriting playbook](scriptwriting.md) and saves the
viewer promise, opening, first useful information and payoff in the script's
`retention` notes. The quoted beats must be present in the spoken draft;
their editorial effectiveness remains a review judgment. The draft still
needs to fit VES's supported scene coverage. When automatic preparation
cannot finish, the queue saves what it prepared and reports the missing local
capabilities. Use **Retry job** to retry a blocked or failed job in its original
project with the same format, style and captions. For Brick Toy, the dashboard
asks the AI to design a tabletop build for each spoken beat and validates
the brick models before narration. Retrying a Brick Toy script saved without
these models leaves the script unchanged and fills in the missing storyboard.
Blueprint and Watercolor Brush also have style-specific scene authoring.
Caption News prepares a job folder and waits for `assets/evidence.json` and
credited media before drafting. See the [evidence workflow](lemo-opuscar.md#caption-news-evidence-workflow).
Its editorial text is part of the selected visual style; the captions setting
continues to control the separate narration subtitles.
Text Flash Cuts, Manga Panels and Comic History Cartoon wait for local
artwork and its `assets/artwork.json` inventory; see the [artwork workflow](lemo-opuscar.md#imported-character-and-panel-artwork).
