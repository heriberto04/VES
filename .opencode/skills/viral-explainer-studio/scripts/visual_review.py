"""Build an encoded-frame review package; editorial judgments stay unscored."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageChops, ImageDraw, ImageStat
from illustration_similarity import construction_signature, encoded_signature, distance, adjacent_repeat_run

CRITERIA = ('Scene detail', 'Animation quality', 'Script-to-visual relevance', 'Scene variety',
            'Composition', 'Typography', 'Visual consistency', 'Motion quality', 'Professional appearance')


def intersects(a,b):
    return a['x'] < b['x']+b['w'] and b['x'] < a['x']+a['w'] and a['y'] < b['y']+b['h'] and b['y'] < a['y']+a['h']


def encoded_frames(video, samples, width):
    # Seek within the GOP for each shot. Samples stay chronological but the
    # report never claims to have inspected the intervening video.
    for time in samples:
        result = subprocess.run(['ffmpeg','-v','error','-ss',f'{time:.6f}','-i',str(video),
                                 '-an','-frames:v','1','-vf',f'scale={width}:-2',
                                 '-threads','1','-c:v','png','-f','image2pipe','-'],
                                capture_output=True, check=True)
        yield Image.open(io.BytesIO(result.stdout)).convert('RGB')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--project', required=True, type=Path)
    parser.add_argument('--format', required=True, choices=['short-form','long-form'])
    parser.add_argument('--quality', default='production', choices=['preview','production'])
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    portrait = args.format == 'short-form'
    tag = 'short' if portrait else 'long'
    project = args.project
    timeline = json.loads((project / f'production/timeline.{tag}.json').read_text(encoding='utf8'))
    suffix = '-preview' if args.quality == 'preview' else ''
    if suffix:
        video = project / f'output/final-{args.format}{suffix}.mp4'
    else:
        from publish_metadata import final_video_path
        video = final_video_path(project, args.format)
    report = json.loads((project / f'reports/render-{args.format}-{args.quality}.json').read_text(encoding='utf8'))
    digest=hashlib.sha256()
    with video.open('rb') as stream:
        for chunk in iter(lambda:stream.read(1024*1024),b''):
            digest.update(chunk)
    if digest.hexdigest()!=report['finalSha256']:
        raise ValueError('Encoded video differs from its render report')
    out = args.out or project / 'reports' / 'encoded-visual-review'
    out.mkdir(parents=True, exist_ok=False)
    layouts = {scene['id']: scene['layout'] for scene in report['scenes']}
    caption_samples = {scene['id']: scene.get('layoutSamples',[]) for scene in report['scenes']}
    if (report['renderHeight']>report['renderWidth']) != portrait or not report['completeTimeline']:
        raise ValueError('Expected a complete render in the requested orientation')
    photos, findings, fingerprints, encoded = [], [], {}, []
    for index, scene in enumerate(timeline['scenes']):
        start = scene['startSec']
        duration = scene['durationSec']
        sample_times = [start+duration*f for f in (.15,.50,.85)]
        frames = list(encoded_frames(video, sample_times, 240 if portrait else 352))
        differences = [round(sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3,2)
                       for a,b in zip(frames,frames[1:])]
        signature = construction_signature(scene)
        same_as = fingerprints.setdefault(signature,scene['id'])
        flags = []
        if max(differences) < 1:
            flags.append('little pixel change between samples; review motion')
        if same_as != scene['id']:
            flags.append(f'visual construction repeated from {same_as}')
        layout = layouts.get(scene['id'],{})
        subject_region=(layout.get('regions') or {}).get('visual')
        signatures=[encoded_signature(frame,subject_region,report['renderWidth'],report['renderHeight']) for frame in frames]
        distances=[sum(distance(a,b) for a,b in zip(signatures,prior))/len(signatures) for _,prior in encoded]
        nearest=min(range(len(distances)),key=distances.__getitem__) if distances else None
        near=nearest is not None and distances[nearest]<=.055
        previous_distance=distances[-1] if distances else None
        if near:
            flags.append(f'near-identical sampled image to {encoded[nearest][0]}')
        encoded.append((scene['id'],signatures))
        if layout.get('valid') is not True:
            flags.append('layout invalid or not measured')
        for sample in caption_samples.get(scene['id'],[]):
            caption = sample.get('caption')
            regions = (sample.get('layout') or {}).get('regions',{})
            if not caption:
                continue
            for label in ('visual','headline','support'):
                if regions.get(label) and intersects(regions[label],caption):
                    flags.append(f'Caption intersects {label} region at {sample["timeSec"]}s')
            safe_bottom = report['renderHeight']*(.83 if portrait else .94)
            if caption['x'] < report['renderWidth']*.06 or caption['x']+caption['w'] > report['renderWidth']*.94 or caption['y']+caption['h'] > safe_bottom:
                flags.append(f'Caption outside safe margins at {sample["timeSec"]}s')
        findings.append({'scene':scene['id'], 'narration':scene.get('narration'),
                         'style':scene.get('visualStyle'), 'motionPixelDelta':differences,
                         'constructionRepeated':same_as!=scene['id'],
                         'nearestEncodedScene':encoded[nearest][0] if nearest is not None else None,
                         'nearestDistance':round(distances[nearest],5) if nearest is not None else None,
                         'nearIdentical':near,
                         'previousNearIdentical':previous_distance is not None and previous_distance<=.055,
                         'layoutIssues':layout.get('issues',[]),'flags':flags,'times':sample_times})
        photos.append((scene['id'], sample_times, frames))
    width,height = photos[0][2][0].size
    for offset in range(0,len(photos),8):
        batch = photos[offset:offset+8]
        sheet = Image.new('RGB',(3*width,len(batch)*(height+22)), '#101923')
        draw = ImageDraw.Draw(sheet)
        for row,(scene_id,times,frames) in enumerate(batch):
            y = row*(height+22)
            for col,(time,frame) in enumerate(zip(times,frames)):
                x = col*width
                draw.text((x+6,y+4),f'{scene_id} / {time:.2f}s',fill='white')
                sheet.paste(frame,(x,y+22))
        sheet.save(out/f'contact-sheet-{offset//8+1:02}.jpg',quality=92)
    scorecard = {'status':'review-required', 'video':str(video), 'renderSha256':report['finalSha256'],
                 'criteria':{key:{'status':'not-reviewed','score':None,'evidence':[]} for key in CRITERIA},
                 'scenes':findings}
    structural=sum(not scene['constructionRepeated'] for scene in findings)
    image_distinct=sum(not scene['nearIdentical'] for scene in findings)
    similarity={'scenes':len(findings),'structurallyDistinct':structural,'encodedDistinct':image_distinct,
                'structuralDistinctFraction':round(structural/len(findings),4),
                'encodedDistinctFraction':round(image_distinct/len(findings),4),
                'longestAdjacentNearIdenticalRun':adjacent_repeat_run(scene['previousNearIdentical'] for scene in findings),
                'encodedThreshold':.055,'targetFraction':.8,
                'notes':'Structural fingerprints ignore labels and style. Encoded distances compare three luminance/edge crops. Human review determines meaningful difference; image scores may flag continuity or miss translated duplicates.',
                'perScene':[{k:s[k] for k in ('scene','constructionRepeated','nearestEncodedScene','nearestDistance','nearIdentical','previousNearIdentical')} for s in findings]}
    (out/'similarity.json').write_text(json.dumps(similarity,indent=2),encoding='utf8')
    (out/'scorecard.json').write_text(json.dumps(scorecard,indent=2),encoding='utf8')
    print(json.dumps({'output':str(out),'scenes':len(findings),'images':3*len(findings),
                      'flaggedScenes':sum(bool(scene['flags']) for scene in findings)}))


if __name__ == '__main__':
    main()
