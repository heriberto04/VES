# Python render engine (frente E) — prototype + benchmark + port cost

Question: Heriberto authorized writing VES's own render engine in Python
if it helps. This document answers with measurements, not enthusiasm:
a working numpy+Pillow prototype at 1920×1080, what it costs per frame
on the 4-core no-GPU VM, what porting the 99 Canvas2D adapters would
really take, and whether skia-python / ModernGL / CuPy change the math.

Script: `.opencode/skills/viral-explainer-studio/scripts/benchmark_python_engine.py`
(stdlib + numpy + Pillow + ffmpeg — all already core VES dependencies,
zero new installs). Reproduce:

```text
python benchmark_python_engine.py --frames 120 --mp-frames 240 --out report.json
```

## Verdict

**Do not build the Python engine for the 99 styles.** Measured complete
route (draw + pipe + encode) is 15.3 fps on this VM, while the new
Chromium WebCodecs capture renders the real Fast pipeline at 39.8 fps
effective (12 s video in 9.0 s, ratio 0.75) on the same VM. Python only
wins on a simplified scene without encode, and porting costs an
estimated 100-250 hours plus a permanent second renderer. Chromium
stays; Python remains the orchestrator (chunks, concat, detection).

## 1. Inventory: what is installed, what a Windows install would cost

VM (Python 3.12.3, 4 cores, no GPU), checked by import, no installs made:

| package | VM | Windows wheel (est.) | license | what it buys |
|---|---|---|---|---|
| numpy | **1.26.4 present** (core dep) | ~15 MB | BSD-3 | array compositing, gradients, grain |
| Pillow | **10.2.0 present** (core dep) | ~3 MB | HPND (MIT-like) | raster shapes, FreeType text, JPEG |
| skia-python | absent | ~35–50 MB *(estimate, unverified — no network this run)* | BSD-3 | Skia rasterizer: paths, gradients, shadows (mask blur), blend modes, AA — semantically Canvas2D's own engine family (Chrome rasterizes Canvas2D with Skia) |
| moderngl | absent | ~1–2 MB *(estimate)* + glcontext | MIT | OpenGL context + shaders; no 2D scene API |
| cupy | absent | 100 MB+ wheel, several hundred MB with CUDA libs *(estimate)* | MIT | GPU arrays; no rasterizer at all |
| numba (+llvmlite) | absent | ~35–45 MB combined *(estimate)* | BSD-2 | JIT for custom raster loops; first-call compile cost |

Wheel sizes/licenses for absent packages are from memory and marked as
estimates; verify on PyPI before any adoption decision. The load-bearing
fact does not depend on them: **numpy+Pillow are already installed on
both machines because VES requires them; everything else is a new
dependency the user's PC must carry.**

## 2. Prototype scene and measured routes

One deterministic scene (pure function of `t`, seeded grain, frame 42
rendered twice is byte-identical — checked in the script), built the way
a real Python engine would have to be built to have any chance:

- **Static layer cached**: 3-stop diagonal gradient + radial glow +
  vignette computed as smooth fields at quarter resolution and upscaled,
  diagonal hatch + seeded grain as full-res tiles (the adapters tile a
  128 px grain canvas the same way), grid, title, axis labels. Built
  once, `copy()` per frame.
- **Dynamic layer supersampled 2×, cropped to its bounding box**
  (1700×790 of the 1920×1080 frame): arcing sun with alpha glow,
  rotating dashed ring, 12 orbiting circles with trails, 5 animated
  rounded bars, progressive 24-point polyline chart with markers, sine
  wave, 80 drifting particles, progress bar. Pillow shapes have **no
  antialiasing**; supersampling only the moving layer and BOX-downscaling
  is how a Python engine fakes the AA Canvas2D gives free. Full-frame
  supersampling was measured separately and is far more expensive (see
  micro table).
- **Caption text per frame at 1×** with stroke (FreeType AA is real),
  bundled VES font, measured with `textlength` like `measureText`.

This is deliberately adapter-representative, not a blank-canvas trick:
gradient + pattern + ~200 moving primitives + text, every frame.

| route | ms/frame | eff fps | ratio vs 30fps |
|---|---:|---:|---:|
| cached composite (draw only, AA supersample) | 46.5 | 21.5 | 0.72x |
| cached, no supersample (aliased) | 15.1 | 66.2 | 2.21x |
| full redraw, no cache | 117.0 | 8.5 | 0.28x |
| raw pipe -> libx264 veryfast (complete) | 65.5 | 15.3 | 0.51x |
| JPEG pipe -> libx264 veryfast (complete) | 74.4 | 13.4 | 0.45x |
| multiprocessing 2 chunks + concat | 91.9 | 10.9 | 0.36x |
| multiprocessing 4 chunks + concat | 107.5 | 9.3 | 0.31x |

