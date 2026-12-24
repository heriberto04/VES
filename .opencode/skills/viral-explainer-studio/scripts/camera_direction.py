"""Camera grammar by style family: shot list, variety, dialogue coverage.

Narrative/cartoon/documentary/3D styles are directed like a film:
wide, medium, close-up, over-shoulder, reverse angle, low/high angle,
travelling, zoom, detail cut.  Graphic/diagram/data styles have no
camera; equivalent reframing is welcome but never forced.
"""
import json
import unicodedata
from pathlib import Path

TEMPLATES = Path(__file__).resolve().parent.parent / 'templates'

# Family rules live in style_families.py (single source of truth,
# audit 2026-12-24): catalog category = opuscar family, rule family
# decides camera/3D. Technical-3D styles inside Line Diagrams
# (teardown, hardcore-info, assembly) DO have camera grammar.
try:
    import style_families
    CAMERA_CATEGORIES = style_families.CAMERA_CATEGORIES
    EXEMPT_CATEGORIES = style_families.EXEMPT_CATEGORIES
    CAMERA_SLUGS = {slug for slug, (_f, cam, _t, _r)
                    in style_families.OVERRIDES.items() if cam}
except ImportError:  # pragma: no cover - direct module load
    style_families = None
    CAMERA_CATEGORIES = {
        'Cartoons', '3D & Miniature', 'Edit & Documentary',
        'Film & Tape', 'Games', 'Painting & Illustration',
        'Traditional Crafts',
    }
    CAMERA_SLUGS = set()
    EXEMPT_CATEGORIES = {
        'Line Diagrams', 'Data & Maps', 'Screens & Interfaces',
        'Light & Lines', 'Print & Printmaking', 'Graphic & Type',
        'Instruments & Evidence', 'Sketch & Board',
    }
SHOT_TYPES = {
    'wide': 'wide', 'plano general': 'wide', 'general': 'wide',
    'establishing': 'wide', 'group': 'group', 'plano conjunto': 'group',
    'conjunto': 'group', 'two-shot': 'group', 'medium': 'medium',
    'plano medio': 'medium', 'close-up': 'close-up',
    'closeup': 'close-up', 'primer plano': 'close-up',
    'extreme close-up': 'extreme-close-up',
    'over-shoulder': 'over-shoulder', 'over the shoulder': 'over-shoulder',
    'sobre hombro': 'over-shoulder', 'reverse': 'reverse',
    'contraplano': 'reverse', 'reaction': 'reaction',
    'reaccion': 'reaction', 'detail': 'detail', 'detalle': 'detail',
    'insert': 'detail', 'pov': 'pov', 'aerial': 'aerial',
    'aereo': 'aerial',
}
ANGLES = {
    'eye-level': 'eye-level', 'eye level': 'eye-level',
    'nivel de ojos': 'eye-level', 'low': 'low', 'low angle': 'low',
    'angulo bajo': 'low', 'high': 'high', 'high angle': 'high',
    'angulo alto': 'high', 'dutch': 'dutch', 'top-down': 'top-down',
    'cenital': 'top-down', 'profile': 'profile', 'perfil': 'profile',
    'three-quarter': 'three-quarter', 'tres cuartos': 'three-quarter',
    'frontal': 'frontal', 'front': 'frontal',
}
MOVEMENTS = {
    'static': 'static', 'estatico': 'static', 'locked': 'static',
    'pan': 'pan', 'tilt': 'tilt', 'zoom-in': 'zoom-in',
    'zoom in': 'zoom-in', 'zoom-out': 'zoom-out',
    'zoom out': 'zoom-out', 'zoom': 'zoom', 'dolly': 'travelling',
    'travelling': 'travelling', 'traveling': 'travelling',
    'tracking': 'travelling', 'crane': 'crane', 'handheld': 'handheld',
    'orbit': 'orbit', 'push-in': 'zoom-in', 'pull-back': 'zoom-out',
    'cut': 'cut', 'corte': 'cut',
}
LONG_SCENE_SECONDS = 15


def _fold(text):
    text = unicodedata.normalize('NFKD', str(text or ''))
    return ''.join(c for c in text if not unicodedata.combining(c)).lower().strip()


def _slug(style):
    return _fold(style).replace('lemo:', '')


