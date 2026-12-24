"""Run existing local production stages, reusing valid work without overwriting it."""
import argparse
import datetime
import filecmp
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import time
import wave
from pathlib import Path
from visual_styles import apply_selection, load_selection
import caption_fonts

SCRIPTS=Path(__file__).resolve().parent


def load(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def script_text(script):
    try:
        import dialogue
        if dialogue.is_dialogue(script):
            return dialogue.joined_narration(script)
    except Exception:
        pass
    text=str(script.get('narration') or '').strip()
    if text:
        return text
    units=script.get('scenes') or script.get('sections') or []
    return ' '.join(str(unit.get('narration') or '') for unit in units if isinstance(unit,dict)).strip()


# Shared Film planning pace: ~2.4 words/second, any duration from
# 10 s to 30 min in either orientation. The preflight estimates
# duration from word count so a script that cannot land in the QA
# range (or near its target durationSeconds) fails in seconds,
# before narration or rendering spend anything.
WORDS_PER_SECOND = 2.4
QA_DURATION_RANGE = (10, 1800)


def is_prepared_script(script, fmt, text):
    """True when the script is an unmodified prepared package.

    Prepared packages are exempt from the word-count preflight (the shade
    long-form package is 620 words, below the authored floor, yet must keep
    working exactly as shipped); authored scripts are not.
    """
    try:
        from dashboard_production import IDEAS, PACKAGED_BRIEFS, prepared_script
        from visual_styles import STYLES
    except Exception:
        return False
    title = str(script.get('title') or '')
    styles = {idea['style'] for idea in IDEAS}
    styles |= {style for style, _ in PACKAGED_BRIEFS.values()}
    styles |= set(STYLES)
    for style in styles:
        try:
            package = prepared_script(title, fmt, style)
        except Exception:
            continue
        if package and script_text(package).split() == text.split():
            return True
    return False


def duration_preflight(script, fmt, text, duration_seconds=None):
    """Fail early when the script cannot reach the QA duration range.

    QA accepts 10-1800 s in either orientation (vertical has no
    5-minute floor, horizontal may be 30 s). When the job/script
    carries a target durationSeconds, words must also land within
    +/-15% of duration x 2.4. Returns an error message, or None when
    production may proceed.
    """
    if is_prepared_script(script, fmt, text):
        return None
    words = len(text.split())
    estimate = words / WORDS_PER_SECOND
    low, high = QA_DURATION_RANGE
    target = duration_seconds
    if target is None and isinstance(script, dict):
        target = script.get('durationSeconds') \
            or script.get('targetDurationSec')
    if target is not None:
        try:
            target = int(round(float(target)))
        except (TypeError, ValueError):
            target = None
    if target is not None and low <= target <= high:
        word_low = round(target * WORDS_PER_SECOND * 0.85)
        word_high = round(target * WORDS_PER_SECOND * 1.15)
        if word_low <= words <= word_high:
            return None
        direction = 'Add' if words < word_low else 'Cut'
        return (
            f'Script is {words} words, about {estimate:.0f} s of '
            f'narration; a {target}s video requires {word_low}-'
            f'{word_high} words (about '
            f'{round(target * WORDS_PER_SECOND)} at 2.4 '
            f'words/second), so this render would miss its target '
            f'duration. {direction} narration in THIS project '
            '(writing/script.json) until it lands in that range, '
            'then resume the same job/project. Never create a -v2 or '
            'copy of the project to fix length.')
    if low <= estimate <= high:
        return None
    direction = 'Add' if estimate < low else 'Cut'
    return (
        f'Script is {words} words, about {estimate:.0f} s of narration; '
        f'production QA requires {low}-{high} s, so this render would '
        f'fail QA after rendering. {direction} narration in THIS project '
        f'(writing/script.json) until it estimates inside {low}-{high} s, '
        'then resume the same job/project. Never create a -v2 or copy of '
        'the project to fix length.')


def validate_documents(script, storyboard, fmt, style=None):
    """Schema + authored-brief validation for script/storyboard.

    When ``style`` is one of the 96 Film styles, every scene brief
    also passes the style-fidelity bounce (style_fidelity.py):
    validate_brief is called with style=/subject=/palette=/
    transition= taken from the authored declarations
    (visualContext.subject, scene/styleScene/visualBrief palette,
    transitionToNext -- never the director's scene.transition
    default). Callers pass style=None for prepared packages and
    legacy flows, which validate exactly as before."""
    try:
        import jsonschema
    except ImportError as exc:
        raise ValueError('jsonschema is required for production preflight; see requirements.txt') from exc
    for name,document in [('script',script),('storyboard',storyboard)]:
        schema=load(SCRIPTS.parent/'schemas'/f'{name}.schema.json')
        errors=list(jsonschema.Draft202012Validator(schema).iter_errors(document))
        if errors:
            error=errors[0]
            location='/'.join(str(part) for part in error.absolute_path) or name
            raise ValueError(f'{name} schema error at {location}: {error.message}')
    if script.get('format')!=fmt or storyboard.get('format')!=fmt or script.get('language') not in ('English','Spanish','en','es'):
        raise ValueError('Script and storyboard must match the requested format and language (English or Spanish)')
    scenes=storyboard.get('scenes') or []
    ids=[scene.get('id') for scene in scenes]
    if len(ids)!=len(set(ids)):
        raise ValueError('Storyboard scene IDs must be unique')
    board_text=' '.join(str(scene.get('narration') or '') for scene in scenes)
    if board_text.split()!=script_text(script).split():
        raise ValueError('Storyboard narration differs from the script')
    fidelity_style=None
    if style:
        import style_fidelity
        if style_fidelity.has_row(style):
            fidelity_style=style
    for index,scene in enumerate(scenes):
        context=scene.get('visualContext')
        fields=('scriptEvidence','setting','subject','action','background')
        if not isinstance(context,dict) or any(not isinstance(context.get(k),str) or not context[k].strip() for k in fields):
            raise ValueError(f"Scene {scene.get('id')} needs an authored visualContext: scriptEvidence, setting, subject, action and background")
        if ' '.join(context['scriptEvidence'].split()) not in ' '.join(scene['narration'].split()):
            raise ValueError(f"Scene {scene.get('id')} visualContext scriptEvidence must quote that scene's narration")
        from scene_briefs import validate_brief
        brief=scene.get('visualBrief') if isinstance(
            scene.get('visualBrief'),dict) else {}
        style_scene=scene.get('styleScene') if isinstance(
            scene.get('styleScene'),dict) else {}
        palette=(scene.get('palette') or scene.get('colors')
                 or style_scene.get('palette') or brief.get('palette'))
        transition=(scene.get('transitionToNext')
                    or style_scene.get('transition')
                    or style_scene.get('transitionToNext')
                    or brief.get('transition'))
        try:
            validate_brief(
                scene.get('visualBrief'), style=fidelity_style,
                subject=context.get('subject'), palette=palette,
                transition=transition,
                is_final=index==len(scenes)-1,
                scene_id=scene.get('id'))
        except ValueError as exc:
            raise ValueError(f"Scene {scene.get('id')}: {exc}") from exc


def validate_narration(manifest, audio, text):
    from local_settings import voice_name
    expected_voice=voice_name()
    if manifest.get('voiceName')!=expected_voice or manifest.get('language')!='English':
        raise ValueError('Existing narration does not use the required voice and language')
    segments=manifest.get('segments') or []
    if not segments or any(s.get('status')!='ok' or
        (not manifest.get('multiVoice') and s.get('voiceName') and s.get('voiceName')!=expected_voice) or
        (s.get('language') and s.get('language')!='English') for s in segments):
        raise ValueError('Existing narration has missing, failed or mismatched segments')
    if ' '.join(str(s.get('text') or '') for s in segments).split()!=text.split():
        raise ValueError('Existing narration wording differs from the script')
    result=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration:stream=codec_type',
                           '-of','json',str(audio)],capture_output=True,text=True,encoding='utf-8',errors='replace')
    if result.returncode:
        raise ValueError('Existing narration cannot be decoded by ffprobe')
    info=json.loads(result.stdout)
    duration=float((info.get('format') or {}).get('duration') or 0)
    recorded=float((manifest.get('master') or {}).get('durationSec') or 0)
    if not any(s.get('codec_type')=='audio' for s in info.get('streams',[])) or duration<=0 or abs(duration-recorded)>0.05:
        raise ValueError('Existing narration duration or audio stream is invalid')
    master=Path((manifest.get('master') or {}).get('file') or '')
    if not master.is_file() or not filecmp.cmp(master,audio,shallow=False):
        raise ValueError('Existing narration master differs from its manifest')
    try:
        from sync_subtitles import from_pcm_segments
        from_pcm_segments(manifest,max_words=max(len(str(s.get('text') or '').split()) for s in segments))
    except (ValueError,OSError,EOFError,wave.Error) as exc:
        raise ValueError(f'Existing narration PCM does not match its segments: {exc}') from exc
    return duration


