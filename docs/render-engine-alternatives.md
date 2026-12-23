# Render engine alternatives — capture-route benchmark (front D)

Question: Heriberto authorized replacing Chromium if another **local** route
renders faster. This document evaluates capture/encode routes for Fast mode
(99 Canvas2D adapters, captions on canvas) and Film mode (three.js WebGL
crayon vendor) against the current routes, with numbers measured on the
Linux VM (4 cores, no GPU). Reproduce with:

```
python3 .opencode/skills/viral-explainer-studio/scripts/benchmark_capture.py \
    --frames 48 --warmup 8 --json /tmp/bench.json
```

No packages were installed for this evaluation; the benchmark uses Python
stdlib (+ PIL/numpy if present), Node ≥22 as a CDP driver, the local
Chromium from the Playwright cache, and ffmpeg. Loopback only.

## Method and honesty notes

- Synthetic 1920×1080 scene: linear+radial gradients, full-screen grain
  pattern, hatch band, 110 shapes (some `shadowBlur`), 260 hatch strokes,
  wrapped text with `measureText`, burned-caption bar. Deterministic
  (seeded), shapes move per frame so encoders see real inter-frame change.
  It is deliberately grain/hatch-heavy like the adapters (chalkboard,
  crayon): JPEG q92 is ~405 KB/frame, heavier than a typical adapter frame
  (dashboard previews imply roughly 150–290 KB at 1080p), so JPEG and
  x264 numbers here are pessimistic; route *ordering* is the signal.
- Chromium headless, flags mirroring production Fast (`--force-color-profile=srgb
  --font-render-hinting=none`, plus `--enable-unsafe-swiftshader` so WebGL
  works without a GPU). GPU status on this VM: `2d_canvas:
  unavailable_software`, `gpu_compositing: disabled_software`, WebGL =
  SwiftShader. **Canvas2D raster is CPU (Skia) here; on Heriberto's Windows
  PC it will be GPU-rasterized and every Chromium number improves.**
- `draw_only` is ~2 ms because Canvas2D/WebGL drawing is deferred: the
  raster cost lands inside whichever capture call forces it. Read capture
  rows as *draw + raster + capture (+ transfer + ffmpeg where stated)*.
- The VM was shared with other benchmark fronts during both runs (load
  average 4–9 on 4 cores). Absolute ms/frame are inflated and noisy;
  two runs (48 and 36 frames) agree on ordering. Re-run on an idle
  machine — and on the Windows PC — before committing to a rewrite.
- POST routes go to a Python `http.server` sink. That sink is itself a
  suspect bottleneck (raw 8.1 MB/frame POST added ~130–150 ms over
  in-page `getImageData`, i.e. only ~55 MB/s effective; loopback itself
  is far faster). Treat POST numbers as upper bounds; a Node/native sink
  writing straight to ffmpeg stdin should do better.
- WebCodecs rows count encoded chunks in-page (no mux, no transfer).
  Chunks are ~49 KB/frame at 12 Mb/s, so POST+mux adds little, but it is
  not zero and is not included.

## Measured results (ms/frame, lower is better)

Run A = 48 frames, run B = 36 frames, same scene (GL shader lightened
between runs, so GL rows are not comparable across runs).

### Canvas2D (Fast)

| route | A | B | KB/frame | notes |
|---|---:|---:|---:|---|
| draw only (deferred, no raster) | 1.9 | 2.5 | 0 | JS issue cost only |
| **WebCodecs VideoEncoder AVC (software)** | **187** | **142** | 49 | draw+raster+encode, no mux/transfer |
| getImageData in-page | 117 | 127 | 8100 | raster+readback, no encode/transfer |
| toDataURL JPEG in-page | 196 | 234 | 540 (b64) | encode, no transfer |
| toBlob JPEG in-page | 213 | 222 | 405 | encode, no transfer |
| raw RGBA POST → discard | 255 | 281 | 8100 | + Python sink |
| raw RGBA POST ×4 in flight → discard | 277 | 242 | 8100 | pipelining helps little vs sink |
| JPEG POST → discard | 279 | 398 | 405 | + Python sink |
| JPEG POST ×4 in flight → discard | 254 | 274 | 405 | |
| **raw RGBA POST → ffmpeg libx264 veryfast crf20** | **305** | **335** | 8100 | complete route to MP4 |
| JPEG POST → ffmpeg libx264 veryfast crf20 | 376 | 637 | 405 | complete route to MP4 |
| **current: toDataURL base64 over CDP per frame** | **392** | **458** | 405 | + Python b64decode, before ffmpeg |
| CDP Page.captureScreenshot JPEG | 525 | 464 | 405 | worst route measured |

