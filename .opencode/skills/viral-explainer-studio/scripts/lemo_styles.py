"""Offline catalog and staged authoring for locally installed Lemo adapters."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import tempfile
import time
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
REVISION = '439b98af08b04400f8fd8a8dd19cd773c0c96532'
REPO = 'https://github.com/lemomo-ai/lemo-opuscar'
RAW = f'https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/{REVISION}'
INSTALL = ROOT/'engine'/'lemo'
SHARED = INSTALL/'shared'
CATALOG = ROOT/'templates'/'lemo-catalog.json'
from lemo_media import ART_STYLES
PRIORITY_STYLES = {
    'Edit & Documentary': ('caption-news','news-package'),
    'Painting & Illustration': ('urban-sketch','watercolor'),
    'Sketch & Board': ('whiteboard','chalkboard'),
    'Traditional Crafts': ('ink-wash','shadow-puppet'),
    'Print & Printmaking': ('risograph','halftone-dossier'),
    'Graphic & Type': ('swiss-motion','bauhaus-shapes'),
    'Line Diagrams': ('blueprint','instruction-manual'),
    'Cartoons': ('rubber-hose','midcentury-toon'),
    'Games': ('pixel-rpg','game-show'),
    'Film & Tape': ('ascii-crt','double-exposure'),
    'Screens & Interfaces': ('dark-keynote','spreadsheet'),
    'Light & Lines': ('flow-field','oscilloscope-math'),
    '3D & Miniature': ('brick-toy','lowpoly-island'),
    'Instruments & Evidence': ('briefing-board','archive-lighttable'),
    'Data & Maps': ('dataviz','transit-map'),
}
# Already in progress as well as the two styles per category.
STARTED_EXTRA = {'one-line','pictogram-motion'}
DASHBOARD_AUTHORING = {
    'lemo:urban-sketch': 'Authored pen-and-wash plates from OpenCode',
    'lemo:brick-toy': 'Authored tabletop brick models from OpenCode',
    'lemo:watercolor': 'Authored watercolor studies from OpenCode or prepared oak scenes',
    'lemo:dataviz': 'Authored line-series story and reveals from a supplied dataset',
    'lemo:blueprint': 'Authored drafting paths from OpenCode',
    'lemo:caption-news': 'Authored evidence edits from OpenCode; requires credited local assets',
    'lemo:whiteboard': 'Authored dry-erase stroke direction from OpenCode',
    'lemo:chalkboard': 'Authored slate writing, diagrams and corrections from OpenCode',
    'lemo:one-line': 'Authored connected ink paths from OpenCode',
    'lemo:swiss-motion': 'Authored modular Swiss poster layouts from OpenCode',
    'lemo:bauhaus-shapes': 'Authored area-based geometric comparisons from OpenCode',
    'lemo:pictogram-motion': 'Authored pictograms and a card sequence from OpenCode',
    'lemo:ascii-crt': 'Authored monospace artwork and terminal logs from OpenCode',
    'lemo:spreadsheet': 'Authored numeric examples, evaluated by local spreadsheet operations',
    'lemo:ink-wash': 'Authored monochrome wet and dry brushstrokes from OpenCode',
    'lemo:shadow-puppet': 'Authored carved pieces and rod motion from OpenCode',
    'lemo:oscilloscope-math': 'Authored signal demonstrations with locally computed traces and readouts',
    'lemo:flow-field': 'Authored illustrative flow models with locally integrated streamlines',
    'lemo:instruction-manual': 'Authored isometric assembly steps from OpenCode',
}
try:
    from lemo_contracts import STYLE_CONTRACTS as _CONTRACTS
except ImportError:  # pragma: no cover - contracts ship with the skill
    _CONTRACTS = {}
for _style in _CONTRACTS:
    DASHBOARD_AUTHORING.setdefault(
        _style, 'Authored scenes from OpenCode on the shared style kit')
SCENE_AUTHORING_STYLES = {
    'lemo:brick-toy','lemo:blueprint','lemo:caption-news','lemo:watercolor','lemo:urban-sketch','lemo:dataviz',
    'lemo:whiteboard','lemo:chalkboard','lemo:one-line',
    'lemo:swiss-motion','lemo:bauhaus-shapes','lemo:pictogram-motion','lemo:ascii-crt','lemo:spreadsheet','lemo:ink-wash',
    'lemo:shadow-puppet',
    'lemo:oscilloscope-math','lemo:flow-field','lemo:instruction-manual',
} | set(_CONTRACTS)
# Requirements come from the pinned STYLE.md specifications, not the gallery category.
SCENE_REQUIREMENTS = {
    'licensed footage or reference imagery': {
        'caption-news','newsreel','countdown','city-symphony','visual-investigation',
        'kino-montage','telestrator','vintage-collage','double-exposure','satellite-briefing',
        'briefing-board','microscope','archive-lighttable','map-explainer',
    },
    'verified subject data or measured inputs': {
        'countdown','visual-investigation','telestrator','teardown','satellite-briefing',
        'lidar-survey','microscope','security-xray','thermal-camera','dataviz','white-model',
        'data-physical','transit-map','map-explainer','pip-simulation',
    },
    'spatial geometry, depth and camera movement': {
        'colored-pencil','printed-long-take','teardown','hardcore-info','precise-mechanism',
        'hd-2d','backrooms','hologram-hud','desktop-flythrough','one-bit-dither','neon-tubes',
        'brick-toy','paper-popup','tilt-shift','lowpoly-island','glass-product','memphis-diorama',
        'crayon-world','lidar-survey','dark-documentary','white-model','data-physical','map-explainer',
    },
}
MEDIUM = {
    'Edit & Documentary': 'Edited material, reportage, and documentary text or graphics.',
    'Painting & Illustration': 'Illustrated surfaces and mark-making built around a specific medium.',
    'Sketch & Board': 'Drawn-on explanation using a board, page, or tablet.',
    'Traditional Crafts': 'Handcrafted materials, silhouettes, and traditional processes.',
    'Print & Printmaking': 'Print textures, registration, engraving, or layered impressions.',
    'Graphic & Type': 'Designed typography, shapes, grid, and rhythmic composition.',
    'Line Diagrams': 'Constructed diagrams, assemblies, or technical illustration.',
    'Cartoons': 'Staged character performance with a period-specific drawing vocabulary.',
    'Games': 'Game-inspired worlds, staging, timing, and interface.',
    'Film & Tape': 'Optical, analog-film, television, or tape artifacts.',
    'Screens & Interfaces': 'A screen or interface is the visual setting.',
    'Light & Lines': 'Illuminated traces, fields, signals, and particles.',
    '3D & Miniature': 'Dimensional sets, camera perspective, and modeled surfaces.',
    'Instruments & Evidence': 'Instrument readings, records, or close observation.',
    'Data & Maps': 'Charts, maps, physicalized data, or simulations.',
}


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def module_sha(path):
    # Git stores the renderer and its JS dependencies with LF. An editor
    # can leave CRLF in a Windows worktree until the next checkout.
    return hashlib.sha256(path.read_bytes().replace(b'\r\n', b'\n')).hexdigest()


def discover(index):
    styles = {}
    category = ''
    for line in index.splitlines():
        if line.startswith('## '):
            category = line[3:].split(' · ')[0]
        match = re.match(r'\| (.+?) \| (.+?) \| \[`([a-z0-9-]+)`\]\(\3/STYLE.md\) \| \*(.+?)\* \|', line)
        if match:
            name, chinese, slug, demo = match.groups()
            if slug in styles or not category:
                raise ValueError(f'Invalid or repeated upstream style {slug}')
            styles[slug] = {'label': name.removesuffix(' ✦'), 'chinese': chinese, 'category': category, 'demo': demo}
    if len(styles) != 99:
        raise ValueError(f'Expected 99 styles, found {len(styles)}')
    return styles


def catalog_entries():
    entries = read_json(CATALOG)
    for row in read_json(ROOT / 'templates' / 'film-engines.json')['styles']:
        if row.get('origin') == 'VES':
            entries[row['slug']] = row
    return entries


def records():
    for slug, entry in catalog_entries().items():
        style = f'lemo:{slug}'
        row = dict(entry, id=style, description=MEDIUM[entry['category']],
                   specification=f'{REPO}/blob/{REVISION}/styles/{slug}/STYLE.md',
                   preview=f'https://lemomo-ai.github.io/lemo-opuscar/styles/{slug}/', status='Available')
        if entry.get('origin') == 'VES':
            row.update(status='Film', specification=str(INSTALL / slug / 'STYLE.md'),
                       description=entry['note'], demo='Comedia de barrio',
                       preview=f'https://github.com/heriberto04/VES/blob/main/.opencode/skills/'
                               f'viral-explainer-studio/dashboard/previews/{slug}.jpg')
        if style in ART_STYLES:
            row.update(status='Film', limitation='Local artwork or ComfyUI via MCP.')
        manifest = INSTALL/slug/'adapter.json'
        if manifest.is_file():
            row.update(read_json(manifest))
        yield row


def get(style):
    for row in records():
        if row['id'] == style:
            return row
    raise ValueError(f'Unknown Lemo style: {style}')


def adapter(style):
    row = get(style)
    if row['status'] not in ('Ready', 'Limited', 'Integrating') or 'module' not in row:
        details = row.get('limitation', 'Prepare the selected reference and author a topic treatment before integrating.')
        raise ValueError(f"{row['label']} is {row['status']}. {details}")
    slug = style.split(':')[1]
    if row['module'] != 'renderer.js' or row['context'] not in ('canvas2d', 'webgl2', 'svg'):
        raise ValueError(f'Unsupported adapter manifest for {style}')
    source = INSTALL/slug/row['module']
    if not source.is_file():
        raise ValueError(f'Missing installed renderer for {style}')
    dependencies = local_dependencies(source.parent, row.get('dependencies', []))
    files = [*dependencies,source]
    fingerprint = module_sha(source) if not dependencies else hashlib.sha256(
        '\n'.join(f'{name}:{module_sha(path)}' for name,path in
                  zip([*row.get('dependencies', []),row['module']],files)).encode()
    ).hexdigest()
    if row['status'] in ('Ready', 'Limited') and row.get('validatedModuleSha256') != fingerprint:
        raise ValueError(f'{style} has changed since validation; revalidate its renderer')
    return row, source, fingerprint


def coverage(priority=False):
    """Show installed and verified coverage without counting catalog previews as render evidence."""
    styles = []
    rows=list(records())
    chosen={slug:category for category,slugs in PRIORITY_STYLES.items() for slug in slugs}
    if priority:
        categories={row['id'][5:]:row['category'] for row in rows}
        if (set(categories.values())!=set(PRIORITY_STYLES)
                or any(len(slugs)!=2 for slugs in PRIORITY_STYLES.values())
                or any(categories.get(slug)!=category for slug,category in chosen.items())
                or not STARTED_EXTRA<=categories.keys()-chosen.keys()):
            raise ValueError('Priority coverage must target two valid styles in each catalog category plus the started extras')
    for row in rows:
        slug=row['id'].split(':',1)[1]
        if priority and slug not in chosen and slug not in STARTED_EXTRA:
            continue
        entry = {key:row.get(key) for key in ('id','label','category','status','context','limitation','specification')}
        entry['dashboardAuthoring'] = DASHBOARD_AUTHORING.get(row['id'])
        if priority:
            entry['priorityGroup']='two per category' if slug in chosen else 'started extra'
        entry['requirements']=[name for name,styles_for_requirement in SCENE_REQUIREMENTS.items()
                               if slug in styles_for_requirement]
        if row.get('origin') == 'VES':
            entry['dashboardAuthoring'] = 'Film scene code with the original VES engine'
        elif row['id'] in ART_STYLES:
            entry['requirements'].append('project artwork or local ComfyUI via MCP')
            entry['dashboardAuthoring'] = 'Film scene code with project artwork'
        elif row['status'] in ('Ready','Limited','Integrating'):
            try:
                adapter(row['id'])
            except ValueError as exc:
                entry.update(status='Needs validation',limitation=str(exc))
        else:
            entry['missing'] = (
                ['permitted imagery workflow','style adapter','scene authoring','render verification']
                if row['status']=='Blocked' else ['style adapter','scene authoring','render verification']
            )
        styles.append(entry)
    counts = {status:sum(entry['status']==status for entry in styles)
              for status in sorted({entry['status'] for entry in styles})}
    return {'total':len(styles),'counts':counts,'styles':styles}


def local_dependencies(root, names):
    paths = []
    for name in names:
        if name in ('shared/webgl-stage.js','shared/local-artwork.js','shared/board-ink.js','shared/style-kit.js','shared/semantic-components.js','shared/three-classic.js','shared/true3d.js'):
            path = SHARED/name.split('/',1)[1]
            if path.resolve().parent != SHARED.resolve() or not path.is_file():
                raise ValueError(f'Missing local dependency: {name}')
            paths.append(path)
            continue
        if not isinstance(name,str) or not re.fullmatch(r'vendor/(?:[A-Za-z0-9_.-]+/)*[A-Za-z0-9_.-]+\.js',name):
            raise ValueError(f'Unknown local dependency: {name}')
        path = (root/name).resolve()
        if not path.is_relative_to((root/'vendor').resolve()) or not path.is_file():
            raise ValueError(f'Missing local dependency: {name}')
        paths.append(path)
    return paths


def fetch(relative):
    with urlopen(f'{RAW}/{relative}', timeout=20) as response:
        body = response.read(2_000_001)
    if len(body) > 2_000_000:
        raise ValueError(f'Reference is too large: {relative}')
    return body


def store(target, payload):
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as stream:
        pending = Path(stream.name)
        stream.write(payload)
    try:
        # Windows may hold script.json briefly while the dashboard or
        # antivirus reads it. Keep the replacement atomic on every attempt.
        for attempt in range(5):
            try:
                pending.replace(target)
                break
            except PermissionError:
                if attempt == 4:
                    raise
                time.sleep(.04 * 2 ** attempt)
    finally:
        pending.unlink(missing_ok=True)


def prepare(project, style, stage, source_files=()):
    """Explicit authoring operation; production never retrieves upstream content."""
    row = get(style)
    if row.get('origin') == 'VES':
        return {'style': style, 'specification': row['specification'],
                'note': 'Original VES style with a bundled guide and renderer.'}
    slug = style.split(':')[1]
    directory = project/'direction'/'lemo-reference'/slug
    directory.mkdir(parents=True, exist_ok=True)
    receipt = directory/'spec.json'
    treatment = project/'TREATMENT.md'
    if stage == 'spec':
        files = {name: name for name in ('AGENTS.md', 'DIRECTOR.md', 'TECHNIQUE.md', 'LICENSE', 'REUSE.toml')}
        files['STYLE.md'] = f'styles/{slug}/STYLE.md'
    else:
        if not receipt.is_file() or not (directory/'STYLE.md').is_file() or not treatment.is_file():
            raise ValueError('Cache STYLE.md and write TREATMENT.md before retrieving demo references')
        if read_json(receipt).get('revision') != REVISION:
            raise ValueError('The specification cache does not match the pinned source revision')
        document = treatment.read_text(encoding='utf-8-sig')
        if len(re.findall(r'(?m)^\s*[123]\.\s+\S', document)) < 3 or not re.search(
                r'\b(use|select|choose|chosen)\b', document, re.IGNORECASE):
            raise ValueError('Treatment must contain three numbered candidates and state the choice')
        files = {'DEMO.md': f'styles/{slug}/DEMO.md'}
        for name in source_files:
            if not re.fullmatch(r'[\w-]+(?:/[\w-]+)*\.(?:js|mjs|py|glsl|html|json)', name, re.ASCII):
                raise ValueError(f'Invalid demo source path: {name}')
            files[f'demo/{name}'] = f'styles/{slug}/demo/{name}'
        # Record which treatment existed before the first demo request.
        gate = directory/'treatment-before-demo.json'
        expected = {'revision': REVISION, 'treatmentSha256': sha(treatment)}
        if not gate.exists():
            with gate.open('x', encoding='utf-8') as stream:
                json.dump(expected,stream)
        elif read_json(gate) != expected:
            raise ValueError('Treatment changed after demo review began; use a new project for a new treatment')
    for relative, upstream in files.items():
        target = directory/relative
        if not target.exists():
            store(target,fetch(upstream))
    if stage == 'spec' and not receipt.exists():
        store(receipt,json.dumps({'revision': REVISION, 'specification': row['specification']}).encode())
    return directory


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['catalog', 'coverage', 'refresh-catalog', 'spec', 'demo'])
    parser.add_argument('--project', type=Path)
    parser.add_argument('--style')
    parser.add_argument('--source', action='append', default=[])
    parser.add_argument('--require-ready',action='store_true',
                        help='Fail the coverage audit unless every style in scope is validated as Ready')
    parser.add_argument('--priority',action='store_true',
                        help='Audit the two selected styles per category and already-started extras')
    args = parser.parse_args()
    if (args.require_ready or args.priority) and args.action != 'coverage':
        parser.error('--require-ready and --priority apply only to coverage')
    if args.action == 'refresh-catalog':
        store(CATALOG,(json.dumps(discover(fetch('styles/README.md').decode()),ensure_ascii=False,indent=2)+'\n').encode())
    elif args.action == 'catalog':
        print(json.dumps(list(records()), indent=2))
    elif args.action == 'coverage':
        report=coverage(priority=args.priority)
        print(json.dumps(report,indent=2))
        if args.require_ready and any(row['status']!='Ready' or not row['dashboardAuthoring']
                                      for row in report['styles']):
            raise SystemExit(1)
    else:
        if not args.project or not args.project.is_dir() or not args.style:
            parser.error('Specify an existing --project and --style lemo:<slug>')
        print(prepare(args.project, args.style, args.action, args.source))


if __name__ == '__main__':
    main()
