"""Film mode: bespoke scene code per movie over a ported MIT style engine.

Film is the only production mode: the agent reads DIRECTOR.md +
TECHNIQUE.md + the style's STYLE.md from the user's own local library
copy (never bundled into VES; those docs are CC BY-NC), writes scene
code for this one movie, and VES renders it locally frame by frame.
A film job is ``mode='film'`` with ``orientation`` 'vertical'
(1080x1920, 9:16) or 'horizontal' (1920x1080, 16:9) and a free
``durationSeconds`` of 10-1800 in either orientation, always 24 fps.
Legacy 'short-form'/'long-form' format names still map onto
vertical/horizontal for file naming (subtitles, timeline, publish)
so existing projects and callers keep working. The Film registry lists verified engines and three illustrated treatments
with project artwork in templates/film-engines.json.
"""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

SCRIPTS = Path(__file__).resolve().parent
SKILL = SCRIPTS.parent
MODES = ('fast', 'film')  # 'fast' legacy internal only, never offered
DEFAULT_MODE = 'film'

# Shared film spec: orientation + free duration, 24 fps either way.
ORIENTATIONS = ('vertical', 'horizontal')
ORIENTATION_DIMENSIONS = {'vertical': (1080, 1920),
                          'horizontal': (1920, 1080)}
# Legacy format names survive only as file-naming tags.
LEGACY_FORMAT_ORIENTATION = {'short-form': 'vertical',
                             'long-form': 'horizontal'}
ORIENTATION_LEGACY_FORMAT = {v: k for k, v in
                             LEGACY_FORMAT_ORIENTATION.items()}
FILM_FPS = 24
MIN_DURATION_SECONDS = 10
MAX_DURATION_SECONDS = 1800

# Burned-caption safe zones. Vertical (Shorts/Reels): the player UI
# covers roughly the top ~12% (search/title chrome), the bottom ~18%
# (title, channel, description) and a right-hand action rail, so
# captions sit in the lower safe band above that bottom UI: their
# box bottom lands at ~79% of the height and the right margin clears
# the rail. Horizontal keeps the long-standing bottom strip.
CAPTION_SAFE_ZONES = {
    'vertical': {
        'width': 1080, 'height': 1920, 'fontSize': 56,
        'fontHeightPct': 2.9, 'maxLines': 2, 'maxWidthPct': 78,
        'marginV': 400, 'marginL': 80, 'marginR': 150,
        # libass renders SRT at a 384x288 script resolution and
        # scales to the frame, so force_style values are script
        # units, NOT pixels: MarginV=400 would land off-screen
        # (measured: no caption at all). These convert the pixel
        # intent above (x: 384/1080, y: 288/1920) and were verified
        # on a real frame: caption box x144-862, y1349-1526.
        'assFontSize': 9, 'assMarginV': 60,
        'assMarginL': 28, 'assMarginR': 53, 'assOutline': 1,
        # Caption box (up to two lines) must stay inside this band.
        'topPx': 1320, 'bottomPx': 1520,
        'avoidTopPx': 230, 'avoidBottomPx': 1575,
    },
    'horizontal': {
        # Calibrated down: legacy ASS FontSize=22 is in 384x288 script
        # units, so libass scaled it to ~82 px on 1080p (7.6% of frame
        # height) and captions swallowed the scene. Target ~44 px
        # (4.1% of height), max two lines inside 82% width.
        'width': 1920, 'height': 1080, 'fontSize': 38,
        'fontHeightPct': 3.5, 'maxLines': 2, 'maxWidthPct': 82,
        'marginV': 38, 'marginL': 173, 'marginR': 173,
        'assFontSize': 10, 'assMarginV': 10,
        'assMarginL': 35, 'assMarginR': 35, 'assOutline': 1,
        'topPx': 900, 'bottomPx': 1042,
        'avoidTopPx': 0, 'avoidBottomPx': 1080,
    },
}


def normalize_orientation(value=None, fmt=None):
    """'vertical'|'horizontal' from an orientation or legacy format.

    Accepts the spec values plus legacy 'short-form' (vertical) and
    'long-form' (horizontal) in either slot, so old callers passing a
    format and new callers passing an orientation both work. Defaults
    to horizontal (the pre-vertical film default) when neither is set.
    """
    for candidate in (value, fmt):
        if candidate in ORIENTATIONS:
            return candidate
        if candidate in LEGACY_FORMAT_ORIENTATION:
            return LEGACY_FORMAT_ORIENTATION[candidate]
        if candidate not in (None, ''):
            raise FilmModeError(
                f'Choose orientation vertical or horizontal (got '
                f'{candidate!r}); legacy short-form/long-form also map '
                'to vertical/horizontal.')
    return 'horizontal'


def orientation_dimensions(orientation=None, fmt=None):
    return ORIENTATION_DIMENSIONS[normalize_orientation(orientation, fmt)]


def legacy_format(orientation=None, fmt=None):
    """File-naming tag for an orientation: short-form/long-form."""
    return ORIENTATION_LEGACY_FORMAT[normalize_orientation(orientation, fmt)]


def validate_duration_seconds(value, *, required=False):
    """Free film duration: 10 s to 30 min in either orientation."""
    if value is None or value == '':
        if required:
            raise FilmModeError(
                'Film jobs need durationSeconds between '
                f'{MIN_DURATION_SECONDS} and {MAX_DURATION_SECONDS}.')
        return None
    try:
        seconds = float(value)
    except (TypeError, ValueError):
        raise FilmModeError(
            f'durationSeconds must be a number between '
            f'{MIN_DURATION_SECONDS} and {MAX_DURATION_SECONDS} '
            f'(got {value!r}).') from None
    if not MIN_DURATION_SECONDS <= seconds <= MAX_DURATION_SECONDS:
        raise FilmModeError(
            f'Film durationSeconds must be between '
            f'{MIN_DURATION_SECONDS} and {MAX_DURATION_SECONDS} '
            f'(10s-30min, either orientation); got {seconds:g}.')
    return seconds


def job_orientation(job):
    """Orientation from a job dict (spec field or legacy format)."""
    job = job or {}
    return normalize_orientation(job.get('orientation'),
                                 job.get('format'))


def job_duration_seconds(job):
    job = job or {}
    value = job.get('durationSeconds')
    if value is None:
        value = job.get('duration_seconds')
    return validate_duration_seconds(value)


def caption_safe_zone(orientation=None, fmt=None):
    return dict(CAPTION_SAFE_ZONES[normalize_orientation(orientation, fmt)])


def burned_caption_filter(srt_path, orientation=None, fmt=None, font=None):
    """ffmpeg subtitles filter with captions in the UI-safe zone.

    Vertical style values are libass script units (384x288 SRT
    resolution scaled to 1080x1920; see CAPTION_SAFE_ZONES):
    caption bottom ~400 px above the frame bottom (above the
    Shorts/Reels title/channel block), right margin clearing the
    action rail. Horizontal keeps the exact legacy style.
    """
    zone = caption_safe_zone(orientation, fmt)
    srt_arg = str(srt_path).replace('\\', '/').replace(':', '\\:')
    font_options = ''
    if font:
        from caption_fonts import FONTS_DIR, get
        face = get(font)
        directory = FONTS_DIR.as_posix().replace(':', '\\:')
        font_options = f"fontsdir='{directory}':"
        zone['assFontSize'] = round(zone['assFontSize'] * face['sizeScale'], 2)
    # libass matches the embedded full name for this subset.
    family = ''
    if font:
        name = 'Fredoka Light' if face['family'] == 'Fredoka' else face['family']
        family = f'FontName={name},'
    if normalize_orientation(orientation, fmt) == 'vertical':
        return (f"subtitles='{srt_arg}':{font_options}force_style='{family}"
                f"FontSize={zone['assFontSize']},PrimaryColour=&HFFFFFF,"
                'OutlineColour=&H40000000,BorderStyle=1,'
                f"Outline={zone['assOutline']},"
                f"Alignment=2,MarginV={zone['assMarginV']},"
                f"MarginL={zone['assMarginL']},"
                f"MarginR={zone['assMarginR']}'")
    return (f"subtitles='{srt_arg}':{font_options}force_style='{family}"
            f"FontSize={zone['assFontSize']},PrimaryColour=&HFFFFFF,"
            'OutlineColour=&H40000000,BorderStyle=1,'
            f"Outline={zone['assOutline']},Alignment=2,"
            f"MarginV={zone['assMarginV']},MarginL={zone['assMarginL']},"
            f"MarginR={zone['assMarginR']}'")

# The registry distinguishes verified engines from the three illustrated
# treatments that need project artwork and a separate editorial review.
MANIFEST = SKILL / 'templates' / 'film-engines.json'
SHARED = SKILL / 'engine' / 'shared-film'


