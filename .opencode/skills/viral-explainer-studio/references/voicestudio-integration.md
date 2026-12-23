# VoiceStudio Integration (Viral Explainer Studio)

## Selected method (verified, primary)
**Local VoiceStudio HTTP backend** (real local app backend, no cloud TTS).
- Start your local VoiceStudio installation. The default backend is `http://127.0.0.1:3900`; set `VES_VOICESTUDIO_URL` for another loopback origin.
- Query `/health` and `/profiles` on that backend. Narration language is `es` or `en`. English: select an installed English profile with `VES_VOICE_NAME`, or use the default name `El Narrador - Ingles` if it exists locally; if it does not, offer `scripts/install_bundled_voice.py`, which installs the bundled synthetic narrator from `assets/voices/` into the local backend after user confirmation; never install it silently. Spanish: use `VES_VOICE_NAME_ES`/`--voice-name` when set, else cast a Spanish narrator (`El Narrador - Espanol` default when it exists, else the best-matching Spanish profile) — never the English narrator.
- Generation endpoint (verified): `POST http://127.0.0.1:3900/generate` as `multipart/form-data` with fields: `text`, `profile_id`, `language`, `instruct`, `speed`, `steps`, `format`, `trim_engine_silence`; returns WAV bytes (`audio/wav`).
- Also available: local OpenCode MCP tools `tools.voicestudio.*` (used successfully for smoke generation). Adapter/scripts should prefer local backend endpoint for deterministic file export; MCP is an acceptable local fallback.

## Why this method
- Direct, scriptable, local, and verifiable (HTTP status + ffprobe validation).
- No UI selector brittleness; no cloud APIs; uses the actual VoiceStudio engine installed locally.

## Fallback (not implemented as automation)
If backend/MCP unavailable, use desktop UI automation against running VoiceStudio window. Do **not** guess selectors; inspect live UI first. Adapter interface remains stable.

## Mandatory workflow per narration job
1. Detect/connect (`/health`, `/profiles`).
2. Resolve the exact voice for the video language by name/casting (`scripts/voice_casting.py`: gender/age/language are hard auto-cast constraints; profile language comes from metadata, else an explicit language word in name/description — a Spanish name alone is not a Spanish voice). Profile IDs are assigned per installation and are never shared in the skill.
3. Set/verify `language=Spanish|English` matching the video for every segment generation.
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

## Creating a missing voice (e.g. the first Spanish narrator)
- Repo-verified API evidence: profile creation is `POST /profiles` multipart with `name`, `language`, `kind=clone`, `ref_audio` (and optional `ref_text`) — see `scripts/install_bundled_voice.py`. No documented designed-voice creation by gender/age/language options exists in this repo, so VES never guess-creates a profile with invented fields.
- When casting finds no profile matching gender/age/language, it stops with a needs-confirmation `voice_creation` proposal: proposed profile name (Spanish narrator: `El Narrador - Espanol`), language, gender, age, description/instruct, exact VoiceStudio selections (voice creator / default voices: select language Spanish, gender, age; save with the proposed name), and chat options (create it and say "listo", explicitly override to an existing profile, or change language/character).
- After the user creates it, re-list `GET /profiles` and verify the profile exists with the requested language before re-casting; never assign another-language voice silently in the meantime.

## Failure handling
- Stop narration stage on failure; preserve script/storyboard/renders.
- Record manifest error; never silently switch voice/provider/cloud.