def validate_subtitles(path, text, duration):
    from subtitle_cues import read_srt
    try:
        cues=read_srt(path)
    except (ValueError,OSError) as exc:
        raise ValueError(f'Existing subtitles are invalid: {exc}') from exc
    words=' '.join(re.sub(r'^[A-Z][\w ]{0,24}: ','',re.sub(r'<[^>]+>','',cue['text'])) for cue in cues).split()
    if words!=text.split():
        raise ValueError('Existing subtitle wording differs from the narration')
    if cues[-1]['end']>duration+.05:
        raise ValueError('Existing subtitles extend beyond the narration')
    return cues


def validate_timeline(timeline, fmt, duration, text, storyboard=None):
    scenes=timeline.get('scenes') or []
    expected=(1080,1920) if fmt=='short-form' else (1920,1080)
    try:
        size=(int(timeline.get('width')),int(timeline.get('height')))
        fps=float(timeline.get('fps'))
        declared=float(timeline.get('durationSec'))
    except (TypeError,ValueError):
        raise ValueError('Existing timeline has invalid dimensions or duration')
    if (timeline.get('format')!=fmt or size!=expected or fps!=24 or not math.isfinite(declared)
            or abs(declared-duration)>.1 or not scenes):
        raise ValueError('Existing timeline does not match requested format or narration duration')
    cursor=0.0
    ids=set()
    for scene in scenes:
        if not isinstance(scene,dict):
            raise ValueError('Existing timeline contains a malformed scene')
        scene_id=scene.get('id')
        try:
            start=float(scene['startSec'])
            length=float(scene['durationSec'])
        except (KeyError,TypeError,ValueError):
            raise ValueError('Existing timeline contains invalid scene timing')
        if (not scene_id or scene_id in ids or not math.isfinite(start) or not math.isfinite(length)
                or length<=0 or abs(start-cursor)>.004):
            raise ValueError('Existing timeline has gaps, overlaps, duplicate IDs or invalid scene timing')
        ids.add(scene_id)
        cursor=start+length
    if abs(cursor-declared)>max(.01,len(scenes)*.0006):
        raise ValueError('Existing timeline scene bounds do not match declared duration')
    scene_text=' '.join(str(s.get('narration') or '') for s in scenes)
    if scene_text.split()!=text.split():
        raise ValueError('Existing timeline narration differs from the script')
    if storyboard is not None:
        authored=storyboard.get('scenes') or []
        if len(authored)!=len(scenes):
            raise ValueError('Existing timeline does not match the storyboard scene count')
        keys=('visualContext','visualBrief','graphic','artwork','illustration','seedStage','waterPhase','energyStage',
              'energyAction','visualStyle','composition','title','visualDescription','lemo','adapterSha256')
        for planned,rendered in zip(authored,scenes):
            if planned.get('id')!=rendered.get('id') or any(planned.get(key)!=rendered.get(key) for key in keys):
                raise ValueError('Existing timeline visual plan differs from the storyboard')
            for key in ('visualElements','onScreenText'):
                if planned.get(key) and planned[key]!=rendered.get(key):
                    raise ValueError('Existing timeline visual plan differs from the storyboard')
            if planned.get('visualStyle') and any(planned.get(key)!=rendered.get(key)
                                                 for key in ('palette','camera','transition')):
                raise ValueError('Existing timeline differs from the selected style direction')


