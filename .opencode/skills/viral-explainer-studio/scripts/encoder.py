"""Encoder availability and selection for the video renderer."""
import argparse
import json
import os
import subprocess


def probe_nvenc():
    try:
        result = subprocess.run(
            ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi',
             '-i', 'color=size=256x256:rate=30', '-frames:v', '1',
             '-c:v', 'h264_nvenc', '-f', 'null', '-'],
            capture_output=True, text=True,encoding='utf-8',errors='replace', timeout=30)
    except (OSError, subprocess.TimeoutExpired) as exc:
        return False, str(exc)
    return result.returncode == 0, result.stderr.strip()[-500:]


def select_encoder(requested, quality, nvenc_probe=probe_nvenc,
                   width=1920, height=1080, fps=24):
    # Compact capped VBR (turbo.target_video_bitrate); legacy uncapped
    # cq/crf 20 made ~16 Mbps files.  CPU is the reliable default; GPU
    # is opt-in and actually tested, not merely listed by ffmpeg.
    import turbo
    target = turbo.target_video_bitrate(width, height, fps, quality)
    if requested == 'libx264' or requested == 'auto':
        return 'libx264', turbo.encoder_options('libx264', 'balanced', target), None
    available, reason = nvenc_probe()
    if available:
        return 'h264_nvenc', turbo.encoder_options('h264_nvenc', 'balanced', target), None
    return 'libx264', turbo.encoder_options('libx264', 'balanced', target), reason or 'NVENC probe failed'


def should_retry_nvenc(returncode, stderr):
    if not returncode:
        return False
    detail = (stderr or '').lower()
    return any(marker in detail for marker in ('nvenc', 'brokenpipeerror', 'broken pipe', 'ffmpeg pipe encode failed'))


def apply_profile(encoder, options, profile):
    if profile == 'balanced':
        return options
    adjusted = options.copy()
    quality_flag = '-cq' if encoder == 'h264_nvenc' else '-crf'
    quality_index = adjusted.index(quality_flag) + 1
    adjusted[quality_index] = str(int(adjusted[quality_index]) + (-3 if profile == 'quality' else 0))
    preset_index = adjusted.index('-preset') + 1
    presets = ('p6', 'p2') if encoder == 'h264_nvenc' else ('slow', 'veryfast')
    adjusted[preset_index] = presets[1 if profile == 'fast' else 0]
    return adjusted


def recommend_profile(video_format, nvenc, cores):
    return 'fast' if video_format=='long-form' and not nvenc and cores<=4 else 'balanced'


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description='Probe the local encoder and recommend an export profile')
    parser.add_argument('--format',choices=['short-form','long-form'],required=True)
    args=parser.parse_args()
    available,reason=probe_nvenc()
    cores=os.cpu_count() or 1
    print(json.dumps({'logicalCores':cores,'nvencEncodeVerified':available,'probeDetail':reason or None,
                      'recommendedEncoder':'h264_nvenc' if available else 'libx264',
                      'recommendedProfile':recommend_profile(args.format,available,cores)}))
