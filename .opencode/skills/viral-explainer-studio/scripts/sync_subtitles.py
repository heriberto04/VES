import json, os, argparse, re, math, datetime, shutil, subprocess, wave

from story_structure import normalize_language
from subtitle_cues import speaker_label

# Sentence/segment-level subtitle sync using actual narration manifest durations.
# Preserves exact narration text. Word-level mode is supported via whisperx if installed,
# but this script defaults to manifest-segment timing (local, no model download).

def srt_time(sec):
    ms=int(round(max(0,sec)*1000)); h=ms//3600000; ms%=3600000; m=ms//60000; ms%=60000; s=ms//1000; ms%=1000
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

def vtt_time(sec):
    ms=int(round(max(0,sec)*1000)); h=ms//3600000; ms%=3600000; m=ms//60000; ms%=60000; s=ms//1000; ms%=1000
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"

def split_words(text, max_words=10):
    """Chunk caption text, preserving accents and ¿¡ exactly.

    A punctuation-only token (a stray closing ? or ») never starts a
    chunk; it is pulled into the previous one.
    """
    words=text.strip().split()
    if not words: return []
    chunks=[]; i=0
    while i<len(words):
        chunk=words[i:i+max_words]; i+=len(chunk)
        while i<len(words) and not any(c.isalnum() for c in words[i]):
            chunk.append(words[i]); i+=1
        chunks.append(' '.join(chunk))
    return chunks

def _manifest_language(manifest):
    try:
        return normalize_language(manifest.get('language'))
    except ValueError:
        return 'en'

def from_manifest(manifest, max_words=10, gap_sec=None):
    # Spanish words run longer: cap cues at 8 words so a burned line
    # stays readable at the same font size as English 10-word cues.
    if _manifest_language(manifest)=='es':
        max_words=min(max_words,8)
    cues=[]; t=0.0; idx=1
    segments = [seg for seg in manifest.get('segments',[]) if seg.get('status') == 'ok']
    master=float((manifest.get('master') or {}).get('durationSec') or 0)
    if gap_sec is None:
        gap_sec = manifest.get('segmentGapSec')
        if gap_sec is None:
            # Legacy manifests omit the inserted silence. Infer it from the
            # measured master and segment durations, not from a hardcoded guess.
            gap_sec = max(0.0, (master-sum(float(s.get('durationSec') or 0) for s in segments)) / max(1, len(segments)-1)) if master else 0.0
    for seg in segments:
        if seg.get('status')!='ok': continue
        dur=float(seg.get('durationSec') or 0)
        text=(seg.get('text') or '').strip()
        if dur<=0 or not text: 
            t+=max(0,dur); continue
        t = float(seg.get('startSec', t))
        chunks=split_words(text, max_words=max_words)
        # weight by words
        weights=[max(1,len(c.split())) for c in chunks]
        total=sum(weights)
        cur=t
        for c,w in zip(chunks,weights):
            cdur=dur*(w/total)
            speaker=seg.get('speakerName') or seg.get('speaker')
            # Character label on the segment's first cue only; the
            # narrator (Narrator/Narrador/Narradora) is never labelled.
            label=(speaker_label(seg.get('speaker'), seg.get('speakerName'))
                   if c==chunks[0] else '')
            cues.append({'index':idx,'startSec':cur,'endSec':min(t+dur, cur+cdur),'text':label+c,'speaker':speaker,'source':'manifest-segment-weighted'})
            idx+=1; cur+=cdur
        t += dur + gap_sec
    return cues

