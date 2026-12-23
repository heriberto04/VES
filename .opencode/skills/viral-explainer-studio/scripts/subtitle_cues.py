"""Minimal SRT parsing and speaker labels for burned captions.

Caption text is narration text: Spanish accents, ñ and opening ¿¡ are
preserved exactly as authored (UTF-8 in, UTF-8 out) and never folded --
folding is only for filenames (see publish_metadata.slugify).
"""
import re
from pathlib import Path

# The narrator is the default voice and gets no caption label, in either
# language. Character speakers keep their name label ("María: …") so a
# multi-voice Spanish video reads correctly with the sound off.
NARRATOR_LABELS = {
    'narrator', 'narrador', 'narradora', 'el narrador', 'la narradora',
    'voz en off', 'voiceover', 'voice-over',
}


def is_narrator_label(speaker):
    return str(speaker or '').strip().casefold() in NARRATOR_LABELS


def speaker_label(speaker, speaker_name=None):
    """Caption prefix for one speaker: 'Name: ' or '' for the narrator.

    ``speaker_name`` (the character's display name, accents intact)
    wins over the raw speaker id; an id-only label is tidied
    ('maria-jose' -> 'Maria jose' -- display names should be supplied
    when the accent matters). The narrator, however named in Spanish
    or English ('narrator', 'Narrador', 'La Narradora'), gets no label.
    """
    name = str(speaker_name or '').strip()
    if is_narrator_label(speaker) or is_narrator_label(name):
        return ''
    if not name:
        name = re.sub(r'[-_]+', ' ', str(speaker or '').strip())
        name = name[:1].upper() + name[1:] if name else ''
    return f'{name}: ' if name else ''


def cue_text(text, speaker=None, speaker_name=None):
    """One caption cue's text with its speaker label, text untouched."""
    return speaker_label(speaker, speaker_name) + str(text or '').strip()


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
