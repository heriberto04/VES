#!/usr/bin/env python3
import argparse, json, os, urllib.request, urllib.parse, ipaddress, re
from pathlib import Path
from pacing import fallback_scene_type

# Local-only optional LLM planning. Default: deterministic fallback.

def deterministic_plan(scene):
    brief=scene.get('visualBrief') if isinstance(scene.get('visualBrief'),dict) else {}
    text = ' '.join([str(scene.get('purpose','')), str(scene.get('narration','')), str(scene.get('visualDescription','')), str(scene.get('heading','')), ' '.join(scene.get('visualElements',[]) or []),
                     ' '.join(str(brief.get(k) or '') for k in ('beat','setting','foreground','midground','background','action','motion'))]).lower()
    def has(terms):
        return any(re.search(r'(?<!\w)' + re.escape(term) + r'(?!\w)', text) for term in terms)
    t = 'diagram'
    if scene.get('type')=='editorial' and scene.get('graphic'):
        t = 'editorial'
    elif scene.get('left') and scene.get('right') or has(['compare','versus','with vs without']):
        t = 'comparison'
    elif scene.get('data') or has(['chart','percent','statistics','graph']):
        t = 'chart'
    elif has(['timeline','history','year','decade','over time']):
        t = 'timeline'
    elif has(['map','country','region','city','world','globe']):
        t = 'map'
    elif fallback_scene_type(text) != 'kinetic':
        t = fallback_scene_type(text)
    elif has(['cause','effect','because','leads to','process','step','loop']):
        t = 'cause-effect'
    elif has(['quote','said']):
        t = 'quote'
    elif has(['character','person','teacher','student','people']):
        t = 'character'
    elif has(['hook','title','intro','outro','conclusion','reveal']):
        t = 'title'
    mood = 'neutral'
    if any(k in text for k in ['warning','risk','danger','lost','problem','collapse']):
        mood = 'tense'
    if any(k in text for k in ['discover','breakthrough','hope','future','solution','success']):
        mood = 'hopeful'
    camera_map = {'chart':'slow-push','timeline':'pan-right','map':'drift','comparison':'locked','cause-effect':'pan-right','quote':'slow-push','character':'slow-push','title':'slow-push','orbit':'slow-push'}
    transition_map = {'chart':'slide','timeline':'wipe','map':'fade','comparison':'slide','cause-effect':'slide','quote':'fade','character':'fade','title':'fade'}
    style_map = {'map':'geographic-storytelling','chart':'data-visualization','timeline':'modern-infographic','character':'character-explanation','quote':'kinetic-typography','title':'cinematic-documentary','orbit':'cinematic-documentary'}
    words=len(str(scene.get('narration') or '').split())
    try:
        duration=float(scene.get('durationSec') or 0)
    except (TypeError, ValueError):
        duration=0
    rate=words*60/duration if duration>0 and words else 150
    pace='fast' if rate>165 else 'slow' if rate<110 else 'moderate'
    motion_rate={'fast':1.15,'moderate':1.0,'slow':0.85}[pace]
    objects=[str(item) for item in (scene.get('visualElements') or []) if isinstance(item,str) and item.strip()][:6]
    if not objects:
        terms=['satellite','earth','sun','atmosphere','drag','orbit','gravity','fuel','thruster','reentry']
        objects=[term for term in terms if re.search(r'\b'+term+r's?\b',text)][:6]
    plate=scene.get('illustration')
    if plate:
        objects=[obj.get('label') or obj['asset'] for obj in plate['objects']]
    result = {
        'sceneType': t,
        'mood': mood,
        'camera': {'type': camera_map.get(t, 'drift')},
        'transition': transition_map.get(t, 'match'),
        'stylePreset': style_map.get(t, 'cinematic-documentary'),
        'visualMetaphor': brief.get('action') or scene.get('visualDescription') or scene.get('purpose') or 'clear visual metaphor',
        'importantObjects': objects,
        'pacing': {'pace':pace,'estimatedWordsPerMinute':round(rate,1)},
        'animation': {'entry':'fade-up','emphasis':'subject','motionRate':motion_rate},
        'direction': {
            'narration': scene.get('narration',''),
            'concept': brief.get('beat') or scene.get('purpose') or scene.get('narration',''),
            'setting': brief.get('setting') or (scene.get('visualContext') or {}).get('setting'),
            'subject': (scene.get('visualContext') or {}).get('subject') or (objects[0] if objects else None),
            'supportingObjects': objects,
            'composition': {key: brief.get(key) for key in ('portrait','landscape')},
            'action': brief.get('action'),
            'motion': brief.get('motion'),
            'timing': {'durationSec': duration, 'source': 'scene-duration'},
            'subtitlePlacement': 'orientation-specific protected caption region',
            'hierarchy': [key for key in ('foreground','midground','background') if brief.get(key)],
            'visualStyle': scene.get('visualStyle'),
        },
        'source': 'deterministic'
    }
    if plate:
        result['direction']['illustration'] = {
            'environment':plate['setting'], 'secondaryEnvironment':plate.get('secondary'),
            'view':plate['view'], 'titleSide': 'right' if plate.get('side')=='left' else 'left',
            'actors':[{'id':o['id'], 'asset':o['asset'], 'role':o.get('label'),
                       'landscape':o['at'], 'portrait':o.get('portrait',o['at']),
                       'scale':o['size'], 'motionCue':o['action']} for o in plate['objects']],
            'connections':plate.get('connections',[]), 'connectionState':plate.get('signal'),
        }
    return result