def file_sha256(path):
    digest=hashlib.sha256()
    with Path(path).open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):
            digest.update(chunk)
    return digest.hexdigest()


def validate_existing_render(final, report_path, mode, fmt, quality, timeline, audio, subtitles, asset_fingerprints=None, caption_font='auto'):
    if not report_path.exists():
        raise ValueError('Existing video lacks a verified render report')
    prior=load(report_path)
    expected={'timeline':file_sha256(timeline),'narration':file_sha256(audio)}
    if mode!='none':
        expected['subtitles']=file_sha256(subtitles)
    actual=prior.get('sourceSha256') or {}
    if asset_fingerprints and any(actual.get(name)!=value for name,value in asset_fingerprints.items()):
        raise ValueError('Existing video uses different or unverified evidence or artwork sources')
    probe=subprocess.run(['ffprobe','-v','error','-show_entries','stream=codec_type',
                          '-of','json',str(final)],capture_output=True,text=True,encoding='utf-8',errors='replace')
    try:
        streams=json.loads(probe.stdout).get('streams',[]) if probe.returncode==0 else []
    except (ValueError,TypeError):
        streams=[]
    has_track=any(s.get('codec_type')=='subtitle' for s in streams)
    if (prior.get('finalSha256')!=file_sha256(final) or not prior.get('completeTimeline')
            or prior.get('format')!=fmt or prior.get('quality')!=quality
            or prior.get('transitionMode')!='crossfade'
            or prior.get('transitionVersion')!='crossfade-separated-labels-v1'
            or prior.get('subtitleMode')!=mode or not streams
            or (mode=='burned' and prior.get('captionFont','auto')!=caption_font)
            or prior.get('subtitlesBurned') is not (mode=='burned')
            or prior.get('subtitlesEmbedded') is not (mode!='none')
            or has_track is not (mode!='none')
            or any(actual.get(k)!=v for k,v in expected.items())):
        raise ValueError('Existing video or its source files do not match the verified render report')


