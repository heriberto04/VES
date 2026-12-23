#!/usr/bin/env python3
"""Benchmark: prototype pure-Python (numpy + Pillow) render engine vs the
Chromium Canvas2D fast path, at 1920x1080.

Question this answers with numbers, not opinions: if VES had its own
Python renderer (no browser), how many ms/frame would a representative
adapter-style scene cost on this machine, and would it beat realtime
(30 fps => 33.3 ms/frame budget) once encoding is included?

Scene (deterministic pure function of t, seeded, no wall clock):
  static layer  : 3-stop diagonal gradient + radial glow + diagonal hatch
                  + seeded grain + vignette (numpy), grid, title, labels
                  -- built once, cached, copied per frame.
  dynamic layer : animated bars, progressive polyline chart with dots,
                  orbiting circles, rotating dashed ring, sine wave,
                  drifting particles, progress bar -- drawn on a 2x
                  supersampled RGBA layer cropped to its bounding box
                  (Pillow shapes have no antialiasing; supersampling only
                  the moving layer is how a Python engine would fake the
                  AA Canvas2D gives for free), downscaled, composited.
  caption       : stroked text drawn per frame at 1x (FreeType AA is real).

Routes measured (default 120 frames each; multiprocessing 240 total):
  cached_composite   static copy + dynamic layer + caption, no encode
  full_redraw        rebuild everything every frame (no layer cache)
  raw_pipe_x264      cached route piped as raw RGB to ffmpeg libx264
                     veryfast (what production would do; NVENC on the
                     Windows PC would remove most of the encoder cost)
  jpeg_pipe_x264     cached route JPEG-encoded per frame (q92, like the
                     current toDataURL route) piped to ffmpeg -> x264
  mp2 / mp4          spawn workers render chunks -> x264 segments ->
                     concat demuxer (mirrors Windows spawn semantics)

Only numpy + Pillow + ffmpeg: both already core VES dependencies, so
this prototype needs zero new installs on Windows or Linux.

Usage:
  python benchmark_python_engine.py [--frames 120] [--mp-frames 240]
      [--out report.json] [--keep] [--skip-mp]
"""
import argparse
import hashlib
import io
import json
import math
import multiprocessing as mp
import os
import shutil
import subprocess
import sys
import tempfile
import time

import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1920, 1080, 30
SS = 2  # supersample factor for the dynamic layer
# Dynamic-layer bounding box (x0, y0, x1, y1): everything that moves lives
# inside it, so the supersampled layer never pays for the full frame.
BBOX = (110, 170, 1810, 960)

TITLE = "Why most coasts get two high tides a day"
CAPTIONS = [
    "The Moon pulls the ocean toward it",
    "A second bulge forms on the far side",
    "Earth rotates through both bulges",
    "So most coasts see two high tides",
]


def find_font(*names):
    """Bundled VES fonts first (same files the adapters use), then system."""
    here = os.path.dirname(os.path.abspath(__file__))
    roots = [
        os.path.join(here, "..", "assets", "fonts"),
        "/usr/share/fonts/truetype/dejavu",
        "/usr/share/fonts/truetype/liberation",
        r"C:\Windows\Fonts",
    ]
    for root in roots:
        for name in names:
            path = os.path.join(root, name)
            if os.path.isfile(path):
                return path
    return None


FONT_TITLE = find_font("ArchivoBlack-Regular.ttf", "DejaVuSans-Bold.ttf",
                       "LiberationSans-Bold.ttf", "arialbd.ttf")
FONT_BODY = find_font("Inter-SemiBold-subset.ttf", "DejaVuSans.ttf",
                      "LiberationSans-Regular.ttf", "arial.ttf")


_FONT_CACHE = {}


def font(path, size):
    key = (path, size)
    if key not in _FONT_CACHE:
        _FONT_CACHE[key] = (ImageFont.truetype(path, size) if path
                            else ImageFont.load_default())
    return _FONT_CACHE[key]


# --------------------------------------------------------------------------
# Static layer (built once, cached)
# --------------------------------------------------------------------------