Reference ceilings (same VM, contended): ffmpeg libx264 encode-only from
lavfi testsrc2 = 98–105 ms/frame (veryfast crf20), 158–184 (medium crf20,
the production preset). PIL/numpy equivalent scene: draw 37–44,
draw+JPEG q92 60–77, draw+raw RGBA 91–94 ms/frame — but see §5, it is not
the same drawing.

### WebGL2 (Film proxy: fullscreen hatch shader, SwiftShader)

| route | A (heavy shader) | B (lighter shader) |
|---|---:|---:|
| draw + gl.finish (deferred) | 0.02 | 0.01 |
| toDataURL JPEG q88 in-page | 1382 | 704 |
| current: toDataURL base64 over CDP | 1635 | 830 |
| readPixels + raw POST → discard | 1773 | 864 |
| WebCodecs AVC from WebGL canvas | 1927 | 795 |

In the VM the SwiftShader fragment cost (~700 ms even lightened) swamps
the capture delta (~±130 ms). On the Windows GPU the shader cost collapses
and capture choice matters proportionally more; the Canvas2D ordering
(WebCodecs ≤ raw POST < JPEG POST < CDP base64 < screenshot) is the best
available predictor there.

### Probe results (this Chromium, no GPU)

- `VideoEncoder`/`VideoFrame`/`OffscreenCanvas`: present. AVC
  (`avc1.640028` High@L4.0, also Main/Baseline), VP9 and AV1 configs:
  `prefer-software` and `no-preference` supported, `prefer-hardware`
  **not** supported here (no GPU). On Windows with NVENC, Chromium
  WebCodecs normally maps `prefer-hardware` to the GPU encoder — that is
  the single biggest expected win and it is **unverified** until run on
  the PC.
- WebGPU: `navigator.gpu` exists but `requestAdapter()` returns null and
  feature status is `unavailable_software` in this VM. No Dawn/wgpu
  package is installed for Node.

## 1. Chromium routes compared

- **Current Fast route is the second-worst measured.** Per frame it pays
  JPEG encode + base64 (+33% bytes) + a CDP `Runtime.evaluate` round trip
  returning a ~540 KB string + Python `b64decode`, *before* ffmpeg even
  starts (392–458 ms vs 305–335 for raw POST all the way into an MP4).
  It also serializes everything: one frame in flight, Python in the loop.
- **Screenshot CDP is worse** (464–525) and captures the composited page,
  not the canvas — never use it for production frames.
- **toBlob ≈ toDataURL in-page** (encode-dominated); the win is binary
  transfer, not the API. JPEG itself is a bad intermediate for grainy
  frames: 405 KB/frame of encode work that ffmpeg then decodes and
  re-encodes, with a generation of quality loss.
- **Raw RGBA POST → ffmpeg rawvideo** skips JPEG entirely, is lossless
  into the encoder, and already beats the current route end-to-end
  despite the Python sink. Bandwidth is 8.1 MB/frame (243 MB/s at
  30 fps) — trivial for loopback/pipe, the cost is copies, not wire.
  A named pipe / stdin from a Node driver would remove HTTP and Python.
- **WebCodecs wins on this VM even in software** (142–187 ms including
  raster+encode, vs 98–105 for x264-veryfast encode-only on a different
  source). It removes JPEG, base64, CDP-per-frame and the ffmpeg encode
  (ffmpeg becomes a muxer: `-c:v copy`). Caveats: rate control is
  bitrate-based, not CRF — quality parity at a chosen bitrate must be
  validated per style (grain is exactly what bitrate caps starve);
  keyframe/GOP control exists; output is Annex-B chunks that still need
  muxing with audio; encoder availability/quality varies by platform
  (software AVC in Chromium is OpenH264-class, not x264). Determinism:
  same machine+config is repeatable in practice, but bit-exactness across
  machines/drivers is not guaranteed — same caveat as NVENC today.

## 2. Pipe raw to ffmpeg (bandwidth and cost)

8,294,400 bytes/frame RGBA. In-page readback (`getImageData`) 117–127 ms
contended — that number includes the deferred raster of a heavy scene,
so pure readback is less. POST to the Python sink added ~130–150 ms;
that is sink/GIL overhead, not loopback. JPEG binary POST (405 KB)
should be ~free and wasn't (+66/+176 ms over toBlob), confirming the
sink, not the wire, is the bottleneck in these numbers. Conclusion:
binary POST/pipe is the right shape; implement the sink in Node (the
driver already is Node in Film mode) or write frames to ffmpeg stdin
from the same process that drives CDP. 4-in-flight pipelining helped
JPEG (279→254, 398→274) and raw in one run — worth keeping a small
in-flight window (2–4) with ordered writes to ffmpeg.

Also note production Fast pipes JPEG through
`-vf scale=W:H:flags=lanczos` at the *same* size — a no-op scale that
still costs a full-frame lanczos pass in ffmpeg. Removing it (when
render size == output size) is free speed regardless of route.

