"""Report disagreement between two local word-timing estimates."""
import argparse
import filecmp
import json
from pathlib import Path


def compare(a, b, threshold=0.25):
    wa,wb=a.get('words') or [],b.get('words') or []
    if not wa or [w.get('text') for w in wa] != [w.get('text') for w in wb]:
        raise ValueError('Alignment wording differs')
    differences=[]
    for index,(left,right) in enumerate(zip(wa,wb)):
        delta=max(abs(float(left['startSec'])-float(right['startSec'])),
                  abs(float(left['endSec'])-float(right['endSec'])))
        differences.append({'index':index,'text':left['text'],'differenceSec':round(delta,3),
                            'interpolated':not left.get('matched') or not right.get('matched')})
    values=sorted(x['differenceSec'] for x in differences)
    flagged=[x for x in differences if x['differenceSec']>threshold or x['interpolated']]
    return {'words':len(values),'thresholdSec':threshold,'medianDifferenceSec':values[len(values)//2],
            'p90DifferenceSec':values[min(len(values)-1,int(len(values)*0.9))],
            'maxDifferenceSec':values[-1],'flaggedWords':flagged,
            'note':'Agreement between recognizers does not prove alignment; review audio and captions.'}


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--first',required=True)
    parser.add_argument('--second',required=True)
    parser.add_argument('--output',required=True)
    parser.add_argument('--threshold',type=float,default=0.25)
    args=parser.parse_args()
    first=json.loads(Path(args.first).read_text(encoding='utf-8-sig'))
    second=json.loads(Path(args.second).read_text(encoding='utf-8-sig'))
    audio_a=Path(first.get('audio') or '')
    audio_b=Path(second.get('audio') or '')
    if not audio_a.is_file() or not audio_b.is_file() or not filecmp.cmp(audio_a,audio_b,shallow=False):
        raise ValueError('Both alignments must refer to the same audio content')
    report=compare(first,second,args.threshold)
    report['first']=args.first
    report['second']=args.second
    output=Path(args.output)
    output.parent.mkdir(parents=True,exist_ok=True)
    with output.open('x',encoding='utf-8') as f:
        json.dump(report,f,indent=2,ensure_ascii=False)
    print(json.dumps({'output':str(output),'words':report['words'],'flagged':len(report['flaggedWords'])}))


if __name__=='__main__':
    main()
