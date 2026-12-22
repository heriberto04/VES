"""Make audible cue clips for human review without asserting timing accuracy."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

ap=argparse.ArgumentParser()
ap.add_argument('--diagnostics',required=True)
ap.add_argument('--output',required=True,help='New directory only')
ap.add_argument('--all',action='store_true',help='Include unflagged cues too')
args=ap.parse_args()
data=json.loads(Path(args.diagnostics).read_text(encoding='utf-8-sig'))
audio=Path(data['audio'])
digest=hashlib.sha256()
with audio.open('rb') as f:
    for chunk in iter(lambda:f.read(1024*1024),b''): digest.update(chunk)
if digest.hexdigest()!=data.get('audioSha256'):
    raise SystemExit('Audio does not match diagnostics')
out=Path(args.output)
out.mkdir(parents=True,exist_ok=False)
rows=['# Subtitle listening review','',
      'UNREVIEWED. Each WAV includes 0.25 seconds of context where available.',
      'Listen for wording, cue boundaries and missed pauses. Do not mark a pass',
      'based solely on waveform levels or agreement between recognizers.','']
included=0
for index,cue in enumerate(data['cues'],1):
    if not args.all and not cue.get('reviewFlags'):
        continue
    included+=1
    start=max(0,float(cue['startSec'])-.25)
    end=min(float(data['durationSec']),float(cue['endSec'])+.25)
    name=f'cue-{index:03d}.wav'
    cmd=['ffmpeg','-v','error','-ss',f'{start:.6f}','-i',str(audio),'-t',f'{end-start:.6f}',
         '-c:a','pcm_s16le','-n',str(out/name)]
    subprocess.run(cmd,check=True)
    rows += [f'## Cue {index}: NOT REVIEWED',
             f'- Audio clip: `{name}` ({start:.3f}–{end:.3f}s of master)',
             f'- Subtitle: {cue["text"]}',
             f'- Cue bounds: {cue["startSec"]:.3f}–{cue["endSec"]:.3f}s',
             f'- Flags: {", ".join(cue.get("reviewFlags") or ["none"])}','']
(out/'review.md').write_text('\n'.join(rows),encoding='utf-8')
print(json.dumps({'output':str(out.resolve()),'clips':included,'status':'not-reviewed'}))
