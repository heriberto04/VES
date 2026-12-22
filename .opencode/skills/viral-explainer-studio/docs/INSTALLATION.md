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
The adapter uses the local VoiceStudio backend (`http://127.0.0.1:3900` by default). Start VoiceStudio, then either run `scripts/install_bundled_voice.py` to install the optional bundled synthetic narrator (`El Narrador - Ingles`, the default) into your local backend, or set `VES_VOICE_NAME` to your own installed English profile. Voice IDs and browser paths are resolved on the current machine.
