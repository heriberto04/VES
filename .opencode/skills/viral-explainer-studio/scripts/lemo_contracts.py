"""Authored scene contracts for Lemo adapters built on the shared style kit.

Each contract declares the palette tones an adapter understands, optional
variants, typed extra fields, director guidance and a valid example model.
The generic validator in lemo_direction.py enforces the shared element
vocabulary; renderers restyle those elements in their own medium.

This module also owns the semantic-components contract: when a beat's
narration names a real part of an object (a mouse's scroll wheel, a
motor's rotor, ...), the scene must carry that part as a labelled entry
in ``styleScene.components[]`` instead of substituting a generic symbol
(a gear, a bolt, a circle) for it. ``detect_key_components`` finds the
named parts in English or Spanish narration and
``validate_semantic_components`` enforces the contract; the authoring
brief and the production validator both consume them from here so the
contract the agent reads is the contract that is checked.
"""
import math
import re
import unicodedata

ELEMENT_KINDS = {
    'person', 'crowd', 'building', 'house', 'factory', 'tree', 'mountain',
    'sun', 'moon', 'cloud', 'wave', 'boat', 'car', 'plane', 'rocket', 'gear',
    'bulb', 'book', 'document', 'chart', 'arrow', 'star', 'heart', 'pin',
    'magnifier', 'key', 'lock', 'clock', 'phone', 'screen', 'trophy', 'flag',
    'bridge', 'leaf', 'drop', 'bolt', 'shield', 'target', 'speech', 'music',
    'camera', 'satellite', 'flask', 'atom', 'fish', 'bird', 'train', 'island',
    'volcano', 'flame', 'eye', 'check', 'cross', 'circle', 'ring', 'square',
    'triangle', 'question', 'flower', 'castle', 'planet', 'door', 'chair', 'truck',
}

# --- Semantic components: real, labelled parts of the narrated object -----
#
# styleScene.components[] entries have exactly these fields:
#   id        stable slug naming the part ("scroll-wheel")
#   label     viewer-facing part name, in the narration language, drawn
#             next to the part ("Scroll wheel" / "Rueda de desplazamiento")
#   kind      what to draw: a part kind slug ("scroll-wheel",
#             "optical-sensor", "circuit-board", ...); a custom slug is
#             allowed for a part with no known kind, never a generic
#             symbol kind (circle, gear, bolt, ...)
#   x, y      part centre in 0-100 stage coordinates (y down)
#   scale     relative part size, 0.2-3.0 (1 = natural size in the layout)
#   layer     stacking order, integer 0 (top/back) to 20 (bottom/front);
#             parts sharing a layer sit side by side on one plate
#   highlight true for the one part this beat is about, false otherwise
COMPONENT_FIELDS = ('id', 'label', 'kind', 'x', 'y', 'scale', 'layer', 'highlight')
# Optional continuous-motion fields (see motion_cue_contract below):
# cueAt is the normalized beat fraction (0-1) at which the part is
# revealed/acts, tied to the narration word that names it; cueWord is
# that word/phrase, written out so the tie is explicit and checkable.
OPTIONAL_COMPONENT_FIELDS = ('cueAt', 'cueWord')

# Model element kinds that read as a generic symbol rather than the real
# subject. A central element of one of these kinds cannot stand in for a
# named component.
GENERIC_SYMBOL_KINDS = {
    'circle', 'ring', 'square', 'triangle', 'star', 'heart', 'question',
    'check', 'cross', 'arrow', 'bolt', 'bulb', 'target', 'gear',
}
# Component kinds that are symbols, not parts. Rejected unless the kind is
# the detected part itself (a real gear may use kind "gear").
GENERIC_COMPONENT_KINDS = GENERIC_SYMBOL_KINDS | {
    'symbol', 'icon', 'generic', 'shape', 'mechanism', 'part', 'object',
}

# Styles whose scene is data, evidence or a readout rather than a drawn
# object: naming a part there (a chart about batteries) does not demand a
# drawn component. Components they do carry are still shape-checked.
SEMANTIC_COMPONENT_EXEMPT_STYLES = {
    'lemo:dataviz', 'lemo:caption-news', 'lemo:spreadsheet',
    'lemo:oscilloscope-math', 'lemo:flow-field', 'lemo:ascii-crt',
}

# Known part kinds (guidance for the brief; custom slugs stay legal).
COMPONENT_KINDS = (
    'shell', 'left-button', 'right-button', 'button', 'scroll-wheel',
    'wheel', 'optical-sensor', 'sensor', 'circuit-board', 'motherboard',
    'battery', 'cable', 'wire', 'switch', 'encoder', 'receiver', 'lens',
    'led', 'motor', 'gear', 'shaft', 'spring', 'piston', 'valve', 'pump',
    'fan', 'blade', 'belt', 'pulley', 'bearing', 'chain', 'crank', 'lever',
    'axle', 'tire', 'brake', 'propeller', 'rotor', 'stator', 'turbine',
    'nozzle', 'cylinder', 'crankshaft', 'camshaft', 'spark-plug', 'injector',
    'radiator', 'compressor', 'capacitor', 'resistor', 'transistor',
    'diode', 'chip', 'processor', 'memory', 'antenna', 'speaker',
    'microphone', 'screen', 'keyboard', 'hinge', 'screw', 'magnet', 'coil',
    'transformer', 'inverter', 'solar-cell', 'solar-panel', 'connector',
    'usb-port', 'knob', 'lid', 'filter', 'tank', 'pipe', 'hose', 'needle',
    'mirror', 'prism', 'filament', 'electrode', 'membrane', 'wing',
    'rudder', 'sail', 'anchor', 'mast', 'keel',
    # Watch/clock anatomy (teardown + Line-Art Cutaway layers, FRONT
    # first: crystal -> bezel -> hands -> dial -> movement -> case.
    # Hands sit ABOVE the dial; the old dial-before-hands order was
    # the anatomy error Heriberto rejected on 2026-12-24).
    'crystal', 'bezel', 'hands', 'dial', 'movement', 'gear-train',
    'escapement', 'balance-wheel', 'mainspring', 'case', 'crown',
    'strap', 'watch', 'clock', 'mouse', 'mouse-shell', 'mouse-base',
    'phone', 'computer', 'heart', 'eye', 'bridge', 'plane', 'rocket',
    'car', 'plant', 'surface', 'housing', 'gears',
)

# Styles rendered as TRUE WebGL 3D (vendored Three.js, volumetric
# geometry, PBR materials, shadows, perspective camera) by
# engine/lemo/shared/true3d.js. Their components must use a kind with
# a real 3D builder; anything else (flat plate, generic symbol,
# invented slug) bounces at validation instead of silently rendering
# a substitute. Keep in sync with true3d.js BUILDERS (test-enforced).
TRUE3D_STYLES = frozenset({
    'lemo:teardown', 'lemo:hardcore-info', 'lemo:assembly-line-diagram',
})
TECH3D_COMPONENT_KINDS = frozenset({
    'antenna', 'balance-wheel', 'battery', 'bezel', 'bridge', 'bulb',
    'button', 'cable', 'capacitor', 'car', 'case', 'chip', 'circuit-board',
    'clock', 'computer', 'crystal', 'crown', 'dial', 'encoder', 'engine',
    'escapement', 'eye', 'gear', 'gear-train', 'gears', 'hands', 'heart',
    'housing', 'keyboard', 'led', 'left-button', 'lens', 'mainspring',
    'motherboard', 'motor', 'mouse', 'mouse-base', 'mouse-shell',
    'movement', 'optical-sensor', 'phone', 'plane', 'plant', 'pulley',
    'receiver', 'resistor', 'right-button', 'rocket', 'screen',
    'scroll-wheel', 'screw', 'sensor', 'shell', 'speaker', 'spring', 'strap',
    'surface', 'switch', 'watch',
})
# Canonical watch stack, front (layer 0) to back.
WATCH_LAYER_ORDER = (
    'crystal', 'bezel', 'hands', 'dial', 'movement', 'gear-train',
    'escapement', 'balance-wheel', 'mainspring', 'case',
)

# A complete wireless mouse, exploded: every part the narration of a mouse
# teardown can name, drawn and labelled. This is the brief's worked example;
# positions are an exploded layout, not a scale drawing.
MOUSE_COMPONENT_EXAMPLE = [
    {'id': 'top-shell', 'label': 'Top shell', 'kind': 'shell',
     'x': 50, 'y': 18, 'scale': 1.5, 'layer': 0, 'highlight': False},
    {'id': 'left-button', 'label': 'Left button', 'kind': 'left-button',
     'x': 37, 'y': 32, 'scale': 0.8, 'layer': 1, 'highlight': False},
    {'id': 'right-button', 'label': 'Right button', 'kind': 'right-button',
     'x': 63, 'y': 32, 'scale': 0.8, 'layer': 1, 'highlight': False},
    {'id': 'scroll-wheel', 'label': 'Scroll wheel', 'kind': 'scroll-wheel',
     'x': 50, 'y': 32, 'scale': 0.7, 'layer': 1, 'highlight': True},
    {'id': 'click-switch', 'label': 'Click switch', 'kind': 'switch',
     'x': 37, 'y': 47, 'scale': 0.6, 'layer': 2, 'highlight': False},
    {'id': 'encoder', 'label': 'Encoder', 'kind': 'encoder',
     'x': 63, 'y': 47, 'scale': 0.6, 'layer': 2, 'highlight': False},
    {'id': 'circuit-board', 'label': 'Circuit board', 'kind': 'circuit-board',
     'x': 50, 'y': 62, 'scale': 1.4, 'layer': 3, 'highlight': False},
    {'id': 'optical-sensor', 'label': 'Optical sensor', 'kind': 'optical-sensor',
     'x': 50, 'y': 66, 'scale': 0.6, 'layer': 3, 'highlight': False},
    {'id': 'battery', 'label': 'Battery', 'kind': 'battery',
     'x': 32, 'y': 82, 'scale': 0.9, 'layer': 4, 'highlight': False},
    {'id': 'usb-receiver', 'label': 'USB receiver', 'kind': 'receiver',
     'x': 68, 'y': 82, 'scale': 0.6, 'layer': 4, 'highlight': False},
]

_COMPONENT_RULES = [
    'When the narration names a real part of an object or machine, that '
    'part MUST appear in styleScene.components[] as a drawn, labelled '
    'component. Every component named in the narration appears; a generic '
    'symbol (gear, bolt, circle, star, arrow...) never substitutes for it.',
    'Each component is exactly {id, label, kind, x, y, scale, layer, '
    'highlight}: id is a stable slug, label is the part name in the '
    'narration language (drawn beside the part), kind is the part kind to '
    'draw, x/y are the part centre in 0-100 stage coordinates, scale is '
    '0.2-3.0 (1 = natural size), layer is the draw order 0 (back) to 20 '
    '(front), and highlight is true only for the part this beat is about.',
    'Give each part a cueAt (0-1 of the beat) at the moment the '
    'narration names it, spread across the whole beat (see the '
    'continuous-motion contract); a part with no cueAt is cued '
    'automatically from its label/kind position in the narration.',
    'Lay the parts out as the real object (exploded along one axis for a '
    'teardown/cutaway), keep labels readable and clear of the title and '
    'caption zones, and do not invent internal parts the narration does '
    'not name. Scenes whose narration names no part omit components.',
]


def semantic_component_contract():
    """The components contract as published in the authoring brief."""
    return {
        'where': 'styleScene.components[] (sibling of styleScene.model)',
        'fields': {
            'id': 'stable slug naming the part, e.g. "scroll-wheel"',
            'label': 'viewer-facing part name in the narration language, '
                     'drawn beside the part',
            'kind': 'part kind to draw (slug); known kinds: '
                    + ', '.join(COMPONENT_KINDS),
            'x': 'part centre x, 0-100 stage coordinates',
            'y': 'part centre y, 0-100 stage coordinates, y down',
            'scale': 'relative part size 0.2-3.0; 1 = natural size',
            'layer': 'stacking order, integer 0 (top/back) to 20 '
                     '(bottom/front); parts sharing a layer sit side '
                     'by side',
            'highlight': 'true only for the part this beat is about',
        },
        'rules': list(_COMPONENT_RULES),
        'exampleSubject': 'A complete wireless mouse, exploded (teardown)',
        'exampleComponents': [dict(item) for item in MOUSE_COMPONENT_EXAMPLE],
    }


