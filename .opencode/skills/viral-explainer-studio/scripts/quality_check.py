import json, os, sys, subprocess, argparse, datetime, re, hashlib
from pathlib import Path

parser=argparse.ArgumentParser()
parser.add_argument('--project', required=True)
parser.add_argument('--format', choices=['long-form','short-form'], required=True)
parser.add_argument('--video', default=None)
parser.add_argument('--quality', choices=['preview','production'], default='production')
parser.add_argument('--report', default=None, help='Optional report path; use to preserve earlier reports')
parser.add_argument('--subtitle-mode',choices=['burned','selectable','none'],default=None)
args=parser.parse_args()
proj=os.path.abspath(args.project)
if args.video:
    video=args.video
elif args.quality=='preview':
    video=os.path.join(proj,'output',f'final-{args.format}-preview.mp4')
else:
    # Production export lives under its SEO slug name after ensure_publish;
    # resolve instead of assuming final-<format>.mp4.
    sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
    from publish_metadata import final_video_path
    video=str(final_video_path(proj,args.format))
report={'project':os.path.basename(proj),'createdAt':datetime.datetime.now().isoformat(),'passed':True,'reviewRequired':False,'checks':[]}
def add(id,cat,status,severity,message,evidence='',suggestedFix=''):
    report['checks'].append({'id':id,'category':cat,'status':status,'severity':severity,'message':message,'evidence':evidence,'suggestedFix':suggestedFix,'corrected':False})
    if status=='fail' and severity in ('critical','high'): report['passed']=False
    if status=='warn': report['reviewRequired']=True

# exists
if not os.path.exists(video):
    add('video.exists','video','fail','critical','Output video missing',video,'Render video'); 
