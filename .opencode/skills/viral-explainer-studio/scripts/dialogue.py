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
_GENDER_CANON = {
    'hombre': 'hombre', 'male': 'hombre', 'man': 'hombre',
    'boy': 'hombre', 'nino': 'hombre', 'niño': 'hombre',
    'mujer': 'mujer', 'female': 'mujer', 'woman': 'mujer',
    'girl': 'mujer', 'nina': 'mujer', 'niña': 'mujer',
    'neutro': 'neutro', 'neutral': 'neutro',
}
# Deterministic visual identities used only to fill fields the author
# did not declare.  The registry is the contract: once normalized, the
# same appearance must be drawn in every scene, so a voice can never
# land on a different-looking character.
_APPEARANCE_PALETTES = [
    ('red jacket', 'dark brown hair', 'round glasses', 'tall silhouette'),
    ('teal hoodie', 'black curly hair', 'yellow cap', 'short silhouette'),
    ('purple dress', 'long black hair', 'silver star earring', 'slim silhouette'),
    ('green overalls', 'blond ponytail', 'orange scarf', 'athletic silhouette'),
    ('blue coat', 'gray bun', 'wooden cane', 'stooped silhouette'),
    ('pink sweater', 'red bob haircut', 'heart hairpin', 'small silhouette'),
    ('black vest', 'shaved head', 'gold hoop earring', 'broad silhouette'),
    ('white shirt', 'brown braid', 'blue backpack', 'medium silhouette'),
]
_APPEARANCE_KEYS = ('silhouette', 'colors', 'color', 'clothing', 'clothes',
                    'hair', 'accessory', 'accessories', 'position',
                    'description', 'signature')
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
    folded = ''.join(c for c in text if not unicodedata.combining(c)).lower()
    return ' '.join(folded.split())


# Alias -> canonical appearance field.  Aliases must land in the
# canonical field: keeping 'clothes'/'color' beside a palette-filled
# 'clothing'/'colors' leaves two contradictory identities registered.
_APPEARANCE_ALIASES = {'color': 'colors', 'clothes': 'clothing',
                       'accessories': 'accessory'}
_SIGNATURE_KEYS = ('silhouette', 'clothing', 'hair', 'accessory', 'colors')


def _clean_appearance_value(value, key):
    """One appearance field as clean text, or None when blank."""
    if value is None:
        return None
    if isinstance(value, bool) or isinstance(value, dict):
        raise ValueError(f'Character appearance {key!r} must be text')
    if isinstance(value, (list, tuple)):
        parts = [_clean_appearance_value(item, key) for item in value]
        parts = [part for part in parts if part]
        return ', '.join(parts) or None
    return ' '.join(str(value).split()) or None


def _declared_appearance_fields(source, where):
    """Canonical appearance fields declared in one mapping."""
    fields = {}
    for key in _APPEARANCE_KEYS:
        if key == 'signature' or key not in source:
            continue
        value = _clean_appearance_value(source[key], key)
        if value is None:
            continue
        canonical = _APPEARANCE_ALIASES.get(key, key)
        if canonical in fields and _fold(fields[canonical]) != _fold(value):
            raise ValueError(
                f'Character appearance {where} declares conflicting '
                f'{canonical!r}: {fields[canonical]!r} vs {value!r}')
        fields.setdefault(canonical, value)
    return fields


def _appearance_signature(appearance):
    parts = [appearance[key] for key in _SIGNATURE_KEYS]
    if appearance.get('description'):
        parts.append(appearance['description'])
    return ' | '.join(parts)


def _appearance(char, index, gender, role, appears_on_screen=True):
    raw = {}
    for key in ('appearance', 'apariencia', 'visual'):
        value = char.get(key)
        if value is None or (isinstance(value, str) and not value.strip()):
            continue
        if isinstance(value, str):
            raw = {'description': value}
        elif isinstance(value, dict):
            raw = value
        else:
            raise ValueError('Character appearance must be an object or text')
        break
    # Appearance object wins over top-level fields, but a blank field in
    # the object must not shadow a declared top-level value.
    appearance = _declared_appearance_fields(char, 'fields')
    appearance.update(_declared_appearance_fields(raw, 'object'))
    declared = [key for key in _SIGNATURE_KEYS if key in appearance]
    palette = _APPEARANCE_PALETTES[index % len(_APPEARANCE_PALETTES)]
    derived = {'clothing': palette[0], 'hair': palette[1],
               'accessory': palette[2], 'silhouette': palette[3],
               'colors': palette[0].split()[0]}
    if appearance.get('description'):
        # A declared description is the identity: palette traits could
        # contradict it ('blue robot' in a red jacket with brown hair).
        derived = {key: 'unspecified, follow description'
                   for key in derived}
    for key, value in derived.items():
        appearance.setdefault(key, value)
    # Role is not a position ('protagonista' is not where they stand).
    appearance.setdefault(
        'position',
        'on-screen character' if appears_on_screen else 'off-screen voice')
    for alias, canonical in _APPEARANCE_ALIASES.items():
        appearance[alias] = appearance[canonical]
    appearance['signature'] = _appearance_signature(appearance)
    if len(declared) == len(_SIGNATURE_KEYS) or \
            appearance.get('description'):
        appearance['source'] = 'declared'
    elif declared:
        appearance['source'] = 'declared+derived-registry'
    else:
        appearance['source'] = 'derived-registry'
    return appearance