def run(name, *args):
    subprocess.run([sys.executable,str(SCRIPTS/name),*map(str,args)],check=True)


def main():
    started=time.perf_counter()
    stages={}
    parser=argparse.ArgumentParser()
    parser.add_argument('--project',required=True)
    parser.add_argument('--format',required=True,choices=['long-form','short-form'])
    parser.add_argument('--duration-seconds',type=float,default=None,
                        help='Target duration 10-1800s for QA preflight')
    parser.add_argument('--orientation',choices=['vertical','horizontal'],default=None)
    parser.add_argument('--language',choices=['es','en'],default=None)
    parser.add_argument('--quality',choices=['preview','production'],default='production')
    parser.add_argument('--director',choices=['off','deterministic'],default='deterministic')
    parser.add_argument('--encoder',choices=['auto','libx264','h264_nvenc'],default='auto')
    parser.add_argument('--capture',choices=['auto','pipe','png','webcodecs'],default='auto')
    parser.add_argument('--profile',choices=['quality','balanced','fast'],default='balanced')
    parser.add_argument('--alignment-json',default=None)
    parser.add_argument('--align-model',type=Path,help='Generate word timing with an existing local faster-whisper model')
    parser.add_argument('--align-python',default=sys.executable,help='Local Python with faster-whisper installed')
    parser.add_argument('--burn-subtitles',action='store_true')
    parser.add_argument('--subtitle-mode',choices=['burned','selectable','none'],default=None)
    parser.add_argument('--caption-font',choices=caption_fonts.choices(),default='auto',
                        help='Bundled caption font for burned subtitles; auto matches the visual style')
    parser.add_argument('--music-bed',default='auto',
                        help='Music bed id, auto (match style/topic) or off (narration only)')
    parser.add_argument('--music-volume',type=float,default=1.0,help='Music bed volume 0-1.5')
    parser.add_argument('--sfx-volume',type=float,default=1.0,help='SFX volume 0-1.5')
    parser.add_argument('--style',default='auto',help='Visual style for sound-design bed selection')
    parser.add_argument('--topic',default='',help='Topic for sound-design bed selection')
    args=parser.parse_args()
    if args.burn_subtitles and args.subtitle_mode not in (None,'burned'):
        parser.error('--burn-subtitles conflicts with --subtitle-mode')
    if not 0<=args.music_volume<=1.5 or not 0<=args.sfx_volume<=1.5:
        parser.error('--music-volume and --sfx-volume must be 0-1.5')
    if args.align_model and args.alignment_json:
        parser.error('Choose --align-model or --alignment-json')
    if args.align_model and not (args.align_model/'model.bin').is_file():
        parser.error('--align-model must point to a local model directory containing model.bin')
    project=Path(args.project).resolve()
    script=load(project/'writing'/'script.json')
    text=script_text(script)
    if not text:
        raise SystemExit('Script narration is empty')
    if (args.format=='short-form' and script.get('format')!='short-form') or (
        script.get('format') and script['format']!=args.format):
        raise SystemExit('Use a separately adapted script matching the requested format')
    if args.quality=='production':
        preflight_error=duration_preflight(
            script,args.format,text,
            duration_seconds=args.duration_seconds)
        if preflight_error:
            raise SystemExit(preflight_error)
    tag='long' if args.format=='long-form' else 'short'
    storyboard=project/'direction'/f'storyboard.{tag}.json'
    if not storyboard.exists() and not (project/'direction'/'storyboard.json').exists():
        run('storyboard_from_script.py','--project',project,'--format',args.format,
            '--require-supported')
    manifest_path=project/'production'/'narration'/'narration-manifest.json'
    audio=project/'production'/'narration'/'narration-master.wav'
    if not manifest_path.exists() and not audio.exists():
        segments_dir=project/'production'/'narration'/'segments'
        if segments_dir.exists() and any(segments_dir.iterdir()):
            raise SystemExit('Existing narration segments found; refusing to overwrite them')
    if manifest_path.exists()!=audio.exists():
        raise SystemExit('Incomplete existing narration; refusing to overwrite it')
    story_path=storyboard if storyboard.exists() else project/'direction'/'storyboard.json'
    try:
        story=load(story_path)
        validate_documents(script,story,args.format)
        selection=load_selection(project)
        for scene in story['scenes']:
            apply_selection(scene,selection)
        from lemo_media import scene_artwork, scene_media, source_fingerprints
        evidence_assets=scene_media(project,story['scenes'])
        artwork_assets=scene_artwork(project,story['scenes'])
    except (ValueError,OSError,subprocess.TimeoutExpired) as exc:
        raise SystemExit(str(exc)+'; refusing to generate or render')
    stages['preflight']=time.perf_counter()-started
    stage_start=time.perf_counter()
    if not manifest_path.exists() and not audio.exists():
        if all(scene.get('needsEditorialReview') for scene in story['scenes']):
            audio.parent.mkdir(parents=True,exist_ok=True)
            with tempfile.TemporaryDirectory(dir=audio.parent) as temporary:
                text_file=Path(temporary)/'scene-narration.txt'
                text_file.write_text('\n'.join(' '.join(scene['narration'].split()) for scene in story['scenes']),
                                     encoding='utf8')
                run('generate_narration.py','--project',project,'--text-file',text_file,'--segment-lines')
        else:
            run('generate_narration.py','--project',project)
    if not manifest_path.exists() or not audio.exists():
        raise SystemExit('Incomplete existing narration; refusing to overwrite it')
    try:
        manifest=load(manifest_path)
        duration=validate_narration(manifest,audio,text)
    except ValueError as exc:
        raise SystemExit(str(exc))
    if args.align_model:
        estimate=project/'reports'/'local-word-alignment.json'
        if not estimate.exists():
            subprocess.run([args.align_python,str(SCRIPTS/'align_narration.py'),'--project',str(project),
                            '--model-path',str(args.align_model),'--output',str(estimate)],check=True)
        elif Path(load(estimate).get('model','')).resolve() != args.align_model.resolve():
            raise SystemExit('Existing local word alignment used a different model')
        args.alignment_json=str(estimate)
    if args.alignment_json:
        from alignment_validation import verify_alignment_audio
        try:
            verify_alignment_audio(load(Path(args.alignment_json)),project)
        except ValueError as exc:
            raise SystemExit(str(exc))
    stages['narrationAndVerification']=time.perf_counter()-stage_start
    stage_start=time.perf_counter()
    subtitle_dir=project/'production'/'subtitles'
    srt=subtitle_dir/f'subtitles.{args.format}.srt'
    vtt=subtitle_dir/f'subtitles.{args.format}.vtt'
    meta=subtitle_dir/f'subtitles.{args.format}.meta.json'
    if not srt.exists():
        if vtt.exists() or meta.exists():
            raise SystemExit('Partial existing subtitles; refusing to overwrite them')
        subargs=['--project',project,'--format',args.format]
        if args.alignment_json:
            subargs+=['--method','local-alignment','--alignment-json',args.alignment_json]
        elif all(scene.get('needsEditorialReview') for scene in story['scenes']):
            max_words=max(len(seg['text'].split()) for seg in manifest['segments'])
            if max_words<=18:
                subargs+=['--method','segment-audio-bounds','--max-words',max_words]
        run('sync_subtitles.py',*subargs)
    elif args.alignment_json:
        expected_method=load(Path(args.alignment_json)).get('method')
        metadata=load(meta) if meta.exists() else {}
        recorded=Path(metadata.get('alignmentFile') or '')
        requested=Path(args.alignment_json)
        if not expected_method or metadata.get('method')!=expected_method or not recorded.is_file() or not filecmp.cmp(recorded,requested,shallow=False):
            raise SystemExit('Existing subtitles do not match the requested alignment; refusing to overwrite them')
    try:
        validate_subtitles(srt,text,duration)
    except ValueError as exc:
        raise SystemExit(str(exc)+'; refusing to render or overwrite existing work')
    stages['subtitles']=time.perf_counter()-stage_start
    stage_start=time.perf_counter()
    timeline=project/'production'/f'timeline.{tag}.json'
    if not timeline.exists():
        tlargs=['--project',project,'--format',args.format,'--director',args.director]
        if args.alignment_json:
            tlargs+=['--alignment-json',args.alignment_json]
        run('build_timeline.py',*tlargs)
    tl=load(timeline)
    try:
        validate_timeline(tl,args.format,duration,text,story)
    except ValueError as exc:
        raise SystemExit(str(exc)+'; refusing to overwrite it')
    if args.alignment_json and any((s.get('scenePlan') or {}).get('timingSource')!='local-word-alignment-estimate' for s in tl.get('scenes',[])):
        raise SystemExit('Existing timeline is not locally aligned; refusing to overwrite it')
    if args.alignment_json:
        recorded=Path(tl.get('alignmentPath') or '')
        if not recorded.is_file() or not filecmp.cmp(recorded,Path(args.alignment_json),shallow=False):
            raise SystemExit('Existing timeline does not match the requested alignment; refusing to overwrite it')
    stages['timelineAndVisualPlanning']=time.perf_counter()-stage_start
    stage_start=time.perf_counter()
    suffix='-preview' if args.quality=='preview' else ''
    if suffix:
        final=project/'output'/f'final-{args.format}{suffix}.mp4'
    else:
        # The one production MP4 may already carry its SEO slug name.
        from publish_metadata import final_video_path
        existing=final_video_path(project,args.format)
        final=existing if existing.is_file() else project/'output'/f'final-{args.format}.mp4'
    silent=project/'production'/f'video.{args.format}.{args.quality}.silent.mp4'
    final_reused=final.exists()
    if not final.exists():
        if silent.exists():
            raise SystemExit('Existing intermediate video found; refusing to overwrite it')
        if (project/'reports'/f'render-{args.format}-{args.quality}.json').exists():
            raise SystemExit('Existing render report found; refusing to overwrite it')
        renderargs=['--project',project,'--format',args.format,'--quality',args.quality,
                    '--encoder',args.encoder,'--capture',args.capture,'--profile',args.profile,'--workers','0']
        if args.burn_subtitles:
            renderargs+=['--burn-subtitles']
        if args.subtitle_mode:
            renderargs+=['--subtitle-mode',args.subtitle_mode]
        renderargs+=['--caption-font',args.caption_font]
        run('render_video.py',*renderargs)
    else:
        render_report=project/'reports'/f'render-{args.format}-{args.quality}.json'
        mode=args.subtitle_mode or ('burned' if args.burn_subtitles else 'selectable')
        try:
            validate_existing_render(final,render_report,mode,args.format,args.quality,timeline,audio,srt,
                                     source_fingerprints(evidence_assets,artwork_assets),
                                     caption_font=args.caption_font)
            if load(render_report).get('performanceProfile','balanced') != args.profile:
                raise ValueError('Existing video was rendered with a different performance profile')
        except (ValueError,OSError) as exc:
            raise SystemExit(str(exc)+'; refusing to replace it')
    stages['renderOrReuse']=time.perf_counter()-stage_start
    stage_start=time.perf_counter()
    sound_report=None
    if args.quality=='production' and (args.music_bed!='off' or args.sfx_volume>0):
        marker=project/'reports'/'sound-design.json'
        if final_reused and marker.is_file():
            # Reused export already carries the mix; re-applying would
            # stack a second bed/SFX pass over the first.
            sound_report={'applied':False,'skipped':'already mixed (reports/sound-design.json)'}
            print('Sound design: skipped, final already mixed '
                  '(reports/sound-design.json present)',flush=True)
        else:
            style=args.style if args.style!='auto' else ((selection or {}).get('primary') or 'auto')
            import sound_design
            try:
                bed=sound_design.validate_bed(args.music_bed)
            except ValueError as exc:
                raise SystemExit(str(exc))
            try:
                sound_report=sound_design.apply_sound_design(
                    project,final,style=style,topic=args.topic or script.get('title',''),
                    fmt=args.format,mode='fast',bed_override=bed,
                    music_volume=args.music_volume,sfx_volume=args.sfx_volume,
                    narration=audio)
            except Exception as exc:
                sound_report={'applied':False,'reason':str(exc)}
            print('Sound design: '+json.dumps(sound_report,ensure_ascii=False),flush=True)
            if sound_report.get('applied'):
                # The mix replaced the audio in place, so refresh the
                # render report hash: reuse validation, QA layout checks
                # and visual review all compare against finalSha256.
                render_report=project/'reports'/f'render-{args.format}-{args.quality}.json'
                try:
                    if render_report.is_file():
                        prior=load(render_report)
                        prior['finalSha256']=file_sha256(final)
                        prior['finalSizeBytes']=final.stat().st_size
                        prior['soundDesign']={k:sound_report.get(k) for k in
                            ('bed','label','reason','musicVolume','sfxVolume','loudness')}
                        render_report.write_text(json.dumps(prior,indent=2),encoding='utf-8')
                except (ValueError,OSError):
                    pass
    stages['soundDesign']=time.perf_counter()-stage_start
    stage_start=time.perf_counter()
    report=project/'reports'/f"quality-report.{args.format}.{args.quality}.{datetime.datetime.now():%Y%m%d-%H%M%S-%f}.json"
    qa_args=[sys.executable,str(SCRIPTS/'quality_check.py'),'--project',str(project),
             '--format',args.format,'--quality',args.quality,'--report',str(report)]
    if args.subtitle_mode:
        qa_args+=['--subtitle-mode',args.subtitle_mode]
    if os.environ.get('VES_DASHBOARD_PROGRESS') == '1':
        print('VES_QUALITY_CHECK',flush=True)
    result=subprocess.run(qa_args)
    stages['qualityAssurance']=time.perf_counter()-stage_start
    report.with_name(report.name.replace('quality-report','production-timing')).write_text(
        json.dumps({'totalSeconds':round(time.perf_counter()-started,3),
                    'phaseSeconds':{k:round(v,3) for k,v in stages.items()}},indent=2),encoding='utf8')
    publish=None
    if args.quality=='production' and final.is_file():
        from publish_metadata import ensure_publish, final_video_path
        publish=ensure_publish(project,script.get('title',''),args.format,script)
        # ensure_publish renamed the export to its SEO slug: one MP4 total.
        final=final_video_path(project,args.format)
    print(json.dumps({'final':str(final),'qualityReport':str(report),'passed':result.returncode==0,
                      'soundDesign':sound_report,
                      'publishTitle':publish['title'] if publish else None,
                      'publishFile':str(final) if publish else None}))
    return result.returncode


if __name__=='__main__':
    raise SystemExit(main())
