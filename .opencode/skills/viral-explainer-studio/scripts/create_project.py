import json, os, sys, shutil, argparse, datetime
from local_settings import voice_name, workspace_root

def slugify(s):
    import re
    s=s.lower().strip()
    s=re.sub(r'[^a-z0-9]+','-',s).strip('-')
    return s[:80] or 'project'

p = argparse.ArgumentParser()
p.add_argument('--name', required=True)
p.add_argument('--topic', default='')
p.add_argument('--format', default='both', choices=['long-form','short-form','both'])
p.add_argument('--root', default=workspace_root()/'projects')
a = p.parse_args()
name = slugify(a.name)
root = os.path.abspath(a.root)
proj = os.path.join(root, name)
if os.path.exists(proj):
    print(f'ERROR: project exists: {proj}', file=sys.stderr); sys.exit(2)
for d in ['research','writing','direction','production/scenes','production/assets','production/narration/segments','production/music','production/sfx','production/subtitles','previews','output','reports']:
    os.makedirs(os.path.join(proj,d), exist_ok=True)
meta = {
  'name': name, 'createdAt': datetime.datetime.now().isoformat(), 'topic': a.topic,
  'format': a.format, 'status': 'created',
  'voice': {'provider':'voicestudio','name':voice_name(),'language':'English'},
  'paths': {'root': proj}
}
with open(os.path.join(proj,'project.json'),'w',encoding='utf-8') as f: json.dump(meta,f,indent=2)
with open(os.path.join(proj,'research','sources.json'),'w',encoding='utf-8') as f: json.dump({'topic':a.topic,'sources':[]},f,indent=2)
print(proj)
