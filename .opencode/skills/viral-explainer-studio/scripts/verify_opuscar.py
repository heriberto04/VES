"""Compare the official style frames to original VES Film fixtures, offline.

Run with a clean checkout of the pinned official repository. References stay
in that checkout. The synthetic fixtures exercise rendering, not the factual
claims, footage or artistic direction of a finished production.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import json
from pathlib import Path
import shutil
import subprocess

from PIL import Image, ImageDraw, ImageOps

import agent_authoring
import film_mode
import lemo_contracts
import lemo_styles
import style_fidelity

TIMES = (0.75, 2, 3.25, 4.5, 4.9, 4.99, 5, 5.1, 5.38, 5.75, 7, 8.25, 9.5, 9.9, 0.75)
ART = {'manga-panels': 'hero', 'comic-history': 'map', 'text-flash-cuts': 'figure'}


def webgl_fixture(slug):
    if slug == 'backrooms':
        return {'path': [[.12, 1.54, 2], [.2, 1.54, -4]]}
    if slug == 'glass-product':
        return {'product': 'phone'}
    if slug == 'lowpoly-island':
        return {'variant': 'day', 'landmark': 'island'}
    if slug == 'tilt-shift':
        return {'train': {'from': -140, 'to': 160}, 'target': [0, 18, -190],
                'cars': [{'from': [-120, -179], 'to': [140, -179], 'color': '#df3835'}]}
    if slug == 'precise-mechanism':
        return {'teeth': [24, 16]}
    if slug == 'desktop-flythrough':
        return {'cards': [{'label': 'Ventana', 'at': [34, 44], 'lines': ['Archivo']},
                          {'label': 'Documento', 'at': [70, 55], 'lines': ['Carpeta']}]}
    if slug == 'pip-simulation':
        return {'agents': [{'at': [30, 48]}, {'at': [52, 65]}, {'at': [72, 40]}],
                'readout': '3 individuos'}
    if slug == 'brick-toy':
        return {'pieces': [
            {'at': [0, 0, 0], 'studs': [4, 4], 'color': 'blue'},
            {'at': [0, 1.2, 0], 'studs': [2, 4], 'color': 'red'},
            {'at': [0, 2.4, 0], 'studs': [2, 2], 'color': 'yellow'}]}
    if slug == 'data-physical':
        return {'labels': ['A', 'B', 'C', 'D'], 'source': 'Serie de prueba',
                'unitPerSheet': 1, 'series': [{'name': 'A', 'values': [4, 8, 12, 17]},
                                             {'name': 'B', 'values': [6, 9, 10, 11]}]}
    if slug == 'map-explainer':
        return {'heights': [[-1, 0, 1, 2, 1], [0, 1, 2, 3, 1], [1, 2, 4, 1, 1],
                            [2, 1, 2, 1, 0], [1, 0, 1, 0, -1]],
                'route': [[-12, 6], [-8, 1], [2, -2], [12, -7]], 'source': 'Relieve sintético'}
    if slug == 'lidar-survey':
        return {'points': [[x / 8, (1 - abs(z) / 30) * 2 + (x % 2) * .01, z / 8]
                           for x in range(-40, 41) for z in range(-25, 26)],
                'source': 'Nube sintética'}
    if slug == 'white-model':
        return {'size': [8, 6], 'b': [[2024, 2], [2026, 3]],
                'p': [[0, 2, [[[-2, -1], [-1, -1], [-1, 1], [-2, 1]]]],
                      [1, 3, [[[0, -1], [2, -1], [2, 1], [0, 1]]]]],
                'decks': [], 'source': 'Maqueta de prueba'}
    return {}


def fixture(project, slug, artwork):
    scenes = project / 'scenes'
    scenes.mkdir(parents=True, exist_ok=True)
    style = 'lemo:' + slug
    row = style_fidelity.fidelity_row(style)
    webgl = film_mode.webgl_engine(style)
    source = '/shared/webgl-film.js' if webgl else '/shared/adapter-film.js'
    if slug in ART:
        source = '/vendor/film.js'
        if not artwork:
            raise ValueError('Illustrated styles require --artwork with an artwork.json inventory.')
        from lemo_media import load_media
        assets = load_media(artwork, [ART[slug]], artwork=True)
        folder = project / 'assets'
        folder.mkdir(exist_ok=True)
        item = assets[ART[slug]]
        shutil.copyfile(item['path'], folder / item['path'].name)
        manifest = json.loads((artwork / 'assets/artwork.json').read_text(encoding='utf-8'))
        manifest = {ART[slug]: dict(manifest[ART[slug]], file=item['path'].name)}
        (folder / 'artwork.json').write_text(json.dumps(manifest), encoding='utf-8')
        model = {'asset': ART[slug]}
    else:
        model = {'model': agent_authoring.style_authoring_spec(style, 'long-form')['example']}
    if slug in ('whiteboard', 'chalkboard'):
        # An actual diagram rather than the three-point schema example.
        strokes = [
            [[18, 72], [18, 42], [38, 22], [58, 42], [58, 72], [18, 72]],
            [[32, 72], [32, 53], [44, 53], [44, 72]],
            [[62, 36], [80, 36], [74, 30], [80, 36], [74, 42]],
            [[12, 77], [86, 77]],
        ]
        model['model']['strokes'] = [
            {'points': points, 'ink': 'accent' if i == 2 else 'main', 'weight': .8}
            for i, points in enumerate(strokes)]
    if slug == 'bauhaus-shapes':
        model['model']['shapes'] = [
            {'kind': kind, 'role': 'protagonist' if i == 0 else 'comparison',
             'amount': value, 'at': [20 + 30 * i, 45], 'label': str(value)}
            for i, (kind, value) in enumerate([('circle', 2), ('square', 4), ('triangle', 5)])]
    if slug == 'one-line':
        model['model']['strokes'][0]['weight'] = 1.2
        model['model']['strokes'][0]['points'] = [
            [4, 50], [18, 50], [18, 35], [32, 18], [46, 35], [46, 70],
            [18, 70], [18, 50], [52, 50], [68, 20], [84, 50], [68, 78],
            [52, 50], [96, 50]]
    if slug == 'urban-sketch':
        model['model']['marks'] = [
            {'points': [[8, 77], [8, 42], [35, 17], [59, 42], [59, 77], [8, 77]],
             'wash': '#a58262'},
            {'points': [[18, 52], [33, 52], [33, 64], [18, 64], [18, 52]], 'wash': '#66949f'},
            {'points': [[44, 77], [44, 54], [53, 54], [53, 77]]},
            {'points': [[67, 78], [76, 38], [85, 78], [67, 78]], 'wash': '#7f9859'},
            {'points': [[5, 79], [92, 79]]}]
    if slug == 'blueprint':
        model['model']['paths'] = [
            {'layer': 'outline', 'points': [[16, 76], [16, 34], [38, 14], [64, 14],
                                           [84, 34], [84, 76], [16, 76]]},
            {'layer': 'detail', 'points': [[35, 42], [65, 42], [65, 58], [35, 58], [35, 42]]},
            {'layer': 'center', 'points': [[50, 8], [50, 84]]},
            {'layer': 'dimension', 'points': [[16, 87], [84, 87]]},
        ]
    if slug in ('teardown', 'hardcore-info'):
        model = {'model': {'components': lemo_contracts.MOUSE_COMPONENT_EXAMPLE,
                           'note': 'Componentes del ratón'}}
    if slug == 'dataviz':
        model = {'model': {'points': [[i, x] for i, x in enumerate(
            [12, 18, 15, 24, 31, 29, 38, 44, 41, 52, 60, 71])],
            'range': [0, 80], 'from': 0, 'through': 11, 'chartType': 'line',
            'source': 'Serie sintética de prueba', 'xLabel': 'Año', 'yLabel': 'Adopción (%)'}}
    if webgl:
        # Synthetic geometry and data used only for renderer tests.
        fixture_model = webgl_fixture(slug)
        if fixture_model:
            model['model'] = fixture_model
    transition = row['transitions'][0]
    if slug in ART:
        transition = row['transitions'][1]
    titles = {'manga-panels': 'Astrónomo', 'comic-history': 'Mapa',
              'text-flash-cuts': 'Astronauta', 'dataviz': 'Adopción anual',
              'urban-sketch': 'Casa de campo'}
    title = titles.get(slug, model.get('model', {}).get('note', 'La Luna'))
    beats = [dict(beatId='b' + str(i + 1), start=5 * i, end=5 * (i + 1),
                  subject=title if not i else 'Detalle', title=title if not i else 'Detalle', **model)
             for i in range(2)]
    beats[0]['transitionToNext'] = transition
    if webgl:
        for i, beat in enumerate(beats):
            beat['geometry'] = 'webgl-3d'
            beat['shot'] = {'type': 'wide' if i == 0 else 'medium',
                            'angle': 'three-quarter', 'movement': 'orbit',
                            'subject': beat['subject']}
    if slug == 'dataviz':
        beats[1]['model'] = {**beats[1]['model'], 'from': 5}
    if slug == 'chalkboard':
        beats[1]['model'] = dict(beats[1]['model'], wipe=True)
    if slug == 'urban-sketch':
        beats[1]['model'] = dict(beats[1]['model'], marks=model['model']['marks'][1:])
    if slug == 'caption-news':
        beats[1]['model'] = dict(beats[1]['model'], caption='Otra perspectiva', keyword='perspectiva')
    if slug == 'caption-news':
        # Only the isolated test page gets a synthetic evidence plate.
        prefix = """
