"""Compare the same authored shots using VES and the pinned Opuscar engines.

Only selected drawing modules are taken from Git. The authored scene, assets,
camera, clocks and VES composition code are identical on both sides.
"""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

from PIL import Image, ImageChops, ImageDraw, ImageOps

import film_mode
import lemo_styles


MODULES = {
    'crayon-world': ['engine/crayon.js', 'engine/gl.js', 'engine/npr.js'],
    'manga-panels': ['kit.js'],
    'dataviz': ['engine.js'],
    'urban-sketch': ['engine.js'],
    'backrooms': ['world.js', 'tex.js', 'vhs.js', 'osd.js'],
    'brick-toy': ['bricks.js'],
    'glass-product': ['product.js', 'studio.js'],
    'isometric-picture-book': ['engine.js'],
    'lowpoly-island': ['post.js', 'sea.js'],
    'memphis-diorama': ['memphis.js'],
    'paper-popup': ['art.js', 'book.js', 'cutmesh.js', 'paper.js', 'lib.js'],
    'precise-mechanism': ['gears.js', 'outline.js'],
    'tilt-shift': ['city.js', 'ducks.js', 'geo.js', 'post.js', 'sky.js', 'traffic.js', 'train.js'],
    'desktop-flythrough': ['src/cards.js', 'src/world.js'],
    'white-model': ['studio.js'],
    'pip-simulation': ['stage.js', 'blob.js', 'palette.js', 'post.js'],
}


def _stage_reference(official, slug, folder, orientation):
    vendor = Path(film_mode.film_style('lemo:' + slug)['vendor'])
    for path in vendor.glob('*.js'):
        shutil.copyfile(path, folder / path.name)
    sources = {}
    for name in MODULES[slug]:
        relative = f'styles/{slug}/demo/{name}'
        raw = subprocess.check_output(['git', '-C', str(official), 'show',
                                       f'{lemo_styles.REVISION}:{relative}'])
        sources[relative] = hashlib.sha256(raw).hexdigest()
        code = raw.decode('utf-8')
        # The official canvas is called "out". VES owns the stage named "gl".
        if slug == 'manga-panels':
            code = code.replace("document.getElementById('out')", "document.getElementById('gl')")
        # Preserve the original dimensions in landscape, and compare the same
        # primitives on the requested canvas in portrait.
        if orientation == 'vertical':
            code = code.replace('export const W = 1920, H = 1080;',
                                'export const W = 1080, H = 1920;')
            # The source centres crayon coordinates on the original canvas.
            # Rebase the camera as well as the drawing surfaces.
            if name == 'engine/crayon.js':
                code = code.replace('x: 960, y: 540, s: 1', 'x: W / 2, y: H / 2, s: 1')
            code = code.replace('export const W = 1920, H = 1080,',
                                'export const W = 1080, H = 1920,')
            if slug == 'memphis-diorama':
                code = code.replace('cx: 960, cy: 468, hw: 760, hh: 372, r: 34',
                                    'cx: W / 2, cy: H * .433, hw: W * .396, hh: H * .344, r: 34')
        if slug == 'paper-popup' and name == 'book.js':
            # Feed the same authored title to both versions. Preserve the
            # official lettering, even when a font falls back on this host.
            code = code.replace('coverCanvases(drawPipIcon)', 'coverCanvases(drawPipIcon, title)')
            for index, label in enumerate(["'The Little'", '"Sprite\'s"', "'Adventure'", "'~ a paper tale ~'"]):
                code = code.replace('k.fillText(' + label + ',', f'k.fillText(title[{index}],')
        if slug == 'tilt-shift' and name == 'city.js':
            code = code.replace('buildCity(scene)', 'buildCity(scene, signLines)')
            code = code.replace('makeSign(scene)', 'makeSign(scene, signLines)')
            code = code.replace("const L1 = 'TOY TOWN', L2 = 'RUSH HOUR';", 'const [L1, L2] = signLines;')
        if slug == 'desktop-flythrough':
            code = code.replace('document.body.prepend(renderer.domElement);',
                                'if (!opt.offscreen) document.body.prepend(renderer.domElement);')
        if slug in ('white-model', 'pip-simulation'):
            # Give the official engine the same detached canvas and SSAA
            # as the VES stage. The standalone demo mounts its own DOM.
            code = code.replace('makeStudio(W, H, M)', 'makeStudio(W, H, M, canvas)')
            code = code.replace('makeStage({ fov', 'makeStage({ canvas, fov')
            code = code.replace('new THREE.WebGLRenderer({ antialias:',
                                'new THREE.WebGLRenderer({ canvas, antialias:')
            code = code.replace("document.getElementById('stage').appendChild(renderer.domElement);", '')
            code = code.replace("g = ov.getContext('2d')", "g = ov?.getContext('2d')")
            code = code.replace('renderer.setPixelRatio(2)', 'renderer.setPixelRatio(1)')
            code = code.replace('ssaa: 2, ao:', 'ssaa: 1, ao:')
        if name == 'engine/npr.js':
            # The upstream engine keeps its IDs for a whole film. The VES
            # wrapper also supports releasing scenes on arbitrary seeks.
            code += '\nexport function releaseRegion() {}\n'
        (folder / Path(name).name).write_text(code, encoding='utf-8')
    return sources


