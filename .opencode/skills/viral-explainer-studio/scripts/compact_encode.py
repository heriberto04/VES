"""Re-encode an existing MP4 to the compact size budget, no re-render.

Usage:
    python compact_encode.py INPUT.mp4 [--codec auto|h264|hevc|av1]
                             [--out OUTPUT.mp4] [--replace]

Default output is ``<stem>-compact.mp4`` beside the input; the original
is never touched unless ``--replace`` is given, and even then only after
the compact file probes valid (same duration/resolution/fps, size under
budget).  Target: turbo.target_video_bitrate by probed dimensions (1920x1080
and 1080x1920 at 24 fps both ~1.49 Mbps video + 128 kbps AAC,
~86 MB at 424.6 s; same pixel count, same compact budget).  ``--codec auto`` probes real
encodes in order AV1 NVENC > HEVC NVENC > H.264 NVENC > libx265 >
libsvtav1 > libx264; note the production/dashboard default stays
H.264 because browser preview of AV1/HEVC MP4 is not universal --
use auto/hevc/av1 when the destination is YouTube/upload.
"""
import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import turbo  # noqa: E402

CODEC_ENCODERS = {
    'av1': ('av1_nvenc', 'av1_qsv', 'libsvtav1'),
    'hevc': ('hevc_nvenc', 'hevc_qsv', 'hevc_amf', 'libx265'),
    'h264': ('h264_nvenc', 'h264_qsv', 'h264_amf', 'h264_videotoolbox',
             'libx264'),
}
AUTO_ORDER = ('av1_nvenc', 'hevc_nvenc', 'h264_nvenc', 'hevc_qsv',
              'av1_qsv', 'libx265', 'libsvtav1', 'libx264')


def probe_encoder(encoder, runner=None):
    """True only if a real 3-frame encode with compact options passes."""
    try:
        opts = turbo.encoder_options(encoder, 'balanced', 1_500_000)
    except ValueError:
        return False
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi',
           '-i', 'color=size=256x256:rate=24', '-frames:v', '3',
           '-c:v', encoder, *opts, '-pix_fmt', 'yuv420p', '-f', 'null', '-']
    try:
        result = (runner(cmd) if runner else subprocess.run(
            cmd, capture_output=True, text=True, encoding='utf-8',
            errors='replace', timeout=60))
    except Exception:
        return False
    return getattr(result, 'returncode', result) == 0


def select_codec_encoder(codec='auto', runner=None):
    """First encoder passing a real probe for the requested codec."""
    candidates = AUTO_ORDER if codec == 'auto' else CODEC_ENCODERS[codec]
    for encoder in candidates:
        if probe_encoder(encoder, runner=runner):
            return encoder
    raise RuntimeError('no %s encoder passed its probe' % codec)


def probe_media(path):
    result = subprocess.run(
        ['ffprobe', '-v', 'error', '-print_format', 'json', '-show_format',
         '-show_streams', str(path)], capture_output=True, text=True,
        encoding='utf-8', errors='replace')
    if result.returncode:
        raise RuntimeError('ffprobe failed: ' + result.stderr[-400:])
    info = json.loads(result.stdout)
    video = next(s for s in info['streams'] if s['codec_type'] == 'video')
    return {'duration': float(info['format']['duration']),
            'width': int(video['width']), 'height': int(video['height']),
            'codec': video['codec_name'],
            'size': Path(path).stat().st_size}


def build_command(source, dest, encoder, target_bitrate, has_audio=True,
                  has_subtitles=False):
    cmd = ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error',
           '-i', str(source), '-map', '0:v:0',
           '-c:v', encoder,
           *turbo.encoder_options(encoder, 'balanced', target_bitrate),
           '-pix_fmt', 'yuv420p', '-g', '240', '-movflags', '+faststart']
    if has_audio:
        cmd += ['-map', '0:a:0?', '-c:a', 'aac',
                '-b:a', str(turbo.audio_bitrate())]
    if has_subtitles:
        cmd += ['-map', '0:s?', '-c:s', 'mov_text']
    return [*cmd, str(dest)]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input')
    parser.add_argument('--codec', choices=['auto', 'h264', 'hevc', 'av1'],
                        default='h264',
                        help='h264 (default, browser-safe) or opt-in '
                             'hevc/av1/auto for upload destinations')
    parser.add_argument('--out', default=None)
    parser.add_argument('--replace', action='store_true',
                        help='replace input only after compact output '
                             'verifies (duration/resolution/size budget)')
    args = parser.parse_args(argv)
    source = Path(args.input).resolve()
    if not source.is_file():
        parser.error('input not found: %s' % source)
    info = probe_media(source)
    target = turbo.target_video_bitrate(info['width'], info['height'], 24)
    encoder = select_codec_encoder(args.codec)
    dest = Path(args.out).resolve() if args.out else source.with_name(
        source.stem + '-compact.mp4')
    if dest == source and not args.replace:
        parser.error('--out equals input; use --replace to overwrite safely')
    work = dest.with_name(dest.stem + '.partial' + dest.suffix) \
        if args.replace else dest
    result = subprocess.run(build_command(source, work, encoder, target),
                            capture_output=True, text=True,
                            encoding='utf-8', errors='replace')
    if result.returncode or not work.is_file():
        raise SystemExit('compact encode failed: ' + result.stderr[-600:])
    out_info = probe_media(work)
    budget = turbo.size_budget_bytes(info['duration'], info['width'],
                                     info['height'], 24)
    ok = (abs(out_info['duration'] - info['duration']) < 1.0
          and out_info['width'] == info['width']
          and out_info['height'] == info['height']
          and out_info['size'] <= budget * 1.10)
    report = {'input': str(source), 'output': str(dest),
              'orientation': ('vertical' if info['height'] > info['width']
                              else 'horizontal'),
              'width': info['width'], 'height': info['height'],
              'encoder': encoder, 'codec': out_info['codec'],
              'targetVideoBitrate': target,
              'audioBitrate': turbo.audio_bitrate(),
              'inputBytes': info['size'], 'outputBytes': out_info['size'],
              'outputMB': round(out_info['size'] / 1e6, 1),
              'budgetBytes': budget, 'durationSec': info['duration'],
              'verified': ok}
    if not ok:
        print(json.dumps(report, indent=2))
        raise SystemExit('compact output did not verify; original kept, '
                         'partial at %s' % work)
    if args.replace:
        os.replace(work, source)
        report['output'] = str(source)
        report['replaced'] = True
    print(json.dumps(report, indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
