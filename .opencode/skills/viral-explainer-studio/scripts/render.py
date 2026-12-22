import argparse, subprocess, sys, os
# wrapper for consistent CLI
p=argparse.ArgumentParser()
p.add_argument('--project', required=True)
p.add_argument('--format', required=True, choices=['long-form','short-form'])
p.add_argument('--quality', default='preview', choices=['preview','production'])
p.add_argument('--scene', default=None)
p.add_argument('--max-seconds', type=float, default=None)
p.add_argument('--browser-executable', default=None)
p.add_argument('--capture', choices=['pipe','png'], default='pipe')
p.add_argument('--encoder', choices=['auto','libx264','h264_nvenc'], default='auto')
p.add_argument('--jpeg-quality', type=int, default=92)
p.add_argument('--keep-frames', action='store_true')
p.add_argument('--save-jpeg-stream', default=None)
p.add_argument('--burn-subtitles', action='store_true')
a=p.parse_args()
cmd=[sys.executable, os.path.join(os.path.dirname(__file__),'render_video.py'), '--project',a.project,'--format',a.format,'--quality',a.quality]
if a.scene: cmd += ['--scene',a.scene]
if a.max_seconds: cmd += ['--max-seconds', str(a.max_seconds)]
if a.browser_executable: cmd += ['--browser-executable', a.browser_executable]
cmd += ['--capture',a.capture,'--encoder',a.encoder,'--jpeg-quality',str(a.jpeg_quality)]
if a.keep_frames: cmd += ['--keep-frames']
if a.save_jpeg_stream: cmd += ['--save-jpeg-stream',a.save_jpeg_stream]
if a.burn_subtitles: cmd += ['--burn-subtitles']
raise SystemExit(subprocess.call(cmd))
