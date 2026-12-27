"""Inspect the delivered Film MP4 against its silent picture and render geometry."""
import hashlib
import json
import math
import re
import subprocess
from contextlib import contextmanager
from pathlib import Path

from PIL import Image, ImageChops, ImageStat


def digest(path):
    sha = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            sha.update(block)
    return sha.hexdigest()


@contextmanager
def decoded(path, size):
    # Stream in presentation order. Avoid seeking or retaining the entire movie.
    w, h = size
    command = ['ffmpeg', '-v', 'error', '-i', str(path), '-map', '0:v:0',
               '-vf', f'scale={w}:{h}:flags=area,format=gray', '-fps_mode', 'passthrough',
               '-f', 'rawvideo', '-']
    with subprocess.Popen(command, stdout=subprocess.PIPE) as process:
        def frames():
            while data := process.stdout.read(w * h):
                if len(data) != w * h:
                    raise ValueError('Incomplete decoded frame')
                yield Image.frombytes('L', size, data)
        try:
            yield frames()
        finally:
            process.stdout.close()
            if process.wait():
                raise ValueError(f'Cannot decode {path}')


def cues(srt, fps):
    def frame(parts):
        h, m, s, ms = map(int, parts)
        return math.ceil(((h * 60 + m) * 60 + s + ms / 1000) * fps - 1e-8)
    pattern = r'(\d+):(\d+):(\d+),(\d+)\s*-->\s*(\d+):(\d+):(\d+),(\d+)'
    return [(frame(row[:4]), frame(row[4:]))
            for row in re.findall(pattern, srt.read_text(encoding='utf-8-sig'))]