# Key-component lexicon: canonical id -> (kind, aliases). Aliases are
# English and Spanish narration phrases, accent-insensitive; a trailing
# plural (s/es) is matched automatically. Ambiguous bare words ("spring"
# the season, "switch" the verb, "panel", "cell") are only listed in
# qualified forms so ordinary narration does not false-block. Longest
# alias wins and consumes its span, so "scroll wheel" does not also
# demand a plain "wheel".
_KEY_COMPONENTS = {
    'scroll-wheel': ('scroll-wheel', (
        'scroll wheel', 'mouse wheel', 'rueda de desplazamiento',
        'rueda del raton', 'rueda del mouse', 'rueda scroll')),
    'left-button': ('left-button', (
        'left button', 'left click button', 'boton izquierdo',
        'clic izquierdo', 'click izquierdo')),
    'right-button': ('right-button', (
        'right button', 'right click button', 'boton derecho',
        'clic derecho', 'click derecho')),
    'optical-sensor': ('optical-sensor', (
        'optical sensor', 'sensor optico')),
    'circuit-board': ('circuit-board', (
        'circuit board', 'printed circuit board', 'pcb',
        'placa de circuito', 'tarjeta de circuito', 'placa electronica')),
    'motherboard': ('motherboard', (
        'motherboard', 'mainboard', 'placa madre', 'placa base',
        'tarjeta madre')),
    'usb-receiver': ('receiver', (
        'usb receiver', 'wireless receiver', 'receptor usb', 'dongle')),
    'usb-port': ('usb-port', ('usb port', 'puerto usb')),
    'solar-cell': ('solar-cell', (
        'solar cell', 'photovoltaic cell', 'celda solar', 'celula solar',
        'celula fotovoltaica')),
    'solar-panel': ('solar-panel', ('solar panel', 'panel solar')),
    'spark-plug': ('spark-plug', ('spark plug', 'bujia')),
    'combustion-chamber': ('cylinder', (
        'combustion chamber', 'camara de combustion')),
    'shell': ('shell', (
        'outer shell', 'top shell', 'mouse shell', 'housing', 'carcasa',
        'cubierta superior')),
    'battery': ('battery', ('battery', 'bateria', 'pila')),
    'cable': ('cable', ('cable', 'usb cable', 'power cord', 'cordon')),
    'wire': ('wire', ('wire', 'wiring', 'alambre', 'cableado')),
    'switch': ('switch', (
        'click switch', 'microswitch', 'micro switch', 'the switch',
        'a switch', 'switches', 'interruptor')),
    'encoder': ('encoder', ('encoder', 'rotary encoder', 'codificador')),
    'lens': ('lens', ('lens', 'lente')),
    'led': ('led', ('led', 'light emitting diode')),
    'sensor': ('sensor', ('sensor',)),
    'button': ('button', ('button', 'boton', 'push button', 'pulsador')),
    'knob': ('knob', ('knob', 'perilla')),
    'screen': ('screen', ('screen', 'display screen', 'pantalla')),
    'keyboard': ('keyboard', ('keyboard', 'teclado')),
    'speaker': ('speaker', ('speaker', 'loudspeaker', 'altavoz', 'bocina')),
    'microphone': ('microphone', ('microphone', 'microfono')),
    'antenna': ('antenna', ('antenna', 'antena')),
    'chip': ('chip', ('chip', 'microchip')),
    'processor': ('processor', ('processor', 'cpu', 'procesador')),
    'memory': ('memory', ('ram', 'memory chip', 'memoria ram')),
    'capacitor': ('capacitor', ('capacitor', 'condensador')),
    'resistor': ('resistor', ('resistor', 'resistencia electrica')),
    'transistor': ('transistor', ('transistor',)),
    'diode': ('diode', ('diode', 'diodo')),
    'inverter': ('inverter', ('inverter', 'inversor')),
    'transformer': ('transformer', ('transformer', 'transformador')),
    'coil': ('coil', ('coil', 'bobina')),
    'magnet': ('magnet', ('magnet', 'iman')),
    'connector': ('connector', ('connector', 'conector')),
    'motor': ('motor', ('motor', 'electric motor')),
    'gear': ('gear', (
        'gear', 'gears', 'gearbox', 'engranaje', 'caja de engranajes',
        'pinon')),
    'shaft': ('shaft', ('shaft', 'drive shaft', 'eje de transmision')),
    'spring': ('spring', (
        'coil spring', 'metal spring', 'the spring', 'resorte', 'muelle')),
    'piston': ('piston', ('piston',)),
    'cylinder': ('cylinder', ('cylinder', 'cilindro')),
    'crankshaft': ('crankshaft', ('crankshaft', 'ciguenal')),
    'camshaft': ('camshaft', ('camshaft', 'arbol de levas')),
    'valve': ('valve', ('valve', 'valvula')),
    'pump': ('pump', ('pump', 'water pump', 'fuel pump', 'bomba')),
    'fan': ('fan', ('fan blade', 'cooling fan', 'the fan', 'ventilador')),
    'blade': ('blade', ('blade', 'turbine blade', 'aspa', 'cuchilla')),
    'belt': ('belt', ('drive belt', 'conveyor belt', 'the belt', 'correa')),
    'pulley': ('pulley', ('pulley', 'polea')),
    'bearing': ('bearing', ('bearing', 'ball bearing', 'rodamiento',
                            'cojinete')),
    'chain': ('chain', ('drive chain', 'bicycle chain', 'the chain',
                        'cadena')),
    'crank': ('crank', ('crank', 'manivela')),
    'lever': ('lever', ('lever', 'palanca')),
    'axle': ('axle', ('axle', 'eje')),
    'wheel': ('wheel', ('wheel', 'rueda')),
    'tire': ('tire', ('tire', 'tyre', 'neumatico', 'llanta')),
    'brake': ('brake', ('brake', 'freno')),
    'propeller': ('propeller', ('propeller', 'helice')),
    'rotor': ('rotor', ('rotor',)),
    'stator': ('stator', ('stator', 'estator')),
    'turbine': ('turbine', ('turbine', 'turbina')),
    'compressor': ('compressor', ('compressor', 'compresor')),
    'radiator': ('radiator', ('radiator', 'radiador')),
    'injector': ('injector', ('injector', 'fuel injector', 'inyector')),
    'nozzle': ('nozzle', ('nozzle', 'boquilla', 'tobera')),
    'hinge': ('hinge', ('hinge', 'bisagra')),
    'screw': ('screw', ('screw', 'tornillo')),
    'lid': ('lid', ('lid', 'tapa')),
    'filter': ('filter', ('filter', 'air filter', 'filtro')),
    'tank': ('tank', ('tank', 'fuel tank', 'tanque', 'deposito')),
    'pipe': ('pipe', ('pipe', 'tuberia')),
    'hose': ('hose', ('hose', 'manguera')),
    'needle': ('needle', ('needle', 'aguja')),
    'mirror': ('mirror', ('mirror', 'espejo')),
    'prism': ('prism', ('prism', 'prisma')),
    'filament': ('filament', ('filament', 'filamento')),
    'electrode': ('electrode', ('electrode', 'electrodo')),
    'membrane': ('membrane', ('membrane', 'membrana')),
    'wing': ('wing', ('wing', 'aircraft wing', 'ala del avion')),
    'rudder': ('rudder', ('rudder', 'timon')),
    'sail': ('sail', ('sail', 'vela')),
    'anchor': ('anchor', ('anchor', 'ancla')),
    'mast': ('mast', ('mast', 'mastil')),
    'keel': ('keel', ('keel', 'quilla')),
}


def _normalize_text(text):
    """Lowercase, accent-free text with punctuation as spaces."""
    decomposed = unicodedata.normalize('NFKD', str(text or '').lower())
    plain = ''.join(ch for ch in decomposed if not unicodedata.combining(ch))
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', plain).strip() + ' '


def _alias_pattern(alias):
    words = _normalize_text(alias).strip().split()
    last = words[-1]
    if len(last) > 1 and last.endswith('y') and last[-2] not in 'aeiou':
        words[-1] = re.escape(last[:-1]) + r'(?:y|ies)'
        body = r'\s+'.join(
            [re.escape(word) for word in words[:-1]] + [words[-1]])
        return re.compile(r'(?<!\w)' + body + r'(?!\w)')
    body = r'\s+'.join(re.escape(word) for word in words)
    return re.compile(r'(?<!\w)' + body + r'(?:e?s)?(?!\w)')


_ALIAS_INDEX = sorted(
    ((_alias_pattern(alias), canonical, alias)
     for canonical, (_kind, aliases) in _KEY_COMPONENTS.items()
     for alias in aliases),
    key=lambda item: -len(item[2]))


def detect_key_components(narration):
    """Key components named in a narration beat (English or Spanish).

    Returns [{'id', 'kind', 'matched'}] in narration order, one entry per
    canonical component. Longest aliases consume their span first, so a
    "scroll wheel" / "rueda de desplazamiento" is not also a plain wheel.
    """
    text = _normalize_text(narration)
    claimed = []
    found = {}
    for pattern, canonical, _alias in _ALIAS_INDEX:
        for match in pattern.finditer(text):
            span = match.span()
            if any(span[0] < end and start < span[1]
                   for start, end in claimed):
                continue
            claimed.append(span)
            if canonical not in found:
                found[canonical] = {
                    'id': canonical,
                    'kind': _KEY_COMPONENTS[canonical][0],
                    'matched': match.group(0).strip(),
                    '_at': span[0],
                }
    return [{key: item[key] for key in ('id', 'kind', 'matched')}
            for item in sorted(found.values(), key=lambda item: item['_at'])]


def _component_matches(component, detected):
    """True when a component entry is the detected part, labelled as such."""
    haystack = _normalize_text('{} {} {}'.format(
        component.get('id', ''), component.get('label', ''),
        component.get('kind', '')))
    phrases = [detected['id'].replace('-', ' '),
               detected['kind'].replace('-', ' ')]
    phrases += list(_KEY_COMPONENTS[detected['id']][1])
    return any(_alias_pattern(phrase).search(haystack) for phrase in phrases)


def _central_element(model):
    elements = model.get('elements') if isinstance(model, dict) else None
    if not isinstance(elements, list):
        return None
    placed = [item for item in elements if isinstance(item, dict)
              and isinstance(item.get('at'), list) and len(item['at']) == 2
              and all(type(n) in (int, float) for n in item['at'])]
    if not placed:
        return None
    return max(placed, key=lambda item: (
        item.get('size', 26) if type(item.get('size', 26)) in (int, float)
        else 26,
        -abs(item['at'][0] - 50) - abs(item['at'][1] - 50)))


