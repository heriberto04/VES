# Render turbo benchmark — where the time goes, before/after

`benchmark_turbo.py` measures the existing VES renderers on one fixed,
deterministic synthetic scene per mode, so a turbo change (parallel
workers, segmented film render, encoder work) can be judged with the
same scene, same duration and same machine before and after. It exists
because "feels faster" is not a measurement: the report breaks the wall
time into phases, so we can see whether the win came from capture,
encoding, assembly or browser setup — and whether it survived contact
with the real production path (burned captions, audio mux, faststart).

Two machines matter:

- **The VM** (no GPU, ~4 cores): the floor. If it is slow there, it is
  slow everywhere; libx264 numbers here are the worst case.
- **Heriberto's Windows PC** (NVENC): the machine that actually renders
  production videos. The benchmark is invoked there by his AI agent —
  he never needs a terminal (see "Running it on the PC" below).

## What it runs

Script:
`.opencode/skills/viral-explainer-studio/scripts/benchmark_turbo.py`
(stdlib only; needs the same local stack as production: Python,
Playwright/Chromium, ffmpeg/ffprobe, and Node 20+ for film mode).

```text
python benchmark_turbo.py --mode fast|film|both --seconds N \
    --format long-form|short-form --workers 1,2,4 \
    --out report.json [--quality production] \
    [--encoder auto|libx264|h264_nvenc] [--repeats 3] \
    [--timeout SECONDS] [--keep]
```

It builds a throwaway project in a temp folder (deleted afterwards
unless `--keep`), with **no network and no VoiceStudio**: silent WAV
audio of exactly the requested duration and a synthetic SRT, so the
caption-burning and audio-mux costs of production are included without
depending on narration.

- **Fast**: a timeline of representative adapter scenes
  (`lemo:dataviz`, fixed 24-point series, progressive reveal across 3
  scenes), rendered by `render_video.py --quality production
  --capture auto --subtitle-mode burned --workers W`, exactly as
  production invokes it. 1920×1080 long-form / 1080×1920 short-form
  at 24 fps. All final VES videos are 24 fps (explainer content;
  fast and film, short and long-form). Fast used to render 30 fps,
  so it now renders 20% fewer frames for the same duration and the
  frame-bound part of its ratio should improve roughly in proportion.
- **Film**: a synthetic deterministic `scenes/film.js`, rendered by
  the production route: W parallel `film_render.mjs --segment`
  processes (WebCodecs prefer-hardware, else JPEG into the detected
  ffmpeg encoder), concat `-c copy`, then the captions/audio encode
  on the detected encoder — the same route `film_mode.produce_film`
  runs. (An earlier benchmark measured the legacy `--clip` path with
  a hardcoded libx264 and reported libx264 on an NVENC PC; that was a
  benchmark bug, fixed.) Film is 1920×1080 long-form only today.

### Turbo flags are detected, never assumed

- Fast: `--workers` is looked up in `render_video.py --help`. If it
  exists, each worker count is run with `--workers W`.
- Film: `--segment` is first looked up in the `film_render.mjs` source
  (today that script has no `--help` handling, so invoking `--help`
  would start a render — the benchmark does not do that). Only if the
  source mentions it does the benchmark run `--help` to learn the
  semantics: a range form (`START:END`) is driven as W parallel segment
  processes whose frames are merged back into `f%05d.jpg` order; a count
  form is passed as `--segment W`. If the help text does not reveal the
  semantics, the benchmark says so and measures the baseline instead of
  guessing.
- When turbo is unavailable on a checkout, the baseline is measured
  once (workers = 1) and the other worker counts are reported as
  **skipped** with the reason — re-running the identical baseline three
  times would only measure noise. That skipped row is itself the
  "before" state.

Timeouts are hard per invocation (default `max(600s, 120 × scene
seconds)`, `--timeout` to override) and kill the whole process tree, so
a hung Chromium/ffmpeg cannot wedge the benchmark. Exit code is 0 when
every requested run succeeded (skipped turbo rows do not fail it), 1
when any run failed or timed out — the JSON report is written either
way, with the exact stderr tail.

## What it reports

Readable table on stdout, full JSON at `--out`:

- **wall s** — Fast: the `render_video.py` invocation (browser setup,
  capture, pipe encode, assembly; synthetic-project setup is reported
  separately in the JSON phases). Film: frame render + ffmpeg encode.
- **ratio** — wall seconds per second of video. Below 1.0 is faster
  than real time; a 330 s long-form at ratio 2.0 takes ~11 minutes.
- **eff fps** — rendered frames / wall seconds.
- **speedup** — median wall at workers = 1 divided by median wall at
  that worker count, same mode, same run of the benchmark.
- **size MB** and **ffprobe** (duration, bitrate, stream codec/size/
  frame rate/frame count) of the produced MP4.
