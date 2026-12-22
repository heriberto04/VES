"""Compare subtitle cues with the actual WAV and optional independent estimates.

Signal activity and ASR agreement are review aids, not synchronization proof.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import wave

import numpy as np
from alignment_validation import verify_alignment_audio
from subtitle_cues import read_srt


def diagnostics(audio_path, srt_path, alignments=()):
    audio_path=Path(audio_path)
    with wave.open(str(audio_path),'rb') as wav:
        channels=wav.getnchannels(); rate=wav.getframerate(); frames=wav.getnframes()
        if wav.getsampwidth()!=2 or wav.getcomptype()!='NONE':
            raise ValueError('Diagnostics require uncompressed 16-bit PCM WAV')
        samples=np.frombuffer(wav.readframes(frames),dtype='<i2').reshape(-1,channels).astype(np.float32)/32768
    duration=frames/rate
    cues=read_srt(srt_path)
    text=' '.join(c['text'] for c in cues).split()
    for alignment in alignments:
        if [w.get('text') for w in alignment.get('words',[])]!=text:
            raise ValueError('Alignment text differs from subtitle text')
    rows=[]; index=0
    for cue in cues:
        words=cue['text'].split(); start=cue['start']; end=cue['end']
        left=max(0,min(frames,int(start*rate))); right=max(0,min(frames,int(end*rate)))
        signal=samples[left:right]
        rms=float(np.sqrt(np.mean(signal*signal))) if len(signal) else 0.0
        row={'text':cue['text'],'startSec':start,'endSec':end,
             'withinAudio':0<=start<end<=duration+0.001,
             'rmsDbfs':round(20*math.log10(max(rms,1e-9)),2),
             'reviewFlags':[]}
        if not row['withinAudio']: row['reviewFlags'].append('outside-audio')
        if rms<0.001: row['reviewFlags'].append('low-signal')
        if alignments:
            estimates=[]
            for alignment in alignments:
                group=alignment['words'][index:index+len(words)]
                estimates.append({'method':alignment.get('method'),'startSec':group[0]['startSec'],
                                  'endSec':group[-1]['endSec'],
                                  'interpolated':any(w.get('matched') is False for w in group)})
            row['estimates']=estimates
            if any(e['interpolated'] for e in estimates): row['reviewFlags'].append('interpolated-word')
            differences=[max(abs(start-float(e['startSec'])),abs(end-float(e['endSec']))) for e in estimates]
            row['cueVsEstimateMaxSec']=round(max(differences),3)
            if any(delta>0.25 for delta in differences): row['reviewFlags'].append('cue-estimate-disagreement')
            if len(estimates)>1:
                disagreement=max(abs(float(estimates[0][k])-float(estimates[1][k])) for k in ('startSec','endSec'))
                row['boundaryDisagreementSec']=round(disagreement,3)
                if disagreement>0.25: row['reviewFlags'].append('model-boundary-disagreement')
                first=alignments[0]['words'][index:index+len(words)]
                second=alignments[1]['words'][index:index+len(words)]
                flagged=[]
                for left_word,right_word in zip(first,second):
                    delta=max(abs(float(left_word[k])-float(right_word[k])) for k in ('startSec','endSec'))
                    if delta>0.25 or left_word.get('matched') is False or right_word.get('matched') is False:
                        flagged.append({'text':left_word['text'],'differenceSec':round(delta,3)})
                row['flaggedWords']=flagged
                if flagged: row['reviewFlags'].append('model-word-disagreement')
        rows.append(row); index+=len(words)
    digest=hashlib.sha256()
    with audio_path.open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''): digest.update(chunk)
    return {'verificationStatus':'needs-listening-review','audio':str(audio_path.resolve()),
            'audioSha256':digest.hexdigest(),'durationSec':duration,'sampleRate':rate,
            'channels':channels,'subtitle':str(Path(srt_path).resolve()),'cueCount':len(rows),
            'flaggedCues':sum(bool(r['reviewFlags']) for r in rows),
            'note':'RMS and ASR estimates cannot establish spoken-word timing or verify the narration.',
            'cues':rows}


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--project',required=True)
    ap.add_argument('--format',required=True,choices=['long-form','short-form'])
    ap.add_argument('--alignment',action='append',default=[])
    ap.add_argument('--srt',help='Optional alternate SRT; defaults to project subtitles')
    ap.add_argument('--output',required=True)
    args=ap.parse_args()
    project=Path(args.project).resolve()
    alignments=[]
    for path in args.alignment:
        data=json.loads(Path(path).read_text(encoding='utf-8-sig'))
        verify_alignment_audio(data,project)
        alignments.append(data)
    subtitle=Path(args.srt) if args.srt else project/'production/subtitles'/f'subtitles.{args.format}.srt'
    result=diagnostics(project/'production/narration/narration-master.wav',subtitle,alignments)
    output=Path(args.output)
    output.parent.mkdir(parents=True,exist_ok=True)
    with output.open('x',encoding='utf-8') as f: json.dump(result,f,indent=2)
    print(json.dumps({'output':str(output),'cueCount':result['cueCount'],
                      'flaggedCues':result['flaggedCues'],'verificationStatus':result['verificationStatus']}))


if __name__=='__main__':
    main()