def validate_semantic_components(components, narration='', model=None,
                                 required=True, style=None):
    """Validate styleScene.components[] against the beat's narration.

    Returns (normalized_components_or_None, warnings). Raises ValueError
    with the exact fix when: a component entry is malformed; the narration
    names key components that have no drawn, labelled component (only when
    ``required`` — prepared packages are exempt from the demand, never
    from shape checks on components they do carry); a component uses a
    generic symbol kind; or the scene's central model element is only a
    generic symbol while named components go undrawn. A generic central
    symbol next to valid components, and highlight misuse, are warnings.
    """
    warnings = []
    detected = detect_key_components(narration) if required else []
    if (components is None and required and not detected
            and style in TRUE3D_STYLES
            and style != 'lemo:assembly-line-diagram'):
        raise ValueError(
            f'{style} is a true-3D style: the scene must declare '
            'styleScene.components[] with full-3D kinds ('
            + ', '.join(sorted(TECH3D_COMPONENT_KINDS))
            + '); a flat element scene never renders as plates or '
            'generic symbols.')
    if components is None:
        if detected:
            names = ', '.join(item['id'] for item in detected)
            central = _central_element(model)
            symbol = (f' The central element is only a generic '
                      f'"{central.get("kind")}" symbol, which cannot stand '
                      f'in for it.' if central is not None
                      and central.get('kind') in GENERIC_SYMBOL_KINDS else '')
            raise ValueError(
                f'narration names key component(s) {names} but the scene '
                f'has no styleScene.components[] drawing and labelling '
                f'them.{symbol} Add one component per named part: '
                f'{{id, label, kind, x, y, scale, layer, highlight}} '
                f'(see the components contract and mouse example in '
                f'authoring/AUTHORING.md).')
        central = _central_element(model)
        if (required and central is not None
                and central.get('kind') in GENERIC_SYMBOL_KINDS
                and type(central.get('size', 26)) in (int, float)
                and central.get('size', 26) >= 34):
            warnings.append(
                f'central element is only a generic '
                f'"{central.get("kind")}" symbol; draw the real subject or '
                f'label its components in styleScene.components[]')
        return None, warnings
    if not isinstance(components, list) or not 1 <= len(components) <= 16:
        raise ValueError(
            'styleScene.components must be a list of 1-16 components')
    slug = re.compile(r'[a-z][a-z0-9]*(?:-[a-z0-9]+)*\Z')
    normalized, seen_ids = [], set()
    for index, item in enumerate(components, 1):
        where = f'styleScene.components[{index - 1}]'
        if (not isinstance(item, dict)
                or not set(COMPONENT_FIELDS) <= set(item)
                or set(item) - set(COMPONENT_FIELDS)
                - set(OPTIONAL_COMPONENT_FIELDS)):
            raise ValueError(
                f'{where} must have the fields '
                f'{", ".join(COMPONENT_FIELDS)} plus optionally '
                f'{", ".join(OPTIONAL_COMPONENT_FIELDS)}')
        if not isinstance(item['id'], str) or not slug.fullmatch(item['id']):
            raise ValueError(f'{where}.id must be a slug like "scroll-wheel"')
        if item['id'] in seen_ids:
            raise ValueError(f'{where}.id "{item["id"]}" is duplicated')
        seen_ids.add(item['id'])
        if (not isinstance(item['label'], str)
                or not 1 <= len(item['label'].strip()) <= 32):
            raise ValueError(
                f'{where}.label must name the part in 1-32 characters; '
                f'every component is drawn with its label')
        if not isinstance(item['kind'], str) or not slug.fullmatch(item['kind']):
            raise ValueError(f'{where}.kind must be a part-kind slug')
        for axis in ('x', 'y'):
            value = item[axis]
            if (type(value) not in (int, float) or not math.isfinite(value)
                    or not 0 <= value <= 100):
                raise ValueError(
                    f'{where}.{axis} must be a number in 0-100 stage '
                    f'coordinates')
        if (type(item['scale']) not in (int, float)
                or not math.isfinite(item['scale'])
                or not 0.2 <= item['scale'] <= 3.0):
            raise ValueError(f'{where}.scale must be a number in 0.2-3.0')
        if type(item['layer']) is not int or not 0 <= item['layer'] <= 20:
            raise ValueError(f'{where}.layer must be an integer in 0-20')
        if type(item['highlight']) is not bool:
            raise ValueError(f'{where}.highlight must be true or false')
        entry = {field: item[field] for field in COMPONENT_FIELDS}
        if 'cueAt' in item:
            entry['cueAt'] = normalize_cue_at(item['cueAt'], f'{where}.cueAt')
        if 'cueWord' in item:
            if (not isinstance(item['cueWord'], str)
                    or not 1 <= len(item['cueWord'].strip()) <= 48):
                raise ValueError(
                    f'{where}.cueWord must be the narration word/phrase '
                    f'that names the part, in 1-48 characters')
            entry['cueWord'] = item['cueWord'].strip()
        normalized.append(entry)
    for item in normalized:
        if item['kind'] in GENERIC_COMPONENT_KINDS and not any(
                item['kind'] == part['kind'] for part in detected):
            raise ValueError(
                f'component "{item["id"]}" uses generic symbol kind '
                f'"{item["kind"]}"; draw the real part (kind names the '
                f'part, e.g. "scroll-wheel", "optical-sensor")')
    if style in TRUE3D_STYLES:
        for item in normalized:
            if item['kind'] not in TECH3D_COMPONENT_KINDS:
                raise ValueError(
                    f'component "{item["id"]}" kind "{item["kind"]}" has '
                    f'no full-3D builder; {style} renders true WebGL 3D '
                    'and never substitutes a flat plate or generic '
                    'symbol. Use one of: '
                    + ', '.join(sorted(TECH3D_COMPONENT_KINDS)))
        watch = [(WATCH_LAYER_ORDER.index(item['kind']), item)
                 for item in normalized
                 if item['kind'] in WATCH_LAYER_ORDER]
        for (rank_a, a), (rank_b, b) in zip(watch, watch[1:]):
            if rank_a < rank_b and a['layer'] > b['layer']:
                raise ValueError(
                    f'watch anatomy order is wrong: "{a["kind"]}" '
                    f'(layer {a["layer"]}) must sit in front of '
                    f'"{b["kind"]}" (layer {b["layer"]}). Correct stack, '
                    'front to back: crystal -> bezel -> hands -> dial '
                    '-> movement -> gear-train -> escapement -> '
                    'balance-wheel -> mainspring -> case (hands ABOVE '
                    'the dial).')
    missing = [part for part in detected
               if not any(_component_matches(item, part)
                          for item in normalized)]
    if missing:
        names = ', '.join(
            f'{part["id"]} (narration: "{part["matched"]}")'
            for part in missing)
        raise ValueError(
            f'narration names key component(s) with no drawn, labelled '
            f'entry in styleScene.components[]: {names}. Add one '
            f'component per named part; a generic symbol element does '
            f'not count.')
    highlights = sum(item['highlight'] for item in normalized)
    if required and highlights != 1:
        warnings.append(
            f'styleScene.components has {highlights} highlighted '
            f'component(s); highlight exactly the part this beat is about')
    central = _central_element(model)
    if (required and central is not None
            and central.get('kind') in GENERIC_SYMBOL_KINDS
            and type(central.get('size', 26)) in (int, float)
            and central.get('size', 26) >= 34):
        warnings.append(
            f'central model element is only a generic '
            f'"{central.get("kind")}" symbol next to the labelled '
            f'components; make the real object or its parts central')
    return normalized, warnings


# --- Continuous motion: cueAt contract -----------------------------------
#
# Animations used to finish in the first milliseconds/seconds of a beat
# and then freeze. The fix is a timing contract, enforced here and in
# film/QA validation: every reveal/action is cued at cueAt, a normalized
# fraction 0-1 of the beat tied to the narration word/phrase that names
# the thing, cues are spread across the whole beat with the last reveal
# around 85%, and idle/camera/flow motion runs continuously so no scene
# sits static for more than ~1.5 s. The one escape is a declared
# dramaticPause (styleScene.dramaticPause in Fast mode, a SCENES entry's
# dramaticPause in Film mode), used sparingly for an intentional hold.

CUE_CONCENTRATION_LIMIT = 0.20   # all cues <= this = front-loaded freeze
CUE_MIN_FOR_CONCENTRATION = 3    # concentration check needs >= 3 cues
LAST_REVEAL_TARGET = 0.85        # aim: last reveal near 85% of the beat
STATIC_WARN_SECONDS = 1.5        # no static stretch beyond this (QA warn)
STATIC_FAIL_SECONDS = 2.5        # production QA fail beyond this

MOTION_CUE_RULES = [
    'Continuous motion, whole beat: a scene never finishes its '
    'animation in the first second and then freezes. Reveals and '
    'actions are spread across the entire beat; something meaningful '
    'is still happening near the end, and idle motion (breathing, '
    'drift, flow, particles, camera) runs continuously underneath.',
    'cueAt is a normalized fraction of the beat, 0 to 1 (never '
    'seconds): cueAt 0.5 means halfway through the spoken beat. Put '
    'cueAt on every styleScene.components[] entry and every model '
    'elements[] entry that is revealed or acts, tied to the exact '
    'narration word/phrase that names it: the thing appears/acts when '
    'the speaker says its name, not before. Write that word/phrase in '
    'cueWord when it is not obvious from the label.',
    'Spread the cues: with three or more cued parts/elements, cues '
    'all inside the first 20% of the beat are rejected. Aim the last '
    'reveal at about 85% of the beat so the final words still land on '
    'new motion, and leave no static stretch longer than about 1.5 '
    'seconds.',
    'A part/element with no cueAt whose label or kind is named in the '
    'narration is cued automatically at that word\'s position in the '
    'beat, so things show as they are spoken even without an explicit '
    'cue; set cueAt yourself when the action should land on a '
    'different word than the name.',
    'The only intentional hold is a declared dramaticPause: '
    '"dramaticPause": true (or {"at": 0.6, "seconds": 2, "reason": '
    '"..."}) on the styleScene. Declare it sparingly, for a beat that '
    'genuinely holds on one image; it is the escape hatch validation '
    'and QA honour, not a default.',
    'Mouse example: narration "The scroll wheel turns an encoder '
    'while the optical sensor reads the desk, and the battery feeds '
    'the circuit board" cues scroll-wheel ~0.05, encoder ~0.25, '
    'optical-sensor ~0.45, battery ~0.70, circuit-board ~0.85: each '
    'part appears as it is named, the wheel keeps turning and the '
    'sensor keeps scanning between reveals, and nothing is frozen '
    'while the last words are spoken.',
]


def motion_cue_contract():
    """The continuous-motion contract as published in the brief."""
    return {
        'where': 'cueAt/cueWord on styleScene.components[] and on '
                 'styleScene.model.elements[]; dramaticPause on the '
                 'styleScene (Fast) or the SCENES entry (Film)',
        'fields': {
            'cueAt': 'normalized beat fraction 0-1 (never seconds) at '
                     'which the part/element is revealed or acts, '
                     'tied to the narration word that names it',
            'cueWord': 'optional: that narration word/phrase, written '
                       'out (1-48 characters)',
            'dramaticPause': 'optional intentional hold: true or '
                             '{"at": 0-1, "seconds": <=6, "reason": '
                             '"..."}; the only declared static escape',
        },
        'rules': list(MOTION_CUE_RULES),
        'exampleNarration': 'The scroll wheel turns an encoder while '
                            'the optical sensor reads the desk, and '
                            'the battery feeds the circuit board.',
        'exampleCues': [
            {'id': 'scroll-wheel', 'cueAt': 0.05,
             'cueWord': 'scroll wheel'},
            {'id': 'encoder', 'cueAt': 0.25, 'cueWord': 'encoder'},
            {'id': 'optical-sensor', 'cueAt': 0.45,
             'cueWord': 'optical sensor'},
            {'id': 'battery', 'cueAt': 0.70, 'cueWord': 'battery'},
            {'id': 'circuit-board', 'cueAt': 0.85,
             'cueWord': 'circuit board'},
        ],
    }


def normalize_cue_at(value, where='cueAt'):
    """Validate one cueAt: a beat fraction 0-1, never seconds."""
    if type(value) not in (int, float) or not math.isfinite(value):
        raise ValueError(
            f'{where} must be a number: the normalized fraction of the '
            f'beat (0-1) at which the part/element is revealed or acts')
    if not 0 <= value <= 1:
        raise ValueError(
            f'{where} is {value}; cueAt is a fraction of the beat '
            f'between 0 and 1, never seconds. Divide the intended '
            f'moment by the beat length (a reveal halfway through the '
            f'beat is cueAt 0.5, the last reveal about 0.85)')
    return round(float(value), 3)


def validate_dramatic_pause(value, where='dramaticPause'):
    """Normalize a dramaticPause declaration, or None when absent.

    Accepts true, or {"at": 0-1, "seconds": >0 and <=6, "reason": str}
    with any subset of those keys. Anything else is malformed: the
    escape hatch must be explicit to be honoured.
    """
    if value is None or value is False:
        return None
    if value is True:
        return {'declared': True}
    if not isinstance(value, dict) or not value:
        raise ValueError(
            f'{where} must be true or an object like '
            f'{{"at": 0.6, "seconds": 2, "reason": "hold on the '
            f'reveal"}}; it declares the one intentional static hold')
    unknown = set(value) - {'at', 'seconds', 'reason', 'declared'}
    if unknown:
        raise ValueError(
            f'{where} has unknown fields {sorted(unknown)}; use at, '
            f'seconds and reason')
    pause = {'declared': True}
    if 'at' in value:
        pause['at'] = normalize_cue_at(value['at'], f'{where}.at')
    if 'seconds' in value:
        seconds = value['seconds']
        if (type(seconds) not in (int, float)
                or not math.isfinite(seconds) or not 0 < seconds <= 6):
            raise ValueError(
                f'{where}.seconds must be a number in (0, 6]; a longer '
                f'hold is a frozen scene, not a dramatic pause')
        pause['seconds'] = round(float(seconds), 3)
    if 'reason' in value:
        if (not isinstance(value['reason'], str)
                or not 1 <= len(value['reason'].strip()) <= 120):
            raise ValueError(f'{where}.reason must be 1-120 characters')
        pause['reason'] = value['reason'].strip()
    return pause


def _narration_words(narration):
    return _normalize_text(narration).split()


def derive_cue_at(candidates, narration):
    """Cue fraction for the first candidate phrase named in narration.

    candidates: phrases to look for, most specific first (cueWord,
    label, id/kind de-hyphenated, lexicon aliases). Returns the word
    position of the match as a fraction of the beat's words, clamped
    to [0, 0.95] so a part named in the last words still reveals
    before the beat ends, or None when nothing is named.
    """
    words = _narration_words(narration)
    if not words:
        return None
    for candidate in candidates:
        phrase = _normalize_text(candidate).split()
        if not phrase or all(len(word) <= 2 for word in phrase):
            continue
        for start in range(len(words) - len(phrase) + 1):
            window = words[start:start + len(phrase)]
            if all(word == want or word == want + 's'
                   or word == want + 'es'
                   for word, want in zip(window, phrase)):
                return round(min(start / len(words), 0.95), 3)
    return None


def _cue_candidates(item):
    """Phrases that may name this component/element in the narration."""
    candidates = []
    for key in ('cueWord', 'label', 'id', 'kind'):
        value = item.get(key)
        if isinstance(value, str) and value.strip():
            candidates.append(value.replace('-', ' '))
    # Lexicon aliases: a component labelled in Spanish still cues on
    # the English narration word, and vice versa.
    for canonical, (_kind, aliases) in _KEY_COMPONENTS.items():
        probe = {'id': item.get('id', ''), 'label': item.get('label', ''),
                 'kind': item.get('kind', '')}
        if _component_matches(probe, {'id': canonical,
                                       'kind': _kind}):
            candidates.extend(aliases)
            break
    seen, unique = set(), []
    for candidate in candidates:
        key = candidate.casefold()
        if key not in seen:
            seen.add(key)
            unique.append(candidate)
    return unique