def from_pcm_segments(manifest, max_words=12):
    """Use whole synthesis-segment bounds only after verifying master PCM.

    Boundaries include any source silence and are not word-level timestamps.
    """
    segments=manifest.get('segments') or []
    if not segments or max_words<1 or any(s.get('status')!='ok' for s in segments):
        raise ValueError('Missing or failed narration segments')
    master=(manifest.get('master') or {}).get('file')
    if not master: raise ValueError('Narration master file missing from manifest')
    with wave.open(master,'rb') as f:
        fmt=(f.getnchannels(),f.getsampwidth(),f.getframerate(),f.getcomptype())
        master_pcm=f.readframes(f.getnframes())
    channels,width,rate,compression=fmt
    if compression!='NONE' or width!=2 or not rate or not channels:
        raise ValueError('Segment-bound sync requires uncompressed 16-bit PCM')
    frame_bytes=channels*width
    gap_frames=round(float(manifest.get('segmentGapSec') or 0)*rate)
    cursor=0; cues=[]
    for index,segment in enumerate(segments):
        text=str(segment.get('text') or '').strip()
        if not text or len(text.split())>max_words:
            raise ValueError('Segment must contain a readable whole phrase within max-words')
        with wave.open(segment['file'],'rb') as f:
            if (f.getnchannels(),f.getsampwidth(),f.getframerate(),f.getcomptype())!=fmt:
                raise ValueError('Narration segment PCM format differs from master')
            frames=f.getnframes()
            pcm=f.readframes(frames)
        if not frames or master_pcm[cursor*frame_bytes:(cursor+frames)*frame_bytes]!=pcm:
            raise ValueError('Narration segment does not match master audio')
        label=speaker_label(segment.get('speaker'),
                            segment.get('speakerName'))
        cues.append({'index':index+1,'startSec':cursor/rate,'endSec':(cursor+frames)/rate,
                     'text':label+text,
                     'speaker':segment.get('speakerName') or segment.get('speaker'),
                     'source':'segment-audio-bounds'})
        cursor+=frames
        if index<len(segments)-1:
            gap=master_pcm[cursor*frame_bytes:(cursor+gap_frames)*frame_bytes]
            if len(gap)!=gap_frames*frame_bytes or any(gap):
                raise ValueError('Narration master gap does not match declared digital silence')
            cursor+=gap_frames
    if cursor*frame_bytes!=len(master_pcm):
        raise ValueError('Narration master contains unaccounted audio')
    return cues

def from_alignment(manifest, alignment, max_words=8):
    words = alignment.get('words') or []
    expected = ' '.join(seg.get('text', '') for seg in manifest.get('segments', []) if seg.get('status') == 'ok').split()
    if [word.get('text') for word in words] != expected:
        raise ValueError('Alignment text does not match narration manifest')
    duration = float((manifest.get('master') or {}).get('durationSec') or 0)
    if not words or not duration or max_words < 1:
        raise ValueError('Invalid alignment, duration, or max-words')
    # Speaker of each expected word, from the manifest segments, so a
    # multi-voice cue can carry its character label (narrator: none).
    word_speakers=[]
    for seg in manifest.get('segments', []):
        if seg.get('status')=='ok':
            word_speakers.extend(
                [(seg.get('speaker'), seg.get('speakerName'))]
                * len(str(seg.get('text') or '').split()))
    phrases=[]; group=[]; group_start=0
    for i,word in enumerate(words):
        start=float(word['startSec']); end=float(word['endSec'])
        if not math.isfinite(start) or not math.isfinite(end) or start<0 or end<start or end>duration+0.05:
            raise ValueError('Invalid word timestamp')
        if i and start<float(words[i-1]['startSec']):
            raise ValueError('Word timestamps are out of order')
        if group and (start-float(group[-1]['endSec'])>0.45
                      or (i < len(word_speakers)
                          and word_speakers[i] != word_speakers[group_start])):
            phrases.append((group_start, group)); group=[]
        if not group: group_start=i
        group.append(word)
        if re.search(r'''[.!?…]["'”’)\]]*$''',word['text']):
            phrases.append((group_start, group)); group=[]
    if group: phrases.append((group_start, group))
    groups=[]
    for start_index, phrase in phrases:
        while len(phrase)>max_words:
            count=max_words if len(phrase)>=max_words+max_words//2 else (len(phrase)+1)//2
            groups.append((start_index, phrase[:count]))
            start_index+=count; phrase=phrase[count:]
        if phrase: groups.append((start_index, phrase))
    cues = []
    last_end = 0.0
    previous_speaker=None
    for start_index, group in groups:
        start = max(last_end, float(group[0]['startSec']))
        end = min(duration, float(group[-1]['endSec']))
        if start >= end:
            raise ValueError('Invalid or overlapping alignment timestamps')
        speaker = (word_speakers[start_index]
                   if start_index < len(word_speakers) else (None, None))
        # Label only the first cue of each speaker turn.
        label = (speaker_label(*speaker)
                 if speaker != previous_speaker else '')
        previous_speaker=speaker
        cues.append({'index': len(cues)+1, 'startSec': start, 'endSec': end,
                     'text': label + ' '.join(word['text'] for word in group),
                     'speaker': speaker[1] or speaker[0],
                     'source': alignment.get('method'),
                     'interpolated':any(word.get('matched') is False for word in group)})
        last_end = end
    return cues

def write_srt(cues, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path,'w',encoding='utf-8') as f:
        for c in cues:
            f.write(f"{c['index']}\n{srt_time(c['startSec'])} --> {srt_time(c['endSec'])}\n{c['text']}\n\n")
    return path