def _manifest():
    try:
        return {row['slug']: row for row in
                json.loads(MANIFEST.read_text(encoding='utf-8'))['styles']}
    except (OSError, ValueError, KeyError):
        return {}


def film_entry(slug):
    return _manifest().get(slug)


def _enabled_styles():
    styles = {}
    for slug, row in _manifest().items():
        if row.get('status') not in ('verified', 'illustrated'):
            continue
        styles[f'lemo:{slug}'] = {
            'label': row['label'], 'slug': slug,
            'vendor': SKILL / 'engine' / 'lemo' / slug / 'vendor',
            'credit': row.get('credit') or 'Lemo-Opuscar by Lemomo (LemoLab)',
            'material': row.get('material'),
            'origin': row.get('origin', 'Opuscar'),
            'orientations': ORIENTATIONS,
            'formats': ('short-form', 'long-form'),  # legacy tags
            'fps': FILM_FPS,
        }
    if 'lemo:crayon-world' not in styles:  # manifest missing: keep pilot
        styles['lemo:crayon-world'] = {
            'label': 'Crayon World 3D', 'slug': 'crayon-world',
            'vendor': SKILL / 'engine' / 'lemo' / 'crayon-world' / 'vendor',
            'credit': 'Crayon World 3D by 2nd1st, in Lemo-Opuscar by Lemomo (LemoLab)',
            'material': None, 'orientations': ORIENTATIONS,
            'formats': ('short-form', 'long-form'), 'fps': FILM_FPS}
    return styles


FILM_STYLES = _enabled_styles()


def film_note(style):
    slug = style.split(':', 1)[-1]
    row = film_entry(slug)
    if row and row.get('status') == 'illustrated':
        return 'Film with local artwork or ComfyUI via MCP. Inspect generated art before export.'
    if style in FILM_STYLES:
        note = ('Film mode verified (bespoke scene code, vertical '
                '1080x1920 or horizontal 1920x1080, 10s-30min)')
        if row and row.get('material'):
            note += f"; needs user material: {row['material']}"
        return note
    if row is None:
        return 'Fast mode only; style not in the film-engine registry'
    if row.get('material'):
        return f"Fast mode only; film engine pending and needs user material: {row['material']}"
    return 'Fast mode only; no ported film engine yet'


PHASES = ('treatment', 'style-frames', 'scenes', 'correction', 'render')

# Continuous-motion validation: five style frames per scene, spread
# across the beat including a near-end 98% sample (so a freeze after
# 90% is seen), with a visual diff between consecutive frames. A
# scene bounces back for correction when it stalls: every diff below
# threshold, OR two or more consecutive sub-threshold intervals, OR
# the last interval sub-threshold, OR one sub-threshold run spanning
# over ~1.5 s of the scene — unless its SCENES entry declares a
# dramaticPause that actually covers the static stretch (bounded
# below). One moving interval no longer excuses a long freeze.
# Threshold: mean absolute per-pixel luminance change, normalized
# 0-1, measured on a 160x90 grayscale downscale (fast, and JPEG noise
# on identical frames measures ~0). 0.002 is a 0.2% mean luminance
# change over a quarter-beat interval: a slow camera drift, flowing
# water or a turning wheel clears it easily; a static plate with
# only caption-zone shimmer does not. Shorter intervals (90%->98%)
# scale the threshold down proportionally so slow-but-real motion
# is not bounced for having less time to accumulate change, while
# an exact freeze (~0) still fails.
MOTION_FRAME_FRACTIONS = (0.15, 0.4, 0.65, 0.9, 0.98)
MOTION_STATIC_LIMIT_SECONDS = 1.5
# A bare dramaticPause: true covers a whole-scene hold only up to
# this length; longer scenes must declare {at, seconds, reason}.
DRAMATIC_PAUSE_TRUE_MAX_SECONDS = 6.0
MOTION_DIFF_THRESHOLD = 0.002
MOTION_DIFF_SIZE = (160, 90)
COSTS = {
    'film': 'Film: agent writes bespoke scene code; expect roughly '
            '30-60 minutes of agent work for a 30-60 s film, more for '
            'longer durations (10s-30min, vertical or horizontal). '
            'Quality matches the official style gallery.',
}
LIBRARY_REPO = 'https://github.com/lemomo-ai/lemo-opuscar.git'
LICENSE_NOTICE = (
    'The Lemo-Opuscar guides (DIRECTOR.md, TECHNIQUE.md, STYLE.md) are '
    'CC BY-NC 4.0 with an extra permission to read/follow/adapt them to '
    'make your own films. They live only in your local library copy and '
    'are never bundled into VES. Engine code is MIT with credit kept.'
)


class FilmModeError(ValueError):
    """Film-mode problem the agent/user can fix in this same project."""


def validate_mode(value):
    # Film is the only mode. Legacy 'fast' values from old jobs/requests
    # normalize to film instead of being offered or honored.
    if value is None or value == '':
        return DEFAULT_MODE
    if value not in MODES:
        raise FilmModeError('Film is the only production mode.')
    return value


def film_style(style):
    return FILM_STYLES.get(style)


def webgl_engine(style):
    entry = film_style(style)
    return bool(entry and (Path(entry['vendor']) / 'webgl.js').is_file())


def check_job(mode, style, fmt=None, orientation=None,
              duration_seconds=None):
    """Reject film jobs that cannot succeed before they enter the queue.

    Film accepts either orientation (vertical 1080x1920, horizontal
    1920x1080) and any durationSeconds in 10-1800; ``fmt`` may carry a
    legacy short-form/long-form tag or an orientation value.
    """
    mode = validate_mode(mode)
    if mode != 'film':
        return mode  # legacy internal job, not offered to users
    entry = film_style(style)
    if entry is None:
        raise FilmModeError(
            f'Film mode supports {len(FILM_STYLES)} styles today; '
            f'{style}: '
            f'{film_note(style)}. Choose an available film style.')
    resolved = normalize_orientation(orientation, fmt)
    if resolved not in entry.get('orientations', ORIENTATIONS):
        raise FilmModeError(
            f"{entry['label']} film mode does not support "
            f'{resolved} orientation.')
    validate_duration_seconds(duration_seconds)
    return mode


# --- user's local Lemo-Opuscar library (guides live there, not in VES) ---

def library_root():
    override = os.environ.get('VES_LEMO_LIBRARY')
    if override:
        return Path(override).expanduser().resolve()
    return (Path.home() / 'lemo-opuscar').resolve()


def guide_paths(style):
    root = library_root()
    entry = film_style(style)
    slug = entry['slug'] if entry else style.split(':', 1)[-1]
    if entry and entry.get('origin') == 'VES':
        local = entry['vendor'].parent
        return {'library': local, 'style': local / 'STYLE.md'}
    return {
        'library': root,
        'director': root / 'DIRECTOR.md',
        'technique': root / 'TECHNIQUE.md',
        'style': root / 'styles' / slug / 'STYLE.md',
        'demo': root / 'styles' / slug / 'demo',
    }


def library_status(style):
    paths = guide_paths(style)
    if 'director' not in paths:
        return {'root': str(paths['library']), 'ready': paths['style'].is_file(),
                'missing': [] if paths['style'].is_file() else ['style'],
                'guides': {'style': str(paths['style'])}, 'license': 'VES original'}
    missing = [name for name in ('director', 'technique', 'style')
               if not paths[name].is_file()]
    return {'root': str(paths['library']), 'ready': not missing,
            'missing': missing,
            'guides': {name: str(paths[name]) for name in
                       ('director', 'technique', 'style', 'demo')},
            'license': LICENSE_NOTICE}


def setup_library(allow_download=False, runner=subprocess.run):
    """Explicit first-use download of the user's library copy.

    Never called implicitly by a job: the user (or their agent, on their
    instruction) runs scripts/lemo_library.py setup --yes once.
    """
    root = library_root()
    if (root / 'DIRECTOR.md').is_file():
        return {'root': str(root), 'action': 'already present'}
    if not allow_download:
        raise FilmModeError(
            f'Lemo-Opuscar library not found at {root}. Run '
            f'`python "{SCRIPTS / "lemo_library.py"}" setup --yes` once to '
            'download your local copy (guides stay on this machine; '
            + LICENSE_NOTICE + ')')
    if root.exists() and any(root.iterdir()):
        raise FilmModeError(
            f'{root} exists but is not a Lemo-Opuscar library; move it '
            'aside or set VES_LEMO_LIBRARY to the right folder.')
    result = runner(['git', 'clone', '--depth', '1', LIBRARY_REPO, str(root)],
                    capture_output=True, text=True, encoding='utf-8',
                    errors='replace')
    if result.returncode:
        raise FilmModeError('Library download failed: '
                            + (result.stderr or result.stdout)[-500:])
    return {'root': str(root), 'action': 'downloaded'}


