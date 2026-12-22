"""Ensure timing estimates refer to the narration actually being rendered."""
import filecmp
import hashlib
from pathlib import Path


def audio_digest(path):
    digest=hashlib.sha256()
    with Path(path).open('rb') as audio:
        for chunk in iter(lambda: audio.read(1024*1024),b''):
            digest.update(chunk)
    return digest.hexdigest()


def verify_alignment_audio(alignment, project):
    reference=Path(alignment.get('audio') or '')
    master=Path(project)/'production'/'narration'/'narration-master.wav'
    recorded=alignment.get('audioSha256')
    if recorded:
        if not master.is_file() or audio_digest(master)!=recorded:
            raise ValueError('Alignment audio differs from the project narration master')
        return
    if not reference.is_file() or not master.is_file() or not filecmp.cmp(reference,master,shallow=False):
        raise ValueError('Alignment audio differs from the project narration master')
