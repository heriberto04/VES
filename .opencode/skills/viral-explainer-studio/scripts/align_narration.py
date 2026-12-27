"""Estimate word timestamps using an already-installed local faster-whisper model.

Run with the Python environment containing faster-whisper. This never downloads
a model; --model-path must be a local model directory.
"""
import argparse
import difflib
import json
import os
from pathlib import Path
import re
import subprocess
from alignment_validation import audio_digest


def key(word):
    return re.sub(r"[^\w']", '', word.lower().replace('’', "'"))


def align(script_words, recognized, duration):
    expected = [key(w) for w in script_words]
    observed = [key(w['word']) for w in recognized]
    matches = []
    for block in difflib.SequenceMatcher(None, expected, observed, autojunk=False).get_matching_blocks():
        matches.extend((block.a+i, block.b+i) for i in range(block.size))
    if not expected or len(matches)/len(expected) < 0.9:
        raise ValueError(f'Insufficient transcript match: {len(matches)}/{len(expected)}')
    aligned = [None]*len(expected)
    for i, j in matches:
        aligned[i] = {'text': script_words[i], 'startSec': recognized[j]['start'],
                      'endSec': recognized[j]['end'], 'matched': True}
    # Interpolation is explicitly marked; it is not evidence of word alignment.
    i = 0
    while i < len(aligned):
        if aligned[i] is not None:
            i += 1
            continue
        start = i
        while i < len(aligned) and aligned[i] is None:
            i += 1
        left = aligned[start-1]['endSec'] if start else 0.0
        right = aligned[i]['startSec'] if i < len(aligned) else duration
        right = max(left, right)
        for j in range(start, i):
            aligned[j] = {'text': script_words[j],
                          'startSec': left+(right-left)*(j-start)/(i-start),
                          'endSec': left+(right-left)*(j-start+1)/(i-start),
                          'matched': False}
    return aligned, len(matches)/len(expected)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--project', required=True)
    parser.add_argument('--model-path', required=True)
    parser.add_argument('--output', required=True)
    parser.add_argument('--device', default='cpu')
    parser.add_argument('--compute-type', default='int8')
    args = parser.parse_args()
    model_path = Path(args.model_path).resolve()
    if not (model_path/'model.bin').is_file():
        raise SystemExit('A local faster-whisper model directory containing model.bin is required')
    os.environ['HF_HUB_OFFLINE'] = '1'
    os.environ['TRANSFORMERS_OFFLINE'] = '1'
    from faster_whisper import WhisperModel
    project = Path(args.project).resolve()
    manifest = json.loads((project/'production'/'narration'/'narration-manifest.json').read_text(encoding='utf-8-sig'))
    segments = manifest['segments']
    if not segments or any(s.get('status') != 'ok' for s in segments):
        raise SystemExit('Narration manifest has missing or failed segments')
    audio = Path(manifest['master']['file'])
    fingerprint = audio_digest(audio)
    model = WhisperModel(str(model_path), device=args.device, compute_type=args.compute_type, local_files_only=True)
    from voice_casting import normalize_language
    language = normalize_language(manifest.get('languageCode') or manifest.get('language') or 'en')
    if language not in ('es', 'en'):
        raise ValueError('Unsupported narration language for alignment')
    # Decode the exact master with the same local FFmpeg used by Film.
    # Passing samples avoids coupling the alignment to a PyAV version.
    import numpy as np
    pcm = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', str(audio), '-ac', '1',
         '-ar', '16000', '-f', 'f32le', 'pipe:1'],
        check=True, capture_output=True).stdout
    samples = np.frombuffer(pcm, dtype='<f4')
    transcript, info = model.transcribe(samples, language=language,
                                        word_timestamps=True, vad_filter=False)
    recognized = [{'word': w.word, 'start': float(w.start), 'end': float(w.end)}
                   for segment in transcript for w in (segment.words or []) if key(w.word)]
    if audio_digest(audio)!=fingerprint:
        raise SystemExit('Narration changed during local alignment')
    script_words = ' '.join(s['text'] for s in segments).split()
    words, ratio = align(script_words, recognized, float(manifest['master']['durationSec']))
    output = Path(args.output)
    if output.exists():
        raise SystemExit(f'Refusing to overwrite {output}')
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({'method': 'faster-whisper-estimate', 'model': str(model_path),
                                  'audio': str(audio), 'audioSha256': fingerprint, 'matchedFraction': ratio,
                                  'language': info.language, 'words': words}, ensure_ascii=False, indent=2),
                      encoding='utf-8')
    print(json.dumps({'output': str(output), 'words': len(words), 'matchedFraction': ratio}))


if __name__ == '__main__':
    main()
