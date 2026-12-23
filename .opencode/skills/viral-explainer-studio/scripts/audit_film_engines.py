"""Audit upstream Lemo-Opuscar demo engines -> templates/film-engines.json.

Reads the user's local library copy (never copies STYLE.md/guides into
VES; only factual metadata: slug, label, category, module names/sizes,
dependencies, material needs). Engine code itself is MIT and is ported
per style under engine/lemo/<slug>/vendor/ with attribution; this audit
records what exists upstream so the port is planned, not guessed.

Usage: python audit_film_engines.py [--library ~/lemo-opuscar]
Preserves per-style 'status'/'credit'/'note' already in the manifest
(port progress is human-verified, not re-derived).
"""
import argparse
import json
import re
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent
MANIFEST = SKILL / 'templates' / 'film-engines.json'

# Removed from VES by owner decision (need a separate image generator);
# upstream audit skips them entirely: not ported, not counted.
REMOVED = {'manga-panels', 'text-flash-cuts', 'comic-history'}
REAL_MATERIAL = {
    'caption-news': 'real footage/photos/documents with sources',
    'dark-documentary': 'real documentary material',
    'news-package': 'real news footage/graphics',
    'newsreel': 'archive footage/photos',
    'city-symphony': 'real city footage/photos',
    'visual-investigation': 'real documents/evidence material',
    'archive-lighttable': 'archive photos/documents',
    'satellite-briefing': 'real satellite imagery/data',
    'lidar-survey': 'real LiDAR/scan data',
    'microscope': 'real microscopy imagery',
    'security-xray': 'real X-ray/scan imagery',
    'thermal-camera': 'real thermal imagery',
    'kino-montage': 'archive footage/photos',
    'telestrator': 'real match footage',
    'double-exposure': 'real photography',
    'countdown': 'real event/footage material',
    'teardown': 'real product/CAD reference',
    'glass-product': 'real product reference',
    'white-model': 'real model/scan data',
    'map-explainer': 'real geographic data',
    'dataviz': 'sourced data series',
    'data-physical': 'sourced data series',
    'transit-map': 'real transit network data',
    'spreadsheet': 'sourced data table',
    'briefing-board': 'real engineering documents/data',
    'vintage-collage': 'archive engravings/photos',
    'living-screencast': 'user app/screen material (no third-party UI/mascot)',
    'desktop-flythrough': 'user app/content material',
    'dark-keynote': 'user product/content material',
    'hologram-hud': 'user data/content material',
    'backrooms': 'user photo/video material',
}
SKIP_DIRS = {'music', 'tts', 'voices', 'stills', 'data', 'fonts', 'tools',
             'prompts'}
STORY_FILES = {'main.js', 'film.js', 'story.js', 'scene.js', 'index.html',
               'events.json', 'lines.json', 'build.sh', 'mix.py', 'CREDITS',
               'FACTS.md', 'mux.sh', 'render.mjs', 'sheet.py'}


def audit_style(root, slug):
    demo = root / 'styles' / slug / 'demo'
    meta = json.loads((root / 'styles' / slug / 'style.json')
                      .read_text(encoding='utf-8'))
    modules, deps = [], set()
    for path in sorted(demo.rglob('*')):
        if not path.is_file():
            continue
        rel = path.relative_to(demo)
        if any(part in SKIP_DIRS for part in rel.parts):
            continue
        if path.suffix not in ('.js', '.mjs'):
            continue
        text = path.read_text(encoding='utf-8', errors='ignore')
        for imp in re.findall(r"""(?:from|import)\s*['\"]([^'\"]+)['\"]""",
                              text):
            if imp.startswith('/') or 'three' in imp or 'core' in imp:
                deps.add(imp)
        if rel.name in STORY_FILES:
            continue
        modules.append({'file': str(rel), 'kb': round(path.stat().st_size / 1024, 1)})
    engine_dir = demo / 'engine'
    material = None
    if slug in REAL_MATERIAL:
        material = REAL_MATERIAL[slug]
    return {
        'slug': slug,
        'label': meta.get('en', slug),
        'category': meta.get('category_en', ''),
        'engineDir': engine_dir.is_dir(),
        'modules': modules,
        'moduleKB': round(sum(m['kb'] for m in modules), 1),
        'deps': sorted(deps),
        'material': material,
        'status': 'verified' if slug == 'crayon-world' else 'port-pending',
        'credit': ('Crayon World 3D by 2nd1st, in Lemo-Opuscar by '
                   'Lemomo (LemoLab)' if slug == 'crayon-world' else
                   'Lemo-Opuscar by Lemomo (LemoLab)'),
        'note': '',
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--library', default=str(Path.home() / 'lemo-opuscar'))
    args = ap.parse_args()
    root = Path(args.library).expanduser()
    styles_dir = root / 'styles'
    if not styles_dir.is_dir():
        raise SystemExit(f'No styles/ under {root}; set --library.')
    old = {}
    if MANIFEST.is_file():
        old = {row['slug']: row for row in
               json.loads(MANIFEST.read_text(encoding='utf-8'))['styles']}
    rows = []
    for slug in sorted(p.name for p in styles_dir.iterdir()
                       if p.is_dir() and not p.name.startswith('_') and p.name not in REMOVED):
        row = audit_style(root, slug)
        if slug in old:  # human-verified progress survives re-audit
            for key in ('status', 'credit', 'note'):
                if old[slug].get(key):
                    row[key] = old[slug][key]
        rows.append(row)
    MANIFEST.write_text(json.dumps(
        {'version': 1, 'styles': rows}, indent=1, ensure_ascii=False) + '\n',
        encoding='utf-8')
    from collections import Counter
    print(len(rows), 'styles', Counter(r['status'] for r in rows),
          'material', sum(1 for r in rows if r['material']))


if __name__ == '__main__':
    main()
