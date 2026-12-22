"""Create a new render revision from existing inputs, preserving prior outputs."""
import argparse
import json
from pathlib import Path
import shutil

ap=argparse.ArgumentParser()
ap.add_argument('--source',required=True)
ap.add_argument('--target',required=True)
args=ap.parse_args()
source=Path(args.source).resolve()
target=Path(args.target).resolve()
if target==source or source in target.parents or target in source.parents:
    raise SystemExit('Source and target must be separate project directories')
target.mkdir(parents=True,exist_ok=False)
for name in ('writing','direction','research','production/narration','production/subtitles'):
    path=source/name
    if path.is_dir(): shutil.copytree(path,target/name)
for name in ('timeline.short.json','timeline.long.json','timeline.json'):
    path=source/'production'/name
    if path.is_file():
        (target/'production').mkdir(parents=True,exist_ok=True)
        shutil.copy2(path,target/'production'/name)
def rebase(value):
    if isinstance(value,dict): return {k:rebase(v) for k,v in value.items()}
    if isinstance(value,list): return [rebase(v) for v in value]
    if isinstance(value,str): return value.replace(str(source),str(target))
    return value
for path in target.rglob('*.json'):
    value=rebase(json.loads(path.read_text(encoding='utf-8-sig')))
    if isinstance(value,dict):
        if value.get('project')==source.name: value['project']=target.name
        if value.get('projectName')==source.name: value['projectName']=target.name
    path.write_text(json.dumps(value,indent=2,ensure_ascii=False),encoding='utf8')
print(target)
