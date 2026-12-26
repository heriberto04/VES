"""Prepare local Film assets via ComfyUI's stdio MCP server before rendering."""
import argparse
import asyncio
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import tempfile
from urllib.parse import urlsplit

from PIL import Image

from lemo_media import ASSET_ID, MAX_BYTES, load_media


def workflow_path():
    configured = os.getenv('VES_COMFY_WORKFLOW')
    if configured:
        return Path(configured).expanduser()
    roots = [Path.home() / 'Documents' / 'ComfyUI']
    if os.getenv('APPDATA'):
        desktop = Path(os.environ['APPDATA']) / 'Comfy Desktop' / 'installations.json'
        if desktop.is_file():
            installations = json.loads(desktop.read_text(encoding='utf-8-sig'))
            roots.extend(Path(row['installPath']) / 'ComfyUI'
                         for row in installations if row.get('installPath'))
    matches = []
    for root in roots:
        path = root / 'user/default/workflows/Text to Image.json'
        if path.is_file():
            matches.append(path)
    if len(matches) != 1:
        raise ValueError('Set VES_COMFY_WORKFLOW to your local Text to Image.json.')
    return matches[0]


def graph_for(workflow, prompt, width, height, seed, prefix):
    """Expand the saved MOSS subgraph, retaining its selected models and sampler."""
    groups = workflow.get('definitions', {}).get('subgraphs', [])
    if len(groups) != 1:
        raise ValueError('Expected the MOSS-Image Text to Image workflow with one subgraph.')
    group = groups[0]
    nodes = {n['type']: n for n in workflow['nodes']}
    form = nodes[group['id']]
    fields = [i['name'] for i in group['inputs'] if i['name'] != 'image']
    values = dict(zip(fields, form['widgets_values'], strict=True))
    if values['switch'] or values['switch_1']:
        raise ValueError('This workflow needs its optional prompt rewrite and SLG switches off.')
    internal = {n['id']: n for n in group['nodes']}
    links = {(l['target_id'], l['target_slot']): l['origin_id'] for l in group['links']}
    output = next(l['origin_id'] for l in group['links'] if l['target_id'] == -20)
    save = nodes['SaveImage']
    graph = {}

    def add(node_id):
        node = internal[node_id]
        kind = node['type']
        if kind in ('PreviewAny', 'ComfySwitchNode'):
            return add(links[node_id, 0])
        if kind == 'PrimitiveStringMultiline':
            return prompt
        if str(node_id) in graph:
            return [str(node_id), 0]
        if kind not in ('UNETLoader', 'CLIPLoader', 'VAELoader', 'CLIPTextEncode',
                        'KSampler', 'EmptyFlux2LatentImage', 'VAEDecode'):
            raise ValueError(f'Unsupported node in local image workflow: {kind}')
        inputs = {}
        for index, slot in enumerate(node['inputs']):
            name = slot['name']
            source = links.get((node_id, index))
            if source == -10:
                inputs[name] = values[name]
            elif source is not None:
                inputs[name] = add(source)
        widgets = node.get('widgets_values', [])
        if kind == 'CLIPLoader':
            inputs.update(type=widgets[1], device=widgets[2])
        elif kind == 'UNETLoader':
            inputs['weight_dtype'] = widgets[1]
        elif kind == 'KSampler':
            inputs.update(seed=seed, denoise=widgets[-1])
        elif kind == 'EmptyFlux2LatentImage':
            inputs.update(width=width, height=height, batch_size=1)
        graph[str(node_id)] = {'class_type': kind, 'inputs': inputs}
        return [str(node_id), 0]

    graph[str(save['id'])] = {'class_type': 'SaveImage',
                              'inputs': {'images': add(output), 'filename_prefix': prefix}}
    return graph


async def generate(graph, folder):
    try:
        from mcp import ClientSession, StdioServerParameters
        from mcp.client.stdio import stdio_client
    except ImportError as exc:
        raise ValueError('Install the optional requirements-comfy.txt for illustrated styles.') from exc

    url = os.getenv('VES_COMFY_URL', 'http://127.0.0.1:8188')
    endpoint = urlsplit(url)
    if (endpoint.scheme != 'http' or endpoint.hostname not in ('localhost', '127.0.0.1')
            or endpoint.username or endpoint.path not in ('', '/') or endpoint.query
            or endpoint.fragment):
        raise ValueError('VES_COMFY_URL must be a local ComfyUI address.')
    command = shutil.which('comfy-mcp')
    if not command:
        raise ValueError('Install comfy-mcp in the VES Python environment.')
    params = StdioServerParameters(command=command, env={**os.environ, 'COMFYUI_URL': url})
    path = folder / 'workflow.json'
    path.write_text(json.dumps(graph, ensure_ascii=False), encoding='utf-8')
    async with stdio_client(params) as (reader, writer):
        async with ClientSession(reader, writer) as session:
            await session.initialize()
            result = await session.call_tool('run_workflow', {
                'workflow_path': str(path), 'wait': True, 'timeout_seconds': 900})
            if result.is_error:
                raise ValueError(f'ComfyUI workflow failed: {result.content[0].text[:600]}')
            data = json.loads(result.content[0].text)
            if not data.get('prompt_id'):
                raise ValueError(f'ComfyUI workflow failed: {str(data)[:600]}')
            prompt_id = data['prompt_id']
            result = await session.call_tool('fetch_outputs', {
                'prompt_id': prompt_id, 'out_dir': str(folder / 'images')})
            if result.is_error:
                raise ValueError(f'ComfyUI download failed: {result.content[0].text[:400]}')
    images = list((folder / 'images').rglob('*.png'))
    if len(images) != 1 or images[0].stat().st_size > MAX_BYTES:
        raise ValueError('ComfyUI must return one PNG up to 32 MiB.')
    return images[0], prompt_id


