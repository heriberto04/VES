# VoiceStudio Integration (Viral Explainer Studio)

## Selected method (verified, primary)
**Local VoiceStudio HTTP backend** (real local app backend, no cloud TTS).
- Start your local VoiceStudio installation. The default backend is `http://127.0.0.1:3900`; set `VES_VOICESTUDIO_URL` for another loopback origin.
- Query `/health` and `/profiles` on that backend. Select an installed English profile with `VES_VOICE_NAME`, or use the default name `El Narrador - Ingles` if it exists locally. If it does not, offer `scripts/install_bundled_voice.py`, which installs the bundled synthetic narrator from `assets/voices/` into the local backend after user confirmation; never install it silently.
- Generation endpoint (verified): `POST http://127.0.0.1:3900/generate` as `multipart/form-data` with fields: `text`, `profile_id`, `language`, `instruct`, `speed`, `steps`, `format`, `trim_engine_silence`; returns WAV bytes (`audio/wav`).
- Also available: local OpenCode MCP tools `tools.voicestudio.*` (used successfully for smoke generation). Adapter/scripts should prefer local backend endpoint for deterministic file export; MCP is an acceptable local fallback.

## Why this method
- Direct, scriptable, local, and verifiable (HTTP status + ffprobe validation).
- No UI selector brittleness; no cloud APIs; uses the actual VoiceStudio engine installed locally.

## Fallback (not implemented as automation)
If backend/MCP unavailable, use desktop UI automation against running VoiceStudio window. Do **not** guess selectors; inspect live UI first. Adapter interface remains stable.

## Mandatory workflow per narration job
1. Detect/connect (`/health`, `/profiles`).
2. Resolve the exact configured English voice by name. Profile IDs are assigned per installation and are never shared in the skill.
3. Set/verify `language=English` for every segment generation.
4. Enter approved narration text only (no stage directions/citations).
5. Generate and wait for completion.
6. Save to `projects/<name>/production/narration/segments/` and master `narration-master.wav`.
7. Validate with ffprobe (exists, non-empty, duration>0, parseable).
8. Write `narration-manifest.json` (voice, voiceId, language, text, file, duration, status, errors).

## Long scripts
- Split on sentence/paragraph boundaries under char limit (default 700-1200).
- Generate per segment with same voice/language; verify before every segment.
- Concatenate with FFmpeg (silence gap configurable). No rewriting.
- Actual measured master duration drives timeline.

## Failure handling
- Stop narration stage on failure; preserve script/storyboard/renders.
- Record manifest error; never silently switch voice/provider/cloud.
