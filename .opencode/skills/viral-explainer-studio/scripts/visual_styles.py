"""Recommend and persist the actual local renderer styles.

Style lock: exactly ONE style per video, never a combination.
"Line-Art Cutaway" is the display name of ``lemo:hardcore-info``
(assembled subject cut in A-A section on warm paper, layers opening along the A-A axis registered to the section, hatched cut faces);
``lemo:teardown`` is the exploded view (PBR parts physically separated on floating plates, dark studio). Different slugs, different
compositions -- never blend them or any other pair of styles.
"""
import argparse
from html import escape
import json
from pathlib import Path
import re
import lemo_styles

STYLES = json.loads((Path(__file__).resolve().parents[1] / 'templates/visual-styles.json').read_text(encoding='utf8'))
TOPICS = {
    'historical': r'history|historical|ancient|archives?|century|war|revolution',
    'documentary': r'documentary|investigation|real.world|outage|climate',
    'storytelling': r'story|character|journey|adventure|emotional',
    'education': r'explain|learn|beginner|school|student|children|how|why',
    'technology': r'technology|computer|engineering|machine|satellite|gps|network|sensor|robot|signal',
    'science': r'science|physics|biology|brain|water|space|chemical|solar|gravity|electricity',
    'finance': r'finance|forex|trading|economy|money|banks?|market|business|investing',
    'data': r'data|statistics|numbers|chart|polling|comparison|survey',
}
LEMO_CATEGORIES = {
    'historical': ('Edit & Documentary','Print & Printmaking'),
    'documentary': ('Edit & Documentary','Instruments & Evidence'),
    'storytelling': ('Painting & Illustration','Cartoons','Traditional Crafts'),
    'education': ('Sketch & Board','Line Diagrams','Painting & Illustration'),
    'technology': ('Line Diagrams','Screens & Interfaces','3D & Miniature'),
    'science': ('Instruments & Evidence','Line Diagrams','Painting & Illustration'),
    'finance': ('Data & Maps','Graphic & Type'),
    'data': ('Data & Maps','Instruments & Evidence'),
}


def recommend(text):
    categories = [key for key, pattern in TOPICS.items()
                  if re.search(r'\b(?:' + pattern + r')\b', text, re.IGNORECASE)]
    if not categories:
        categories = ['education']
    ranked = sorted(STYLES, key=lambda key: -sum(STYLES[key]['tags'].get(tag, 0) for tag in categories))
    choices = [{'id': key, 'label': STYLES[key]['label'], 'reason': STYLES[key]['reason']} for key in ranked[:3]]
    catalog = list(lemo_styles.records())
    for row in catalog:
        if row.get('status') in ('Ready', 'Limited') and set(categories).intersection(row.get('topics', [])):
            choices.append({'id': row['id'], 'label': row['label'], 'reason': row['description'],
                            'status': row['status']})
    script_terms = set(re.findall(r'\b[a-z]{4,}\b',text.lower()))

    def relevance(row):
        category_score = sum(row['category'] in LEMO_CATEGORIES[tag] for tag in categories)
        title_terms = set(re.findall(r'\b[a-z]{4,}\b',row['label'].lower()))
        return category_score+2*len(title_terms & script_terms)
    candidates = sorted((row for row in catalog if row['status']=='Available'),key=relevance,reverse=True)
    choices.extend({'id':row['id'],'label':row['label'],'reason':row['description'],'status':row['status']}
                   for row in candidates[:2] if relevance(row))
    return choices


STYLE_ALIASES = {
    'line-art-cutaway': 'lemo:hardcore-info',
    'line art cutaway': 'lemo:hardcore-info',
    'lemo:line-art-cutaway': 'lemo:hardcore-info',
    'cutaway': 'lemo:hardcore-info',
    'exploded-teardown': 'lemo:teardown',
    'exploded teardown': 'lemo:teardown',
}


def style_lock(style, source='user', previous=None):
    slug = str(style).split(':', 1)[-1]
    previous_slug = str(previous).split(':', 1)[-1] if previous else None
    correction = bool(previous_slug and previous_slug != slug)
    return {'slug': slug, 'styleId': style, 'locked': True,
            'singleStyle': True, 'allowMixing': False,
            'allowCombination': False, 'source': source,
            'previousSlug': previous_slug, 'correction': correction,
            'invalidatesBriefAndScenes': correction}


