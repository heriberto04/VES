import json, os, sys, math, argparse, subprocess, datetime, re, uuid, urllib.request, shutil, tempfile, hashlib
from narration_text import split_text, split_lines
from local_settings import voice_name, voice_url

parser=argparse.ArgumentParser()
parser.add_argument('--project', required=True)
parser.add_argument('--text-file', default=None)
parser.add_argument('--text', default=None)
parser.add_argument('--max-chars', type=int, default=900)
parser.add_argument('--segment-lines', action='store_true', help='Synthesize each nonempty text line separately')
args=parser.parse_args()
proj=os.path.abspath(args.project)
text=args.text
if args.text_file:
    text=open(args.text_file,'r',encoding='utf-8-sig').read()
if not text:
    sj=os.path.join(proj,'writing','script.json')
    if os.path.exists(sj):
        data=json.load(open(sj,'r',encoding='utf-8-sig'))
        text=data.get('narration','')
        if not text:
            units=data.get('scenes') or data.get('sections') or []
            text=' '.join(str(unit.get('narration') or '') for unit in units if isinstance(unit,dict)).strip()
if not text or not text.strip():
    print('ERROR: no narration text provided/found', file=sys.stderr); sys.exit(2)

try:
    BASE=voice_url()
except ValueError as exc:
    raise SystemExit(f'Narration settings need fixing: {exc}')
VOICE_NAME=voice_name()
LANG='English'
INSTRUCT='elderly'

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect)

def get_json(url):
    with opener.open(url, timeout=10) as r: return json.loads(r.read().decode('utf-8'))

