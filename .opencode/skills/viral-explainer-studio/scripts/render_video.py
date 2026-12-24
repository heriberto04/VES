import argparse, json, os, subprocess, sys, math, shutil, tempfile, base64, time, re, hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
from encoder import apply_profile, select_encoder, should_retry_nvenc
import caption_fonts

parser = argparse.ArgumentParser()
parser.add_argument('--project', required=True)
parser.add_argument('--format', choices=['long-form','short-form'], required=True)
parser.add_argument('--quality', choices=['preview','production'], default='preview')
parser.add_argument('--scene', default=None)
parser.add_argument('--max-seconds', type=float, default=None)
parser.add_argument('--browser-executable', default=None)
parser.add_argument('--capture', choices=['auto','pipe','png','webcodecs'], default='auto', help='auto=WebCodecs hardware encode in page, fallback JPEG pipe; pipe=JPEG to ffmpeg; png=frames on disk')
parser.add_argument('--encoder', choices=['auto','libx264','h264_nvenc','h264_qsv','h264_amf','h264_videotoolbox'], default='auto')
parser.add_argument('--jpeg-quality', type=int, default=92, help='JPEG quality for pipe capture (1-95)')
parser.add_argument('--jpeg-source', choices=['canvas','screenshot'], default='canvas')
parser.add_argument('--profile', choices=['quality','balanced','fast'], default='balanced')
parser.add_argument('--keep-frames', action='store_true', help='Keep rendered PNG frames on disk (for debugging/benchmarks)')
parser.add_argument('--save-jpeg-stream', default=None, help='Optionally save the exact JPEG pipe input to a new file for quality benchmarking')
parser.add_argument('--burn-subtitles', action='store_true', help='Burn SRT subtitles within conservative screen-safe margins')
parser.add_argument('--subtitle-mode', choices=['burned','selectable','none'], default=None,
                    help='Burned captions, selectable track only, or no captions in the video; sidecar files are preserved')
parser.add_argument('--caption-font', choices=caption_fonts.choices(), default='auto',
                    help='Bundled caption font for burned subtitles; auto matches each scene visual style')
parser.add_argument('--overwrite',action='store_true',help='Explicitly replace this render output and report')
parser.add_argument('--transition-mode',choices=['crossfade','scene'],default='crossfade',
                    help='Blend adjacent scenes, or use each scene transition without overlap')
parser.add_argument('--workers',type=int,default=0,help='Parallel chunk workers; 0=auto by cores/RAM, 1=single process')
parser.add_argument('--segment-start-frame',type=int,default=None,help=argparse.SUPPRESS)
parser.add_argument('--segment-end-frame',type=int,default=None,help=argparse.SUPPRESS)
parser.add_argument('--segment-out',default=None,help=argparse.SUPPRESS)
args = parser.parse_args()
if args.burn_subtitles and args.subtitle_mode not in (None,'burned'):
    parser.error('--burn-subtitles conflicts with the requested subtitle mode')
if args.subtitle_mode is not None:
    args.burn_subtitles = args.subtitle_mode == 'burned'
subtitle_mode = args.subtitle_mode or ('burned' if args.burn_subtitles else 'selectable')
if args.save_jpeg_stream and args.capture not in ('pipe','auto'):
    parser.error('--save-jpeg-stream requires --capture pipe')
if False:
    parser.error('--save-jpeg-stream requires --capture pipe')
if args.burn_subtitles and args.scene:
    parser.error('--burn-subtitles is not supported for isolated scenes')

# Fail before starting a browser or encoder if an existing render would be
# replaced. A verified NVENC fallback may replace only its own partial silent
# stream; it must not replace a completed video or report.
proj=Path(args.project).resolve()
safe_scene=re.sub(r'[^A-Za-z0-9_-]+','_',args.scene).strip('_') or 'scene' if args.scene else None
guard_suffix=f'.scene-{safe_scene}' if safe_scene else ''
guard_silent=proj/'production'/f'video.{args.format}.{args.quality}{guard_suffix}.silent.mp4'
guard_final=proj/'output'/f"final-{args.format}{'-preview' if args.quality!='production' else ''}{guard_suffix}.mp4"
guard_report=proj/'reports'/f'render-{args.format}-{args.quality}{guard_suffix}.json'
fallback=bool(os.environ.get('_VES_RENDER_CHILD') and os.environ.get('_VES_RENDER_FALLBACK'))
segment_mode = args.segment_out is not None
if not args.overwrite and not segment_mode:
    protected=[guard_final,guard_report]+([] if fallback else [guard_silent])
    if args.quality=='production' and not safe_scene:
        # A finished export renamed to its SEO slug is still the one
        # production MP4; rendering again would leave a duplicate.
        from publish_metadata import final_video_path
        slug_final=final_video_path(proj,args.format)
        if slug_final!=guard_final:
            protected.append(slug_final)
    existing=next((path for path in protected if path.exists()),None)
    if existing:
        raise SystemExit(f'Refusing to overwrite existing render: {existing}; choose a new project or explicitly use --overwrite')

# A successful startup probe cannot guarantee that a GPU encoder remains
# available for the entire render. Re-run from the beginning on a real encoder
# failure; an in-flight JPEG pipe cannot be resumed safely.
wants_nvenc = args.encoder == 'h264_nvenc' or (args.encoder == 'auto' and os.environ.get('VES_USE_NVENC') == '1')
if wants_nvenc and args.workers == 1 and not segment_mode and not os.environ.get('_VES_RENDER_CHILD') and not args.save_jpeg_stream:
    child_env = os.environ.copy()
    child_env['_VES_RENDER_CHILD'] = '1'
    command = [sys.executable, str(Path(__file__).resolve()), *sys.argv[1:]]
    attempt = subprocess.run(command, stderr=subprocess.PIPE, text=True,encoding='utf-8',errors='replace', env=child_env)
    if attempt.stderr:
        print(attempt.stderr, file=sys.stderr, end='')
    if should_retry_nvenc(attempt.returncode, attempt.stderr):
        print('NVENC failed during rendering; retrying the complete render with libx264.', file=sys.stderr)
        child_env['_VES_ORIGINAL_ENCODER'] = args.encoder
        child_env['_VES_ENCODER_FALLBACK_REASON'] = (attempt.stderr or 'NVENC pipe failed')[-500:]
        child_env['_VES_RENDER_FALLBACK'] = '1'
        raise SystemExit(subprocess.call(command + ['--encoder', 'libx264'], env=child_env))
    raise SystemExit(attempt.returncode)