def apply_motion_cues(components, model, narration, dramatic_pause=None,
                      enforce=True):
    """Normalize/derive cueAt on components + model elements in place.

    Returns (dramatic_pause_or_None, warnings). Raises ValueError with
    the exact fix when a cueAt is malformed, or (only when ``enforce``
    — authored scenes, not prepared packages) when three or more
    explicitly authored cues all sit in the first 20% of the beat
    with no declared dramaticPause: that is the front-loaded freeze.
    Missing cues are derived from the narration word position when
    the part/element is named; a multi-part scene still missing cues
    after derivation warns (advice, not a blocker: unnamed context
    may legitimately be present from the start). A last cue before
    halfway also warns; the target is a last reveal near 85%.
    """
    pause = validate_dramatic_pause(dramatic_pause)
    items = []
    if isinstance(components, list):
        items.extend(item for item in components if isinstance(item, dict))
    elements = model.get('elements') if isinstance(model, dict) else None
    if isinstance(elements, list):
        items.extend(item for item in elements if isinstance(item, dict))
    explicit, derived, missing = [], [], []
    for item in items:
        name = item.get('id') or item.get('label') or item.get('kind') \
            or 'element'
        if 'cueAt' in item:
            item['cueAt'] = normalize_cue_at(
                item['cueAt'], f'cueAt of "{name}"')
            explicit.append(item['cueAt'])
            continue
        if 'cueWord' in item and (not isinstance(item['cueWord'], str)
                                  or not item['cueWord'].strip()):
            raise ValueError(
                f'cueWord of "{name}" must be the narration '
                f'word/phrase that names it')
        cue = derive_cue_at(_cue_candidates(item), narration)
        if cue is None:
            missing.append(name)
        else:
            item['cueAt'] = cue
            derived.append(cue)
    warnings = []
    if (enforce and pause is None
            and len(explicit) >= CUE_MIN_FOR_CONCENTRATION
            and all(cue <= CUE_CONCENTRATION_LIMIT for cue in explicit)):
        raise ValueError(
            f'all {len(explicit)} authored cueAt values sit in the '
            f'first {int(CUE_CONCENTRATION_LIMIT * 100)}% of the beat '
            f'({", ".join(str(cue) for cue in sorted(explicit))}), so '
            f'everything is revealed at once and the rest of the beat '
            f'freezes. Spread the cues across the whole beat, each '
            f'tied to the narration word that names its part/element, '
            f'with the last reveal near cueAt {LAST_REVEAL_TARGET}; '
            f'fix the cues in this same project and validate again. '
            f'Declare "dramaticPause": true on the styleScene only '
            f'for a genuinely intentional hold.')
    cues = explicit + derived
    if enforce and pause is None and len(items) >= 3 and missing:
        warnings.append(
            f'{len(missing)} of {len(items)} parts/elements have no '
            f'cueAt and are not named in the narration '
            f'({", ".join(str(name) for name in missing[:6])}); give '
            f'each a cueAt spread across the beat so reveals land as '
            f'the narration reaches them, not all at the start')
    if (enforce and pause is None and len(cues) >= 3
            and max(cues) < 0.5):
        warnings.append(
            f'last cueAt is {max(cues)}, before halfway through the '
            f'beat; spread reveals/actions so the last lands near '
            f'cueAt {LAST_REVEAL_TARGET} and the closing words still '
            f'get new motion')
    return pause, warnings



_ELEMENT_GUIDE = (
    'Compose the beat from 1-8 authored elements. Each element has a kind '
    f'({", ".join(sorted(ELEMENT_KINDS))}), at [x, y] in 0-100 stage '
    'coordinates, size 10-55 (percent of the stage), a tone from the palette, '
    'an optional short label, and a cueAt (0-1 of the beat, tied to '
    'the narration word that names it; see the continuous-motion '
    'contract). Choose elements that literally show the '
    'subject, place the hero element large and central, support it with '
    'smaller context elements, and keep labels to one or two words. '
    'Write a note of at most 70 characters that adds one fact, not a repeat '
    'of the title. Elements are context, never a substitute for a named '
    'part: when the narration names a real component of an object, add it '
    'to styleScene.components[] as a drawn, labelled part '
    '({id, label, kind, x, y, scale, layer, highlight}; contract and '
    'mouse example in the brief) — a generic gear/bolt/circle element '
    'labelled with the part name fails validation.'
)


def _contract(tones, direction, example, variants=(), extras=None):
    return {
        'tones': tones,
        'variants': variants,
        'extras': extras or {},
        'direction': [direction, _ELEMENT_GUIDE],
        'example': example,
    }


STYLE_CONTRACTS = {
    'lemo:news-package': _contract(
        ('main', 'accent', 'soft'),
        'Direct a broadcast news graphic: the elements are the evidence inside '
        'the framed panel. Give a one-word kicker (LIVE, UPDATE, EXPLAINER) '
        'and a ticker line with the key fact. Never invent a broadcaster, '
        'logo, statistic or quote; the ticker restates only script facts.',
        {'kicker': 'EXPLAINER', 'ticker': 'The key fact from the script',
         'note': 'What the graphic proves',
         'elements': [
             {'kind': 'chart', 'at': [34, 52], 'size': 42, 'tone': 'accent', 'label': 'The trend'},
             {'kind': 'building', 'at': [72, 48], 'size': 34, 'tone': 'soft', 'label': 'The city'},
         ]},
        extras={'kicker': 'text:14', 'ticker': 'text:90'},
    ),
    'lemo:risograph': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Print the beat in two or three translucent spot inks on warm paper: '
        'one small figure or object in a large field, generous empty paper, '
        'silhouettes over detail. Tones are fluorescent pink (main), teal '
        '(accent), yellow (soft) and blue (deep); overprints make new colours.',
        {'note': 'A small figure in a large printed field',
         'elements': [
             {'kind': 'person', 'at': [38, 62], 'size': 30, 'tone': 'deep', 'label': 'The walker'},
             {'kind': 'tree', 'at': [66, 55], 'size': 38, 'tone': 'accent'},
             {'kind': 'bird', 'at': [58, 26], 'size': 16, 'tone': 'main'},
         ]},
    ),
    'lemo:halftone-dossier': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Present the beat as one exhibit in a retro case file: bold silhouettes '
        'inside the exhibit frame, a short case label and a rubber-stamp word '
        'that lands the verdict (EXHIBIT A, VERIFIED, OPEN CASE). Do not '
        'invent evidence; the stamp judges only what the script establishes.',
        {'caseLabel': 'CASE 07', 'stamp': 'EXHIBIT A',
         'note': 'What this exhibit establishes',
         'elements': [
             {'kind': 'magnifier', 'at': [36, 50], 'size': 40, 'tone': 'accent', 'label': 'The clue'},
             {'kind': 'document', 'at': [70, 52], 'size': 34, 'tone': 'soft', 'label': 'The record'},
         ]},
        extras={'caseLabel': 'text:16', 'stamp': 'text:18'},
    ),
    'lemo:pixel-rpg': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Stage the beat as a 16-bit RPG field scene: hero and companions as '
        'sprites on the tiled ground, a dialog line of at most 90 characters '
        'in the text box, a hero name and an HP value that reflects the '
        'story stakes. No existing game names, characters or UI text.'
        ' NARRATION FIDELITY: the hero is the subject THIS beat names '
        '(size 46-58, highlight true, cueAt<=.08), in its real place: '
        'moon/sun/planet in the sky, wave/boat in the water foreground, '
        'never clamped onto the ground or a generic city; support pieces '
        'smaller (size<=30) behind it, each on its narration cue. The '
        'example shows SHAPE ONLY: never copy its elements unless the '
        'narration names them. Declare shot {type, angle, movement, '
        'subject} and vary it per beat (wide/high, medium, close-up/low, '
        'reverse, travelling): the renderer reframes from it.',
        {'hero': 'HERO', 'hp': 82, 'dialog': 'The road ahead is longer than the map promised.',
         'note': 'A new area opens',
         'elements': [
             {'kind': 'person', 'at': [30, 58], 'size': 30, 'tone': 'main', 'label': 'Hero'},
             {'kind': 'house', 'at': [68, 50], 'size': 36, 'tone': 'soft', 'label': 'The village'},
             {'kind': 'tree', 'at': [86, 56], 'size': 26, 'tone': 'accent'},
         ]},
        extras={'hero': 'text:14', 'hp': 'number:0:100', 'dialog': 'text:110'},
    ),
    'lemo:game-show': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Choreograph a rhythm round: mascot elements bounce on the beat at '
        'left, note lanes fall at right. Give a judgement word (PERFECT!, '
        'GREAT!, CLEAR!) earned by the beat, and optionally notes: four '
        'lanes, each a list of beat numbers 0-7 when notes hit the line.'
        ' NARRATION FIDELITY: the hero is the subject THIS beat names '
        '(size 46-58, highlight true, cueAt<=.08), in its real place: '
        'moon/sun/planet in the sky, wave/boat in the water foreground, '
        'never clamped onto the ground or a generic city; support pieces '
        'smaller (size<=30) behind it, each on its narration cue. The '
        'example shows SHAPE ONLY: never copy its elements unless the '
        'narration names them. Declare shot {type, angle, movement, '
        'subject} and vary it per beat (wide/high, medium, close-up/low, '
        'reverse, travelling): the renderer reframes from it.',
        {'judgement': 'PERFECT!', 'note': 'The round is won on the beat',
         'elements': [
             {'kind': 'person', 'at': [30, 55], 'size': 38, 'tone': 'main', 'label': 'Player one'},
             {'kind': 'music', 'at': [58, 38], 'size': 26, 'tone': 'accent'},
             {'kind': 'star', 'at': [52, 68], 'size': 22, 'tone': 'soft'},
         ]},
        extras={'judgement': 'text:16', 'notes': 'notes'},
    ),
    'lemo:double-exposure': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Choose one silhouette kind (bird, person, fish, tree, mountain, '
        'boat) that becomes a dark window; the elements are the place held '
        'inside it — the landscape that subject carries. Monochrome inside, '
        'warm lamps are the only colour. Elements should read as a place: '
        'horizon pieces low, sky pieces high.',
        {'silhouette': 'bird', 'note': 'The place it carries with it',
         'elements': [
             {'kind': 'mountain', 'at': [32, 66], 'size': 44, 'tone': 'deep'},
             {'kind': 'tree', 'at': [68, 62], 'size': 30, 'tone': 'main'},
             {'kind': 'house', 'at': [52, 72], 'size': 24, 'tone': 'soft', 'label': 'Home'},
         ]},
        extras={'silhouette': 'kind'},
    ),
    'lemo:dark-keynote': _contract(
        ('main', 'accent', 'soft'),
        'Direct a product-keynote beat: one giant stat taken verbatim from '
        'the script (never invented), a short stat label, and 2-4 minimal '
        'UI cards. Most cards stay white; exactly one may use the accent. '
        'Omit stat when the script has no honest number.',
        {'stat': '3x', 'statLabel': 'faster than the previous model',
         'note': 'One number carries the beat',
         'elements': [
             {'kind': 'bolt', 'at': [25, 50], 'size': 30, 'tone': 'accent', 'label': 'Speed'},
             {'kind': 'shield', 'at': [50, 50], 'size': 30, 'tone': 'main', 'label': 'Private'},
             {'kind': 'clock', 'at': [75, 50], 'size': 30, 'tone': 'main', 'label': 'All day'},
         ]},
        extras={'stat': 'text:12', 'statLabel': 'text:48', 'accentColor': 'color'},
    ),
    'lemo:lowpoly-island': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Build a tiny faceted island world: pieces land on the island top '
        'with a bounce. Keep 2-6 pieces, spread across the diamond, taller '
        'pieces toward the back (smaller y). Variant day or dusk.'
        ' NARRATION FIDELITY: the hero is the subject THIS beat names '
        '(size 46-58, highlight true, cueAt<=.08), in its real place: '
        'moon/sun/planet in the sky, wave/boat in the water foreground, '
        'never clamped onto the ground or a generic city; support pieces '
        'smaller (size<=30) behind it, each on its narration cue. The '
        'example shows SHAPE ONLY: never copy its elements unless the '
        'narration names them. Declare shot {type, angle, movement, '
        'subject} and vary it per beat (wide/high, medium, close-up/low, '
        'reverse, travelling): the renderer reframes from it.',
        {'variant': 'day', 'note': 'A tiny world, built piece by piece',
         'elements': [
             {'kind': 'house', 'at': [42, 44], 'size': 34, 'tone': 'main', 'label': 'The house'},
             {'kind': 'tree', 'at': [66, 38], 'size': 30, 'tone': 'accent'},
             {'kind': 'boat', 'at': [78, 72], 'size': 24, 'tone': 'soft', 'label': 'The ferry'},
         ]},
        variants=('day', 'dusk'),
    ),
    'lemo:briefing-board': _contract(
        ('main', 'accent', 'soft'),
        'Pin the beat to an engineering whiteboard as 2-4 photo cards in '
        'reading order; marker arrows connect fact to fact. Each card shows '
        'one real thing with a short handwritten label. Tones are marker '
        'red (main), blue (accent) and green (soft).',
        {'note': 'Fact to fact, left to right',
         'elements': [
             {'kind': 'gear', 'at': [25, 50], 'size': 32, 'tone': 'accent', 'label': 'The part'},
             {'kind': 'chart', 'at': [50, 50], 'size': 32, 'tone': 'main', 'label': 'The load'},
             {'kind': 'check', 'at': [75, 50], 'size': 32, 'tone': 'soft', 'label': 'Verified'},
         ]},
    ),
    'lemo:archive-lighttable': _contract(
        ('main', 'accent', 'soft'),
        'Lay the beat out as archive frames on a light table: 2-4 objects '
        'as slides and negatives, a catalogue prefix, and one short reading '
        'the loupe pins to the middle frame (a date, number or line from '
        'the script — never invented).',
        {'catalog': 'ARC', 'reading': 'No. 114 — dated 1962',
         'note': 'The object under the loupe',
         'elements': [
             {'kind': 'document', 'at': [25, 50], 'size': 32, 'tone': 'main', 'label': 'The letter'},
             {'kind': 'camera', 'at': [50, 50], 'size': 32, 'tone': 'accent', 'label': 'The negative'},
             {'kind': 'key', 'at': [75, 50], 'size': 32, 'tone': 'soft', 'label': 'The key'},
         ]},
        extras={'catalog': 'text:10', 'reading': 'text:40'},
    ),
    'lemo:transit-map': _contract(
        ('main', 'accent', 'soft', 'deep', 'ink'),
        'Draw the beat as a metro schematic: 1-3 lines, each with octilinear '
        'points (segments horizontal, vertical or 45 degrees, coordinates '
        '0-100), a bullet character, a line label, and stations on the line '
        'points with short names. Shared station coordinates become '
        'interchanges. This is a schematic of the script\'s journey or '
        'system, labeled not to scale; do not copy a real network.',
        {'note': 'Schematic — not to scale',
         'elements': [],
         'lines': [
             {'tone': 'main', 'bullet': '1', 'label': 'Harbor line',
              'points': [[8, 78], [34, 78], [52, 60], [52, 30], [78, 30]],
              'stations': [{'at': [8, 78], 'label': 'Harbor'}, {'at': [34, 78], 'label': 'Market'},
                           {'at': [52, 60], 'label': 'Central'}, {'at': [78, 30], 'label': 'Airport'}]},
             {'tone': 'accent', 'bullet': '2', 'label': 'Hill line',
              'points': [[16, 22], [52, 22], [52, 60], [76, 84]],
              'stations': [{'at': [16, 22], 'label': 'Hill'}, {'at': [52, 60], 'label': 'Central'},
                           {'at': [76, 84], 'label': 'Depot'}]},
         ]},
        extras={'lines': 'lines'},
    ),
}