def build_background():
    """Gradient + glow + vignette at quarter res (smooth fields upscale
    losslessly at video scale), hatch + grain as full-res tiles."""
    sw, sh = W // 4, H // 4
    diag = (np.linspace(0, 0.65, sw, np.float32)[None, :]
            + np.linspace(0, 0.35, sh, np.float32)[:, None])
    img = np.empty((sh, sw, 3), np.float32)
    img[:] = (23, 59, 112)
    f1 = np.clip(diag / 0.52, 0, 1)[..., None]
    img = img * (1 - f1) + np.array([16, 42, 84], np.float32) * f1
    f2 = np.clip((diag - 0.52) / 0.48, 0, 1)[..., None]
    img = img * (1 - f2) + np.array([10, 26, 54], np.float32) * f2
    dx = ((np.arange(sw, dtype=np.float32) - sw * 0.78) / (sw * 0.55)) ** 2
    dy = ((np.arange(sh, dtype=np.float32) - sh * 0.18) / (sh * 0.55)) ** 2
    glow = np.clip(1 - (dy[:, None] + dx[None, :]), 0, 1) ** 2 * 46
    img += glow[..., None] * np.array([1.0, 0.86, 0.55], np.float32)
    vx = ((np.arange(sw, dtype=np.float32) - sw / 2) / (sw * 0.72)) ** 2
    vy = ((np.arange(sh, dtype=np.float32) - sh / 2) / (sh * 0.72)) ** 2
    img *= (1 - 0.34 * np.clip(vy[:, None] + vx[None, :], 0, 1))[..., None]
    base = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB")
    arr = np.asarray(base.resize((W, H), Image.BILINEAR)).astype(np.int16)
    # diagonal hatch tile (period 26) + seeded grain tile (128, like the
    # blueprint adapter's grain canvas), tiled to full frame
    ty, tx = np.mgrid[0:26, 0:26]
    hatch = np.tile((((tx + ty) % 26) < 2).astype(np.int16) * 9,
                    (H // 26 + 1, W // 26 + 1))[:H, :W]
    rng = np.random.default_rng(831)
    grain = np.tile(rng.integers(-7, 8, (128, 128, 1), dtype=np.int16),
                    (H // 128 + 1, W // 128 + 1, 1))[:H, :W]
    arr += hatch[..., None] + grain
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")


def build_static_plate():
    """Background + grid + title + labels: everything that never moves."""
    img = build_background()
    d = ImageDraw.Draw(img)
    for gx in range(160, W - 120, 160):  # grid
        d.line([(gx, 190), (gx, 940)], fill=(38, 66, 104), width=1)
    for gy in range(190, 960, 125):
        d.line([(140, gy), (W - 140, gy)], fill=(38, 66, 104), width=1)
    d.rectangle([36, 36, W - 37, H - 37], outline=(200, 216, 232), width=3)
    d.text((120, 78), TITLE, font=font(FONT_TITLE, 58), fill=(231, 240, 249))
    d.text((122, 148), "VES python-engine prototype  ·  deterministic t",
           font=font(FONT_BODY, 27), fill=(148, 184, 223))
    for i, lab in enumerate(["0h", "6h", "12h", "18h", "24h"]):
        d.text((180 + i * 390, 952), lab, font=font(FONT_BODY, 25),
               fill=(148, 184, 223))
    return img


# --------------------------------------------------------------------------
# Dynamic layer (per frame, supersampled, cropped to BBOX)
# --------------------------------------------------------------------------

def draw_dynamic(t, ss=SS):
    """t in seconds. Returns an RGBA layer at 1x sized to BBOX."""
    x0, y0, x1, y1 = BBOX
    lw, lh = (x1 - x0) * ss, (y1 - y0) * ss
    layer = Image.new("RGBA", (lw, lh), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    s = ss

    def X(v):  # frame coords -> layer coords
        return (v - x0) * s

    def Y(v):
        return (v - y0) * s

    # sun/moon with concentric-alpha glow, arcing across
    cx = 320 + (t / 4.0 % 1.0) * 1280
    cy = 470 - math.sin((t / 4.0 % 1.0) * math.pi) * 210
    for r, a in [(150, 26), (108, 44), (76, 80)]:
        d.ellipse([X(cx - r), Y(cy - r), X(cx + r), Y(cy + r)],
                  fill=(255, 214, 130, a))
    d.ellipse([X(cx - 52), Y(cy - 52), X(cx + 52), Y(cy + 52)],
              fill=(255, 226, 160, 255), outline=(255, 255, 255, 255),
              width=3 * s)

    # rotating dashed ring around it
    for k in range(18):
        a0 = t * 0.7 + k * (2 * math.pi / 18)
        a1 = a0 + 0.19
        d.arc([X(cx - 128), Y(cy - 128), X(cx + 128), Y(cy + 128)],
              math.degrees(a0), math.degrees(a1),
              fill=(148, 184, 223, 190), width=5 * s)

    # orbiting circles with trails
    for k in range(12):
        ang = t * 1.15 + k * (2 * math.pi / 12)
        ox, oy = 960 + math.cos(ang) * 560, 560 + math.sin(ang) * 235
        for j in range(4):
            aj = ang - j * 0.09
            tx, ty = 960 + math.cos(aj) * 560, 560 + math.sin(aj) * 235
            r = 15 - j * 3
            d.ellipse([X(tx - r), Y(ty - r), X(tx + r), Y(ty + r)],
                      fill=(120, 200, 255, 190 - j * 42))

    # animated bars (rounded rects)
    for i in range(5):
        grow = 0.5 + 0.5 * math.sin(t * 1.6 + i * 1.1)
        bh = 90 + grow * 300
        bx = 230 + i * 150
        d.rounded_rectangle([X(bx), Y(930 - bh), X(bx + 92), Y(930)],
                            radius=16 * s, fill=(64, 156, 255, 205),
                            outline=(231, 240, 249, 255), width=2 * s)

    # progressive polyline chart, 24 points, reveal by t
    pts = []
    reveal = min(1.0, (t % 4.0) / 3.2)
    n = max(2, int(24 * reveal))
    for i in range(n):
        px = 1080 + i * 29
        py = 830 - (math.sin(i * 0.62) * 0.5 + 0.5) * 300 - i * 4
        pts.append((X(px), Y(py)))
    if len(pts) > 1:
        d.line(pts, fill=(255, 190, 90, 255), width=6 * s, joint="curve")
    for px, py in pts[::3]:
        r = 8 * s
        d.ellipse([px - r, py - r, px + r, py + r],
                  fill=(255, 255, 255, 255), outline=(255, 150, 60, 255),
                  width=3 * s)

    # sine wave band
    wave = [(X(140 + i * 22),
             Y(300 + math.sin(i * 0.34 + t * 2.4) * 42)) for i in range(76)]
    d.line(wave, fill=(140, 230, 200, 170), width=4 * s, joint="curve")

    # drifting particles (seeded positions, pure function of t)
    for i in range(80):
        seed = math.sin(i * 127.1 + 311.7) * 43758.5453
        fx = seed - math.floor(seed)
        seed2 = math.sin(i * 269.5 + 183.3) * 28001.8384
        fy = seed2 - math.floor(seed2)
        px = 160 + ((fx + t * 0.016 * (0.5 + fy)) % 1.0) * 1600
        py = 220 + fy * 680 + math.sin(t * 1.3 + i) * 9
        r = (2.2 + fx * 3.4) * s
        d.ellipse([X(px) - r, Y(py) - r, X(px) + r, Y(py) + r],
                  fill=(231, 240, 249, 150))

    # progress bar
    frac = (t % 4.0) / 4.0
    d.rounded_rectangle([X(140), Y(905), X(1780), Y(929)], radius=12 * s,
                        fill=(255, 255, 255, 46))
    d.rounded_rectangle([X(140), Y(905), X(140 + 1640 * frac), Y(929)],
                        radius=12 * s, fill=(255, 190, 90, 255))

    if ss == 1:
        return layer
    return layer.reduce(ss)  # optimized box downscale


def render_frame_fast(static_plate, frame_index, ss=SS):
    t = frame_index / FPS
    img = static_plate.copy()
    layer = draw_dynamic(t, ss)
    img.paste(layer, (BBOX[0], BBOX[1]), layer)
    d = ImageDraw.Draw(img)
    cap = CAPTIONS[(frame_index // 30) % len(CAPTIONS)]
    f = font(FONT_BODY, 46)
    tw = d.textlength(cap, font=f)
    d.text(((W - tw) / 2, H - 108), cap, font=f, fill=(255, 255, 255),
           stroke_width=3, stroke_fill=(8, 18, 38))
    return img


# --------------------------------------------------------------------------
# Routes
# --------------------------------------------------------------------------

def timed(fn, frames):
    t0 = time.perf_counter()
    out = fn(frames)
    wall = time.perf_counter() - t0
    return wall, out


def route_cached(frames):
    plate = build_static_plate()
    for i in range(3):  # warmup, untimed by caller convention below
        render_frame_fast(plate, i)
    t0 = time.perf_counter()
    for i in range(frames):
        render_frame_fast(plate, i)
    return time.perf_counter() - t0


def route_cached_ss1(frames):
    plate = build_static_plate()
    for i in range(3):
        render_frame_fast(plate, i, ss=1)
    t0 = time.perf_counter()
    for i in range(frames):
        render_frame_fast(plate, i, ss=1)
    return time.perf_counter() - t0


def route_full_redraw(frames):
    t0 = time.perf_counter()
    for i in range(frames):
        render_frame_fast(build_static_plate(), i)
    return time.perf_counter() - t0


def ffmpeg_cmd(out_path, input_args, threads=None):
    cmd = ["ffmpeg", "-y", "-v", "error", *input_args,
           "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
           "-pix_fmt", "yuv420p", "-r", str(FPS)]
    if threads:
        cmd += ["-threads", str(threads)]
    cmd += [out_path]
    return cmd


def route_raw_pipe(frames, out_path):
    plate = build_static_plate()
    proc = subprocess.Popen(
        ffmpeg_cmd(out_path, ["-f", "rawvideo", "-pix_fmt", "rgb24",
                              "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"]),
        stdin=subprocess.PIPE)
    t0 = time.perf_counter()
    for i in range(frames):
        proc.stdin.write(render_frame_fast(plate, i).tobytes())
    proc.stdin.close()
    proc.wait()
    wall = time.perf_counter() - t0
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg raw pipe failed rc={proc.returncode}")
    return wall


def route_jpeg_pipe(frames, out_path):
    plate = build_static_plate()
    proc = subprocess.Popen(
        ffmpeg_cmd(out_path, ["-f", "image2pipe", "-framerate", str(FPS),
                              "-i", "-"]),
        stdin=subprocess.PIPE)
    t0 = time.perf_counter()
    for i in range(frames):
        buf = io.BytesIO()
        render_frame_fast(plate, i).save(buf, "JPEG", quality=92)
        proc.stdin.write(buf.getvalue())
    proc.stdin.close()
    proc.wait()
    wall = time.perf_counter() - t0
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg jpeg pipe failed rc={proc.returncode}")
    return wall


def _mp_worker(job):
    """Render one chunk to an x264 segment. Top-level for Windows spawn."""
    start, count, seg_path = job
    plate = build_static_plate()
    proc = subprocess.Popen(
        ffmpeg_cmd(seg_path, ["-f", "rawvideo", "-pix_fmt", "rgb24",
                              "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"],
                   threads=1),
        stdin=subprocess.PIPE)
    for i in range(start, start + count):
        proc.stdin.write(render_frame_fast(plate, i).tobytes())
    proc.stdin.close()
    proc.wait()
    if proc.returncode != 0:
        raise RuntimeError(f"segment ffmpeg failed rc={proc.returncode}")
    return seg_path


def route_mp(frames, workers, tmpdir, out_path):
    chunk = math.ceil(frames / workers)
    jobs = []
    for wkr in range(workers):
        start = wkr * chunk
        count = min(chunk, frames - start)
        if count <= 0:
            break
        jobs.append((start, count,
                     os.path.join(tmpdir, f"seg-{workers}-{wkr}.mp4")))
    t0 = time.perf_counter()
    ctx = mp.get_context("spawn")  # Windows semantics even on Linux
    with ctx.Pool(processes=workers) as pool:
        segs = pool.map(_mp_worker, jobs)
    list_path = os.path.join(tmpdir, f"concat-{workers}.txt")
    with open(list_path, "w") as fh:
        for seg in segs:
            fh.write(f"file '{seg}'\n")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat",
                    "-safe", "0", "-i", list_path, "-c", "copy", out_path],
                   check=True)
    return time.perf_counter() - t0


def micro_benchmarks(reps=30):
    """Explain where the ms go, one primitive at a time."""
    plate = build_static_plate()
    frame = render_frame_fast(plate, 42)
    out = {}

    def bench(name, fn):
        fn()
        t0 = time.perf_counter()
        for _ in range(reps):
            fn()
        out[name] = (time.perf_counter() - t0) / reps * 1000

    bench("build_background_numpy", build_background)
    bench("build_static_plate", build_static_plate)
    bench("static_plate_copy", plate.copy)
    bench("dynamic_layer_ss2_bbox", lambda: draw_dynamic(1.4))
    layer = draw_dynamic(1.4)
    bench("paste_dynamic_rgba", lambda: plate.copy().paste(
        layer, (BBOX[0], BBOX[1]), layer))
    bench("frame_tobytes_rgb", frame.tobytes)
    buf = io.BytesIO()
    bench("jpeg_encode_q92", lambda: frame.save(io.BytesIO(), "JPEG",
                                                quality=92))
    frame.save(buf, "JPEG", quality=92)
    out["jpeg_bytes"] = buf.tell()
    out["raw_bytes"] = W * H * 3
    # full-frame supersample, for contrast with the bbox layer
    big = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    bench("downscale_fullframe_ss2_resize_box",
          lambda: big.resize((W, H), Image.BOX))
    bench("downscale_fullframe_ss2_reduce", lambda: big.reduce(SS))
    bench("downscale_fullframe_ss2_bilinear",
          lambda: big.resize((W, H), Image.BILINEAR))
    bw, bh = BBOX[2] - BBOX[0], BBOX[3] - BBOX[1]
    layer_big = Image.new("RGBA", (bw * SS, bh * SS), (0, 0, 0, 0))
    bench("downscale_bbox_ss2_reduce", lambda: layer_big.reduce(SS))
    bench("downscale_bbox_ss2_resize_box",
          lambda: layer_big.resize((bw, bh), Image.BOX))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--frames", type=int, default=120)
    ap.add_argument("--mp-frames", type=int, default=240)
    ap.add_argument("--out", default=None, help="write JSON report here")
    ap.add_argument("--keep", action="store_true", help="keep temp videos")
    ap.add_argument("--skip-mp", action="store_true")
    args = ap.parse_args()

    if not shutil.which("ffmpeg"):
        print("ffmpeg not found on PATH", file=sys.stderr)
        return 2

    # determinism: same frame index twice must be byte-identical
    plate = build_static_plate()
    h1 = hashlib.sha256(render_frame_fast(plate, 42).tobytes()).hexdigest()
    h2 = hashlib.sha256(render_frame_fast(plate, 42).tobytes()).hexdigest()
    deterministic = h1 == h2

    load_start = list(os.getloadavg()) if hasattr(os, "getloadavg") else None
    print(f"loadavg at start: {load_start}  (cpus {os.cpu_count()})")
    tmpdir = tempfile.mkdtemp(prefix="ves-python-engine-")
    results = []
    try:
        routes = [
            ("cached_composite", args.frames,
             lambda: route_cached(args.frames), None),
            ("cached_no_supersample", args.frames,
             lambda: route_cached_ss1(args.frames), None),
            ("full_redraw_no_cache", args.frames,
             lambda: route_full_redraw(args.frames), None),
            ("raw_pipe_x264_veryfast", args.frames,
             lambda: route_raw_pipe(args.frames,
                                    os.path.join(tmpdir, "raw.mp4")),
             os.path.join(tmpdir, "raw.mp4")),
            ("jpeg_pipe_x264_veryfast", args.frames,
             lambda: route_jpeg_pipe(args.frames,
                                     os.path.join(tmpdir, "jpeg.mp4")),
             os.path.join(tmpdir, "jpeg.mp4")),
        ]
        if not args.skip_mp:
            for workers in (2, 4):
                outp = os.path.join(tmpdir, f"mp{workers}.mp4")
                routes.append((
                    f"mp{workers}_chunks_concat", args.mp_frames,
                    (lambda w=workers, o=outp:
                     route_mp(args.mp_frames, w, tmpdir, o)), outp))
        for name, frames, fn, outp in routes:
            wall = fn()
            ms = wall / frames * 1000
            results.append({
                "route": name, "frames": frames, "wall_s": round(wall, 3),
                "ms_per_frame": round(ms, 2),
                "eff_fps": round(frames / wall, 1),
                "ratio_vs_realtime_30fps": round(frames / wall / FPS, 2),
                "out_mb": (round(os.path.getsize(outp) / 1e6, 2)
                           if outp and os.path.isfile(outp) else None),
            })
            print(f"{name:26s} {frames:4d}f  {wall:7.2f}s  "
                  f"{ms:7.2f} ms/f  {frames / wall:6.1f} fps  "
                  f"{frames / wall / FPS:5.2f}x realtime", flush=True)
    finally:
        if not args.keep:
            shutil.rmtree(tmpdir, ignore_errors=True)
        else:
            print(f"kept: {tmpdir}")

    micro = micro_benchmarks()
    print("\nmicro (ms/op):")
    for k, v in micro.items():
        print(f"  {k:36s} {v if isinstance(v, int) else round(v, 2)}")
    print(f"\ndeterministic frame 42: {deterministic}")
    print(f"python {sys.version.split()[0]}  numpy {np.__version__}  "
          f"Pillow {Image.__version__}  cpus {os.cpu_count()}")

    report = {"deterministic": deterministic,
              "loadavg_start": load_start,
              "loadavg_end": list(os.getloadavg()) if hasattr(os, "getloadavg") else None,
              "cpus": os.cpu_count(), "routes": results,
              "micro": micro, "frames": args.frames,
              "mp_frames": args.mp_frames}
    if args.out:
        with open(args.out, "w") as fh:
            json.dump(report, fh, indent=2)
        print(f"wrote {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