def load_selection(project):
    path = project / 'direction' / 'style-config.json'
    if not path.exists():
        return None
    selection = json.loads(
        path.read_text(encoding='utf-8-sig')).get('visualStyle')
    styles = (selection or {}).get('styles') or []
    if len(styles) > 1:
        raise ValueError(
            'Style lock: style-config.json names a combination '
            f'{styles}; one style per video, never a mix. Correct it '
            'to a single style -- the old brief/scenes are '
            'invalidated by that correction, not blended.')
    return selection


def apply_selection(scene, selection):
    if not selection:
        return
    if len(selection.get('styles') or []) > 1:
        raise ValueError('Style lock: a combination of styles is '
                         'never allowed; lock exactly one slug.')
    style = scene.get('visualStyle') or selection['primary']
    if style != selection['primary']:
        raise ValueError(
            f"Scene {scene.get('id')} uses {style} but the style "
            f"lock is {selection['primary']}: one style per video, "
            'never a mix.')
    if style.startswith('lemo:'):
        from lemo_direction import validate_model
        row, _, fingerprint = lemo_styles.adapter(style)
        try:
            validate_model(style,scene.get('lemo'))
        except ValueError as exc:
            raise ValueError(f"Scene {scene.get('id')}: {exc}") from exc
        scene.update(visualStyle=style, adapterSha256=fingerprint, palette=row['palette'],
                     camera={'type':'locked'}, transition='cut')
        return
    preset = STYLES[style]
    scene.update(visualStyle=style, palette=preset['palette'])
    camera = scene.get('camera') or {}
    if not (camera.get('type') or camera.get('move')):
        scene['camera'] = {**camera, 'type': preset['camera']}
    if not scene.get('transition'):
        scene['transition'] = preset['transition']


def write_gallery(root, topic, recommendations, example='A solar array, a silicon cell circuit, and a charging battery'):
    cards = []
    ranked = {item['id']: index for index,item in enumerate(recommendations,1)}
    ids = sorted(STYLES, key=lambda style: ranked.get(style, len(ranked)+1))
    for style in ids:
        preset = STYLES[style]
        content = root / style / 'output'
        preview = ''
        if (content/'contact-sheet.jpg').is_file():
            preview += f'<img loading="lazy" src="{style}/output/contact-sheet.jpg" alt="{escape(example)} in {escape(preset["label"])}">'
        if (content/'final-long-form-preview.mp4').is_file():
            preview += f'<a href="{style}/output/final-long-form-preview.mp4">Play animation</a>'
        badge = ('Recommended' if ranked.get(style)==1 else 'Also recommended') if style in ranked else ''
        cards.append(f"""<article>
<h2>{escape(preset['label'])}</h2><p><strong>{badge}</strong></p>
<p>{escape(preset['reason'])}</p>
{preview}
<code>{style}</code></article>""")
    for row in lemo_styles.records():
        badge = '<strong>Topic match</strong>' if row['id'] in ranked else ''
        cards.append(f"""<article><h2>{escape(row['label'])}</h2>
<p>{escape(row['category'])} · {escape(row['status'])} {badge}</p>
<p>{escape(row['description'])}</p>
<p>{escape(row.get('limitation',''))}</p>
<a href="{escape(row['preview'])}">Preview: {escape(row.get('demo','upstream example'))}</a>
<code>{escape(row['id'])}</code></article>""")
    html = f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Viral Explainer Studio — Style Gallery</title>
