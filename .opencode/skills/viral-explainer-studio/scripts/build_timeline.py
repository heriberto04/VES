import json, os, argparse, re, math, datetime
from pathlib import Path
from illustration_similarity import plate_signature
from visual_styles import apply_selection, load_selection

TYPE_ALIAS = {
    'title':'drawTitle','hook':'drawTitle','intro':'drawTitle','outro':'drawTitle','cta':'drawTitle','reveal':'drawReveal','conclusion':'drawReveal',
    'diagram':'drawDiagram','explainer':'drawDiagram','process':'drawCauseEffect','cause-effect':'drawCauseEffect','cause_effect':'drawCauseEffect','flow':'drawCauseEffect',
    'chart':'drawChart','data':'drawChart','stats':'drawChart','graph':'drawChart',
    'timeline':'drawTimeline','history':'drawTimeline',
    'comparison':'drawComparison','compare':'drawComparison','before-after':'drawComparison','versus':'drawComparison',
    'quote':'drawQuote','map':'drawMap','geography':'drawMap','location':'drawMap',
    'kinetic':'drawKinetic','kinetic-text':'drawKinetic','text':'drawKinetic',
    'character':'drawCharacter','story':'drawCharacter','persona':'drawCharacter',
    'scene':'drawScene','generic':'drawScene','orbit':'drawOrbit',
    'drag':'drawDrag','solar-activity':'drawSolarActivity','reentry':'drawReentry',
    'space':'drawSpace','tracking':'drawTracking','reboost':'drawReboost',
    'editorial':'drawEditorial'
}

def infer_type(scene):
    explicit = str(((scene.get('visual') or {}).get('type')) or scene.get('type') or scene.get('layout') or '').lower().strip()
    if explicit in TYPE_ALIAS: return explicit
    text = ' '.join([
        str(scene.get('heading','')), str(scene.get('title','')), str(scene.get('purpose','')), str(scene.get('visualDescription','')),
        ' '.join(scene.get('visualElements',[]) or []), ' '.join(scene.get('onScreenText',[]) or []), str(scene.get('narration',''))
    ]).lower()
    if scene.get('timeline') or re.search(r'timeline|history|\byear\b|decade|era|over time', text): return 'timeline'
    if (scene.get('left') and scene.get('right')) or re.search(r'compare|versus|\bvs\b|before|after|with vs without', text): return 'comparison'
    if scene.get('data') or re.search(r'chart|graph|stat|percent|percentage|number|rate|\bdata\b', text): return 'chart'
    if scene.get('quote') or ('"' in str(scene.get('narration','')) and 'quote' in text): return 'quote'
    if scene.get('points') or re.search(r'map|country|world|city|region|globe|where', text): return 'map'
    if re.search(r'cause|effect|because|leads to|therefore|process|step|feedback|loop', text): return 'cause-effect'
    if re.search(r'character|person|people|speaker|narrator|teacher|astronaut|student', text): return 'character'
    if re.search(r'title|hook|intro|outro|conclusion|cta|reveal', text): return 'title'
    if re.search(r'kinetic|big text|headline', text): return 'kinetic'
    return 'diagram'

def default_camera(t):
    return {'title':'slow-push','diagram':'drift','chart':'slow-push','timeline':'pan-right','comparison':'locked','quote':'slow-push','cause-effect':'pan-right','map':'slow-push','kinetic':'zoom-in','character':'slow-push','reveal':'pull-back','scene':'drift'}.get(t,'drift')

def default_transition(t):
    return {'title':'fade','diagram':'match','chart':'slide','timeline':'wipe','comparison':'slide','quote':'fade','cause-effect':'slide','map':'fade','kinetic':'cut','character':'fade','reveal':'zoom','scene':'fade'}.get(t,'fade')

parser=argparse.ArgumentParser()
parser.add_argument('--project', required=True)
parser.add_argument('--format', choices=['long-form','short-form'], required=True)
parser.add_argument('--script', default=None)
parser.add_argument('--storyboard', default=None)
parser.add_argument('--director', choices=['off','deterministic','auto','local-llm'], default='deterministic', help='Optional visual director planning. local-llm uses local endpoint only when configured; auto tries local-llm then deterministic.')
parser.add_argument('--alignment-json', default=None, help='Optional local word-timing estimate matching the storyboard narration')
parser.add_argument('--max-scene-seconds', type=float, default=None, help='Split long aligned scenes into review-required visual fallbacks')
parser.add_argument('--output', default=None, help='Optional timeline output path')
parser.add_argument('--overwrite', action='store_true', help='Explicitly replace an existing timeline')
args=parser.parse_args()
proj=os.path.abspath(args.project)
script_path=args.script or os.path.join(proj,'writing','script.json')
story_path=args.storyboard or os.path.join(proj,'direction',f'storyboard.{ "long" if args.format=="long-form" else "short" }.json')
if not os.path.exists(story_path):
    story_path=os.path.join(proj,'direction','storyboard.json')