timeline_path = proj/'production'/f"timeline.{'long' if args.format=='long-form' else 'short'}.json"
if not timeline_path.exists():
    alt = proj/'production'/'timeline.json'
    timeline_path = alt
if not timeline_path.exists():
    print('ERROR: timeline not found', timeline_path, file=sys.stderr); sys.exit(2)
tl = json.load(open(timeline_path,'r',encoding='utf-8-sig'))
def digest_file(path):
    if not path.is_file():
        return None
    digest=hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda:stream.read(1024*1024),b''):
            digest.update(chunk)
    return digest.hexdigest()

source_paths={'timeline':timeline_path,'narration':proj/'production/narration/narration-master.wav'}
if subtitle_mode!='none' and not args.scene:
    source_paths['subtitles']=proj/'production/subtitles'/f'subtitles.{args.format}.srt'
source_hashes={name:digest_file(path) for name,path in source_paths.items()}
W = int(tl['width']); H=int(tl['height']); FPS=24  # all final videos are 24 fps (explainer content); timeline fps is not an override
scenes = tl['scenes']
scene_start = 0.0
scene_suffix = ''
subtitle_cues = []
if args.burn_subtitles:
    from subtitle_cues import read_srt
    subtitle_cues=read_srt(proj/'production'/'subtitles'/f'subtitles.{args.format}.srt')
if args.subtitle_mode in ('burned','selectable') and not (proj/'production'/'subtitles'/f'subtitles.{args.format}.srt').exists():
    raise SystemExit('The requested caption mode requires a subtitle file')
if args.scene:
    selected = None
    for scene in scenes:
        if scene['id'] == args.scene:
            selected = scene
            scene_start = float(scene.get('startSec', scene_start))
            break
        scene_start += float(scene.get('durationSec', 0))
    if selected is None: raise SystemExit('scene not found')
    scenes=[selected]
    safe_id = re.sub(r'[^A-Za-z0-9_-]+', '_', args.scene).strip('_') or 'scene'
    scene_suffix = f'.scene-{safe_id}'
if args.max_seconds:
    acc=0; trimmed=[]
    for s in scenes:
        if acc>=args.max_seconds: break
        s2=dict(s); s2['durationSec']=min(float(s['durationSec']), max(0.1,args.max_seconds-acc)); trimmed.append(s2); acc+=s2['durationSec']
    scenes=trimmed
crf=28 if args.quality=='preview' else 20
preset='veryfast' if args.quality=='preview' else 'medium'
if args.quality=='preview':
    if args.format=='short-form': RW,RH=720,1280
    else: RW,RH=1280,720
else:
    RW,RH=W,H

