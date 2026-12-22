# Third Party Notices
This project uses system/local tools. Record actual versions used in a project.

| Component | Version (detected) | License | Source | Purpose |
|---|---|---:|---|---|
| FFmpeg/FFprobe | 8.1.2-full_build-www.gyan.dev | LGPL/GPL (build-dependent) | https://ffmpeg.org | encoding, probing, audio mixing, assembly |
| Playwright (Python) | installed locally | Apache-2.0 | https://github.com/microsoft/playwright-python | headless browser rendering |
| Microsoft Edge / Chromium | system-installed | proprietary / BSD-derived components | Microsoft | browser runtime for rendering |
| Node.js | v25.0.0 | MIT | https://nodejs.org | scripts/orchestration |
| Python | 3.10.11 | PSF | https://python.org | render/QA scripts |
| OpenCV/Pillow/numpy (optional) | system Python packages | BSD/MIT/Apache-style | PyPI | contact sheets/frame analysis |
| VoiceStudio | 0.6.1 (local app) | proprietary/local app | local install | narration generation (required) |
| Natural Earth geographic data | adapted low-resolution outlines | public domain | https://www.naturalearthdata.com/about/terms-of-use/ | country outlines |

The AI model (via OpenCode or an optional loopback local model) is the only external dependency and receives the brief for authoring. No external media generation services are used; rendering and narration run locally.

## Attribution and scope

- **Lemo-Opuscar**, by **Lemomo (LemoLab)**, inspired the style catalog and
  the Urban Sketch and Data Storytelling visual techniques. See the
  [upstream license](https://github.com/lemomo-ai/lemo-opuscar/blob/main/LICENSE)
  and [file-by-file attribution](https://github.com/lemomo-ai/lemo-opuscar/blob/main/REUSE.toml).
  The adapted Swiss Motion cubic Bézier solver retains its
  [upstream MIT notice](../engine/LEMO-OPUSCAR-MIT.txt). The bundled catalog
  records style names and links; official posters and demos are served by
  upstream and are not redistributed with this package. Upstream style guides
  and demo material retain their own terms.
- **Natural Earth** supplies the public-domain geography used for map
  outlines in `engine/src/data/world.js`.
- **Caption fonts** under `assets/fonts/` are subset builds of open-license
  fonts (Archivo Black, Anton, Playfair Display, Fredoka, Black Ops One,
  Dancing Script, VT323 and Inter under the SIL OFL 1.1; Special Elite and
  Permanent Marker under Apache-2.0). Each font's license ships beside it;
  sources and the Reserved Font Name renames are documented in
  `assets/fonts/FONTS.md`.
- **VoiceStudio**, installed and supplied by the user, provides local
  narration. Voice profiles, source recordings and model weights are not
  redistributed. Use a voice profile you are authorized to use.
- The scriptwriting workflow references [YouTube's audience retention guide](https://support.google.com/youtube/answer/9314415?hl=en)
  and [Cynthia J. Brame's educational-video review](https://pmc.ncbi.nlm.nih.gov/articles/PMC5132380/).
  These are external sources, not components licensed by this project.
- [YouTube Agent Skill](https://github.com/Jakeschincariol/youtube-agent-skill)
  by **Jake Schincariol** (MIT) was consulted for hook, retention, and packaging
  workflow ideas. Its helper scripts are not distributed here.
