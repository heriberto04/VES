# Render engine turbo

Goal: finished video in less than its own duration, fully local.
Measured result on the 4-core no-GPU VM: **Fast 12 s 1080p production
video in 9.0 s (ratio 0.75, 39.8 effective fps)** with burned captions.
On the Windows PC, WebCodecs `prefer-hardware` maps to NVENC and chunk
parallelism scales with cores; verify with the benchmark below.

## What changed

- **Capture**: the page is served from a loopback HTTP origin (secure
  context), so WebCodecs `VideoEncoder` exists. Frames encode in-page
  (AVC annex-B, prefer-hardware → software), chunks POST binary to the
  local sink, ffmpeg remuxes `-c copy`. No JPEG, no base64, no CDP
  screenshot, no no-op scale pass. Fallback: JPEG pipe → detected
  ffmpeg encoder. Playwright's headless shell lacks WebCodecs, so a
  full Chromium/Chrome/Edge is preferred automatically.
- **Chunks**: video split into small scene-aligned chunks, work-stealing
  queue, per-chunk retry (hardware failure retries that chunk on
  libx264), concat demuxer `-c copy`, audio/captions assembled once.
  Applies to Fast (`render_video.py --workers`) and Film
  (`film_render.mjs --segment` per chunk, 12 unique drawings/s dedup).
- **Workers auto**: measured ~2 cores per worker (Chromium raster +
  ffmpeg); 4 workers on 4 cores was 0.65x. Auto = (cores-1)//2
  (+1 with hardware encode, cap 4 GPU contexts, RAM cap ~1.2 GB/worker).
  Override `VES_RENDER_WORKERS`.
- **Encoders auto-detected by real probe**: NVENC > QSV > AMF >
  VideoToolbox > libx264, compact capped VBR (~1.49 Mbps video at
  1080p24 + 128 kbps AAC, ~86 MB at 424.6 s; see
  docs/compact-encode.md). Was uncapped cq/crf 20 / WebCodecs
  16-20 Mbps, which made an 855 MB Film file.
- **Film route choice**: WebCodecs only when hardware; software
  WebCodecs measured slower than JPEG + ffmpeg encoder in VM.
- **Chat progress**: the agent reports chunk progress %, workers and an
  honest ETA from measured frame rate in the conversation — proactively
  at phase changes and whenever the user asks “¿cómo va?”. Encoder
  `auto` instead of forced NVENC.

## Alternatives measured and rejected (see docs/)

- Python engine (numpy/Pillow): complete route 15.3 fps vs WebCodecs
  Fast 39.8 fps; 99-style port est. 100-250 h. Not built.
- Node native canvas (@napi-rs/canvas): unmeasured gain, 99 visual
  diffs, Chromium still needed for Film. Spike only if Windows misses.
- WebGPU Film: rewrite of the NPR engine. Not recommended.

## Benchmark on the Windows PC

Paste to the AI agent in OpenCode (no terminal for Heriberto):

> Corre el benchmark de render de VES: python
> .opencode/skills/viral-explainer-studio/scripts/benchmark_turbo.py
> --mode both --seconds 12 --format long-form --workers 1,2,4
> --repeats 3 --out benchmark-pc.json. Repórtame wall, ratio
> render/duración, fps efectivos y encoder por modo, y si el ratio
> es menor que 1.0 (video listo en menos de su duración).

## Troubleshooting Windows

- WebCodecs missing: use Chrome/Edge full build, not headless shell;
  set `VES_BROWSER_EXECUTABLE` if needed. Log line `VES_CAPTURE
  webcodecs ok:prefer-hardware` confirms NVENC path.
- NVENC probe fails: update GPU driver; fallback is automatic.
- PC saturated: lower `VES_RENDER_WORKERS`.
- Chunk failure: error names chunk + frame range; fix scene, resume
  same job, never -v2.