def write_vtt(cues, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path,'w',encoding='utf-8') as f:
        f.write('WEBVTT\n\n')
        for c in cues:
            f.write(f"{c['index']}\n{vtt_time(c['startSec'])} --> {vtt_time(c['endSec'])}\n{c['text']}\n\n")
    return path

def try_whisperx(audio_path, out_json):
    exe = shutil.which(os.environ.get('VES_WHISPERX_EXECUTABLE','whisperx'))
    if not exe or not os.path.exists(exe):
        return None, 'whisperx executable not found'
    # WhisperX's torchaudio alignment model can otherwise download through
    # torch.hub even when Hugging Face offline mode is enabled.
    cache=os.environ.get('XDG_CACHE_HOME') or os.path.expanduser('~/.cache')
    torch_home=os.environ.get('TORCH_HOME') or os.path.join(cache,'torch')
    align_model=os.path.join(torch_home,'hub','checkpoints','wav2vec2_fairseq_base_ls960_asr_ls960.pth')
    if not os.path.isfile(align_model):
        return None, 'WhisperX alignment model is not cached locally'
    cmd=[exe, audio_path, '--model','tiny.en','--language','en','--align_model','WAV2VEC2_ASR_BASE_960H','--output_dir', os.path.dirname(out_json), '--output_format','json']
    try:
        env=os.environ.copy()
        env['HF_HUB_OFFLINE']='1'
        env['TRANSFORMERS_OFFLINE']='1'
        r=subprocess.run(cmd,capture_output=True,text=True,encoding='utf-8',errors='replace',timeout=600,env=env)
    except Exception as e:
        return None, f'whisperx invocation failed: {e}'
    if r.returncode!=0:
        return None, (r.stderr or r.stdout)[-1000:]
    # whisperx writes <basename>.json
    base=os.path.splitext(os.path.basename(audio_path))[0]
    cand=os.path.join(os.path.dirname(out_json), base+'.json')
    if os.path.exists(cand):
        shutil.copyfile(cand, out_json)
        return out_json, None
    return None, 'whisperx completed but JSON not found'

