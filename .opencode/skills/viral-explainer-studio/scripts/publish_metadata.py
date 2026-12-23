"""SEO publish metadata (title, description, tags) for a finished video.

The AI authoring step writes the publish title in the same call that drafts
the script, so this adds no external service: only the AI model is external,
everything here is local text handling. When authoring returns no title
(prepared scripts, older projects, local-model quirks) a deterministic
fallback derives one from the script title or topic, so the field is never
empty.

Metadata follows the narration language (es|en): a Spanish video gets a
Spanish title, description and tags with accents and ñ intact in the
text, while the MP4 filename slug folds accents to ASCII (á->a, ñ->n,
ü->u, ¿¡ dropped) so the file name is safe on every filesystem.
Character limits are identical in both languages.
"""
import json
from pathlib import Path
import re
import unicodedata

from story_structure import normalize_language

TITLE_LIMIT = 100          # YouTube's hard title limit; guidance asks for ~60.
DESCRIPTION_LIMIT = 500
TAG_LIMIT = 15
SLUG_LIMIT = 60


def title_guidance(language='en'):
    """Publish-metadata guidance for the authoring model, per language."""
    if normalize_language(language) == 'es':
        return (
            'Also write publish metadata for the finished video, entirely '
            'in Spanish (español), matching the narration. title: an '
            'ideal, click-attracting, SEO-optimized publish title in '
            'Spanish. Put the main keyword phrase Spanish-speaking '
            'viewers actually search first (the phrase as they type it, '
            'not a word-for-word translation of an English query), add a '
            'curiosity hook, stay honest (no clickbait the video does '
            'not deliver), no ALL-CAPS words, no hashtags, at most 60 '
            'characters. Keep correct Spanish orthography: accents, ñ '
            'and opening ¿ ¡ where they belong -- never strip accents '
            'from the title, description or tags. description: 1-2 '
            'sentences in Spanish repeating the keyword phrase '
            'naturally, at most 300 characters. tags: 8-12 short Spanish '
            'search keywords or phrases a viewer would actually type.'
        )
    return (
        'Also write publish metadata for the finished video. title: an '
        'ideal, click-attracting, SEO-optimized publish title in the '
        'narration language (English). Put the main searched keyword '
        'phrase first, add a curiosity hook, stay honest (no clickbait '
        'the video does not deliver), no ALL-CAPS words, no hashtags, '
        'at most 60 characters. description: 1-2 sentences repeating '
        'the keyword phrase naturally, at most 300 characters. tags: '
        '8-12 short search keywords or phrases a viewer would actually '
        'type.'
    )


# Guidance handed to the authoring model alongside the script request.
# Kept for existing imports; new code calls title_guidance(language).
TITLE_GUIDANCE = title_guidance('en')


def _clean_text(value, limit):
    if not isinstance(value, str):
        return ''
    text = ' '.join(value.split()).strip(' "\'“”‘’«»')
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
        # Accents/ñ stay in tags (searchers type them); only the hashtag
        # mark and Spanish opening punctuation come off.
        tag = _clean_text(item, 60).lstrip('#¿¡').rstrip('?!').strip()
        if tag and tag.casefold() not in seen:
            seen.add(tag.casefold())
            tags.append(tag)
    return tags[:TAG_LIMIT]


def slugify(title):
    """ASCII filename slug: accents fold (á->a, ñ->n, ü->u), ¿¡ drop."""
    folded = unicodedata.normalize('NFKD', title).encode('ascii', 'ignore').decode()
    slug = re.sub(r'[^a-z0-9]+', '-', folded.lower()).strip('-')
    if len(slug) > SLUG_LIMIT:
        slug = slug[:SLUG_LIMIT].rsplit('-', 1)[0].strip('-') or slug[:SLUG_LIMIT]
    return slug or 'video'


def _capitalize_first_letter(title):
    # '¿por qué…?' capitalizes the p, not the ¿.
    for index, char in enumerate(title):
        if char.isalpha():
            return title[:index] + char.upper() + title[index + 1:]
    return title


def fallback_title(topic, script, language='en'):
    """Deterministic title when authoring did not supply publish metadata."""
    script = script if isinstance(script, dict) else {}
    for candidate in (script.get('title'), topic):
        title = clean_title(candidate)
        if title:
            return _capitalize_first_letter(title)
    sections = script.get('sections') or script.get('scenes') or []
    for section in sections:
        if isinstance(section, dict):
            title = clean_title(section.get('heading'))
            if title:
                return title
    return ('Video sin título' if normalize_language(language) == 'es'
            else 'Untitled Video')


