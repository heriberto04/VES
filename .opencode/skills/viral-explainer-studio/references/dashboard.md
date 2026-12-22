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
and caption mode. The worker prepares the project, retrieves the selected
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

Prepared ideas use local script packages and the existing `produce.py`
pipeline. Open-ended ideas can use an optional local OpenAI-compatible
chat model: set `VES_DASHBOARD_MODEL_URL` to its **loopback** chat completions
URL and `VES_DASHBOARD_MODEL` to its model ID before starting the server.
The model uses the [scriptwriting playbook](scriptwriting.md) and saves the
viewer promise, opening, first useful information and payoff in the script's
`retention` notes. The quoted beats must be present in the spoken draft;
their editorial effectiveness remains a review judgment. The draft still
needs to fit VES's supported scene coverage. When automatic preparation
cannot finish, the queue saves what it prepared and reports the missing local
capabilities. Such jobs can resume in place after their project has an
authored `writing/script.json` and the chosen renderer is installed.