- **Phases**: Fast embeds the renderer's own report JSON
  (`phaseSeconds`: browserSetup, sceneSetup, frameCaptureTransfer,
  pipeWrite, assembly; plus canvas-draw vs JPEG readback/compression,
  encoder drain, sampled RSS/CPU, encoder actually used). Film reports
  frame-render vs encode seconds and per-frame ms mean/p50/p95/max from
  `film_render.mjs`'s frame reports.
- **Environment**: platform, logical cores, Python/Node/ffmpeg versions,
  GPU name via `nvidia-smi` when present, git branch/commit when run
  inside the repo, and the turbo-detection result with the help snippet
  it based the decision on.

With `--repeats N` each configuration runs N times and the table shows
medians (every attempt stays in the JSON). Use `--repeats 3` for any
number that will justify a decision; a single run on a busy machine is
an anecdote.

## Running it on the PC (via his AI, no terminal for Heriberto)

Heriberto pastes one instruction to the AI he uses on his PC, e.g.:

> Corre el benchmark de render turbo de VES: en la carpeta del repo,
> ejecuta `python .opencode/skills/viral-explainer-studio/scripts/benchmark_turbo.py --mode both --seconds 12 --format long-form --workers 1,2,4 --encoder h264_nvenc --repeats 3 --out benchmark-pc.json` y pégame la tabla completa y el contenido de `benchmark-pc.json`. No cambies código; si algo falla, pégame el error exacto de la tabla/JSON.

Notes for that run:

- `--encoder auto` is the production default: the detected encoder
  (NVENC when its real probe encode passes). `--encoder libx264`
  forces the CPU comparison. `encoderUsed` plus `captureEvidence`
  (VES_CAPTURE lines, capture route, preferHardware) in the JSON say
  exactly which path ran; stdout evidence is never discarded.
- Close heavy apps (games, other renders) first; keep the PC plugged
  in. Same seconds/format/encoder before and after a change, or the
  comparison is void.
- 12 s is a good PC default (long enough that browser startup does not
  dominate, short enough to repeat). For a final verdict on a change,
  one `--seconds 30 --repeats 3` run beats five 6 s runs.

## Baseline (VM, no GPU — the floor)

Measured 2026-12-22 on the VM (4 logical cores, no GPU, Python 3.12.3,
Node v24.22.1, ffmpeg 9.1, branch `feat/render-engine-turbo` at
`0f7d34f`), one run per configuration (`--repeats 1`, so these are
single-run numbers, not medians), sequential, per-invocation
`--timeout 600`:

```text
python .opencode/skills/viral-explainer-studio/scripts/benchmark_turbo.py \
    --mode fast --seconds 6 --format long-form --workers 1,2,4 \
    --timeout 600 --out /tmp/benchmark-vm-fast.json
python .opencode/skills/viral-explainer-studio/scripts/benchmark_turbo.py \
    --mode film --seconds 4 --format long-form --workers 1,2,4 \
    --timeout 600 --out /tmp/benchmark-vm-film.json
```

| mode | workers | turbo | wall s | ratio | eff fps | size MB | encoder | phases |
|---|---|---|---|---|---|---|---|---|
| fast (6 s, 1080p production) | 1 | unknown (`--help` could not run) | FAILED | — | — | — | — | `ModuleNotFoundError: No module named 'playwright'` in `/usr/bin/python3` |
| fast | 2, 4 | unknown | skipped | — | — | — | — | same missing module; turbo availability not determined |
| film (4 s, 1080p) | 1 | baseline | 172.253 | 43.063 | 0.56 | 0.42 | libx264 | frames 157.351 s, encode 14.902 s; frame ms mean 1555.09, p50 1508, p95 2273, max 3198 (96 frames) |
| film | 2, 4 | not driven | skipped | — | — | — | — | `--segment` was mentioned in the `film_render.mjs` source at run time, but its `--help` did not document semantics the benchmark understands, so it measured the baseline instead of guessing |

Reading of this baseline:

- **Film capture dominates**: 157.351 s of the 172.253 s wall (91%) is
  frame render at ~1.5 s/frame on SwiftShader; the libx264 encode with
  burned captions is 14.902 s. Segmenting the frame render is the lever
  here; the serial encode caps the best possible speedup at
  ~172.253 / 14.902 ≈ 11.6× even with infinitely fast capture.
- **Fast has no VM number yet**: the VM's only Python (3.12.3) has no
  `playwright` module and no venv with it was found, so
  `render_video.py` cannot start there. This is an environment gap, not
  a renderer result — install the skill requirements for that
  interpreter (or run the benchmark with an interpreter that has them)
  and re-run the fast command above; until then the fast baseline cell
  stays FAILED, not estimated.
- Output check (film): ffprobe 4.000 s, 1920×1080 h264 + AAC,
  420,014 bytes — the produced file matches the requested scene.

Do not paste numbers from any other machine or scene into this table;
re-run on the same VM setup (and `--repeats 3`) before using these as
the "before" for a turbo verdict.