def local_llm_plan(scene, url, model, timeout=20):
    parsed = urllib.parse.urlsplit(url)
    try:
        loopback = ipaddress.ip_address(parsed.hostname or '').is_loopback
    except ValueError:
        loopback = (parsed.hostname or '').lower() == 'localhost'
    if parsed.scheme not in ('http', 'https') or not loopback or parsed.username or parsed.password:
        raise ValueError('Local LLM URL must use a loopback host')
    prompt = {'task':'Plan explainer scene visuals using the authored beat, setting, objects and motion. Describe the visible cause and result. Preserve illustration geometry and factual constraints. Return JSON only.','required_keys':['sceneType','mood','camera','transition','stylePreset','visualMetaphor'],'scene':{k: scene.get(k) for k in ['id','heading','purpose','narration','visualDescription','visualContext','visualBrief','visualElements','onScreenText','data','timeline','points','illustration'] if k in scene}}
    body = json.dumps({'model': model, 'temperature': 0.2, 'messages': [{'role':'system','content':'You are a local visual director. Output strict JSON object only.'},{'role':'user','content':json.dumps(prompt, ensure_ascii=False)}]}).encode('utf-8')
    req = urllib.request.Request(url, data=body, headers={'Content-Type':'application/json'})
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None
    with urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect).open(req, timeout=timeout) as resp:
        raw = resp.read().decode('utf-8', errors='ignore')
    data = json.loads(raw)
    content = data['choices'][0]['message']['content']
    start = content.find('{'); end = content.rfind('}')
    plan = json.loads(content[start:end+1])
    if not isinstance(plan, dict) or plan.get('sceneType') not in {
        'title','reveal','diagram','chart','timeline','comparison','quote',
        'cause-effect','map','kinetic','character','scene','orbit','drag','solar-activity','reentry',
        'space','tracking','reboost','editorial'
    }:
        raise ValueError('Local LLM returned an invalid scene type')
    if not isinstance(plan.get('camera'), dict) or not isinstance(plan['camera'].get('type'), str):
        raise ValueError('Local LLM returned an invalid camera')
    if not all(isinstance(plan.get(k), str) for k in ('mood','transition','stylePreset','visualMetaphor')):
        raise ValueError('Local LLM returned an incomplete plan')
    plan['source'] = 'local-llm'
    return plan

def plan_scene(scene, allow_llm=True):
    url = os.environ.get('VES_LOCAL_LLM_URL')
    model = os.environ.get('VES_LOCAL_LLM_MODEL')
    if allow_llm and url and model:
        try:
            deterministic=deterministic_plan(scene)
            proposed=local_llm_plan(scene, url, model)
            return {**deterministic, **proposed, 'direction':deterministic['direction']}
        except Exception as e:
            d = deterministic_plan(scene)
            d['llmFallbackReason'] = str(e)[:300]
            return d
    return deterministic_plan(scene)

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--project', required=True)
    ap.add_argument('--format', choices=['long-form','short-form'], required=True)
    ap.add_argument('--no-llm', action='store_true')
    args = ap.parse_args()
    proj = Path(args.project)
    timeline_path = proj / 'production' / ('timeline.long.json' if args.format=='long-form' else 'timeline.short.json')
    tl = json.load(open(timeline_path, 'r', encoding='utf-8-sig'))
    for sc in tl.get('scenes', []):
        plan = plan_scene(sc, allow_llm=not args.no_llm)
        sc['directorPlan'] = plan
        sc.setdefault('camera', {})
        sc['camera'].setdefault('type', ((plan.get('camera') or {}).get('type') or 'drift'))
        sc.setdefault('transition', plan.get('transition') or 'fade')
        sc.setdefault('stylePreset', plan.get('stylePreset'))
        sc.setdefault('mood', plan.get('mood'))
    out = proj / 'production' / f'director-plan.{args.format}.json'
    json.dump({'format': args.format, 'project': proj.name, 'scenes': [{'id': s.get('id'), 'directorPlan': s.get('directorPlan')} for s in tl.get('scenes', [])]}, open(out, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
    json.dump(tl, open(timeline_path, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
    print(str(out))
