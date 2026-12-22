"""Compare encoders against the same captured JPEG stream using measured SSIM."""
import argparse
import json
import re
import subprocess
import time
from pathlib import Path

import psutil


def encode(source, output, codec, value):
    options = (['-preset', 'medium', '-crf', str(value)] if codec == 'libx264'
               else ['-preset', 'p4', '-cq', str(value), '-b:v', '0'])
    command = ['ffmpeg', '-v', 'error', '-f', 'mjpeg', '-framerate', '30', '-i', str(source),
               '-c:v', codec, *options, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(output)]
    start = time.perf_counter()
    process = subprocess.Popen(command, stderr=subprocess.PIPE)
    cpu, gpu, peak = [], [], 0
    psutil.cpu_percent()
    while process.poll() is None:
        try:
            tree = psutil.Process(process.pid)
            peak = max(peak, tree.memory_info().rss)
            cpu.append(psutil.cpu_percent())
            result = subprocess.run(['nvidia-smi', '--query-gpu=utilization.gpu',
                                     '--format=csv,noheader,nounits'], capture_output=True, text=True,encoding='utf-8',errors='replace', timeout=5)
            if result.returncode == 0:
                gpu.append(float(result.stdout.splitlines()[0]))
        except (psutil.NoSuchProcess, psutil.AccessDenied, subprocess.TimeoutExpired, OSError, ValueError):
            pass
        time.sleep(0.5)
    error = process.stderr.read().decode('utf-8', 'replace')
    seconds = time.perf_counter()-start
    if process.returncode:
        raise RuntimeError(error[-3000:])
    compare = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'mjpeg', '-framerate', '30',
                              '-i', str(source), '-i', str(output), '-lavfi', 'ssim', '-f', 'null', '-'],
                             capture_output=True, text=True,encoding='utf-8',errors='replace', check=True)
    match = re.search(r'All:([0-9.]+)', compare.stderr)
    if not match:
        raise RuntimeError('SSIM unavailable')
    return {'codec': codec, 'qualityParameter': value, 'ssimVsJpegInput': float(match.group(1)),
            'encodingWallSeconds': round(seconds, 3), 'fileSizeBytes': output.stat().st_size,
            'peakEncoderRssBytes': peak, 'samples': len(cpu),
            'systemCpuPercentMean': round(sum(cpu)/len(cpu), 2) if cpu else None,
            'systemGpuPercentMean': round(sum(gpu)/len(gpu), 2) if gpu else None, 'video': str(output)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--jpeg-stream', required=True)
    parser.add_argument('--out', required=True)
    args = parser.parse_args()
    source = Path(args.jpeg_stream).resolve(strict=True)
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=False)
    cpu = encode(source, out/'libx264-crf20.mp4', 'libx264', 20)
    runs = []
    low, high = 12, 38
    for _ in range(5):
        quality = (low+high)//2
        run = encode(source, out/f'nvenc-cq{quality}.mp4', 'h264_nvenc', quality)
        runs.append(run)
        if run['ssimVsJpegInput'] > cpu['ssimVsJpegInput']:
            low = quality+1
        else:
            high = quality-1
        if low > high:
            break
    best = min(runs, key=lambda x: abs(x['ssimVsJpegInput']-cpu['ssimVsJpegInput']))
    report = {'source': str(source), 'cpu': cpu, 'nvencCandidates': runs, 'closestNvenc': best,
              'absoluteSsimDifference': abs(best['ssimVsJpegInput']-cpu['ssimVsJpegInput']),
              'notes': ['Encoding wall time includes JPEG decode and sampling overhead.',
                        'SSIM is measured against the actual JPEG source, not a lossless canvas.',
                        'CPU/GPU usage is system-wide and may include other workloads.',
                        'Short benchmark; matching SSIM does not guarantee equivalent subjective quality.']}
    path = out/'encoder-quality-report.json'
    path.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(path)


if __name__ == '__main__':
    main()