# --- Remaining catalog, category by category -------------------------------
STYLE_CONTRACTS.update({
    'lemo:newsreel': _contract(
        ('main', 'accent', 'soft'),
        'Stage a 1920s newsreel frame: monochrome scene inside a rounded '
        'vignette with sprocket holes, scratches and a period intertitle '
        'card. Elements are the reported event; keep them bold silhouettes.',
        {'intertitle': 'THE CITY CELEBRATES', 'note': 'As reported that morning',
         'elements': [
             {'kind': 'crowd', 'at': [36, 58], 'size': 40, 'tone': 'main', 'label': 'The crowd'},
             {'kind': 'building', 'at': [72, 48], 'size': 38, 'tone': 'accent'},
             {'kind': 'flag', 'at': [56, 30], 'size': 24, 'tone': 'soft'}]},
        extras={'intertitle': 'text:36'}),
    'lemo:countdown': _contract(
        ('main', 'accent', 'soft'),
        'Direct a live countdown split-screen: a huge counting number, the '
        'event elements in the main window and a status strip. Give the '
        'starting count and a unit label; never invent a real deadline.',
        {'count': 10, 'unit': 'seconds to launch', 'note': 'Everything waits for zero',
         'elements': [
             {'kind': 'rocket', 'at': [38, 52], 'size': 42, 'tone': 'main', 'label': 'The rocket'},
             {'kind': 'crowd', 'at': [74, 62], 'size': 30, 'tone': 'accent', 'label': 'Mission control'}]},
        extras={'count': 'number:1:999', 'unit': 'text:32'}),
    'lemo:city-symphony': _contract(
        ('main', 'accent', 'soft'),
        'Compose a city symphony montage: layered skyline, traffic and '
        'crowds in rhythmic monochrome bands that pan at different speeds. '
        'Elements are city motifs repeated like musical phrases.',
        {'note': 'The city keeps its own tempo',
         'elements': [
             {'kind': 'building', 'at': [24, 46], 'size': 40, 'tone': 'main'},
             {'kind': 'train', 'at': [58, 66], 'size': 36, 'tone': 'accent', 'label': 'The morning train'},
             {'kind': 'crowd', 'at': [82, 58], 'size': 28, 'tone': 'soft'}]}),
    'lemo:visual-investigation': _contract(
        ('main', 'accent', 'soft'),
        'Build an evidence wall: pinned frames, red string connecting the '
        'elements, one highlighted reading. Elements are exhibits; the '
        'reading quotes only what the script establishes.',
        {'reading': 'Exhibit 3 — the timestamp', 'note': 'Follow the string',
         'elements': [
             {'kind': 'camera', 'at': [26, 42], 'size': 32, 'tone': 'main', 'label': 'Exhibit 1'},
             {'kind': 'document', 'at': [54, 60], 'size': 32, 'tone': 'accent', 'label': 'Exhibit 2'},
             {'kind': 'clock', 'at': [80, 40], 'size': 30, 'tone': 'soft', 'label': 'Exhibit 3'}]},
        extras={'reading': 'text:44'}),
    'lemo:kino-montage': _contract(
        ('main', 'accent', 'soft'),
        'Cut a constructivist montage poster: diagonal red/black geometry, '
        'huge rotated type, elements as bold photomontage silhouettes on '
        'the diagonal. One slogan word maximum.',
        {'slogan': 'FORWARD', 'note': 'Montage is an argument',
         'elements': [
             {'kind': 'factory', 'at': [34, 58], 'size': 42, 'tone': 'main', 'label': 'The works'},
             {'kind': 'person', 'at': [68, 44], 'size': 36, 'tone': 'accent', 'label': 'The worker'},
             {'kind': 'gear', 'at': [84, 70], 'size': 26, 'tone': 'soft'}]},
        extras={'slogan': 'text:16'}),
    'lemo:telestrator': _contract(
        ('main', 'accent', 'soft'),
        'Freeze a play and draw over it: field markings, player markers and '
        'a telestrator arrow showing the move. Elements are players/objects '
        'on the field; the arrow label names the play, honestly illustrative.',
        {'play': 'The overlap run', 'note': 'Watch the far side open up',
         'elements': [
             {'kind': 'person', 'at': [30, 58], 'size': 30, 'tone': 'main', 'label': 'Winger'},
             {'kind': 'circle', 'at': [52, 66], 'size': 16, 'tone': 'accent', 'label': 'Ball'},
             {'kind': 'person', 'at': [76, 44], 'size': 30, 'tone': 'soft', 'label': 'Fullback'}]},
        extras={'play': 'text:36'}),
    'lemo:crayon-book': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Draw a crayon picture-book page: waxy scribble fills, wobbly '
        'outlines, elements colored like a child pressed hard. Big simple '
        'shapes, lots of white paper.',
        {'note': 'Colored in with the good crayons',
         'elements': [
             {'kind': 'house', 'at': [36, 54], 'size': 42, 'tone': 'main', 'label': 'Our house'},
             {'kind': 'sun', 'at': [80, 26], 'size': 26, 'tone': 'soft'},
             {'kind': 'tree', 'at': [70, 60], 'size': 32, 'tone': 'accent'}]}),
    'lemo:impasto': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Paint with thick impasto strokes: elements built from directional '
        'palette-knife dabs, visible ridges, a swirling sky. Keep silhouettes '
        'recognizable under the paint.',
        {'note': 'Paint thick enough to cast shadows',
         'elements': [
             {'kind': 'mountain', 'at': [38, 58], 'size': 46, 'tone': 'deep', 'label': 'The ridge'},
             {'kind': 'sun', 'at': [76, 30], 'size': 28, 'tone': 'soft'},
             {'kind': 'tree', 'at': [72, 66], 'size': 30, 'tone': 'accent'}]}),
    'lemo:colored-pencil': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Render a colored-pencil science illustration: fine hatching, '
        'labelled parts with leader lines, plate number. Elements are the '
        'specimen and its parts; labels name real parts from the script.',
        {'plate': 'Plate IV', 'note': 'Drawn from the specimen',
         'elements': [
             {'kind': 'bird', 'at': [44, 50], 'size': 46, 'tone': 'accent', 'label': 'Wing'},
             {'kind': 'leaf', 'at': [76, 66], 'size': 26, 'tone': 'soft', 'label': 'Habitat'},
             {'kind': 'eye', 'at': [70, 30], 'size': 20, 'tone': 'main', 'label': 'Eye'}]},
        extras={'plate': 'text:16'}),
    'lemo:sketchnote': _contract(
        ('main', 'accent', 'soft'),
        'Take visual notes live: hand-drawn frames, banners, arrows and '
        'doodled elements appearing in speaking order on notebook paper.',
        {'note': 'Notes you can read at a glance',
         'elements': [
             {'kind': 'bulb', 'at': [28, 44], 'size': 34, 'tone': 'accent', 'label': 'The idea'},
             {'kind': 'arrow', 'at': [54, 52], 'size': 26, 'tone': 'main'},
             {'kind': 'target', 'at': [78, 46], 'size': 34, 'tone': 'soft', 'label': 'The goal'}]}),
    'lemo:stick-explainer': _contract(
        ('main', 'accent', 'soft'),
        'Explain with stick figures on a plain stage: elements are props, '
        'the hero stick figure acts the beat out. Keep it minimal and funny '
        'through timing, not decoration.',
        {'note': 'One stick figure, one problem',
         'elements': [
             {'kind': 'person', 'at': [34, 56], 'size': 40, 'tone': 'main', 'label': 'You'},
             {'kind': 'gear', 'at': [66, 48], 'size': 34, 'tone': 'accent', 'label': 'The machine'},
             {'kind': 'question', 'at': [82, 28], 'size': 20, 'tone': 'soft'}]}),
    'lemo:ipad-sketch': _contract(
        ('main', 'accent', 'soft'),
        'Sketch on a tablet canvas: clean vector strokes, layer panel and '
        'toolbar chrome, elements drawn stroke by stroke with undo ghosts.',
        {'note': 'Drawn, undone, drawn better',
         'elements': [
             {'kind': 'rocket', 'at': [42, 52], 'size': 42, 'tone': 'main', 'label': 'Draft one'},
             {'kind': 'star', 'at': [74, 32], 'size': 22, 'tone': 'accent'},
             {'kind': 'moon', 'at': [82, 62], 'size': 24, 'tone': 'soft'}]}),
    'lemo:marker-paper': _contract(
        ('main', 'accent', 'soft'),
        'Draw with fat markers on paper: saturated strokes with marker '
        'texture, elements outlined thick and filled flat, squeak-fast '
        'reveals in speaking order.',
        {'note': 'Fat markers, fast ideas',
         'elements': [
             {'kind': 'car', 'at': [40, 56], 'size': 44, 'tone': 'main', 'label': 'The car'},
             {'kind': 'bolt', 'at': [74, 36], 'size': 28, 'tone': 'accent', 'label': 'Electric'},
             {'kind': 'leaf', 'at': [82, 66], 'size': 24, 'tone': 'soft'}]}),
    'lemo:ukiyoe': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Compose a woodblock print: flat color planes, key-block outlines, '
        'a great wave or mountain, cartouche title block and seal. Elements '
        'are landscape motifs in layered bands.',
        {'note': 'Printed in layers of color',
         'elements': [
             {'kind': 'wave', 'at': [36, 62], 'size': 48, 'tone': 'accent', 'label': 'The wave'},
             {'kind': 'mountain', 'at': [74, 52], 'size': 36, 'tone': 'deep', 'label': 'The mountain'},
             {'kind': 'boat', 'at': [60, 74], 'size': 26, 'tone': 'main'}]}),
    'lemo:papercut-red': _contract(
        ('main', 'accent', 'soft'),
        'Cut a red paper-cut: one red sheet, elements as symmetrical '
        'silhouette cutouts with punched detail, festive negative space.',
        {'note': 'Cut from a single sheet',
         'elements': [
             {'kind': 'fish', 'at': [38, 52], 'size': 44, 'tone': 'main', 'label': 'Abundance'},
             {'kind': 'flower', 'at': [72, 40], 'size': 30, 'tone': 'accent'},
             {'kind': 'bird', 'at': [76, 68], 'size': 28, 'tone': 'soft'}]}),
    'lemo:paper-lantern': _contract(
        ('main', 'accent', 'soft'),
        'Build a paper-cut lightbox: layered silhouettes backlit warm, '
        'elements in depth planes from dark foreground to glowing back.',
        {'note': 'Layers of paper, one light',
         'elements': [
             {'kind': 'tree', 'at': [26, 56], 'size': 44, 'tone': 'main'},
             {'kind': 'house', 'at': [56, 62], 'size': 36, 'tone': 'accent', 'label': 'The cottage'},
             {'kind': 'moon', 'at': [80, 30], 'size': 26, 'tone': 'soft'}]}),
    'lemo:stained-glass': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Lead a stained-glass window: elements as jewel panes inside a '
        'pointed arch, black lead lines, light glowing through color.',
        {'note': 'Light, divided into color',
         'elements': [
             {'kind': 'sun', 'at': [50, 34], 'size': 34, 'tone': 'soft', 'label': 'The light'},
             {'kind': 'bird', 'at': [34, 62], 'size': 30, 'tone': 'accent'},
             {'kind': 'leaf', 'at': [68, 64], 'size': 28, 'tone': 'main'}]}),
    'lemo:gilded-illumination': _contract(
        ('main', 'accent', 'soft'),
        'Illuminate a manuscript page: gold-leaf initial, vine borders, '
        'elements in miniature panels on parchment. One dropped capital '
        'carries the beat.',
        {'initial': 'A', 'note': 'Gold leaf and patience',
         'elements': [
             {'kind': 'castle', 'at': [58, 52], 'size': 40, 'tone': 'main', 'label': 'The castle'},
             {'kind': 'bird', 'at': [82, 32], 'size': 22, 'tone': 'accent'},
             {'kind': 'leaf', 'at': [30, 74], 'size': 24, 'tone': 'soft'}]},
        extras={'initial': 'text:2'}),
})


