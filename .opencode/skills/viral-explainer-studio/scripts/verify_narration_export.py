"""Compare decoded MP4 narration with its master at five points in the edit."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np


RATE = 12000
WINDOW = RATE*2
TOLERANCE = int(RATE*.15)


def pcm(path):
    result = subprocess.run(['ffmpeg','-v','error','-i',str(path),'-map','0:a:0',
                             '-ac','1','-ar',str(RATE),'-f','f32le','-'],
                            check=True,capture_output=True)
    return np.frombuffer(result.stdout,dtype='<f4')


def compare(master,exported):
    length = min(len(master),len(exported))
    if length < WINDOW+2*TOLERANCE:
        raise ValueError('At least 2.3 seconds of narration are required')
    samples = []
    for fraction in (.07,.27,.48,.72,.90):
        start = min(length-WINDOW-TOLERANCE,max(TOLERANCE,int(length*fraction)))
        source = master[start:start+WINDOW].astype(np.float64)
        source -= np.mean(source)
        energy = np.dot(source,source)
        if energy < .001:
            raise ValueError(f'Insufficient spoken audio around {start/RATE:.2f}s')
        target = exported[start-TOLERANCE:start+WINDOW+TOLERANCE].astype(np.float64)
        fft_size = 1 << (len(source)+len(target)-1).bit_length()
        corr = np.fft.irfft(np.fft.rfft(target,fft_size)*np.fft.rfft(source[::-1],fft_size),fft_size)
        raw = corr[WINDOW-1:WINDOW+2*TOLERANCE]
        squares = np.r_[0,np.cumsum(target*target)]
        sums = np.r_[0,np.cumsum(target)]
        variance = squares[WINDOW:]-squares[:-WINDOW]-(sums[WINDOW:]-sums[:-WINDOW])**2/WINDOW
        scores = raw/np.sqrt(energy*np.maximum(variance,1e-15))
        index = int(np.argmax(scores))
        samples.append({'atSec':round(start/RATE,3),
                        'offsetMs':round((index-TOLERANCE)*1000/RATE,2),
                        'correlation':round(float(scores[index]),5)})
    return samples


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--master',type=Path,required=True)
    parser.add_argument('--video',type=Path,required=True)
    parser.add_argument('--output',type=Path,required=True)
    args = parser.parse_args()
    master, exported = pcm(args.master),pcm(args.video)
    samples = compare(master,exported)
    delta = (len(exported)-len(master))*1000/RATE
    passed = abs(delta)<=50 and all(abs(p['offsetMs'])<=34 and p['correlation']>.9 for p in samples)
    report={'status':'pass' if passed else 'fail','video':str(args.video),'master':str(args.master),
            'durationDifferenceMs':round(delta,2),'samples':samples,
            'scope':'Decoded audio correspondence only; does not verify spoken words or captions.'}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    with args.output.open('x',encoding='utf-8') as stream:
        json.dump(report,stream,indent=2)
    print(json.dumps(report))
    return 0 if passed else 1


if __name__=='__main__':
    raise SystemExit(main())
