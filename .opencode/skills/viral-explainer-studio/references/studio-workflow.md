# Studio Workflow
1. Environment audit / dependency check.
2. Research + source ledger (public web only when available/requested).
3. Script (retention-aware, spoken-natural, factual).
4. Semantic storyboard (meaning -> visuals) + style config.
5. VoiceStudio narration using the configured English profile, validate/export.
6. Timeline from actual audio durations; subtitles/cues/music/sfx plan.
7. Deterministic render (preview then production), FFmpeg assembly.
8. QA checks + bounded correction loop (max 2 passes default).
9. Deliver report + editable project.

## Project layout
`projects/<slug>/research|writing|direction|production|previews|output|reports|project.json`

## Defaults
- Local AI inference only. No cloud AI/media generation.
- Voice: set `VES_VOICE_NAME` to the exact name of an installed English profile.
- Long-form: 1920x1080 30fps. Short-form: 1080x1920 30fps.
- Preview before full production when possible.