_NARRATOR_LABELS = {'narrator', 'narrador', 'narradora', 'narration',
                    'narracion', 'voiceover', 'voice-over', 'voz en off'}


def _appears_on_screen(char, is_narrator, name):
    raw = char.get('appearsOnScreen', char.get('appears'))
    if raw is None:
        return not is_narrator
    if isinstance(raw, bool):
        return raw
    if isinstance(raw, str) and _fold(raw) in (
            'true', 'yes', 'si', '1', 'false', 'no', '0'):
        return _fold(raw) in ('true', 'yes', 'si', '1')
    if isinstance(raw, int) and raw in (0, 1):
        return bool(raw)
    # bool('false') is True: never guess whether a voice is drawn.
    raise ValueError(
        f'Character {name}: "appearsOnScreen" must be true or false, '
        f'got {raw!r}')


def _declared_character_count(script):
    """characterCount/character_count as one strict non-negative int."""
    values = []
    for key in ('characterCount', 'character_count'):
        raw = script.get(key)
        if raw is None:
            continue
        if isinstance(raw, bool):
            raise ValueError('"characterCount" must be an integer')
        if isinstance(raw, float) and raw.is_integer():
            raw = int(raw)
        elif isinstance(raw, str) and re.fullmatch(r'\+?\d+', raw.strip()):
            raw = int(raw.strip())
        if not isinstance(raw, int) or raw < 0:
            raise ValueError(
                '"characterCount" must be a non-negative integer, '
                f'got {script[key]!r}')
        values.append(raw)
    if len(set(values)) > 1:
        raise ValueError(
            f'Conflicting characterCount {values[0]} and '
            f'character_count {values[1]}; declare the count once')
    return values[0] if values else None


def normalize_characters(script):
    if not isinstance(script, dict):
        raise ValueError('Script must be an object')
    chars = script.get('characters') or []
    if not isinstance(chars, list):
        raise ValueError('"characters" must be a list')
    out, seen, signatures = [], set(), set()
    narrator_seen = False
    for i, char in enumerate(chars):
        if not isinstance(char, dict):
            raise ValueError(f'Character {i + 1} must be an object')
        for field in ('id', 'name', 'nombre'):
            if isinstance(char.get(field), (bool, dict, list, tuple)):
                raise ValueError(
                    f'Character {i + 1}: {field!r} must be text')
        cid = str(char.get('id') or '').strip()
        name = str(char.get('name') or char.get('nombre') or cid).strip()
        if not cid or not name:
            raise ValueError(f'Character {i + 1} needs id and name')
        if _fold(cid) in seen:
            raise ValueError(f'Duplicate character id {cid!r}')
        seen.add(_fold(cid))
        gender_raw = _fold(char.get('gender') or char.get('genero')
                           or char.get('género') or '')
        if gender_raw and gender_raw not in GENDERS and \
                gender_raw not in _GENDER_CANON:
            raise ValueError(
                f'Character {name}: gender must be hombre, mujer or neutro')
        gender = _GENDER_CANON.get(gender_raw)
        role = char.get('role') or char.get('rol')
        role = str(role).strip() if role is not None else None
        is_narrator = _fold(cid) in _NARRATOR_LABELS or \
            _fold(role) in _NARRATOR_LABELS
        if is_narrator and narrator_seen:
            raise ValueError(
                f'Character {name} ({cid}) is a second narrator; the '
                'narrator is one separate voice excluded from the count. '
                'Register any extra speaking voice as a character with '
                'a non-narrator role.')
        narrator_seen = narrator_seen or is_narrator
        appears = _appears_on_screen(char, is_narrator, name)
        # Palette slots are per visibility: an off-screen narrator must
        # not consume (or collide with) an on-screen identity.
        index = len([c for c in out if c['appearsOnScreen'] == appears])
        appearance = _appearance(char, index, gender, role, appears)
        if appears:
            # Two on-screen characters may not share one visual identity
            # (case/space/accent variants included): that is exactly how
            # a third voice ends up on the wrong body.  The marker is a
            # drawable badge and the signature is rebuilt from the
            # fields, so re-normalizing stays idempotent.
            base_accessory = appearance['accessory']
            suffix = 2
            while _fold(appearance['signature']) in signatures:
                appearance['accessory'] = (
                    f'{base_accessory} plus number-{suffix} badge')
                appearance['accessories'] = appearance['accessory']
                appearance['signature'] = _appearance_signature(appearance)
                suffix += 1
            signatures.add(_fold(appearance['signature']))
        age = char.get('age')
        if age is None or age == '':
            age = char.get('edad')
        out.append({**char, 'id': cid, 'name': name, 'gender': gender,
                    'age': age, 'role': role or None,
                    'appearance': appearance,
                    'isNarrator': is_narrator,
                    'appearsOnScreen': appears})
    declared_count = _declared_character_count(script)
    if declared_count is not None:
        # Same definition as character_identity_report: on-screen
        # characters, narrator and off-screen voices excluded.
        actual = len([c for c in out
                      if not c['isNarrator'] and c['appearsOnScreen']])
        if declared_count != actual:
            raise ValueError(
                f'Character count mismatch: script declares characterCount='
                f'{declared_count} but characters[] registers {actual} '
                'on-screen character(s) (narrator and off-screen voices '
                'excluded). Register every speaking character exactly once.')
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
    for char in characters:
        if not char['isNarrator'] and not char.get('gender'):
            raise ValueError(
                f"Character {char['name']} ({char['id']}) has no declared "
                'gender; ask in chat whether they are hombre, mujer or '
                'neutro before casting a voice or drawing them.')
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


