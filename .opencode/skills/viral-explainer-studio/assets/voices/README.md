# Bundled narrator voice

`el-narrador-ingles.wav` is a synthetic English narrator voice created for
this project. It is not a recording of a real person. The matching transcript
is in `el-narrador-ingles.txt`.

Installing it into VoiceStudio is optional. If you want to use it, start
VoiceStudio and run:

```sh
python scripts/install_bundled_voice.py
```

The script asks for confirmation, creates the `El Narrador - Ingles` clone
profile on your local VoiceStudio backend only, and does nothing if that
profile already exists. Use `--check` to see whether it is installed, or
`--yes` to skip the prompt.

Prefer your own voice? Skip this and set `VES_VOICE_NAME` to any English
profile already installed in your VoiceStudio.
