import argparse, subprocess, sys, os
p=argparse.ArgumentParser()
p.add_argument('--project', required=True)
p.add_argument('--text-file', default=None)
p.add_argument('--text', default=None)
p.add_argument('--max-chars', type=int, default=900)
a=p.parse_args()
cmd=[sys.executable, os.path.join(os.path.dirname(__file__),'generate_narration.py'),'--project',a.project,'--max-chars',str(a.max_chars)]
if a.text_file: cmd += ['--text-file',a.text_file]
if a.text: cmd += ['--text',a.text]
raise SystemExit(subprocess.call(cmd))
