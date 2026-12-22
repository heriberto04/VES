# Viral Explainer Studio

## What it is
A local OpenCode skill + rendering engine for producing researched, scripted, storyboarded, narrated, animated, captioned, QA-checked explainer videos.

## Key constraints
- The AI model is the only external dependency: it receives the brief and authors the script, storyboard and scene code (via OpenCode, or an optional loopback local model). Rendering, narration, captions and encoding all run locally; no external media generation services.
- Narration via local VoiceStudio using the configured English profile, resolved by name on the user's installation.
- Visuals are code-generated (HTML/CSS/Canvas/SVG/WebGL/FFmpeg). No mandatory external media generation.
- Outputs: 16:9 long-form and 9:16 short-form MP4.

## Structure
- `SKILL.md` - OpenCode skill orchestration
- `docs/` - audit, architecture, install, usage, troubleshooting, dev log
- `references/` - production/playbook docs loaded by agent
- `schemas/` - JSON schemas
- `templates/` - config/project template
- `scripts/` - setup/check/create/render/QA scripts
- `engine/` - deterministic renderer and components
- `integrations/voicestudio/` - VoiceStudio adapter
- `projects/` - generated video projects