def style_category(style):
    try:
        data = json.loads(
            (TEMPLATES / 'film-engines.json').read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return None
    slug = _slug(style)
    for entry in data.get('styles', []):
        if entry.get('slug') == slug:
            return entry.get('category')
    return None


def needs_camera(style):
    if style_families is not None:
        return style_families.needs_camera(style)
    slug = _slug(style)
    if slug in CAMERA_SLUGS:
        return True
    return style_category(style) in CAMERA_CATEGORIES


def camera_grammar(style):
    applicable = needs_camera(style)
    return {
        'applicable': applicable,
        'category': style_category(style),
        'shotTypes': sorted(set(SHOT_TYPES.values())) if applicable else [],
        'angles': sorted(set(ANGLES.values())) if applicable else [],
        'movements': sorted(set(MOVEMENTS.values())) if applicable else [],
        'rules': ([
            'Direct it like a film, not a fixed poster: every SCENES entry '
            'carries shot {type, angle, movement, subject}. Vary '
            'perspective between beats — wide/establishing, group, '
            'medium, close-up, over-shoulder, reverse/contraplano, '
            'reaction, detail insert, low/high angle, travelling, zoom.',
            'Never 3+ consecutive beats with the same shot type + angle. '
            'A scene over 15s needs shots[] with a perspective change '
            'inside the beat (cut to detail/reaction or travelling/zoom '
            'that reframes), not one locked view.',
            'Dialogue coverage: establish the group, cut to the speaking '
            'character (medium/close-up/reverse with subject = speaker '
            'id), and use listener reactions; shot subject ids must '
            'match charactersPresent/speakingCharacter.',
            'Style frames must show the shot variety; the contact sheet '
            'is labelled with shot type/angle per scene.',
        ] if applicable else [
            'This graphic/diagram/data style has no camera: do not force '
            'film shots. Equivalent reframing/composition change is '
            'welcome when it helps, never required.',
        ]),
    }


def _normalize_shot(raw, beat):
    if not isinstance(raw, dict):
        raise ValueError(
            f'Beat {beat}: shot must be {{type, angle, movement, subject}}')
    shot_type = SHOT_TYPES.get(_fold(raw.get('type') or raw.get('shotType')))
    angle = ANGLES.get(_fold(raw.get('angle') or raw.get('cameraAngle')))
    movement = MOVEMENTS.get(_fold(
        raw.get('movement') or raw.get('cameraMovement') or 'static'))
    subject = raw.get('subject') or raw.get('subjectId') or raw.get('subjects')
    if isinstance(subject, (list, tuple)):
        subjects = [str(item) for item in subject]
    elif subject:
        subjects = [str(subject)]
    else:
        subjects = []
    if not shot_type or not angle or not movement or not subjects:
        raise ValueError(
            f'Beat {beat}: shot needs a known type, angle, movement and '
            f'subject (got type={raw.get("type")!r}, '
            f'angle={raw.get("angle")!r}, '
            f'movement={raw.get("movement")!r}, subject={subject!r}). '
            'Use wide/group/medium/close-up/over-shoulder/reverse/'
            'reaction/detail, eye-level/low/high/profile/three-quarter, '
            'static/pan/zoom-in/travelling/tracking.')
    return {'type': shot_type, 'angle': angle, 'movement': movement,
            'subjects': subjects,
            'reactionTo': raw.get('reactionTo')}


def scene_shots(scene):
    raw = scene.get('shots')
    if isinstance(raw, list) and raw:
        return [_normalize_shot(item, scene.get('beatId')) for item in raw]
    shot = scene.get('shot')
    if shot is None and any(key in scene for key in (
            'shotType', 'cameraAngle', 'cameraMovement')):
        shot = {'type': scene.get('shotType'),
                'angle': scene.get('cameraAngle'),
                'movement': scene.get('cameraMovement'),
                'subject': scene.get('subject') or scene.get('subjectId')}
    if shot is None:
        style_scene = scene.get('styleScene') or {}
        shot = style_scene.get('shot')
    return [_normalize_shot(shot, scene.get('beatId'))] if shot else []


def validate_camera_direction(style, scenes, script=None):
    """Shot-list report; raises ValueError on camera monotony."""
    grammar = camera_grammar(style)
    report = {'applicable': grammar['applicable'],
              'category': grammar['category'], 'scenes': [],
              'warnings': []}
    if not grammar['applicable']:
        return report
    speakers_by_beat = {}
    if script:
        import dialogue
        for unit in script.get('sections') or script.get('scenes') or []:
            speakers_by_beat[unit.get('id')] = [
                line['speaker'] for line in dialogue.section_lines(unit)
                if line['speaker'] != 'narrator']
    previous = []
    dialogue_types = set()
    for scene in scenes or []:
        beat = scene.get('beatId') or scene.get('sectionId') or scene.get('id')
        shots = scene_shots({**scene, 'beatId': beat})
        if not shots:
            raise ValueError(
                f'Beat {beat}: this style needs camera direction; declare '
                'shot {type, angle, movement, subject} in the SCENES entry '
                '(wide/group/medium/close-up/over-shoulder/reverse/'
                'reaction/detail) instead of one fixed view.')
        start, end = scene.get('start'), scene.get('end')
        span = (end - start) if isinstance(start, (int, float)) and \
            isinstance(end, (int, float)) else None
        if span and span > LONG_SCENE_SECONDS:
            distinct = {(s['type'], s['angle']) for s in shots}
            moving = any(s['movement'] in (
                'travelling', 'zoom-in', 'zoom-out', 'orbit', 'crane')
                for s in shots)
            if len(shots) < 2 or (len(distinct) < 2 and not moving):
                raise ValueError(
                    f'Beat {beat}: {span:.0f}s scene with one locked '
                    'perspective; declare shots[] with a perspective '
                    'change inside the beat (detail/reaction cut or '
                    'travelling/zoom reframe).')
        speakers = speakers_by_beat.get(beat) or []
        present = scene.get('charactersPresent') or []
        for shot in shots:
            dialogue_types.add(shot['type'])
            if speakers and shot['type'] in ('wide', 'group'):
                if present and not set(present) <= set(shot['subjects']):
                    raise ValueError(
                        f'Beat {beat}: group/wide shot subjects '
                        f'{shot["subjects"]} must include every present '
                        f'character {present}.')
            if speakers and shot['type'] != 'reaction':
                if not set(speakers) & set(shot['subjects']) and \
                        shot['type'] not in ('wide', 'group'):
                    raise ValueError(
                        f'Beat {beat}: shot subject {shot["subjects"]} does '
                        f'not include the speaking character(s) {speakers}; '
                        'cut to the speaker (medium/close-up/reverse) or '
                        'use a group/wide establishing shot.')
            if shot['type'] == 'reaction' and speakers and not (
                    shot.get('reactionTo') in speakers
                    and set(shot['subjects']) <= set(present)
                    and not set(shot['subjects']) & set(speakers)):
                raise ValueError(
                    f'Beat {beat}: reaction shot must show a present '
                    'listener reacting to the speaker '
                    f'(reactionTo one of {speakers}).')
        key = (shots[0]['type'], shots[0]['angle'])
        previous.append(key)
        if len(previous) >= 3 and len(set(previous[-3:])) == 1:
            raise ValueError(
                f'Camera monotony at beat {beat}: 3+ consecutive beats '
                f'with the same {key[0]} shot at {key[1]} angle. Change '
                'perspective — closer/wider, reverse angle, over-shoulder, '
                'low/high angle, detail cut or travelling move.')
        report['scenes'].append({
            'beatId': beat, 'shots': shots,
            'shot': f"{shots[0]['type']}/{shots[0]['angle']}/"
                    f"{shots[0]['movement']}"})
    if speakers_by_beat and any(speakers_by_beat.values()):
        if not dialogue_types & {'wide', 'group'}:
            raise ValueError(
                'Dialogue coverage needs a wide/group establishing shot '
                'showing every present character before the cuts.')
        covered = set()
        for row in report['scenes']:
            beat_speakers = speakers_by_beat.get(row['beatId']) or []
            for shot in row['shots']:
                if shot['type'] in ('wide', 'group'):
                    covered.update(beat_speakers)
                elif shot['type'] in ('close-up', 'medium', 'reverse',
                                      'over-shoulder'):
                    covered.update(set(beat_speakers) & set(shot['subjects']))
        all_speakers = {sp for rows in speakers_by_beat.values() for sp in rows}
        if all_speakers - covered:
            raise ValueError(
                'Dialogue coverage never cuts to speaking character(s) '
                f'{sorted(all_speakers - covered)}; give each speaker a '
                'medium/close-up/reverse/over-shoulder shot or group cover.')
    return report