def caption_box(picture, final, zone):
    """Locate contrast changes from burn-in, including the outline on white art."""
    delta = ImageChops.difference(picture, final)
    mask = delta.point(lambda value: 255 if value >= 65 else 0)
    w, h = final.size
    top = max(0, zone['topPx'] // 3 - 12)
    bottom = min(h, zone['bottomPx'] // 3 + 12)
    band = mask.crop((0, top, w, bottom))
    if band.histogram()[255] < 12:
        return None
    x, y, right, end = band.getbbox()
    return dict(x=x * 3, y=(top + y) * 3, w=(right - x) * 3, h=(end - y) * 3)


def overlap(a, b):
    return all(a[key] < b[key] + b[length] and b[key] < a[key] + a[length]
               for key, length in [('x', 'w'), ('y', 'h')])


def inspect_geometry(sample, caption, zone):
    issues = []
    viewport = dict(x=0, y=0, w=zone['width'], h=zone['height'])
    for box in sample.get('labels') or []:
        if (box['x'] < 0 or box['y'] < 0 or box['x'] + box['w'] > viewport['w']
                or box['y'] + box['h'] > viewport['h']):
            issues.append('clipped-label')
        if caption and overlap(box, caption):
            issues.append('caption-overlap')
    subjects = sample.get('subjects') or []
    if sample.get('subjects') == []:
        issues.append('missing-subject')
    if subjects and not any(overlap(box, viewport) for box in subjects):
        issues.append('subject-outside-frame')
    if caption and any(overlap(box, caption) for box in subjects):
        issues.append('caption-over-subject')
    if sample.get('valid') is False:
        issues.append('invalid-layout')
    return sorted(set(issues))


def audit(project, final, silent, srt, mode, orientation, fps, scenes, clock, segments):
    from film_mode import caption_safe_zone
    zone = caption_safe_zone(orientation)
    size = zone['width'] // 3, zone['height'] // 3
    samples = {row['frame']: row for segment in segments for row in segment.get('samples', [])}
    timeline = Path(project) / 'production' / ('timeline.short.json' if orientation == 'vertical'
                                               else 'timeline.long.json')
    intervals = cues(srt, fps) if mode == 'burned' else []
    transitions = {}
    for index, span in enumerate(clock[1:], 1):
        start = math.ceil(span['audioStart'] * fps - 1e-8)
        kind = scenes[index - 1].get('transitionToNext') or 'cut'
        if isinstance(kind, dict):
            kind = kind['type']
        transitions[start] = dict(frame=start, kind=kind, beatId=scenes[index]['beatId'])
    cue_frames = {max(start, (start + end - 1) // 2) for start, end in intervals}
    report = dict(finalSha256=digest(final), orientation=orientation, fps=fps,
                  subtitleMode=mode, samples=[], transitions=list(transitions.values()),
                  issues=[], decodedFrames=0, expectedFrames=sum(s['outputFrames'] for s in segments))
    report['timelineSha256'] = digest(timeline)
    if intervals:
        report['subtitleSha256'] = digest(srt)
    issues = report['issues']
    previous = None
    pending = None
    active = 0
    with decoded(silent, size) as source, decoded(final, size) as video:
        for n, frame in enumerate(video):
            picture = next(source, None)
            if picture is None:
                issues.append(dict(frame=n, code='extra-frame'))
                break
            report['decodedFrames'] += 1
            while active < len(intervals) and intervals[active][1] <= n:
                active += 1
            showing = active < len(intervals) and intervals[active][0] <= n
            if n in transitions and previous is not None:
                pending = transitions[n]
                pending['observedFrame'] = None
            if pending is not None:
                # Compare the actual cut above the subtitle band to avoid
                # counting a caption change as a scene change.
                crop = (0, 0, size[0], zone['topPx'] // 3)
                delta = ImageChops.difference(previous.crop(crop), frame.crop(crop))
                change = ImageStat.Stat(delta).mean[0]
                start = pending['frame']
                if n == start:
                    pending['meanLumaChange'] = round(change, 3)
                if change >= 1:
                    pending['observedFrame'] = n
                    pending['delayFrames'] = n - start
                    if pending['kind'] == 'cut' and n > start:
                        issues.append(dict(frame=start, code='late-cut', delayFrames=n - start))
                    pending = None
                elif n - start >= math.ceil(fps * .5):
                    issues.append(dict(frame=start, code='transition-not-visible'))
                    pending = None
            previous = frame
            if n not in samples and n not in cue_frames and n not in transitions:
                continue
            sample = samples.get(n, {})
            box = caption_box(picture, frame, zone) if showing else None
            if showing and not box:
                issues.append(dict(frame=n, code='missing-caption-contrast'))
            if box and (box['x'] < 6 or box['x'] + box['w'] > zone['width'] - 6
                        or box['y'] < zone['topPx'] - 6
                        or box['y'] + box['h'] > zone['bottomPx'] + 6):
                issues.append(dict(frame=n, code='caption-outside-safe-area'))
            for code in inspect_geometry(sample, box, zone):
                issues.append(dict(frame=n, code=code))
            if sample.get('beatId') and sample['beatId'] != scenes[sample['scene']]['beatId']:
                issues.append(dict(frame=n, code='wrong-beat'))
            if ImageStat.Stat(frame).stddev[0] < 1:
                issues.append(dict(frame=n, code='flat-frame'))
            report['samples'].append(dict(frame=n, scene=sample.get('scene'), caption=box,
                                          labels=sample.get('labels'), subjects=sample.get('subjects')))
    if pending is not None:
        issues.append(dict(frame=pending['frame'], code='transition-not-visible'))
    if report['decodedFrames'] != report['expectedFrames']:
        issues.append(dict(code='frame-count'))
    if len({sample['scene'] for sample in samples.values()}) != len(scenes):
        issues.append(dict(code='incomplete-scene-sampling'))
    report['captionCues'] = len(intervals)
    report['scenesWithLabels'] = sorted({r['scene'] for r in report['samples'] if r['labels']})
    report['scenesWithSubjects'] = sorted({r['scene'] for r in report['samples'] if r['subjects']})
    target = Path(project) / 'reports' / 'film-visual.json'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(report, indent=2), encoding='utf-8')
    return report