# --- project phase, derived from files so the card never lies ---

def phase(project, job=None):
    project = Path(project)
    if list((project / 'output').glob('*.mp4')) if (project / 'output').is_dir() else []:
        index = 4
    elif (project / 'authoring' / 'film-validation.json').is_file():
        index = 3  # frames validated; correction round / ready to render
    elif (project / 'scenes' / 'film.js').is_file():
        index = 2
    elif (project / 'authoring' / 'style-frames' / 'contact-sheet.jpg').is_file():
        index = 1
    else:
        index = 0
    return {'index': index, 'name': PHASES[index],
            'label': ('Treatment', 'Style frames', 'Scenes',
                      'Correction', 'Render')[index],
            'phases': list(PHASES)}


def style_frames(project):
    folder = Path(project) / 'authoring' / 'style-frames'
    if not folder.is_dir():
        return []
    return sorted(p.name for p in folder.glob('*.jpg')
                  if p.name not in ('contact-sheet.jpg', 'transitions.jpg')
                  and not p.name.startswith('cut-'))


# --- scene-code validation: contract, network, determinism, frames ---

def _run_renderer(project, style, out_dir, times=None, clip=None,
                  timeout_ms=60000, runner=subprocess.run,
                  orientation=None, reference_vendor=None):
    entry = film_style(style)
    node = shutil.which('node')
    if not node:
        raise FilmModeError('Film mode needs Node 20+ on PATH to render '
                            'scene code locally.')
    resolved = normalize_orientation(orientation)
    width, height = ORIENTATION_DIMENSIONS[resolved]
    command = [node, str(SCRIPTS / 'film_render.mjs'),
               '--project', str(project), '--vendor', str(entry['vendor']),
               '--out', str(out_dir), '--timeout-ms', str(timeout_ms),
               '--orientation', resolved,
               '--width', str(width), '--height', str(height)]
    if reference_vendor:
        command += ['--reference-vendor', str(reference_vendor)]
    if clip:
        command += ['--clip', '--duration', str(clip['duration']),
                    '--fps', str(clip.get('fps', entry['fps']))]
    else:
        command += ['--times', ','.join(str(t) for t in times)]
    try:
        result = runner(command, capture_output=True, text=True,
                        encoding='utf-8', errors='replace',
                        timeout=max(120, timeout_ms / 1000 * (len(times or [1]) + 4)))
    except subprocess.TimeoutExpired as exc:
        raise FilmModeError(
            f'Film scene render timed out (>{timeout_ms} ms per frame '
            'budget). Simplify the scene code in scenes/film.js of THIS '
            'project and validate again.') from exc
    lines = [line for line in (result.stdout or '').splitlines() if line.strip()]
    report = None
    for line in reversed(lines):
        try:
            report = json.loads(line)
            break
        except ValueError:
            continue
    if report is not None and report.get('blocked'):
        raise FilmModeError(
            'Film scene code tried to reach the network (blocked): '
            + ', '.join(report['blocked'][:3])
            + '. Rendering is fully local; remove external requests from '
            'scenes/film.js and validate again.')
    if result.returncode or report is None:
        raw = (result.stderr or '').strip() or (result.stdout or '').strip()
        marker = raw.rfind('\nError: ')
        detail = (raw[marker + 1:] if marker >= 0 else raw)[-600:]
        raise FilmModeError(
            'Film scene code failed in scenes/film.js of THIS project: '
            + detail + ' Fix it in this same project and validate again; '
            'never create a -v2 project.')
    return report


def _pil_available():
    try:
        import PIL.Image  # noqa: F401
    except ImportError:
        return False
    return True


def _require_pil():
    if not _pil_available():
        raise FilmModeError(
            'Film validation needs Pillow (PIL) to measure frame-to-'
            'frame motion and build the contact sheet; without it '
            'motion would go unmeasured, so validation stops here '
            'instead of passing blind. Install it into the Python '
            'running VES (`python -m pip install Pillow`, or rerun '
            'the VES setup script), then validate this same project '
            'again.')


def repeat_capture_matches(first, repeated):
    """Reject changed content, allowing only isolated JPEG rounding noise.

    Hardware WebGL can vary a handful of edge samples after a different
    view has been drawn. Measure every channel at full resolution, never
    a thumbnail. Keep the original hashes in the renderer report.
    """
    from PIL import Image, ImageChops
    with Image.open(first) as a, Image.open(repeated) as b:
        if a.size != b.size or a.mode != b.mode:
            return False
        diff = ImageChops.difference(a, b)
        if max(hi for _, hi in diff.getextrema()) > 8:
            return False
        # Count pixels, not three independent channels per pixel.
        nonzero = ImageChops.lighter(*diff.split()[:2])
        for channel in diff.split()[2:]:
            nonzero = ImageChops.lighter(nonzero, channel)
        return sum(nonzero.histogram()[1:]) <= a.width * a.height * 0.001


def frame_diff(path_a, path_b):
    """Mean absolute luminance diff between two frames, normalized 0-1.

    Downscaled grayscale, so a 1920x1080 pair costs milliseconds.
    Returns None when PIL is unavailable; validate_scenes bounces
    on that instead of passing unmeasured.
    """
    try:
        from PIL import Image
    except ImportError:
        return None
    def load(path):
        with Image.open(path) as image:
            # Aspect-matched downscale: portrait frames measure on a
            # 90x160 grid, landscape on 160x90, same pixel count.
            size = ((MOTION_DIFF_SIZE[1], MOTION_DIFF_SIZE[0])
                    if image.height > image.width else MOTION_DIFF_SIZE)
            return list(image.convert('L').resize(size).getdata())
    a, b = load(path_a), load(path_b)
    return round(sum(abs(x - y) for x, y in zip(a, b))
                 / (len(a) * 255), 6)


def _interval_thresholds(fractions):
    """Per-interval diff thresholds, scaled for short intervals.

    MOTION_DIFF_THRESHOLD is calibrated for a quarter-beat interval;
    the 90%->98% tail interval gets proportionally less, so slow
    continuous motion is judged by rate, not raw accumulated change.
    """
    return [round(MOTION_DIFF_THRESHOLD
                  * min(1.0, (fractions[i + 1] - fractions[i]) / 0.25), 6)
            for i in range(len(fractions) - 1)]


def scene_motion_metrics(frames_dir, names, fractions=MOTION_FRAME_FRACTIONS,
                         span_seconds=None):
    """Per-scene motion metrics from its ordered style frames.

    {'fractions', 'diffs' (consecutive), 'intervalThresholds',
    'subthresholdIntervals', 'longestStaticSec', 'meanDiff',
    'maxDiff', 'threshold', 'frozen', 'stalled'} — stalled (the
    bounce gate, mirrored in 'frozen' for existing readers) when
    every interval is sub-threshold, or >=2 consecutive intervals
    are, or the last interval is, or one sub-threshold run spans
    over MOTION_STATIC_LIMIT_SECONDS of the scene (needs
    span_seconds). diffs/frozen are None when PIL is missing.
    """
    frames_dir = Path(frames_dir)
    thresholds = _interval_thresholds(fractions)
    diffs = [frame_diff(frames_dir / names[i], frames_dir / names[i + 1])
             for i in range(len(names) - 1)]
    if any(diff is None for diff in diffs):
        return {'fractions': list(fractions), 'diffs': None,
                'intervalThresholds': thresholds,
                'subthresholdIntervals': None, 'longestStaticSec': None,
                'meanDiff': None, 'maxDiff': None,
                'threshold': MOTION_DIFF_THRESHOLD, 'frozen': None,
                'stalled': None,
                'note': 'PIL unavailable; motion unmeasured'}
    sub = [diff < limit for diff, limit in zip(diffs, thresholds)]
    longest_run = run = 0
    longest_static = 0.0
    for i, flag in enumerate(sub):
        run = run + 1 if flag else 0
        longest_run = max(longest_run, run)
        if flag and span_seconds:
            # Static stretch approximated by the sampled run's span.
            start = fractions[i + 1 - run]
            longest_static = max(
                longest_static,
                (fractions[i + 1] - start) * span_seconds)
    stalled = bool(diffs) and (
        all(sub) or longest_run >= 2 or sub[-1]
        or longest_static > MOTION_STATIC_LIMIT_SECONDS)
    return {'fractions': list(fractions), 'diffs': diffs,
            'intervalThresholds': thresholds,
            'subthresholdIntervals': [i for i, flag in enumerate(sub)
                                      if flag],
            'longestStaticSec': round(longest_static, 3),
            'meanDiff': round(sum(diffs) / len(diffs), 6) if diffs else 0,
            'maxDiff': max(diffs) if diffs else 0,
            'threshold': MOTION_DIFF_THRESHOLD,
            'frozen': stalled, 'stalled': stalled}