STYLE_CONTRACTS.update({
    'lemo:woodcut': _contract(
        ('main', 'accent', 'soft'),
        'Carve a woodcut: black ink, white gouge lines, elements as bold '
        'carved silhouettes with hatch shading on warm paper.',
        {'note': 'Cut away everything that is not the story',
         'elements': [
             {'kind': 'wave', 'at': [38, 62], 'size': 48, 'tone': 'main', 'label': 'The sea'},
             {'kind': 'boat', 'at': [68, 44], 'size': 34, 'tone': 'accent', 'label': 'The boat'},
             {'kind': 'sun', 'at': [84, 24], 'size': 22, 'tone': 'soft'}]}),
    'lemo:engraving': _contract(
        ('main', 'accent', 'soft'),
        'Engrave a copperplate: fine cross-hatching builds tone, elements '
        'as etched linework inside a plate mark with a caption line.',
        {'caption': 'Engraved from the original drawing', 'note': 'Tone from a thousand lines',
         'elements': [
             {'kind': 'castle', 'at': [42, 52], 'size': 44, 'tone': 'main', 'label': 'The keep'},
             {'kind': 'tree', 'at': [74, 60], 'size': 32, 'tone': 'accent'},
             {'kind': 'bird', 'at': [78, 28], 'size': 22, 'tone': 'soft'}]},
        extras={'caption': 'text:48'}),
    'lemo:silkscreen-poster': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Print a silkscreen travel poster: flat color shapes, limited '
        'palette, bold destination type, elements as poster landmarks.',
        {'destination': 'VISIT THE COAST', 'note': 'Three inks, one destination',
         'elements': [
             {'kind': 'mountain', 'at': [36, 56], 'size': 46, 'tone': 'deep', 'label': 'The peaks'},
             {'kind': 'sun', 'at': [76, 30], 'size': 28, 'tone': 'soft'},
             {'kind': 'boat', 'at': [70, 72], 'size': 28, 'tone': 'main'}]},
        extras={'destination': 'text:30'}),
    'lemo:printed-long-take': _contract(
        ('main', 'accent', 'soft'),
        'Scratch a long take on black board: white scratched lines reveal '
        'elements as the camera drifts, chalk dust and redrawn contours.',
        {'note': 'One take, scratched in white',
         'elements': [
             {'kind': 'person', 'at': [34, 56], 'size': 40, 'tone': 'main', 'label': 'The walker'},
             {'kind': 'building', 'at': [68, 48], 'size': 38, 'tone': 'accent'},
             {'kind': 'moon', 'at': [84, 26], 'size': 22, 'tone': 'soft'}]}),
    'lemo:pop-art': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Pop the beat: Ben-Day dots, thick outlines, flat saturated color, '
        'a speech burst with one exclamation. Elements as comic icons.',
        {'burst': 'WOW!', 'note': 'Louder than life, on purpose',
         'elements': [
             {'kind': 'car', 'at': [40, 58], 'size': 46, 'tone': 'main', 'label': 'The car'},
             {'kind': 'star', 'at': [74, 36], 'size': 28, 'tone': 'soft'},
             {'kind': 'bolt', 'at': [82, 66], 'size': 24, 'tone': 'accent'}]},
        extras={'burst': 'text:14'}),
    'lemo:vintage-collage': _contract(
        ('main', 'accent', 'soft'),
        'Collage vintage engravings: torn paper edges, sepia elements at '
        'odd scales pasted over a faded map, tape and stamps.',
        {'note': 'Old pictures, new argument',
         'elements': [
             {'kind': 'plane', 'at': [38, 42], 'size': 42, 'tone': 'main', 'label': 'The flight'},
             {'kind': 'building', 'at': [72, 62], 'size': 36, 'tone': 'accent'},
             {'kind': 'sun', 'at': [82, 28], 'size': 22, 'tone': 'soft'}]}),
    'lemo:spy-titles': _contract(
        ('main', 'accent', 'soft'),
        'Open a 60s spy title sequence: bold geometric shapes, silhouetted '
        'elements sliding through split screens, huge condensed type.',
        {'note': 'Titles with a license to thrill',
         'elements': [
             {'kind': 'person', 'at': [34, 56], 'size': 42, 'tone': 'main', 'label': 'The agent'},
             {'kind': 'key', 'at': [68, 42], 'size': 32, 'tone': 'accent', 'label': 'The key'},
             {'kind': 'eye', 'at': [80, 68], 'size': 26, 'tone': 'soft'}]}),
    'lemo:art-deco': _contract(
        ('main', 'accent', 'soft'),
        'Build an art-deco facade: gold sunburst, stepped geometry, '
        'symmetrical elements in a black-and-gold frame.',
        {'note': 'Geometry in evening dress',
         'elements': [
             {'kind': 'building', 'at': [50, 54], 'size': 44, 'tone': 'main', 'label': 'The tower'},
             {'kind': 'sun', 'at': [50, 24], 'size': 26, 'tone': 'soft'},
             {'kind': 'star', 'at': [24, 66], 'size': 20, 'tone': 'accent'},
             {'kind': 'star', 'at': [76, 66], 'size': 20, 'tone': 'accent'}]}),
    'lemo:flat-space-explainer': _contract(
        ('main', 'accent', 'soft'),
        'Zoom through scale: elements nested from huge to tiny with a '
        'scale label, flat vector space, one continuous push-in.',
        {'scaleLabel': 'x1000 smaller', 'note': 'Same world, new scale',
         'elements': [
             {'kind': 'atom', 'at': [50, 52], 'size': 48, 'tone': 'accent', 'label': 'The atom'},
             {'kind': 'circle', 'at': [50, 52], 'size': 18, 'tone': 'main'},
             {'kind': 'star', 'at': [80, 28], 'size': 20, 'tone': 'soft'}]},
        extras={'scaleLabel': 'text:28'}),
    'lemo:silhouette-rhythm': _contract(
        ('main', 'accent', 'soft'),
        'Dance silhouettes against flat color fields: elements as black '
        'shapes stepping, jumping and freezing on the beat.',
        {'note': 'Shapes that hear the music',
         'elements': [
             {'kind': 'person', 'at': [30, 56], 'size': 40, 'tone': 'main', 'label': 'Dancer one'},
             {'kind': 'person', 'at': [56, 50], 'size': 36, 'tone': 'accent', 'label': 'Dancer two'},
             {'kind': 'music', 'at': [80, 36], 'size': 26, 'tone': 'soft'}]}),
    'lemo:iso-infographic': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Build an isometric infographic: elements on an iso grid with '
        'callout labels and leader lines, clean vector shading.',
        {'note': 'Everything at thirty degrees',
         'elements': [
             {'kind': 'factory', 'at': [36, 56], 'size': 42, 'tone': 'accent', 'label': 'The plant'},
             {'kind': 'chart', 'at': [72, 44], 'size': 34, 'tone': 'main', 'label': 'Output'},
             {'kind': 'truck', 'at': [74, 72], 'size': 26, 'tone': 'soft'}]}),
    'lemo:teardown': _contract(
        ('main', 'accent', 'soft'),
        'Explode a teardown: the subject separates into floating layers '
        'along one axis. The layers are the real parts in '
        'styleScene.components[], ordered top to bottom, each drawn and '
        'labelled with its part name; model elements are only the plate '
        'and context. Every part the narration names (for a mouse: shell, '
        'buttons, scroll wheel, switches, encoder, circuit board, optical '
        'sensor, battery, receiver — see the brief example) appears as a '
        'component; never substitute a gear, bolt or screen symbol for a '
        'named part, and never invent internal parts the script does not '
        'name. Layers render as TRUE WebGL 3D (vendored Three.js): '
        'volumetric geometry with real thickness, PBR materials, '
        'light and shadows, perspective camera, separating along one '
        'real axis with leader labels; never flat plates, never '
        'software-2.5D. Component kinds must have a full-3D builder '
        '(see TECH3D_COMPONENT_KINDS); unknown kinds bounce. Give '
        'each component a short note (its spec), layer 0 = frontmost. '
        'A watch reads crystal, bezel, hands, dial, movement, case — '
        'hands ABOVE the dial, crown at 3, strap on the case.',
        {'note': 'Taken apart, in order',
         'elements': [
             {'kind': 'document', 'at': [50, 50], 'size': 52, 'tone': 'main',
              'label': 'Exploded view'}]}),
    'lemo:hardcore-info': _contract(
        ('main', 'accent', 'soft'),
        'Cut away a line-art machine: dense technical linework, section '
        'hatching, dimension callouts. The cutaway systems the narration '
        'names are real parts in styleScene.components[], each drawn and '
        'labelled; model elements are the subject silhouette and context, '
        'never a generic gear/arrow symbol standing in for a named system. '
        'This is the paper line-art section (hatched cut faces, A-A '
        'section line, one accent route), NOT the dark PBR exploded '
        'teardown: the assembled subject is cut in section and its '
        'layers open along the A-A axis staying registered to the '
        'section plane, ink-traced on warm paper with index/name/spec '
        'labels; never floating plates on a dark studio sweep. The '
        'geometry is the same TRUE WebGL 3D as teardown (Three.js '
        'solids), rendered as ink line-art over paper materials with '
        'edge lines and section hatching — line-art medium, real 3D '
        'anatomy. Component kinds must have a full-3D builder; '
        'unknown kinds bounce. Layer 0 = frontmost part, note = spec. '
        'A watch reads crystal, bezel, hands, dial, movement, case.',
        {'note': 'Every line earns its place',
         'elements': [
             {'kind': 'plane', 'at': [44, 52], 'size': 48, 'tone': 'main', 'label': 'Airframe'}]}),
    'lemo:precise-mechanism': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Animate a color-coded mechanism: gears mesh and turn at true '
        'ratios, each system its own color, motion is the explanation.',
        {'note': 'Color tells you what moves what',
         'elements': [
             {'kind': 'gear', 'at': [36, 52], 'size': 42, 'tone': 'main', 'label': 'Driver'},
             {'kind': 'gear', 'at': [64, 40], 'size': 30, 'tone': 'accent', 'label': 'Idler'},
             {'kind': 'gear', 'at': [76, 68], 'size': 34, 'tone': 'soft', 'label': 'Output'}]}),
    'lemo:pen-plotter': _contract(
        ('main', 'accent', 'soft'),
        'Plot with a pen machine: one ink line draws elements stroke by '
        'stroke on graph paper, pen lifts visible, registration marks.',
        {'note': 'Drawn by a machine that loves lines',
         'elements': [
             {'kind': 'house', 'at': [40, 56], 'size': 42, 'tone': 'main', 'label': 'The house'},
             {'kind': 'tree', 'at': [72, 58], 'size': 32, 'tone': 'accent'},
             {'kind': 'sun', 'at': [82, 28], 'size': 22, 'tone': 'soft'}]}),
    'lemo:assembly-line-diagram': _contract(
        ('main', 'accent', 'soft'),
        'Run an assembly line in TRUE WebGL 3D (vendored Three.js): '
        'perspective conveyor with turning rollers, stations in '
        'sequence, the product gaining a part at each stop. Elements '
        'are stations left to right; each station is a volumetric '
        'machine (kind/label picks press, robot-arm assembly, '
        'scanner, packer), a worker and colour-coded pipes overhead, '
        'with station plaques. Never flat front elevation. Label '
        'stations with the process verb (Estampar, Ensamblar, '
        'Inspeccionar, Empacar).',
        {'note': 'One product, four stations',
         'elements': [
             {'kind': 'gear', 'at': [22, 52], 'size': 30, 'tone': 'accent', 'label': 'Stamp'},
             {'kind': 'car', 'at': [50, 56], 'size': 38, 'tone': 'main', 'label': 'Assemble'},
             {'kind': 'check', 'at': [78, 50], 'size': 30, 'tone': 'soft', 'label': 'Inspect'}]}),
})