const plate = document.createElement('canvas');
plate.width = plate.naturalWidth = 1280; plate.height = plate.naturalHeight = 720;
const g = plate.getContext('2d');
g.fillStyle = '#82b1d5'; g.fillRect(0, 0, 1280, 720);
g.fillStyle = '#486445'; g.fillRect(0, 360, 1280, 360);
g.fillStyle = '#fff'; g.font = '44px sans-serif'; g.fillText('PRUEBA', 560, 330);
for (let i = 0; i < 22; i++) {
  const x = 20 + i * 58, height = 90 + 80 * Math.sin(i * 2);
  g.fillStyle = '#1a324b'; g.fillRect(x, 570 - height, 46, height);
  g.fillStyle = '#f7d790';
  for (let j = 0; j < height - 20; j += 22) g.fillRect(x + 8, 580 - height + j, 26, 10);
}
window.__VES_EVIDENCE__ = {element: plate, credit: 'Prueba sintética', moving: false};
"""
    else:
        prefix = ''
    (scenes / 'film.js').write_text(
        prefix + f"import {{createFilm}} from '{source}';\n"
        + 'export const DUR = 10, SCENES = ' + json.dumps(beats, ensure_ascii=False)
        + ';\nexport const {init, frame} = createFilm(SCENES);\n', encoding='utf-8')


def render(project, slug, orientation):
    frames = project / orientation
    report = film_mode._run_renderer(project, 'lemo:' + slug, frames,
                                     times=TIMES, orientation=orientation)
    captures = report['frames']
    webgl = [frame.get('webgl') for frame in captures]
    if film_mode.webgl_engine('lemo:' + slug):
        if not all(g and g['style'] == 'lemo:' + slug and g['calls'] > 0
                   and (g['triangles'] or g['points']) for g in webgl):
            raise ValueError(f'{slug}: missing WebGL drawing evidence')
    names = [frame['file'] for frame in captures]
    width, height = film_mode.orientation_dimensions(orientation)
    for name in names:
        with Image.open(frames / name) as image:
            if image.size != (width, height):
                raise ValueError(f'{name}: incorrect dimensions {image.size}')
    exact = captures[0]['sha256'] == captures[-1]['sha256']
    repeat = exact or bool(report.get('gpu', {}).get('webgl') and
                           film_mode.repeat_capture_matches(frames / names[0], frames / names[-1]))
    motion = film_mode.scene_motion_metrics(frames, names[:5], span_seconds=5)
    second = film_mode.scene_motion_metrics(frames, names[9:14], span_seconds=5)
    changes = [film_mode.frame_diff(frames / names[i], frames / names[i+1])
               for i in range(5, 9)]
    return {'exactRepeat': exact, 'repeat': repeat, 'motion': motion, 'secondMotion': second,
            'transitionDelta': max(changes), 'transitionSteps': changes,
            'width': width, 'height': height, 'frames': len(names),
            **({'webgl': webgl} if webgl[0] else {})}


def compare_sheet(reference, project, slug):
    sheet = Image.new('RGB', (1450, 488), '#17191e')
    draw = ImageDraw.Draw(sheet)
    for title, path, x, width in [
        ('Opuscar', reference, 12, 540),
        ('VES 16:9', project / 'horizontal/frame-002.jpg', 564, 540),
        ('VES 9:16', project / 'vertical/frame-002.jpg', 1116, 246),
    ]:
        with Image.open(path) as frame:
            thumb = ImageOps.contain(frame, (width, 434))
            sheet.paste(thumb, (x, 40))
        draw.text((x, 12), title + '   ' + slug, fill='white')
    sheet.save(project / 'comparison.jpg', quality=92)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--official', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--artwork', type=Path)
    parser.add_argument('--compare-projects', type=Path,
                        help='Compare identical shots in existing style subdirectories using official engine modules')
    parser.add_argument('--styles', nargs='+', choices=[e['slug'] for e in film_mode.FILM_STYLES.values()])
    parser.add_argument('--workers', type=int, choices=range(1, 5), default=3)
    args = parser.parse_args()
    official = args.official.resolve()
    revision = subprocess.check_output(['git', '-C', str(official), 'rev-parse', 'HEAD'],
                                      text=True).strip()
    if revision != lemo_styles.REVISION:
        parser.error(f'Expected official revision {lemo_styles.REVISION}, got {revision}')
    args.out.mkdir(parents=True, exist_ok=True)
    if args.compare_projects:
        from compare_opuscar_engines import compare
        return compare(official, args.compare_projects, args.out, args.styles)
    path = args.out / 'results.json'
    results = json.loads(path.read_text(encoding='utf-8')) if path.is_file() else {}
    slugs = args.styles or [entry['slug'] for entry in film_mode.FILM_STYLES.values()]
    jobs = {}
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        for slug in slugs:
            project = args.out / slug
            reference = official / 'styles' / slug / 'demo/stills/styleframe.jpg'
            if not reference.exists():
                raise ValueError(f'Missing official reference for {slug}')
            fixture(project, slug, args.artwork)
            results[slug] = {'reference': hashlib.sha256(reference.read_bytes()).hexdigest()}
            for orientation in film_mode.ORIENTATIONS:
                jobs[pool.submit(render, project, slug, orientation)] = (slug, orientation)
        for future in as_completed(jobs):
            slug, orientation = jobs[future]
            try:
                result = future.result()
            except Exception as exc:
                result = {'error': str(exc)}
            results[slug][orientation] = result
            if all('frames' in results[slug].get(o, {}) for o in film_mode.ORIENTATIONS):
                compare_sheet(official / 'styles' / slug / 'demo/stills/styleframe.jpg',
                              args.out / slug, slug)
            path.write_text(json.dumps(results, indent=2), encoding='utf-8')
            print(slug, orientation, 'error' if 'error' in result else 'rendered', flush=True)
    failures = [(slug, o) for slug in slugs for o in film_mode.ORIENTATIONS
                if not results[slug][o].get('repeat') or results[slug][o]['motion']['stalled']
                or results[slug][o]['secondMotion']['stalled'] or not results[slug][o]['transitionDelta']]
    print(f'{len(slugs)} styles, {len(jobs)} renders, {len(failures)} failed checks')
    return int(bool(failures))


if __name__ == '__main__':
    raise SystemExit(main())
