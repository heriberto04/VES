"""Turbo render primitives shared by the Fast (Canvas) and Film renderers.

Local-only helpers, standard library only, no network and no GPU required to
import or unit-test.  Everything here is deterministic except encoder probing
(which really encodes three synthetic frames, because an encoder listed by
``ffmpeg -encoders`` is not proof the hardware/driver path works) and the
thread-safe chunk queue.

Design notes
------------
* Work stealing: a render is split into many small chunks (target
  ``workers * 4``, bounded by ``min_chunk_sec``/``max_chunk_sec``) and workers
  pull the next chunk from one shared queue whenever they finish.  A slow
  scene therefore cannot strand one worker with a huge tail while the others
  idle, which is what a static ``total / workers`` split does.
* Chunk cuts land on scene boundaries whenever scenes are usable units:
  scenes are accumulated up to the target size, and only a scene that is too
  long on its own is split internally.
* Encoder quality equivalence: ``balanced`` is the production default
  (cq/crf 20, NVENC ``p4``, libx264 ``veryfast``).  ``fast`` keeps the *same*
  cq/crf 20 quality target and only trades compression efficiency (larger
  files) for speed via a faster preset, so it does not degrade the quality
  target.  ``quality`` lowers cq/crf to 18 and slows the preset one notch.
  Hardware cq/global-quality/qp values are each encoder's own constant-quality
  scale aimed at the same ~crf-20 visual target; they are not bit-identical
  to libx264 crf, and VideoToolbox ``-q:v`` (1-100, higher is better) is the
  roughest mapping of the set.
* Compact encode: production passes a capped-VBR target bitrate
  (``target_video_bitrate``) instead of uncapped cq/crf 20 / WebCodecs
  16-20 Mbps, which produced ~16 Mbps / 855 MB for a 424.6 s Film video.
  1080p24 targets ~1.49 Mbps video + 128 kbps AAC (~86 MB at 424.6 s).
* Dedup: hand-drawn styles (e.g. Crayon at 12 drawings/sec shown at 24/30
  fps) and static scenes only need each unique drawing rendered once; the
  repeat counts say how many output frames each drawing covers.
"""

from __future__ import annotations

import json
import math
import os
import subprocess
import sys
import tempfile
import threading
import time
from collections import deque
from fractions import Fraction
from pathlib import Path

__all__ = [
    'plan_chunks',
    'auto_workers',
    'detect_encoders',
    'clear_encoder_cache',
    'encoder_options',
    'target_video_bitrate',
    'audio_bitrate',
    'size_budget_bytes',
    'COMPACT_BPP',
    'unique_frame_times',
    'unique_frame_plan',
    'dedup_plan',
    'concat_segments',
    'ChunkQueue',
    'ChunkQueueError',
    'format_progress',
    'emit_progress',
    'progress_line',
    'StreamSink',
    'make_stream_handler',
]

PROFILES = ('quality', 'balanced', 'fast')
_HARDWARE_ORDER = {
    'windows': ('h264_nvenc', 'h264_qsv', 'h264_amf'),
    'linux': ('h264_nvenc', 'h264_qsv', 'h264_amf'),
    'darwin': ('h264_videotoolbox',),
}
_FALLBACK_ENCODER = 'libx264'
_MAX_WORKERS = 8
_GPU_WORKER_CAP = 4
_MEM_PER_WORKER_GB = 1.2


# --------------------------------------------------------------------------
# Chunk planning
# --------------------------------------------------------------------------

def _chunk_dict(index, start_frame, end_frame, fps):
    frames = end_frame - start_frame
    return {
        'index': index,
        'start_frame': start_frame,
        'end_frame': end_frame,  # exclusive
        'frames': frames,
        'frame_count': frames,
        'start_sec': start_frame / fps,
        'end_sec': end_frame / fps,
        'dur_sec': frames / fps,
    }


def _balanced_sizes(total, count):
    """Split ``total`` into ``count`` integer sizes differing by at most 1."""
    base, remainder = divmod(total, count)
    return [base + 1 if i < remainder else base for i in range(count)]


