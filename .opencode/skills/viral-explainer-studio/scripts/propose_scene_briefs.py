"""Generate local-model shot brief proposals without modifying source work."""
import argparse
import json
import os
from pathlib import Path
from scene_briefs import make_prompt, request_brief

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--project',required=True)
    ap.add_argument('--format',required=True,choices=['short-form','long-form'])
    ap.add_argument('--output',required=True,help='New proposal JSON file')
    ap.add_argument('--timeout',type=float,default=120)
    args=ap.parse_args()
    url=os.environ.get('VES_LOCAL_LLM_URL')
    model=os.environ.get('VES_LOCAL_LLM_MODEL')
    if not url or not model:
        raise SystemExit('Set VES_LOCAL_LLM_URL and VES_LOCAL_LLM_MODEL for a local loopback model; otherwise author briefs manually')
    output=Path(args.output)
    if output.exists(): raise SystemExit('Refusing to overwrite an existing proposal')
    project=Path(args.project).resolve()
    script=json.loads((project/'writing/script.json').read_text(encoding='utf-8-sig'))
    path=project/'direction'/('storyboard.short.json' if args.format=='short-form' else 'storyboard.long.json')
    if not path.exists(): path=project/'direction/storyboard.json'
    storyboard=json.loads(path.read_text(encoding='utf-8-sig'))
    scenes=storyboard.get('scenes') or []
    if script.get('format')!=args.format or storyboard.get('format')!=args.format:
        raise SystemExit('Script and storyboard must match the requested format')
    if not scenes or not script.get('narration'):
        raise SystemExit('Script narration and storyboard scenes are required')
    if ' '.join(str(s.get('narration') or '') for s in scenes).split()!=str(script['narration']).split():
        raise SystemExit('Storyboard narration must match the full script')
    rows=[]
    for i,scene in enumerate(scenes):
        brief=request_brief(make_prompt(script,scenes,i),url,model,args.timeout)
        rows.append({'sceneId':scene.get('id'),'narration':scene.get('narration'),
                     'visualBrief':brief,'reviewStatus':'needs-editorial-review'})
    output.parent.mkdir(parents=True,exist_ok=True)
    with output.open('x',encoding='utf8') as stream:
        json.dump({'project':project.name,'format':args.format,'source':'local-model-proposal',
                   'status':'needs-editorial-review','scenes':rows},stream,indent=2,ensure_ascii=False)
    print(json.dumps({'output':str(output),'scenes':len(rows),'status':'needs-editorial-review'}))

if __name__=='__main__': main()
