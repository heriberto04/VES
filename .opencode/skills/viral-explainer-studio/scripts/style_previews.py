"""Style photos for chat intake.

Maps each catalog style slug to its preview photo (a real Film-engine
frame rendered by VES) plus GitHub URLs, so intake can show recommended
styles with a photo and link one contact sheet with all 100 styles:

    from style_previews import style_preview, contact_sheet
    photo = style_preview('crayon-world')   # {label, path, url, rawUrl}
    all_styles = contact_sheet()            # {path, url, rawUrl}

``path`` is repo-relative; ``url`` is the GitHub blob page and
``rawUrl`` the direct image (use it to embed/attach the photo).
Data lives in templates/style-previews.json and is verified against
the catalog by tests/test_style_previews.py.
"""
import json
from pathlib import Path

_DATA = (Path(__file__).resolve().parents[1]
         / 'templates' / 'style-previews.json')


def _load():
    return json.loads(_DATA.read_text(encoding='utf-8'))


def style_preview(slug):
    """Photo entry for one style slug, or None if unknown."""
    return _load()['styles'].get(slug)


def all_style_previews():
    """{slug: photo entry} for every catalog style."""
    return _load()['styles']


def contact_sheet():
    """Photo entry for the all-100-styles contact sheet."""
    return _load()['contactSheet']
