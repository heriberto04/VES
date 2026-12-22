"""Create a review-required storyboard from an existing spoken script."""
import argparse
import json
from pathlib import Path
import re

from visual_director import plan_scene
from visual_styles import apply_selection, load_selection
from scene_selection import apply_plate, apply_supported_energy, select_plate


def chunks(text, max_words):
    words = str(text or '').split()
    start = 0
    while start < len(words):
        end = min(len(words), start+max_words)
        if end < len(words):
            endings = [i for i in range(start+1, end+1)
                       if re.search(r'[.!?]["\']?$', words[i-1])]
            if endings:
                end = endings[-1]
        yield ' '.join(words[start:end])
        start = end


def build(script, project_name, fmt, max_words, allow_llm, selection=None):
    if fmt == 'short-form' and script.get('format') != 'short-form':
        raise ValueError('Shorts require a separately adapted script explicitly marked short-form')
    if script.get('format') and script['format'] != fmt:
        raise ValueError('Script format does not match the requested output')
    if max_words < 1:
        raise ValueError('max-words must be positive')
    units=script.get('scenes') or script.get('sections') or []
    units=[unit for unit in units if isinstance(unit,dict) and str(unit.get('narration') or '').strip()]
    master=str(script.get('narration') or '').strip()
    if units and master and ' '.join(str(u['narration']) for u in units).split() != master.split():
        raise ValueError('Scene or section wording does not match the script narration')
    if not units:
        if not master:
            raise ValueError('Script has no narration')
        units=[{'id':'script','narration':master}]
    scenes=[]
    style = (selection or {}).get('primary', '')
    for unit in units:
        for text in chunks(unit['narration'],max_words):
            headline=re.split(r'(?<=[.!?])\s+', text, maxsplit=1)[0]
            scene={'id':f"scene-{len(scenes)+1:03d}",'sectionId':str(unit.get('id') or ''),
                   'narration':text,'durationSec':round(len(text.split())/2.5,3),
                   'heading':headline,
                   'purpose':'Automatic fallback; editorial review required.',
                   'visualDescription':'Automatic fallback; editorial review required.',
                   'visualElements':[], 'onScreenText':[headline],
                   'composition':{'layout':'vertical' if fmt=='short-form' else 'horizontal'},
                   'animation':{'entry':'fade-up','emphasis':'subject'},
                   'needsEditorialReview':True}
            label=str(unit.get('heading') or headline).strip()
            if len(label)>54:
                label=' '.join(label.split()[:7])
            if style.startswith('lemo:'):
                from lemo_direction import compose
                compose(scene,unit,script,style)
            elif style and 'artwork' in unit:
                visual=unit.get('visualBrief')
                from scene_briefs import validate_brief
                brief=validate_brief(visual)
                scene.update(title=label,graphic='vector-scene',artwork=unit['artwork'],
                             purpose=brief['beat'],visualDescription=brief['action'],
                             visualElements=[brief['foreground']],onScreenText=[label],visualBrief=brief,
                             visualContext={'scriptEvidence':text,'setting':brief['setting'],
                                            'subject':brief['foreground'],'action':brief['action'],
                                            'background':brief['background']})
                scene['composition'].update(engine='editorial-v1',visualMode='full-bleed')
            else:
                plate=select_plate(text)
                if plate:
                    apply_plate(scene,plate,label)
                else:
                    apply_supported_energy(scene,label)
            plan=plan_scene(scene,allow_llm=allow_llm)
            scene.update({'type':plan['sceneType'],'directorPlan':plan,'mood':plan.get('mood'),
                          'stylePreset':plan.get('stylePreset'),'camera':plan.get('camera') or {'type':'drift'},
                          'transition':plan.get('transition') or 'fade'})
            scenes.append(scene)
    return {'projectName':project_name,'format':fmt,'style':script.get('style') or {},'scenes':scenes}


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--project',required=True)
    parser.add_argument('--format',required=True,choices=['long-form','short-form'])
    parser.add_argument('--script',default=None)
    parser.add_argument('--output',default=None)
    parser.add_argument('--max-words',type=int,default=None)
    parser.add_argument('--director',choices=['deterministic','auto'],default='deterministic')
    parser.add_argument('--require-supported',action='store_true',
                        help='Stop before writing if a narration beat has no supported automatic illustration')
    args=parser.parse_args()
    project=Path(args.project).resolve()
    script_path=Path(args.script) if args.script else project/'writing'/'script.json'
    script=json.loads(script_path.read_text(encoding='utf-8-sig'))
    selection=load_selection(project)
    word_limit = 23 if (selection or {}).get('primary','').startswith('lemo:') else (30 if args.format=='short-form' else 45)
    try:
        result=build(script,project.name,args.format,args.max_words or word_limit,args.director=='auto',selection)
    except ValueError as exc:
        raise SystemExit(str(exc)) from exc
    if args.require_supported:
        missing=[scene for scene in result['scenes'] if 'visualContext' not in scene]
        if missing:
            beats='\n'.join(f"{scene['id']}: {scene['narration']}" for scene in missing[:8])
            raise SystemExit(f"No matching automatic illustration for {len(missing)} beat(s):\n{beats}")
    for scene in result['scenes']:
        apply_selection(scene,selection)
    output=Path(args.output) if args.output else project/'direction'/('storyboard.short.json' if args.format=='short-form' else 'storyboard.long.json')
    output.parent.mkdir(parents=True,exist_ok=True)
    with output.open('x',encoding='utf-8') as f:
        json.dump(result,f,ensure_ascii=False,indent=2)
    print(output)


if __name__ == '__main__':
    main()