# --- turbo parallel parent: chunk workers -> concat -> assembly once ---
if not segment_mode and not args.scene and args.capture in ('auto','pipe','webcodecs') and args.workers != 1:
    import turbo as _turbo
    _total = int(round(sum(float(sc.get('durationSec',0)) for sc in scenes) * FPS))
    _target = _turbo.target_video_bitrate(RW, RH, FPS, args.quality)
    _det = _turbo.detect_encoders(profile=args.profile, target_bitrate=_target) if args.encoder == 'auto' else None
    _vcodec = _det['recommended'] if _det else args.encoder
    _workers = args.workers if args.workers > 0 else _turbo.auto_workers(gpu=_vcodec != 'libx264')
    if _workers > 1 and _total >= FPS * 8:
        _t0 = time.perf_counter()
        _bounds, _acc = [], 0.0
        for sc in scenes:
            _acc += float(sc.get('durationSec',0)); _bounds.append(int(round(_acc * FPS)))
        _chunks = _turbo.plan_chunks(_total, FPS, _workers, scene_boundaries_frames=_bounds, min_chunk_sec=5.0)
        _segdir = Path(tempfile.mkdtemp(prefix='ves-turbo-', dir=str(proj/'production')))
        _base = [sys.executable, str(Path(__file__).resolve()), '--project', str(proj),
                 '--format', args.format, '--quality', args.quality, '--capture', args.capture,
                 '--jpeg-quality', str(args.jpeg_quality), '--jpeg-source', args.jpeg_source,
                 '--profile', args.profile, '--caption-font', args.caption_font,
                 '--transition-mode', args.transition_mode, '--workers', '1', '--overwrite']
        if args.burn_subtitles: _base.append('--burn-subtitles')
        if args.subtitle_mode: _base += ['--subtitle-mode', args.subtitle_mode]
        if args.max_seconds: _base += ['--max-seconds', str(args.max_seconds)]
        if args.browser_executable: _base += ['--browser-executable', args.browser_executable]
        def _run_chunk(chunk):
            out = _segdir / f"seg-{chunk['index']:04d}.mp4"
            enc = _vcodec
            if chunk.get('attempt', 1) > 1 and enc != 'libx264':
                enc = 'libx264'  # chunk-level fallback, same codec/res/fps for concat
            cmd = [*_base, '--encoder', enc,
                   '--segment-start-frame', str(chunk['start_frame']),
                   '--segment-end-frame', str(chunk['end_frame']),
                   '--segment-out', str(out)]
            env = {**os.environ, '_VES_RENDER_CHILD': '1'}
            r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', env=env)
            for _line in (r.stdout or '').splitlines():
                if _line.startswith('VES_CAPTURE'):
                    print(_line, flush=True)  # capture evidence, not discarded
            if r.returncode or not out.is_file():
                raise RuntimeError(f"chunk {chunk['index']} frames {chunk['start_frame']}-{chunk['end_frame']}: "
                                   + (r.stderr or r.stdout)[-500:])
            return str(out)
        _queue = _turbo.ChunkQueue(_chunks, max_retries=2,
            on_progress=lambda pr: _turbo.emit_progress(pr, workers=_workers, encoder=_vcodec))
        _result = _queue.run(_run_chunk, workers=_workers)
        _segments = [_result['results'][c['index']] for c in _chunks]
        _silent = proj/'production'/f'video.{args.format}.{args.quality}.silent.mp4'
        _silent.parent.mkdir(parents=True, exist_ok=True)
        _turbo.concat_segments(_segments, _silent)
        _render_seconds = time.perf_counter() - _t0
        # assembly once: audio + selectable subtitles, video copy
        _narr = proj/'production'/'narration'/'narration-master.wav'
        _subs = proj/'production'/'subtitles'/f'subtitles.{args.format}.srt'
        _final = proj/'output'/f"{'final-long-form' if args.format=='long-form' else 'final-short-form'}{'-preview' if args.quality!='production' else ''}.mp4"
        _final.parent.mkdir(parents=True, exist_ok=True)
        _cmd = ['ffmpeg','-y','-i',str(_silent)]; _next = 1
        if _narr.exists(): _cmd += ['-i',str(_narr)]; _ai = _next; _next += 1
        _embed = _subs.exists() and subtitle_mode != 'none'
        if _embed: _cmd += ['-i',str(_subs)]; _si = _next; _next += 1
        _cmd += ['-map','0:v:0','-c:v','copy']
        if _narr.exists(): _cmd += ['-map',f'{_ai}:a:0','-c:a','aac','-b:a',str(_turbo.audio_bitrate(args.quality))]
        if _embed: _cmd += ['-map',f'{_si}:s:0','-c:s','mov_text','-metadata:s:s:0','language=eng']
        _cmd += ['-t',str(_total/FPS),'-movflags','+faststart',str(_final)]
        _r = subprocess.run(_cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
        if _r.returncode: print(_r.stderr[-2000:], file=sys.stderr); sys.exit(_r.returncode)
        shutil.rmtree(_segdir, ignore_errors=True)
        _hash = digest_file(_final)
        _cf, _ = (caption_fonts.resolve(args.caption_font, scenes) if args.burn_subtitles else ({}, None))
        _report = {'project':str(proj),'format':args.format,'quality':args.quality,'width':W,'height':H,
            'renderWidth':RW,'renderHeight':RH,'fps':FPS,'frames':_total,'scenes':[],
            'silentVideo':str(_silent),'finalVideo':str(_final),'finalSha256':_hash,
            'sourceSha256':source_hashes,'completeTimeline':not args.max_seconds,
            'narrationUsed':_narr.exists(),'subtitleMode':subtitle_mode,
            'subtitlesEmbedded':bool(_embed),'subtitlesBurned':args.burn_subtitles,
            'captionFont':args.caption_font,'captionFontsByStyle':_cf,
            'transitionMode':args.transition_mode,'transitionVersion':'crossfade-separated-labels-v1',
            'transitionSeconds':.5,'encoder':_vcodec,'requestedEncoder':args.encoder,
            'encoderFallbackReason':None,'capture':args.capture,'jpegQuality':int(args.jpeg_quality),
            'renderSeconds':round(_render_seconds,3),'renderFps':round(_total/max(.001,_render_seconds),3),
            'avgFrameMs':round(_render_seconds*1000/max(1,_total),3),
            'totalSeconds':round(time.perf_counter()-_t0,3),'durationSec':_total/FPS,
            'performanceProfile':args.profile,'turbo':{'workers':_workers,'chunks':len(_chunks),
            'chunkFrames':[c['frames'] for c in _chunks],'concat':'copy'}}
        _rep = proj/'reports'/f'render-{args.format}-{args.quality}.json'
        _rep.parent.mkdir(parents=True, exist_ok=True)
        json.dump(_report, open(_rep,'w',encoding='utf-8'), indent=2)
        print(json.dumps({'ok':True,'final':str(_final),'frames':_total,'durationSec':_total/FPS,
                          'workers':_workers,'chunks':len(_chunks),'renderSeconds':round(_render_seconds,3)}, indent=2))
        sys.exit(0)

engine_dir = Path(__file__).resolve().parents[1]/'engine'/'src'/'renderer'
template = (engine_dir/'template.html').read_text(encoding='utf-8-sig')
# inline local renderer scripts for file-less page rendering
parts=[]
# optional data assets (geography etc.)
data_dir = Path(__file__).resolve().parents[1]/'engine'/'src'/'data'
if data_dir.exists():
    for fp in sorted(data_dir.glob('*.js')):
        parts.append('<script>/* data/'+fp.name+' */\n'+fp.read_text(encoding='utf-8')+'\n</script>')
for name in ['engine.js','vector-scene.js','layout.js','components.js','styles.js','scenes.js','illustrations.js',
             'energy-scenes.js','illustration-assets.js','illustration-plates.js','editorial.js','director.js']:
    fp = engine_dir/name
    if fp.exists():
        parts.append('<script>/* '+name+' */\n'+fp.read_text(encoding='utf-8')+'\n</script>')
from lemo_styles import adapter, local_dependencies
from lemo_direction import validate_model

loaded_adapters = {}
adapter_contexts = {}
inlined_shared = set()  # three-classic/true3d parse once per page
for scene in scenes:
    style = scene.get('visualStyle')
    if not isinstance(style,str) or not style.startswith('lemo:'):
        continue
    if style not in loaded_adapters:
        try:
            row, source, fingerprint = adapter(style)
        except ValueError as exc:
            raise SystemExit(str(exc)) from exc
        loaded_adapters[style] = fingerprint
        adapter_contexts[style] = row['context']
        for path in [*local_dependencies(source.parent,row.get('dependencies',[])), source]:
            if path.parent.name == 'shared':
                if path in inlined_shared:
                    continue
                inlined_shared.add(path)
            parts.append('<script>\n'+re.sub(r'</script','<\\\\/script',path.read_text(encoding='utf-8'),
                                             flags=re.IGNORECASE)+'\n</script>')
    if scene.get('adapterSha256') != loaded_adapters[style]:
        raise SystemExit(f'Rebuild the timeline for {style}; its adapter differs')
    try:
        validate_model(style,scene.get('lemo'))
    except ValueError as exc:
        raise SystemExit(f"Invalid style plan in scene {scene.get('id')}: {exc}") from exc
from lemo_media import ART_STYLES, MEDIA_STYLES, artwork_ids, extract_frames, scene_artwork, scene_media, source_fingerprints
try:
    evidence_assets = scene_media(proj, scenes)
    artwork_assets = scene_artwork(proj, scenes)
    source_hashes.update(source_fingerprints(evidence_assets,artwork_assets))
except (ValueError,OSError,subprocess.TimeoutExpired) as exc:
    raise SystemExit(str(exc)) from exc
if parts:
    template = template.replace('<!--VES_ENGINE-->', '\n'.join(parts))
# Bundled caption fonts ride inside the page as base64 @font-face data URIs;
# only the fonts this render resolves to are embedded (usually one).
caption_font_css, caption_font_cfg = '', None
caption_fonts_by_style = {}
if args.burn_subtitles:
    caption_fonts_by_style, _used_caption_fonts = caption_fonts.resolve(args.caption_font, scenes)
    caption_font_css, caption_font_cfg = caption_fonts.page_payload(args.caption_font, scenes)
    template = template.replace('/*VES_CAPTION_FONTS*/', caption_font_css)

frames_root = proj/'production'/'frames'/args.format
frames_root.mkdir(parents=True, exist_ok=True)
# Never delete or reuse another run's frames, including scene-specific renders.
frames_dir = Path(tempfile.mkdtemp(prefix='ves-render-', dir=str(frames_root)))
evidence_frames = {}
for index, scene in enumerate(scenes):
    if scene.get('visualStyle') in MEDIA_STYLES:
        model = scene['lemo']
        asset = evidence_assets[model['asset']]
        if asset['duration'] is not None:
            try:
                evidence_frames[index] = extract_frames(asset, model, float(scene['durationSec']), FPS,
                                                        frames_dir/f'evidence-{index}')
            except (ValueError,OSError,subprocess.TimeoutExpired) as exc:
                raise SystemExit(str(exc)) from exc

frame_index=0
scene_reports=[]
render_t0=time.perf_counter()

# -- encoder selection (probe once) --
import turbo as _turbo
target_bitrate = _turbo.target_video_bitrate(RW, RH, FPS, args.quality)
if args.encoder == 'auto':
    _det = _turbo.detect_encoders(profile=args.profile, target_bitrate=target_bitrate)
    vcodec, vopts = _det['recommended'], list(_det['options'])
    encoder_fallback_reason = None if vcodec != 'libx264' else 'no hardware encoder passed its probe; libx264'
else:
    vcodec = args.encoder
    vopts = _turbo.encoder_options(vcodec, args.profile, target_bitrate)
    encoder_fallback_reason = None
if segment_mode:
    vopts = [*vopts, '-g', '100000', '-bf', '0', '-sc_threshold', '0'] + (['-threads','2'] if vcodec=='libx264' else [])
used_encoder=vcodec

# -- optional direct pipe to ffmpeg (no per-frame files) --
pipe_proc=None
pipe_path=None
pipe_started=None
pipe_finished=None
jpeg_archive = open(args.save_jpeg_stream, 'xb') if args.save_jpeg_stream else None
phase = dict(browserSetup=0., sceneSetup=0., frameCaptureTransfer=0., pipeWrite=0., assembly=0.)
canvas_seconds = 0.
jpeg_seconds = 0.
peak_sampled_rss = 0
process_cpu_seconds = {}
try:
    import psutil
except ImportError:
    psutil = None
monitor = psutil.Process() if psutil else None


def sample_resources():
    global peak_sampled_rss
    if monitor is None:
        return
    total = 0
    for process in [monitor, *monitor.children(recursive=True)]:
        try:
            cpu = process.cpu_times()
            process_cpu_seconds[process.pid] = cpu.user + cpu.system
            total += process.memory_info().rss
        except psutil.Error:
            continue
    peak_sampled_rss = max(peak_sampled_rss, total)
stream_server=None
stream_sink={'sink':None}
def start_page_server():
    # Loopback HTTP origin is a secure context: WebCodecs/VideoEncoder
    # exists there, unlike about:blank from set_content. Also receives
    # encoded chunks POSTed by the page. Local only, no external network.
    # HTTP/1.1 keep-alive + sequence-dedup sink (turbo.make_stream_handler):
    # HTTP/1.0 closed the connection per chunk POST, which on Windows
    # churns ephemeral ports and surfaced as intermittent
    # "Failed to fetch" under parallel workers; retries reuse the same
    # seq and can never duplicate bytes into the encoder.
    global stream_server
    from http.server import ThreadingHTTPServer
    import threading
    import turbo as _turbo
    handler=_turbo.make_stream_handler(template.encode('utf-8'),
                                       lambda: stream_sink['sink'])
    stream_server=ThreadingHTTPServer(('127.0.0.1',0),handler)
    stream_server.daemon_threads=True
    stream_server.request_queue_size=64
    threading.Thread(target=stream_server.serve_forever,daemon=True).start()
    return stream_server.server_address[1]
def open_pipe(webcodecs=False):
    global pipe_proc, pipe_path, pipe_started, stream_server
    pipe_path = Path(args.segment_out) if segment_mode else proj/'production'/f'video.{args.format}.{args.quality}{scene_suffix}.silent.mp4'
    pipe_path.parent.mkdir(parents=True, exist_ok=True)
    if webcodecs:
        # Annex-B H.264 from the page encoder; remux copy, CFR timestamps
        # rewritten exactly (raw parser pts collapse on long streams).
        cmd=['ffmpeg','-y','-loglevel','error','-f','h264','-i','-',
             '-bsf:v',f'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1,'
                      f'setts=ts=N/({FPS}*TB):duration=1/({FPS}*TB)',
             '-c:v','copy','-video_track_timescale',str(FPS*1000),
             '-movflags','+faststart',str(pipe_path)]
    else:
        cmd=['ffmpeg','-y','-loglevel','error',
             '-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','-',
             '-c:v',vcodec,*vopts,
             '-pix_fmt','yuv420p','-movflags','+faststart',str(pipe_path)]
    pipe_started=time.perf_counter()
    pipe_proc=subprocess.Popen(cmd, stdin=subprocess.PIPE)
    if webcodecs:
        import turbo as _turbo
        stream_sink['sink']=_turbo.StreamSink(pipe_proc.stdin)
        return stream_server.server_address[1] if stream_server else None

def close_pipe():
    global pipe_finished
    if pipe_proc and pipe_proc.stdin:
        pipe_proc.stdin.close()
    rc = pipe_proc.wait() if pipe_proc else 0
    pipe_finished=time.perf_counter()
    if rc!=0:
        raise SystemExit(f'ffmpeg pipe encode failed ({rc})')

setup_start = time.perf_counter()
with sync_playwright() as p:
    from local_settings import browser_executable
    exe = browser_executable(args.browser_executable)
    launch_args=["--force-color-profile=srgb","--font-render-hinting=none","--allow-file-access-from-files"]
    browser = p.chromium.launch(executable_path=exe, headless=True, args=launch_args) if exe else p.chromium.launch(headless=True, args=launch_args)
    # Not offline=True: that blocks even loopback. The route guard below
    # aborts every non-loopback request when adapters are loaded.
    context = browser.new_context(viewport={'width':RW,'height':RH}, device_scale_factor=1,
                                  service_workers='block')
    browser_gpu = {}
    try:
        system_gpu = browser.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
        status = system_gpu.get('featureStatus',{})
        browser_gpu = {key: status.get(key) for key in ('2d_canvas','gpu_compositing','webgl')}
        browser_gpu['devices'] = [device.get('deviceString') for device in system_gpu.get('devices',[])]
    except Exception:
        pass  # CDP feature reporting is optional for render correctness.
    page = context.new_page()
    if loaded_adapters:
        page.route('**/*', lambda route: route.continue_() if route.request.url.startswith('http://127.0.0.1:') else route.abort())
    page_errors=[]
    page.on('pageerror',lambda error: page_errors.append(str(error)))
    _page_port=start_page_server()
    page.goto(f'http://127.0.0.1:{_page_port}/', wait_until='load')
    page.evaluate("cfg => { window.__CFG__ = cfg; }", {'width':RW,'height':RH,'fps':FPS,'burnSubtitles':args.burn_subtitles,
                   'subtitleMode':subtitle_mode,'suppressCaptions':args.subtitle_mode in ('none','selectable'),
                   'showSceneCaption':args.subtitle_mode is None and not args.burn_subtitles,
                   'captionFonts':caption_font_cfg,
                   'transitionMode':args.transition_mode,'transitionSeconds':.5,'performanceProfile':args.profile})
    if caption_font_cfg:
        # First frame must not draw captions in a fallback font.
        page.evaluate("""async specs => {
          await Promise.all(specs.map(spec =>
            document.fonts.load(`${spec.weight} 32px '${spec.family}'`)));
          await document.fonts.ready;
        }""", list({spec['id']: spec for spec in
                    [caption_font_cfg['default'], *caption_font_cfg['byStyle'].values()]}.values()))
    if page_errors:
        raise SystemExit('Renderer initialization failed: '+page_errors[0])
    if adapter_contexts:
        issue = page.evaluate("""adapters=>{
          for(const [style,context] of Object.entries(adapters)){
            if(!VES.getStyle(style)?.draw) return `Missing browser renderer for ${style}`;
            if(context==='webgl2' && !document.createElement('canvas').getContext('webgl2'))
              return `WebGL2 is unavailable for ${style}`;
          }
        }""",adapter_contexts)
        if issue:
            raise SystemExit(issue)
    for scene in scenes:
        if scene.get('graphic')=='illustration-plate':
            issue=page.evaluate("plate => window.VES.illustrationPlates.validate(plate)",scene.get('illustration'))
            if issue:
                raise SystemExit(f"Invalid illustration in scene {scene.get('id')}: {issue}")
        if scene.get('graphic')=='vector-scene':
            issues=page.evaluate("art => window.VES.vectorScene.validate(art)",scene.get('artwork'))
            if issues:
                raise SystemExit(f"Invalid vector scene {scene.get('id')}: {issues[0]['message']}")

    use_pipe = args.capture in ('pipe','auto','webcodecs')
    use_webcodecs = False
    webcodecs_hw = None
    if use_pipe and args.capture in ('auto','webcodecs') and args.jpeg_source == 'canvas' and not jpeg_archive:
        _bitrate = target_bitrate  # compact capped VBR, was 20/12 Mbps fixed
        _setup = page.evaluate("""async cfg => {
          if (typeof VideoEncoder === 'undefined') return 'no VideoEncoder';
          for (const hw of ['prefer-hardware','no-preference','prefer-software']) {
            const conf = {codec:'avc1.64002A', width:cfg.w, height:cfg.h,
              bitrate:cfg.bitrate, framerate:cfg.fps, latencyMode:'quality',
              hardwareAcceleration:hw, avc:{format:'annexb'}};
            try {
              const sup = await VideoEncoder.isConfigSupported(conf);
              if (!sup.supported) continue;
              window.__VES_ENC_CFG__ = conf; window.__VES_ENC_HW__ = hw;
              return 'ok:' + hw;
            } catch(e) {}
          }
          return 'unsupported';
        }""", {'w':RW,'h':RH,'fps':FPS,'bitrate':_bitrate})
        if str(_setup).startswith('ok:'):
            _port = open_pipe(webcodecs=True)
            page.evaluate("""port => {
              window.__VES_POSTS__ = []; window.__VES_POST_BYTES__ = 0;
              window.__VES_ENC_ERR__ = null;
              // Serialized, sequence-tagged, retrying chunk transport:
              // unbounded concurrent POSTs + a fresh TCP connection per
              // chunk intermittently failed on Windows ("Failed to
              // fetch"); retries reuse the seq and the server dedupes,
              // so recovery never duplicates bytes. Exact cause kept.
              let __vesSeq = 0;
              let __vesChain = Promise.resolve();
              const __vesPost = buf => {
                const seq = __vesSeq++;
                window.__VES_POST_BYTES__ += buf.byteLength;
                const attempt = async n => {
                  try {
                    const r = await fetch(
                      `http://127.0.0.1:${port}/stream?seq=${seq}`,
                      {method:'POST', body:buf});
                    if (!r.ok) throw new Error('HTTP ' + r.status + ' ' +
                      (await r.text()).slice(0, 200));
                  } catch (e) {
                    if (n >= 4) throw new Error(
                      'chunk POST seq=' + seq + ' bytes=' + buf.byteLength +
                      ' failed after 4 attempts: ' + String(e && e.message || e));
                    await new Promise(r => setTimeout(r, [100,300,900][n]));
                    return attempt(n + 1);
                  }
                };
                const pr = __vesChain.then(() => attempt(0));
                __vesChain = pr.catch(() => {});
                window.__VES_POSTS__.push(pr.finally(() => {
                  window.__VES_POST_BYTES__ -= buf.byteLength; }));
              };
              window.__VES_ENC__ = new VideoEncoder({
                output: chunk => {
                  const buf = new ArrayBuffer(chunk.byteLength);
                  chunk.copyTo(buf);
                  __vesPost(buf);
                },
                error: e => { window.__VES_ENC_ERR__ = String(e); }});
              window.__VES_ENC__.configure(window.__VES_ENC_CFG__);
            }""", _port)
            use_webcodecs = True
            webcodecs_hw = str(_setup).split(':',1)[-1]
            print(f'VES_CAPTURE webcodecs {_setup}', flush=True)
        elif args.capture == 'webcodecs':
            raise SystemExit('WebCodecs AVC encoder unavailable: ' + str(_setup))
    if use_pipe and not use_webcodecs:
        open_pipe()
    phase['browserSetup'] = time.perf_counter() - setup_start
    elapsed_duration = 0.0
    emitted_index = 0
    subtitle_index = 0
    previous_payload=None
    active_asset=None
    active_artwork=None
    render_frame = """async ([t, caption, quality, evidence, measure]) => {
      if (evidence) {
        const [bytes, mime, credit, moving] = evidence;
        const element = new Image();
        element.src = `data:${mime};base64,${bytes}`;
        await element.decode();
        window.__VES_EVIDENCE__ = {element, credit, moving};
      }
      const started = performance.now();
      window.__VES_CAPTION__ = caption;
      window.__VES_MEASURE_ADAPTER__ = measure;
      window.__renderFrame(t);
      const drawn = performance.now();
      if (quality == null) return;
      const data = document.querySelector('#c').toDataURL('image/jpeg', quality);
      return [data.slice(data.indexOf(',')+1), drawn-started, performance.now()-drawn];
    }"""
    for si, scene in enumerate(scenes):
        scene_start_wall = time.perf_counter()
        dur=float(scene.get('durationSec',5))
        elapsed_duration += dur
        frames=max(0,int(round(elapsed_duration*FPS))-frame_index)
        scene_payload=dict(scene)
        if tl.get('style',{}).get('palette'):
            scene_payload.setdefault('palette', tl['style']['palette'])
        page.evaluate("value => { window.__SCENE__=value.scene; window.__PREV_SCENE__=value.previous; }",
                      {'scene':scene_payload,'previous':previous_payload})
        asset = None
        decoded = evidence_frames.get(si)
        if scene.get('visualStyle') in MEDIA_STYLES:
            key = scene['lemo']['asset']
            asset = evidence_assets[key]
        if scene.get('visualStyle') in ART_STYLES:
            keys = tuple(dict.fromkeys(artwork_ids(scene['lemo'])))
            if keys != active_artwork:
                payload = {}
                for art_id in keys:
                    image = artwork_assets[art_id]
                    payload[art_id] = {
                        'data':f"data:{image['mime']};base64,"+base64.b64encode(image['path'].read_bytes()).decode('ascii'),
                        'chromaKey':image.get('chromaKey',False),
                    }
                page.evaluate('(artwork) => VES.localArtwork.load(artwork)', payload)
                active_artwork = keys
        scene_layout=None
        layout_samples=[]
        scene_first_frame=frame_index
        phase['sceneSetup'] += time.perf_counter() - scene_start_wall
        for fi in range(frames):
            if segment_mode and not (args.segment_start_frame <= frame_index < args.segment_end_frame):
                frame_index += 1
                continue
            t = fi/FPS
            caption = ''
            if args.burn_subtitles:
                global_time=frame_index/FPS
                while subtitle_index < len(subtitle_cues) and subtitle_cues[subtitle_index]['end'] <= global_time:
                    subtitle_index += 1
                if subtitle_index < len(subtitle_cues) and subtitle_cues[subtitle_index]['start'] <= global_time:
                    caption=subtitle_cues[subtitle_index]['text']
            capture_start = time.perf_counter()
            evidence = None
            if asset and decoded:
                image = decoded[min(fi,len(decoded)-1)]
                if image != active_asset:
                    evidence = [base64.b64encode(image.read_bytes()).decode('ascii'),'image/jpeg',asset['credit'],True]
                    active_asset = image
            elif asset and key != active_asset:
                evidence = [base64.b64encode(asset['path'].read_bytes()).decode('ascii'),asset['mime'],asset['credit'],False]
                active_asset = key
            quality = args.jpeg_quality / 100 if use_pipe and not use_webcodecs and args.jpeg_source == 'canvas' else None
            sample_layout = fi in (frames//5, frames//2, 4*frames//5)
            frame = [t, caption, quality, evidence, sample_layout]
            if use_webcodecs:
                draw_ms, enc_ms = page.evaluate("""async ([t, caption, evidence, measure, idx, fps, keyEvery]) => {
                  if (evidence) {
                    const [bytes, mime, credit, moving] = evidence;
                    const element = new Image();
                    element.src = `data:${mime};base64,${bytes}`;
                    await element.decode();
                    window.__VES_EVIDENCE__ = {element, credit, moving};
                  }
                  const started = performance.now();
                  window.__VES_CAPTION__ = caption;
                  window.__VES_MEASURE_ADAPTER__ = measure;
                  window.__renderFrame(t);
                  const drawn = performance.now();
                  const frame = new VideoFrame(document.querySelector('#c'),
                    {timestamp: Math.round(idx * 1000000 / fps),
                     duration: Math.round(1000000 / fps)});
                  window.__VES_ENC__.encode(frame, {keyFrame: idx % keyEvery === 0});
                  frame.close();
                  while (window.__VES_ENC__.encodeQueueSize > 4 ||
                         window.__VES_POST_BYTES__ > 8388608)
                    await new Promise(r => setTimeout(r, 2));
                  if (window.__VES_ENC_ERR__) throw new Error(window.__VES_ENC_ERR__);
                  return [drawn - started, performance.now() - drawn];
                }""", [t, caption, evidence, sample_layout, emitted_index, FPS,
                        100000 if segment_mode else FPS * 5])
                canvas_seconds += draw_ms/1000
                jpeg_seconds += enc_ms/1000
                emitted_index += 1
                phase['frameCaptureTransfer'] += time.perf_counter() - capture_start
            elif use_pipe:
                if args.jpeg_source == 'canvas':
                    encoded, draw_ms, jpeg_ms = page.evaluate(render_frame, frame)
                    canvas_seconds += draw_ms/1000
                    jpeg_seconds += jpeg_ms/1000
                    img_bytes = base64.b64decode(encoded)
                else:
                    page.evaluate(render_frame, frame)
                    img_bytes = page.screenshot(type='jpeg', quality=args.jpeg_quality)
                phase['frameCaptureTransfer'] += time.perf_counter() - capture_start
                write_start = time.perf_counter()
                if jpeg_archive:
                    jpeg_archive.write(img_bytes)
                pipe_proc.stdin.write(img_bytes)
                phase['pipeWrite'] += time.perf_counter() - write_start
            else:
                page.evaluate(render_frame, frame)
                out = frames_dir / f"frame_{frame_index:06d}.png"
                page.screenshot(path=str(out), type='png')
                phase['frameCaptureTransfer'] += time.perf_counter() - capture_start
            if sample_layout:
                layout_sample=page.evaluate("""() => ({
                    layout: window.__VES_LAYOUT_REPORT__ || null,
                    caption: window.__VES_SUBTITLE_BOUNDS__ || null
                })""")
                layout_sample['timeSec']=round(frame_index/FPS,3)
                layout_samples.append(layout_sample)
                if fi==frames//2:
                    scene_layout=layout_sample['layout']
            frame_index += 1
            if frame_index % 120 == 1:
                sample_resources()
        scene_reports.append({'id':scene.get('id'), 'frames':frames, 'durationSec':dur, 'layoutSamples':layout_samples,
                              'layout':scene_layout or {'engine':'unmanaged','valid':None,'coverage':'none',
                              'issues':[{'code':'not-instrumented','severity':'high','component':'scene',
                                         'message':'Legacy scene has no measured composition report'}]},
                              'layoutSampleSec':round((scene_first_frame+frames//2)/FPS,3)})
        if page_errors:
            raise SystemExit('Renderer page error: '+page_errors[0])
        if os.environ.get('VES_DASHBOARD_PROGRESS') == '1':
            print(f'VES_RENDER_SCENE {si+1}/{len(scenes)}',flush=True)
        previous_payload=scene_payload
    if use_webcodecs:
        page.evaluate("""async () => {
          await window.__VES_ENC__.flush();
          await Promise.all(window.__VES_POSTS__);
          if (window.__VES_ENC_ERR__) throw new Error(window.__VES_ENC_ERR__);
        }""")
    illustration_cache=page.evaluate('() => window.VES.illustrationPlates?.stats() || null')
    sample_resources()
    context.close(); browser.close()
if jpeg_archive:
    jpeg_archive.close()

encode_seconds = None
if pipe_proc:
    enc_t0=time.perf_counter()
    close_pipe()
    encode_seconds = round(time.perf_counter()-enc_t0,3)
    silent = pipe_path
    render_seconds = time.perf_counter() - render_t0
else:
    silent = proj/'production'/f'video.{args.format}.{args.quality}{scene_suffix}.silent.mp4'
    silent.parent.mkdir(parents=True, exist_ok=True)
    cmd=['ffmpeg','-y','-framerate',str(FPS),'-i',str(frames_dir/'frame_%06d.png'),'-c:v',vcodec,*vopts,'-pix_fmt','yuv420p','-movflags','+faststart',str(silent)]
    enc_t0=time.perf_counter()
    r=subprocess.run(cmd,capture_output=True,text=True,encoding='utf-8',errors='replace')
    encode_seconds = round(time.perf_counter()-enc_t0,3)
    if r.returncode!=0:
        print(r.stderr[-2000:], file=sys.stderr); sys.exit(r.returncode)
    render_seconds = time.perf_counter() - render_t0
if segment_mode:
    print(json.dumps({'ok':True,'segment':str(silent),'frames':args.segment_end_frame-args.segment_start_frame,
                      'encoder':used_encoder,'renderSeconds':round(render_seconds,3)}))
    sys.exit(0)
narr = proj/'production'/'narration'/'narration-master.wav'
subtitles = proj/'production'/'subtitles'/f'subtitles.{args.format}.srt'
final = proj/'output'/f"{'final-long-form' if args.format=='long-form' else 'final-short-form'}{'-preview' if args.quality!='production' else ''}{scene_suffix}.mp4"
final.parent.mkdir(parents=True, exist_ok=True)
cmd2=['ffmpeg','-y','-i',str(silent)]
next_input=1
if narr.exists():
    audio_input=next_input
    if args.scene:
        cmd2+=['-ss',str(scene_start)]
    cmd2+=['-i',str(narr)]
    next_input+=1
embed_subtitles=subtitles.exists() and not args.scene and subtitle_mode!='none'
if embed_subtitles:
    subtitle_input=next_input
    cmd2+=['-i',str(subtitles)]
cmd2+=['-map','0:v:0','-c:v','copy']
if narr.exists():
    cmd2+=['-map',f'{audio_input}:a:0','-c:a','aac','-b:a',str(_turbo.audio_bitrate(args.quality))]
if embed_subtitles:
    cmd2+=['-map',f'{subtitle_input}:s:0','-c:s','mov_text','-metadata:s:s:0','language=eng']
cmd2+=['-t',str(frame_index/FPS),'-movflags','+faststart',str(final)]
assembly_start = time.perf_counter()
r=subprocess.run(cmd2,capture_output=True,text=True,encoding='utf-8',errors='replace')
phase['assembly'] = time.perf_counter() - assembly_start
if r.returncode!=0:
    print(r.stderr[-2000:], file=sys.stderr); sys.exit(r.returncode)
if any(digest_file(path)!=source_hashes[name] for name,path in source_paths.items()):
    raise SystemExit('A render input changed during rendering; output is unverified and will not receive a render report')
temp_frames_bytes = 0
if frames_dir.exists():
    for root,_,files in os.walk(frames_dir):
        for fn in files:
            try: temp_frames_bytes += os.path.getsize(os.path.join(root,fn))
            except: pass
# cleanup temp frames by default (keeps disk use bounded); keep only when explicitly requested
if not args.keep_frames:
    shutil.rmtree(frames_dir, ignore_errors=True)
with open(final,'rb') as f:
    final_hash=hashlib.file_digest(f,'sha256').hexdigest() if hasattr(hashlib,'file_digest') else None
if final_hash is None:
    digest=hashlib.sha256()
    with open(final,'rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''): digest.update(chunk)
    final_hash=digest.hexdigest()
report={'project':str(proj),'format':args.format,'quality':args.quality,'width':W,'height':H,'renderWidth':RW,'renderHeight':RH,'fps':FPS,'frames':frame_index,'scenes':scene_reports,'silentVideo':str(silent),'finalVideo':str(final),'finalSha256':final_hash,'sourceSha256':source_hashes,'completeTimeline':not args.scene and not args.max_seconds,'narrationUsed':narr.exists(),'subtitleMode':subtitle_mode,'subtitlesEmbedded':bool(embed_subtitles),'subtitlesBurned':args.burn_subtitles,'captionFont':args.caption_font,'captionFontsByStyle':caption_fonts_by_style,'transitionMode':args.transition_mode,'transitionVersion':'crossfade-separated-labels-v1' if args.transition_mode=='crossfade' else None,'transitionSeconds':.5 if args.transition_mode=='crossfade' else None,'encoder':used_encoder,'requestedEncoder':os.environ.get('_VES_ORIGINAL_ENCODER',args.encoder),'encoderFallbackReason':os.environ.get('_VES_ENCODER_FALLBACK_REASON') or encoder_fallback_reason,'capture':'webcodecs' if use_webcodecs else args.capture,'webcodecsHardwareAcceleration':webcodecs_hw,'jpegQuality':(int(args.jpeg_quality) if args.capture=='pipe' else None),'renderSeconds':round(render_seconds,3),'renderFps': round((frame_index/max(0.001,render_seconds)),3), 'avgFrameMs': round((render_seconds*1000/max(1,frame_index)),3), 'encodeSeconds':encode_seconds if not pipe_proc else None, 'encoderDrainSeconds':encode_seconds if pipe_proc else None, 'totalSeconds':round(time.perf_counter()-render_t0,3), 'finalSizeBytes': (final.stat().st_size if final.exists() else None), 'tempFramesBytes': temp_frames_bytes, 'framesKept': bool(args.keep_frames and frames_dir.exists()), 'framesPath':str(frames_dir) if args.keep_frames else None}
if loaded_adapters:
    report['styleAdapters'] = loaded_adapters
    report['styleBackends'] = adapter_contexts
    report['rendererNetwork'] = 'offline context; page requests blocked'
rep_path=proj/'reports'/f'render-{args.format}-{args.quality}{scene_suffix}.json'
report.update(performanceProfile=args.profile, jpegSource=args.jpeg_source if pipe_proc else None,
              illustrationCache=illustration_cache,
              phaseSeconds={key: round(value,3) for key,value in phase.items()},
              durationSec=frame_index/FPS, logicalCores=os.cpu_count(),
              hardwareEncoding=used_encoder=='h264_nvenc', browserAcceleration=browser_gpu or None,
              encoderOptions=vopts, canvasDrawSeconds=round(canvas_seconds,3) if pipe_proc and args.jpeg_source=='canvas' else None,
              jpegReadbackAndCompressionSeconds=round(jpeg_seconds,3) if pipe_proc and args.jpeg_source=='canvas' else None,
              estimatedTransferAndDriverSeconds=round(max(0,phase['frameCaptureTransfer']-canvas_seconds-jpeg_seconds),3)
                  if pipe_proc and args.jpeg_source=='canvas' else None,
              encoderPipelineWallSeconds=round(pipe_finished-pipe_started,3) if pipe_proc else encode_seconds,
              sampledEncoderCpuSeconds=process_cpu_seconds.get(pipe_proc.pid) if pipe_proc and monitor else None,
              sampledProcessTreePeakRssBytes=peak_sampled_rss or None,
              sampledProcessTreeCpuSeconds=round(sum(process_cpu_seconds.values()),3) if monitor else None)
rep_path.parent.mkdir(parents=True, exist_ok=True)
json.dump(report, open(rep_path,'w',encoding='utf-8'), indent=2)
print(json.dumps({'ok':True,'final':str(final),'frames':frame_index,'durationSec':frame_index/FPS}, indent=2))

