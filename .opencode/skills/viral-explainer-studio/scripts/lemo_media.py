"""Resolve credited evidence assets inside a project for offline rendering."""
from hashlib import sha256
import json
import math
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit


MEDIA_STYLES = {'lemo:caption-news'}
ART_STYLES = {'lemo:text-flash-cuts', 'lemo:manga-panels', 'lemo:comic-history'}
MEDIA_TYPES = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webm': 'video/webm'}
ASSET_ID = re.compile(r'[a-zA-Z0-9_-]{1,64}')
MAX_BYTES = 32 * 1024 * 1024


def load_media(project, required=None, *, artwork=False):
    folder = project/'assets'
    root = folder.resolve()
    filename = 'artwork.json' if artwork else 'evidence.json'
    manifest = (folder/filename).resolve()
    if not root.is_relative_to(project.resolve()) or not manifest.is_relative_to(root):
        raise ValueError('Evidence assets must be inside the project assets folder')
    try:
        entries = json.loads(manifest.read_text(encoding='utf-8'))
    except FileNotFoundError as exc:
        if artwork:
            raise ValueError('Place original or licensed PNG/JPEG art in assets/ and list it in assets/artwork.json.') from exc
        raise ValueError('Place credited photos, document images or WebM footage in assets/ and list them in assets/evidence.json.') from exc
    if not isinstance(entries,dict) or not entries or len(entries)>150:
        raise ValueError(f'{filename} must map 1–150 asset IDs to records')

    assets = {}
    for key in entries if required is None else sorted(required):
        entry = entries.get(key)
        if not isinstance(entry,dict) or not ASSET_ID.fullmatch(key):
            raise ValueError(f'Missing or invalid asset record: {key}')
        fields = ('file','credit','source','rights','description')
        if any(not isinstance(entry.get(field),str) or not entry[field].strip() for field in fields):
            raise ValueError(f'{key} needs a file, credit, source, rights and description')
        if not artwork:
            source = urlsplit(entry['source'])
            if source.scheme not in ('http','https') or not source.hostname or source.username:
                raise ValueError(f'{key} needs a public source URL')
        if len(entry['credit'])>90 or len(entry['description'])>500:
            raise ValueError(f'{key} needs a concise credit and description')
        relative = Path(entry['file'])
        path = (root/relative).resolve()
        mime = MEDIA_TYPES.get(path.suffix.lower())
        if (relative.is_absolute() or relative.drive or not path.is_relative_to(root) or not mime
                or not path.is_file() or not 0<path.stat().st_size<=MAX_BYTES):
            raise ValueError(f'{key} needs a local JPEG, PNG or WebM up to 32 MiB inside assets/')
        if artwork and (not mime.startswith('image/') or type(entry.get('chromaKey',False)) is not bool):
            raise ValueError(f'{key} needs a PNG or JPEG and an optional boolean chromaKey')
        duration = None
        if mime=='video/webm':
            result = subprocess.run(
                ['ffprobe','-v','error','-f','matroska','-select_streams','v:0',
                 '-show_entries','stream=codec_name:format=duration','-of','json',str(path)],
                capture_output=True,text=True,encoding='utf-8',errors='replace',timeout=20,check=False,
            )
            try:
                probe = json.loads(result.stdout)
                duration = float(probe['format']['duration'])
                if result.returncode or probe['streams'][0]['codec_name'] not in ('vp8','vp9','av1') or not (
                    math.isfinite(duration) and duration>0
                ):
                    raise ValueError()
            except (ValueError,IndexError,KeyError,TypeError) as exc:
                raise ValueError(f'{key} must be a playable WebM with a known duration') from exc
        else:
            with path.open('rb') as stream:
                signature = stream.read(8)
            expected = b'\xff\xd8\xff' if mime=='image/jpeg' else b'\x89PNG\r\n\x1a\n'
            if not signature.startswith(expected):
                raise ValueError(f'{key} does not match its image file extension')
        assets[key] = dict(entry,path=path,mime=mime,duration=duration)
    return assets