STYLE_CONTRACTS.update({
    'lemo:rubber-hose': _contract(
        ('main', 'accent', 'soft'),
        'Bounce a 1930s rubber-hose cartoon: pie-eyed elements, bendy '
        'limbs, everything sways to an invisible beat, film grain.',
        {'note': 'Everything dances, even the furniture',
         'elements': [
             {'kind': 'person', 'at': [36, 56], 'size': 42, 'tone': 'main', 'label': 'The star'},
             {'kind': 'music', 'at': [66, 40], 'size': 30, 'tone': 'accent'},
             {'kind': 'house', 'at': [80, 64], 'size': 30, 'tone': 'soft'}]}),
    'lemo:cel-anime-80s': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Paint an 80s cel-anime frame: airbrushed sky gradient, speed '
        'lines, elements as bold cel shapes with soft shadows.',
        {'note': 'Hand-painted skies, held frames',
         'elements': [
             {'kind': 'rocket', 'at': [42, 52], 'size': 44, 'tone': 'main', 'label': 'The ship'},
             {'kind': 'planet', 'at': [76, 34], 'size': 30, 'tone': 'accent'},
             {'kind': 'star', 'at': [84, 66], 'size': 20, 'tone': 'soft'}]}),
    'lemo:scifi-toon': _contract(
        ('main', 'accent', 'soft'),
        'Draw a retro sci-fi cartoon: ray-age shapes, starbursts, elements '
        'as atomic-age icons on a two-tone space backdrop.',
        {'note': 'The future, as drawn in 1955',
         'elements': [
             {'kind': 'rocket', 'at': [40, 54], 'size': 44, 'tone': 'main', 'label': 'Rocket'},
             {'kind': 'planet', 'at': [74, 38], 'size': 32, 'tone': 'accent', 'label': 'Destination'},
             {'kind': 'atom', 'at': [80, 70], 'size': 24, 'tone': 'soft'}]}),
    'lemo:midcentury-toon': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Stage a mid-century limited-animation cartoon: flat shapes, '
        'boomerang geometry, elements slide on held backgrounds.',
        {'note': 'Fewer drawings, sharper timing',
         'elements': [
             {'kind': 'car', 'at': [42, 60], 'size': 46, 'tone': 'accent', 'label': 'The wagon'},
             {'kind': 'house', 'at': [76, 48], 'size': 34, 'tone': 'main'},
             {'kind': 'tree', 'at': [20, 52], 'size': 28, 'tone': 'soft'}]}),
    'lemo:hd-2d': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Build an HD-2D scene: pixel-style elements standing in a softly '
        'lit diorama with depth blur, tilt and warm window light.'
        ' NARRATION FIDELITY: the hero is the subject THIS beat names '
        '(size 46-58, highlight true, cueAt<=.08), in its real place: '
        'moon/sun/planet in the sky, wave/boat in the water foreground, '
        'never clamped onto the ground or a generic city; support pieces '
        'smaller (size<=30) behind it, each on its narration cue. The '
        'example shows SHAPE ONLY: never copy its elements unless the '
        'narration names them. Declare shot {type, angle, movement, '
        'subject} and vary it per beat (wide/high, medium, close-up/low, '
        'reverse, travelling): the renderer reframes from it.',
        {'note': 'Sprites in a miniature world',
         'elements': [
             {'kind': 'castle', 'at': [42, 48], 'size': 44, 'tone': 'main', 'label': 'The keep'},
             {'kind': 'tree', 'at': [72, 60], 'size': 32, 'tone': 'accent'},
             {'kind': 'person', 'at': [60, 74], 'size': 24, 'tone': 'soft', 'label': 'The hero'}]}),
    'lemo:microgame': _contract(
        ('main', 'accent', 'soft'),
        'Flash a five-second microgame: one instruction word, a timer '
        'bar, elements as the game pieces reacting to success.'
        ' NARRATION FIDELITY: the hero is the subject THIS beat names '
        '(size 46-58, highlight true, cueAt<=.08), in its real place: '
        'moon/sun/planet in the sky, wave/boat in the water foreground, '
        'never clamped onto the ground or a generic city; support pieces '
        'smaller (size<=30) behind it, each on its narration cue. The '
        'example shows SHAPE ONLY: never copy its elements unless the '
        'narration names them. Declare shot {type, angle, movement, '
        'subject} and vary it per beat (wide/high, medium, close-up/low, '
        'reverse, travelling): the renderer reframes from it.',
        {'instruction': 'CATCH!', 'note': 'Five seconds. Go.',
         'elements': [
             {'kind': 'star', 'at': [50, 40], 'size': 36, 'tone': 'soft', 'label': 'Target'},
             {'kind': 'person', 'at': [50, 72], 'size': 34, 'tone': 'main', 'label': 'You'},
             {'kind': 'heart', 'at': [78, 30], 'size': 22, 'tone': 'accent'}]},
        extras={'instruction': 'text:16'}),
    'lemo:silent-film': _contract(
        ('main', 'accent', 'soft'),
        'Project a silent film: iris vignette, flicker, elements in '
        'monochrome, then an ornate intertitle card carries the line.',
        {'intertitle': 'Meanwhile, at the station...', 'note': 'No sound, all gesture',
         'elements': [
             {'kind': 'train', 'at': [42, 58], 'size': 46, 'tone': 'main', 'label': 'The express'},
             {'kind': 'person', 'at': [76, 60], 'size': 32, 'tone': 'accent', 'label': 'The traveler'},
             {'kind': 'clock', 'at': [80, 30], 'size': 24, 'tone': 'soft'}]},
        extras={'intertitle': 'text:48'}),
    'lemo:backrooms': _contract(
        ('main', 'accent', 'soft'),
        'Wander the backrooms: endless yellow office space, fluorescent '
        'hum visualised as flicker, elements as liminal furniture. '
        'Fictional framing only; never present as real footage.',
        {'note': 'You were never supposed to be here',
         'elements': [
             {'kind': 'door', 'at': [36, 56], 'size': 40, 'tone': 'main', 'label': 'Exit?'},
             {'kind': 'bulb', 'at': [64, 30], 'size': 26, 'tone': 'soft'},
             {'kind': 'chair', 'at': [76, 66], 'size': 28, 'tone': 'accent'}]}),
    'lemo:scratch-film': _contract(
        ('main', 'accent', 'soft'),
        'Scratch directly on film: colored scratches and painted frames '
        'over black, elements as scratched silhouettes jittering per frame.',
        {'note': 'Drawn on the film itself',
         'elements': [
             {'kind': 'bird', 'at': [40, 50], 'size': 42, 'tone': 'main', 'label': 'The bird'},
             {'kind': 'sun', 'at': [76, 32], 'size': 26, 'tone': 'accent'},
             {'kind': 'wave', 'at': [66, 72], 'size': 32, 'tone': 'soft'}]}),
    'lemo:living-screencast': _contract(
        ('main', 'accent', 'soft'),
        'Record a living screencast: a friendly app window, cursor '
        'traveling, elements as UI cards that respond to clicks. '
        'Illustrative UI only; never fake a real product screen.',
        {'note': 'Watch the cursor, not the chrome',
         'elements': [
             {'kind': 'chart', 'at': [36, 52], 'size': 38, 'tone': 'accent', 'label': 'Dashboard'},
             {'kind': 'document', 'at': [68, 48], 'size': 34, 'tone': 'main', 'label': 'Report'},
             {'kind': 'check', 'at': [80, 72], 'size': 24, 'tone': 'soft', 'label': 'Done'}]}),
    'lemo:hologram-hud': _contract(
        ('main', 'accent', 'soft'),
        'Project a hologram HUD: cyan wireframe elements rotating in a '
        'dark volume, reticles, data readouts. Readouts quote the script.',
        {'readout': 'SYS 98.2%', 'note': 'Light pretending to be solid',
         'elements': [
             {'kind': 'planet', 'at': [44, 52], 'size': 46, 'tone': 'accent', 'label': 'Target'},
             {'kind': 'satellite', 'at': [76, 34], 'size': 30, 'tone': 'main'},
             {'kind': 'target', 'at': [78, 70], 'size': 26, 'tone': 'soft', 'label': 'Locked'}]},
        extras={'readout': 'text:24'}),
    'lemo:desktop-flythrough': _contract(
        ('main', 'accent', 'soft'),
        'Fly through a desktop: windows and icons as a city of panels, '
        'elements on floating windows the camera passes.',
        {'note': 'Your desktop, as a skyline',
         'elements': [
             {'kind': 'screen', 'at': [36, 52], 'size': 42, 'tone': 'main', 'label': 'Main window'},
             {'kind': 'document', 'at': [68, 42], 'size': 32, 'tone': 'accent'},
             {'kind': 'music', 'at': [78, 70], 'size': 26, 'tone': 'soft'}]}),
    'lemo:one-bit-dither': _contract(
        ('main', 'accent', 'soft'),
        'Dither a 1-bit scene: black and white only, ordered dither '
        'patterns build every tone, elements as chunky pixel shapes.',
        {'note': 'Two colors, infinite texture',
         'elements': [
             {'kind': 'mountain', 'at': [40, 58], 'size': 46, 'tone': 'main', 'label': 'The peak'},
             {'kind': 'sun', 'at': [78, 30], 'size': 26, 'tone': 'accent'},
             {'kind': 'tree', 'at': [74, 68], 'size': 28, 'tone': 'soft'}]}),
    'lemo:circuit-board': _contract(
        ('main', 'accent', 'soft'),
        'Route a circuit board: copper traces connect component elements, '
        'pulses travel the paths, silkscreen labels name each part. '
        'Top-down board filling the frame; elements become component '
        'bodies (terminal, processor/QFP, memory, LED output) on gold '
        'pads with silk designators, so label them by function '
        '(Energía, Procesador, Memoria, Salida).',
        {'note': 'Follow the pulse',
         'elements': [
             {'kind': 'bolt', 'at': [28, 52], 'size': 34, 'tone': 'accent', 'label': 'Power'},
             {'kind': 'gear', 'at': [54, 44], 'size': 36, 'tone': 'main', 'label': 'Processor'},
             {'kind': 'bulb', 'at': [80, 58], 'size': 30, 'tone': 'soft', 'label': 'Output'}]}),
    'lemo:firefly-pointillism': _contract(
        ('main', 'accent', 'soft'),
        'Swarm fireflies into form: thousands of glowing points gather '
        'into element silhouettes against deep night, then scatter.',
        {'note': 'A picture made of living light',
         'elements': [
             {'kind': 'tree', 'at': [40, 56], 'size': 46, 'tone': 'accent', 'label': 'The oak'},
             {'kind': 'moon', 'at': [78, 30], 'size': 26, 'tone': 'soft'},
             {'kind': 'house', 'at': [72, 68], 'size': 30, 'tone': 'main'}]}),
    'lemo:neon-tubes': _contract(
        ('main', 'accent', 'soft'),
        'Bend neon tubes: elements outlined in glowing glass tubing on a '
        'dark wall, one tube flickers, reflections on wet ground.',
        {'note': 'Gas, glass and high voltage',
         'elements': [
             {'kind': 'heart', 'at': [38, 52], 'size': 42, 'tone': 'accent', 'label': 'Open late'},
             {'kind': 'star', 'at': [70, 38], 'size': 30, 'tone': 'soft'},
             {'kind': 'music', 'at': [78, 68], 'size': 26, 'tone': 'main'}]}),
})