def _publish_language(raw, script, language):
    for candidate in (language, (raw or {}).get('language'),
                      (script or {}).get('language')
                      if isinstance(script, dict) else None):
        if candidate:
            try:
                return normalize_language(candidate)
            except ValueError:
                continue
    return 'en'


def normalize_publish(raw, topic, script=None, language=None):
    """Coerce whatever authoring returned into complete publish metadata.

    ``language`` (es|en) falls back to the publish block's or script's
    own language field, then English. The resolved language is stored
    in the metadata so publish.json records which language the title,
    description and tags are in.
    """
    raw = raw if isinstance(raw, dict) else {}
    language = _publish_language(raw, script, language)
    title = (clean_title(raw.get('title'))
             or fallback_title(topic, script, language))
    description = _clean_text(raw.get('description'), DESCRIPTION_LIMIT)
    if not description:
        hook = (script or {}).get('hook') if isinstance(script, dict) else None
        description = _clean_text(hook, DESCRIPTION_LIMIT)
    return {'title': title, 'description': description,
            'tags': clean_tags(raw.get('tags')),
            'language': language,
            'filename': f'{slugify(title)}.mp4'}


def _load_json(path):
    try:
        return json.loads(path.read_text(encoding='utf-8-sig'))
    except (OSError, ValueError):
        return None


def read_publish(project, topic='', fmt='short-form', language=None):
    """Publish metadata for display, or None before a script exists."""
    project = Path(project)
    saved = _load_json(project/'output'/'publish.json')
    if isinstance(saved, dict) and clean_title(saved.get('title')):
        return normalize_publish(saved, topic, language=language)
    script = _load_json(project/'writing'/'script.json')
    if isinstance(script, dict):
        return normalize_publish(script.get('publish'), topic, script, language)
    return None


def final_video_path(project, fmt='short-form'):
    """The one production MP4 for a project, wherever it currently lives.

    After ensure_publish the export carries its SEO slug name; before that
    (or in older projects) it is output/final-<format>.mp4. Consumers must
    resolve through here instead of hard-coding either name. When neither
    file exists yet, returns the slug path if publish.json already names
    one, else the canonical render target.
    """
    output = Path(project)/'output'
    saved = _load_json(output/'publish.json')
    slug = None
    if isinstance(saved, dict):
        name = saved.get('filename')
        if isinstance(name, str) and name and Path(name).name == name \
                and name.endswith('.mp4'):
            slug = output/name
    canonical = output/f'final-{fmt}.mp4'
    if slug is not None and slug.is_file():
        return slug
    if canonical.is_file():
        return canonical
    return slug if slug is not None else canonical


def ensure_publish(project, topic='', fmt='short-form', script=None,
                   language=None):
    """Persist output/publish.json and leave ONE production MP4 in output/.

    The export is renamed (never copied) to its SEO slug filename, so the
    file the user uploads carries the publish title and no duplicate
    final-<format>.mp4 wastes disk. Older projects that already hold both
    files are cleaned up: the newest render wins, the duplicate is removed.
    Preview renders (-preview.mp4) are not duplicates and stay untouched.
    Safe to call repeatedly and before the render exists (metadata only;
    the rename happens once the final lands).
    """
    project = Path(project)
    if script is None:
        script = _load_json(project/'writing'/'script.json')
    raw = script.get('publish') if isinstance(script, dict) else None
    if not (isinstance(raw, dict) and clean_title(raw.get('title'))):
        saved = _load_json(project/'output'/'publish.json')
        if isinstance(saved, dict) and clean_title(saved.get('title')):
            raw = saved
    meta = normalize_publish(raw, topic,
                             script if isinstance(script, dict) else None,
                             language)
    output = project/'output'
    output.mkdir(parents=True, exist_ok=True)
    previous = _load_json(output/'publish.json')
    (output/'publish.json').write_text(
        json.dumps({**meta, 'format': fmt}, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8')
    named = output/meta['filename']
    # Every name this production export may currently carry: the canonical
    # render target, the current slug and a previous slug (title changed).
    candidates = [output/f'final-{fmt}.mp4', named]
    if isinstance(previous, dict):
        old_name = previous.get('filename')
        if isinstance(old_name, str) and old_name and Path(old_name).name == old_name:
            candidates.append(output/old_name)
    existing = []
    for path in candidates:
        if path.is_file() and path not in existing:
            existing.append(path)
    if existing:
        # Newest render wins; on a tie (the old copy-beside-canonical
        # layout) prefer the slug file so the canonical name disappears.
        keep = max(existing, key=lambda p: (p.stat().st_mtime, p == named))
        for path in existing:
            if path != keep:
                path.unlink(missing_ok=True)
        if keep != named:
            keep.replace(named)
    return meta
