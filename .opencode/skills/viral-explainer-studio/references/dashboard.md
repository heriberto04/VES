# Production dashboard — LEGACY, optional, not needed

> **Legacy.** The official workflow is chat-first: the user asks in chat,
> the AI running the skill asks only what is missing, authors and
> produces everything itself, and reports progress and results in chat
> (see `chat-first.md` and `SKILL.md`). Production does **not** depend on
> `scripts/dashboard.py` — it runs through the internal
> `scripts/chat_queue.py` engine. Do not send the user to the dashboard,
> do not use it for intake, and never park a job waiting for it.
>
> This file only documents the old dashboard for anyone who still opens
> it, e.g. as an optional read-only view of queue state. Nothing below
> is a requirement for creating a video.

Run `python .opencode/skills/viral-explainer-studio/scripts/dashboard.py` from
the workspace. It opens a browser at `http://127.0.0.1:8768/`. Use `--no-open`
to start the server without opening a browser. Keep the server running while
jobs are active; the browser tab can be closed and reopened.

Historically the dashboard replaced chat intake for an interactive run;
that is no longer the workflow. Its **Suggest an idea** button checks
Google Trending Now's public RSS on each click across the preferred
market and the U.S., Canada, U.K. and Australia. It mixes these results
with clearly labeled evergreen explainers backed by public references.
The next suggestion favors categories shown less often in the current
tab. If `VES_YOUTUBE_API_KEY` is set before launching the server, the
button also checks the official YouTube Data API regional popular-video
chart. Set `VES_TRENDS_REGION` to a two-letter country code (default
`US`). The button does not replay previously shown topics in the same tab
or change the selected style or captions. Evergreen topics remain
available when live feeds return nothing. A job submitted with an
unedited suggestion keeps its source reference in
`research/trend-signal.json`. In chat-first production the same
suggestion logic is presented in chat instead.

Google's feed reports recent search spikes and estimated volumes, not
absolute search rankings across the internet. YouTube's chart is a
regional sample; reported video counts are cumulative views, not current
velocity or a forecast. Research requests use the configured region, not
the user's draft.

The default cards show original posters from the pinned
Lemo-Opuscar repository and link directly to each style's published demo.
Poster images require internet access; the dashboard, queue, and VES renders
remain local. The VES built-ins tab shows offline, locally rendered examples.
The style field accepts a built-in name, an upstream Lemo-Opuscar name, or its
`lemo:<slug>` ID. An official preview does not mean VES can yet render that
style unattended; check the status on the card. The catalog includes 96 verified styles and 3 illustrated styles, vertical and horizontal, 10 s-30 min. The dashboard must not offer a production mode.

**Start creating** (legacy intake) adds the brief to the queue with the
selected format, style and caption mode. The Caption font picker controls
burned-in captions: **Auto** (the default) matches a bundled local font to
the chosen visual style, or pick a specific font (bold grotesque,
condensed poster, serif editorial, typewriter, rounded friendly, stencil
industrial, elegant script, pixel retro, handwritten marker, clean
minimal) to override. The choice is stored on the job; jobs queued before
caption fonts existed read back as Auto. The legacy Sound section stored
the music-bed choice (Auto/manual/Off + volumes); in chat-first
production that choice is made in chat intake instead — see
`sound-design.md`. Prepared topics queue straight into production. Every
other legacy job parks in **Waiting for AI agent**: an instruction
package is written to `projects/<job>/authoring/AUTHORING.md` (plus
`brief.json`) and the job card shows a copyable instruction. That parked
state is exactly what chat-first removes: the agent — the model running
the skill in OpenCode, Claude Code, Codex, etc. — authors the script and
storyboard itself immediately in the chat session; there is no authoring
service or endpoint, and the user is never left waiting without knowing
whether anything is being created. After the agent validates and resumes
the job, production continues through VoiceStudio, captions, rendering
and automated QA, all locally. Jobs execute in submission order, one at a
time, and each gets its own project folder. The sidebar measures wait
time before a job starts and production time thereafter. The queue
survives server restarts. Work that was active when the server stopped is
marked Interrupted; its project files remain available, and submissions
that were still queued continue. An **Exported · review needed** state
means there is a playable file and the production QA report still
requires review.

**Clear finished jobs** removes failed, complete and exported jobs from
the queue list. It leaves queued, running, interrupted and
preparation-needed jobs in place. All project folders, exports and logs
are kept on disk.

Prepared ideas reuse script packages and skip authoring. For open-ended
ideas the agent authors the job through `scripts/agent_authoring.py`
(internal briefs; in chat-first production jobs are created and driven
through `scripts/chat_queue.py` — `intake` / `create-batch` / `run` /
`status` / `resume`):

```
python scripts/agent_authoring.py list                 # pending jobs
python scripts/agent_authoring.py create --topic "..." --format long-form --style lemo:crayon-world --captions burned
python scripts/agent_authoring.py claim <job-id>       # legacy dashboard pickup
python scripts/agent_authoring.py validate <job-id>    # authored files check
python scripts/agent_authoring.py resume <job-id>      # queue narration/render/QA
```

The brief names the exact files to write (`writing/script.json` with
retention notes and the SEO `publish` block, plus a storyboard file or a
`styleScene` embedded in every section), the style's scene direction and
example model, schemas, playbooks, and the validate/resume commands.
Validation errors return the job to authoring with the specifics in its
brief; the queue never crashes on authored files, and in chat-first
production the agent fixes them in the same project and resumes the same
job without involving the user. The scriptwriter follows the
[scriptwriting playbook](scriptwriting.md); retention
hook/first-value/payoff must quote the narration in order.
Caption News needs `assets/evidence.json` and credited media; see the
[evidence workflow](lemo-opuscar.md#caption-news-evidence-workflow). That
evidence is real material only the user can supply, so in chat-first
production the agent asks for it in chat and keeps producing other batch
videos meanwhile. Its editorial text is part of the selected visual
style; the captions setting continues to control the separate narration
subtitles.
