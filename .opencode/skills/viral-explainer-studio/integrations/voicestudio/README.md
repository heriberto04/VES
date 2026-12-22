# VoiceStudio Integration

## Local setup
- Start VoiceStudio and choose an English profile installed on your machine.
- Set `VES_VOICE_NAME` to its exact name. If unset, the default name is `El Narrador - Ingles`: a synthetic narrator voice bundled under `assets/voices/` that `scripts/install_bundled_voice.py` can optionally install into the local backend (with confirmation; idempotent).
- The default backend is `http://127.0.0.1:3900`; `VES_VOICESTUDIO_URL` can select another loopback origin.
- For the optional Windows app launcher in the Node adapter, set `VES_VOICESTUDIO_EXECUTABLE` if VoiceStudio is outside its standard install locations.

## Control method used by this skill
**Primary:** local backend HTTP endpoint `POST /generate` (multipart form). This is actual VoiceStudio local inference, no cloud.
- Required fields: `text`, `profile_id`, `language=English`, `instruct` (use profile default), `format=wav`.
- Response: WAV bytes.
- Script: `scripts/generate_narration.py` (splits long scripts, verifies voice/language per segment, writes manifest, validates with ffprobe, concatenates master).

**Acceptable local fallback:** `tools.voicestudio.generate_speech` MCP tool (same local app). 

## Not used / why
- Cloud TTS APIs: disallowed.
- Browser/UI automation: not required because backend is local and verifiable; only fallback if backend unavailable.
- Python `requests` not required; adapter/script uses stdlib `urllib`.

## Operational checks
```sh
python .opencode/skills/viral-explainer-studio/scripts/check_environment.py
```

## Failure modes
- Backend unreachable: start VoiceStudio app; rerun.
- Voice missing: stop and report (no substitution).
- Generation endpoint shape changes: inspect local router source under VoiceStudio install and update adapter; keep manifest/error.
