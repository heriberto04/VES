"""Measure the exported audio against the original VoiceStudio segments.

A waveform match verifies the placement of speech, not the meaning of a shot.
The scene schedule and the word estimates are recorded separately.
"""
import math
from pathlib import Path
import subprocess

import numpy as np


RATE = 24000


def _decode(path, seconds=None):
    # Decode the soundtrack once, without seeking through video keyframes.
    command = ['ffmpeg', '-v', 'error', '-i', str(path), '-map', '0:a:0']
    if seconds is not None:
        command += ['-t', str(seconds)]
    raw = subprocess.run(
        [*command, '-vn', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', 'pipe:1'],
        capture_output=True, check=True, timeout=120).stdout
    return np.frombuffer(raw, dtype='<f4')


def _measure_offset(audio, segment, expected):
    """Find the best local match within a 150 ms window around the scene."""
    source = _decode(segment, 1)
    first = max(0, round((expected - .15) * RATE))
    last = round((expected + .15) * RATE) + len(source)
    start = first / RATE
    rendered = audio[first:last]
    if len(source) < RATE // 10 or len(rendered) < len(source) or np.std(source) < .001:
        raise ValueError('Insufficient speech to check the exported soundtrack.')
    size = 1 << (len(rendered) + len(source) - 1).bit_length()
    correlation = np.fft.irfft(
        np.fft.rfft(rendered, size) * np.conjugate(np.fft.rfft(source, size)), size)
    index = int(np.argmax(correlation[:len(rendered) - len(source) + 1]))
    observed = rendered[index:index + len(source)]
    if np.std(observed) < .001:
        raise ValueError('The exported audio is silent at an expected speech onset.')
    match = float(np.corrcoef(source, observed)[0, 1])
    return {'offsetMs': round((start + index / RATE - expected) * 1000, 3),
            'correlation': round(match, 5)}


def audit(video, scenes, manifest, fps):
    """Check scene starts in the final MP4, including encoder and mux delay."""
    sources = {}
    for segment in manifest.get('segments', []):
        if segment.get('beatId') and segment.get('file'):
            sources.setdefault(segment['beatId'], Path(segment['file']))
    audio = _decode(video)
    checks = []
    for scene in scenes:
        beat = scene['id']
        if beat not in sources:
            raise ValueError(f'No audio segment for {beat}')
        start = float(scene['startSec'])
        measured = _measure_offset(audio, sources[beat], start)
        # Timeline JSON is rounded to milliseconds. The clock carries exact
        # boundaries; include an exact frame number where the renderer supplied it.
        frame = scene.get('startFrame', math.ceil(start * fps - 1e-8))
        cues = [dict(cue, frame=math.ceil(cue['audioSec'] * fps - 1e-8))
                for cue in scene.get('motionCues', [])]
        checks.append({'beatId': beat, 'startSec': start, 'startFrame': frame,
                       'motionCues': cues, **measured})
    return checks