120 frames/route, VM 4 cores no GPU, load ~1.5. Deterministic frame
check passed. Comparison point: Fast WebCodecs complete pipeline
39.8 fps effective on the same VM.

Reading the table: `ratio` is effective fps ÷ 30 — above 1.00× the
route renders faster than realtime on this VM; below, slower. The
Windows PC changes two terms: its CPU is faster than this VM's, and
NVENC removes most of the libx264 cost from the pipe routes (the
renderer-only `cached_composite` row is the floor NVENC cannot go
below). Multiprocessing rows use `spawn` (Windows semantics) even on
Linux, each worker piping raw frames to its own libx264 segment
(`-threads 1`), then a concat-demuxer stream copy — startup, segment
encode and concat are all inside the wall time.

Micro (ms/op): static plate copy 0.36; dynamic layer SS2 bbox 31.6;
paste RGBA 6.2; frame tobytes 1.7; JPEG q92 encode 10.9;
full-frame SS2 downscale 62-145 depending on filter.

Two implementation traps the prototype measured and avoided, worth
recording because a naive Python engine hits both:

- `ImageDraw.Draw(img, "RGBA")` re-blends the whole frame per draw call
  (static plate cost ~400 ms extra under load); one overlay +
  `alpha_composite` once is the fix.
- Full-frame float64/float32 `mgrid` gradient math is ~5× the cost of
  quarter-res smooth fields + tiled detail, for identical pixels at
  video scale. Layer caching is not an optimization in Python; it is
  the difference between viable and not (see `full_redraw_no_cache`).

## 3. What porting the 99 adapters would actually cost

Census of `engine/lemo/*/renderer.js` (99 files, ~16,500 lines, mean
167 / median 151 / max 544) plus `engine/src/renderer/*.js`
(12 files, ~3,100 lines), counted mechanically:

| Canvas2D API | call sites | files (of 111) | Pillow equivalent |
|---|---:|---:|---|
| fillStyle / strokeStyle / lineWidth | 1543 / 653 / 691 | ~105 | per-call `fill=`/`width=` — fine |
| beginPath/moveTo/lineTo/fill/stroke | 1116/621/928/687/649 | ~100 | `ImageDraw.line/polygon` — **no path object, no fill-rule, no arcTo** |
| arc / ellipse | 338 / 174 | 78 / 64 | `pieslice/chord/ellipse` — partial, angle conventions differ |
| quadraticCurveTo / bezierCurveTo | 111 / 18 | 34 / 8 | **none** — flatten to polyline yourself |
| fillText / measureText / font | 364 / 152 / 485 | 96 / 77 / 101 | FreeType via Pillow — works, **metrics differ** (see below) |
| save/restore, translate/rotate/scale | 655/662, 199/88/69 | 106, 76/46/40 | **no transform stack** — bake coords manually or rotate layers (resampling blur) |
| globalAlpha | 293 | 90 | per-shape alpha on RGBA layer — fine |
| linear/radial gradients | 76 / 63 | 51 / 37 | **none** — numpy field + mask composite per gradient |
| shadowBlur/shadowColor/offset | 84 / 85 / 38 | 30 / 30 / 18 | **none** — render shape to layer, GaussianBlur, composite |
| clip() | 77 | 57 | mask image composite — doable, extra layer each |
| setLineDash | 74 | 33 | **none** — segment the polyline yourself |
| globalCompositeOperation | 22 (multiply, source-atop, destination-out/in, lighter) | 13 | numpy blend math — doable, per-op code |
| createPattern | 8 | 8 | tile paste — fine |
| drawImage / getImageData / putImageData | 21 / 5 / 4 | 14 / 5 / 4 | paste / numpy — fine, pixel loops must be vectorized |
| ctx.filter (saturate/brightness/invert) | ~4 real uses | ~3 | numpy/Pillow enhance — fine |
| roundRect / strokeText / textAlign | 45 / 16 / 243 | 11 / 12 / 82 | rounded_rectangle exists; stroke via `stroke_width`; align manual |

Every adapter is `VES.registerStyle(name, {draw(ctx,w,h,scene,t,progress)})`
reading `scene.title` + `scene.lemo.*` model data; only 8 use
`VES.math`, 5 `VES.boardInk`, 3 `VES.localArtwork`, 18 create offscreen
canvases, none use `Math.random` (determinism is already the house
style — a Python port keeps it for free). The scene model is portable;
the drawing code is the cost.

**What would be lost or changed with Pillow:**