def _pause_covers_stall(pause, span_seconds, longest_static_sec):
    """Whether a declared dramaticPause exempts a stalled scene.

    Bounded: {seconds} must cover the measured static stretch
    (one sampled interval of slack for sampling coarseness), and a
    bare true only covers a whole-scene hold up to
    DRAMATIC_PAUSE_TRUE_MAX_SECONDS — it never exempts a long scene.
    """
    if not pause:
        return False
    seconds = pause.get('seconds')
    if seconds is None:
        return span_seconds <= DRAMATIC_PAUSE_TRUE_MAX_SECONDS
    slack = 0.25 * span_seconds
    return longest_static_sec <= seconds + slack


def validate_scenes(project, script, style, *, render=True,
                    runner=subprocess.run, orientation=None,
                    duration_seconds=None):
    """Validate scenes/film.js against the script beats; make style frames.

    Contract: scenes/film.js exports DUR (seconds), SCENES
    [{beatId, start, end}] covering every script beat in order, optional
    init(), and frame(t) or render(t) deterministic in t. Validation
    renders five frames per scene (15/40/65/90/98% of the scene)
    plus a repeat checked for determinism (isolated WebGL rounding allowed),
    blocks network, writes a labelled contact sheet with all five
    frames per scene, measures consecutive frame diffs, and bounces
    a stalled scene (see scene_motion_metrics) unless its SCENES
    entry declares a dramaticPause covering the static stretch.
    Motion metrics land in authoring/film-validation.json either
    way. Pillow is required: without it validation bounces rather
    than passing motion unmeasured.
    """
    project = Path(project)
    script = script or {}
    resolved_orientation = normalize_orientation(
        orientation or script.get('orientation'), script.get('format'))
    target_duration = validate_duration_seconds(
        duration_seconds if duration_seconds is not None
        else script.get('durationSeconds'))
    status = library_status(style)
    if not status['ready']:
        if film_style(style).get('origin') == 'VES':
            raise FilmModeError('Missing bundled style guide. Reinstall the VES skill.')
        raise FilmModeError(
            'Film mode guides are missing from your local Lemo-Opuscar '
            f"library at {status['root']} (missing: "
            + ', '.join(status['missing']) + '). Run '
            f'`python "{SCRIPTS / "lemo_library.py"}" setup --yes` once, '
            'then resume this same job. ' + LICENSE_NOTICE)
    if not (project / 'authoring' / 'TREATMENT.md').is_file():
        raise FilmModeError(
            'No treatment yet: write authoring/TREATMENT.md (structure, '
            'shot list per beat) in THIS project after reading the '
            'guides, then validate again.')
    scene_file = project / 'scenes' / 'film.js'
    if not scene_file.is_file():
        raise FilmModeError(
            'No scene code yet: write scenes/film.js in THIS project '
            '(exports DUR, SCENES, frame(t); see authoring/AUTHORING.md), '
            'then validate again.')
    units = script.get('sections') or script.get('scenes') or []
    beat_ids = [unit['id'] for unit in units]
    if not render:
        return {'beats': beat_ids, 'rendered': False,
                'orientation': resolved_orientation}
    _require_pil()
    # Probe first at t=0 to learn DUR/SCENES before choosing frame times.
    frames_dir = project / 'authoring' / 'style-frames'
    frames_dir.mkdir(parents=True, exist_ok=True)
    probe = _run_renderer(project, style, frames_dir, times=[0],
                          runner=runner, orientation=resolved_orientation)
    dur, scenes = probe.get('dur'), probe.get('scenes')
    if not isinstance(dur, (int, float)) or dur <= 0:
        raise FilmModeError('scenes/film.js must export DUR (total seconds > 0).')
    # Free duration, either orientation: 10s-30min, no 5-minute floor
    # and no short-form ceiling.
    try:
        validate_duration_seconds(dur, required=True)
    except FilmModeError as exc:
        raise FilmModeError(
            f'scenes/film.js DUR is {dur:g}s; film duration is free '
            f'between {MIN_DURATION_SECONDS}s and '
            f'{MAX_DURATION_SECONDS}s in either orientation. '
            'Fix DUR/SCENES in THIS project.') from exc
    if not isinstance(scenes, list) or not scenes:
        raise FilmModeError(
            'scenes/film.js must export SCENES: [{beatId, start, end}] '
            'covering every script beat in order.')
    scene_beats = [scene.get('beatId') for scene in scenes if isinstance(scene, dict)]
    # Character identity gate runs before any frame render: a speaking
    # character missing from charactersPresent is exactly the reported
    # bug (third voice over another body), so bounce it here.
    character_identity = None
    camera_report = None
    try:
        import camera_direction
        camera_report = camera_direction.validate_camera_direction(
            style, scenes, script)
    except ValueError as exc:
        raise FilmModeError(str(exc)) from exc
    try:
        import dialogue as _dialogue
        if _dialogue.is_dialogue(script):
            character_identity = _dialogue.validate_character_presence(
                script, scenes)
    except ValueError as exc:
        raise FilmModeError(str(exc)) from exc
    if scene_beats != beat_ids:
        raise FilmModeError(
            f'SCENES beatIds {scene_beats} must match the script beats '
            f'{beat_ids} in order. Fix scenes/film.js in THIS project.')
    previous_end = 0
    for scene in scenes:
        start, end = scene.get('start'), scene.get('end')
        if not (isinstance(start, (int, float)) and isinstance(end, (int, float))
                and 0 <= start < end <= dur + 0.001):
            raise FilmModeError(
                f"Scene {scene.get('beatId')} needs 0 <= start < end <= DUR.")
        if abs(start - previous_end) > 0.001:
            raise FilmModeError(
                f"Scene {scene['beatId']} starts at {start}s, expected {previous_end}s. "
                'SCENES must form a continuous timeline. Draw overlapping transitions inside a scene.')
        previous_end = end
    if abs(previous_end - dur) > 0.001:
        raise FilmModeError(f'The last scene must end at DUR ({dur}s), got {previous_end}s.')
    # Five frames per scene spread across the beat + one repeat for
    # the determinism hash check. dramaticPause is validated here so
    # the frozen-scene escape is explicit, never accidental, and
    # bounded against the scene it claims to hold: declared seconds
    # cannot exceed the scene, and at+seconds must fit inside it.
    from lemo_contracts import validate_dramatic_pause
    pauses = {}
    for scene in scenes:
        try:
            pause = validate_dramatic_pause(
                scene.get('dramaticPause'),
                f"SCENES entry {scene.get('beatId')} dramaticPause")
        except ValueError as exc:
            raise FilmModeError(str(exc)) from exc
        if pause is not None:
            span = scene['end'] - scene['start']
            seconds = pause.get('seconds')
            if seconds is not None and seconds > span + 0.001:
                raise FilmModeError(
                    f"SCENES entry {scene['beatId']} dramaticPause "
                    f'declares {seconds}s but the scene is only '
                    f'{span:.1f}s long; a hold cannot outlast its '
                    f'scene. Declare the real hold '
                    f'{{at, seconds, reason}} within the scene, or '
                    f'keep the scene moving, in THIS project.')
            at = pause.get('at')
            if (seconds is not None and at is not None
                    and at * span + seconds > span + 0.001):
                raise FilmModeError(
                    f"SCENES entry {scene['beatId']} dramaticPause "
                    f'at {at} + {seconds}s runs past the end of the '
                    f'{span:.1f}s scene; move at earlier or shorten '
                    f'seconds so the hold fits inside the scene, in '
                    f'THIS project.')
            pauses[scene['beatId']] = pause
    # Style-fidelity bounce: SCENES entries declare subject /
    # palette / transitionToNext (see the authoring brief). When
    # any entry declares them, every entry is checked (mixing,
    # saturation, missing transition, absent subject); legacy
    # scene code with no declarations validates as before and QA
    # warns fidelity is unmeasured.
    fidelity_keys = ('subject', 'palette', 'transitionToNext',
                     'transition')
    if any(isinstance(scene, dict)
           and any(scene.get(key) is not None
                   for key in fidelity_keys)
           for scene in scenes):
        import style_fidelity
        if style_fidelity.has_row(style):
            try:
                style_fidelity.assert_fidelity(
                    style_fidelity.validate_scenes_fidelity(
                        style, scenes))
            except ValueError as exc:
                raise FilmModeError(
                    f'{exc} Fix the SCENES declarations in '
                    'scenes/film.js of THIS project and validate '
                    'again.') from exc
    # True-3D bounce: technical-3d styles must declare real Three.js
    # geometry; flat plate scenes bounce with the exact fix.
    try:
        import style_families
        record = style_families.family(style) or {}
    except ImportError:
        record = {}
    if record.get('dimension') == 'full-3d':
        code = scene_file.read_text(encoding='utf-8', errors='replace')
        uses_three = any(token in code for token in (
            "from 'three'", 'from "three"', 'WebGLRenderer',
            'VESTrue3D', 'three-classic', '/vendor/', 'WebGL'))
        # A model-based Film delegates its geometry to the installed adapter.
        # Only a fingerprint-checked, actually loaded Three.js adapter qualifies.
        bridge = '/shared/webgl-film.js' in code
        if bridge:
            first = probe['frames'][0].get('webgl') or {}
            uses_three = (webgl_engine(style) and first.get('style') == style
                          and first.get('calls', 0) > 0
                          and (first.get('triangles') or first.get('points')))
        adapter_3d = False
        if probe.get('activeAdapter') == style:
            import lemo_styles
            try:
                manifest, _, _ = lemo_styles.adapter(style)
            except ValueError as exc:
                raise FilmModeError(str(exc)) from exc
            deps = set(manifest.get('dependencies', []))
            adapter_3d = {'shared/true3d.js', 'shared/three-classic.js'} <= deps
            uses_three = uses_three or adapter_3d
        flat = [scene.get('beatId') for scene in scenes
                if isinstance(scene, dict)
                and not scene.get('components')
                and not (adapter_3d and isinstance(scene.get('model'), dict)
                         and scene['model'].get('components'))
                and (adapter_3d or scene.get('geometry') not in ('three-3d', 'webgl-3d'))]
        if not uses_three or flat:
            raise FilmModeError(
                f"{style} is a full-3d style: scenes must be "
                'TRUE WebGL 3D (vendored Three.js volumetric geometry, '
                'PBR materials, shadows, perspective camera), never '
                'flat plates or generic symbols. '
                + ('scenes/film.js does not import/use Three.js. '
                   if not uses_three else '')
                + (f"SCENES entries {flat} declare neither "
                   "geometry: 'three-3d' nor components[]. "
                   if flat else '')
                + 'Fix scenes/film.js in THIS project and validate again.')
    times, names = [], []
    for scene in scenes:
        span = scene['end'] - scene['start']
        for suffix, frac in zip('abcde', MOTION_FRAME_FRACTIONS):
            times.append(round(scene['start'] + span * frac, 3))
            names.append(f"{scene['beatId']}-{suffix}.jpg")
    # Review the boundary itself, not just the middle of each beat.
    cuts = []
    cut_names = []
    cut_labels = []
    for index, (left, right) in enumerate(zip(scenes, scenes[1:])):
        transition = left.get('transitionToNext') or left.get('transition')
        if not transition:
            continue
        boundary = right['start']
        step = min(1 / FILM_FPS, (left['end'] - left['start']) / 3,
                   (right['end'] - right['start']) / 6)
        cuts.extend(boundary + n * step for n in (-1, 0, 1, 3, 5))
        cut_names.extend(f'cut-{index:03}-{n}.jpg' for n in range(5))
        cut_labels.append(f"{left['beatId']} > {right['beatId']}  {transition}")
    repeat_t = times[0]
    report = _run_renderer(project, style, frames_dir,
                           times=[*times, *cuts, repeat_t], runner=runner,
                           orientation=resolved_orientation)
    rendered = report['frames']
    if '/shared/webgl-film.js' in scene_file.read_text(encoding='utf-8'):
        for frame in rendered:
            evidence = frame.get('webgl') or {}
            if (evidence.get('style') != style or evidence.get('calls', 0) < 1
                    or not (evidence.get('triangles') or evidence.get('points'))):
                raise FilmModeError(f'No WebGL geometry from {style} at {frame["t"]}s')
    width, height = ORIENTATION_DIMENSIONS[resolved_orientation]
    for frame in rendered:
        for label in frame.get('texts', []):
            if label.get('pass'):
                continue
            if not (0 <= label['x0'] < label['x1'] <= width and
                    0 <= label['y0'] < label['y1'] <= height):
                raise FilmModeError(
                    f"Text {label.get('id')} is cropped at {frame['t']}s. "
                    f"Restage the label for {width}x{height}.")
    exact_repeat = rendered[0]['sha256'] == rendered[-1]['sha256']
    if not exact_repeat and not (
            report.get('gpu', {}).get('webgl')
            and repeat_capture_matches(frames_dir / rendered[0]['file'],
                                       frames_dir / rendered[-1]['file'])):
        raise FilmModeError(
            'Film scene code is not deterministic: rendering t='
            f'{repeat_t} twice gave different frames. Remove Date.now / '
            'unseeded Math.random / frame-to-frame state from '
            'scenes/film.js and validate again.')
    for frame, name in zip(rendered, names + cut_names):
        source = frames_dir / frame['file']
        if source.name != name:
            source.replace(frames_dir / name)
        frame['file'] = name
    (frames_dir / rendered[-1]['file']).unlink(missing_ok=True)
    # Clean stale frames from earlier validations (renamed/removed
    # beats, old probe frames): style-frames/ is generated output,
    # so anything not in this run's frame set goes.
    keep = set(names + cut_names) | {'contact-sheet.jpg'}
    if cuts:
        keep.add('transitions.jpg')
    for stale in frames_dir.glob('*.jpg'):
        if stale.name not in keep:
            stale.unlink(missing_ok=True)
    per_scene = len(MOTION_FRAME_FRACTIONS)
    motion, frozen, unmeasured = {}, [], []
    for index, scene in enumerate(scenes):
        scene_names = names[index * per_scene:(index + 1) * per_scene]
        span = scene['end'] - scene['start']
        metrics = scene_motion_metrics(frames_dir, scene_names,
                                       span_seconds=span)
        metrics['frames'] = scene_names
        pause = pauses.get(scene['beatId'])
        metrics['dramaticPause'] = pause
        metrics['dramaticPauseCoversStall'] = bool(
            metrics['stalled'] and _pause_covers_stall(
                pause, span, metrics['longestStaticSec'] or 0))
        motion[scene['beatId']] = metrics
        if metrics['stalled'] is None:
            unmeasured.append(scene['beatId'])
        elif metrics['stalled'] and not metrics['dramaticPauseCoversStall']:
            frozen.append(scene['beatId'])
    def _scene_label(scene):
        present = scene.get('charactersPresent') or []
        speaking = scene.get('speakingCharacter') or []
        if isinstance(speaking, str):
            speaking = [speaking]
        shot = scene.get('shot') or {}
        shot_label = ''
        if isinstance(shot, dict) and shot.get('type'):
            shot_label = f" shot:{shot['type']}/{shot.get('angle', '')}"
        if present or speaking:
            return (f"{scene['beatId']}{shot_label} "
                    f"present:{','.join(map(str, present))} "
                    f"speaking:{','.join(map(str, speaking))}")
        return f"{scene['beatId']}{shot_label}"
    sheet = make_contact_sheet(
        frames_dir, names,
        scene_labels=[_scene_label(scene) for scene in scenes],
        frozen_beats=set(frozen))
    if cuts:
        make_contact_sheet(frames_dir, cut_names, scene_labels=cut_labels,
                           output='transitions.jpg', tags=('-1', 'cut', '+1', '+3', '+5'))
    validation = {'dur': dur, 'durationSeconds': target_duration or dur,
                  'orientation': resolved_orientation,
                  'width': width, 'height': height, 'fps': FILM_FPS,
                  'scenes': scenes, 'frames': names,
        **({'webgl': [f['webgl'] for f in rendered]} if rendered[0].get('webgl') else {}),
                  'contactSheet': sheet.name if sheet else None,
                  'transitionSheet': 'transitions.jpg' if cuts else None,
                  'deterministic': True, 'exactRepeat': exact_repeat, 'networkBlocked': True,
                  'motion': motion, 'frozenScenes': frozen,
                  'characterIdentity': character_identity,
                  'camera': camera_report}
    (project / 'authoring' / 'film-validation.json').write_text(
        json.dumps(validation, indent=2) + '\n', encoding='utf-8')
    if unmeasured:
        _require_pil()  # raises the clear install fix
        raise FilmModeError(
            'Motion went unmeasured for '
            + ', '.join(unmeasured)
            + ' (PIL unavailable); validation does not pass blind. '
            'Install Pillow and validate this same project again.')
    if frozen:
        details = '; '.join(
            f"{beat} diffs {motion[beat]['diffs']} "
            f"(static ~{motion[beat]['longestStaticSec']}s"
            + (f", declared dramaticPause "
               f"{motion[beat]['dramaticPause']} does not cover it"
               if motion[beat]['dramaticPause'] else '')
            + ')'
            for beat in frozen)
        raise FilmModeError(
            f'Frozen scene(s): {", ".join(frozen)} stall between '
            f'the style frames at 15/40/65/90/98% of the scene '
            f'({details}; threshold {MOTION_DIFF_THRESHOLD} mean '
            f'luminance diff per quarter-beat interval), so part of '
            f'the beat sits static while narration continues. '
            f'Spread reveals/actions across the whole beat, each '
            f'landing on the narration word that names it with the '
            f'last reveal near 85% of the scene, and keep '
            f'idle/camera/flow motion running continuously through '
            f'the end (no static stretch over ~1.5 s, no frozen '
            f'tail). Fix scenes/film.js in THIS project and '
            f'validate again; declare dramaticPause '
            f'{{at, seconds, reason}} on the SCENES entry only for '
            f'a genuinely intentional hold, with seconds covering '
            f'the hold and fitting inside the scene (bare true '
            f'only covers a whole-scene hold up to '
            f'{DRAMATIC_PAUSE_TRUE_MAX_SECONDS:.0f}s). Frames, '
            f'contact sheet and motion metrics are in '
            f'authoring/style-frames/ and '
            f'authoring/film-validation.json.')
    return validation


