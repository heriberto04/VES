"""Collect transition samples for human review; this does not certify smoothness."""
import argparse
import io
import json
from pathlib import Path
import subprocess
from PIL import Image, ImageDraw

ap=argparse.ArgumentParser()
ap.add_argument('--project',required=True)
ap.add_argument('--format',choices=['long-form','short-form'],required=True)
ap.add_argument('--output',required=True,help='New directory')
args=ap.parse_args()
project=Path(args.project).resolve()
tag='short' if args.format=='short-form' else 'long'
timeline=json.loads((project/'production'/f'timeline.{tag}.json').read_text(encoding='utf8'))
from publish_metadata import final_video_path
video=final_video_path(project,args.format)
out=Path(args.output)
out.mkdir(parents=True,exist_ok=False)
scenes=timeline['scenes']
fps=timeline['fps']
size=(216,384) if args.format=='short-form' else (384,216)
offsets=(-1/30,0,.2,.45,.6)
sheet=Image.new('RGB',(size[0]*len(offsets),(size[1]+25)*max(1,len(scenes)-1)),'#101925')
draw=ImageDraw.Draw(sheet)
samples=[]
elapsed=float(scenes[0]['durationSec']) if scenes else 0
for row,scene in enumerate(scenes[1:]):
    first_frame=round(elapsed*fps)
    for column,offset in enumerate(offsets):
        frame=max(0,first_frame+round(offset*fps))
        # Seek just before the target PTS so rounding cannot request the next frame.
        seek=max(0,(frame-.25)/fps)
        data=subprocess.run(['ffmpeg','-v','error','-ss',f'{seek:.6f}','-i',str(video),
                             '-frames:v','1','-f','image2pipe','-vcodec','mjpeg','-q:v','3','-'],
                            capture_output=True,check=True).stdout
        image=Image.open(io.BytesIO(data)).convert('RGB')
        image.thumbnail(size,Image.Resampling.LANCZOS)
        x=column*size[0];y=row*(size[1]+25)
        sheet.paste(image,(x,y+25))
        draw.text((x+3,y+4),f'{scene["id"]} {offset:+.2f}s',fill='white')
        samples.append({'scene':scene['id'],'offset':offset,'time':frame/fps,'frame':frame})
    elapsed+=float(scene['durationSec'])
sheet.save(out/'contact-sheet.jpg',quality=88)
(out/'samples.json').write_text(json.dumps(samples,indent=2),encoding='utf8')
print(json.dumps({'samples':len(samples),'status':'requires motion review'}))
