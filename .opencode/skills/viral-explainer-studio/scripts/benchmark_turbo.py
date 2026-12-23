#!/usr/bin/env python3
"""Reproducible render-turbo benchmark for VES (fast + film modes).

Builds a deterministic synthetic project in a temp folder (no network, no
VoiceStudio: silent WAV + synthetic SRT), invokes the EXISTING renderers
exactly as production does, and reports wall time, render/duration ratio,
effective fps, phase breakdown, output size and ffprobe data as a readable
table plus a JSON report. Same scene before/after a turbo change, so the
numbers are comparable across runs and machines (VM without GPU vs. the
Windows PC with NVENC).

Turbo flags are detected, never assumed:
  * fast: ``--workers`` is looked up in ``render_video.py --help``.
  * film: driven exactly like production (film_mode.produce_film): W
    parallel ``film_render.mjs --segment <out.mp4> --start-sec S
    --duration-sec D`` processes, concat -c copy, then the captions/
    audio encode on the detected encoder (NVENC when its probe passes).
    The legacy --clip JPEG-frames path is NOT measured: it bypassed the
    production encoder selection and reported libx264 on NVENC PCs.
When turbo is unavailable the baseline is run once (workers=1) and the
other worker counts are reported as skipped, not re-measured identically.

Stdlib only. Safe to invoke from an agent on the user's PC; the user never
needs a terminal. Exit code 0 when every requested run succeeded (skipped
turbo rows do not fail the benchmark), 1 when any run failed or timed out
(the JSON report is still written).
"""
import argparse
import hashlib
import json
import math
import os
import platform
import re
import shutil
import statistics
import subprocess
import sys
import tempfile
import time
import wave
from datetime import datetime, timezone
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
SKILL = SCRIPTS.parent
RENDER_VIDEO = SCRIPTS / "render_video.py"
FILM_RENDER = SCRIPTS / "film_render.mjs"
FILM_VENDOR = SKILL / "engine" / "lemo" / "crayon-world" / "vendor"
FAST_STYLE = "lemo:dataviz"
FAST_FPS = 24  # all final videos are 24 fps, fast and film alike
FILM_FPS = 24  # film_mode.FILM_STYLES['lemo:crayon-world']['fps']
DIMS = {"long-form": (1920, 1080), "short-form": (1080, 1920)}


# --------------------------------------------------------------------------
# small helpers
# --------------------------------------------------------------------------

def sha256_file(path):
    digest = hashlib.sha256()
    with open(path, "rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def kill_tree(proc):
    """Kill a timed-out child and everything it spawned (browser/ffmpeg)."""
    try:
        if os.name == "nt":
            subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"],
                           capture_output=True, timeout=15)
        else:
            os.killpg(os.getpgid(proc.pid), 9)
    except Exception:
        try:
            proc.kill()
        except Exception:
            pass


def run_timed(command, timeout, cwd=None, env=None):
    """Run a command with a hard timeout; return rc/stdout/stderr/wall."""
    start = time.perf_counter()
    kwargs = {}
    if os.name == "nt":
        kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
    else:
        kwargs["start_new_session"] = True
    try:
        proc = subprocess.Popen(
            [str(c) for c in command], cwd=str(cwd) if cwd else None,
            env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            text=True, encoding="utf-8", errors="replace", **kwargs)
    except OSError as exc:
        return {"returncode": None, "stdout": "", "stderr": str(exc),
                "wallSeconds": round(time.perf_counter() - start, 3),
                "timedOut": False, "spawnError": True}
    timed_out = False
    try:
        stdout, stderr = proc.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        timed_out = True
        kill_tree(proc)
        try:
            stdout, stderr = proc.communicate(timeout=20)
        except subprocess.TimeoutExpired:
            stdout, stderr = "", ""
    return {"returncode": proc.returncode, "stdout": stdout or "",
            "stderr": stderr or "",
            "wallSeconds": round(time.perf_counter() - start, 3),
            "timedOut": timed_out, "spawnError": False}


def ffprobe(path, timeout=60):
    exe = shutil.which("ffprobe")
    if not exe or not Path(path).is_file():
        return None
    result = run_timed(
        [exe, "-v", "error", "-show_format", "-show_streams",
         "-of", "json", str(path)], timeout)
    if result["returncode"] != 0:
        return {"error": (result["stderr"] or "")[-500:]}
    try:
        raw = json.loads(result["stdout"])
    except ValueError:
        return {"error": "ffprobe returned non-JSON output"}
    fmt = raw.get("format") or {}
    streams = []
    for stream in raw.get("streams") or []:
        streams.append({key: stream.get(key) for key in (
            "codec_type", "codec_name", "width", "height",
            "r_frame_rate", "avg_frame_rate", "nb_frames",
            "duration", "bit_rate") if stream.get(key) is not None})
    return {"durationSec": _float(fmt.get("duration")),
            "sizeBytes": _int(fmt.get("size")),
            "bitRate": _int(fmt.get("bit_rate")), "streams": streams}