def _apply_motion_cues(scenes, spans, segments, alignment):
    """Map authored progress to spoken words, never interpolated words."""
    if not any(scene.get('motionCues') for scene in scenes):
        return
    if not alignment or not segments or not all(seg.get('beatId') for seg in segments):
        raise FilmModeError('Motion cues require a verified word alignment and beat IDs.')
    words = alignment.get('words') or []
    if [word.get('text') for word in words] != ' '.join(seg['text'] for seg in segments).split():
        raise FilmModeError('Word alignment does not match the narration.')
    by_beat = {}
    offset = 0
    for seg in segments:
        n = len(seg['text'].split())
        by_beat.setdefault(seg['beatId'], []).extend(words[offset:offset + n])
        offset += n
    for scene, span in zip(scenes, spans):
        cues = scene.get('motionCues') or []
        if not cues:
            continue
        beat = scene['beatId']
        points = []
        last_time, last_progress = span['audioStart'], 0
        for cue in cues:
            if (not isinstance(cue, dict) or not isinstance(cue.get('word'), str)
                    or not isinstance(cue.get('at'), (float, int))):
                raise FilmModeError(f'{beat}: motion cues require a word and progress.')
            word = cue['word'].strip('.,:;!?¿¡').casefold()
            matches = [w for w in by_beat[beat]
                       if w['text'].strip('.,:;!?¿¡').casefold() == word]
            number = cue.get('occurrence', 1)
            if not isinstance(number, int) or not 1 <= number <= len(matches):
                raise FilmModeError(f'{beat}: missing spoken word {word!r}.')
            match = matches[number - 1]
            if not match.get('matched'):
                raise FilmModeError(f'{beat}: {word!r} has only an interpolated timestamp.')
            when, progress = float(match['startSec']), cue['at']
            if not (last_time < when < span['audioEnd'] and last_progress < progress < 1):
                raise FilmModeError(f'{beat}: motion cues must advance in both time and progress.')
            points.append({'audioSec': when, 'at': progress, 'word': match['text']})
            last_time, last_progress = when, progress
        span['motionCues'] = points