- **Antialiasing**: native in Canvas2D, absent in Pillow shapes. The
  supersampled-layer trick recovers most of it at the measured cost;
  thin diagonal strokes still shimmer slightly differently.
- **Fonts/metrics**: adapters ask for generic families (`sans-serif`
  96 sites, `monospace` 60, `Georgia, serif` 45, `Arial` 26,
  `Segoe Print/Comic Sans` for handwriting styles…). Chromium resolves
  those against the host; Pillow needs an explicit font *file* per
  family, and FreeType metrics ≠ Chromium's, so every `measureText`
  wrap/fit decision shifts. Text would reflow slightly in most styles.
  Shipping metric-compatible font files per family is a licensing and
  packaging project of its own.
- **Shadows, gradients, dashes, curves, transforms, clip**: each is a
  hand-rolled layer/mask/flattening in Pillow — more code per adapter
  than the JS original, and each extra full-layer composite costs
  milliseconds the JS version does not pay.
- **Double maintenance**: 99 styles would exist twice. Every polish
  pass (VES has done two deep ones), every preview regeneration, every
  `validatedModuleSha256` invalidation happens in both engines, or the
  Python set silently drifts from the validated look. "Same look" is
  the requirement; two renderers is how you lose it.

**Honest estimate.** A Canvas2D-semantics shim over Pillow+numpy (path
flattening, gradient/shadow/clip layers, dash segmentation, transform
baking, text measure/wrap) is 2–4 focused days before the first adapter
ports cleanly. Per adapter after that: ~0.5–2 h for simple ones
(ascii-crt is 75 lines), 3–6 h for texture/composite-heavy ones
(crayon-world is 544 lines with source-atop/destination-out texture
work), **plus visual QA against the validated reference stills for
every one**. All 99: roughly **100–250 hours** and a permanent second
renderer to maintain. A subset (say the 10–15 simplest, most-used
styles) is 15–30 hours — but then the engine only accelerates those
styles, and style choice becomes a speed decision.

**Does skia-python change the equation?** It changes the *fidelity*
half, not the *labor* half. Skia is the rasterizer family Chrome uses
for Canvas2D: `Path` with beziers, gradient shaders, `MaskFilter` blur
for shadows, blend modes incl. multiply/source-atop, clip, dash path
effects, real AA, and text shaping — nearly every row of the census
table maps 1:1 semantically, so a ported adapter would look like the
original instead of an approximation, and no supersampling tax. But
the adapters are still JavaScript: each `draw()` must still be
rewritten in Python, QA'd against stills, and maintained twice.
Skia-python also adds the biggest new dependency (~35–50 MB wheel,
estimate), its Python-version support historically lags CPython
releases, and GPU surfaces headless on Windows are fiddly — CPU raster
is the realistic mode. It makes a Python engine *correct*; it does not
make 99 ports *cheap*.

## 4. GPU from Python: ModernGL / CuPy

- **ModernGL**: tiny wheel, but it is a raw OpenGL binding, not a 2D
  engine. Rendering these scenes means writing shaders (SDF shapes,
  text atlas, gradient/hatch/grain in GLSL) — a third renderer,
  authored from scratch, whose look must be re-validated per style.
  On the Windows PC a standalone WGL context against the real GPU is
  plausible; in this VM there is no GPU/EGL to develop or test against,
  so the VM floor disappears. Frame readback is a 6.2 MB CPU copy per
  frame before the NVENC pipe (no zero-copy from ModernGL to NVENC
  without CUDA interop), so the pipe cost stays.
- **CuPy**: CUDA-only array math. It accelerates grain/blur/composite
  fields, but has no paths, no text, no rasterizer — the hard parts of
  these adapters remain Pillow/Skia. Install weight (hundreds of MB
  with CUDA libs, estimate) on the user's PC for a compositing
  accelerator is not a trade worth making; numpy already covers the
  field math at cache-build time, which is not the bottleneck.
- **Numba**: would speed hand-written raster loops, but the prototype's
  hot spots are Pillow C calls (resize, paste, JPEG), not Python loops.

GPU Python only pays if the whole scene is authored as shaders — that
is the Film/three.js direction VES already has, in the browser, with
WebCodecs/NVENC-adjacent encoding available there. Rebuilding it in
ModernGL duplicates Film without its ecosystem.

## 5. Recommendation

Keep Chromium + WebCodecs capture (prefer-hardware/NVENC on the
Windows PC, software fallback), parallel chunks sized by measured
cores, ffmpeg concat copy. Revisit a Python/Skia engine only if the
Windows benchmark still misses faster-than-realtime after WebCodecs
hardware encode and chunk parallelism -- and then only as a spike on
the simplest styles, never a blind 99-style port.
