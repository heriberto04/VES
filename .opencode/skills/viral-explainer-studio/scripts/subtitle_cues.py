"""Minimal SRT parsing for synchronized, locally burned captions."""
import re
from pathlib import Path


def read_srt(path):
    text = Path(path).read_text(encoding='utf-8-sig').replace('\r\n', '\n').strip()
    pattern = re.compile(r'^(\d+):(\d\d):(\d\d),(\d\d\d)\s*-->\s*(\d+):(\d\d):(\d\d),(\d\d\d)$')
    cues = []
    for block in re.split(r'\n\s*\n', text):
        lines = block.splitlines()
        if len(lines) < 3:
            raise ValueError('Invalid SRT cue')
        match = pattern.match(lines[1].strip())
        if not match:
            raise ValueError('Invalid SRT timestamp')
        parts = list(map(int, match.groups()))
        def seconds(x):
            return x[0]*3600+x[1]*60+x[2]+x[3]/1000
        start, end = seconds(parts[:4]), seconds(parts[4:])
        content = ' '.join(line.strip() for line in lines[2:] if line.strip())
        if not content or start >= end or (cues and start < cues[-1]['end']-0.001):
            raise ValueError('Invalid, empty, or overlapping SRT cue')
        cues.append({'start': start, 'end': end, 'text': content})
    if not cues:
        raise ValueError('No SRT cues')
    return cues