if not os.path.exists(story_path): raise SystemExit('No storyboard found: '+story_path)
story=json.load(open(story_path,'r',encoding='utf-8-sig'))
scenes=story.get('scenes',[])
selection=load_selection(Path(proj))
# narration durations from manifest
manifest_path=os.path.join(proj,'production','narration','narration-manifest.json')
seg_durs=[]
master_audio_dur=None
if os.path.exists(manifest_path):
    man=json.load(open(manifest_path,'r',encoding='utf-8-sig'))
    seg_durs=[float(s.get('durationSec',0) or 0) for s in man.get('segments',[]) if s.get('status')=='ok']
    master_audio_dur=float((man.get('master') or {}).get('durationSec') or 0) or None
    total_audio=master_audio_dur or sum(seg_durs)
else:
    # fallback proportional
    script=json.load(open(script_path,'r',encoding='utf-8-sig')) if os.path.exists(script_path) else {'sections':[]}
    sec_map={s['id']:s for s in script.get('sections',[]) if isinstance(s,dict)}
    total_words=sum(len((sc.get('narration') or (sec_map.get(sc.get('sectionId',sc.get('id')),{}) or {})
                         .get('narration','')).split()) for sc in scenes) or 1
    # rough 150 wpm = 2.5 wps
    total_audio=max(20.0, total_words/2.5)
    seg_durs=[]
if args.max_scene_seconds is not None:
    if not args.alignment_json or not master_audio_dur:
        raise SystemExit('--max-scene-seconds requires alignment and measured master narration')
    from pacing import split_long_scenes
    split_alignment=json.load(open(args.alignment_json,encoding='utf-8-sig'))
    try:
        scenes=split_long_scenes(scenes,split_alignment.get('words') or [],master_audio_dur,args.max_scene_seconds)
    except ValueError as exc:
        raise SystemExit(str(exc))
# match durations to scenes
# Use manifest segment durations only when they align 1:1 with storyboard scenes.
def normalize_text(text):
    return ' '.join(str(text or '').split())

# Equal counts alone do not establish that a narration chunk belongs to a scene.
use_manifest_durs = (len(seg_durs) == len(scenes) and len(seg_durs) > 0
    and len(man.get('segments', [])) == len(seg_durs)
    and all(normalize_text(sc.get('narration')) and
            normalize_text(sc.get('narration')) == normalize_text(seg.get('text'))
            for sc, seg in zip(scenes, man.get('segments', []))))
use_master_proportional = (not use_manifest_durs) and bool(master_audio_dur and master_audio_dur > 0)
alignment_bounds = None
if args.alignment_json:
    alignment=json.load(open(args.alignment_json,encoding='utf-8-sig'))
    from alignment_validation import verify_alignment_audio
    try:
        verify_alignment_audio(alignment,proj)
    except ValueError as exc:
        raise SystemExit(str(exc))
    words=alignment.get('words') or []
    expected=' '.join(str(sc.get('narration') or '') for sc in scenes).split()
    if not expected or [w.get('text') for w in words] != expected or not master_audio_dur:
        raise SystemExit('Alignment does not exactly match storyboard narration or measured master duration')
    starts=[]; index=0
    for sc in scenes:
        count=len(str(sc.get('narration') or '').split())
        if not count: raise SystemExit('Aligned scenes must have narration')
        starts.append(float(words[index]['startSec']))
        index+=count
    alignment_bounds=[0.0]+starts[1:]+[master_audio_dur]
    if any(b<=a for a,b in zip(alignment_bounds,alignment_bounds[1:])):
        raise SystemExit('Alignment has invalid scene boundaries')
out_scenes=[]; t=0.0
director_meta={'mode':args.director,'used':'off'}
vd=None
if args.director != 'off':
    try:
        import visual_director as vd  # local script in same folder
    except Exception:
        vd=None

# proportional weights by narration words when using master audio duration
weights=[]
if use_master_proportional:
    for sc in scenes:
        txt=(sc.get('narration') or '')
        if not str(txt).strip():
            txt=' '.join(sc.get('onScreenText',[]) or []) + ' ' + str(sc.get('heading') or sc.get('purpose') or '')
        w=len([w for w in re.split(r'\s+', str(txt).strip()) if w])
        weights.append(max(1,w))
    wsum=sum(weights) or len(scenes)

