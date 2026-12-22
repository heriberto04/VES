# Development Log

## 2026-12-21 — Dynamic style integration

- Added the offline 99-style Lemo-Opuscar catalog, topic recommendations,
  treatment-before-demo reference workflow, and version-checked local adapters.
  Urban Sketch and Data Storytelling are **Limited**; no adapter is **Ready**.
- Rendered Urban Sketch long-form
  (5:50, 1920×1080), Urban Sketch Short
  (0:46, 1080×1920), and Data Storytelling Short
  (0:52, 1080×1920). All are 30 fps. The same Urban Sketch adapter rendered
  both formats offline. All three used English `El Narrador - Ingles`,
  the JPEG pipe and NVENC; the libx264 path passed regression renders.
- All three passed full decode, continuous browser playback, and sampled
  decoded narration comparison. The complete suite passed **64/64** tests.
- **Not production ready:** the long cut had 10 distinct encoded scenes out
  of 44. The data Short retained static chart holds. Estimated caption
  timing flagged 3/141 long-form cues, 0/19 Urban Sketch Short cues, and
  6/21 Data Storytelling cues after correction. Human listening and final
  editorial approval remain open.

## 2026-12-19
- Audited environment (Windows 11, Node v25, Python 3.10, FFmpeg 8.1.2, RTX 4060 Ti 8GB, 32GB RAM). Confirmed NVENC available and Edge/Playwright present.
- Verified the local VoiceStudio backend and English voice selection by name.
- Verified real narration generation locally (MCP smoke test + HTTP `/generate` multipart endpoint). Saved/validated WAV audio via ffprobe.
- Built skill scaffold: SKILL.md, references, schemas, templates, scripts, engine template, VoiceStudio adapter docs/script.
- Implemented working demo pipeline for `projects/demo-why-satellites-fall/`:
  - research/sources + script + storyboard + style config
  - VoiceStudio narration generation (English, El Narrador - Ingles) with manifest + ffprobe validation
  - timeline builder from actual narration duration
  - Playwright+Canvas deterministic frame renderer + FFmpeg assembly
  - QA checks (ffprobe metadata, resolution/fps/duration, audio stream, silence/black/freeze sample, narration voice/language manifest)
- Rendered and QA-passed preview outputs for short-form (720x1280) and long-form (1280x720 preview / 1920x1080 production target supported).

## Known gaps at the December 19 baseline
- Add automated correction-loop orchestrator (apply fixes then re-render/recheck).
- Add richer scene components/animations and chart/data import.
- Add optional word-level subtitle alignment when a local alignment tool is installed; current subtitles are proportional timing.
- Add desktop UI automation fallback for VoiceStudio only if backend/MCP unavailable.
- Add tests for timeline builder, segmentation, manifest validation, and render smoke.
