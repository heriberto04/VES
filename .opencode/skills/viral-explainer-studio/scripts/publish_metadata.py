"""SEO publish metadata (title, description, tags) for a finished video.

The AI authoring step writes the publish title in the same call that drafts
the script, so this adds no external service: only the AI model is external,
everything here is local text handling. When authoring returns no title
(prepared scripts, older projects, local-model quirks) a deterministic
fallback derives one from the script title or topic, so the field is never
empty.
"""
import json
from pathlib import Path
import re
import shutil
import unicodedata

TITLE_LIMIT = 100          # YouTube's hard title limit; guidance asks for ~60.
DESCRIPTION_LIMIT = 500
TAG_LIMIT = 15
SLUG_LIMIT = 60

# Guidance handed to the authoring model alongside the script request.
TITLE_GUIDANCE = (
    'Also write publish metadata for the finished video. title: an ideal, '
    'click-attracting, SEO-optimized publish title in the narration language '
    '(English). Put the main searched keyword phrase first, add a curiosity '
    'hook, stay honest (no clickbait the video does not deliver), no ALL-CAPS '
    'words, no hashtags, at most 60 characters. description: 1-2 sentences '
    'repeating the keyword phrase naturally, at most 300 characters. tags: '
    '8-12 short search keywords or phrases a viewer would actually type.'
)


def _clean_text(value, limit):
    if not isinstance(value, str):
        return ''
    text = ' '.join(value.split()).strip(' "\'“”‘’')
    if len(text) > limit:
        text = text[:limit].rsplit(' ', 1)[0].rstrip(' ,;:—-') or text[:limit]
    return text


def clean_title(value):
    title = _clean_text(value, TITLE_LIMIT).rstrip('.')
    letters = [char for char in title if char.isalpha()]
    if letters and sum(char.isupper() for char in letters) / len(letters) > 0.6:
        title = title.title()
    return title


def clean_tags(value):
    if isinstance(value, str):
        value = value.split(',')
    if not isinstance(value, list):
        return []
    tags, seen = [], set()
    for item in value:
        tag = _clean_text(item, 60).lstrip('#').strip()
        if tag and tag.casefold() not in seen:
            seen.add(tag.casefold())
            tags.append(tag)
    return tags[:TAG_LIMIT]


def slugify(title):
    folded = unicodedata.normalize('NFKD', title).encode('ascii', 'ignore').decode()
    slug = re.sub(r'[^a-z0-9]+', '-', folded.lower()).strip('-')
    if len(slug) > SLUG_LIMIT:
        slug = slug[:SLUG_LIMIT].rsplit('-', 1)[0].strip('-') or slug[:SLUG_LIMIT]
    return slug or 'video'


def fallback_title(topic, script):
    """Deterministic title when authoring did not supply publish metadata."""
    script = script if isinstance(script, dict) else {}
    for candidate in (script.get('title'), topic):
        title = clean_title(candidate)
        if title:
            return title[0].upper() + title[1:]
    sections = script.get('sections') or script.get('scenes') or []
    for section in sections:
        if isinstance(section, dict):
            title = clean_title(section.get('heading'))
            if title:
                return title
    return 'Untitled Video'


def normalize_publish(raw, topic, script=None):
    """Coerce whatever authoring returned into complete publish metadata."""
    raw = raw if isinstance(raw, dict) else {}
    title = clean_title(raw.get('title')) or fallback_title(topic, script)
    description = _clean_text(raw.get('description'), DESCRIPTION_LIMIT)
    if not description:
        hook = (script or {}).get('hook') if isinstance(script, dict) else None
        description = _clean_text(hook, DESCRIPTION_LIMIT)
    return {'title': title, 'description': description,
            'tags': clean_tags(raw.get('tags')),
            'filename': f'{slugify(title)}.mp4'}


def _load_json(path):
    try:
        return json.loads(path.read_text(encoding='utf-8-sig'))
    except (OSError, ValueError):
        return None


def read_publish(project, topic='', fmt='short-form'):
    """Publish metadata for display, or None before a script exists."""
    project = Path(project)
    saved = _load_json(project/'output'/'publish.json')
    if isinstance(saved, dict) and clean_title(saved.get('title')):
        return normalize_publish(saved, topic)
    script = _load_json(project/'writing'/'script.json')
    if isinstance(script, dict):
        return normalize_publish(script.get('publish'), topic, script)
    return None


def ensure_publish(project, topic='', fmt='short-form', script=None):
    """Persist output/publish.json and a title-named copy of the final MP4.

    The canonical output/final-<format>.mp4 stays untouched (QA, review and
    docs reference it); the slug copy is what the user uploads, so the file
    itself carries the SEO title. Safe to call repeatedly and before the
    render exists (metadata only, copy appears once the final lands).
    """
    project = Path(project)
    if script is None:
        script = _load_json(project/'writing'/'script.json')
    raw = script.get('publish') if isinstance(script, dict) else None
    if not (isinstance(raw, dict) and clean_title(raw.get('title'))):
        saved = _load_json(project/'output'/'publish.json')
        if isinstance(saved, dict) and clean_title(saved.get('title')):
            raw = saved
    meta = normalize_publish(raw, topic, script if isinstance(script, dict) else None)
    output = project/'output'
    output.mkdir(parents=True, exist_ok=True)
    previous = _load_json(output/'publish.json')
    if isinstance(previous, dict):
        old_name = previous.get('filename')
        if old_name and old_name != meta['filename'] and Path(old_name).name == old_name:
            (output/old_name).unlink(missing_ok=True)
    (output/'publish.json').write_text(
        json.dumps({**meta, 'format': fmt}, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8')
    final = output/f'final-{fmt}.mp4'
    named = output/meta['filename']
    if final.is_file() and named.resolve() != final.resolve():
        if not named.is_file() or named.stat().st_size != final.stat().st_size \
                or named.stat().st_mtime < final.stat().st_mtime:
            shutil.copy2(final, named)
    return meta