def post_generate(text, profile_id):
    boundary='----VES'+uuid.uuid4().hex
    def part(name,value):
        return (f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n').encode('utf-8')
    body=b''
    for k,v in [('text',text),('profile_id',profile_id),('language',LANG),('instruct',INSTRUCT),('speed','1.0'),('steps','16'),('format','wav'),('trim_engine_silence','true'),('paragraph_gap_ms','220')]:
        body+=part(k,v)
    body+=(f'--{boundary}--\r\n').encode('utf-8')
    req=urllib.request.Request(BASE+'/generate', data=body, headers={'Content-Type':f'multipart/form-data; boundary={boundary}'})
    with opener.open(req, timeout=300) as r:
        ct=r.headers.get('Content-Type','')
        data=r.read()
    if 'audio' in ct or data[:4]==b'RIFF':
        return data, ct
    # maybe json
    obj=json.loads(data.decode('utf-8'))
    if 'wav_base64' in obj:
        import base64; return base64.b64decode(obj['wav_base64']), 'audio/wav'
    raise RuntimeError('Unexpected generate response: '+str(ct)+' '+data[:200].decode('utf-8','ignore'))

# --- multi-voice dialogue -------------------------------------------------
_script=None
_sj=os.path.join(proj,'writing','script.json')
if os.path.exists(_sj):
    try: _script=json.load(open(_sj,'r',encoding='utf-8-sig'))
    except Exception: _script=None
import dialogue as _dialogue
if _script and _dialogue.is_dialogue(_script) and not args.text and not args.text_file:
    characters, lines = _dialogue.validate_dialogue(_script)
    # Narrator lines cast to the reserved narrator voice.
    if any(l['speaker']=='narrator' for l in lines) and not any(c['id']=='narrator' for c in characters):
        characters=[{'id':'narrator','name':'Narrator','role':'narrator'}]+characters
    try:
        health=get_json(BASE+'/health')
    except Exception:
        raise SystemExit(f'VoiceStudio is not reachable at {BASE}. Start VoiceStudio, then run this again.')
    if health.get('status')!='ok': raise SystemExit('VoiceStudio health not ok: '+str(health))
    profiles=get_json(BASE+'/profiles')
    import voice_casting
    overrides=_script.get('voiceOverrides') or _script.get('castingOverrides')
    try:
        casting=voice_casting.cast_voices(characters, profiles, overrides=overrides,
                                          narrator_name=VOICE_NAME, default_language='en')
    except voice_casting.CastingError as exc:
        raise SystemExit('Voice casting needs your choice in chat: '+str(exc)+' Options: '+json.dumps(exc.details.get('options',[]),ensure_ascii=False))
    by_char={a['character_id']:a for a in casting['assignments']}
    print('CASTING', '; '.join(f"{a['character_name']}: {a['profile_name']}" for a in casting['assignments']))
    out_dir=os.path.join(proj,'production','narration')
    seg_dir=os.path.join(out_dir,'segments'); cache_dir=os.path.join(out_dir,'cache')
    os.makedirs(seg_dir,exist_ok=True); os.makedirs(cache_dir,exist_ok=True)
    master=os.path.join(out_dir,'narration-master.wav')
    manifest_path=os.path.join(out_dir,'narration-manifest.json')
    if os.path.exists(master) or os.path.exists(manifest_path):
        raise SystemExit('Refusing to overwrite existing narration: '+master)
    manifest={'project':os.path.basename(proj),'voiceName':VOICE_NAME,'language':LANG,
              'provider':'voicestudio-local-backend-http','multiVoice':True,
              'casting':casting,'characters':characters,
              'generatedAt':datetime.datetime.now().isoformat(),'segments':[],'master':None}
    seg_files=[]; gaps=[]; cursor=0.0; prev_speaker=None
    for i,line in enumerate(lines,1):
        a=by_char[line['speaker']]
        seg_id=f'seg-{i:02d}'; seg_path=os.path.join(seg_dir,f'narration-{seg_id}.wav')
        key=hashlib.sha256(f"{a['profile_id']}|{LANG}|{line['text']}".encode()).hexdigest()[:24]
        cache_path=os.path.join(cache_dir,f'line-{key}.wav')
        if os.path.exists(cache_path):
            shutil.copyfile(cache_path,seg_path); cached=True
        else:
            audio_bytes,ct=post_generate(line['text'],a['profile_id'])
            open(cache_path,'wb').write(audio_bytes); shutil.copyfile(cache_path,seg_path); cached=False
        probe=subprocess.run(['ffprobe','-v','error','-print_format','json','-show_format','-show_streams',seg_path],capture_output=True,text=True,encoding='utf-8',errors='replace')
        info=json.loads(probe.stdout); fmt=info.get('format',{}); stream=next((x for x in info.get('streams',[]) if x.get('codec_type')=='audio'),{})
        dur=float(fmt.get('duration') or stream.get('duration') or 0)
        if dur<=0: raise SystemExit('Invalid duration for line '+seg_id)
        gap=0.0 if i==1 else (0.35 if line['speaker']!=prev_speaker else 0.22)
        cursor+=gap; start=cursor; cursor+=dur
        gaps.append(gap); seg_files.append(seg_path)
        manifest['segments'].append({'id':seg_id,'text':line['text'],'status':'ok','file':seg_path,
            'durationSec':dur,'startSec':round(start,3),'gapBeforeSec':gap,'beatId':line.get('beatId'),
            'speaker':line['speaker'],'speakerName':a['character_name'],
            'voiceName':a['profile_name'],'voiceId':a['profile_id'],'language':LANG,
            'cached':cached,'format':'wav','sampleRate':int(float(stream.get('sample_rate') or 0)),
            'channels':int(stream.get('channels') or 0),'error':None})
        prev_speaker=line['speaker']
        print(f"OK {seg_id} {a['character_name']} ({a['profile_name']}) {dur:.2f}s")
    # Concat with turn pauses; per-line loudnorm keeps voices level-consistent.
    with tempfile.TemporaryDirectory(prefix='ves-dialogue-',dir=out_dir) as tmp:
        listf=os.path.join(tmp,'concat.txt'); entries=[]
        for i,seg in enumerate(seg_files):
            norm=os.path.join(tmp,f'norm-{i:02d}.wav')
            r=subprocess.run(['ffmpeg','-y','-i',seg,'-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','24000','-ac','1','-c:a','pcm_s16le',norm],capture_output=True)
            entries.append(norm if r.returncode==0 and os.path.exists(norm) else seg)
            if i<len(seg_files)-1:
                sil=os.path.join(tmp,f'sil-{i:02d}.wav')
                subprocess.check_call(['ffmpeg','-y','-f','lavfi','-i','anullsrc=r=24000:cl=mono','-t',str(gaps[i+1]),sil],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
                entries.append(sil)
        with open(listf,'w',encoding='utf-8') as f:
            for e in entries: f.write("file '"+e.replace("'","'\\''")+"'\n")
        subprocess.check_call(['ffmpeg','-y','-f','concat','-safe','0','-i',listf,'-c:a','pcm_s16le',master],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    probe=subprocess.run(['ffprobe','-v','error','-print_format','json','-show_format','-show_streams',master],capture_output=True,text=True,encoding='utf-8',errors='replace')
    info=json.loads(probe.stdout); fmt=info.get('format',{}); stream=next((x for x in info.get('streams',[]) if x.get('codec_type')=='audio'),{})
    manifest['segmentGapSec']=0.35
    manifest['master']={'file':master,'durationSec':float(fmt.get('duration') or 0),'format':'wav',
                        'sampleRate':int(float(stream.get('sample_rate') or 0)),'channels':int(stream.get('channels') or 0)}
    json.dump(manifest,open(manifest_path,'w',encoding='utf-8'),indent=2,ensure_ascii=False)
    print('MASTER',master); print('DURATION',manifest['master']['durationSec'])
    sys.exit(0)

chunks=(split_lines(text,args.max_chars) if args.segment_lines else split_text(text,args.max_chars))
out_dir=os.path.join(proj,'production','narration')
seg_dir=os.path.join(out_dir,'segments')
os.makedirs(seg_dir, exist_ok=True)
protected=[os.path.join(out_dir,'narration-manifest.json'),os.path.join(out_dir,'narration-master.wav')]
protected += [os.path.join(seg_dir,f'narration-seg-{i:02d}.wav') for i in range(1,len(chunks)+1)]
existing=[path for path in protected if os.path.exists(path)]
if existing:
    raise SystemExit('Refusing to overwrite existing narration: '+existing[0])
try:
    health=get_json(BASE+'/health')
except Exception:
    raise SystemExit(f'VoiceStudio is not reachable at {BASE}. Start VoiceStudio, then run this again. Narration runs locally; nothing was uploaded.')
if health.get('status')!='ok': raise SystemExit('VoiceStudio health not ok: '+str(health))
profiles=get_json(BASE+'/profiles')
voice=next((p for p in profiles if p.get('name')==VOICE_NAME and p.get('language')==LANG), None)
if not voice: raise SystemExit(f'English VoiceStudio profile {VOICE_NAME!r} not found. Set VES_VOICE_NAME to an installed English profile, or run scripts/install_bundled_voice.py to install the bundled narrator voice.')
voice_id=voice['id']
manifest={'project':os.path.basename(proj),'voiceName':VOICE_NAME,'voiceId':voice_id,'language':LANG,'provider':'voicestudio-local-backend-http','generatedAt':datetime.datetime.now().isoformat(),'segments':[],'master':None}
seg_files=[]
for i,chunk in enumerate(chunks, start=1):
    seg_id=f'seg-{i:02d}'
    seg_path=os.path.join(seg_dir,f'narration-{seg_id}.wav')
    profiles=get_json(BASE+'/profiles')
    voice=next((p for p in profiles if p.get('name')==VOICE_NAME and p.get('language')==LANG), None)
    if not voice: raise SystemExit('Voice missing before segment '+seg_id)
    if LANG!='English' or voice.get('language') != LANG: raise SystemExit('Required English voice language unavailable before segment '+seg_id)
    if voice['id'] != voice_id: raise SystemExit('Required voice profile changed during narration')
    try:
        audio_bytes, ct = post_generate(chunk, voice['id'])
        open(seg_path,'wb').write(audio_bytes)
        probe=subprocess.run(['ffprobe','-v','error','-print_format','json','-show_format','-show_streams',seg_path], capture_output=True,text=True,encoding='utf-8',errors='replace')
        if probe.returncode!=0: raise RuntimeError('ffprobe failed: '+probe.stderr)
        info=json.loads(probe.stdout); fmt=info.get('format',{}); stream=next((s for s in info.get('streams',[]) if s.get('codec_type')=='audio'),{})
        dur=float(fmt.get('duration') or stream.get('duration') or 0)
        if dur<=0: raise RuntimeError('invalid duration')
        manifest['segments'].append({'id':seg_id,'text':chunk,'status':'ok','file':seg_path,'durationSec':dur,'format':'wav','sampleRate':int(float(stream.get('sample_rate') or 0)),'channels':int(stream.get('channels') or 0),'voiceName':VOICE_NAME,'voiceId':voice['id'],'language':LANG,'error':None})
        seg_files.append(seg_path)
        print(f'OK {seg_id} {dur:.2f}s {len(audio_bytes)} bytes')
    except Exception as e:
        manifest['segments'].append({'id':seg_id,'text':chunk,'status':'error','file':seg_path,'durationSec':0,'format':'wav','sampleRate':None,'channels':None,'voiceName':VOICE_NAME,'voiceId':voice.get('id'),'language':LANG,'error':str(e)})
        json.dump(manifest, open(os.path.join(out_dir,'narration-manifest.json'),'w',encoding='utf-8'), indent=2, ensure_ascii=False)
        raise

master=os.path.join(out_dir,'narration-master.wav')
if len(seg_files)==1:
    shutil.copyfile(seg_files[0], master)
else:
    with tempfile.TemporaryDirectory(prefix='ves-narration-',dir=out_dir) as tmp:
        silence=os.path.join(tmp,'silence.wav')
        subprocess.check_call(['ffmpeg','-y','-f','lavfi','-i','anullsrc=r=24000:cl=mono','-t','0.22',silence], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        listf=os.path.join(tmp,'concat.txt')
        with open(listf,'w',encoding='utf-8') as f:
            for i,seg in enumerate(seg_files):
                f.write("file '"+seg.replace("'","'\\''") + "'\n")
                if i<len(seg_files)-1: f.write("file '"+silence.replace("'","'\\''") + "'\n")
        subprocess.check_call(['ffmpeg','-y','-f','concat','-safe','0','-i',listf,'-c:a','pcm_s16le',master], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
probe=subprocess.run(['ffprobe','-v','error','-print_format','json','-show_format','-show_streams',master], capture_output=True,text=True,encoding='utf-8',errors='replace')
if probe.returncode!=0 or not probe.stdout.strip():
    raise SystemExit('Could not probe the narration master: '+(probe.stderr or 'ffprobe failed').strip()[-300:])
info=json.loads(probe.stdout); fmt=info.get('format',{}); stream=next((s for s in info.get('streams',[]) if s.get('codec_type')=='audio'),{})
manifest['segmentGapSec'] = 0.22 if len(seg_files)>1 else 0.0
manifest['master']={'file':master,'durationSec':float(fmt.get('duration') or 0),'format':'wav','sampleRate':int(float(stream.get('sample_rate') or 0)),'channels':int(stream.get('channels') or 0)}
json.dump(manifest, open(os.path.join(out_dir,'narration-manifest.json'),'w',encoding='utf-8'), indent=2, ensure_ascii=False)
print('MASTER', master)
print('DURATION', manifest['master']['durationSec'])

