import json, os, sys, subprocess, argparse, datetime, re, hashlib
from pathlib import Path


# --- Continuous motion / freeze detection --------------------------------
# freezedetect runs with d=1.5 so static stretches just over the warn
# threshold are reported with start/duration/end. Verdict: warn when a
# static stretch exceeds 1.5 s, fail production QA when it exceeds
# 2.5 s (preview only warns, so short/prepared previews never break on
# motion alone). A segment fully inside a timeline scene that declares
# dramaticPause is exempt and reported as such.
FREEZE_WARN_SECONDS = 1.5
FREEZE_FAIL_SECONDS = 2.5

# Film spec: orientation decides dimensions, duration is free
# 10s-30min in either orientation (no 5-minute floor, no 90 s
# short-form ceiling), 24 fps.
ORIENTATION_DIMENSIONS = {'vertical': (1080, 1920),
                          'horizontal': (1920, 1080)}
LEGACY_FORMAT_ORIENTATION = {'short-form': 'vertical',
                             'long-form': 'horizontal'}
MIN_DURATION_SECONDS = 10
MAX_DURATION_SECONDS = 1800


def normalize_orientation(value=None, fmt=None):
    for candidate in (value, fmt):
        if candidate in ORIENTATION_DIMENSIONS:
            return candidate
        if candidate in LEGACY_FORMAT_ORIENTATION:
            return LEGACY_FORMAT_ORIENTATION[candidate]
    return 'horizontal'


def legacy_format(orientation=None, fmt=None):
    return ('short-form' if normalize_orientation(orientation, fmt)
            == 'vertical' else 'long-form')