else:
    add('video.exists','video','pass','critical','Output video exists',video)
    probe=subprocess.run(['ffprobe','-v','error','-print_format','json','-show_format','-show_streams',video],capture_output=True,text=True,encoding='utf-8',errors='replace')
    if probe.returncode!=0:
        add('video.ffprobe','video','fail','critical','ffprobe failed',probe.stderr[-500],'Re-render')
    else:
        info=json.loads(probe.stdout); fmt=info.get('format',{}); streams=info.get('streams',[])
        v=next((s for s in streams if s.get('codec_type')=='video'),None)
        a=next((s for s in streams if s.get('codec_type')=='audio'),None)
        embedded_subtitles=next((s for s in streams if s.get('codec_type')=='subtitle'),None)
        dur=float(fmt.get('duration') or 0)
        low,high=(300,900) if args.format=='long-form' else (30,90)
        duration_ok=(low <= dur <= high) if args.quality=='production' else dur>1
        add('video.duration','video','pass' if duration_ok else 'fail','critical',f'Duration {dur:.2f}s',f'production range {low}–{high}s' if args.quality=='production' else str(dur))
        if v:
            w=int(v.get('width') or 0); h=int(v.get('height') or 0)
            exp=(1920,1080) if args.format=='long-form' else (1080,1920)
            if args.quality=='preview':
                exp=(1280,720) if args.format=='long-form' else (720,1280)
            ok = (w,h)==exp
            if not ok and args.quality=='preview' and ((args.format=='long-form' and (w,h)==(1920,1080)) or (args.format=='short-form' and (w,h)==(1080,1920))):
                ok=True
            add('video.resolution','video','pass' if ok else 'fail','critical',f'Resolution {w}x{h}',f'expected {exp} (quality={args.quality})')
            fps=v.get('avg_frame_rate','0/1')
            try:
                num,den=fps.split('/'); fpsv=float(num)/float(den) if float(den)!=0 else 0
            except: fpsv=0
            add('video.fps','video','pass' if abs(fpsv-24)<0.001 else 'fail','critical',f'FPS {fpsv:.2f}',fps)
            add('video.codec','video','pass' if v.get('codec_name')=='h264' else 'fail','critical',f"Codec {v.get('codec_name')}")
            # Compact-encode budget: warn (never fail) when the MP4 is
            # far above the capped-VBR budget for its duration/resolution
            # (~86 MB expected at 424.6 s 1080p24; budget upper ~98 MB).
            try:
                sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
                import turbo as _turbo
                size=os.path.getsize(video)
                budget=_turbo.size_budget_bytes(dur,w,h,24,args.quality)
                mb=size/1e6; per_min=mb/max(dur/60,0.001)
                over=size>budget*1.10
                add('video.size_budget','video','warn' if over else 'pass','medium',
                    f'File size {mb:.1f} MB ({per_min:.1f} MB/min); compact budget ~{budget/1e6:.1f} MB for {dur:.0f}s',
                    'capped-VBR target %.2f Mbps video + %d kbps AAC'%(_turbo.target_video_bitrate(w,h,24,args.quality)/1e6,_turbo.audio_bitrate(args.quality)//1000),
                    'Re-encode compact (scripts/compact_encode.py) without re-rendering' if over else '')
                report['fileSizeBytes']=size; report['sizeBudgetBytes']=budget
            except Exception as exc:
                add('video.size_budget','video','warn','medium','Size budget check unavailable',str(exc))
            frames=v.get('nb_frames')
            if frames and fpsv:
                expected=round(float(v.get('duration') or dur)*fpsv)
                add('video.frame_count','video','pass' if abs(int(frames)-expected)<=1 else 'fail','high',
                    f'{frames} declared frames; approximately {expected} expected', 'Container frame count; full decode is checked separately')
            else:
                add('video.frame_count','video','warn','high','Frame count unavailable')
        else:
            add('video.stream','video','fail','critical','No video stream')
        if a:
            add('audio.stream','audio','pass','critical','Audio stream present')
        else:
            add('audio.stream','audio','fail','critical','No audio stream','', 'Ensure narration/music muxed')
        if args.subtitle_mode=='none':
            add('subtitles.embedded','story','fail' if embedded_subtitles else 'pass','high',
                'Unexpected subtitle track present' if embedded_subtitles else 'No embedded subtitle track, as requested')
        else:
            add('subtitles.embedded','story','pass' if embedded_subtitles else 'warn','high',
                'Selectable subtitle track '+('present' if embedded_subtitles else 'missing'),
                'Separate subtitle files may still be supplied')
        # black/freeze/silence sample checks
        cmd=['ffmpeg','-xerror','-v','info','-i',video,'-af','silencedetect=n=-35dB:d=2,astats=metadata=0:reset=0','-vf','blackdetect=d=1:pix_th=0.10,freezedetect=n=-60dB:d=2','-f','null','-']
        r=subprocess.run(cmd,capture_output=True,text=True,encoding='utf-8',errors='replace')
        txt=(r.stderr or '')
        add('media.decode','video','pass' if r.returncode==0 else 'fail','critical','Full media decode '+('succeeded' if r.returncode==0 else 'failed'),txt[-800:] if r.returncode else '')
        blacks=[l for l in txt.splitlines() if 'black_start' in l]
        freezes=[l for l in txt.splitlines() if 'freeze_start' in l]
        silences=[l for l in txt.splitlines() if 'silence_start:' in l]
        add('video.black','video','pass' if len(blacks)==0 else 'warn','medium',f'Black segments detected: {len(blacks)}','\n'.join(blacks[:3]))
        add('video.freeze','video','pass' if len(freezes)==0 else 'warn','medium',f'Freeze segments detected: {len(freezes)}','\n'.join(freezes[:3]))
        add('audio.silence','audio','pass' if len(silences)==0 else 'warn','medium',f'Silence segments detected: {len(silences)}','\n'.join(silences[:3]))
        # Loudness: warn-only (never fail the job on loudness alone).
        # Sound design mixes to -14 LUFS / -1 dBTP; narration-only
        # exports may sit outside and just get flagged for review.
        measured=None
        if a:
            try:
                sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
                from sound_design import measure_loudness
                measured=measure_loudness(video)
            except Exception:
                measured=None
        if measured:
            lufs=measured['integratedLufs']; tp=measured['truePeakDb']
            add('audio.loudness','audio','pass' if -16<=lufs<=-12 else 'warn','medium',
                f'Integrated loudness {lufs:.1f} LUFS','Target -14 LUFS (warn outside -16..-12)',
                'Re-mix sound design or normalize to -14 LUFS' if not -16<=lufs<=-12 else '')
            add('audio.true_peak','audio','pass' if tp<=-1 else 'warn','medium',
                f'True peak {tp:.1f} dBTP','Ceiling -1 dBTP',
                'Limit true peak to -1 dBTP' if tp>-1 else '')
            report['loudness']=measured
        elif a:
            add('audio.loudness','audio','warn','medium','Loudness could not be measured',
                'ffmpeg loudnorm analysis unavailable')
            add('audio.true_peak','audio','warn','medium','True peak could not be measured',
                'ffmpeg loudnorm analysis unavailable')
        peaks=re.findall(r'Peak level dB:\s*(-?(?:\d+(?:\.\d+)?|inf))',txt)
        if peaks:
            peak=max(float(value) for value in peaks)
            add('audio.peak','audio','pass' if peak < -0.1 else 'warn','high',f'Peak level {peak:.2f} dBFS', 'Sample peak only; not true-peak analysis')
        else:
            add('audio.peak','audio','warn','high','Audio peak could not be measured')

# narration manifest
man_path=os.path.join(proj,'production','narration','narration-manifest.json')
if os.path.exists(man_path):
    man=json.load(open(man_path,'r',encoding='utf-8-sig'))
    vname=man.get('voiceName'); lang=man.get('language')
    from local_settings import voice_name
    expected_voice=voice_name()
    add('narration.voice','audio','pass' if vname==expected_voice else 'fail','critical',f'Voice: {vname}')
    add('narration.language','audio','pass' if lang=='English' else 'fail','critical',f'Language: {lang}')
    segments=man.get('segments',[])
    bad=[s for s in segments if s.get('status')!='ok' or
         (s.get('voiceName') and s.get('voiceName')!=expected_voice) or
         (s.get('language') and s.get('language')!='English')]
    add('narration.segments','audio','pass' if segments and not bad else 'fail','critical',f'Segments: {len(segments)}; errors: {len(bad)}')
else:
    add('narration.manifest','audio','fail','critical','Narration manifest missing',man_path)

# subtitles
sub=os.path.join(proj,'production','subtitles',f'subtitles.{args.format}.srt')
add('subtitles.exists','story','pass' if os.path.exists(sub) or args.subtitle_mode=='none' else 'fail',
    'critical','Subtitle file '+('exists' if os.path.exists(sub) else ('not requested' if args.subtitle_mode=='none' else 'missing')),sub)
if os.path.exists(sub):
    content=open(sub,encoding='utf-8-sig').read()
    timing=re.findall(r'(\d\d):(\d\d):(\d\d),(\d\d\d)\s*-->\s*(\d\d):(\d\d):(\d\d),(\d\d\d)',content)
    def seconds(parts):
        h,m,s,ms=map(int,parts)
        return h*3600+m*60+s+ms/1000
    intervals=[(seconds(row[:4]),seconds(row[4:])) for row in timing]
    valid=bool(intervals) and all(0<=start<end and (i==0 or start>=intervals[i-1][1]-0.001) for i,(start,end) in enumerate(intervals))
    if 'dur' in locals():
        valid=valid and intervals[-1][1]<=dur+0.1
    add('subtitles.timing_bounds','story','pass' if valid else 'fail','critical',f'{len(intervals)} subtitle cues checked', 'Cue ordering and video duration only')
    if os.path.exists(man_path):
        cue_blocks=re.split(r'\n\s*\n',content.replace('\r\n','\n').strip())
        caption_text=' '.join(' '.join(block.splitlines()[2:]) for block in cue_blocks)
        caption_text=re.sub(r'<[^>]+>','',caption_text)
        narration_text=' '.join(str(s.get('text') or '') for s in man.get('segments',[]) if s.get('status')=='ok')
        text_ok=bool(narration_text.strip()) and caption_text.split()==narration_text.split()
        add('subtitles.text','story','pass' if text_ok else 'fail','high',
            'Subtitle text '+('matches' if text_ok else 'differs from')+' narration manifest',
            'This compares wording, not spoken-word timing')
    meta_path=os.path.join(proj,'production','subtitles',f'subtitles.{args.format}.meta.json')
    meta=json.load(open(meta_path,encoding='utf-8-sig')) if os.path.exists(meta_path) else {}
    if args.subtitle_mode!='none':
        add('subtitles.alignment','story','warn','high','Subtitle synchronization requires listening review against the actual narration',
            'Automatic timing method: '+str(meta.get('method') or 'unknown'))
    comparison_path=os.path.join(proj,'reports','alignment-comparison.json')
    if args.subtitle_mode!='none' and os.path.exists(comparison_path):
        comparison=json.load(open(comparison_path,encoding='utf-8-sig'))
        flagged=comparison.get('flaggedWords') or []
        if flagged:
            add('subtitles.alignment_disagreement','story','warn','high',
                f'{len(flagged)} words flagged by local timing comparison',comparison_path)
    if args.subtitle_mode!='none':
        positioning=('Inspect the text composited into the captured frames' if args.subtitle_mode=='burned'
                     else 'Selectable subtitle positioning depends on the player')
        add('subtitles.safe_area','story','warn','high','Subtitle display and safe areas require visual review',positioning)

if 'dur' in locals() and os.path.exists(man_path):
    master=float((man.get('master') or {}).get('durationSec') or 0)
    add('audio.duration_sync','audio','pass' if master and abs(dur-master)<=0.1 else 'fail','critical',f'Video {dur:.3f}s; narration {master:.3f}s', 'Duration comparison does not establish semantic alignment')
timeline_path=os.path.join(proj,'production',f"timeline.{'long' if args.format=='long-form' else 'short'}.json")
scenes=[]
if os.path.exists(timeline_path):
    timeline=json.load(open(timeline_path,encoding='utf-8-sig'))
    scenes=timeline.get('scenes') or []
    longest=max((float(s.get('durationSec') or 0) for s in scenes),default=0)
    add('scene.pacing','story','pass' if scenes and longest<=30 else 'warn','high',
        f'Longest scene {longest:.2f}s', 'Scenes longer than 30 seconds require editorial review')
    estimated=[s.get('id') for s in scenes if (s.get('scenePlan') or {}).get('timingSource') in ('narration-master-proportional','estimated','local-word-alignment-estimate')]
    if estimated:
        add('scene.alignment','story','warn','high',f'{len(estimated)} scenes use estimated timing',
            'Recognition-derived timing and matching total duration do not prove alignment with speech')
    editorial=[s.get('id') for s in scenes if s.get('needsEditorialReview')]
    if editorial:
        add('scene.editorial','story','warn','high',f'{len(editorial)} scenes require editorial review of the rendered visuals',
            ', '.join(editorial))
else:
    add('scene.timeline','story','warn','high','Timeline missing; scene continuity cannot be checked')

# A scene-midpoint diagnostic is evidence for primary layout regions only, not
# proof that moving artwork or captions are safe throughout the video.
render_report_path=os.path.join(proj,'reports',f'render-{args.format}-{args.quality}.json')
layout_report=None
if os.path.exists(render_report_path) and os.path.exists(video):
    with open(render_report_path,encoding='utf-8-sig') as f:
        candidate=json.load(f)
    digest=hashlib.sha256()
    with open(video,'rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''): digest.update(chunk)
    if (candidate.get('finalSha256')==digest.hexdigest() and candidate.get('completeTimeline')
            and candidate.get('format')==args.format and candidate.get('quality')==args.quality):
        layout_report=candidate
if layout_report is None:
    add('visual.layout','video','warn','high','Matching complete render layout diagnostics unavailable',render_report_path)
else:
    layouts=layout_report.get('scenes') or []
    bad=[s for s in layouts if (s.get('layout') or {}).get('valid') is not True]
    expected_ids=[s.get('id') for s in scenes]
    if not layouts or [s.get('id') for s in layouts]!=expected_ids:
        add('visual.layout','video','warn','high','Layout diagnostics do not cover the complete timeline',render_report_path)
    elif bad:
        add('visual.layout','video','fail','high',f'{len(bad)} scenes have failed or unavailable layout diagnostics',
            ', '.join(str(s.get('id')) for s in bad))
    else:
        add('visual.layout','video','pass','medium',f'{len(layouts)} scene midpoint primary-region checks passed',
            'Does not validate moving graphics, captions, semantic accuracy, or visual quality')
    sampled_geometry=[]
    grounding_errors=[]
    animation_placement_errors=[]
    caption_samples=0
    caption_intersections=[]
    for scene in layouts:
        for sample in scene.get('layoutSamples',[]):
            layout=sample.get('layout') or {}
            geometry=layout.get('geometry') or {}
            if any(issue.get('code')=='illustration-placement' for issue in layout.get('issues',[])):
                animation_placement_errors.append(f"{scene['id']}@{sample['timeSec']}s")
            for rig in geometry.get('rigged',[]):
                sampled_geometry.append(rig)
                if len(rig.get('wheels',[]))!=2 or any(abs(w['y']+w['r']-rig['groundY'])>.05
                                                        for w in rig['wheels']):
                    grounding_errors.append(f"{scene['id']}:{rig['id']}@{sample['timeSec']}s")
            caption=sample.get('caption')
            if not caption:
                continue
            caption_samples+=1
            for region in layout.get('illustrationLabels',[]):
                if (caption['x']<region['x']+region['w'] and region['x']<caption['x']+caption['w']
                        and caption['y']<region['y']+region['h'] and region['y']<caption['y']+caption['h']):
                    caption_intersections.append(f"{scene['id']}@{sample['timeSec']}s")
    if sampled_geometry:
        add('visual.vehicle_integrity','video','fail' if grounding_errors else 'pass','high',
            f'{len(sampled_geometry)} rendered rig samples; {len(grounding_errors)} ground-plane violations',
            ', '.join(grounding_errors[:10]) if grounding_errors else 'Both tires meet the same projected ground line in each sample')
    if animation_placement_errors:
        add('visual.animation_bounds','video','fail','high',
            f'{len(animation_placement_errors)} sampled compositions have an out-of-frame object',
            ', '.join(animation_placement_errors[:10]))
    if caption_samples:
        add('subtitles.illustration_clearance','story','fail' if caption_intersections else 'pass','high',
            f'{caption_samples} sampled caption layouts; {len(caption_intersections)} intersections with illustration labels',
            ', '.join(caption_intersections[:10]) if caption_intersections else 'Sample-based; not a guarantee for every frame')
if layout_report is not None:
    recorded=layout_report.get('sourceSha256')
    if not isinstance(recorded,dict):
        add('render.inputs','video','warn','high','Render input provenance is unavailable',
            'Earlier render reports did not record input checksums')
    else:
        paths={'timeline':timeline_path,
               'narration':os.path.join(proj,'production','narration','narration-master.wav')}
        if layout_report.get('subtitleMode')!='none':
            paths['subtitles']=sub
        def source_digest(path):
            if not os.path.isfile(path): return None
            digest=hashlib.sha256()
            with open(path,'rb') as f:
                for chunk in iter(lambda:f.read(1024*1024),b''): digest.update(chunk)
            return digest.hexdigest()
        matching=all(name in recorded and recorded[name]==source_digest(path) for name,path in paths.items())
        add('render.inputs','video','pass' if matching else 'fail','high',
            'Render inputs match recorded sources' if matching else 'Render inputs changed since this video was rendered',
            'Compares timeline, narration, and included subtitle sources')
        from lemo_media import ART_STYLES, MEDIA_STYLES, scene_artwork, scene_media, source_fingerprints
        asset_scenes=[s for s in scenes if (s.get('lemo') or {}).get('style') in ART_STYLES|MEDIA_STYLES]
        if asset_scenes:
            try:
                project=Path(proj)
                expected=source_fingerprints(scene_media(project,asset_scenes),scene_artwork(project,asset_scenes))
            except (ValueError,OSError,KeyError,TypeError,subprocess.TimeoutExpired) as exc:
                add('render.assets','video','fail','high','A rendered evidence or artwork source is unavailable',str(exc))
            else:
                if not all(name in recorded for name in expected):
                    add('render.assets','video','warn','high','This export predates evidence and artwork verification')
                else:
                    same=all(recorded[name]==value for name,value in expected.items())
                    add('render.assets','video','pass' if same else 'fail','high',
                        'Local asset inputs match the export' if same else 'Evidence or artwork has changed since export')
if args.subtitle_mode:
    if layout_report is None:
        add('subtitles.mode','story','warn','high','Caption mode lacks matching render evidence',render_report_path)
    else:
        expected_burned=args.subtitle_mode=='burned'
        expected_embedded=args.subtitle_mode!='none'
        mode_ok=(layout_report.get('subtitleMode')==args.subtitle_mode
                 and layout_report.get('subtitlesBurned') is expected_burned
                 and layout_report.get('subtitlesEmbedded') is expected_embedded
                 and bool(locals().get('embedded_subtitles')) is expected_embedded)
        add('subtitles.mode','story','pass' if mode_ok else 'fail','high',
            f'Requested caption mode: {args.subtitle_mode}',
            'Matching render report and probed subtitle streams; visual inspection is still needed')
add('visual.review','video','warn','high','Readability, scene continuity and artifacts require visual review')

report['summary']={'total':len(report['checks']),'passed':len([c for c in report['checks'] if c['status']=='pass']),'failed':len([c for c in report['checks'] if c['status']=='fail']),'warnings':len([c for c in report['checks'] if c['status']=='warn'])}
out=args.report or os.path.join(proj,'reports','quality-report.json')
os.makedirs(os.path.dirname(os.path.abspath(out)),exist_ok=True)
json.dump(report, open(out,'w',encoding='utf-8'), indent=2)
print(out)
print('PASSED', report['passed'])
sys.exit(0 if report['passed'] else 2)
