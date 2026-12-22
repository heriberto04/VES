# Troubleshooting
- **VoiceStudio not reachable**: launch VoiceStudio app; confirm `http://127.0.0.1:3900/health` returns ok. Adapter fails loudly (no silent fallback).
- **Voice missing**: set `VES_VOICE_NAME` to the exact name of a local English VoiceStudio profile, then run `scripts/check_environment.py`.
- **Playwright/Edge**: set `--browser-executable` to Edge/Chrome path. Python Playwright must be installed.
- **NVENC fails**: renderer falls back to libx264.
- **Audio/video drift**: regenerate timeline from actual narration duration (`build_timeline.py`), then re-render.
- **Render OOM**: use `--quality preview`, lower `sceneConcurrency`, render scenes individually.
