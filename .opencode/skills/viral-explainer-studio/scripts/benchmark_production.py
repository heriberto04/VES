"""Measure actual renderer runs; requires locally installed psutil and FFmpeg."""
import argparse
import json
import re
import subprocess
import sys
import time
from pathlib import Path

import psutil

HERE = Path(__file__).resolve().parent


def run_one(project, fmt, encoder, seconds):
    command = [sys.executable, str(HERE/'render_video.py'), '--project', str(project),
               '--format', fmt, '--quality', 'production', '--max-seconds', str(seconds),
               '--capture', 'pipe', '--encoder', encoder]
    start = time.perf_counter()
    process = subprocess.Popen(command, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    peak_rss, cpu, gpu = 0, [], []
    psutil.cpu_percent()
    while process.poll() is None:
        try:
            root = psutil.Process(process.pid)
            tree = [root] + root.children(recursive=True)
            rss = 0
            for item in tree:
                try:
                    rss += item.memory_info().rss
                except (psutil.NoSuchProcess, psutil.AccessDenied):
                    pass
            peak_rss = max(peak_rss, rss)
            cpu.append(psutil.cpu_percent(interval=None))
            result = subprocess.run(['nvidia-smi', '--query-gpu=utilization.gpu',
                                     '--format=csv,noheader,nounits'], capture_output=True, text=True,encoding='utf-8',errors='replace', timeout=5)
            if result.returncode == 0:
                gpu.append(float(result.stdout.splitlines()[0].strip()))
        except (psutil.NoSuchProcess, psutil.AccessDenied, subprocess.TimeoutExpired, OSError, ValueError):
            pass
        time.sleep(1)
    stderr = process.stderr.read().decode('utf-8', 'replace')
    wall = time.perf_counter()-start
    if process.returncode:
        raise RuntimeError(stderr[-3000:])
    report = json.loads((project/'reports'/f'render-{fmt}-production.json').read_text(encoding='utf-8'))
    return {'wallSeconds': round(wall, 3), 'peakProcessTreeRssBytes': peak_rss,
            'systemCpuPercentMean': round(sum(cpu)/len(cpu), 2) if cpu else None,
            'systemGpuPercentMean': round(sum(gpu)/len(gpu), 2) if gpu else None,
            'samples': len(cpu), 'render': report}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', required=True, help='New benchmark directory; never overwrites')
    parser.add_argument('--long-timeline', required=True)
    parser.add_argument('--short-timeline', required=True)
    parser.add_argument('--seconds', type=float, default=5)
    args = parser.parse_args()
    root = Path(args.out).resolve()
    root.mkdir(parents=True, exist_ok=False)
    results = {}
    for fmt, source in [('long-form', args.long_timeline), ('short-form', args.short_timeline)]:
        results[fmt] = {}
        for codec in ('libx264', 'h264_nvenc'):
            project = root/fmt/codec
            (project/'production').mkdir(parents=True)
            timeline = 'timeline.long.json' if fmt == 'long-form' else 'timeline.short.json'
            (project/'production'/timeline).write_bytes(Path(source).read_bytes())
            results[fmt][codec] = run_one(project, fmt, codec, args.seconds)
        a = results[fmt]['libx264']['render']['silentVideo']
        b = results[fmt]['h264_nvenc']['render']['silentVideo']
        comparison = subprocess.run(['ffmpeg', '-hide_banner', '-i', a, '-i', b,
                                     '-lavfi', 'ssim', '-f', 'null', '-'],
                                    capture_output=True, text=True,encoding='utf-8',errors='replace')
        match = re.search(r'All:([0-9.]+)', comparison.stderr)
        results[fmt]['ssimBetweenEncoders'] = float(match.group(1)) if match else None
    report = {'secondsPerRun': args.seconds, 'results': results,
              'notes': ['System CPU/GPU samples include unrelated processes.',
                        'Peak RSS sums the sampled process tree; short-lived processes may be missed.',
                        'Pipe encoding overlaps rendering; encoderDrainSeconds is not total encoding time.',
                        'CRF 20 and CQ 20 are not equivalent quality targets. SSIM compares encoders to each other, not to a lossless source.',
                        'Runs are silent rendering benchmarks, not final-video QA.']}
    out = root/'benchmark-report.json'
    out.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(out)


if __name__ == '__main__':
    main()