def prepare(project, plan):
    project = Path(project).resolve()
    folder = project / 'assets'
    folder.mkdir(exist_ok=True)
    manifest = folder / 'artwork.json'
    if not folder.resolve().is_relative_to(project) or manifest.is_symlink():
        raise ValueError('Artwork must stay within this project.')
    entries = json.loads(manifest.read_text(encoding='utf-8')) if manifest.exists() else {}
    if (not isinstance(entries, dict) or not isinstance(plan, dict) or not plan
            or len(set(entries) | set(plan)) > 150):
        raise ValueError('Use 1–150 named artwork entries.')
    workflow = None
    for key, spec in plan.items():
        if not ASSET_ID.fullmatch(key) or not isinstance(spec, dict):
            raise ValueError('Invalid artwork ID or description.')
        if key in entries and 'generation' not in entries[key]:
            continue
        prompt = spec.get('prompt')
        size = spec.get('size', [1024, 1024])
        if not isinstance(prompt, str) or not isinstance(size, list) or len(size) != 2:
            raise ValueError(f'{key}: provide a prompt and size [width, height].')
        prompt = prompt.strip()
        width, height = size
        seed = spec.get('seed', int(sha256(key.encode()).hexdigest()[:12], 16))
        if not prompt or not all(type(n) is int and 256 <= n <= 1920 and n % 16 == 0
                                 for n in (width, height)) or type(seed) is not int or not 0 <= seed < 2**53:
            raise ValueError(f'{key}: provide a prompt, a valid seed and dimensions divisible by 16.')
        if type(spec.get('chromaKey', False)) is not bool:
            raise ValueError(f'{key}: chromaKey must be true or false.')
        if workflow is None:
            workflow = json.loads(workflow_path().read_text(encoding='utf-8-sig'))
        graph = graph_for(workflow, prompt, width, height, seed, f'VES/{key}')
        digest = sha256(json.dumps(graph, sort_keys=True).encode()).hexdigest()
        if entries.get(key, {}).get('generation') == digest:
            load_media(project, [key], artwork=True)
            if entries[key].get('chromaKey', False) != spec.get('chromaKey', False):
                entries[key]['chromaKey'] = spec.get('chromaKey', False)
                save_manifest(manifest, entries)
            continue
        filename = f'{key}-{digest[:12]}.png'
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            try:
                image, job_id = asyncio.run(generate(graph, Path(tmp)))
            except Exception as exc:
                cause = exc
                while getattr(cause, 'exceptions', None):
                    cause = cause.exceptions[0]
                raise ValueError(f'{key}: local ComfyUI MCP failed: {cause}') from exc
            with Image.open(image) as decoded:
                if decoded.format != 'PNG' or decoded.size != (width, height):
                    raise ValueError(f'{key}: image dimensions differ from the requested composition.')
                decoded.verify()
            image.replace(folder / filename)
            entries[key] = {'file': filename, 'credit': 'ComfyUI · MOSS-Image',
                            'source': f'local MCP job {job_id}', 'rights': 'Generated for this project',
                            'description': prompt[:500], 'generation': digest, 'seed': seed,
                            'chromaKey': spec.get('chromaKey', False)}
            save_manifest(manifest, entries)
    return load_media(project, artwork=True)


def save_manifest(manifest, entries):
    with tempfile.TemporaryDirectory(dir=manifest.parent) as tmp:
        pending = Path(tmp) / 'artwork.json'
        pending.write_text(json.dumps(entries, ensure_ascii=False, indent=2), encoding='utf-8')
        pending.replace(manifest)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--project', required=True, type=Path)
    args = parser.parse_args()
    plan = json.loads((args.project / 'authoring/image-plan.json').read_text(encoding='utf-8-sig'))
    print('Artwork ready:', ', '.join(prepare(args.project, plan)))