<style>
body{{background:#101923;color:#eff8fa;font:1em/1.5 system-ui,sans-serif;margin:2rem auto;padding:0 1rem;max-width:1080px}}
 article{{background:#1c2a36;border:1px solid #47606c;border-radius:.5rem;margin:1.4rem 0;padding:1.2rem}}
 img{{width:100%;height:auto}} a{{color:#a0ebe1}} code{{margin-inline-start:1rem}}
 input{{font:inherit;padding:.5rem;width:min(95%,33rem)}}
</style>
 <h1>Animation Style Gallery</h1><p>Recommendations for: {escape(topic)}</p>
 <p>The seven VES previews use the same locally rendered scenes: {escape(example)}.
 The Lemo-Opuscar cards link to their upstream demos.</p>
 <label for="filter">Filter by style, category, or integration status</label><br>
 <input id="filter" type="search">
 {''.join(cards)}
 <script>
 const filter=document.getElementById('filter');
 filter.addEventListener('input',()=>{{
   const query=filter.value.toLocaleLowerCase().trim();
   for(const card of document.querySelectorAll('article'))
     card.hidden=!card.textContent.toLocaleLowerCase().includes(query);
 }});
 </script></html>"""
    path = root / 'index.html'
    root.mkdir(parents=True,exist_ok=True)
    path.write_text(html, encoding='utf8')
    return path


def resolve_style(name):
    if isinstance(name, (list, tuple, set)):
        named = [str(v).strip() for v in name if str(v).strip()]
        if len(named) != 1:
            raise ValueError(
                'Style lock: exactly one style per video, never a '
                f'combination ({named}). Pick a single slug.')
        name = named[0]
    if not isinstance(name, str):
        raise ValueError(f'Unknown style: {name!r}')
    if any(sep in name for sep in ('+', ',', '|', ';')):
        raise ValueError(
            'Style lock: exactly one style per video, never a '
            f'combination ({name!r}). Pick a single slug; '
            '"Line-Art Cutaway" is hardcore-info, teardown is the '
            'exploded view -- they are not blended.')
    alias = STYLE_ALIASES.get(name.strip().casefold())
    if alias:
        return alias
    aliases = {key: key for key in ('auto', *STYLES)}
    aliases.update({record['label'].casefold(): key for key, record in STYLES.items()})
    for row in lemo_styles.records():
        for label in (row['id'], row['label'], row.get('chinese'), row['id'].split(':')[1]):
            if label:
                aliases.setdefault(label.casefold(), row['id'])
    try:
        return aliases[name.strip().casefold()]
    except KeyError:
        raise ValueError(f'Unknown style: {name}. Choose a name from the style catalog.') from None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--topic', required=True, help='Topic, audience and tone, or the script text')
    parser.add_argument('--project', type=Path)
    parser.add_argument('--style', action='append', help='ONE style only: built-in style ID, lemo:<slug>, upstream name, or auto (combinations are rejected)')
    parser.add_argument('--direction')
    parser.add_argument('--reference', type=Path)
    parser.add_argument('--gallery', type=Path, help='Build an HTML gallery from rendered style examples')
    parser.add_argument('--gallery-example', help='Description of the content shared across the rendered previews')
    args = parser.parse_args()
    recommendations = recommend(args.topic)
    if args.gallery:
        example = {'example':args.gallery_example} if args.gallery_example else {}
        print(write_gallery(args.gallery,args.topic,recommendations,**example))
    if not args.style:
        print(json.dumps(recommendations, indent=2))
        return
    try:
        chosen = [resolve_style(name) for name in args.style]
    except ValueError as exc:
        parser.error(str(exc))
    if not args.project or not args.project.is_dir():
        parser.error('Style selection requires an existing project directory')
    if args.reference and not args.reference.is_file():
        parser.error('Reference must be an existing local image')
    if 'auto' in chosen and len(chosen) != 1:
        parser.error('Choose automatic selection or specify styles explicitly')
    if len(chosen) > 1:
        parser.error('Style lock: exactly one style per video, never '
                     'a combination. Pick a single --style.')
    styles = [recommendations[0]['id']] if chosen == ['auto'] else chosen
    previous = None
    existing_path = args.project / 'direction' / 'style-config.json'
    if existing_path.exists():
        try:
            previous = (json.loads(existing_path.read_text(
                encoding='utf-8-sig')).get('visualStyle') or {}
                ).get('primary')
        except (OSError, ValueError):
            previous = None
    selection = {'primary': styles[0], 'styles': styles,
                 'styleLock': style_lock(
                     styles[0],
                     source='auto' if chosen == ['auto'] else 'user',
                     previous=previous),
                 'customDirection': args.direction,
                 'reference': str(args.reference.resolve()) if args.reference else None,
                 'automatic': chosen == ['auto']}
    path = args.project / 'direction' / 'style-config.json'
    path.parent.mkdir(parents=True, exist_ok=True)
    config = json.loads(path.read_text(encoding='utf-8-sig')) if path.exists() else {}
    config['visualStyle'] = selection
    staging = path.with_suffix('.tmp')
    with staging.open('x', encoding='utf8') as stream:
        json.dump(config, stream, indent=2, ensure_ascii=False)
    staging.replace(path)
    result = dict(selection)
    if styles[0].startswith('lemo:'):
        row = lemo_styles.get(styles[0])
        result['integration'] = {key:row[key] for key in ('status','specification','preview')}
        if 'limitation' in row:
            result['integration']['limitation'] = row['limitation']
    print(json.dumps(result))


if __name__ == '__main__':
    main()
