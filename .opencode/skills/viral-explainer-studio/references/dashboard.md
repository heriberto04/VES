# Production dashboard

Run `python .opencode/skills/viral-explainer-studio/scripts/dashboard.py` from
the workspace. It opens a browser at `http://127.0.0.1:8768/`. Use `--no-open`
to start the server without opening a browser. Keep the server running while
jobs are active; the browser tab can be closed and reopened.

The dashboard replaces chat intake for an interactive run. **Suggest an idea**
cycles through prepared ideas for the current format and selects their
compatible style. The default cards show original posters from the pinned
Lemo-Opuscar repository and link directly to each style’s published demo.
Poster images require internet access; the dashboard, queue, and VES renders
remain local. The VES built-ins tab shows offline, locally rendered examples.
The style field accepts a built-in name, an upstream Lemo-Opuscar name, or its
`lemo:<slug>` ID. An official preview does not mean VES can yet render that
style unattended; check the status on the card.

**Start creating** persists the brief and frees the form for another video.
Jobs execute in submission order, one at a time, and each gets its own
project folder. The sidebar measures wait time before a job starts and
production time thereafter. The queue survives server restarts. Work that
was active when the server stopped is marked Interrupted; its project files
remain available, and submissions that were still queued continue. An
**Exported · review needed** state means there is a playable file and the
production QA report still requires review.

Prepared ideas use local script packages and the existing `produce.py`
pipeline. Open-ended ideas can use an optional local OpenAI-compatible
chat model: set `VES_DASHBOARD_MODEL_URL` to its **loopback** chat completions
URL and `VES_DASHBOARD_MODEL` to its model ID before starting the server.
The model uses the [scriptwriting playbook](scriptwriting.md) and saves the
viewer promise, opening, first useful information and payoff in the script's
`retention` notes. The quoted beats must be present in the spoken draft;
their editorial effectiveness remains a review judgment. The draft still
needs to fit VES's supported scene coverage. Styles without
a compatible adapter or topics that cannot be drafted locally appear as
**Needs preparation**; the queue continues. Use the skill's normal authoring
and integration workflow for these jobs.