def narration_clock(validation, manifest, duration, alignment=None):
    """Use measured beat starts when available, including dialogue turn gaps."""
    scenes = validation['scenes']
    segments = manifest.get('segments') or []
    starts = {}
    if segments and any(seg.get('beatId') for seg in segments) and not all(
            seg.get('beatId') for seg in segments):
        raise FilmModeError('Narration has incomplete beat IDs. Regenerate the narration.')
    if segments and all(seg.get('beatId') for seg in segments):
        cursor = 0.0
        for index, seg in enumerate(segments):
            if index:
                cursor += seg.get('gapBeforeSec', manifest.get('segmentGapSec', 0))
            cursor = seg.get('startSec', cursor)
            if seg['beatId'] in starts and index and seg['beatId'] != segments[index - 1]['beatId']:
                raise FilmModeError('Narration returns to an earlier beat. Regenerate the narration.')
            starts.setdefault(seg['beatId'], cursor)
            cursor += seg['durationSec']
        if list(starts) != [scene['beatId'] for scene in scenes]:
            raise FilmModeError('Narration beat IDs differ from SCENES. Regenerate the narration.')
    bounds = [0.0]
    for scene in scenes[1:]:
        bounds.append(starts.get(scene['beatId'], scene['start'] * duration / validation['dur']))
    bounds.append(duration)
    if any(not a < b for a, b in zip(bounds, bounds[1:])):
        raise FilmModeError('Narration has invalid scene boundaries.')
    spans = [dict(start=scene['start'], end=scene['end'],
                  audioStart=bounds[i], audioEnd=bounds[i + 1])
             for i, scene in enumerate(scenes)]
    _apply_motion_cues(scenes, spans, segments, alignment)
    return spans


def write_film_timeline(project, fmt='long-form', duration=None,
                        orientation=None, clock=None):
    """Write production/timeline.<long|short>.json from film validation.

    ``fmt`` may be a legacy format or an orientation; the tag follows
    orientation (vertical -> timeline.short.json).

    Post-render QA maps freeze segments to timeline scenes and
    exempts declared dramaticPause holds; produce_film never wrote
    that timeline, so film pauses were not honoured in QA. Scene
    times are scaled from validation DUR to the narration duration
    when both are known. Returns the path, or None when there is no
    film-validation.json to read.
    """
    project = Path(project)
    source = project / 'authoring' / 'film-validation.json'
    if not source.is_file():
        return None
    try:
        validation = json.loads(source.read_text(encoding='utf-8-sig'))
    except (OSError, ValueError):
        return None
    scenes = validation.get('scenes') or []
    if not scenes:
        return None
    dur = validation.get('dur')
    scale = (duration / dur) if duration and dur else 1.0
    motion = validation.get('motion') or {}
    rows = []
    for index, scene in enumerate(scenes):
        if not isinstance(scene, dict):
            continue
        start, end = scene.get('start'), scene.get('end')
        if not (isinstance(start, (int, float))
                and isinstance(end, (int, float)) and end > start):
            continue
        beat = scene.get('beatId')
        pause = (motion.get(beat) or {}).get('dramaticPause')
        if pause is None:
            pause = scene.get('dramaticPause')
        audio_start = clock[index]['audioStart'] if clock else start * scale
        audio_end = clock[index]['audioEnd'] if clock else end * scale
        row = {'id': beat, 'startSec': round(audio_start, 3),
               'durationSec': round(audio_end - audio_start, 3),
               'source': 'film-validation'}
        if clock:
            import math
            row['startFrame'] = math.ceil(audio_start * FILM_FPS - 1e-8)
            if clock[index].get('motionCues'):
                row['motionCues'] = clock[index]['motionCues']
        if pause:
            if clock and isinstance(pause, dict) and pause.get('seconds'):
                pause = dict(pause, seconds=pause['seconds'] * (audio_end - audio_start) / (end - start))
            row['dramaticPause'] = pause
        rows.append(row)
    if not rows:
        return None
    resolved = normalize_orientation(
        orientation or validation.get('orientation'), fmt)
    tag = 'short' if resolved == 'vertical' else 'long'
    out = project / 'production' / f'timeline.{tag}.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(
        {'scenes': rows, 'source': 'film-validation',
         'orientation': resolved,
         'dur': dur, 'durationSec': duration}, indent=2) + '\n',
        encoding='utf-8')
    return out