def cues_from_whisperx_json(json_path, max_words=8):
    with open(json_path,'r',encoding='utf-8-sig') as f:
        data=json.load(f)
    segments=data.get('segments',[])
    cues=[]; idx=1
    for seg in segments:
        words=seg.get('words') or []
        if words:
            # group words into cues
            buf=[]; start=None; end=None
            for w in words:
                token=(w.get('word') or '').strip()
                if not token: continue
                if w.get('start') is None or w.get('end') is None:
                    raise ValueError('WhisperX word is missing timing; refusing to invent timestamps')
                word_start=float(w['start']); word_end=float(w['end'])
                if not math.isfinite(word_start) or not math.isfinite(word_end) or word_start<0 or word_start>=word_end:
                    raise ValueError('WhisperX word has invalid timing')
                if start is None: start=word_start
                end=word_end
                buf.append(token)
                if len(buf)>=max_words or token.endswith(('.', '?', '!', '…', '»')):
                    cues.append({'index':idx,'startSec':start,'endSec':end,'text':' '.join(buf).strip(),'source':'whisperx-word-aligned'})
                    idx+=1; buf=[]; start=None; end=None
            if buf:
                cues.append({'index':idx,'startSec':start,'endSec':end,'text':' '.join(buf).strip(),'source':'whisperx-word-aligned'})
                idx+=1
        else:
            text=(seg.get('text') or '').strip()
            if text:
                if seg.get('start') is None or seg.get('end') is None:
                    raise ValueError('WhisperX segment is missing timing')
                start=float(seg['start']);end=float(seg['end'])
                if not math.isfinite(start) or not math.isfinite(end) or start<0 or start>=end:
                    raise ValueError('WhisperX segment has invalid timing')
                cues.append({'index':idx,'startSec':start,'endSec':end,'text':text,'source':'whisperx-segment'})
                idx+=1
    if any(a['endSec']>b['startSec'] for a,b in zip(cues,cues[1:])):
        raise ValueError('WhisperX cue timestamps overlap')
    return cues

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--project', required=True)
    ap.add_argument('--format', required=True, choices=['long-form','short-form'])
    ap.add_argument('--method', default='manifest-segment', choices=['manifest-segment','segment-audio-bounds','whisperx','local-alignment'])
    ap.add_argument('--alignment-json', default=None)
    ap.add_argument('--max-words', type=int, default=8)
    ap.add_argument('--output-dir', default=None, help='Write sidecars here instead of overwriting project subtitles')
    ap.add_argument('--overwrite',action='store_true',help='Explicitly replace existing subtitle sidecars')
    args=ap.parse_args()
    proj=os.path.abspath(args.project)
    manifest_path=os.path.join(proj,'production','narration','narration-manifest.json')
    if not os.path.exists(manifest_path): raise SystemExit('Missing narration manifest: '+manifest_path)
    manifest=json.load(open(manifest_path,'r',encoding='utf-8-sig'))
    output_dir=args.output_dir or os.path.join(proj,'production','subtitles')
    existing=[os.path.join(output_dir,f'subtitles.{args.format}.{suffix}') for suffix in ('srt','vtt','meta.json')]
    if not args.overwrite and any(os.path.exists(path) for path in existing):
        raise SystemExit('Refusing to overwrite existing subtitle sidecars; choose a new output directory')
    method_used='manifest-segment-weighted'
    note=''
    cues=None
    if args.method=='segment-audio-bounds':
        cues=from_pcm_segments(manifest,max_words=args.max_words)
        method_used='segment-audio-bounds'
        note='Each cue spans an actual verified PCM synthesis segment, not exact spoken-word boundaries; listening review is required.'
    elif args.method=='local-alignment':
        if not args.alignment_json: raise SystemExit('--alignment-json is required')
        alignment=json.load(open(args.alignment_json,encoding='utf-8-sig'))
        from alignment_validation import verify_alignment_audio
        verify_alignment_audio(alignment,proj)
        cues=from_alignment(manifest,alignment,max_words=args.max_words)
        method_used=alignment.get('method','local-alignment')
        note='Estimated timestamps; interpolated words and speech recognition require review.'
    elif args.method=='whisperx':
        audio=(manifest.get('master') or {}).get('file') or os.path.join(proj,'production','narration','narration-master.wav')
        out_json=os.path.join(proj,'production','subtitles','whisperx-alignment.json')
        os.makedirs(os.path.dirname(out_json), exist_ok=True)
        result, err = try_whisperx(audio, out_json)
        if result:
            cues=cues_from_whisperx_json(result, max_words=args.max_words)
            expected=' '.join(str(s.get('text') or '') for s in manifest.get('segments',[]) if s.get('status')=='ok').split()
            if ' '.join(c['text'] for c in cues).split()!=expected:
                raise SystemExit('WhisperX transcript does not exactly match narration manifest')
            if not cues or cues[-1]['endSec']>float((manifest.get('master') or {}).get('durationSec') or 0)+0.05:
                raise SystemExit('WhisperX timestamps extend beyond the narration')
            method_used='whisperx-word-aligned'
            note='WhisperX timestamps require listening review; automatic alignment is not proof of synchronization.'
        else:
            note=f'whisperx unavailable/failed, fell back to manifest-segment timing. Detail: {err}'
            cues=from_manifest(manifest, max_words=args.max_words)
    else:
        cues=from_manifest(manifest, max_words=args.max_words)
    if args.max_words<1:
        raise SystemExit('--max-words must be at least 1')
    cues=[c for c in (cues or []) if str(c.get('text') or '').strip()]
    if not cues:
        raise SystemExit('No subtitle cues could be built — narration segments are missing or failed. '
                         'Re-run narration, then sync subtitles again.')
    if any(c['endSec']<=c['startSec'] for c in cues) or any(
            a['endSec']>b['startSec']+0.001 for a,b in zip(cues,cues[1:])):
        raise SystemExit('Subtitle cue timing is invalid (overlap or non-positive duration).')
    os.makedirs(output_dir, exist_ok=True)
    srt=os.path.join(output_dir,f'subtitles.{args.format}.srt')
    vtt=os.path.join(output_dir,f'subtitles.{args.format}.vtt')
    write_srt(cues,srt); write_vtt(cues,vtt)
    meta={'project':os.path.basename(proj),'format':args.format,'method':method_used,'note':note,'cueCount':len(cues),'generatedAt':datetime.datetime.now().isoformat(),'sources':['production/narration/narration-manifest.json']}
    if args.method=='local-alignment':
        meta['alignmentFile']=os.path.abspath(args.alignment_json)
    json.dump(meta, open(os.path.join(output_dir,f'subtitles.{args.format}.meta.json'),'w',encoding='utf-8'), indent=2, ensure_ascii=False)
    print(json.dumps({'ok':True,'method':method_used,'srt':srt,'vtt':vtt,'cueCount':len(cues),'note':note}, ensure_ascii=False))
