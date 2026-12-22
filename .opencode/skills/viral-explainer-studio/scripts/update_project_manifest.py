import json, os, argparse, datetime
from local_settings import voice_name

p=argparse.ArgumentParser()
p.add_argument('--project', required=True)
p.add_argument('--format', default='both')
p.add_argument('--status', default='rendered-preview')
p.add_argument('--notes', default='')
a=p.parse_args()
proj=os.path.abspath(a.project)
name=os.path.basename(proj)
meta_path=os.path.join(proj,'project.json')
meta={}
if os.path.exists(meta_path):
    meta=json.load(open(meta_path,'r',encoding='utf-8-sig'))
voice={'provider':'voicestudio','name':voice_name(),'language':'English'}
narration_manifest=os.path.join(proj,'production','narration','narration-manifest.json')
if os.path.isfile(narration_manifest):
    with open(narration_manifest,encoding='utf-8-sig') as stream:
        narration=json.load(stream)
    voice.update(name=narration['voiceName'],language=narration['language'])
    if narration.get('voiceId'):
        voice['voiceId']=narration['voiceId']
meta.update({
    'name': name,
    'updatedAt': datetime.datetime.now().isoformat(),
    'topic': meta.get('topic',''),
    'format': a.format,
    'status': a.status,
    'voice': voice,
    'paths': {'root': proj, 'script':'writing/script.json','storyboard':'direction/storyboard.json','narration':'production/narration/narration-master.wav','shortPreview':'output/final-short-form-preview.mp4','longPreview':'output/final-long-form-preview.mp4'},
    'notes': a.notes
})
json.dump(meta, open(meta_path,'w',encoding='utf-8'), indent=2, ensure_ascii=False)
print(meta_path)
