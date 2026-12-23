# Compact encode: <100 MB for a ~7-minute video

The first Film export on the Windows PC looked great but was **855 MB
for 424.6 s (~16 Mbps)**. Root cause: Film WebCodecs asked for a fixed
16 Mbps, Fast WebCodecs 20 Mbps, and the ffmpeg routes used uncapped
cq/crf 20, so paper/crayon grain spent whatever it wanted.

## Budget formula

Production now uses capped VBR everywhere (Fast segments, Film
segments, WebCodecs, final burned-captions re-encode):

```
video target = width * height * fps * 0.030 bits/pixel/frame
             = 1.49 Mbps at 1920x1080 or 1080x1920, 24 fps
audio        = AAC 128 kbps
maxrate      = 1.4 x target,  bufsize = 2.8 x target
expected     = (1.49 + 0.128) Mbps * 424.6 s / 8  ~= 86 MB
budget upper = (1.49 x 1.15 + 0.128) * 424.6 / 8  ~= 98 MB
```

720p targets ~0.66 Mbps; preview uses 0.018 bpp + 96 kbps. All final
videos are 24 fps. QA (`video.size_budget`) warns — never fails — when
a file exceeds budget x1.10, and the agent reports the final MP4 size
in chat (ask “¿cómo va?” for progress at any time).

Encoder settings at the target: NVENC p6, tune hq, multipass fullres,
lookahead 32, spatial+temporal AQ; libx264 medium; QSV medium +
look-ahead; AMF balanced vbr_peak. Segments keep keyframe-at-start /
no B-frames so concat `-c copy` stays safe and every segment shares the
same target.

## Codec choice

Production default stays **H.264**: browser preview of
AV1/HEVC MP4 is not universal, and the WebCodecs/concat pipeline is
AVC. AV1/HEVC are opt-in for upload destinations via
`scripts/compact_encode.py --codec auto|hevc|av1`, which probes real
encodes in order AV1 NVENC > HEVC NVENC > H.264 NVENC > QSV > libx265 >
libsvtav1 > libx264. YouTube accepts all three.

## Measured (VM, 9 s crayon source 1080p24, burned caption)

| Encode | Size | Mbps | Extrapolated 424.6 s* | PSNR | SSIM |
|---|---:|---:|---:|---:|---:|
| before: libx264 veryfast crf20 | 3.25 MB | 2.89 | ~160 MB | 41.9 | 0.990 |
| H.264 medium capped 1.65 Mbps | 1.53 MB | 1.36 | ~79 MB | 33.0 | 0.945 |
| H.264 slow capped 1.65 Mbps | 1.52 MB | 1.35 | ~79 MB | 32.9 | 0.945 |
| HEVC x265 medium capped 1.65 | 1.38 MB | 1.22 | ~72 MB | 31.9 | 0.927 |
| AV1 SVT preset6 1.65 Mbps | 2.85 MB | 2.54 | ~141 MB | 39.0 | 0.980 |
| H.264 medium capped 1.20 Mbps | 1.12 MB | 0.99 | ~60 MB | 30.4 | 0.911 |

\* video Mbps + 128 kbps AAC. Actual rates undershoot the target on
this source; the production target is 1.49 Mbps, so expect roughly
75-90 MB at 424.6 s. Frames inspected side by side (source / before /
H.264 compact / HEVC compact): caption text legible, crayon hatch and
paper texture intact, no blocking at half scale. PSNR drops mostly
from grain smoothing, which is exactly the spend being cut. AV1 SVT
overshot its VBR target badly in the VM and took 161 s for 9 s;
AV1 NVENC on the PC is a different path and unmeasured here.

## Re-encode an existing MP4 (no re-render)

```
python .opencode/skills/viral-explainer-studio/scripts/compact_encode.py \
  "E:\Videos\Explainer Videos\VES\projects\why-most-coasts-get-two-high-tides-per-day-7f0c698868\output\why-two-high-tides-happen-each-day-on-most-coasts.mp4" \
  --codec h264
```

Writes `...-compact.mp4` beside the original and verifies duration,
resolution and budget before reporting; the original stays untouched.
Add `--replace` only after checking the compact file, or
`--codec auto` for AV1/HEVC when the destination is an upload.
