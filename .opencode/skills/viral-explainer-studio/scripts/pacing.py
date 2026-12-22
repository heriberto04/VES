"""Conservative review-required fallbacks for overly long aligned scenes."""
import re


def fallback_scene_type(text):
    lower=text.lower()
    has=lambda pattern: bool(re.search(pattern,lower))
    if has(r'\b(solar|sun)\b') and has(r'\batmosphere\b'):
        return 'solar-activity'
    if has(r'\b(reentry|re-entry|descent)\b'):
        return 'reentry'
    if has(r'\b(track|tracking|radar|ground stations)\b'):
        return 'tracking'
    if has(r'\b(reboost|boosting|boost|thrusters?|propellant)\b'):
        return 'reboost'
    if has(r'\bdrag\b') and has(r'\b(air|atmosphere|particles|satellite)\b'):
        return 'drag'
    if has(r'\borbit\b') and has(r'\b(gravity|speed|sideways|falling)\b'):
        return 'orbit'
    if has(r'\b(satellites?|orbits?|earth)\b'):
        return 'space'
    return 'kinetic'


def split_long_scenes(scenes, words, master_duration, max_seconds):
    if max_seconds <= 0:
        raise ValueError('Maximum scene duration must be positive')
    all_text = ' '.join(str(scene.get('narration') or '') for scene in scenes).split()
    if not all_text or [w.get('text') for w in words] != all_text:
        raise ValueError('Alignment does not exactly match storyboard narration')
    output, offset = [], 0
    for scene in scenes:
        tokens = str(scene.get('narration') or '').split()
        if not tokens:
            raise ValueError('Every scene needs narration for aligned splitting')
        end = offset+len(tokens)
        scene_start = 0.0 if offset == 0 else float(words[offset]['startSec'])
        scene_end = float(words[end]['startSec']) if end < len(words) else master_duration
        if scene_end-scene_start <= max_seconds:
            output.append(scene)
            offset = end
            continue
        part, begin = 1, offset
        while begin < end:
            begin_time = scene_start if begin == offset else float(words[begin]['startSec'])
            candidates = [i for i in range(begin+1, end)
                          if float(words[i]['startSec'])-begin_time <= max_seconds]
            if not candidates:
                cut = min(begin+1, end)
            elif scene_end-begin_time <= max_seconds:
                cut = end
            else:
                sentence_ends = [i for i in candidates if re.search(r'[.!?]["\']?$', words[i-1]['text'])]
                cut = sentence_ends[-1] if sentence_ends else candidates[-1]
            text = ' '.join(w['text'] for w in words[begin:cut])
            first_sentence = re.split(r'(?<=[.!?])\s+', text, maxsplit=1)[0]
            headline = first_sentence
            scene_type=fallback_scene_type(text)
            output.append({'id': f"{scene.get('id','scene')}-auto-{part}",
                           'sourceSceneId': scene.get('id'),
                           'narration': text, 'heading': '',
                           'onScreenText': [headline], 'type': scene_type,
                           'visualDescription': 'Automatically selected fallback; editorial visual direction required.',
                           'needsEditorialReview': True})
            part += 1
            begin = cut
        offset = end
    return output