def _sample_times(scenes):
    times = []
    for i, scene in enumerate(scenes):
        start, end = scene['start'], scene['end']
        if i:
            times.extend([start - 1 / 24, start, start + 2 / 24, start + 8 / 24])
        times.extend(start + (end - start) * q for q in (.18, .5, .85))
    return times


def _compare_frame(reference, actual):
    with Image.open(reference) as a, Image.open(actual) as b:
        if a.size != b.size:
            raise ValueError('Reference and render dimensions differ')
        diff = ImageChops.difference(a.convert('RGB'), b.convert('RGB'))
        maximum = max(hi for _, hi in diff.getextrema())
        mask = ImageChops.lighter(*diff.split()[:2])
        mask = ImageChops.lighter(mask, diff.split()[2])
        changed = sum(mask.histogram()[1:])
        return {'exact': not changed, 'changedPixels': changed, 'maxChannelDelta': maximum,
                'meanDifference': round(sum((i % 256) * n for i, n in enumerate(diff.histogram())) /
                                        (a.width * a.height * 3 * 255), 9)}


def _sheet(path, pairs, orientation):
    selected = [0, len(pairs) // 2, len(pairs) - 1]
    width, height = (490, 276) if orientation == 'horizontal' else (235, 418)
    sheet = Image.new('RGB', (width * 2 + 36, (height + 32) * len(selected) + 12), '#15171b')
    draw = ImageDraw.Draw(sheet)
    for row, index in enumerate(selected):
        t, reference, actual = pairs[index]
        y = 12 + row * (height + 32)
        for col, (label, file) in enumerate([('Opuscar', reference), ('VES', actual)]):
            x = 12 + col * (width + 12)
            draw.text((x, y), f'{label}   {t:.3f} s', fill='white')
            with Image.open(file) as image:
                sheet.paste(ImageOps.contain(image, (width, height)), (x, y + 23))
    sheet.save(path, quality=93)


def compare(official, projects, output, styles):
    report = output / 'results.json'
    result = json.loads(report.read_text(encoding='utf-8')) if report.is_file() else {}
    for slug in styles or MODULES:
        if slug not in MODULES:
            raise ValueError(f'No same-shot reference module mapping for {slug}')
        project = projects / slug
        style = 'lemo:' + slug
        validation = project / 'authoring/film-validation.json'
        if validation.is_file():
            scenes = json.loads(validation.read_text(encoding='utf-8'))['scenes']
        else:
            # Read the exported scene contract, including its actual duration,
            # through the same browser loader as the full capture.
            with tempfile.TemporaryDirectory(prefix='ves-scenes-') as folder:
                scenes = film_mode._run_renderer(project, style, Path(folder), times=[0])['scenes']
        times = _sample_times(scenes)
        result[slug] = {}
        for orientation in film_mode.ORIENTATIONS:
            base = output / slug / orientation
            local, upstream = base / 'ves', base / 'official'
            local.mkdir(parents=True, exist_ok=True)
            upstream.mkdir(exist_ok=True)
            with tempfile.TemporaryDirectory(prefix='ves-reference-') as folder:
                sources = _stage_reference(official, slug, Path(folder), orientation)
                a = film_mode._run_renderer(project, style, upstream, times=times,
                                            orientation=orientation, reference_vendor=folder)
                b = film_mode._run_renderer(project, style, local, times=times,
                                            orientation=orientation)
            if a['scenes'] != b['scenes'] or len(a['frames']) != len(times) or len(b['frames']) != len(times):
                raise ValueError('Different scenes or incomplete reference captures')
            pairs = [(t, upstream / frame['file'], local / other['file'])
                     for t, frame, other in zip(times, a['frames'], b['frames'])]
            measurements = [dict(t=t, **_compare_frame(first, second)) for t, first, second in pairs]
            used = set(a['vendorModules']) & set(b['vendorModules'])
            loaded = [name for name in sources if Path(name).name in used]
            if not loaded:
                raise ValueError(f'No shared official drawing module executed for {slug}')
            result[slug][orientation] = {
                'sourceSha256': sources,
                'loadedModules': loaded,
                'referenceRevision': lemo_styles.REVISION,
                'scope': 'same authored shots, official drawing modules inside VES',
                'viewportAdapted': orientation == 'vertical',
                'samples': measurements,
            }
            _sheet(base / 'comparison.jpg', pairs, orientation)
            print(slug, orientation, sum(m['exact'] for m in measurements), '/', len(times), flush=True)
        report.write_text(json.dumps(result, indent=2), encoding='utf-8')
    return int(any(not m['exact'] for row in result.values() for group in row.values()
                   for m in group['samples']))