for i,sc in enumerate(scenes):
    if alignment_bounds:
        dur=alignment_bounds[i+1]-alignment_bounds[i]
    elif use_manifest_durs and i < len(seg_durs) and seg_durs[i]>0:
        dur = float(seg_durs[i])
        if i < len(seg_durs)-1 and master_audio_dur:
            dur += max(0.0, (master_audio_dur-sum(seg_durs))/max(1,len(seg_durs)-1))
    elif use_master_proportional:
        dur = float(master_audio_dur) * (weights[i]/wsum)
    else:
        dur = float(sc.get('durationSec', max(4, min(12, len((sc.get('narration') or '').split())/2.5))))
    sc2=dict(sc)
    apply_selection(sc2,selection)
    sc2['durationSec']=round(dur,3)
    sc2['startSec']=round(t,3)
    scene_type = infer_type(sc2)
    explicit_type = ((sc2.get('visual') or {}).get('type') or sc2.get('type') or sc2.get('layout'))
    sc2['visual']=sc2.get('visual') or {}
    if vd and args.director != 'off':
        allow_llm = args.director in ('auto','local-llm')
        plan = vd.plan_scene(sc2, allow_llm=allow_llm)
        plan.setdefault('continuity',{'previousSceneId':out_scenes[-1]['id'] if out_scenes else None,
                                      'nextSceneId':scenes[i+1].get('id') if i+1<len(scenes) else None,
                                      'palette':'project'})
        if sc2.get('illustration') and out_scenes and out_scenes[-1].get('illustration'):
            current=plate_signature(sc2['illustration'])
            previous=plate_signature(out_scenes[-1]['illustration'])
            plan['continuity']['illustrationChanges']=[key for key in current if current[key]!=previous[key]]
        sc2['directorPlan']=plan
        # apply plan as defaults only (preserve explicit scene choices)
        scene_type = str(plan.get('sceneType') or scene_type)
        if explicit_type:
            scene_type = infer_type(sc2)
        sc2.setdefault('mood', plan.get('mood'))
        sc2.setdefault('stylePreset', plan.get('stylePreset'))
        if not sc2.get('visualElements') and plan.get('importantObjects'):
            sc2['visualElements']=plan['importantObjects']
        cam=sc2.get('camera') or {}
        if not (cam.get('type') or cam.get('move')):
            cam={**cam,'type':((plan.get('camera') or {}).get('type') or default_camera(scene_type))}
        sc2['camera']=cam
        if not sc2.get('transition'):
            sc2['transition']=plan.get('transition') or default_transition(scene_type)
        director_meta['used']=plan.get('source','deterministic')
        director_meta['llmFallbackReason']=plan.get('llmFallbackReason')
    else:
        cam=sc2.get('camera') or {}
        if not (cam.get('type') or cam.get('move')):
            cam={**cam,'type':default_camera(scene_type)}
        sc2['camera']=cam
        sc2.setdefault('transition', default_transition(scene_type))
    sc2['type'] = sc2.get('type') or scene_type
    sc2['visual'].setdefault('type', scene_type)
    sc2['visual'].setdefault('layout', 'vertical' if args.format=='short-form' else 'horizontal')
    anim=sc2.get('animation') or {}
    for key,value in (sc2.get('directorPlan',{}).get('animation') or {}).items():
        anim.setdefault(key,value)
    anim.setdefault('entry','fade-up')
    anim.setdefault('emphasis','subject')
    sc2['animation']=anim
    # ensure on-screen text exists
    if not sc2.get('onScreenText'):
        candidates=[sc2.get('heading'), sc2.get('title')]
        sc2['onScreenText']=list(dict.fromkeys(c for c in candidates if c))[:2]
    sc2['scenePlan']={
        'renderer': ('drawEditorial' if (sc2.get('composition') or {}).get('engine')=='editorial-v1' else TYPE_ALIAS.get(str(sc2.get('visual',{}).get('type') or sc2.get('type') or scene_type).lower(), 'drawDiagram')),
        'sceneType': scene_type,
        'format': args.format,
        'deterministic': True,
        'timingSource': ('local-word-alignment-estimate' if alignment_bounds else ('narration-manifest-segment' if (use_manifest_durs and i < len(seg_durs) and seg_durs[i]>0) else ('narration-master-proportional' if use_master_proportional else 'estimated'))),
        'director': sc2.get('directorPlan',{}).get('source','off')
    }
    out_scenes.append(sc2); t+=dur
timeline={'projectName': os.path.basename(proj), 'format': args.format, 'fps':30, 'width':1080 if args.format=='short-form' else 1920, 'height':1920 if args.format=='short-form' else 1080,
 'durationSec': round(sum(s['durationSec'] for s in out_scenes),3), 'style': story.get('style',{}), 'scenes': out_scenes,
 'audio': {'narrationPath': os.path.join(proj,'production','narration','narration-master.wav'), 'musicPath': None, 'sfx': [], 'mix':{'musicGainDb':-18,'duckingDb':-10,'loudnorm':True}},
 'subtitlesPath': os.path.join(proj,'production','subtitles',f'subtitles.{args.format}.srt'),
 'createdAt': datetime.datetime.now().isoformat()}
if args.alignment_json:
    timeline['alignmentPath']=os.path.abspath(args.alignment_json)
out=args.output or os.path.join(proj,'production',f'timeline.{ "long" if args.format=="long-form" else "short" }.json')
try:
    with open(out,'w' if args.overwrite else 'x',encoding='utf-8') as f:
        json.dump(timeline,f,indent=2,ensure_ascii=False)
except FileExistsError:
    raise SystemExit('Refusing to overwrite existing timeline: '+out)
print(out)

