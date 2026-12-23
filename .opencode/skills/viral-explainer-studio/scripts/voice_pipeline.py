import argparse, subprocess, sys, os
p=argparse.ArgumentParser()
p.add_argument('--project', required=True)
p.add_argument('--text-file', default=None)
p.add_argument('--text', default=None)
p.add_argument('--max-chars', type=int, default=900)
p.add_argument('--language', default=None, help='Narration language: es or en (default: script.json language, else en)')
p.add_argument('--voice-name', default=None, help='Explicit VoiceStudio profile name for single-voice narration')
p.add_argument('--segment-lines', action='store_true')
p.add_argument('--allow-voice-language-mismatch', action='store_true',
               help='Only after explicit user confirmation in chat')
a=p.parse_args()
cmd=[sys.executable, os.path.join(os.path.dirname(__file__),'generate_narration.py'),'--project',a.project,'--max-chars',str(a.max_chars)]
if a.text_file: cmd += ['--text-file',a.text_file]
if a.text: cmd += ['--text',a.text]
if a.language: cmd += ['--language',a.language]
if a.voice_name: cmd += ['--voice-name',a.voice_name]
if a.segment_lines: cmd += ['--segment-lines']
if a.allow_voice_language_mismatch: cmd += ['--allow-voice-language-mismatch']
raise SystemExit(subprocess.call(cmd))