def _id_list(value):
    if value is None:
        return None
    if isinstance(value, str):
        return [value]
    if isinstance(value, (list, tuple, set)):
        out = []
        for item in value:
            if isinstance(item, dict):
                out.append(str(item.get('id') or item.get('characterId') or ''))
            else:
                out.append(str(item))
        return out
    return [str(value)]


def _scene_presence(scene):
    """(present ids, speaking ids, appearance declarations) for a scene."""
    if not isinstance(scene, dict):
        return None, None, {}
    style_scene = scene.get('styleScene') if isinstance(
        scene.get('styleScene'), dict) else {}
    present = None
    appearances = {}
    for source in (scene, style_scene):
        for key in ('charactersPresent', 'characters_present', 'presentCharacters'):
            if key in source:
                raw = source[key]
                present = _id_list(raw)
                if isinstance(raw, list):
                    for item in raw:
                        if isinstance(item, dict) and item.get('id'):
                            appearances[str(item['id'])] = (
                                item.get('appearance') or item)
                break
        if present is not None:
            break
    speaking = None
    for source in (scene, style_scene):
        for key in ('speakingCharacters', 'speakingCharacter',
                    'speaking_character', 'highlightCharacter'):
            if key in source:
                speaking = _id_list(source[key])
                break
        if speaking is not None:
            break
    for source in (scene, style_scene):
        declared = source.get('characterAppearances') or source.get(
            'character_appearances')
        if isinstance(declared, dict):
            appearances.update({str(k): v for k, v in declared.items()})
    return present, speaking, appearances


def _appearance_matches(registered, declared):
    if declared is None:
        return True
    if isinstance(declared, str):
        folded = _fold(declared)
        return _fold(registered.get('signature')) in folded or (
            registered.get('description')
            and _fold(registered['description']) in folded) or all(
            _fold(registered.get(key)) in folded
            for key in ('clothing', 'hair', 'accessory')
            if registered.get(key))
    if not isinstance(declared, dict):
        return False
    # Alias keys (clothes/color/accessories) declare the same identity
    # and must be checked, not silently ignored.
    try:
        fields = _declared_appearance_fields(declared, 'scene declaration')
    except ValueError:
        return False
    for key, value in fields.items():
        if key == 'position':
            continue  # staging may move; identity may not change
        if _fold(value) != _fold(registered.get(key)):
            return False
    if declared.get('signature') not in (None, '') and _fold(
            declared['signature']) != _fold(registered.get('signature')):
        return False
    return True