## How to read a before/after

1. Same machine, same `--seconds/--format/--encoder`, `--repeats 3`.
   Compare **ratio** first (it normalises duration), then phases.
2. If `frameCaptureTransfer` dominates Fast, workers/parallel capture
   is the lever; if `pipeWrite`/encoder drain dominates, it is the
   encoder (NVENC, preset, JPEG quality); if `browserSetup` dominates
   a short scene, the scene was too short to judge — lengthen it.
3. Film: per-frame p95 vs mean shows whether a few heavy frames or the
   whole scene is slow; encode seconds separate from frame render shows
   whether segmenting the render can help at all (it cannot speed up a
   serial encode).
4. A speedup that shrinks the output a lot or changes `ffprobe`
   duration/frame count is not a speedup, it is a different video —
   check size and stream data before celebrating.
5. Speedup vs workers = 1 is measured inside one benchmark run, so it
   is immune to "the machine was busier yesterday"; the absolute ratio
   is what predicts a real 5-minute render.

## Caveats

- The Fast scene is a canvas2d dataviz adapter, not the heaviest style
  (WebGL adapters and crayon texture will cost more per frame). It is
  representative of the capture/encode/assembly pipeline, which is
  what turbo changes; absolute ratios will differ per style.
- The Film scene is synthetic canvas 2D, not the three.js crayon-world
  pilot: it measures the `film_render.mjs` capture loop (CDP evaluate +
  JPEG readback per frame) and the encode, not GPU scene complexity.
  On the VM, Chromium uses SwiftShader, so film numbers there are a
  floor for capture cost, not a prediction for the PC's GPU.
- Silent audio and synthetic captions keep the mux/filter costs real
  but remove VoiceStudio and alignment from the measurement — those are
  separate stages with their own costs.
- Pipe encoding overlaps capture in Fast mode, so encoder drain is not
  total encode time (same caveat as `benchmark_production.py`).

## After turbo (VM, 4 cores, no GPU, measured 2026-12-23)

| mode | scene | wall | ratio | eff fps | notes |
|---|---|---:|---:|---:|---|
| Fast 12s 1080p burned captions, workers=1 | dataviz | 9.04s | 0.75 | 39.8 | WebCodecs software capture |
| Fast 12s, workers=2 | dataviz | 9.09s | 0.76 | 39.6 | VM cores saturated; auto picks 1 here |
| Fast 12s, workers=4 (pre-WebCodecs pipe) | dataviz | 38.32s | 3.19 | 9.4 | oversubscription evidence |
| Fast 12s, workers=1 (JPEG pipe) | dataviz | 24.76s | 2.06 | 14.5 | capture transfer 21.7s of wall |
| Film segment 2s crayon, WebCodecs software | vendor engine | 16.35s | 8.18 | 5.9 unique | SwiftShader readback bound |
| Film segment 2s crayon, JPEG+libx264 | vendor engine | 10.51s | 5.25 | 9.1 unique | auto route in VM |
| Film baseline legacy 4s synthetic | canvas2d | 172.25s | 43.06 | 0.56 | toDataURL base64 + files |

Fast is faster-than-realtime even in the VM. Film remains bound by
SwiftShader WebGL readback here; on the Windows GPU the same segment
path uses ANGLE D3D11 + hardware WebCodecs/NVENC and parallel chunks.
That number must be measured on the PC, not promised.


## Real PC results (Windows, NVENC) — 2026-12-23, before PC-findings fix

Medians, 12 s, 1080p, `--workers 1,2,4 --repeats 3` (fast measured
at the old 30 fps; re-measure at 24 fps):

| mode | workers | wall s | ratio | eff fps | encoder |
|---|---|---|---|---|---|
| fast | 1 | 5.34 | 0.45 | 67.7 | h264_nvenc |
| fast | 2 | FAILED x3 ("Failed to fetch") | — | — | — |
| fast | 4 | 5.08 | 0.42 | 70.9 | h264_nvenc |
| film | 1 | 15.53 | 1.29 | 18.6 | libx264 (benchmark bug, see below) |
| film | 2, 4 | skipped | — | — | — |

Fast is faster than real time on the PC (ratio 0.42-0.45). The three
findings were fixed in `fix/turbo-pc-findings`: (1) chunk POSTs are
serialized, sequence-tagged and retried with server-side dedupe over
HTTP/1.1 keep-alive, and the parallel parent now engages for
`--capture auto` (it was pipe-only, so `--workers` was a no-op in
production/benchmark); (2) film benchmark now measures the production
segment route with the detected encoder instead of legacy `--clip`
with hardcoded libx264; (3) raster flush + warmup live in
`film_render.mjs`. **To re-measure after the fix**: fast workers=2,
film workers 1/2/4 with encoderUsed/captureEvidence (expect NVENC /
prefer-hardware), same command as above.
