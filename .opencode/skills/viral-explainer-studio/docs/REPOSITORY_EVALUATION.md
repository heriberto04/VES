# Repository Evaluation

This is an early evaluation, kept for historical context. For the files and
attributions in this release, see [Third Party Notices](THIRD_PARTY_NOTICES.md).

## Scope
Evaluated both requested repos before integration. Goal: selectively reuse/adapt compatible, license-safe pieces into the existing `viral-explainer-studio` skill (no blind replacement).

## Repository A: Lemo-Opuscar
- URL: https://github.com/lemomo-ai/lemo-opuscar
- Clone attempt (2026-12-19, shallow): failed twice with `fatal: remote did not send all necessary objects` / not-a-valid-repo state in temp clone dirs (`$env:TEMP/ves-repo-eval/lemo-opuscar*`). No source files were checked out.
- Actual inspected contents: none (clone incomplete). No code, package manifest, or license file available locally for review.

### License / reuse decision
- **Status: UNKNOWN (not verified).** Because source/license could not be inspected, no code/docs/prompts/assets were copied or adapted from Lemo-Opuscar.
- Action required before reuse: successful clone + file-level license audit (MIT vs CC BY-NC or mixed), then selective extraction.

### Compatibility / feature assessment (blocked)
- Requested evaluation areas (Canvas/WebGL, Playwright/headless rendering, timeline/scene architecture, camera/transitions, audio/subtitle sync, music/SFX, FFmpeg assembly, performance/caching): **not verifiable from source** due to clone failure.
- No dependencies/conflicts identified because no manifests were available.

### Integration result
- **Integrated:** none.
- **Rejected (for now):** entire repository integration/import. Reason: unavailable source + unverified license.
- **Existing components modified because of Lemo-Opuscar:** none.

## Repository B: YouTube Agent Skill
- URL: https://github.com/Jakeschincariol/youtube-agent-skill
- Local clone: `$env:TEMP/ves-repo-eval/youtube-agent-skill` (inspected).
- License: MIT (`LICENSE`, Copyright (c) 2026 Jake Schincariol). Compatible for reuse with attribution/notice preservation.
- Dependencies: Python stdlib only for inspected tools (`hooks.json` data + Python scripts). No npm deps.

### Relevant files/features inspected
- `README.md` - workflow overview; confirms local scripts, no publish/API claims.
- `skills/yt-script/SKILL.md`, `skills/yt-script/hooks.json`, `skills/yt-script/hookscore.py` - hook formulas + heuristic hook scoring.
- `skills/yt-viral/SKILL.md`, `skills/yt-viral/swipe.py` - outlier ranking by own-channel median multiple.
- `skills/yt-retention/SKILL.md`, `skills/yt-retention/retention.py` - retention CSV cliff/hook-leak analysis.
- `skills/yt-shorts/SKILL.md` - Shorts repurposing rules.
- `skills/yt-package/title.py` (and skill) - title/thumbnail packaging lint.
- `skills/yt-chapters/chapters.py` - chapter validation from transcript.
- `skills/yt-seo/SKILL.md`, `skills/yt-plan/SKILL.md`, `skills/yt-audit/SKILL.md` - planning/SEO/audit guidance.

### Compatibility findings
- **Compatible with Windows/local environment:** pure Python/stdin/stdout scripts; no external services required.
- **Fit with existing skill:** useful as research/packaging/optimization helpers inside Viral Explainer Studio workflow.
- **Conflicts:** naming/command style (`yt-*`) differs; avoid creating separate skill. License requires preserving MIT notice when copying/adapting code.

### Integration decision (selective)
**Integrated/adapted (small, high-value):**
- Reused concept + adapted local helper scripts (MIT-attributed) for:
  - hook scoring (from `hookscore.py` concept) 
  - retention CSV analysis (from `retention.py` concept)
  - title/thumbnail/package lint (from `title.py` concept)
  - chapters validation helper
- Added reference docs mapping YouTube workflow into Viral Explainer Studio (research/idea/hook/script/shorts/SEO/audit) without creating a second skill.
- Added MIT attribution/notice in `docs/THIRD_PARTY_NOTICES.md` and in adapted script headers.

**Referenced only (no code copy needed):**
- `yt-viral` outlier method (manual/public-data workflow) documented in references; no scraper added.
- `yt-shorts` repurposing rules documented; existing Shorts adaptation flow retained.
- `yt-plan`, `yt-seo`, `yt-audit` guidance distilled into reference/checklist.

**Rejected / not integrated now:**
- Full plugin/marketplace structure (`.claude-plugin`) and all `yt-*` SKILL command surfaces as separate commands (would create disconnected/duplicate skill UX).
- Any automated YouTube scraping/login flows (not needed; repo also advises read-only/public collection).
- `swipe.py` direct import unchanged not required yet; method documented and can be added as a helper if needed.

### Modifications made to existing components
- `SKILL.md` updated to include YouTube research/packaging/optimization stage pointers (same skill).
- `docs/THIRD_PARTY_NOTICES.md` updated with MIT attribution for YouTube Agent Skill.
- New scripts added under `scripts/youtube/` (adapted, MIT notice preserved).
- New reference: `references/youtube-growth-playbook.md`.

## Safety/licensing notes
- No Lemo-Opuscar code/docs copied.
- No CC BY-NC material copied.
- No external AI APIs/services added.
- All integrated code remains local/offline.