def plan_chunks(total_frames, fps, workers=1, scene_boundaries_frames=None,
                min_chunk_sec=2.0, max_chunk_sec=10.0):
    """Plan small, balanced render chunks covering ``total_frames`` exactly.

    Returns a list of dicts ``{index, start_frame, end_frame (exclusive),
    frames, frame_count, start_sec, end_sec, dur_sec}`` with no gaps and no
    overlaps, in frame order, deterministically for the same inputs.

    The chunk count targets ``workers * 4`` (enough pieces for work stealing
    to smooth out uneven scene costs) clamped so chunks stay within
    ``[min_chunk_sec, max_chunk_sec]`` whenever the total allows it.  When
    ``scene_boundaries_frames`` is given, cuts prefer those boundaries:
    scenes are packed up to the target size and only over-long scenes are
    split internally.
    """
    total_frames = int(total_frames)
    fps = float(fps)
    workers = int(workers)
    if total_frames < 0:
        raise ValueError('total_frames must be >= 0')
    if fps <= 0:
        raise ValueError('fps must be > 0')
    if workers < 1:
        raise ValueError('workers must be >= 1')
    if min_chunk_sec <= 0 or max_chunk_sec < min_chunk_sec:
        raise ValueError('require 0 < min_chunk_sec <= max_chunk_sec')
    if total_frames == 0:
        return []

    min_frames = max(1, round(min_chunk_sec * fps))
    max_frames = max(min_frames, math.ceil(max_chunk_sec * fps))

    by_max = math.ceil(total_frames / max_frames)
    by_min = max(1, total_frames // min_frames)
    count = min(max(workers * 4, by_max), max(by_max, by_min))
    count = max(1, min(count, total_frames))

    boundaries = sorted({
        int(b) for b in (scene_boundaries_frames or [])
        if 0 < int(b) < total_frames
    })

    if not boundaries:
        cuts = []
        pos = 0
        for size in _balanced_sizes(total_frames, count):
            pos += size
            cuts.append(pos)
    else:
        cuts = _scene_aligned_cuts(total_frames, boundaries, count,
                                   min_frames, max_frames)

    chunks = []
    start = 0
    for index, end in enumerate(cuts):
        chunks.append(_chunk_dict(index, start, end, fps))
        start = end
    return chunks


def _scene_aligned_cuts(total_frames, boundaries, count, min_frames, max_frames):
    target = total_frames / count
    edges = [0, *boundaries, total_frames]

    # Units are whole scenes, except scenes too long to be one chunk, which
    # are pre-split into balanced pieces.  Unit ends are therefore scene
    # boundaries except inside an over-long scene.
    units = []  # (start, end)
    for start, end in zip(edges, edges[1:]):
        length = end - start
        if length > max_frames or (length > 1.5 * target
                                    and length >= 2 * min_frames):
            pieces = max(math.ceil(length / max_frames),
                         math.ceil(length / (1.5 * target)))
            pieces = min(pieces, max(1, length // min_frames))
            pos = start
            for size in _balanced_sizes(length, pieces):
                units.append((pos, pos + size))
                pos += size
        else:
            units.append((start, end))

    cuts = []
    cur_start, cur_end = units[0]
    for start, end in units[1:]:
        cur_size = cur_end - cur_start
        would_exceed = (end - cur_start) > max_frames
        # Cut before this unit once the current chunk is big enough, or when
        # adding the unit would blow past max_chunk_sec, which is a hard cap
        # (it bounds the tail latency work stealing has to absorb).  A
        # resulting small chunk is harmless: some worker picks it up last.
        if cur_size >= target or would_exceed:
            cuts.append(cur_end)
            cur_start = start
        cur_end = end
    cuts.append(total_frames)

    # Fold a sliver tail into the previous chunk instead of rendering a
    # near-empty segment (concat/startup overhead would dominate it), as
    # long as the merged chunk still respects max_chunk_sec.
    if len(cuts) > 1:
        tail = cuts[-1] - cuts[-2]
        merged = cuts[-1] - (cuts[-3] if len(cuts) > 2 else 0)
        if tail < 0.5 * min_frames and merged <= max_frames:
            cuts.pop(-2)
    return cuts


# --------------------------------------------------------------------------
# Worker count
# --------------------------------------------------------------------------

def _detect_mem_gb():
    """Best-effort total RAM in GiB, or None when it cannot be read."""
    try:
        pages = os.sysconf('SC_PHYS_PAGES')
        page_size = os.sysconf('SC_PAGE_SIZE')
        if pages and page_size:
            return pages * page_size / float(1024 ** 3)
    except (AttributeError, OSError, ValueError):
        pass
    if sys.platform == 'win32':
        try:
            import ctypes

            class _MemoryStatus(ctypes.Structure):
                _fields_ = [('dwLength', ctypes.c_ulong),
                            ('dwMemoryLoad', ctypes.c_ulong),
                            ('ullTotalPhys', ctypes.c_ulonglong),
                            ('ullAvailPhys', ctypes.c_ulonglong),
                            ('ullTotalPageFile', ctypes.c_ulonglong),
                            ('ullAvailPageFile', ctypes.c_ulonglong),
                            ('ullTotalVirtual', ctypes.c_ulonglong),
                            ('ullAvailVirtual', ctypes.c_ulonglong),
                            ('ullAvailExtendedVirtual', ctypes.c_ulonglong)]

            status = _MemoryStatus()
            status.dwLength = ctypes.sizeof(_MemoryStatus)
            if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status)):
                return status.ullTotalPhys / float(1024 ** 3)
        except Exception:
            pass
    return None


def auto_workers(cores=None, mem_gb=None, gpu=False, env=None,
                 mem_per_worker_gb=_MEM_PER_WORKER_GB):
    """Pick a safe render worker count in ``[1, 8]``.

    ``VES_RENDER_WORKERS`` in ``env`` (default: ``os.environ``) overrides the
    heuristic and is clamped to ``[1, 8]``; an unparseable value is ignored.
    Otherwise: measured on the VM, one worker (Chromium raster + ffmpeg
    encode) saturates ~2 cores, and 4 workers on 4 cores was 0.65x the
    speed of 1 -- so ~2 cores per worker, one core left free; hardware
    encode frees the ffmpeg share, so GPU machines get one extra worker.
    Capped by RAM at ~``mem_per_worker_gb`` per worker (a
    browser/three.js or Canvas context plus its ffmpeg), and capped at 4
    concurrent GPU contexts when ``gpu`` is true (NVENC session limits and
    VRAM).  ``cores``/``mem_gb`` are injectable for tests; ``mem_gb=None``
    auto-detects, and undetectable RAM applies no memory cap.
    """
    environ = os.environ if env is None else env
    override = environ.get('VES_RENDER_WORKERS')
    if override is not None and str(override).strip() != '':
        try:
            return max(1, min(_MAX_WORKERS, int(float(str(override).strip()))))
        except (TypeError, ValueError):
            pass  # fall through to the heuristic

    if cores is None:
        cores = os.cpu_count() or 1
    cores = max(1, int(cores))
    workers = max(1, (cores - 1) // 2 + (1 if gpu else 0))

    if mem_gb is None:
        mem_gb = _detect_mem_gb()
    if mem_gb is not None and mem_per_worker_gb > 0:
        workers = min(workers, max(1, int(float(mem_gb) // mem_per_worker_gb)))

    if gpu:
        workers = min(workers, _GPU_WORKER_CAP)
    return max(1, min(_MAX_WORKERS, workers))


# --------------------------------------------------------------------------
# Encoder detection
# --------------------------------------------------------------------------

# Compact-encode budget: bits per pixel per output frame.  Explainer
# content is mostly static with large flat areas; Film unique drawings run
# at 12/s shown at 24 fps, so the effective budget per unique drawing is
# double.  0.030 bpp at 1920x1080x24 = 1.49 Mbps video; +128 kbps AAC
# gives ~86 MB for 424.6 s (goal: <100 MB, ~85-95 MB).
COMPACT_BPP = 0.030
PREVIEW_BPP = 0.018
AUDIO_BITRATE = 128_000


def target_video_bitrate(width, height, fps=24, quality='production'):
    """Capped-VBR video target (bit/s) scaled by resolution and fps.

    Formula: ``width * height * fps * bpp`` clamped to [350k, 2.5M], so
    1920x1080 and 1080x1920 at 24 fps both target ~1.49 Mbps and 720p
    targets ~0.66 Mbps.  Duration does not change the rate; it only
    multiplies into file size (see :func:`size_budget_bytes`).
    """
    width, height, fps = float(width), float(height), float(fps)
    if width <= 0 or height <= 0 or fps <= 0:
        raise ValueError('width, height and fps must be > 0')
    bpp = PREVIEW_BPP if quality == 'preview' else COMPACT_BPP
    return int(max(350_000, min(2_500_000, width * height * fps * bpp)))


def audio_bitrate(quality='production'):
    """AAC narration bitrate: 128 kbps production, 96 kbps preview."""
    return 96_000 if quality == 'preview' else AUDIO_BITRATE


def size_budget_bytes(duration_sec, width, height, fps=24,
                      quality='production'):
    """Expected upper file size: (video target x1.15 VBV headroom +
    audio) x duration / 8.  QA warns above this x1.10; it never fails a
    job on size alone."""
    duration_sec = float(duration_sec)
    if duration_sec < 0:
        raise ValueError('duration_sec must be >= 0')
    rate = target_video_bitrate(width, height, fps, quality) * 1.15 \
        + audio_bitrate(quality)
    return int(rate * duration_sec / 8)


def encoder_options(encoder, profile='balanced', target_bitrate=None):
    """ffmpeg quality options for ``encoder`` under a production profile.

    Without ``target_bitrate`` this is the legacy constant-quality set
    (cq/crf 20; kept for probes/back-compat).  Production passes
    ``target_bitrate`` (see :func:`target_video_bitrate`) and gets
    capped VBR: average = target, ``maxrate`` 1.4x, ``bufsize`` 2.8x,
    quality preset (NVENC p6 + AQ + multipass, libx264 medium), so file
    size is predictable instead of grain-driven.  AV1/HEVC encoders are
    supported here for opt-in re-encode; the production default stays
    H.264 for dashboard/browser preview compatibility.
    """
    if profile not in PROFILES:
        raise ValueError('profile must be one of %r' % (PROFILES,))
    cq = 18 if profile == 'quality' else 20
    if target_bitrate:
        target = int(target_bitrate)
        if target <= 0:
            raise ValueError('target_bitrate must be > 0')
        maxrate, bufsize = int(target * 1.4), int(target * 2.8)
        capped = ['-b:v', str(target), '-maxrate', str(maxrate),
                  '-bufsize', str(bufsize)]
        if encoder in ('h264_nvenc', 'hevc_nvenc', 'av1_nvenc'):
            preset = {'quality': 'p7', 'balanced': 'p6', 'fast': 'p4'}[profile]
            return ['-preset', preset, '-tune', 'hq', '-rc', 'vbr', *capped,
                    '-multipass', 'fullres', '-rc-lookahead', '32',
                    '-spatial-aq', '1', '-temporal-aq', '1']
        if encoder in ('h264_qsv', 'hevc_qsv', 'av1_qsv'):
            preset = {'quality': 'slow', 'balanced': 'medium',
                      'fast': 'veryfast'}[profile]
            return ['-preset', preset, *capped, '-look_ahead', '1']
        if encoder in ('h264_amf', 'hevc_amf', 'av1_amf'):
            quality = {'quality': 'quality', 'balanced': 'balanced',
                       'fast': 'speed'}[profile]
            return ['-quality', quality, '-rc', 'vbr_peak', *capped]
        if encoder in ('h264_videotoolbox', 'hevc_videotoolbox'):
            return capped
        if encoder in ('libx264', 'libx265'):
            preset = {'quality': 'slow', 'balanced': 'medium',
                      'fast': 'veryfast'}[profile]
            opts = ['-preset', preset, *capped]
            if encoder == 'libx265':
                opts += ['-tag:v', 'hvc1']
            return opts
        if encoder == 'libsvtav1':
            preset = {'quality': '5', 'balanced': '6', 'fast': '8'}[profile]
            return ['-preset', preset, '-b:v', str(target)]
        raise ValueError('unknown encoder: %r' % (encoder,))
    if encoder == 'h264_nvenc':
        preset = {'quality': 'p5', 'balanced': 'p4', 'fast': 'p2'}[profile]
        return ['-preset', preset, '-tune', 'hq', '-rc', 'vbr',
                '-cq', str(cq), '-b:v', '0']
    if encoder == 'h264_qsv':
        preset = {'quality': 'medium', 'balanced': 'veryfast',
                  'fast': 'veryfast'}[profile]
        return ['-preset', preset, '-global_quality', str(cq)]
    if encoder == 'h264_amf':
        quality = {'quality': 'quality', 'balanced': 'balanced',
                   'fast': 'speed'}[profile]
        return ['-quality', quality, '-rc', 'cqp',
                '-qp_i', str(cq), '-qp_p', str(cq)]
    if encoder == 'h264_videotoolbox':
        # -q:v is 1..100, higher is better; ~65 sits near crf 20 visually,
        # 75 is the quality-profile step up.  Approximate by nature.
        return ['-q:v', '75' if profile == 'quality' else '65']
    if encoder == 'libx264':
        preset = {'quality': 'medium', 'balanced': 'veryfast',
                  'fast': 'superfast'}[profile]
        return ['-preset', preset, '-crf', str(cq)]
    raise ValueError('unknown encoder: %r' % (encoder,))


def _normalize_platform(platform):
    name = (platform or sys.platform).lower()
    if name.startswith('win'):
        return 'windows'
    if name in ('darwin', 'macos', 'mac', 'osx'):
        return 'darwin'
    return 'linux'


def _run(runner, cmd):
    """Call an injectable runner and normalize to (returncode, stdout, stderr).

    A runner may return a CompletedProcess-like object, a dict with
    returncode/stdout/stderr, a ``(returncode, stdout, stderr)`` or
    ``(returncode, stderr)`` tuple, a bare returncode int, or None (success).
    """
    if runner is None:
        result = subprocess.run(cmd, capture_output=True, text=True,
                                encoding='utf-8', errors='replace')
    else:
        result = runner(cmd)
    if result is None:
        return 0, '', ''
    if isinstance(result, int):
        return result, '', ''
    if isinstance(result, dict):
        return (int(result.get('returncode', 0)),
                result.get('stdout') or '', result.get('stderr') or '')
    if isinstance(result, (tuple, list)):
        if len(result) >= 3:
            return int(result[0]), result[1] or '', result[2] or ''
        if len(result) == 2:
            return int(result[0]), '', result[1] or ''
        return int(result[0]), '', ''
    return (int(getattr(result, 'returncode', 0)),
            getattr(result, 'stdout', '') or '',
            getattr(result, 'stderr', '') or '')


def _probe_runner(cmd):
    return subprocess.run(cmd, capture_output=True, text=True,
                          encoding='utf-8', errors='replace', timeout=30)


_encoder_cache = {}
_encoder_cache_lock = threading.Lock()


def clear_encoder_cache():
    with _encoder_cache_lock:
        _encoder_cache.clear()


def detect_encoders(runner=None, platform=None, profile='balanced',
                    ffmpeg='ffmpeg', use_cache=True, target_bitrate=None):
    """Probe encoders by really encoding 3 synthetic frames with each.

    Hardware encoders are tried in platform order (Windows/Linux:
    NVENC, QSV, AMF; macOS: VideoToolbox), then libx264.  Results are cached
    in memory (keyed by ffmpeg/platform/profile/runner) unless
    ``use_cache=False``.

    Returns ``{available, recommended, encoder, options, ffmpeg_options,
    options_by_encoder, probes, profile, platform}`` where ``available`` is
    in preference order, ``recommended`` is the first available hardware
    encoder or libx264 (the fallback is always recommended when no hardware
    path works, even if its own probe failed, e.g. ffmpeg missing), and
    ``options`` are the production ffmpeg options for ``recommended``.
    """
    if profile not in PROFILES:
        raise ValueError('profile must be one of %r' % (PROFILES,))
    plat = _normalize_platform(platform)
    cache_key = (ffmpeg, plat, profile, target_bitrate,
                 id(runner) if runner is not None else 'default')
    if use_cache:
        with _encoder_cache_lock:
            cached = _encoder_cache.get(cache_key)
        if cached is not None:
            return json.loads(json.dumps(cached))  # defensive copy

    candidates = [*_HARDWARE_ORDER[plat], _FALLBACK_ENCODER]
    available = []
    probes = {}
    for encoder in candidates:
        cmd = [ffmpeg, '-hide_banner', '-loglevel', 'error',
               '-f', 'lavfi', '-i', 'color=size=256x256:rate=30',
               '-frames:v', '3', '-c:v', encoder,
               *encoder_options(encoder, profile),
               '-pix_fmt', 'yuv420p', '-f', 'null', '-']
        try:
            returncode, _stdout, stderr = _run(
                runner if runner is not None else _probe_runner, cmd)
            ok = returncode == 0
            detail = '' if ok else (stderr or '').strip()[-500:]
        except Exception as exc:  # missing ffmpeg, timeout, runner failure
            ok, detail = False, str(exc)[-500:]
        probes[encoder] = {'ok': ok, 'detail': detail}
        if ok:
            available.append(encoder)

    hardware = [e for e in available if e != _FALLBACK_ENCODER]
    recommended = hardware[0] if hardware else _FALLBACK_ENCODER
    result = {
        'available': available,
        'recommended': recommended,
        'encoder': recommended,
        'options': encoder_options(recommended, profile, target_bitrate),
        'ffmpeg_options': encoder_options(recommended, profile, target_bitrate),
        'options_by_encoder': {e: encoder_options(e, profile, target_bitrate)
                               for e in candidates},
        'probes': probes,
        'profile': profile,
        'platform': plat,
    }
    if use_cache:
        with _encoder_cache_lock:
            _encoder_cache[cache_key] = json.loads(json.dumps(result))
    return result


# --------------------------------------------------------------------------
# Frame dedup plan
# --------------------------------------------------------------------------

def unique_frame_times(duration, fps, unique_fps=12.0):
    """Plan unique drawings for a hand-drawn / low-unique-fps style.

    ``duration`` seconds at output ``fps`` needs ``round(duration * fps)``
    output frames; a style drawing at ``unique_fps`` (e.g. Crayon at 12/s
    shown at 24 fps) only needs each drawing rendered once.  Returns
    one dict per unique drawing ``{index, time_sec, start_frame, end_frame
    (exclusive), repeat, repeat_count, dur_sec}`` whose repeat counts sum
    exactly to the output frame count.  Repeat patterns follow the real
    cadence (12-in-30 gives 3,2,3,2,...), not a rounded average.
    """
    duration = float(duration)
    fps = float(fps)
    unique_fps = float(unique_fps)
    if duration < 0:
        raise ValueError('duration must be >= 0')
    if fps <= 0 or unique_fps <= 0:
        raise ValueError('fps and unique_fps must be > 0')
    total_frames = int(round(duration * fps))
    if total_frames == 0:
        return []

    plan = []
    if unique_fps >= fps:
        groups = [(i, i + 1) for i in range(total_frames)]
    else:
        groups = []
        start = 0
        current = 0  # drawing index covering frame `start`
        for frame in range(1, total_frames):
            drawing = int(frame * unique_fps / fps)
            if drawing != current:
                groups.append((start, frame))
                start, current = frame, drawing
        groups.append((start, total_frames))

    for index, (start, end) in enumerate(groups):
        repeat = end - start
        plan.append({
            'index': index,
            'time_sec': start / fps,
            'start_frame': start,
            'end_frame': end,
            'repeat': repeat,
            'repeat_count': repeat,
            'dur_sec': repeat / fps,
        })
    return plan


unique_frame_plan = unique_frame_times


def dedup_plan(duration, fps, unique_fps=12.0, static=False):
    """``unique_frame_times`` plus the static-scene shortcut.

    With ``static=True`` the whole scene is one drawing repeated for every
    output frame; otherwise this is exactly :func:`unique_frame_times`.
    """
    if not static:
        return unique_frame_times(duration, fps, unique_fps)
    fps = float(fps)
    if fps <= 0:
        raise ValueError('fps must be > 0')
    total_frames = int(round(float(duration) * fps))
    if total_frames == 0:
        return []
    return [{
        'index': 0,
        'time_sec': 0.0,
        'start_frame': 0,
        'end_frame': total_frames,
        'repeat': total_frames,
        'repeat_count': total_frames,
        'dur_sec': total_frames / fps,
    }]


# --------------------------------------------------------------------------
# Segment concatenation
# --------------------------------------------------------------------------

def _probe_stream(path, runner, ffprobe):
    """Return {codec,width,height,fps} for the first video stream, or None.

    None means the probe produced no usable metadata (validation is then
    skipped rather than guessed); a probe that runs and fails raises.
    """
    cmd = [ffprobe, '-v', 'error', '-select_streams', 'v:0',
           '-show_entries', 'stream=codec_name,width,height,'
                            'r_frame_rate,avg_frame_rate',
           '-of', 'json', str(path)]
    returncode, stdout, stderr = _run(runner, cmd)
    if returncode != 0:
        raise RuntimeError('ffprobe failed for %s: %s'
                           % (path, (stderr or '').strip()[-500:]))
    try:
        streams = json.loads(stdout).get('streams') or []
    except (ValueError, AttributeError):
        return None
    if not streams:
        return None
    stream = streams[0]
    fps = None
    for key in ('avg_frame_rate', 'r_frame_rate'):
        raw = stream.get(key)
        if raw:
            try:
                value = float(Fraction(str(raw)))
            except (ValueError, ZeroDivisionError):
                continue
            if value > 0:
                fps = value
                break
    return {
        'codec': stream.get('codec_name'),
        'width': stream.get('width'),
        'height': stream.get('height'),
        'fps': fps,
    }


def concat_segments(segments, out, runner=None, probe_runner=None,
                    ffmpeg='ffmpeg', ffprobe='ffprobe', validate=True):
    """Join ``segments`` into ``out`` with the concat demuxer, stream copy.

    ``-c copy`` is only valid when every segment shares codec, resolution
    and fps, so with ``validate=True`` each segment is ffprobed first and a
    mismatch raises ``ValueError`` naming the differing field instead of
    producing a silently broken file.  Validation is skipped (reported as
    ``validated: False``) when a probe returns no usable metadata.
    ``runner``/``probe_runner`` are injectable callables taking a command
    list (see :func:`_run` for accepted return shapes); ``probe_runner``
    defaults to ``runner``.

    Returns ``{output, segments, command, validated, stream}``.
    """
    segments = [str(s) for s in segments]
    if not segments:
        raise ValueError('concat_segments needs at least one segment')
    out = str(out)
    effective_probe_runner = probe_runner if probe_runner is not None else runner

    stream = None
    validated = False
    if validate:
        probed = [_probe_stream(s, effective_probe_runner, ffprobe)
                  for s in segments]
        if all(p is not None for p in probed):
            validated = True
            stream = probed[0]
            for path, other in zip(segments[1:], probed[1:]):
                for field in ('codec', 'width', 'height'):
                    if (stream[field] is not None and other[field] is not None
                            and stream[field] != other[field]):
                        raise ValueError(
                            'segment mismatch: %s has %s=%r, expected %r '
                            '(from %s); -c copy concat requires identical '
                            'codec/resolution/fps'
                            % (path, field, other[field], stream[field],
                               segments[0]))
                if (stream['fps'] and other['fps']
                        and abs(stream['fps'] - other['fps']) > 0.01):
                    raise ValueError(
                        'segment mismatch: %s has fps=%r, expected %r '
                        '(from %s); -c copy concat requires identical '
                        'codec/resolution/fps'
                        % (path, other['fps'], stream['fps'], segments[0]))

    out_path = Path(out)
    if out_path.parent and str(out_path.parent) not in ('', '.'):
        out_path.parent.mkdir(parents=True, exist_ok=True)

    list_file = None
    try:
        with tempfile.NamedTemporaryFile(
                'w', suffix='.txt', prefix='ves-concat-', delete=False,
                encoding='utf-8', newline='\n') as handle:
            list_file = handle.name
            for segment in segments:
                absolute = str(Path(segment).resolve())
                escaped = absolute.replace("'", "'\\''")
                handle.write("file '%s'\n" % escaped)
        cmd = [ffmpeg, '-y', '-f', 'concat', '-safe', '0',
               '-i', list_file, '-c', 'copy', out]
        returncode, _stdout, stderr = _run(runner, cmd)
        if returncode != 0:
            raise RuntimeError('ffmpeg concat failed (%s): %s'
                               % (returncode, (stderr or '').strip()[-500:]))
    finally:
        if list_file:
            try:
                os.unlink(list_file)
            except OSError:
                pass

    return {
        'output': out,
        'segments': segments,
        'command': cmd,
        'validated': validated,
        'stream': stream,
    }


# --------------------------------------------------------------------------
# Work-stealing chunk queue
# --------------------------------------------------------------------------

class ChunkQueueError(RuntimeError):
    """Raised by ChunkQueue.run when chunks fail permanently."""

    def __init__(self, failed, results, progress):
        super().__init__('chunks failed permanently: %s'
                         % ', '.join(str(i) for i in sorted(failed)))
        self.failed = failed
        self.results = results
        self.progress = progress


def _chunk_frames(chunk):
    for key in ('frames', 'frame_count'):
        if chunk.get(key):
            return int(chunk[key])
    if 'end_frame' in chunk and 'start_frame' in chunk:
        return max(0, int(chunk['end_frame']) - int(chunk['start_frame']))
    return 0


class ChunkQueue:
    """Thread-safe work-stealing queue over planned chunks, with retries.

    Workers call :meth:`claim` whenever free and take the next pending
    chunk, so faster workers naturally steal more work.  A failed chunk is
    requeued up to ``max_retries`` times (so ``max_retries=2`` allows 3
    attempts total) before it is recorded as permanently failed.

    ``on_progress`` (optional) is called with the :meth:`progress` dict
    after every completion/failure, outside the internal lock, so it may
    safely emit dashboard lines.  ``time_fn`` is injectable for tests.
    """

    def __init__(self, chunks, max_retries=2, on_progress=None,
                 time_fn=time.monotonic):
        self._chunks = [dict(c) for c in chunks]
        self._by_index = {c['index']: c for c in self._chunks}
        if len(self._by_index) != len(self._chunks):
            raise ValueError('chunk indexes must be unique')
        self._max_retries = int(max_retries)
        if self._max_retries < 0:
            raise ValueError('max_retries must be >= 0')
        self._on_progress = on_progress
        self._time_fn = time_fn
        self._cond = threading.Condition()
        self._pending = deque(c['index'] for c in self._chunks)
        self._in_flight = {}   # index -> attempt number
        self._attempts = {}    # index -> attempts started
        self._done = set()
        self._failed = {}      # index -> last error string
        self._started_at = None
        self._total_frames = sum(_chunk_frames(c) for c in self._chunks)

    # -- claiming ----------------------------------------------------------
    def claim(self, block=False, timeout=None):
        """Take the next pending chunk (a copy with ``attempt`` added).

        Returns None when nothing is pending.  With ``block=True``, waits
        while other chunks are still in flight (they may be requeued after
        a failure) and returns None only when everything is done/failed or
        ``timeout`` expires.
        """
        with self._cond:
            deadline = None if timeout is None else self._time_fn() + timeout
            while not self._pending:
                if not block or self.is_done_locked():
                    return None
                wait_for = None
                if deadline is not None:
                    wait_for = deadline - self._time_fn()
                    if wait_for <= 0:
                        return None
                self._cond.wait(wait_for)
            index = self._pending.popleft()
            attempt = self._attempts.get(index, 0) + 1
            self._attempts[index] = attempt
            self._in_flight[index] = attempt
            if self._started_at is None:
                self._started_at = self._time_fn()
            chunk = dict(self._by_index[index])
            chunk['attempt'] = attempt
            return chunk

    # ``get`` reads naturally for queue-style callers.
    get = claim

    # -- completion --------------------------------------------------------
    @staticmethod
    def _index_of(chunk_or_index):
        if isinstance(chunk_or_index, dict):
            return chunk_or_index['index']
        return int(chunk_or_index)

    def complete(self, chunk_or_index):
        index = self._index_of(chunk_or_index)
        with self._cond:
            self._in_flight.pop(index, None)
            self._failed.pop(index, None)
            self._done.add(index)
            if self._started_at is None:
                self._started_at = self._time_fn()
            self._cond.notify_all()
        self._emit()

    def fail(self, chunk_or_index, error=None):
        """Record a failure; return True if the chunk was requeued."""
        index = self._index_of(chunk_or_index)
        with self._cond:
            self._in_flight.pop(index, None)
            attempts = self._attempts.get(index, 1)
            if attempts <= self._max_retries:
                self._pending.append(index)
                requeued = True
            else:
                self._failed[index] = str(error) if error else 'failed'
                requeued = False
            self._cond.notify_all()
        self._emit()
        return requeued

    # -- status ------------------------------------------------------------
    def is_done_locked(self):
        return not self._pending and not self._in_flight

    def is_done(self):
        with self._cond:
            return self.is_done_locked()

    def progress(self):
        with self._cond:
            total = len(self._chunks)
            done = len(self._done)
            done_frames = sum(_chunk_frames(self._by_index[i])
                              for i in self._done)
            elapsed = (self._time_fn() - self._started_at
                       if self._started_at is not None else 0.0)
            # ETA from the measured rate; frame-weighted when frame counts
            # are known, since chunks are not all the same size.
            eta = None
            rate = None
            if done >= total:
                eta = 0.0
            elif elapsed > 0 and done > 0:
                if self._total_frames > 0 and done_frames > 0:
                    rate = done_frames / elapsed
                    eta = (self._total_frames - done_frames) / rate
                else:
                    rate = done / elapsed
                    eta = (total - done) / rate
            return {
                'done': done,
                'total': total,
                'failed': len(self._failed),
                'pending': len(self._pending),
                'in_flight': len(self._in_flight),
                'percent': (100.0 * done / total) if total else 100.0,
                'done_frames': done_frames,
                'total_frames': self._total_frames,
                'elapsed_sec': elapsed,
                'eta_sec': eta,
                'rate_per_sec': rate,
                'complete': self.is_done_locked(),
            }

    def _emit(self):
        if self._on_progress is not None:
            self._on_progress(self.progress())

    # -- convenience runner --------------------------------------------------
    def run(self, worker_fn, workers=4, raise_on_failure=True):
        """Run ``worker_fn(chunk)`` over all chunks on ``workers`` threads.

        Retries are handled by the queue.  Returns ``{results, failed,
        progress}``; with ``raise_on_failure`` (default) permanent failures
        raise :class:`ChunkQueueError` carrying the same data, so a partial
        render is never silently treated as success.
        """
        workers = max(1, int(workers))
        results = {}
        results_lock = threading.Lock()

        def _worker():
            while True:
                chunk = self.claim(block=True)
                if chunk is None:
                    return
                try:
                    result = worker_fn(chunk)
                except Exception as exc:
                    self.fail(chunk, exc)
                else:
                    with results_lock:
                        results[chunk['index']] = result
                    self.complete(chunk)

        threads = [threading.Thread(target=_worker, daemon=True,
                                     name='ves-turbo-%d' % i)
                   for i in range(min(workers, max(1, len(self._chunks))))]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()

        with self._cond:
            failed = dict(self._failed)
        outcome = {'results': results, 'failed': failed,
                   'progress': self.progress()}
        if failed and raise_on_failure:
            raise ChunkQueueError(failed, results, outcome['progress'])
        return outcome


# --------------------------------------------------------------------------
# Dashboard progress lines
# --------------------------------------------------------------------------

def format_progress(progress, event='progress', **extra):
    """One dashboard-parseable line: ``VES_TURBO_PROGRESS {json}``."""
    payload = {'event': event}
    payload.update(progress or {})
    payload.update(extra)
    return 'VES_TURBO_PROGRESS ' + json.dumps(payload, sort_keys=True,
                                              default=str)


progress_line = format_progress


def emit_progress(progress, stream=None, event='progress', **extra):
    """Write :func:`format_progress` as one flushed line; returns the line."""
    line = format_progress(progress, event=event, **extra)
    print(line, file=stream if stream is not None else sys.stdout, flush=True)
    return line


# --------------------------------------------------------------------------
# Loopback chunk transport (page -> ffmpeg stdin), retry-safe
# --------------------------------------------------------------------------

class StreamSink:
    """Ordered, deduplicating sink for encoded chunks POSTed by the page.

    The page serializes its POSTs and tags each chunk with a sequence
    number.  A transient fetch failure (seen on Windows under parallel
    workers: ``Failed to fetch`` with the chunk possibly already written)
    is retried with the *same* sequence number; this sink writes each
    sequence exactly once, so a retry can never duplicate bytes into the
    encoder stream.  Sequences must arrive in order (the page chain
    guarantees it); a gap raises instead of silently corrupting the
    stream.
    """

    def __init__(self, stream):
        self._stream = stream
        self._lock = threading.Lock()
        self._next_seq = 0
        self.bytes_written = 0
        self.duplicates = 0

    def write(self, seq, body):
        """Write chunk ``seq``; return True if written, False if duplicate."""
        with self._lock:
            if seq is not None:
                if seq < self._next_seq:
                    self.duplicates += 1
                    return False
                if seq > self._next_seq:
                    raise ValueError(
                        'stream chunk gap: got seq %d, expected %d'
                        % (seq, self._next_seq))
            self._stream.write(body)
            self._stream.flush()
            self.bytes_written += len(body)
            if seq is not None:
                self._next_seq += 1
            return True

    @property
    def next_seq(self):
        with self._lock:
            return self._next_seq


def make_stream_handler(page_html, sink_getter):
    """HTTP handler class serving the render page and the chunk stream.

    HTTP/1.1 keep-alive (the BaseHTTPRequestHandler default HTTP/1.0
    closes the TCP connection after every chunk POST; at ~70 chunks/s
    on Windows that churns ephemeral ports into TIME_WAIT and surfaces
    as intermittent ``Failed to fetch``).  ``sink_getter()`` returns the
    active :class:`StreamSink` or None.
    """
    from http.server import BaseHTTPRequestHandler
    from urllib.parse import parse_qs, urlparse

    class Handler(BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *args):
            pass

        def _reply(self, code, body=b'', content_type='text/plain'):
            self.send_response(code)
            self.send_header('Content-Type', content_type)
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            if body:
                self.wfile.write(body)

        def do_GET(self):
            self._reply(200, page_html, 'text/html; charset=utf-8')

        def do_POST(self):
            parsed = urlparse(self.path)
            length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(length) if length else b''
            sink = sink_getter()
            if sink is None:
                self._reply(503, b'no stream sink active')
                return
            seq = None
            raw = parse_qs(parsed.query).get('seq', [None])[0]
            if raw is not None:
                try:
                    seq = int(raw)
                except ValueError:
                    self._reply(400, b'bad seq')
                    return
            try:
                sink.write(seq, body)
            except ValueError as exc:
                self._reply(409, str(exc).encode('utf-8'))
                return
            except (BrokenPipeError, OSError) as exc:
                self._reply(500, ('encoder pipe write failed: %s' % exc)
                            .encode('utf-8'))
                return
            self._reply(204)

    return Handler
