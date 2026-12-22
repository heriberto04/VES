# Installation

## Prerequisites
- OpenCode installed
- Node.js 20+ for the optional Node adapter or engine tests
- Python 3.10+ with the packages in `requirements.txt` and a Chromium browser
- FFmpeg/FFprobe on PATH
- VoiceStudio installed and running locally (backend on 127.0.0.1:3900)

## Setup
```sh
python .opencode/skills/viral-explainer-studio/scripts/check_environment.py
```
This checks local dependencies from the workspace root without modifying the installation.

## VoiceStudio
The adapter uses the local VoiceStudio backend (`http://127.0.0.1:3900` by default). Start VoiceStudio and set `VES_VOICE_NAME` to your installed English profile. Voice IDs and browser paths are resolved on the current machine.