STYLE_CONTRACTS.update({
    'lemo:paper-popup': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Open a pop-up book: every beat is a NEW spread of the book '
        '(its own hue family, backdrop and folio, reached by a page '
        'turn), never the same page twice. Paper elements pop up '
        'back-to-front from tabs on the ground page with cut-out '
        'shadows; sky pieces live on the standing backdrop. Optional '
        'page (number) pins the spread; otherwise the scene picks it.',
        {'note': 'The page stands up',
         'elements': [
             {'kind': 'castle', 'at': [42, 52], 'size': 44, 'tone': 'main', 'label': 'The castle'},
             {'kind': 'tree', 'at': [72, 62], 'size': 32, 'tone': 'accent'},
             {'kind': 'sun', 'at': [80, 28], 'size': 24, 'tone': 'soft'}]},
        extras={'page': 'number:0:60'}),
    'lemo:tilt-shift': _contract(
        ('main', 'accent', 'soft'),
        'Miniaturize a city with tilt-shift: a sharp band of elements '
        'between blurred foreground/background, saturated model colors.'
        ' NARRATION FIDELITY: the hero is the subject THIS beat names '
        '(size 46-58, highlight true, cueAt<=.08), in its real place: '
        'moon/sun/planet in the sky, wave/boat in the water foreground, '
        'never clamped onto the ground or a generic city; support pieces '
        'smaller (size<=30) behind it, each on its narration cue. The '
        'example shows SHAPE ONLY: never copy its elements unless the '
        'narration names them. Declare shot {type, angle, movement, '
        'subject} and vary it per beat (wide/high, medium, close-up/low, '
        'reverse, travelling): the renderer reframes from it.',
        {'note': 'A real city, shrunk to a model',
         'elements': [
             {'kind': 'building', 'at': [32, 54], 'size': 40, 'tone': 'main', 'label': 'Downtown'},
             {'kind': 'train', 'at': [62, 66], 'size': 36, 'tone': 'accent'},
             {'kind': 'car', 'at': [80, 56], 'size': 26, 'tone': 'soft'}]}),
    'lemo:glass-product': _contract(
        ('main', 'accent', 'soft'),
        'Stage a glass product shot: the hero element inside a refractive '
        'glass slab on a studio sweep, caustic light, slow turntable.'
        ' NARRATION FIDELITY: the hero is the subject THIS beat names '
        '(size 46-58, highlight true, cueAt<=.08), in its real place: '
        'moon/sun/planet in the sky, wave/boat in the water foreground, '
        'never clamped onto the ground or a generic city; support pieces '
        'smaller (size<=30) behind it, each on its narration cue. The '
        'example shows SHAPE ONLY: never copy its elements unless the '
        'narration names them. Declare shot {type, angle, movement, '
        'subject} and vary it per beat (wide/high, medium, close-up/low, '
        'reverse, travelling): the renderer reframes from it.',
        {'note': 'Light does the selling',
         'elements': [
             {'kind': 'phone', 'at': [50, 52], 'size': 44, 'tone': 'main', 'label': 'The device'},
             {'kind': 'star', 'at': [76, 30], 'size': 20, 'tone': 'soft'},
             {'kind': 'circle', 'at': [24, 68], 'size': 22, 'tone': 'accent'}]}),
    'lemo:memphis-diorama': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Build a Memphis diorama: squiggles, confetti shapes and pastel '
        'blocks, elements as playful 80s objects on a stage.'
        ' NARRATION FIDELITY: the hero is the subject THIS beat names '
        '(size 46-58, highlight true, cueAt<=.08), in its real place: '
        'moon/sun/planet in the sky, wave/boat in the water foreground, '
        'never clamped onto the ground or a generic city; support pieces '
        'smaller (size<=30) behind it, each on its narration cue. The '
        'example shows SHAPE ONLY: never copy its elements unless the '
        'narration names them. Declare shot {type, angle, movement, '
        'subject} and vary it per beat (wide/high, medium, close-up/low, '
        'reverse, travelling): the renderer reframes from it.',
        {'note': 'Serious about not being serious',
         'elements': [
             {'kind': 'chair', 'at': [38, 58], 'size': 40, 'tone': 'accent', 'label': 'The chair'},
             {'kind': 'triangle', 'at': [68, 40], 'size': 32, 'tone': 'main'},
             {'kind': 'circle', 'at': [80, 68], 'size': 26, 'tone': 'soft'}]}),
    'lemo:isometric-picture-book': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Open an isometric picture book: a tiny cutaway world on a page, '
        'elements as storybook rooms and streets in iso view.'
        ' NARRATION FIDELITY: the hero is the subject THIS beat names '
        '(size 46-58, highlight true, cueAt<=.08), in its real place: '
        'moon/sun/planet in the sky, wave/boat in the water foreground, '
        'never clamped onto the ground or a generic city; support pieces '
        'smaller (size<=30) behind it, each on its narration cue. The '
        'example shows SHAPE ONLY: never copy its elements unless the '
        'narration names them. Declare shot {type, angle, movement, '
        'subject} and vary it per beat (wide/high, medium, close-up/low, '
        'reverse, travelling): the renderer reframes from it.',
        {'note': 'A whole street on one page',
         'elements': [
             {'kind': 'house', 'at': [36, 56], 'size': 42, 'tone': 'main', 'label': 'The house'},
             {'kind': 'tree', 'at': [66, 60], 'size': 32, 'tone': 'accent'},
             {'kind': 'car', 'at': [78, 74], 'size': 26, 'tone': 'soft'}]}),
    'lemo:crayon-world': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Draw the beat in real crayon on paper: waxy scribble fills, rough '
        'double-stroke edges and paper flecks. FIRST pick the variant that '
        'matches where THIS beat happens: landscape (hills/field), coast '
        '(shore where sea meets land), ocean (open water), space (dark '
        'indigo paper, stars) or city (crayon blocks and street). The '
        'background must be that setting, never generic hills behind an '
        'unrelated subject. Elements must literally show the subject and '
        'action of THIS beat\'s narration: hero = the subject of the '
        'sentence, large (size 40-55) and central; show the action with an '
        'arrow, wave, or the moving object itself. Every element must be '
        'named or clearly implied by the narration — NEVER decorate with '
        'volcano/tree/sun/house/etc. the narration does not mention. The '
        'example below shows SHAPE ONLY: do not copy its elements unless '
        'the narration says them.',
        {'variant': 'coast', 'note': 'The Moon raises two bulges',
         'elements': [
             {'kind': 'planet', 'at': [34, 52], 'size': 46, 'tone': 'deep',
              'label': 'Earth'},
             {'kind': 'moon', 'at': [76, 26], 'size': 26, 'tone': 'soft',
              'label': 'Moon'},
             {'kind': 'wave', 'at': [68, 68], 'size': 34, 'tone': 'accent',
              'label': 'High tide'}]},
        variants=('landscape', 'coast', 'ocean', 'space', 'city')),
    'lemo:satellite-briefing': _contract(
        ('main', 'accent', 'soft'),
        'Brief from orbit: satellite view of terrain, elements marked '
        'with brackets and coordinates, a scanning reticle. Illustrative '
        'imagery only; never claim real surveillance.',
        {'coords': '18.2208 N, 66.5901 W', 'note': 'Seen from 500 kilometers',
         'elements': [
             {'kind': 'building', 'at': [40, 54], 'size': 38, 'tone': 'accent', 'label': 'Site A'},
             {'kind': 'bridge', 'at': [70, 64], 'size': 34, 'tone': 'main', 'label': 'Crossing'},
             {'kind': 'satellite', 'at': [80, 28], 'size': 24, 'tone': 'soft'}]},
        extras={'coords': 'text:32'}),
    'lemo:lidar-survey': _contract(
        ('main', 'accent', 'soft'),
        'Scan with lidar: a sweeping laser paints point-cloud elements '
        'out of darkness, density reveals form. Illustrative scan only.',
        {'note': 'Millions of points, one shape',
         'elements': [
             {'kind': 'building', 'at': [42, 54], 'size': 44, 'tone': 'accent', 'label': 'Structure'},
             {'kind': 'tree', 'at': [74, 60], 'size': 32, 'tone': 'soft'},
             {'kind': 'car', 'at': [70, 76], 'size': 24, 'tone': 'main'}]}),
    'lemo:microscope': _contract(
        ('main', 'accent', 'soft'),
        'Look through a microscope: circular field, elements as cells/'
        'specimens drifting in medium, scale bar. Scale quotes the script.',
        {'scaleLabel': '50 micrometers', 'note': 'A world in a drop',
         'elements': [
             {'kind': 'circle', 'at': [42, 50], 'size': 40, 'tone': 'accent', 'label': 'Cell'},
             {'kind': 'atom', 'at': [70, 62], 'size': 28, 'tone': 'main', 'label': 'Nucleus'},
             {'kind': 'fish', 'at': [72, 32], 'size': 24, 'tone': 'soft'}]},
        extras={'scaleLabel': 'text:28'}),
    'lemo:security-xray': _contract(
        ('main', 'accent', 'soft'),
        'Scan a bag with security x-ray: false-color density view, '
        'elements as contents on a conveyor, one flagged item boxed. '
        'Illustrative only.',
        {'note': 'Density tells the story',
         'elements': [
             {'kind': 'phone', 'at': [34, 56], 'size': 34, 'tone': 'accent', 'label': 'Electronics'},
             {'kind': 'key', 'at': [60, 48], 'size': 30, 'tone': 'main', 'label': 'Metal'},
             {'kind': 'book', 'at': [78, 64], 'size': 28, 'tone': 'soft', 'label': 'Organic'}]}),
    'lemo:dark-documentary': _contract(
        ('main', 'accent', 'soft'),
        'Shoot a dark documentary: near-black frame, one pool of light on '
        'the elements, archival caption. Somber and restrained.',
        {'caption': 'Archive photograph, illustrative', 'note': 'What the light kept',
         'elements': [
             {'kind': 'house', 'at': [44, 56], 'size': 42, 'tone': 'main', 'label': 'The house'},
             {'kind': 'tree', 'at': [74, 58], 'size': 32, 'tone': 'accent'},
             {'kind': 'moon', 'at': [80, 28], 'size': 22, 'tone': 'soft'}]},
        extras={'caption': 'text:48'}),
    'lemo:thermal-camera': _contract(
        ('main', 'accent', 'soft'),
        'See heat: thermal palette from cold blue to white-hot, elements '
        'as heat signatures, temperature readout from the script only.',
        {'readout': '36.8 C', 'note': 'Heat leaves a signature',
         'elements': [
             {'kind': 'person', 'at': [40, 56], 'size': 42, 'tone': 'accent', 'label': 'Subject'},
             {'kind': 'house', 'at': [72, 58], 'size': 36, 'tone': 'main'},
             {'kind': 'flame', 'at': [80, 32], 'size': 24, 'tone': 'soft', 'label': 'Hot spot'}]},
        extras={'readout': 'text:20'}),
    'lemo:white-model': _contract(
        ('main', 'accent', 'soft'),
        'Present an architect white model: foam-board massing elements on '
        'a base, soft shadows, one accent marks the proposal.',
        {'note': 'Form before materials',
         'elements': [
             {'kind': 'building', 'at': [40, 54], 'size': 44, 'tone': 'main', 'label': 'Proposal'},
             {'kind': 'building', 'at': [70, 60], 'size': 34, 'tone': 'soft'},
             {'kind': 'tree', 'at': [82, 70], 'size': 24, 'tone': 'accent'}]}),
    'lemo:data-physical': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Build data you can touch: physical bars/blocks on a table, '
        'elements as the measured things, values from the script only.',
        {'stat': '3x', 'statLabel': 'growth since 2015', 'note': 'Numbers with weight',
         'elements': [
             {'kind': 'chart', 'at': [38, 56], 'size': 42, 'tone': 'accent', 'label': 'The trend'},
             {'kind': 'person', 'at': [70, 60], 'size': 32, 'tone': 'main', 'label': 'People'},
             {'kind': 'arrow', 'at': [80, 34], 'size': 26, 'tone': 'soft'}]},
        extras={'stat': 'text:12', 'statLabel': 'text:36'}),
    'lemo:map-explainer': _contract(
        ('main', 'accent', 'soft', 'deep'),
        'Explain on a map: stylized landmass, route drawing itself, '
        'elements as places with pins. Geography illustrative, labels '
        'from the script.',
        {'note': 'Follow the route',
         'elements': [
             {'kind': 'pin', 'at': [30, 62], 'size': 30, 'tone': 'accent', 'label': 'Start'},
             {'kind': 'mountain', 'at': [54, 46], 'size': 36, 'tone': 'deep', 'label': 'The pass'},
             {'kind': 'flag', 'at': [78, 36], 'size': 28, 'tone': 'main', 'label': 'Finish'}]}),
    'lemo:pip-simulation': _contract(
        ('main', 'accent', 'soft'),
        'Run a real simulation with flocked Pip characters on a warm '
        'paper lab board (NOT picture-in-picture: no inset window). '
        'One Pip = one individual; the rules are stated, the outcome '
        'is computed deterministically, and at the end the Pips line '
        'up into the chart themselves. Elements are the followed Pip, '
        'its food/resource and the printed board bars.',
        {'readout': 'generation 12', 'note': 'One Pip, one individual',
         'elements': [
             {'kind': 'person', 'at': [40, 54], 'size': 44, 'tone': 'accent', 'label': 'Pip'},
             {'kind': 'leaf', 'at': [72, 38], 'size': 30, 'tone': 'main', 'label': 'Food'},
             {'kind': 'chart', 'at': [76, 70], 'size': 26, 'tone': 'soft', 'label': 'Pips in bars'}]},
        extras={'readout': 'text:24'}),
})