## 3. Node native canvas / GL (nothing installed — viability only)

`@napi-rs/canvas`, `skia-canvas`, `canvas`, `headless-gl`, `gl`,
`webgpu`, `three`, `playwright`: **none installed** in this repo/VM, and
per instructions nothing heavy was installed. Assessment from knowledge
of the packages (verify versions/sizes at install time):

- **@napi-rs/canvas** (Skia, MIT): the only serious Fast-mode candidate.
  Prebuilt N-API binaries for win32-x64-msvc, linux-x64-gnu, darwin
  arm64/x64 etc., so no compiler on Heriberto's PC; package is tens of MB
  with the Skia binary. Same rasterizer family as Chromium (Skia), so
  look is closest to today — but not identical: font shaping/hinting,
  `shadowBlur`, pattern and gradient rendering can differ subtly, and
  every style would need a visual diff pass. `GlobalFonts.registerFromPath`
  covers the bundled caption fonts. Known gaps to verify against the
  adapter API surface (below): `ctx.filter` (used by 3 adapters:
  comic-history, shadow-puppet, tilt-shift), `Path2D` (urban-sketch),
  `letterSpacing` (captions in template.html), `roundRect` (45 uses),
  `createPattern` with a canvas, `measureText` actualBoundingBox fields
  (layout measurement in template.html).
- **skia-canvas** (Skia via Rust, MIT): also prebuilt, has a GPU mode,
  but a smaller ecosystem and its own API quirks (`Canvas`/`Image`
  loading, font registration); same visual-diff burden.
- **node-canvas** (`canvas`, Cairo, MIT): prebuilds exist for Windows,
  but Cairo raster ≠ Skia look (text, shadows, gradients visibly
  differ), several Canvas2D features missing/partial (`filter`,
  `roundRect` historically, conic gradients). Rejected on look.
- **headless-gl** (`gl`, ANGLE): WebGL1 only, native build pain on
  Windows, effectively unmaintained for this use. Film needs WebGL2 +
  three r170 — rejected.

**Portability of the 99 adapters, measured from the code:** 98 declare
`context: canvas2d`, 1 (brick-toy) `webgl2`. Adapters are 16,553 lines
total; DOM contact is minimal — 18 use `document.createElement('canvas')`
(scratch tiles), 87 reference `window.` but almost exclusively
`window.VESKit` (77) plus a few `__CFG__`/`__PREV_SCENE__`/
`__VES_LAYOUT_REPORT__` globals. The ctx API surface across adapters +
renderer + style-kit is standard Canvas2D (paths, gradients, patterns,
shadows, `measureText`, `drawImage`, `getImageData` in 4 adapters,
`ctx.filter` in 3, `Path2D` in 1). Fonts are generic families
(sans-serif/Georgia/monospace/Arial) in adapters — **the look depends on
platform font fallback**, which already differs Windows vs Linux today —
plus bundled @font-face caption fonts. So a Node/Skia port is mostly a
shim (`document.createElement`, `window` globals, VESKit, registerStyle)
plus per-style visual verification, not a rewrite of 99 adapters. The
risk is not code volume; it is 99 visual diffs and the long tail of
Skia-vs-Chromium raster differences, for a speed gain that is
*unmeasured* (no package installed) and that WebCodecs/raw-pipe inside
Chromium may already capture. Brick-toy (WebGL2) and Film would still
need Chromium, so Chromium does not leave the install either way.

## 4. WebGPU (Dawn/wgpu)

- In Chromium on Windows, WebGPU is available on modern GPUs; in this VM
  it is not (adapter null). In Node it needs a Dawn binding (`webgpu`
  package, prebuilt) — not installed, adds a large native dependency.
- Film's vendor is not "three.js with custom materials" in a portable
  sense: three r170 (vendored `three.module.js`, no WebGPU build
  vendored) renders only a 960×540 *analysis* image (region id / light /
  depth) via one `ShaderMaterial`; `crayon.js` then draws rings/hatching
  on Canvas2D layers, and `gl.js` composites with ~8 hand-written GLSL
  fullscreen passes. Migrating to WebGPU means: three's WebGPURenderer
  (new vendor build, TSL node materials — GLSL `ShaderMaterial` does not
  carry over), rewriting the compositor GLSL→WGSL, and re-validating the
  NPR look pass by pass. That is a motor rewrite, exactly what the task
  asked to avoid, for a gain that is speculative while WebGL2 on the
  Windows GPU is already hardware-accelerated. **Not recommended.**
  Revisit only if three drops WebGL or a future style needs compute.

## 5. Python PIL/numpy