def make_contact_sheet(frames_dir, names, scene_labels=None,
                       frozen_beats=(), output='contact-sheet.jpg', tags=None):
    """Grid the style frames into one labelled sheet the card can show.

    One row per scene with a label bar (beatId, plus FROZEN in red
    for bounced rows) and a fraction label on every thumb, so rows
    are identifiable without film-validation.json. Thumb width
    shrinks as scene count grows, capping the sheet instead of
    emitting a giant sheet for a long film. Portrait frames get
    narrower thumbs so each 9:16 row stays readable.
    """
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        return None
    frames_dir = Path(frames_dir)
    if not names:
        return None
    cols = len(MOTION_FRAME_FRACTIONS)  # one row per scene
    rows = (len(names) + cols - 1) // cols
    with Image.open(frames_dir / names[0]) as first:
        portrait = first.height > first.width
        thumb_ratio = first.height / first.width
    if portrait:
        # 9:16 thumbs: cap width so a row stays ~480 px tall instead
        # of an 853 px-tall strip per scene.
        thumb_w = 270 if rows <= 12 else 216 if rows <= 24 else \
            180 if rows <= 40 else 144
    else:
        thumb_w = 480 if rows <= 12 else 320 if rows <= 24 else \
            240 if rows <= 40 else 192
    label_h = 28 if thumb_w >= 320 else 24
    thumb_h = round(thumb_w * thumb_ratio)
    cell_h = thumb_h + label_h
    sheet = Image.new('RGB', (cols * thumb_w, rows * cell_h), (24, 24, 24))
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.load_default(size=16 if thumb_w >= 320 else 13)
    except TypeError:  # older Pillow: fixed-size default font
        font = ImageFont.load_default()
    frozen = set(frozen_beats or ())
    labels = list(scene_labels or [])
    for row in range(rows):
        beat = labels[row] if row < len(labels) else f'scene {row + 1}'
        text = f'{beat}  FROZEN' if beat in frozen else str(beat)
        draw.rectangle([0, row * cell_h, cols * thumb_w,
                        row * cell_h + label_h],
                       fill=(90, 24, 24) if beat in frozen else (38, 38, 38))
        draw.text((8, row * cell_h + 5), text, fill=(255, 255, 255),
                  font=font)
    for i, name in enumerate(names):
        x = (i % cols) * thumb_w
        y = (i // cols) * cell_h + label_h
        with Image.open(frames_dir / name) as im:
            sheet.paste(im.resize((thumb_w, thumb_h)), (x, y))
        frac = MOTION_FRAME_FRACTIONS[i % cols]
        tag = tags[i % cols] if tags else f'{round(frac * 100)}%'
        draw.rectangle([x, y, x + 52, y + 22], fill=(0, 0, 0))
        draw.text((x + 5, y + 3), tag, fill=(255, 255, 255), font=font)
    out = frames_dir / output
    sheet.save(out, quality=86)
    return out


# --- production: narration + captions + frame render + QA, all local ---

def produce_film(project, job, script, update):
    """Render a validated film-mode job to the single SEO-named MP4.

    Narration (VoiceStudio) and captions reuse the existing local stages;
    only the picture comes from the bespoke scene code. Returns
    (status, message) like dashboard_production.run_job.
    """
    from dashboard_production import NeedsPreparation, voice_preflight
    from publish_metadata import ensure_publish, final_video_path
    project = Path(project)
    style = job['style']
    # Spec fields win; legacy format only names files (subtitles,
    # timeline, publish, final-<format>.mp4).
    orientation = job_orientation(job)
    fmt = legacy_format(orientation)
    width, height = ORIENTATION_DIMENSIONS[orientation]
    target_duration = job_duration_seconds(job)
    entry = film_style(style)
    if entry is None:
        raise FilmModeError(film_note(style))
    update('Film mode: checking narration settings')
    voice_preflight(project)  # friendly blocker, before any render
    narration = project / 'production' / 'narration' / 'narration-master.wav'
    if not narration.is_file():
        update('Film mode: narrating locally (VoiceStudio)')
        text_file = project / 'writing' / 'narration.txt'
        text_file.parent.mkdir(parents=True, exist_ok=True)
        units = script.get('sections') or script.get('scenes') or []
        text_file.write_text(script['narration'], encoding='utf-8')
        # Dialogue must go through the script so each line is cast to
        # its character id; --text-file would read every voice as the
        # narrator and break voice-to-body identity.
        import dialogue as _dialogue
        narration_command = [sys.executable,
                             str(SCRIPTS / 'generate_narration.py'),
                             '--project', str(project)]
        if not _dialogue.is_dialogue(script):
            lines = [' '.join(unit.get('narration', '').split()) for unit in units]
            if lines and all(lines) and ' '.join(lines) == ' '.join(script['narration'].split()):
                text_file.write_text('\n'.join(lines), encoding='utf-8')
                narration_command += ['--segment-lines']
            narration_command += ['--text-file', str(text_file)]
        result = subprocess.run(
            narration_command,
            capture_output=True, text=True, encoding='utf-8', errors='replace')
        if result.returncode or not narration.is_file():
            raise NeedsPreparation(
                'Narration failed: ' + (result.stderr or result.stdout)[-600:])
    manifest_path = project / 'production' / 'narration' / 'narration-manifest.json'
    duration = None
    manifest = {}
    if manifest_path.is_file():
        manifest = json.loads(manifest_path.read_text(encoding='utf-8-sig'))
        duration = float((manifest.get('master') or {}).get('durationSec') or 0) or None
    if not duration:
        probe = subprocess.run(
            ['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
             '-of', 'csv=p=0', str(narration)],
            capture_output=True, text=True, encoding='utf-8', errors='replace')
        duration = float(probe.stdout.strip())
    # Actual narration length must land in the free 10s-30min range
    # before any frame renders; QA enforces the same range.
    try:
        validate_duration_seconds(duration, required=True)
    except FilmModeError as exc:
        raise NeedsPreparation(
            f'Narration is {duration:.1f}s; film duration must be '
            f'{MIN_DURATION_SECONDS}-{MAX_DURATION_SECONDS}s in '
            'either orientation. Adjust the script in THIS project '
            'and resume.') from exc
    validation = json.loads((project / 'authoring' / 'film-validation.json').read_text(encoding='utf-8'))
    alignment_path = project / 'production' / 'subtitles' / 'alignment.json'
    alignment = None
    if not alignment_path.is_file() and any(
            scene.get('motionCues') for scene in validation['scenes']):
        model_path = os.getenv('VES_ALIGNMENT_MODEL')
        if not model_path:
            cache = Path.home() / '.cache/huggingface/hub/models--Systran--faster-whisper-small/snapshots'
            models = sorted(cache.glob('*/model.bin'))
            if models:
                model_path = str(models[-1].parent)
        if not model_path:
            raise NeedsPreparation('Motion cues need a local alignment model. Set VES_ALIGNMENT_MODEL.')
        command = [sys.executable, str(SCRIPTS / 'align_narration.py'), '--project', str(project),
                   '--model-path', model_path, '--output', str(alignment_path)]
        import importlib.util
        if importlib.util.find_spec('faster_whisper') is None and shutil.which('uv'):
            command = ['uv', 'run', '--offline', '--no-project', '--python', '3.12',
                       '--with', 'faster-whisper', 'python', *command[1:]]
        update('Film mode: aligning narration locally')
        result = subprocess.run(command, capture_output=True, text=True, encoding='utf-8',
                                errors='replace')
        if result.returncode or not alignment_path.is_file():
            raise NeedsPreparation('Local alignment failed: ' + (result.stderr or result.stdout)[-450:])
    if alignment_path.is_file():
        from alignment_validation import verify_alignment_audio
        alignment = json.loads(alignment_path.read_text(encoding='utf-8-sig'))
        verify_alignment_audio(alignment, project)
    clock = narration_clock(validation, manifest, duration, alignment)
    srt = project / 'production' / 'subtitles' / f'subtitles.{fmt}.srt'
    sources = [narration, manifest_path] + ([alignment_path] if alignment else [])
    if job['captions'] != 'none' and (not srt.is_file() or any(
            p.is_file() and srt.stat().st_mtime_ns < p.stat().st_mtime_ns for p in sources)):
        command = [sys.executable, str(SCRIPTS / 'sync_subtitles.py'),
                   '--project', str(project), '--format', fmt, '--overwrite']
        if alignment:
            command += ['--method', 'local-alignment', '--alignment-json', str(alignment_path)]
        sync = subprocess.run(command,
                       capture_output=True, text=True, encoding='utf-8',
                       errors='replace')
        if sync.returncode or not srt.is_file() or not srt.stat().st_size:
            raise NeedsPreparation('Subtitle sync failed: ' + (sync.stderr or sync.stdout)[-500:])
    update('Film mode: rendering scene code in parallel chunks (local Chromium)')
    import tempfile, time as _time
    import turbo as _turbo
    fps = entry['fps']
    total_frames = int(round(duration * fps))
    # Fine print, screentone and grain need more bandwidth than the compact preset.
    target_bitrate = int(os.getenv('VES_FILM_BITRATE', '8000000'))
    if target_bitrate <= 0:
        raise FilmModeError('VES_FILM_BITRATE must be a positive bitrate in bits per second.')
    det = _turbo.detect_encoders(profile='balanced', target_bitrate=target_bitrate)
    workers = _turbo.auto_workers(gpu=det['recommended'] != 'libx264')
    boundaries = [round(scene['audioEnd'] * fps) for scene in clock[:-1]]
    chunks = _turbo.plan_chunks(total_frames, fps, workers, scene_boundaries_frames=boundaries)
    segdir = Path(tempfile.mkdtemp(prefix='ves-film-turbo-',
                                    dir=str(project / 'production')))
    clock_file = segdir / 'clock.json'
    clock_file.write_text(json.dumps(clock), encoding='utf-8')
    node = shutil.which('node')
    if not node:
        raise FilmModeError('Film mode needs Node 20+ on PATH.')
    def run_segment(chunk):
        out = segdir / f"seg-{chunk['index']:04d}.mp4"
        # WebCodecs prefer-hardware on GPU machines; JPEG+ffmpeg-encoder
        # fallback is automatic inside film_render.mjs. Retry forces jpeg.
        enc = 'auto' if chunk.get('attempt', 1) == 1 else 'jpeg'
        command = [node, str(SCRIPTS / 'film_render.mjs'),
                   '--project', str(project), '--vendor', str(entry['vendor']),
                   '--out', str(segdir), '--segment', str(out),
                   '--start-sec', str(chunk['start_sec']),
                   '--duration-sec', str(chunk['dur_sec']),
                   '--orientation', orientation,
                   '--width', str(width), '--height', str(height),
                   '--fps', str(fps), '--unique-fps', str(fps), '--clock', str(clock_file),
                   '--encoder', enc,
                   '--ffmpeg-encoder', det['recommended'], '--bitrate', str(target_bitrate),
                   '--timeout-ms', '120000']
        if job['captions'] == 'burned':
            command.append('--burned-captions')
        result = subprocess.run(command, capture_output=True, text=True,
                                encoding='utf-8', errors='replace',
                                timeout=max(600, chunk['dur_sec'] * 120))
        if result.returncode or not out.is_file():
            raw = (result.stderr or result.stdout or '').strip()
            raise FilmModeError(
                f"Film chunk {chunk['index']} "
                f"({chunk['start_sec']:.1f}-{chunk['end_sec']:.1f}s) failed "
                f"in scenes/film.js of THIS project: {raw[-500:]} "
                'Fix it in this same project and resume; never -v2.')
        segment = json.loads(result.stdout.strip().splitlines()[-1])['segment']
        if segment['outputFrames'] != chunk['frames']:
            raise FilmModeError(f"Chunk {chunk['index']} has the wrong frame count.")
        return segment
    t0 = _time.perf_counter()
    queue = _turbo.ChunkQueue(chunks, max_retries=2, on_progress=lambda pr:
        update(f"Film mode: rendering chunks {pr['done']}/{pr['total']} "
               f"({pr['percent']:.0f}%, {workers} workers"
               + (f", ETA {pr['eta_sec']:.0f}s" if pr.get('eta_sec') else '')
               + ')'))
    try:
        result_q = queue.run(run_segment, workers=workers)
    except _turbo.ChunkQueueError as exc:
        raise FilmModeError(str(exc)) from exc
    segments = [result_q['results'][c['index']] for c in chunks]
    silent = project / 'production' / 'film-silent.mp4'
    _turbo.concat_segments([segment['file'] for segment in segments], silent)
    probe = subprocess.run(
        ['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
         'stream=nb_frames', '-of', 'default=nw=1:nk=1', str(silent)],
        capture_output=True, text=True, encoding='utf-8', errors='replace')
    if probe.returncode or probe.stdout.strip() != str(total_frames):
        raise FilmModeError(f'Joined film must contain {total_frames} frames, found {probe.stdout.strip()}.')
    render_seconds = _time.perf_counter() - t0
    shutil.rmtree(segdir, ignore_errors=True)
    update('Film mode: encoding with narration and captions')
    output = project / 'output'
    output.mkdir(parents=True, exist_ok=True)
    final = output / f'final-{fmt}.mp4'
    command = ['ffmpeg', '-y', '-i', str(silent), '-i', str(narration)]
    # Narration-only jobs skip the sound-design mixer. Normalize their voice
    # here so the final file follows the same loudness target.
    if job.get('music_bed') == 'off' and job.get('sfx_volume') == 0:
        command += ['-af', 'loudnorm=I=-14:TP=-1.5:LRA=7', '-ar', '48000']
    filters = []
    if job['captions'] == 'burned' and srt.is_file():
        # Vertical captions sit in the Shorts/Reels safe band above
        # the bottom UI; horizontal keeps the legacy bottom strip.
        import caption_fonts
        font = caption_fonts.validate(job.get('caption_font'))
        if font == 'auto':
            font = caption_fonts.font_for_style(style)
        filters.append(burned_caption_filter(srt, orientation, font=font))
    if filters:
        # Burned captions need one re-encode pass, on the detected
        # hardware encoder when available.
        command += ['-vf', ','.join(filters), '-map', '0:v', '-map', '1:a',
                    '-c:v', det['recommended'], *det['options'],
                    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', str(_turbo.audio_bitrate()), '-shortest', str(final)]
    elif job['captions'] == 'selectable' and srt.is_file():
        command += ['-i', str(srt), '-map', '0:v', '-map', '1:a',
                    '-map', '2:s', '-c:v', 'copy', '-c:a', 'aac', '-b:a', str(_turbo.audio_bitrate()),
                    '-c:s', 'mov_text', '-shortest', str(final)]
    else:
        command += ['-map', '0:v', '-map', '1:a', '-c:v', 'copy',
                    '-c:a', 'aac', '-b:a', str(_turbo.audio_bitrate()), '-shortest', str(final)]
    result = subprocess.run(command, capture_output=True, text=True,
                            encoding='utf-8', errors='replace')
    if result.returncode or not final.is_file():
        return 'failed', ('Film encode failed: '
                          + (result.stderr or '')[-600:])
    (project / 'reports').mkdir(parents=True, exist_ok=True)
    (project / 'reports' / 'film-turbo.json').write_text(json.dumps(
        {'orientation': orientation, 'width': width, 'height': height,
         'fps': fps, 'durationSeconds': target_duration,
         'workers': workers, 'chunks': len(chunks), 'encoder': det['recommended'],
         'renderSeconds': round(render_seconds, 3), 'durationSec': duration, 'targetVideoBitrate': target_bitrate, 'audioBitrate': _turbo.audio_bitrate(), 'finalSizeBytes': final.stat().st_size if final.is_file() else None,
         'ratio': round(render_seconds / max(duration, .001), 3)}, indent=2),
        encoding='utf-8')
    # Sound design: bed + SFX under the narration, -14 LUFS, in place.
    # The encode above always starts from silent picture + narration
    # master, so re-running never stacks a second mix.
    bed = job.get('music_bed') or 'auto'
    music_volume = job['music_volume'] if job.get('music_volume') is not None else 1
    sfx_volume = job['sfx_volume'] if job.get('sfx_volume') is not None else 1
    if bed != 'off' or sfx_volume > 0:
        update('Film mode: mixing music bed and SFX (-14 LUFS)')
        units = script.get('sections') or script.get('scenes') or []
        scenes = [{'start': span['audioStart'], 'end': span['audioEnd'],
                   'narration': unit.get('narration') or ''}
                  for unit, span in zip(units, clock)]
        try:
            import sound_design
            # Bed tempo/cue flavour follows duration, not orientation:
            # a 20-minute vertical film is not a "short", and a 15 s
            # horizontal one is. Multi-voice narration is already in
            # the master; sound design is identical either way.
            sound_fmt = 'short-form' if duration <= 90 else 'long-form'
            sound_report = sound_design.apply_sound_design(
                project, final, style=style, topic=job.get('topic', ''),
                fmt=sound_fmt, mode='film', bed_override=sound_design.validate_bed(bed),
                music_volume=music_volume, sfx_volume=sfx_volume,
                scenes=scenes or None, narration=narration)
        except Exception as exc:
            sound_report = {'applied': False, 'reason': str(exc)}
        print('Film sound design: ' + json.dumps(sound_report, ensure_ascii=False),
              flush=True)
    ensure_publish(project, job['topic'], fmt, script)
    final = final_video_path(project, fmt)
    # QA maps freeze segments to timeline scenes and exempts declared
    # dramaticPause holds; film must write that timeline itself.
    write_film_timeline(project, fmt, duration=duration,
                        orientation=orientation, clock=clock)
    update('Film mode: checking decoded frames and captions')
    from film_visual import audit
    audit(project, final, silent, srt, job['captions'], orientation, fps,
          validation['scenes'], clock, segments)
    update('Film mode: checking export (QA)')
    report = project / 'reports' / f'quality-report.{fmt}.production.film.json'
    report.parent.mkdir(parents=True, exist_ok=True)
    qa = subprocess.run(
        [sys.executable, str(SCRIPTS / 'quality_check.py'),
         '--project', str(project), '--format', fmt,
         '--orientation', orientation,
         *(['--duration-seconds', str(target_duration)]
           if target_duration else []),
         '--quality', 'production', '--video', str(final),
         '--report', str(report),
         '--subtitle-mode', job['captions']],
        capture_output=True, text=True, encoding='utf-8', errors='replace')
    if qa.returncode:
        return 'review', ('Film export finished; QA needs attention. '
                          'See the job log and quality report.')
    return 'review', 'Export completed; automated checks ran. Editorial and listening review are open.'