def character_identity_report(script, scenes=None):
    """Count/voice/presence report; raises ValueError on identity breaks.

    ``scenes`` may be film SCENES entries, storyboard scenes, or None to
    read presence from the script sections/styleScene themselves.
    Narrator is separate: always excluded from the character count
    (as are off-screen voices), even if drawn on screen.
    """
    characters, lines = validate_dialogue(script)
    by_id = {c['id']: c for c in characters}
    on_screen = [c for c in characters
                 if not c['isNarrator'] and c['appearsOnScreen']]
    units = script.get('sections') or script.get('scenes') or []
    speakers_by_beat = {}
    for unit in units:
        speakers_by_beat[unit.get('id')] = [
            line['speaker'] for line in section_lines(unit)]
    if scenes is None:
        scene_rows = []
        for unit in units:
            present, speaking, appearances = _scene_presence(unit)
            scene_rows.append({'beatId': unit.get('id'),
                               'charactersPresent': present,
                               'speakingCharacter': speaking,
                               'characterAppearances': appearances})
    else:
        scene_rows = []
        for scene in scenes:
            present, speaking, appearances = _scene_presence(scene)
            scene_rows.append({
                'beatId': scene.get('beatId') or scene.get('sectionId')
                or scene.get('id'),
                'charactersPresent': present,
                'speakingCharacter': speaking,
                'characterAppearances': appearances})
    report = {
        'characterCount': len(on_screen),
        'registeredCharacters': [
            {'id': c['id'], 'name': c['name'], 'gender': c['gender'],
             'age': c['age'], 'appearance': c['appearance']}
            for c in on_screen],
        'narratorSeparate': True,
        'speakers': sorted({line['speaker'] for line in lines}),
        'scenes': [],
    }
    if not is_dialogue(script):
        return report
    if scenes is not None:
        expected = [unit.get('id') for unit in units]
        first_seen = []
        for row in scene_rows:
            if row['beatId'] not in first_seen:
                first_seen.append(row['beatId'])
        if first_seen != expected:
            missing = [beat for beat in expected if beat not in first_seen]
            raise ValueError(
                'Character presence scenes must cover every script beat '
                f'in order; missing beat(s): {missing}; got {first_seen}. '
                'Declare charactersPresent/speakingCharacter for the '
                'scene where each character speaks.')
    seen_present = set()
    for row in scene_rows:
        beat = row['beatId']
        speakers = speakers_by_beat.get(beat)
        if speakers is None:
            raise ValueError(
                f'Character presence scene {beat!r} does not match a script beat')
        voice_speakers = [sp for sp in speakers if sp != 'narrator']
        present = row['charactersPresent']
        if present is None:
            raise ValueError(
                f'Beat {beat}: declare charactersPresent[] with the exact '
                'character ids drawn in this scene (speakers here: '
                f"{sorted(set(voice_speakers)) or 'narrator only'}). "
                'A voice must never sound while its character is missing '
                'from the render.')
        if len(present) != len(set(present)):
            raise ValueError(f'Beat {beat}: charactersPresent has duplicates {present}')
        unknown = [cid for cid in present if cid not in by_id]
        if unknown:
            raise ValueError(
                f'Beat {beat}: charactersPresent names unregistered '
                f'character(s) {unknown}; register them in characters[] '
                'with gender and appearance first.')
        missing = [sp for sp in sorted(set(voice_speakers))
                   if sp not in present]
        if missing:
            names = ', '.join(
                f"{by_id[sp]['name']} ({sp})" for sp in missing)
            raise ValueError(
                f'Beat {beat}: {names} speak(s) here but is/are not in '
                f'charactersPresent {present}; draw every speaking '
                'character in this scene with their registered appearance '
                'instead of putting their voice on another character.')
        speaking = row['speakingCharacter']
        if voice_speakers and speaking is None:
            raise ValueError(
                f'Beat {beat}: declare speakingCharacter with the exact '
                f'speaker id(s) {sorted(set(voice_speakers))} so the '
                'highlight/bubble lands on the character whose voice is heard.')
        speaking = speaking or []
        if set(speaking) != set(voice_speakers):
            raise ValueError(
                f'Beat {beat}: speakingCharacter {speaking} does not match '
                f'the actual speaker(s) {sorted(set(voice_speakers))}; '
                'highlight the character whose voice is speaking.')
        for cid, declared in row['characterAppearances'].items():
            if cid in by_id and not _appearance_matches(
                    by_id[cid]['appearance'], declared):
                raise ValueError(
                    f"Beat {beat}: character {by_id[cid]['name']} ({cid}) "
                    'appearance differs from the registry signature '
                    f"{by_id[cid]['appearance']['signature']!r}; keep the "
                    'same silhouette/clothing/hair/accessory in every scene.')
        seen_present.update(present)
        report['scenes'].append({
            'beatId': beat, 'charactersPresent': present,
            'speakingCharacter': speaking,
            'speakers': sorted(set(speakers))})
    never = [c for c in on_screen if c['id'] not in seen_present]
    if never:
        names = ', '.join(f"{c['name']} ({c['id']})" for c in never)
        raise ValueError(
            f'Registered character(s) {names} never appear in any scene '
            'charactersPresent[]; draw them where they speak or remove '
            'them and their voice from the script.')
    report['presentCharacterCount'] = len(
        [c for c in on_screen if c['id'] in seen_present])
    return report


def validate_character_presence(script, scenes=None):
    return character_identity_report(script, scenes)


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