def scene_media(project, scenes):
    models = [scene['lemo'] for scene in scenes if scene.get('lemo',{}).get('style') in MEDIA_STYLES]
    if not models:
        return {}
    assets = load_media(project,{model['asset'] for model in models})
    for model in models:
        asset = assets[model['asset']]
        start, end = model.get('inSec'), model.get('outSec')
        if asset['duration'] is None:
            if start is not None:
                raise ValueError(f"{model['asset']} is a still; omit footage trim times")
        elif start is None or end > asset['duration']:
            raise ValueError(f"{model['asset']} needs trim times within its footage duration ({asset['duration']:.2f}s)")
        elif model.get('highlight') is not None:
            raise ValueError(f"{model['asset']} needs a still document image for a source highlight")
    return assets


def artwork_ids(model):
    if model['style']=='lemo:manga-panels':
        return model['panels']
    if model['style']=='lemo:comic-history':
        return [model['map'],*model['puppets']]
    return [model['character']]


def scene_artwork(project, scenes):
    models = [scene['lemo'] for scene in scenes if scene.get('lemo',{}).get('style') in ART_STYLES]
    if not models:
        return {}
    assets = load_media(project,{key for model in models for key in artwork_ids(model)},artwork=True)
    from PIL import Image
    for key, asset in assets.items():
        try:
            with Image.open(asset['path']) as image:
                if image.width*image.height > 16_000_000:
                    raise ValueError(f'{key} exceeds the 16-megapixel artwork limit')
                image.verify()
        except (OSError,Image.DecompressionBombError) as exc:
            raise ValueError(f'{key} is not a decodable still image') from exc
    for model in models:
        if model['style']=='lemo:comic-history':
            if assets[model['map']].get('chromaKey'):
                raise ValueError('Comic History needs an opaque map; set chromaKey only on puppet artwork')
            for key in model['puppets']:
                asset = assets[key]
                if not asset.get('chromaKey'):
                    with Image.open(asset['path']) as image:
                        if image.convert('RGBA').getchannel('A').getextrema()[0]==255:
                            raise ValueError(f'{key} needs transparent or green-screen puppet artwork')
    return assets


def source_fingerprints(evidence, artwork):
    """Hash the selected files and only the inventory records used in the cut."""
    from lemo_styles import sha
    groups={}
    for name,assets in (('evidenceAssets',evidence),('artworkAssets',artwork)):
        if not assets:
            continue
        records={}
        for key,asset in assets.items():
            record={field:asset[field] for field in ('file','credit','source','rights','description')}
            record['chromaKey']=asset.get('chromaKey',False)
            record['bytesSha256']=sha(asset['path'])
            records[key]=record
        groups[name]=sha256(json.dumps(records,sort_keys=True,ensure_ascii=False).encode('utf-8')).hexdigest()
    return groups


def extract_frames(asset, model, duration, fps, directory):
    """Decode a trimmed clip with FFmpeg so seeking is independent of Chromium."""
    directory.mkdir()
    span = min(duration,model['outSec']-model['inSec'])
    command = [
        'ffmpeg','-v','error','-nostdin','-ss',str(model['inSec']),'-f','matroska','-i',str(asset['path']),
        '-map','0:v:0','-an','-t',str(span),'-vf',f'fps={fps},scale=1920:1920:force_original_aspect_ratio=decrease',
        '-q:v','3','-threads','1',str(directory/'%08d.jpg'),
    ]
    result = subprocess.run(command,capture_output=True,text=True,encoding='utf-8',errors='replace',timeout=max(30,span*8),check=False)
    frames = sorted(directory.glob('*.jpg'))
    if result.returncode or not frames:
        raise ValueError(f"Cannot decode evidence excerpt {model['asset']}: {result.stderr.strip()}")
    return frames
