"""Caption font catalog, style mapping and render-page embedding.

Burned-in captions pick a bundled local font that matches the video style
(templates/caption-fonts.json). Fonts ship under assets/fonts/ (see
assets/fonts/FONTS.md for sources and licenses) and are embedded into the
render page as base64 @font-face data URIs, so rendering stays offline and
never loads a web font.
"""
import base64
import json
from pathlib import Path

SKILL = Path(__file__).resolve().parents[1]
CATALOG_PATH = SKILL / 'templates' / 'caption-fonts.json'
FONTS_DIR = SKILL / 'assets' / 'fonts'
AUTO = 'auto'

_catalog = None


def catalog():
    global _catalog
    if _catalog is None:
        _catalog = json.loads(CATALOG_PATH.read_text(encoding='utf-8'))
    return _catalog


def fonts():
    return catalog()['fonts']


def font_ids():
    return [row['id'] for row in fonts()]


def choices():
    """Valid --caption-font / dashboard values: 'auto' plus every font id."""
    return [AUTO, *font_ids()]


def get(font_id):
    for row in fonts():
        if row['id'] == font_id:
            return row
    raise ValueError(f'Unknown caption font {font_id!r}; choose auto or one of {", ".join(font_ids())}')


def validate(value):
    """Normalize a user-supplied caption font choice ('auto' when unset)."""
    if value is None or value == '':
        return AUTO
    if not isinstance(value, str) or value not in choices():
        raise ValueError('Choose a caption font: auto or ' + ', '.join(font_ids()) + '.')
    return value


def font_for_style(style):
    """Font id matching a scene/job visual style (lemo slug, built-in, other)."""
    data = catalog()
    if isinstance(style, str):
        slug = style.split(':', 1)[1] if style.startswith('lemo:') else style
        if slug in data['styleFonts']:
            return data['styleFonts'][slug]
        if style in data['builtinStyleFonts']:
            return data['builtinStyleFonts'][style]
    return data['defaultFont']


def resolve(requested, scenes):
    """Resolve a requested choice against timeline scenes.

    Returns (by_style, used_font_ids): by_style maps each scene visualStyle
    (or '' when a scene has none) to the font id its captions use. A manual
    choice applies to every scene; 'auto' follows each scene's style.
    """
    requested = validate(requested)
    by_style = {}
    for scene in scenes or []:
        style = scene.get('visualStyle') if isinstance(scene, dict) else None
        key = style if isinstance(style, str) else ''
        if key not in by_style:
            by_style[key] = font_for_style(style) if requested == AUTO else requested
    if not by_style:
        by_style[''] = font_for_style(None) if requested == AUTO else requested
    return by_style, sorted(set(by_style.values()))


def _spec(row):
    return {key: row[key] for key in
            ('id', 'family', 'weight', 'sizeScale', 'letterSpacing', 'uppercase',
             'outline', 'shadow', 'lineHeight')}


def page_payload(requested, scenes):
    """(css, cfg) to inject into template.html for the resolved fonts.

    css carries one @font-face per used font (base64 data URI); cfg is the
    __CFG__.captionFonts value renderSubtitle reads: the default spec plus a
    per-visualStyle spec map for auto mode.
    """
    by_style, used = resolve(requested, scenes)
    specs = {font_id: _spec(get(font_id)) for font_id in used}
    faces = []
    for font_id in used:
        row = get(font_id)
        data = base64.b64encode((FONTS_DIR / row['file']).read_bytes()).decode('ascii')
        faces.append(
            f"@font-face{{font-family:'{row['family']}';font-weight:{row['weight']};"
            f"font-style:normal;font-display:block;"
            f"src:url(data:font/ttf;base64,{data}) format('truetype');}}")
    default_id = by_style.get('', next(iter(by_style.values())))
    cfg = {'default': specs[default_id],
           'byStyle': {style: specs[font_id] for style, font_id in by_style.items() if style}}
    return '\n'.join(faces), cfg