def _float(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _int(value):
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def percentile(values, pct):
    if not values:
        return None
    ordered = sorted(values)
    rank = min(len(ordered) - 1,
               max(0, math.ceil(pct / 100 * len(ordered)) - 1))
    return ordered[rank]


def frame_ms_stats(frames):
    values = [f["ms"] for f in frames
              if isinstance(f, dict) and isinstance(f.get("ms"), (int, float))]
    if not values:
        return None
    return {"count": len(values),
            "meanMs": round(statistics.fmean(values), 2),
            "p50Ms": round(percentile(values, 50), 2),
            "p95Ms": round(percentile(values, 95), 2),
            "maxMs": round(max(values), 2),
            "sumMs": round(sum(values), 1)}


# --------------------------------------------------------------------------
# deterministic synthetic project pieces
# --------------------------------------------------------------------------

def write_silent_wav(path, seconds, rate=48000):
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(rate)
        wav.writeframes(b"\x00\x00" * int(round(seconds * rate)))


def srt_timestamp(seconds):
    ms = int(round(seconds * 1000))
    hours, ms = divmod(ms, 3600000)
    minutes, ms = divmod(ms, 60000)
    secs, ms = divmod(ms, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def write_srt(path, seconds):
    """One burned-caption cue every ~2 s, fixed text (deterministic)."""
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = ["Benchmark caption one: the tide keeps rising.",
             "Benchmark caption two: the Moon pulls the ocean.",
             "Benchmark caption three: the harbour fills again.",
             "Benchmark caption four: two high tides every day."]
    cues, start, index = [], 0.0, 0
    while start < seconds:
        end = min(seconds, start + 2.0)
        cues.append(f"{index + 1}\n{srt_timestamp(start)} --> "
                    f"{srt_timestamp(end)}\n{lines[index % len(lines)]}\n")
        start, index = end, index + 1
    path.write_text("\n".join(cues), encoding="utf-8")


def adapter_fingerprint(slug):
    """Same fingerprint lemo_styles.adapter() computes, without importing it."""
    folder = SKILL / "engine" / "lemo" / slug
    manifest_path = folder / "adapter.json"
    if not manifest_path.is_file():
        return None, None
    manifest = json.loads(manifest_path.read_text(encoding="utf-8-sig"))
    module = manifest.get("module", "renderer.js")
    names = [*manifest.get("dependencies", []), module]
    paths = []
    for name in names:
        if name.startswith("shared/"):
            paths.append(SKILL / "engine" / "lemo" / "shared"
                         / name.split("/", 1)[1])
        else:
            paths.append(folder / name)
    if not all(p.is_file() for p in paths):
        return None, manifest
    if len(paths) == 1:
        return sha256_file(paths[0]), manifest
    joined = "\n".join(f"{name}:{sha256_file(path)}"
                       for name, path in zip(names, paths))
    return hashlib.sha256(joined.encode()).hexdigest(), manifest


# Fixed 24-point series: same data on every machine and every run.
DATAVIZ_POINTS = [[i, round(2.0 + 1.4 * math.sin(i / 3.1) + i * 0.09, 3)]
                  for i in range(24)]


def build_fast_project(project, fmt, seconds):
    """Timeline with representative adapter scenes + SRT + silent audio."""
    width, height = DIMS[fmt]
    fingerprint, manifest = adapter_fingerprint(FAST_STYLE.split(":")[1])
    scene_count = 3 if seconds >= 3 else 1
    base = seconds / scene_count
    scenes, start = [], 0.0
    for index in range(scene_count):
        duration = (seconds - start) if index == scene_count - 1 else base
        scene = {
            "id": f"bench-{index + 1}",
            "title": "Why coasts get two high tides",
            "heading": "Two high tides a day",
            "narration": "Benchmark narration placeholder, silent audio.",
            "durationSec": round(duration, 3),
            "startSec": round(start, 3),
            "type": "chart",
            "visual": {"type": "chart",
                       "layout": "vertical" if fmt == "short-form"
                       else "horizontal"},
            "onScreenText": ["Two high tides a day"],
            "visualElements": ["tide chart"],
            "camera": {"type": "locked"},
            "transition": "cut",
            "animation": {"entry": "fade-up", "emphasis": "subject"},
        }
        if fingerprint:
            through = [7, 15, 23][min(index, 2)]
            scene.update(
                visualStyle=FAST_STYLE, graphic="lemo",
                adapterSha256=fingerprint,
                palette=(manifest or {}).get("palette"),
                lemo={"style": FAST_STYLE, "points": DATAVIZ_POINTS,
                      "range": [0, 6], "from": 0, "through": through,
                      "chartType": "line",
                      "source": "Synthetic benchmark series (fixed data)",
                      "xLabel": "Hour", "yLabel": "Tide height (m)"})
        scenes.append(scene)
        start += duration
    timeline = {
        "projectName": "ves-turbo-benchmark", "format": fmt,
        "fps": FAST_FPS, "width": width, "height": height,
        "durationSec": seconds, "style": {}, "scenes": scenes,
        "audio": {"narrationPath": "production/narration/narration-master.wav",
                  "musicPath": None, "sfx": []},
        "subtitlesPath": f"production/subtitles/subtitles.{fmt}.srt",
    }
    production = project / "production"
    production.mkdir(parents=True, exist_ok=True)
    name = "timeline.long.json" if fmt == "long-form" else "timeline.short.json"
    (production / name).write_text(json.dumps(timeline, indent=2),
                                   encoding="utf-8")
    write_srt(production / "subtitles" / f"subtitles.{fmt}.srt", seconds)
    write_silent_wav(production / "narration" / "narration-master.wav",
                     seconds)
    return {"style": FAST_STYLE if fingerprint else "generic-diagram",
            "adapterSha256": fingerprint, "scenes": scene_count,
            "width": width, "height": height, "fps": FAST_FPS,
            "captions": "burned (synthetic SRT)", "audio": "silent WAV"}


FILM_JS = r"""
// Deterministic synthetic film scene for benchmark_turbo.py.
// Pure function of t: no Date, no Math.random, no network, no state.
export const DUR = __DUR__;
export const SCENES = [
  { beatId: "bench-1", start: 0, end: __HALF__ },
  { beatId: "bench-2", start: __HALF__, end: __DUR__ },
];
const W = 1920, H = 1080;
// Fixed-seed LCG stars: identical on every machine and run.
let seed = 123456789;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const STARS = Array.from({ length: 140 }, () => [rnd() * W, rnd() * H * 0.55, 1 + rnd() * 2.2]);
const HATCH = Array.from({ length: 260 }, () => [rnd() * W, rnd(), 24 + rnd() * 70]);

function hill(ctx, baseY, amp, phase, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) {
    const y = baseY + Math.sin(x / 340 + phase) * amp + Math.sin(x / 97 + phase * 2) * amp * 0.25;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

export function frame(t) {
  const canvas = document.getElementById("gl");
  const ctx = canvas.getContext("2d");
  const p = DUR > 0 ? t / DUR : 0;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#12283f");
  sky.addColorStop(0.62, "#2e6f8e");
  sky.addColorStop(1, "#f2c14e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (const [x, y, r] of STARS) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Moon travelling an arc, with a crayon-style double outline.
  const mx = 240 + p * (W - 480), my = 300 - Math.sin(p * Math.PI) * 150;
  for (const [rad, alpha] of [[86, 0.35], [78, 1]]) {
    ctx.strokeStyle = `rgba(245,240,220,${alpha})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(mx, my, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#f5f0dc";
  ctx.beginPath();
  ctx.arc(mx, my, 74, 0, Math.PI * 2);
  ctx.fill();
  hill(ctx, 640, 46, 0.6 + p * 0.8, "#1d4e5f");
  hill(ctx, 760, 38, 2.1 + p * 1.1, "#173f35");
  // Sea band with moving wave strokes and hatch texture.
  ctx.fillStyle = "#14506e";
  ctx.fillRect(0, 880, W, H - 880);
  ctx.strokeStyle = "rgba(190,230,245,0.75)";
  ctx.lineWidth = 3;
  for (let row = 0; row < 4; row++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 14) {
      const y = 905 + row * 44 + Math.sin(x / 90 + t * 2.2 + row) * 7;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(20,40,50,0.28)";
  ctx.lineWidth = 2;
  for (const [x, frac, len] of HATCH) {
    const y = 650 + frac * 330;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y - 6);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 64px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Why coasts get two high tides", W / 2, 150);
  ctx.font = "400 34px sans-serif";
  ctx.fillText(p < 0.5 ? "The Moon pulls the ocean" : "The harbour fills again", W / 2, 210);
  // Progress bar: makes every frame visibly distinct.
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(160, H - 42, W - 320, 10);
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(160, H - 42, (W - 320) * p, 10);
}
"""


def build_film_project(project, fmt, seconds):
    scenes_dir = project / "scenes"
    scenes_dir.mkdir(parents=True, exist_ok=True)
    half = round(seconds / 2, 3)
    source = (FILM_JS.replace("__DUR__", repr(float(seconds)))
              .replace("__HALF__", repr(half)))
    (scenes_dir / "film.js").write_text(source, encoding="utf-8")
    write_srt(project / "production" / "subtitles"
              / f"subtitles.{fmt}.srt", seconds)
    write_silent_wav(project / "production" / "narration"
                     / "narration-master.wav", seconds)
    return {"style": "synthetic canvas2d film.js (deterministic)",
            "scenes": 2, "width": 1920, "height": 1080, "fps": FILM_FPS,
            "captions": "burned (synthetic SRT, film_mode filter)",
            "audio": "silent WAV"}


# --------------------------------------------------------------------------
# turbo flag detection (never assume)
# --------------------------------------------------------------------------

def detect_fast_turbo(timeout=60):
    result = run_timed([sys.executable, str(RENDER_VIDEO), "--help"], timeout)
    help_text = (result["stdout"] or "") + (result["stderr"] or "")
    available = result["returncode"] == 0 and "--workers" in help_text
    snippet = None
    match = re.search(r".{0,40}--workers.{0,80}", help_text)
    if match:
        snippet = " ".join(match.group(0).split())
    missing = re.search(r"ModuleNotFoundError: No module named '([^']+)'",
                        help_text)
    if available:
        note = None
    elif missing:
        note = (f"render_video.py cannot start: missing Python module "
                f"'{missing.group(1)}' in {sys.executable}; install the "
                f"skill requirements for that interpreter, then re-run. "
                f"Turbo availability unknown, baseline attempted anyway")
    elif result["returncode"] != 0:
        note = ("render_video.py --help failed (see baseline run error); "
                "turbo treated as unavailable")
    else:
        note = ("render_video.py --help does not list --workers; "
                "baseline only")
    return {"flag": "--workers", "available": available,
            "helpReturncode": result["returncode"],
            "helpSnippet": snippet, "note": note}


def detect_film_turbo(timeout=60):
    """Film turbo = production segment route; --help documents it."""
    detection = {"flag": "--segment", "available": False,
                 "mentionedInSource": False, "semantics": None,
                 "helpSnippet": None, "note": None}
    if not FILM_RENDER.is_file():
        detection["note"] = "film_render.mjs missing; film cannot run"
        return detection
    source = FILM_RENDER.read_text(encoding="utf-8", errors="replace")
    detection["mentionedInSource"] = "--segment" in source
    if not shutil.which("node"):
        detection["note"] = "node not on PATH; film needs Node 20+"
        return detection
    result = run_timed(["node", str(FILM_RENDER), "--help"], timeout)
    help_text = (result["stdout"] or "") + (result["stderr"] or "")
    match = re.search(r".{0,20}--segment.{0,100}", help_text)
    if match:
        detection["helpSnippet"] = " ".join(match.group(0).split())
    if result["returncode"] == 0 and "--segment" in help_text:
        detection.update(
            available=True, semantics="segment",
            note="W parallel --segment processes (production route), "
                 "concat -c copy, detected-encoder captions encode")
    else:
        detection["note"] = ("film_render.mjs --help does not document "
                             "--segment on this checkout; film workers "
                             "above 1 cannot be measured honestly")
    return detection


# --------------------------------------------------------------------------
# one run per mode
# --------------------------------------------------------------------------

def attempt_result(mode, workers, turbo, seconds, fps):
    return {"mode": mode, "workers": workers, "turbo": turbo,
            "status": "failed", "secondsRequested": seconds,
            "fps": fps, "framesExpected": int(round(seconds * fps)),
            "wallSeconds": None, "ratioRenderPerDuration": None,
            "effectiveFps": None, "outputBytes": None, "ffprobe": None,
            "phases": {}, "commands": [], "error": None}


def finish_attempt(attempt, wall, output_path, seconds):
    attempt["wallSeconds"] = round(wall, 3)
    attempt["ratioRenderPerDuration"] = round(wall / seconds, 3)
    frames = attempt["framesExpected"]
    attempt["effectiveFps"] = round(frames / wall, 2) if wall > 0 else None
    if output_path and Path(output_path).is_file():
        attempt["outputBytes"] = Path(output_path).stat().st_size
        attempt["outputFile"] = Path(output_path).name
        attempt["ffprobe"] = ffprobe(output_path)
    attempt["status"] = "ok"
    return attempt


def fail_attempt(attempt, message, wall=None):
    attempt["status"] = "failed"
    attempt["error"] = (message or "unknown failure")[-2000:]
    if wall is not None:
        attempt["wallSeconds"] = round(wall, 3)
    return attempt


def run_fast(root, fmt, seconds, workers, turbo, args):
    project = root / "project"
    build_start = time.perf_counter()
    scene_info = build_fast_project(project, fmt, seconds)
    attempt = attempt_result("fast", workers, turbo, seconds, FAST_FPS)
    attempt["scene"] = scene_info
    attempt["phases"]["projectSetupSeconds"] = round(
        time.perf_counter() - build_start, 3)
    command = [sys.executable, str(RENDER_VIDEO), "--project", str(project),
               "--format", fmt, "--quality", args.quality,
               "--capture", "auto", "--encoder", args.encoder,
               "--subtitle-mode", "burned"]
    if turbo:
        command += ["--workers", str(workers)]
    attempt["commands"].append([str(c) for c in command])
    result = run_timed(command, args.timeout)
    attempt["phases"]["renderInvocationSeconds"] = result["wallSeconds"]
    if result["timedOut"]:
        return fail_attempt(
            attempt, f"render_video.py timed out after {args.timeout}s",
            result["wallSeconds"])
    if result["returncode"] != 0:
        return fail_attempt(
            attempt,
            f"render_video.py exited {result['returncode']}: "
            f"{(result['stderr'] or result['stdout'])[-1500:]}",
            result["wallSeconds"])
    attempt["stdoutTail"] = (result["stdout"] or "")[-2000:]
    attempt["captureEvidence"] = parse_capture_evidence(result["stdout"])
    report_path = project / "reports" / f"render-{fmt}-{args.quality}.json"
    if report_path.is_file():
        try:
            report = json.loads(report_path.read_text(encoding="utf-8"))
            attempt["renderReport"] = report
            attempt["phases"]["renderReportPhaseSeconds"] = \
                report.get("phaseSeconds")
            attempt["encoderUsed"] = report.get("encoder")
            attempt["captureEvidence"] = parse_capture_evidence(
                result["stdout"], report)
            attempt["framesRendered"] = report.get("frames")
            if report.get("frames"):
                attempt["framesExpected"] = report["frames"]
        except ValueError:
            attempt["renderReportError"] = "render report was not valid JSON"
    suffix = "-preview" if args.quality != "production" else ""
    final = project / "output" / f"final-{fmt}{suffix}.mp4"
    if not final.is_file():
        return fail_attempt(attempt, f"expected output missing: {final}",
                            result["wallSeconds"])
    total = attempt["phases"]["projectSetupSeconds"] + result["wallSeconds"]
    attempt["phases"]["totalIncludingSetupSeconds"] = round(total, 3)
    return finish_attempt(attempt, result["wallSeconds"], final, seconds)


def film_encoder_options(args, detected=None):
    """Final captions/audio encode encoder, mirroring produce_film:
    the detected encoder (NVENC when its real probe passes), unless the
    user forced libx264/h264_nvenc. The old benchmark hardcoded
    libx264 for auto, which is why film reported libx264 on an NVENC PC
    while fast reported h264_nvenc."""
    if args.encoder in ("libx264", "h264_nvenc"):
        encoder = args.encoder
    elif detected:
        encoder = detected.get("recommended") or "libx264"
    else:
        encoder = "libx264"
    if detected and encoder == detected.get("recommended"):
        return encoder, list(detected.get("options") or [])
    sys.path.insert(0, str(SCRIPTS))
    import turbo as _turbo
    return encoder, _turbo.encoder_options(encoder, "balanced",
        _turbo.target_video_bitrate(1920, 1080, 24))


def parse_capture_evidence(stdout, report=None):
    """Extract capture evidence instead of discarding renderer stdout.

    Returns {captureLines, capture, preferHardware} from VES_CAPTURE
    lines (fast) and/or the render report. preferHardware is True only
    when a line/report actually says so; None when unknown.
    """
    lines = [line.strip() for line in (stdout or "").splitlines()
             if line.strip().startswith("VES_CAPTURE")]
    capture = None
    prefer = None
    for line in lines:
        if "webcodecs" in line:
            capture = "webcodecs"
        if "prefer-hardware" in line:
            prefer = True
        elif "prefer-software" in line and prefer is None:
            prefer = False
    if report:
        # Parent chunk report says capture=auto; the VES_CAPTURE lines
        # from the chunk children are the ground truth.
        if report.get("capture") not in (None, "auto"):
            capture = report["capture"]
        accel = report.get("webcodecsHardwareAcceleration")
        if accel == "prefer-hardware":
            prefer = True
        elif accel and prefer is None:
            prefer = False
    return {"captureLines": lines, "capture": capture,
            "preferHardware": prefer}


def parse_film_report(stdout):
    for line in reversed((stdout or "").splitlines()):
        line = line.strip()
        if not line:
            continue
        try:
            parsed = json.loads(line)
        except ValueError:
            continue
        if isinstance(parsed, dict) and ("frames" in parsed
                                         or "segment" in parsed):
            return parsed
    return None


def run_film(root, fmt, seconds, workers, turbo, semantics, args):
    """Film via the production route: W parallel segment processes
    (WebCodecs prefer-hardware or JPEG into the detected ffmpeg
    encoder), concat -c copy, captions/audio encode on the detected
    encoder. Same route film_mode.produce_film runs, so the number is
    the production number (NVENC on an NVENC PC)."""
    project = root / "project"
    build_start = time.perf_counter()
    scene_info = build_film_project(project, fmt, seconds)
    attempt = attempt_result("film", workers, turbo, seconds, FILM_FPS)
    attempt["scene"] = scene_info
    attempt["phases"]["projectSetupSeconds"] = round(
        time.perf_counter() - build_start, 3)
    node = shutil.which("node")
    if not node:
        return fail_attempt(attempt, "node not found on PATH; film mode "
                                     "needs Node 20+ (see film_mode.py)")
    sys.path.insert(0, str(SCRIPTS))
    import turbo as _turbo
    detected = _turbo.detect_encoders(profile="balanced",
        target_bitrate=_turbo.target_video_bitrate(1920, 1080, FILM_FPS))
    attempt["encoderDetection"] = {
        "available": detected.get("available"),
        "recommended": detected.get("recommended")}
    vendor = FILM_VENDOR if FILM_VENDOR.is_dir() else root / "vendor"
    vendor.mkdir(parents=True, exist_ok=True)
    seg_dir = root / "segments"
    seg_dir.mkdir(parents=True, exist_ok=True)
    render_start = time.perf_counter()
    bounds = [(seconds * i / workers, seconds / workers)
              for i in range(workers)]
    procs = []
    for index, (seg_start, seg_dur) in enumerate(bounds):
        out = seg_dir / f"seg-{index:04d}.mp4"
        command = [node, str(FILM_RENDER), "--project", str(project),
                   "--vendor", str(vendor), "--out", str(seg_dir),
                   "--segment", str(out),
                   "--start-sec", f"{seg_start:.3f}",
                   "--duration-sec", f"{seg_dur:.3f}",
                   "--fps", str(FILM_FPS), "--unique-fps", "12",
                   "--encoder", "auto",
                   "--ffmpeg-encoder", detected["recommended"],
                   "--bitrate", str(_turbo.target_video_bitrate(1920, 1080, FILM_FPS)),
                   "--timeout-ms", "120000"]
        attempt["commands"].append([str(c) for c in command])
        kwargs = ({"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP}
                  if os.name == "nt" else {"start_new_session": True})
        try:
            procs.append((out, subprocess.Popen(
                [str(c) for c in command], stdout=subprocess.PIPE,
                stderr=subprocess.PIPE, text=True, encoding="utf-8",
                errors="replace", **kwargs)))
        except OSError as exc:
            return fail_attempt(attempt, f"could not start segment "
                                         f"{index}: {exc}")
    deadline = render_start + args.timeout
    segment_reports = []
    for index, (out, proc) in enumerate(procs):
        remaining = deadline - time.perf_counter()
        try:
            stdout, stderr = proc.communicate(timeout=max(1, remaining))
        except subprocess.TimeoutExpired:
            kill_tree(proc)
            return fail_attempt(
                attempt, f"film segment {index} timed out after "
                         f"{args.timeout}s",
                time.perf_counter() - render_start)
        if proc.returncode != 0 or not out.is_file():
            return fail_attempt(
                attempt, f"film segment {index} exited "
                         f"{proc.returncode}: "
                         f"{(stderr or stdout)[-1200:]}",
                time.perf_counter() - render_start)
        report = parse_film_report(stdout)
        if report and report.get("blocked"):
            return fail_attempt(attempt, "film scene tried network "
                                         "access: "
                                         + ", ".join(report["blocked"][:3]),
                                time.perf_counter() - render_start)
        if report:
            segment_reports.append(report)
    render_wall = time.perf_counter() - render_start
    attempt["phases"]["frameRenderSeconds"] = round(render_wall, 3)
    attempt["segmentReports"] = segment_reports
    seg_info = [r.get("segment") or {} for r in segment_reports]
    attempt["framesRendered"] = sum(i.get("outputFrames") or 0
                                    for i in seg_info) or None
    if attempt["framesRendered"]:
        attempt["framesExpected"] = attempt["framesRendered"]
    routes = sorted({i.get("route") for i in seg_info if i.get("route")})
    seg_encoders = sorted({i.get("encoder") for i in seg_info
                           if i.get("encoder")})
    attempt["captureEvidence"] = {
        "captureLines": [f"VES_CAPTURE film {r} {e}"
                         for r, e in zip(routes, seg_encoders)],
        "capture": routes[0] if len(routes) == 1 else routes or None,
        "preferHardware": any(
            (i.get("webcodecs") or {}).get("hardwareAcceleration")
            == "prefer-hardware" for i in seg_info) or None,
        "segmentEncoders": seg_encoders,
        "fallbackReasons": sorted({i["fallbackReason"] for i in seg_info
                                   if i.get("fallbackReason")}),
    }
    # Concat (workers > 1) then captions/audio encode, like produce_film.
    silent = seg_dir / "film-silent.mp4"
    if workers == 1:
        silent = procs[0][0]
    else:
        try:
            _turbo.concat_segments([str(o) for o, _ in procs], silent)
        except Exception as exc:
            return fail_attempt(attempt, f"segment concat failed: {exc}",
                                render_wall)
    narration = project / "production" / "narration" / "narration-master.wav"
    srt = project / "production" / "subtitles" / f"subtitles.{fmt}.srt"
    output_dir = project / "output"
    output_dir.mkdir(parents=True, exist_ok=True)
    final = output_dir / f"final-{fmt}.mp4"
    encoder, encoder_opts = film_encoder_options(args, detected)
    attempt["encoderUsed"] = encoder
    srt_arg = str(srt).replace("\\", "/").replace(":", "\\:")
    command = ["ffmpeg", "-y", "-i", str(silent), "-i", str(narration),
               "-vf", f"subtitles='{srt_arg}':force_style='FontSize=22,"
                      "PrimaryColour=&HFFFFFF,OutlineColour=&H40000000,"
                      "BorderStyle=1,Outline=2,Alignment=2,MarginV=36'",
               "-map", "0:v", "-map", "1:a", "-c:v", encoder,
               *encoder_opts, "-pix_fmt", "yuv420p",
               "-c:a", "aac", "-b:a", str(_turbo.audio_bitrate()), "-shortest", str(final)]
    attempt["commands"].append([str(c) for c in command])
    encode = run_timed(command, args.timeout)
    attempt["phases"]["encodeSeconds"] = encode["wallSeconds"]
    if encode["timedOut"] or encode["returncode"] != 0 or not final.is_file():
        return fail_attempt(
            attempt, f"film ffmpeg encode failed "
                     f"({encode['returncode']}): "
                     f"{(encode['stderr'] or '')[-1500:]}",
            render_wall + encode["wallSeconds"])
    total = render_wall + encode["wallSeconds"]
    attempt["phases"]["totalIncludingSetupSeconds"] = round(
        total + attempt["phases"]["projectSetupSeconds"], 3)
    return finish_attempt(attempt, total, final, seconds)


# --------------------------------------------------------------------------
# environment, summary, table
# --------------------------------------------------------------------------

def environment_info():
    info = {"platform": platform.platform(),
            "system": platform.system(), "machine": platform.machine(),
            "python": platform.python_version(),
            "logicalCores": os.cpu_count(),
            "vesUseNvencEnv": os.environ.get("VES_USE_NVENC")}
    node = shutil.which("node")
    if node:
        result = run_timed([node, "--version"], 15)
        info["node"] = (result["stdout"] or "").strip() or None
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg:
        result = run_timed([ffmpeg, "-version"], 15)
        info["ffmpeg"] = ((result["stdout"] or "").splitlines() or [None])[0]
    else:
        info["ffmpeg"] = None
    smi = shutil.which("nvidia-smi")
    if smi:
        result = run_timed(
            [smi, "--query-gpu=name,driver_version",
             "--format=csv,noheader"], 15)
        if result["returncode"] == 0 and result["stdout"].strip():
            info["gpu"] = result["stdout"].strip().splitlines()[0]
    repo_root = SCRIPTS.parents[3]
    if (repo_root / ".git").exists() and shutil.which("git"):
        result = run_timed(["git", "-C", str(repo_root),
                            "rev-parse", "--abbrev-ref", "HEAD"], 15)
        branch = (result["stdout"] or "").strip()
        result = run_timed(["git", "-C", str(repo_root),
                            "rev-parse", "--short", "HEAD"], 15)
        commit = (result["stdout"] or "").strip()
        if branch or commit:
            info["git"] = {"branch": branch or None, "commit": commit or None}
    return info


def summarize(entry):
    attempts = [a for a in entry["attempts"] if a["status"] == "ok"]
    if not attempts:
        entry["summary"] = None
        return entry
    def median(key):
        values = [a[key] for a in attempts if a.get(key) is not None]
        return round(statistics.median(values), 3) if values else None
    entry["summary"] = {
        "attemptsOk": len(attempts),
        "attemptsTotal": len(entry["attempts"]),
        "wallSecondsMedian": median("wallSeconds"),
        "ratioRenderPerDurationMedian": median("ratioRenderPerDuration"),
        "effectiveFpsMedian": median("effectiveFps"),
        "outputBytesMedian": median("outputBytes"),
        "encoderUsed": attempts[0].get("encoderUsed"),
        "captureEvidence": attempts[0].get("captureEvidence"),
    }
    return entry


def print_table(results, seconds, fmt):
    print(f"\nVES render-turbo benchmark - {seconds:g}s {fmt}, "
          f"production scene (deterministic, silent, burned captions)")
    header = (f"{'mode':<6} {'workers':>7} {'turbo':<22} {'status':<8} "
              f"{'wall s':>9} {'ratio':>7} {'eff fps':>8} {'speedup':>8} "
              f"{'size MB':>8}  encoder / phases")
    print(header)
    print("-" * len(header))
    for entry in results:
        summary = entry.get("summary")
        if entry["status"] == "skipped":
            print(f"{entry['mode']:<6} {entry['workers']:>7} "
                  f"{'unavailable':<22} {'skipped':<8} "
                  f"{'-':>9} {'-':>7} {'-':>8} {'-':>8} {'-':>8}  "
                  f"{entry.get('note') or ''}")
            continue
        if not summary:
            error = ""
            if entry["attempts"]:
                error = (entry["attempts"][0].get("error") or "") \
                    .splitlines()[-1][:90] if entry["attempts"][0].get(
                        "error") else ""
            print(f"{entry['mode']:<6} {entry['workers']:>7} "
                  f"{'yes' if entry['turbo'] else 'baseline':<22} "
                  f"{'FAILED':<8} {'-':>9} {'-':>7} {'-':>8} {'-':>8} "
                  f"{'-':>8}  {error}")
            continue
        size_mb = (summary["outputBytesMedian"] / 1e6
                   if summary["outputBytesMedian"] else None)
        speedup = entry.get("speedupVsWorkers1")
        phases = ""
        first = next((a for a in entry["attempts"]
                      if a["status"] == "ok"), None)
        if first:
            report_phases = (first.get("phases") or {}).get(
                "renderReportPhaseSeconds")
            if report_phases:
                phases = " ".join(f"{k}={v:g}s" for k, v in
                                  report_phases.items())
            elif (first.get("phases") or {}).get("frameMs"):
                stats = first["phases"]["frameMs"]
                phases = (f"frames={first['phases'].get('frameRenderSeconds')}s "
                          f"encode={first['phases'].get('encodeSeconds')}s "
                          f"frame p50={stats['p50Ms']}ms p95={stats['p95Ms']}ms")
        print(f"{entry['mode']:<6} {entry['workers']:>7} "
              f"{'yes' if entry['turbo'] else 'baseline':<22} "
              f"{'ok':<8} {summary['wallSecondsMedian']:>9.2f} "
              f"{summary['ratioRenderPerDurationMedian']:>7.2f} "
              f"{summary['effectiveFpsMedian']:>8.1f} "
              f"{(f'{speedup:.2f}x' if speedup else '-'):>8} "
              f"{(f'{size_mb:.2f}' if size_mb is not None else '-'):>8}  "
              f"{summary.get('encoderUsed') or '?'}  {phases}")


# --------------------------------------------------------------------------
# main
# --------------------------------------------------------------------------

def parse_workers(text):
    workers = []
    for part in text.split(","):
        part = part.strip()
        if not part:
            continue
        value = int(part)
        if not 1 <= value <= 32:
            raise argparse.ArgumentTypeError(
                f"workers must be 1-32, got {value}")
        if value not in workers:
            workers.append(value)
    if not workers:
        raise argparse.ArgumentTypeError("at least one worker count required")
    return workers


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Deterministic before/after benchmark for the VES "
                    "render engine (fast + film). No network, no "
                    "VoiceStudio; silent audio and synthetic captions.")
    parser.add_argument("--mode", choices=["fast", "film", "both"],
                        default="both")
    parser.add_argument("--seconds", type=float, default=6,
                        help="scene duration per run (default 6)")
    parser.add_argument("--format", choices=["long-form", "short-form"],
                        default="long-form")
    parser.add_argument("--workers", type=parse_workers, default=[1, 2, 4],
                        help="comma list, e.g. 1,2,4")
    parser.add_argument("--out", default="benchmark-turbo-report.json",
                        help="JSON report path")
    parser.add_argument("--quality", choices=["preview", "production"],
                        default="production",
                        help="fast-mode quality (film is always 1920x1080)")
    parser.add_argument("--encoder",
                        choices=["auto", "libx264", "h264_nvenc"],
                        default="auto",
                        help="auto = production default (libx264 unless "
                             "VES_USE_NVENC=1); use h264_nvenc on the PC "
                             "to measure the GPU path")
    parser.add_argument("--repeats", type=int, default=1,
                        help="repeat each run N times; table shows median")
    parser.add_argument("--timeout", type=float, default=None,
                        help="per-invocation timeout seconds "
                             "(default: max(600, 120 x scene seconds))")
    parser.add_argument("--keep", action="store_true",
                        help="keep the temp projects for inspection")
    args = parser.parse_args(argv)
    if not 1 <= args.seconds <= 3600:
        parser.error("--seconds must be between 1 and 3600")
    if not 1 <= args.repeats <= 10:
        parser.error("--repeats must be between 1 and 10")
    if args.timeout is None:
        args.timeout = max(600.0, 120.0 * args.seconds)

    modes = ["fast", "film"] if args.mode == "both" else [args.mode]
    detection = {}
    if "fast" in modes:
        detection["fast"] = detect_fast_turbo()
    if "film" in modes:
        detection["film"] = detect_film_turbo()

    temp_root = Path(tempfile.mkdtemp(prefix="ves-turbo-bench-"))
    results, any_failed = [], False
    try:
        for mode in modes:
            if mode == "film" and args.format == "short-form":
                # film_mode only verifies 1920x1080 long-form today; do
                # not fake a short-form film number.
                for workers in args.workers:
                    results.append({
                        "mode": mode, "workers": workers, "turbo": False,
                        "status": "skipped", "attempts": [],
                        "summary": None,
                        "note": "film mode is 1920x1080 long-form only "
                                "today (film_mode.check_job)"})
                continue
            turbo = bool(detection[mode]["available"])
            plan = [(w, True) for w in args.workers] if turbo else \
                [(1, False)] + [(w, False) for w in args.workers if w != 1]
            for workers, use_turbo in plan:
                entry = {"mode": mode, "workers": workers,
                         "turbo": use_turbo, "status": "ok",
                         "attempts": [], "summary": None}
                if not turbo and workers != 1:
                    entry.update(
                        status="skipped",
                        note=detection[mode].get("note")
                        or "turbo unavailable; baseline not repeated")
                    results.append(entry)
                    continue
                for repeat in range(args.repeats):
                    run_root = temp_root / f"{mode}-w{workers}-r{repeat + 1}"
                    run_root.mkdir(parents=True, exist_ok=True)
                    if mode == "fast":
                        attempt = run_fast(run_root, args.format,
                                           args.seconds, workers,
                                           use_turbo, args)
                    else:
                        attempt = run_film(
                            run_root, args.format, args.seconds, workers,
                            use_turbo, detection[mode].get("semantics"),
                            args)
                    entry["attempts"].append(attempt)
                    if attempt["status"] != "ok":
                        any_failed = True
                if not any(a["status"] == "ok" for a in entry["attempts"]):
                    entry["status"] = "failed"
                results.append(summarize(entry))
        # Speedup of each worker count vs. the same mode at workers=1.
        for mode in modes:
            baseline = next((e for e in results
                             if e["mode"] == mode and e["workers"] == 1
                             and e.get("summary")), None)
            if not baseline:
                continue
            base_wall = baseline["summary"]["wallSecondsMedian"]
            for entry in results:
                if entry["mode"] == mode and entry.get("summary"):
                    wall = entry["summary"]["wallSecondsMedian"]
                    entry["speedupVsWorkers1"] = \
                        round(base_wall / wall, 3) if wall else None
        report = {
            "schemaVersion": 1,
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "args": {"mode": args.mode, "seconds": args.seconds,
                     "format": args.format, "workers": args.workers,
                     "quality": args.quality, "encoder": args.encoder,
                     "repeats": args.repeats, "timeout": args.timeout,
                     "keep": args.keep},
            "environment": environment_info(),
            "turboDetection": detection,
            "scene": {
                "fast": "lemo:dataviz adapter scenes (fixed 24-point "
                        "series, progressive reveal), burned synthetic "
                        "SRT, silent WAV, pipe capture",
                "film": "synthetic deterministic canvas2d scenes/film.js, "
                        "production segment route (W parallel "
                        "film_render.mjs --segment, concat -c copy, "
                        "detected-encoder captions encode), burned "
                        "synthetic SRT, silent WAV",
                "network": "none", "voiceStudio": "not used"},
            "results": results,
            "tempRoot": str(temp_root) if args.keep else None,
            "notes": [
                "ratio = wall seconds per second of video; below 1.0 is "
                "faster than real time.",
                "effectiveFps = rendered frames / wall seconds.",
                "Fast wall = render_video.py invocation (browser setup, "
                "capture, pipe encode, assembly); setup of the synthetic "
                "project is reported separately in phases.",
                "Film wall = frame render + ffmpeg encode; per-frame ms "
                "come from film_render.mjs frame reports.",
                "Compare before/after on the SAME machine, seconds, "
                "format and encoder; medians need --repeats 3+ to mean "
                "much.",
                "Skipped worker rows mean the turbo flag does not exist "
                "yet on this checkout; the baseline was measured once.",
            ],
        }
        out_path = Path(args.out).expanduser()
        if not out_path.is_absolute():
            out_path = Path.cwd() / out_path
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(report, indent=2) + "\n",
                            encoding="utf-8")
        print_table(results, args.seconds, args.format)
        print(f"\nJSON report: {out_path}")
        if args.keep:
            print(f"Temp projects kept at: {temp_root}")
        return 1 if any_failed else 0
    finally:
        if not args.keep:
            shutil.rmtree(temp_root, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