Fastest raw drawing measured (draw 37–44 ms, draw+JPEG 60–77) — because
it draws a *simpler* picture: no shadowBlur, no pattern fills, no
gradient rasterization per frame (numpy plate cached), DejaVu text, no
caption stroke/shadow parity. It proves CPU raster of this scene class
is not inherently >100 ms, i.e. Chromium's capture path, not drawing,
is the tax. Rewriting 99 styles in PIL would lose the look (no
equivalent for patterns/shadows/filters/text metrics) — rejected except
as this ceiling reference.

## Recommendation

**Keep Chromium. Replace the capture route, not the engine.** Honest
summary: Chromium + WebCodecs (or raw pipe) beats every alternative that
preserves the look, and the alternatives that might beat it
(@napi-rs/canvas) are unmeasured, still need Chromium for Film/brick-toy,
and put 99 visual diffs at risk.

- **Fast, primary: WebCodecs VideoEncoder in-page** (AVC,
  `hardwareAcceleration: 'prefer-hardware'` with software fallback via
  `isConfigSupported`), chunks POSTed binary to a Node sink, ffmpeg
  muxes (`-c:v copy`) with audio. Expected: NVENC-class encode on the
  Windows PC with zero JPEG/base64/CDP-per-frame; software fallback
  still won on this VM. Gate it on a quality check: encode the grainy
  styles at candidate bitrates (e.g. 12/16/20 Mb/s at 1080p30) and diff
  against current crf20 output before making it default.
- **Fast, fallback: raw RGBA pipe to ffmpeg** (`getImageData` →
  binary POST/pipe → `rawvideo` → existing encoder selection
  NVENC/libx264, drop the no-op lanczos scale). Lossless into the
  encoder, keeps CRF quality control and today's exact encoder behavior;
  already faster end-to-end than the current route despite a Python
  sink. This is also the route to keep if WebCodecs quality/bitrate
  control disappoints.
- **Film: same capture swap, keep the motor.** Replace per-frame
  `toDataURL` + CDP base64 in `film_render.mjs` with WebCodecs from the
  `#gl` canvas (primary) or `readPixels` raw pipe (fallback). Do not
  migrate three/compositor to WebGPU. Note `preserveDrawingBuffer: true`
  is currently set on both GL contexts; WebCodecs `VideoFrame(canvas)`
  and readPixels right after draw can allow dropping it — verify frame
  correctness before/after, it can change both speed and output.
- **Retire:** CDP screenshot for frames, base64 over CDP, JPEG as an
  intermediate (keep JPEG only for previews/contact sheets).
- **Later, only if still not faster-than-realtime on the PC:**
  time-boxed @napi-rs/canvas spike behind the same adapter shim,
  measured with this benchmark's scene plus 5 representative real
  adapters with visual diffs, before any commitment.

### What would change in code (not done here)

- `scripts/render_video.py`: frame loop stops doing per-frame
  `page.evaluate` returning base64; instead one in-page async loop (or
  chunked evaluates) draws N frames, encodes via WebCodecs or POSTs raw,
  with 2–4 in flight and ordered delivery; Python supervises, muxes,
  keeps progress/QA hooks (layout sampling needs a side channel per
  sampled frame). Encoder selection/NVENC retry logic simplifies for
  WebCodecs (probe config support up front; fallback route = raw pipe).
- `scripts/film_render.mjs`: same capture swap; it already is the Node
  driver + loopback server, so the sink lives there naturally.
- A small shared capture module (in-page JS + Node sink) used by both,
  with route chosen by probe: webcodecs-hw → webcodecs-sw → raw pipe →
  (legacy jpeg pipe only as last resort).
- No adapter changes. No look changes expected from raw pipe (lossless);
  WebCodecs changes encode characteristics only, gated by the quality
  check above.

### Windows risks

- WebCodecs hardware AVC depends on GPU/driver/Chromium build; probe
  `isConfigSupported(prefer-hardware)` at runtime and fall back, never
  assume. Bitrate-based rate control vs CRF: grain styles may need
  higher bitrate than intuition; validate visually.
- Chromium on the PC will GPU-rasterize Canvas2D and run WebGL on the
  real GPU — VM numbers do not transfer; re-run this benchmark there
  (`--frames 48`) before/after the capture swap.
- Font fallback already differs Windows vs Linux for generic families;
  any future Skia-native route changes it again. Caption fonts are
  bundled and safe either way.
- Native Node canvas (if ever adopted): prebuild availability per
  Node/Electron ABI, antivirus/SmartScreen friction with unsigned .node
  binaries, and +tens of MB install — another reason it is not first.
- Determinism: raw pipe + libx264 is the most reproducible route;
  WebCodecs/NVENC output can vary by driver. If bit-exact reruns matter
  for QA hashes, keep raw+libx264 as the reference route.

## Files

- `scripts/benchmark_capture.py` (new): the benchmark above.
- This document. No renderer code was changed, nothing committed.
