"""Film mode: bespoke scene code per movie over a ported MIT style engine.

Fast mode renders generic authored elements through the shared style kit.
Film mode is the upstream Lemo-Opuscar way of working: the agent reads
DIRECTOR.md + TECHNIQUE.md + the style's STYLE.md from the user's own
local library copy (never bundled into VES; those docs are CC BY-NC),
writes scene code for this one movie, and VES renders it locally frame
by frame. Only styles whose engine has been ported (MIT, with credit)
and verified are enabled; verified styles are listed in templates/film-engines.json.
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
MODES = ('fast', 'film')
DEFAULT_MODE = 'fast'

# Film-engine registry: templates/film-engines.json audits all 96 kept
# styles (the three upstream image-generator styles were removed from
# VES). A style is film-enabled only when its manifest status is
# "verified": engine ported (MIT, credit kept) AND style frames
# inspected against the official gallery. Ported-but-unverified and
# material-needing styles stay honest in the dashboard, never enabled
# on hope.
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


def _verified_styles():
    styles = {}
    for slug, row in _manifest().items():
        if row.get('status') != 'verified':
            continue
        styles[f'lemo:{slug}'] = {
            'label': row['label'], 'slug': slug,
            'vendor': SKILL / 'engine' / 'lemo' / slug / 'vendor',
            'credit': row.get('credit') or 'Lemo-Opuscar by Lemomo (LemoLab)',
            'material': row.get('material'),
            'formats': ('long-form',),  # vendored engines are 1920x1080
            'fps': 24,
        }
    if 'lemo:crayon-world' not in styles:  # manifest missing: keep pilot
        styles['lemo:crayon-world'] = {
            'label': 'Crayon World 3D', 'slug': 'crayon-world',
            'vendor': SKILL / 'engine' / 'lemo' / 'crayon-world' / 'vendor',
            'credit': 'Crayon World 3D by 2nd1st, in Lemo-Opuscar by Lemomo (LemoLab)',
            'material': None, 'formats': ('long-form',), 'fps': 24}
    return styles


FILM_STYLES = _verified_styles()


def film_note(style):
    slug = style.split(':', 1)[-1]
    row = film_entry(slug)
    if style in FILM_STYLES:
        note = 'Film mode verified (bespoke scene code, long-form)'
        if row and row.get('material'):
            note += f"; needs user material: {row['material']}"
        return note
    if row is None:
        return 'Fast mode only; style not in the film-engine registry'
    if row.get('status') == 'ported':
        return ('Film engine ported but not verified against the official '
                'gallery; fast mode only')
    if row.get('material'):
        return f"Fast mode only; film engine pending and needs user material: {row['material']}"
    return 'Fast mode only; no ported film engine yet'


PHASES = ('treatment', 'style-frames', 'scenes', 'correction', 'render')
COSTS = {
    'fast': 'Fast mode: agent authors script/storyboard, render in minutes.',
    'film': 'Film mode: agent writes bespoke scene code; expect roughly '
            '30-60 minutes of agent work for a 30-60 s film, more for '
            'long-form. Quality matches the official style gallery.',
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
    if value is None or value == '':
        return DEFAULT_MODE
    if value not in MODES:
        raise FilmModeError('Choose mode fast or film.')
    return value


def film_style(style):
    return FILM_STYLES.get(style)


def check_job(mode, style, fmt):
    """Reject film jobs that cannot succeed before they enter the queue."""
    mode = validate_mode(mode)
    if mode != 'film':
        return mode
    entry = film_style(style)
    if entry is None:
        raise FilmModeError(
            f'Film mode is verified for {len(FILM_STYLES)} styles today; '
            f'{style}: '
            f"{film_note(style)}. Use fast mode for this style, or choose "
            'a verified film style.')
    if fmt not in entry['formats']:
        raise FilmModeError(
            f"{entry['label']} film mode renders 1920x1080 only today; "
            'choose long-form, or use fast mode for short-form.')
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
    return {
        'library': root,
        'director': root / 'DIRECTOR.md',
        'technique': root / 'TECHNIQUE.md',
        'style': root / 'styles' / slug / 'STYLE.md',
        'demo': root / 'styles' / slug / 'demo',
    }


def library_status(style):
    paths = guide_paths(style)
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
    return sorted(p.name for p in folder.glob('*.jpg'))


# --- scene-code validation: contract, network, determinism, frames ---

def _run_renderer(project, style, out_dir, times=None, clip=None,
                  timeout_ms=60000, runner=subprocess.run):
    entry = film_style(style)
    node = shutil.which('node')
    if not node:
        raise FilmModeError('Film mode needs Node 20+ on PATH to render '
                            'scene code locally.')
    command = [node, str(SCRIPTS / 'film_render.mjs'),
               '--project', str(project), '--vendor', str(entry['vendor']),
               '--out', str(out_dir), '--timeout-ms', str(timeout_ms)]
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


def validate_scenes(project, script, style, *, render=True, runner=subprocess.run):
    """Validate scenes/film.js against the script beats; make style frames.

    Contract: scenes/film.js exports DUR (seconds), SCENES
    [{beatId, start, end}] covering every script beat in order, optional
    init(), and frame(t) or render(t) deterministic in t. Validation
    renders two frames per scene plus a repeated frame whose hash must
    match (determinism), blocks network, and writes a contact sheet.
    """
    project = Path(project)
    status = library_status(style)
    if not status['ready']:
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
        return {'beats': beat_ids, 'rendered': False}
    # Probe first at t=0 to learn DUR/SCENES before choosing frame times.
    frames_dir = project / 'authoring' / 'style-frames'
    frames_dir.mkdir(parents=True, exist_ok=True)
    probe = _run_renderer(project, style, frames_dir, times=[0], runner=runner)
    dur, scenes = probe.get('dur'), probe.get('scenes')
    if not isinstance(dur, (int, float)) or dur <= 0:
        raise FilmModeError('scenes/film.js must export DUR (total seconds > 0).')
    if not isinstance(scenes, list) or not scenes:
        raise FilmModeError(
            'scenes/film.js must export SCENES: [{beatId, start, end}] '
            'covering every script beat in order.')
    scene_beats = [scene.get('beatId') for scene in scenes if isinstance(scene, dict)]
    if scene_beats != beat_ids:
        raise FilmModeError(
            f'SCENES beatIds {scene_beats} must match the script beats '
            f'{beat_ids} in order. Fix scenes/film.js in THIS project.')
    for scene in scenes:
        start, end = scene.get('start'), scene.get('end')
        if not (isinstance(start, (int, float)) and isinstance(end, (int, float))
                and 0 <= start < end <= dur + 0.001):
            raise FilmModeError(
                f"Scene {scene.get('beatId')} needs 0 <= start < end <= DUR.")
    # Two frames per scene + one repeat for the determinism hash check.
    times, names = [], []
    for scene in scenes:
        span = scene['end'] - scene['start']
        for suffix, frac in (('a', 0.3), ('b', 0.85)):
            times.append(round(scene['start'] + span * frac, 3))
            names.append(f"{scene['beatId']}-{suffix}.jpg")
    repeat_t = times[0]
    report = _run_renderer(project, style, frames_dir,
                           times=[*times, repeat_t], runner=runner)
    rendered = report['frames']
    if rendered[0]['sha256'] != rendered[-1]['sha256']:
        raise FilmModeError(
            'Film scene code is not deterministic: rendering t='
            f'{repeat_t} twice gave different frames. Remove Date.now / '
            'unseeded Math.random / frame-to-frame state from '
            'scenes/film.js and validate again.')
    for frame, name in zip(rendered, names):
        source = frames_dir / frame['file']
        if source.name != name:
            source.replace(frames_dir / name)
        frame['file'] = name
    (frames_dir / rendered[-1]['file']).unlink(missing_ok=True)
    sheet = make_contact_sheet(frames_dir, names)
    validation = {'dur': dur, 'scenes': scenes, 'frames': names,
                  'contactSheet': sheet.name if sheet else None,
                  'deterministic': True, 'networkBlocked': True}
    (project / 'authoring' / 'film-validation.json').write_text(
        json.dumps(validation, indent=2) + '\n', encoding='utf-8')
    return validation


def make_contact_sheet(frames_dir, names):
    """Grid the style frames into one sheet the card can show."""
    try:
        from PIL import Image
    except ImportError:
        return None
    frames_dir = Path(frames_dir)
    images = [Image.open(frames_dir / name).convert('RGB') for name in names]
    if not images:
        return None
    thumb_w = 640
    thumbs = [im.resize((thumb_w, round(im.height * thumb_w / im.width)))
              for im in images]
    cols = 2
    rows = (len(thumbs) + cols - 1) // cols
    cell_h = max(t.height for t in thumbs)
    sheet = Image.new('RGB', (cols * thumb_w, rows * cell_h), (24, 24, 24))
    for i, thumb in enumerate(thumbs):
        sheet.paste(thumb, ((i % cols) * thumb_w, (i // cols) * cell_h))
    out = frames_dir / 'contact-sheet.jpg'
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
    fmt, style = job['format'], job['style']
    entry = film_style(style)
    update('Film mode: checking narration settings')
    voice_preflight(project)  # friendly blocker, before any render
    narration = project / 'production' / 'narration' / 'narration-master.wav'
    if not narration.is_file():
        update('Film mode: narrating locally (VoiceStudio)')
        text_file = project / 'writing' / 'narration.txt'
        text_file.parent.mkdir(parents=True, exist_ok=True)
        text_file.write_text(script['narration'], encoding='utf-8')
        result = subprocess.run(
            [sys.executable, str(SCRIPTS / 'generate_narration.py'),
             '--project', str(project), '--text-file', str(text_file)],
            capture_output=True, text=True, encoding='utf-8', errors='replace')
        if result.returncode or not narration.is_file():
            raise NeedsPreparation(
                'Narration failed: ' + (result.stderr or result.stdout)[-600:])
    manifest_path = project / 'production' / 'narration' / 'manifest.json'
    duration = None
    if manifest_path.is_file():
        manifest = json.loads(manifest_path.read_text(encoding='utf-8-sig'))
        duration = float((manifest.get('master') or {}).get('durationSec') or 0) or None
    if not duration:
        probe = subprocess.run(
            ['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
             '-of', 'csv=p=0', str(narration)],
            capture_output=True, text=True, encoding='utf-8', errors='replace')
        duration = float(probe.stdout.strip())
    srt = project / 'production' / 'subtitles' / f'subtitles.{fmt}.srt'
    if job['captions'] != 'none' and not srt.is_file():
        subprocess.run([sys.executable, str(SCRIPTS / 'sync_subtitles.py'),
                        '--project', str(project), '--format', fmt],
                       capture_output=True, text=True, encoding='utf-8',
                       errors='replace')
    update('Film mode: rendering scene code in parallel chunks (local Chromium)')
    import tempfile, time as _time
    import turbo as _turbo
    fps = entry['fps']
    total_frames = int(round(duration * fps))
    target_bitrate = _turbo.target_video_bitrate(1920, 1080, fps)
    det = _turbo.detect_encoders(profile='balanced', target_bitrate=target_bitrate)
    workers = _turbo.auto_workers(gpu=det['recommended'] != 'libx264')
    chunks = _turbo.plan_chunks(total_frames, fps, workers)
    segdir = Path(tempfile.mkdtemp(prefix='ves-film-turbo-',
                                    dir=str(project / 'production')))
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
                   '--fps', str(fps), '--unique-fps', '12',
                   '--encoder', enc,
                   '--ffmpeg-encoder', det['recommended'], '--bitrate', str(target_bitrate),
                   '--timeout-ms', '120000']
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
        return str(out)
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
    _turbo.concat_segments(segments, silent)
    render_seconds = _time.perf_counter() - t0
    shutil.rmtree(segdir, ignore_errors=True)
    update('Film mode: encoding with narration and captions')
    output = project / 'output'
    output.mkdir(parents=True, exist_ok=True)
    final = output / f'final-{fmt}.mp4'
    command = ['ffmpeg', '-y', '-i', str(silent), '-i', str(narration)]
    filters = []
    if job['captions'] == 'burned' and srt.is_file():
        srt_arg = str(srt).replace('\\', '/').replace(':', '\\:')
        filters.append(
            f"subtitles='{srt_arg}':force_style='FontSize=22,PrimaryColour="
            "&HFFFFFF,OutlineColour=&H40000000,BorderStyle=1,Outline=2,"
            "Alignment=2,MarginV=36'")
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
        {'workers': workers, 'chunks': len(chunks), 'encoder': det['recommended'],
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
        total_words = sum(len(str(u.get('narration') or '').split()) for u in units) or 1
        scenes, cursor = [], 0.0
        for unit in units:
            span = duration * len(str(unit.get('narration') or '').split()) / total_words
            scenes.append({'start': cursor, 'end': cursor + span,
                           'narration': unit.get('narration') or ''})
            cursor += span
        try:
            import sound_design
            sound_report = sound_design.apply_sound_design(
                project, final, style=style, topic=job.get('topic', ''),
                fmt=fmt, mode='film', bed_override=sound_design.validate_bed(bed),
                music_volume=music_volume, sfx_volume=sfx_volume,
                scenes=scenes or None, narration=narration)
        except Exception as exc:
            sound_report = {'applied': False, 'reason': str(exc)}
        print('Film sound design: ' + json.dumps(sound_report, ensure_ascii=False),
              flush=True)
    ensure_publish(project, job['topic'], fmt, script)
    final = final_video_path(project, fmt)
    update('Film mode: checking export (QA)')
    report = project / 'reports' / f'quality-report.{fmt}.production.film.json'
    report.parent.mkdir(parents=True, exist_ok=True)
    qa = subprocess.run(
        [sys.executable, str(SCRIPTS / 'quality_check.py'),
         '--project', str(project), '--format', fmt,
         '--quality', 'production', '--video', str(final),
         '--report', str(report),
         '--subtitle-mode', job['captions']],
        capture_output=True, text=True, encoding='utf-8', errors='replace')
    if qa.returncode:
        return 'review', ('Film export finished; QA needs attention. '
                          'See the job log and quality report.')
    return 'review', 'Export completed; automated checks ran. Editorial and listening review are open.'
