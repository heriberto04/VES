"""Multi-voice dialogue scripts: characters, lines, validation.

A script stays single-voice by default.  It becomes dialogue when it
declares ``characters`` and sections carry ``speaker`` (whole beat) or
``lines`` ([{speaker, text}, ...]).  The joined narration is always the
spoken line texts in order, so word counts, captions and QA keep working.
"""
import re
import unicodedata

GENDERS = {'hombre', 'mujer', 'neutro', 'male', 'female', 'neutral',
           'man', 'woman', 'boy', 'girl', 'nino', 'nina', 'niño', 'niña'}
CARTOON_STYLES = {
    'cel-anime-80s', 'midcentury-toon', 'rubber-hose', 'scifi-toon',
    'hd-2d', 'microgame', 'pixel-rpg', 'game-show', 'brick-toy',
    'crayon-world', 'crayon-book', 'shadow-puppet', 'paper-popup',
    'isometric-picture-book', 'lowpoly-island', 'memphis-diorama',
}
STORY_WORDS = re.compile(
    r'\b(historia|cuento|story|dialogo|diálogo|dialogue|personajes?|'
    r'characters?|hablan|conversan|conversation|cartoon|animado|'
    r'aventura|adventure|fabula|fábula|fable)\b', re.I)


def _fold(text):
    text = unicodedata.normalize('NFKD', str(text or ''))
    return ''.join(c for c in text if not unicodedata.combining(c)).lower()


def normalize_characters(script):
    chars = script.get('characters') or []
    if not isinstance(chars, list):
        raise ValueError('"characters" must be a list')
    out, seen = [], set()
    for i, char in enumerate(chars, 1):
        if not isinstance(char, dict):
            raise ValueError(f'Character {i} must be an object')
        cid = str(char.get('id') or '').strip()
        name = str(char.get('name') or char.get('nombre') or cid).strip()
        if not cid or not name:
            raise ValueError(f'Character {i} needs id and name')
        if cid in seen:
            raise ValueError(f'Duplicate character id {cid!r}')
        seen.add(cid)
        gender = str(char.get('gender') or char.get('genero')
                     or char.get('género') or '').strip().lower()
        if gender and gender not in GENDERS:
            raise ValueError(
                f'Character {name}: gender must be hombre, mujer or neutro')
        out.append({**char, 'id': cid, 'name': name,
                    'gender': gender or None,
                    'age': char.get('age') or char.get('edad'),
                    'role': char.get('role') or char.get('rol')})
    return out


def section_lines(section):
    """Spoken lines of one section: [{speaker, text}]."""
    lines = section.get('lines')
    if isinstance(lines, list) and lines:
        out = []
        for line in lines:
            if not isinstance(line, dict):
                raise ValueError('Each dialogue line must be an object')
            text = ' '.join(str(line.get('text') or '').split())
            if not text:
                raise ValueError('Dialogue line needs nonempty text')
            out.append({'speaker': str(line.get('speaker') or 'narrator'),
                        'text': text})
        return out
    text = ' '.join(str(section.get('narration') or '').split())
    if not text:
        return []
    return [{'speaker': str(section.get('speaker') or 'narrator'),
             'text': text}]


def script_lines(script):
    units = script.get('sections') or script.get('scenes') or []
    lines = []
    for unit in units:
        for line in section_lines(unit):
            lines.append({**line, 'beatId': unit.get('id')})
    return lines


def is_dialogue(script):
    if script.get('characters'):
        return True
    units = script.get('sections') or script.get('scenes') or []
    return any(isinstance(u, dict) and (u.get('lines') or
               str(u.get('speaker') or 'narrator') != 'narrator')
               for u in units)


def validate_dialogue(script):
    """Return (characters, lines); raise ValueError with the exact fix."""
    characters = normalize_characters(script)
    lines = script_lines(script)
    if not is_dialogue(script):
        return characters, lines
    if not characters:
        raise ValueError(
            'Dialogue script needs "characters": [{id, name, gender '
            '(hombre|mujer|neutro), age, role}] so each voice can be cast')
    ids = {c['id'] for c in characters}
    for line in lines:
        if line['speaker'] not in ids and line['speaker'] != 'narrator':
            raise ValueError(
                f"Line speaker {line['speaker']!r} is not a declared "
                f'character id {sorted(ids)}')
    speakers = {line['speaker'] for line in lines}
    if len(speakers) < 2:
        raise ValueError(
            'Dialogue needs at least two speakers; otherwise remove '
            '"characters" and keep the single narrator voice')
    for char in characters:
        if char['id'] not in speakers and char['id'] != 'narrator':
            raise ValueError(
                f"Character {char['name']} never speaks; give them a line "
                'or remove them from "characters"')
    return characters, lines


def joined_narration(script):
    return ' '.join(line['text'] for line in script_lines(script))


def detect_dialogue(topic, style=''):
    slug = _fold(style).replace('lemo:', '')
    if slug in CARTOON_STYLES:
        return True
    return bool(STORY_WORDS.search(str(topic or '')))


def casting_summary(casting):
    rows = []
    for a in (casting or {}).get('assignments', []):
        rows.append(f"{a.get('characterName') or a.get('character')}: "
                    f"{a.get('profileName') or a.get('voiceName')}")
    return '; '.join(rows)