def expected_dimensions(orientation=None, fmt=None, quality='production'):
    width, height = ORIENTATION_DIMENSIONS[
        normalize_orientation(orientation, fmt)]
    if quality == 'preview':
        return (width * 2 // 3, height * 2 // 3)
    return (width, height)


def duration_in_range(duration, quality='production'):
    if quality != 'production':
        return duration > 1
    return MIN_DURATION_SECONDS <= duration <= MAX_DURATION_SECONDS


def parse_freeze_segments(text, duration=None):
    """Parse ffmpeg freezedetect output into [{start,end,duration}].

    Handles lavfi.freezedetect.freeze_start/duration/end lines in any
    order ffmpeg emits them; a trailing freeze with no end closes at
    the video duration when known.
    """
    segments = []
    current = None
    for line in str(text or '').splitlines():
        match = re.search(r'freeze_start:\s*([0-9]+(?:\.[0-9]+)?)', line)
        if match:
            if current is not None:
                segments.append(current)
            current = {'start': float(match.group(1))}
            continue
        match = re.search(r'freeze_duration:\s*([0-9]+(?:\.[0-9]+)?)', line)
        if match and current is not None:
            current['duration'] = float(match.group(1))
            continue
        match = re.search(r'freeze_end:\s*([0-9]+(?:\.[0-9]+)?)', line)
        if match and current is not None:
            current['end'] = float(match.group(1))
            segments.append(current)
            current = None
    if current is not None:
        segments.append(current)
    for segment in segments:
        if 'end' not in segment:
            if 'duration' in segment:
                segment['end'] = segment['start'] + segment['duration']
            elif duration:
                segment['end'] = float(duration)
            else:
                segment['end'] = segment['start']
        segment['duration'] = round(segment['end'] - segment['start'], 3)
        segment['start'] = round(segment['start'], 3)
        segment['end'] = round(segment['end'], 3)
    return [s for s in segments if s['duration'] > 0]


def _pause_covers_segment(pause, segment):
    """Bounded dramaticPause exemption for one freeze segment.

    A pause declaring seconds exempts only a segment no longer than
    the declared hold (+0.5 s freezedetect boundary slack): a 0.1 s
    declaration never exempts a 10 s freeze. A bare declared pause
    (no seconds) keeps the legacy whole-scene exemption, which the
    caller already bounds to the scene window.
    """
    if not pause:
        return False
    seconds = pause.get('seconds') if isinstance(pause, dict) else None
    if isinstance(seconds, (int, float)):
        return segment['duration'] <= seconds + 0.5
    return True


def map_freeze_segments(segments, scenes):
    """Attach overlapping timeline scene ids + dramaticPause exemption."""
    mapped = []
    for segment in segments:
        entry = dict(segment)
        overlapping = []
        exempt = False
        for scene in scenes or []:
            if not isinstance(scene, dict):
                continue
            start = scene.get('startSec')
            length = scene.get('durationSec')
            if not isinstance(start, (int, float)) or not isinstance(length, (int, float)):
                continue
            end = start + length
            if segment['start'] < end and start < segment['end']:
                overlapping.append(scene.get('id') or scene.get('sectionId'))
                if (scene.get('dramaticPause')
                        and start - 0.5 <= segment['start']
                        and segment['end'] <= end + 0.5
                        and _pause_covers_segment(
                            scene.get('dramaticPause'), segment)):
                    exempt = True
        entry['sceneIds'] = [sid for sid in overlapping if sid]
        entry['dramaticPauseExempt'] = exempt
        mapped.append(entry)
    return mapped


def film_validation_scenes(proj):
    """Timeline-shaped scenes from authoring/film-validation.json.

    Film mode's SCENES live in validation, not a Fast timeline;
    produce_film now writes production/timeline.long.json from it,
    but QA also reads validation directly so older film exports
    (and a missing timeline) still map freeze segments to beats
    and honour declared dramaticPause holds.
    """
    path = os.path.join(proj, 'authoring', 'film-validation.json')
    if not os.path.exists(path):
        return []
    try:
        with open(path, encoding='utf-8-sig') as handle:
            validation = json.load(handle)
    except Exception:
        return []
    motion = validation.get('motion') or {}
    rows = []
    for scene in validation.get('scenes') or []:
        if not isinstance(scene, dict):
            continue
        start, end = scene.get('start'), scene.get('end')
        if not (isinstance(start, (int, float))
                and isinstance(end, (int, float)) and end > start):
            continue
        beat = scene.get('beatId')
        pause = (motion.get(beat) or {}).get('dramaticPause')
        if pause is None:
            pause = scene.get('dramaticPause')
        row = {'id': beat, 'startSec': start,
               'durationSec': round(end - start, 3),
               'source': 'film-validation'}
        if pause:
            row['dramaticPause'] = pause
        rows.append(row)
    return rows


def load_timeline_scenes(proj, fmt):
    """Timeline scenes, falling back to film validation scenes."""
    tag = 'short' if normalize_orientation(fmt) == 'vertical' else 'long'
    path = os.path.join(proj, 'production', f'timeline.{tag}.json')
    if os.path.exists(path):
        try:
            with open(path, encoding='utf-8-sig') as handle:
                scenes = json.load(handle).get('scenes') or []
            if scenes:
                return scenes
        except Exception:
            pass
    return film_validation_scenes(proj)


def freeze_verdict(segments, quality='production'):
    """('pass'|'warn'|'fail', longest_non_exempt_seconds)."""
    active = [s for s in segments if not s.get('dramaticPauseExempt')]
    longest = max((s['duration'] for s in active), default=0.0)
    if quality == 'production' and longest > FREEZE_FAIL_SECONDS:
        return 'fail', longest
    if longest > FREEZE_WARN_SECONDS:
        return 'warn', longest
    return 'pass', longest


def main(argv=None):
    parser=argparse.ArgumentParser()
    parser.add_argument('--project', required=True)
    parser.add_argument('--format', choices=['long-form','short-form',
                        'vertical','horizontal'], default=None,
                        help='legacy format tag or orientation')
    parser.add_argument('--orientation', choices=['vertical','horizontal'],
                        default=None)
    parser.add_argument('--duration-seconds', type=float, default=None,
                        help='target durationSeconds (10-1800)')
    parser.add_argument('--video', default=None)
    parser.add_argument('--quality', choices=['preview','production'], default='production')
    parser.add_argument('--report', default=None, help='Optional report path; use to preserve earlier reports')
    parser.add_argument('--subtitle-mode',choices=['burned','selectable','none'],default=None)
    args=parser.parse_args(argv)
    # Orientation is the spec field; --format survives as the legacy
    # file-naming tag (subtitles/timeline/publish names).
    args.orientation=normalize_orientation(args.orientation,args.format)
    args.format=legacy_format(args.orientation)
    if args.duration_seconds is not None and not (
            MIN_DURATION_SECONDS <= args.duration_seconds
            <= MAX_DURATION_SECONDS):
        parser.error('--duration-seconds must be between %d and %d'
                     % (MIN_DURATION_SECONDS, MAX_DURATION_SECONDS))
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
    report={'project':os.path.basename(proj),'createdAt':datetime.datetime.now().isoformat(),'passed':True,'reviewRequired':False,'checks':[],
            'orientation':args.orientation,'format':args.format,
            'durationSeconds':args.duration_seconds}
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
            low,high=MIN_DURATION_SECONDS,MAX_DURATION_SECONDS
            duration_ok=duration_in_range(dur,args.quality)
            add('video.duration','video','pass' if duration_ok else 'fail','critical',f'Duration {dur:.2f}s',f'production range {low}–{high}s ({args.orientation})' if args.quality=='production' else str(dur))
            if v:
                w=int(v.get('width') or 0); h=int(v.get('height') or 0)
                exp=expected_dimensions(args.orientation,quality=args.quality)
                ok = (w,h)==exp
                if not ok and args.quality=='preview' and (w,h)==expected_dimensions(args.orientation):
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
                    film_report = Path(proj) / 'reports' / 'film-turbo.json'
                    target = _turbo.target_video_bitrate(w,h,24,args.quality)
                    if film_report.is_file() and args.quality == 'production':
                        film = json.loads(film_report.read_text(encoding='utf-8'))
                        target = film.get('targetVideoBitrate', target)
                    budget = int((target * 1.15 + _turbo.audio_bitrate(args.quality)) * dur / 8)
                    mb=size/1e6; per_min=mb/max(dur/60,0.001)
                    over=size>budget*1.10
                    add('video.size_budget','video','warn' if over else 'pass','medium',
                        f'File size {mb:.1f} MB ({per_min:.1f} MB/min); budget ~{budget/1e6:.1f} MB for {dur:.0f}s',
                        'capped-VBR target %.2f Mbps video + %d kbps AAC'%(target/1e6,_turbo.audio_bitrate(args.quality)//1000),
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
            cmd=['ffmpeg','-xerror','-v','info','-i',video,'-af','silencedetect=n=-35dB:d=2,astats=metadata=0:reset=0','-vf','blackdetect=d=1:pix_th=0.10,freezedetect=n=-60dB:d=1.5','-f','null','-']
            r=subprocess.run(cmd,capture_output=True,text=True,encoding='utf-8',errors='replace')
            txt=(r.stderr or '')
            add('media.decode','video','pass' if r.returncode==0 else 'fail','critical','Full media decode '+('succeeded' if r.returncode==0 else 'failed'),txt[-800:] if r.returncode else '')
            blacks=[l for l in txt.splitlines() if 'black_start' in l]
            silences=[l for l in txt.splitlines() if 'silence_start:' in l]
            add('video.black','video','pass' if len(blacks)==0 else 'warn','medium',f'Black segments detected: {len(blacks)}','\n'.join(blacks[:3]))
            # Continuous motion: parse freeze segments, map them to
            # timeline scenes (dramaticPause scenes exempt), warn over
            # 1.5 s static, fail production over 2.5 s.
            freeze_segments=parse_freeze_segments(txt,duration=dur or None)
            # Film jobs: timeline written by produce_film, else the
            # film-validation scenes (dramaticPause honoured either way).
            timeline_scenes=load_timeline_scenes(proj,args.format)
            freeze_segments=map_freeze_segments(freeze_segments,timeline_scenes)
            freeze_status,longest_freeze=freeze_verdict(freeze_segments,args.quality)
            report['motion']={'freezeSegments':freeze_segments,
                'longestFreezeSec':longest_freeze,
                'staticSeconds':round(sum(seg['duration'] for seg in freeze_segments if not seg['dramaticPauseExempt']),3),
                'warnOverSec':FREEZE_WARN_SECONDS,'failOverSec':FREEZE_FAIL_SECONDS,
                'quality':args.quality,'verdict':freeze_status}
            freeze_evidence='; '.join(
                f"{seg['start']:.1f}-{seg['end']:.1f}s ({seg['duration']:.1f}s"
                + (f", {','.join(seg['sceneIds'])}" if seg['sceneIds'] else '')
                + (', dramaticPause exempt' if seg['dramaticPauseExempt'] else '') + ')'
                for seg in freeze_segments[:6])
            add('video.freeze','video',freeze_status,
                'high' if freeze_status=='fail' else 'medium',
                f'Freeze segments detected: {len(freeze_segments)}; longest static {longest_freeze:.1f}s '
                f'(warn >{FREEZE_WARN_SECONDS}s, production fail >{FREEZE_FAIL_SECONDS}s)',
                freeze_evidence,
                'Spread cueAt reveals/actions across the whole beat (last reveal near 0.85), '
                'keep idle/camera/flow motion continuous, and re-render; declare dramaticPause '
                'only for an intentional hold' if freeze_status!='pass' else '')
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
        from local_settings import project_language, voice_name, voice_name_es
        from voice_casting import normalize_language
        language = project_language(proj)
        expected_voice = voice_name_es() if language == 'es' else voice_name()
        # Automatic Spanish casting may select a local profile by language.
        if not expected_voice:
            expected_voice = vname
        add('narration.voice','audio','pass' if vname and vname==expected_voice else 'fail','critical',f'Voice: {vname}')
        add('narration.language','audio','pass' if normalize_language(lang)==language else 'fail','critical',f'Language: {lang}')
        segments=man.get('segments',[])
        bad=[s for s in segments if s.get('status')!='ok' or
             (not man.get('multiVoice') and s.get('voiceName') and s.get('voiceName')!=expected_voice) or
             (s.get('language') and normalize_language(s.get('language'))!=language)]
        add('narration.segments','audio','pass' if segments and not bad else 'fail','critical',f'Segments: {len(segments)}; errors: {len(bad)}')
    else:
        add('narration.manifest','audio','fail','critical','Narration manifest missing',man_path)

    # Character identity: count, gender/voice assignment and on-screen
    # presence must agree. A voice sounding while its character is not
    # declared present in that scene is a production failure.
    script_path=os.path.join(proj,'writing','script.json')
    if os.path.exists(script_path):
        try:
            _script=json.load(open(script_path,'r',encoding='utf-8-sig'))
            sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
            import dialogue as _dialogue
            if _dialogue.is_dialogue(_script):
                _scenes=None
                _film_val=os.path.join(proj,'authoring','film-validation.json')
                if os.path.exists(_film_val):
                    _scenes=json.load(open(_film_val,'r',encoding='utf-8-sig')).get('scenes')
                if _scenes is None:
                    for _tag in ('short','long'):
                        _board=os.path.join(proj,'direction',f'storyboard.{_tag}.json')
                        if os.path.exists(_board):
                            _scenes=json.load(open(_board,'r',encoding='utf-8-sig')).get('scenes')
                            break
                _report=_dialogue.validate_character_presence(_script,_scenes)
                _problems=[]
                if os.path.exists(man_path):
                    _man=json.load(open(man_path,'r',encoding='utf-8-sig'))
                    _assign=_man.get('voiceAssignments') or {}
                    _expected={c['id'] for c in _report['registeredCharacters']}
                    if _man.get('characterCount') not in (None,len(_expected)):
                        _problems.append('manifest characterCount mismatch')
                    for _cid in _expected:
                        if _assign and _cid not in _assign:
                            _problems.append(f'no voice assignment for {_cid}')
                    _voices=[v.get('voiceId') for k,v in _assign.items() if k!='narrator']
                    if len(_voices)!=len(set(_voices)):
                        _problems.append('two characters share one voice')
                    for _seg in _man.get('segments',[]):
                        _sp=_seg.get('speaker')
                        if _sp and _sp!='narrator' and _assign.get(_sp,{}).get('voiceId') not in (None,_seg.get('voiceId')):
                            _problems.append(f"segment voice does not match {_sp} assignment")
                add('characters.identity','story','fail' if _problems else 'pass','critical',
                    f"Characters: {_report['characterCount']} registered/present; "
                    f"scenes checked: {len(_report['scenes'])}",
                    '; '.join(_problems) or 'count/gender/voice/presence agree',
                    'Draw every speaking character in their scene and keep each voice on its own character' if _problems else '')
                report['characterIdentity']=_report
                _camera=None
                if os.path.exists(_film_val):
                    _camera=json.load(open(_film_val,'r',encoding='utf-8-sig')).get('camera')
                if _camera and _camera.get('applicable'):
                    _shots=[row.get('shot') for row in _camera.get('scenes',[])]
                    _mono=any(len(set(_shots[i:i+3]))==1 for i in range(len(_shots)-2))
                    add('camera.direction','story','warn' if _mono or _camera.get('warnings') else 'pass','medium',
                        f"Camera shots: {', '.join(map(str,_shots))}",
                        '; '.join(_camera.get('warnings') or []) or 'shot variety ok',
                        'Vary perspective: wide/group, medium, close-up, reverse, reaction, detail' if _mono else '')
                    report['camera']=_camera
        except Exception as _exc:
            add('characters.identity','story','fail','critical',
                'Character identity check failed',str(_exc),
                'Register every character with gender/appearance and declare charactersPresent/speakingCharacter per scene; draw the speaker in that scene')

    # Style fidelity: authored scenes bounce on style mixing,
    # saturation over the style cap, missing transition and absent
    # subject (style_fidelity.py / docs/style-fidelity-matrix.md).
    # Legacy projects with no fidelity metadata warn, never fail blind.
    try:
        sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
        import style_fidelity as _fidelity
        _fid=_fidelity.qa_report_for_project(proj)
        if _fid is not None:
            _errors=_fid.get('errors') or []
            add('style.fidelity','story',_fid.get('status','pass'),'high',
                f"Style fidelity ({_fid['style']}): "
                + (f"{len(_errors)} bounce(s)" if _errors else
                   'scenes within the style matrix'
                   if _fid.get('status')=='pass' else 'unmeasured'),
                '; '.join(f"[{e['code']}] {e['scene']}: {e['detail']}"
                          for e in _errors)
                or '; '.join(_fid.get('warnings') or []),
                '; '.join(e['fix'] for e in _errors))
            report['styleFidelity']=_fid
    except Exception as _exc:
        add('style.fidelity','story','fail','high',
            'Style fidelity check failed',str(_exc),
            'Fix the authored scenes against docs/style-fidelity-matrix.md')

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
            # Strip the same speaker labels sync_subtitles writes
            # (character name/id, accents intact; narrator unlabelled),
            # at cue starts only, however many turns each speaker has.
            try:
                from subtitle_cues import speaker_label as _speaker_label
            except Exception:
                _speaker_label=lambda speaker, name=None: (
                    f'{name}: ' if name else '')
            _labels={_speaker_label(_seg.get('speaker'),
                                    _seg.get('speakerName'))
                     for _seg in man.get('segments',[])}-{''}
            _cue_texts=[]
            for _block in cue_blocks:
                _text=' '.join(_block.splitlines()[2:])
                _text=re.sub(r'<[^>]+>','',_text).strip()
                for _label in _labels:
                    if _text.startswith(_label):
                        _text=_text[len(_label):]
                        break
                _cue_texts.append(_text)
            caption_text=' '.join(_cue_texts)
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
    timeline_path=os.path.join(proj,'production',f"timeline.{'short' if args.orientation=='vertical' else 'long'}.json")
    scenes=load_timeline_scenes(proj,args.format)
    film_visual = None
    visual_path = Path(proj) / 'reports' / 'film-visual.json'
    if scenes and all(scene.get('source') == 'film-validation' for scene in scenes):
        if visual_path.is_file() and os.path.isfile(video):
            from film_visual import digest
            candidate = json.loads(visual_path.read_text(encoding='utf8'))
            if (candidate.get('finalSha256') == digest(video)
                    and os.path.isfile(timeline_path)
                    and candidate.get('timelineSha256') == digest(timeline_path)
                    and candidate.get('orientation') == args.orientation
                    and candidate.get('subtitleMode') == args.subtitle_mode
                    and (args.subtitle_mode != 'burned' or
                         (os.path.isfile(sub) and candidate.get('subtitleSha256') == digest(sub)))):
                film_visual = candidate
                report['filmVisual'] = {key: value for key, value in candidate.items()
                                        if key != 'samples'}
                issues = candidate['issues']
                critical = {'frame-count', 'extra-frame', 'wrong-beat', 'clipped-label',
                            'subject-outside-frame', 'missing-subject', 'caption-overlap', 'invalid-layout'}
                status = ('fail' if any(row['code'] in critical for row in issues)
                          else 'warn' if issues else 'pass')
                add('visual.decoded', 'video', status, 'high',
                    f"{candidate['decodedFrames']} decoded frames, {len(candidate['samples'])} samples, "
                    f"{len(issues)} visual findings", str(visual_path))
                if args.subtitle_mode == 'burned':
                    captions = [row for row in issues if 'caption' in row['code']]
                    add('subtitles.burned_pixels', 'story', 'warn' if captions else 'pass', 'high',
                        f"{candidate['captionCues']} cues, {len(captions)} caption findings",
                        'Contrast against silent picture at sampled times')
        if film_visual is None:
            add('visual.decoded', 'video', 'warn', 'high',
                'No matching final Film frame evidence', str(visual_path))
    if scenes:
        if (os.path.exists(man_path) and os.path.isfile(video)
                and all(scene.get('source') == 'film-validation' for scene in scenes)
                and any(s.get('beatId') for s in man.get('segments', []))):
            try:
                from film_sync import audit
                timing = audit(video, scenes, man, 24)
                report['filmTiming'] = timing
                offset = max(abs(item['offsetMs']) for item in timing)
                matched = min(item['correlation'] for item in timing)
                add('audio.scene_sync', 'audio',
                    'pass' if matched >= .8 and offset <= 1000 / 24 else 'warn', 'high',
                    f'{len(timing)} speech onsets, maximum offset {offset:.1f} ms, '
                    f'minimum waveform correlation {matched:.3f}',
                    'Decoded soundtrack compared to the source narration segments')
            except (ImportError, ValueError, OSError, subprocess.SubprocessError) as exc:
                add('audio.scene_sync', 'audio', 'warn', 'high', str(exc))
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
    if film_visual is not None:
        labeled = len(film_visual['scenesWithLabels'])
        subjects = len(film_visual['scenesWithSubjects'])
        complete = labeled == subjects == len(scenes)
        add('visual.layout', 'video', 'pass' if complete and not film_visual['issues'] else 'warn',
            'high', f'Label bounds in {labeled}/{len(scenes)} scenes, subject bounds in '
            f'{subjects}/{len(scenes)} scenes', str(visual_path))
    elif layout_report is None:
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
    if args.subtitle_mode and (film_visual is None or args.subtitle_mode == 'selectable'):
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

if __name__=='__main__':
    main()
