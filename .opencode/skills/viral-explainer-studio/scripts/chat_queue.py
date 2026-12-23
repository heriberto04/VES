"""Chat-first queue: intake -> batch -> run, with no dashboard involved.

The AI agent in chat is the only creation surface. This module:

1. ``plan_intake(request)`` -- decide whether a chat request is complete.
   A missing topic, format or style (or a real conflict) earns questions,
   grouped and numbered. A missing style always asks, showing at least
   four recommended styles for the topic/format/mode plus Auto as an
   extra option; everything else falls back to recommended defaults
   (captions burned, music auto, mode fast, quantity = number of
   topics) and is reported in a summary. Technical topics that need
   their parts shown (a mouse inside, a motor, a circuit...) get an
   honest semantic-capability check at intake, before any project is
   created: component styles are recommended first, each option is
   marked with whether it can actually show parts, and a chosen style
   that cannot show them in Fast but could in Film earns one numbered
   conflict question -- 1) Film with the same style (16:9, more agent
   time), 2) a Fast style that can show the parts (at least four),
   3) Fast schematic accepting the limitation -- instead of a promise
   intake cannot keep.
2. ``create_batch(projects, requests)`` -- create N jobs through
   ``agent_authoring.create_job`` (same SQLite queue + authoring briefs
   the dashboard used) and write a manifest under
   ``projects/.ves-queue/batches/<id>.json``. No web server needed.
3. ``run_batch(projects, batch_id)`` -- run queued jobs sequentially via
   ``dashboard_production.run_job``, persisting every stage to the DB and
   emitting JSONL events (stdout + ``<id>.events.jsonl``). Jobs waiting
   for authoring are reported as ``needs-authoring`` with their brief --
   never silent, never processed. A failed job is marked with its cause
   and next step and the batch continues.
4. ``get_status`` / ``resume_batch`` -- text+JSON status (compatible with
   old dashboard DBs missing newer columns) and resume that requeues
   interrupted ``running`` jobs (and ``failed`` with ``retry_failed``)
   without duplicating work.

CLI (JSON in via stdin and/or args, JSON/JSONL out)::

    chat_queue.py [--workspace DIR | --projects DIR] intake
    chat_queue.py create-batch            # stdin: request or [requests]
    chat_queue.py run [batch_id]          # JSONL events on stdout
    chat_queue.py status [batch_id] [--json]
    chat_queue.py resume <batch_id> [--retry] [--run]

Exit codes: 0 ok; 1 failures/blocked in batch or bad input; 2 intake
incomplete (questions printed); 3 batch ran but jobs need authoring.
"""
import argparse
import json
from pathlib import Path
import sqlite3
import sys
import time
from uuid import uuid4

import agent_authoring
import dashboard_production

# Film engines ported (MIT) but not yet verified against the official
# gallery: film mode cannot render these today (see film_mode.py /
# templates/film-engines.json). Fast mode can.
PORTED_FILM_STYLES = ('halftone-dossier', 'vintage-collage', 'colored-pencil')

# --- semantic component capability ------------------------------------------
# Semantic capability levels for a topic that needs its parts shown:
# - authored-components: Fast adapter with an authored component
#   contract; draws separated, labeled parts (teardown/hardcore-info/
#   blueprint).
# - authored-diagram-components: Fast style whose authored diagram can
#   draw the parts schematically with labels (whiteboard strokes,
#   instruction-manual part diagrams) -- schematic, honestly marked.
# - film-bespoke-components: any film-verified style in Film 16:9;
#   bespoke scene code authors the parts for that one movie. The same
#   style in Fast is only a generic illustration, so intake must say
#   "that style for this topic only works in Film, not Fast" and ask:
#   1) Film with the same style, 2) a Fast style that can show the
#   parts, or 3) Fast schematic accepting the limitation.
# - data-labels-only: dataviz in Fast; numbers/labels, not parts.
# - generic-only: every other Fast style; never promise parts.
# Film does not render vertical Shorts today.
AUTHORED_COMPONENT_STYLES = ('teardown', 'hardcore-info', 'blueprint')
DIAGRAM_COMPONENT_STYLES = ('whiteboard', 'instruction-manual')
DATA_ONLY_STYLES = ('dataviz',)
# Recommended order for a technical-parts topic, by format: an exploded
# teardown needs width, so it leads in 16:9; a cutaway stacks vertically,
# so it leads in a 9:16 Short. Dataviz is last in both: numbers/labels,
# not physical parts.
COMPONENT_STYLES_LONG = ('teardown', 'hardcore-info', 'blueprint', 'dataviz')
COMPONENT_STYLES_SHORT = ('hardcore-info', 'teardown', 'blueprint', 'dataviz')
# Fast alternatives offered when the chosen style cannot show the parts:
# at least four, every one of them actually able to show parts in Fast
# (authored components first, then an authored schematic diagram).
FAST_COMPONENT_ALTERNATIVES_LONG = (
    'teardown', 'hardcore-info', 'blueprint', 'instruction-manual')
FAST_COMPONENT_ALTERNATIVES_SHORT = (
    'hardcore-info', 'teardown', 'blueprint', 'whiteboard')
_COMPONENT_PHRASES = (
    'piezas', 'componentes', 'por dentro', 'despiece', 'corte transversal',
    'parts inside', 'components', 'teardown', 'exploded view', 'cutaway',
    'how it works inside', 'inside a', 'inside the',
)
_TECHNICAL_TERMS = {
    'mouse', 'keyboard', 'teclado', 'sensor', 'switch', 'interruptor',
    'circuito', 'circuit', 'pcb', 'placa', 'chip', 'procesador',
    'processor', 'cpu', 'gpu', 'batería', 'bateria', 'battery', 'motor',
    'engine', 'engranaje', 'gear', 'válvula', 'valvula', 'valve', 'bomba',
    'pump', 'turbina', 'turbine', 'compresor', 'compressor', 'cámara',
    'camara', 'camera', 'lente', 'lens', 'micrófono', 'microfono',
    'microphone', 'altavoz', 'speaker', 'auricular', 'auriculares',
    'headphone', 'headphones', 'smartphone', 'computadora', 'computer',
    'laptop', 'impresora', 'printer', 'dron', 'drone', 'robot', 'scroll',
    'encoder', 'actuador', 'actuator', 'solenoide', 'solenoid',
    'transistor', 'condensador', 'capacitor', 'antena', 'antenna',
    'teléfono', 'telefono', 'phone', 'consola', 'console', 'ventilador',
    'fan', 'refrigerador', 'refrigerator', 'lavadora', 'washer',
}
# "ratón" alone is usually the animal; it is a computer mouse only with
# technical context. English "mouse" as a video topic is the device
# (the animal is normally "mice"), so it triggers on its own.
_RATON_CONTEXT = {
    'computadora', 'ordenador', 'pc', 'click', 'clic', 'sensor', 'scroll',
    'funciona', 'inalámbrico', 'inalambrico', 'óptico', 'optico',
}

_FORMAT_ALIASES = {
    'short': 'short-form', 'short-form': 'short-form', 'shorts': 'short-form',
    'vertical': 'short-form', '9:16': 'short-form', 'corto': 'short-form',
    'long': 'long-form', 'long-form': 'long-form', 'horizontal': 'long-form',
    '16:9': 'long-form', 'largo': 'long-form', 'youtube': 'long-form',
}
_CAPTION_ALIASES = {
    'burned': 'burned', 'quemados': 'burned', 'quemado': 'burned',
    'none': 'none', 'sin': 'none', 'no': 'none', 'off': 'none',
    'selectable': 'selectable', 'seleccionables': 'selectable',
}
_MODE_ALIASES = {
    'fast': 'fast', 'rapido': 'fast', 'rápido': 'fast',
    'film': 'film', 'pelicula': 'film', 'película': 'film', 'cine': 'film',
}
_SPANISH_MARKERS = {
    'el', 'la', 'los', 'las', 'de', 'del', 'por', 'que', 'qué', 'como',
    'cómo', 'porque', 'porqué', 'un', 'una', 'en', 'y', 'es', 'son',
    'video', 'videos', 'tema', 'corto', 'largo', 'quiero', 'hazme', 'crea',
}

_TEXT = {
    'es': {
        'topic': '¿Sobre qué tema es el video? (puedes dar varios temas, '
                 'uno por video)',
        'topics_missing': 'Diste {have} tema(s) para {want} videos: '
                          '¿cuáles son los {missing} temas que faltan?',
        'format': '¿Formato corto vertical 9:16 (short) o largo '
                  'horizontal 16:9 (long)?',
        'style': 'No reconozco el estilo "{style}". ¿Cuál estilo quieres?',
        'style_pick': '¿Qué estilo quieres? Recomendados para este tema:',
        'style_auto': 'Auto — escoge tú el que mejor pegue',
        'film_verified': 'Film-verified',
        'fast_only': 'Fast-only',
        'fast_short': 'Fast en Short (Film es solo 16:9)',
        'captions': 'No reconozco captions "{captions}". ¿Quemados '
                    '(burned, recomendado), seleccionables o sin captions?',
        'mode': 'No reconozco el modo "{mode}". ¿Fast (recomendado) o film?',
        'film_short': 'Film solo renderiza 16:9 hoy, no short vertical. '
                      'Opciones: A) largo 16:9 en film (recomendado si '
                      'quieres la calidad film) o B) short vertical en '
                      'fast. ¿Cuál escoges?',
        'film_ported': 'El estilo {style} está ported pero aún no '
                       'verificado para film. Opciones: A) ese estilo en '
                       'fast (recomendado, conserva el look) o B) otro '
                       'estilo verificado en film. ¿Cuál escoges?',
        'defaults': 'Defaults recomendados aplicados: {items}.',
        'no_defaults': 'Sin defaults: todo fue especificado.',
        'summary': '{quantity} video(s) {format}, estilo {style}, '
                   'captions {captions}, música {music}, modo {mode}.',
        'component_authored': 'piezas: componentes autorados',
        'component_diagram': 'piezas: diagrama autorado esquemático '
                             'con etiquetas',
        'component_data': 'piezas: no, solo datos y etiquetas',
        'component_generic': 'piezas: no, ilustración general',
        'component_film': 'piezas: a medida en Film 16:9',
        'capability_line': 'Piezas técnicas: en Film 16:9 las dibujo a '
                           'medida para este video; en Fast solo las '
                           'prometo con componentes autorados '
                           '(Exploded Teardown, Line-Art Cutaway, '
                           'Blueprint; Data Storytelling solo datos y '
                           'etiquetas).',
        'conflict_intro': 'Ese estilo para este tema solo sale bien en '
                          'Film, no en Fast: con {style} en Fast no '
                          'puedo mostrar las piezas por dentro '
                          'correctamente. Antes de crear el proyecto, '
                          'escoge:',
        'conflict_intro_ported': 'Ese estilo para este tema solo sale '
                                 'bien en Film, no en Fast, pero {style} '
                                 'aún no está verificado en Film: en '
                                 'Fast no puedo mostrar las piezas por '
                                 'dentro correctamente. Antes de crear '
                                 'el proyecto, escoge:',
        'conflict_film_same': 'Cambiar a Film con el mismo estilo '
                              '{style} (horizontal 16:9, más tiempo de '
                              'agente)',
        'conflict_film_component': 'Cambiar a Film horizontal 16:9 con '
                                   '{style} (más tiempo de agente)',
        'conflict_fast_styles': 'Cambiar a un estilo Fast que sí puede '
                                'mostrar las piezas: {styles}',
        'conflict_keep_schematic': 'Seguir en Fast con {style} '
                                   'esquemático, aceptando la '
                                   'limitación (sin promesa de piezas)',
        'recommended_keep_style': ' — recomendado (mantiene tu estilo)',
        'recommended_keep_short': ' — recomendado (mantiene el Short '
                                  'vertical)',
        'recommended_mark': ' — recomendado',
    },
    'en': {
        'topic': 'What topic is the video about? (you can give several '
                 'topics, one per video)',
        'topics_missing': 'You gave {have} topic(s) for {want} videos: '
                          'what are the {missing} missing topics?',
        'format': 'Short vertical 9:16 (short) or long horizontal 16:9 '
                  '(long)?',
        'style': 'I do not recognize the style "{style}". Which style do '
                 'you want?',
        'style_pick': 'Which style do you want? Recommended for this topic:',
        'style_auto': 'Auto — you pick the best fit',
        'film_verified': 'Film-verified',
        'fast_only': 'Fast-only',
        'fast_short': 'Fast for Short (Film is 16:9 only)',
        'captions': 'I do not recognize captions "{captions}". Burned '
                    '(recommended), selectable, or none?',
        'mode': 'I do not recognize the mode "{mode}". Fast (recommended) '
                'or film?',
        'film_short': 'Film only renders 16:9 today, not vertical short. '
                      'Options: A) long 16:9 in film (recommended if you '
                      'want film quality) or B) vertical short in fast. '
                      'Which do you pick?',
        'film_ported': 'The style {style} is ported but not yet verified '
                       'for film. Options: A) that style in fast '
                       '(recommended, keeps the look) or B) another '
                       'verified style in film. Which do you pick?',
        'defaults': 'Recommended defaults applied: {items}.',
        'no_defaults': 'No defaults: everything was specified.',
        'summary': '{quantity} video(s) {format}, style {style}, '
                   'captions {captions}, music {music}, mode {mode}.',
        'component_authored': 'parts: authored components',
        'component_diagram': 'parts: authored schematic diagram with '
                             'labels',
        'component_data': 'parts: no, data and labels only',
        'component_generic': 'parts: no, generic illustration',
        'component_film': 'parts: bespoke in Film 16:9',
        'capability_line': 'Technical parts: in Film 16:9 I draw them '
                           'bespoke for this video; in Fast I only '
                           'promise them with authored components '
                           '(Exploded Teardown, Line-Art Cutaway, '
                           'Blueprint; Data Storytelling is data and '
                           'labels only).',
        'conflict_intro': 'That style for this topic only works well '
                          'in Film, not in Fast: with {style} in Fast '
                          'I cannot show the parts inside correctly. '
                          'Before creating the project, pick:',
        'conflict_intro_ported': 'That style for this topic only works '
                                 'well in Film, not in Fast, but '
                                 '{style} is not film-verified yet: in '
                                 'Fast I cannot show the parts inside '
                                 'correctly. Before creating the '
                                 'project, pick:',
        'conflict_film_same': 'Switch to Film with the same style '
                              '{style} (horizontal 16:9, more agent '
                              'time)',
        'conflict_film_component': 'Switch to Film horizontal 16:9 '
                                   'with {style} (more agent time)',
        'conflict_fast_styles': 'Switch to a Fast style that can show '
                                'the parts: {styles}',
        'conflict_keep_schematic': 'Stay in Fast with {style} '
                                   'schematic, accepting the '
                                   'limitation (no parts promise)',
        'recommended_keep_style': ' — recommended (keeps your style)',
        'recommended_keep_short': ' — recommended (keeps the vertical '
                                  'Short)',
        'recommended_mark': ' — recommended',
    },
}


def _language(request, topics):
    lang = str(request.get('language') or request.get('lang') or '').lower()
    if lang.startswith('es'):
        return 'es'
    if lang.startswith('en'):
        return 'en'
    words = set()
    for topic in topics:
        words.update(word.strip('¿?¡!.,:;()').lower()
                     for word in str(topic).split())
    return 'es' if words & _SPANISH_MARKERS else 'en'


def _topics_of(request):
    raw = request.get('topics')
    if raw is None:
        raw = request.get('topic')
    if raw is None:
        return []
    if isinstance(raw, str):
        raw = [raw]
    return [str(topic).strip() for topic in raw if str(topic).strip()]


def _style_slug(style):
    return str(style or '').strip().lower().split(':', 1)[-1]


def _component_styles_for(fmt):
    """Component-style recommendation order for a format (see constants)."""
    if fmt == 'short-form':
        return list(COMPONENT_STYLES_SHORT)
    return list(COMPONENT_STYLES_LONG)


def detect_component_need(request, topics):
    """(needs_components, detected_terms) for a technical-parts topic.

    True when the request says so explicitly, when the topic asks for
    parts/inside/teardown, or when it names a device/component whose
    explanation is its parts (mouse, motor, circuit...). A generic
    "how does it work" about a non-device (tides, sky) does not trigger.
    """
    request = request or {}
    for key in ('needs_components', 'needsComponents', 'show_components',
                'show_parts', 'componentes', 'piezas'):
        if request.get(key):
            return True, ['explicit-request']
    haystack = ' '.join(topics).lower()
    terms = [phrase for phrase in _COMPONENT_PHRASES if phrase in haystack]
    words = {word.strip('¿?¡!.,:;()[]"\'').lower()
             for word in haystack.split()}
    singular = {word[:-2] if word.endswith('es') else
                word[:-1] if word.endswith('s') else word for word in words}
    terms.extend(sorted((words | singular) & _TECHNICAL_TERMS))
    if ({'ratón', 'raton'} & words) and (words & _RATON_CONTEXT):
        terms.append('ratón')
    return bool(terms), terms


def _component_capability(slug, fmt, mode):
    """(capability, can_show_components) for one style/format/mode.

    Authored-component styles show parts in Fast and Film; authored
    diagram styles show them schematically with labels in Fast. Any
    other film-verified style shows them only as bespoke Film scene
    code in 16:9 -- that is the style+topic+mode conflict intake must
    surface. Dataviz in Fast is data/labels only; the rest of Fast is
    a generic illustration. Never promise parts beyond this.
    """
    if slug in AUTHORED_COMPONENT_STYLES:
        return 'authored-components', True
    if slug in DIAGRAM_COMPONENT_STYLES:
        return 'authored-diagram-components', True
    if mode == 'film' and fmt == 'long-form' \
            and slug not in PORTED_FILM_STYLES and slug != 'auto':
        return 'film-bespoke-components', True
    if slug in DATA_ONLY_STYLES:
        return 'data-labels-only', False
    if slug == 'auto':
        return 'auto-will-pick-component-style', False
    return 'generic-only', False


def _component_label(text, capability):
    return {
        'authored-components': text['component_authored'],
        'authored-diagram-components': text['component_diagram'],
        'film-bespoke-components': text['component_film'],
        'data-labels-only': text['component_data'],
        'generic-only': text['component_generic'],
    }.get(capability, text['component_generic'])


def _fast_component_alternatives(fmt, lang):
    """At least four Fast styles that can actually show the parts.

    Authored components first (format order), then an authored
    schematic diagram. Dataviz is never listed here: data/labels only
    is not showing parts.
    """
    catalog, _status = _style_registry()
    text = _TEXT[lang]
    slugs = FAST_COMPONENT_ALTERNATIVES_SHORT if fmt == 'short-form' \
        else FAST_COMPONENT_ALTERNATIVES_LONG
    alternatives = []
    for slug in slugs:
        if catalog and slug not in catalog:
            continue
        capability, can_show = _component_capability(slug, fmt, 'fast')
        alternatives.append({
            'slug': slug,
            'name': (catalog.get(slug) or {}).get('label', slug),
            'mode': 'fast',
            'componentCapability': capability,
            'canShowComponents': can_show,
            'componentLabel': _component_label(text, capability),
        })
    return alternatives


# --- style recommendations --------------------------------------------------
# Pools are slugs from templates/lemo-catalog.json (96 styles); status and
# labels are read from the real catalog/film-engines registry at runtime so
# a recommendation can never name a style that does not exist.
_STYLE_POOLS = [
    (('dinero', 'money', 'finanza', 'finance', 'negocio', 'business',
      'precio', 'price', 'bolsa', 'stock', 'invers', 'invest', 'banco',
      'bank', 'econom', 'mercado', 'market', 'venta', 'sales'),
     ('dataviz', 'briefing-board', 'swiss-motion', 'news-package',
      'dark-keynote')),
    (('juego', 'game', 'gaming', 'videojuego', 'nivel', 'level',
      'jugador', 'player', 'arcade'),
     ('pixel-rpg', 'microgame', 'game-show', 'hd-2d', 'cel-anime-80s')),
    (('misterio', 'mystery', 'secreto', 'secret', 'desaparec', 'alien',
      'ovni', 'ufo', 'bermuda', 'fantasma', 'ghost', 'terror', 'horror',
      'oscuro', 'dark'),
     ('dark-documentary', 'dark-keynote', 'archive-lighttable',
      'caption-news', 'ink-wash')),
    (('cartoon', 'caricatura', 'dibujos animados', 'personajes', 'cuento',
      'dialogo', 'diálogo', 'hablan', 'conversan'),
     ('rubber-hose', 'midcentury-toon', 'cel-anime-80s', 'scifi-toon',
      'hd-2d')),
    (('historia', 'history', 'antiguo', 'ancient', 'siglo', 'century',
      'guerra', 'war', 'imperio', 'empire', 'rey', 'king', 'reina',
      'queen', 'pasado', 'past'),
     ('ukiyoe', 'ink-wash', 'caption-news', 'archive-lighttable',
      'news-package')),
    (('espacio', 'space', 'luna', 'moon', 'planeta', 'planet', 'estrella',
      'star', 'universo', 'universe', 'gravedad', 'gravity', 'orbita',
      'orbit', 'sol ', 'solar'),
     ('crayon-world', 'dataviz', 'blueprint', 'isometric-picture-book',
      'paper-popup')),
    (('mar', 'sea', 'oceano', 'ocean', 'marea', 'tide', 'rio', 'river',
      'naturaleza', 'nature', 'animal', 'planta', 'plant', 'cielo',
      'sky', 'clima', 'weather'),
     ('crayon-world', 'watercolor', 'ukiyoe', 'dataviz', 'paper-popup')),
    (('ciencia', 'science', 'fisica', 'physics', 'quimica', 'chemistry',
      'cuerpo', 'body', 'cerebro', 'brain', 'energia', 'energy',
      'puente', 'bridge', 'maquina', 'machine', 'funciona', 'work',
      'tecnologia', 'technology', 'comput', 'internet', 'electric'),
     ('dataviz', 'brick-toy', 'crayon-world', 'blueprint', 'whiteboard')),
]
_STYLE_FILLERS = ('crayon-world', 'brick-toy', 'dataviz', 'risograph',
                  'whiteboard', 'swiss-motion')
_STYLE_LOOK = {
    'dataviz': ('gráficas y números grandes, claro y directo',
                'big charts and numbers, clear and direct'),
    'briefing-board': ('tablero de presentación serio y ordenado',
                       'serious, tidy briefing board'),
    'swiss-motion': ('diseño limpio tipo póster suizo',
                     'clean Swiss-poster design'),
    'news-package': ('noticiero de TV con titulares',
                     'TV news package with headlines'),
    'dark-keynote': ('presentación oscura y elegante',
                     'dark, elegant keynote'),
    'pixel-rpg': ('videojuego retro 16-bit con personajes pixel',
                  'retro 16-bit game with pixel characters'),
    'microgame': ('minijuegos rápidos y coloridos',
                  'fast, colorful microgames'),
    'game-show': ('programa de concursos con ritmo',
                  'rhythm game-show energy'),
    'hd-2d': ('pixel art 2.5D con profundidad',
              '2.5D pixel art with depth'),
    'cel-anime-80s': ('anime clásico de los 80',
                       'classic 80s cel anime'),
    'rubber-hose': ('caricatura clásica con personajes expresivos',
                    'classic cartoon with expressive characters'),
    'midcentury-toon': ('caricatura retro de formas simples',
                        'retro mid-century cartoon shapes'),
    'scifi-toon': ('caricatura de ciencia ficción colorida',
                   'colorful sci-fi cartoon'),
    'dark-documentary': ('documental oscuro tipo radar',
                         'dark radar-sweep documentary'),
    'archive-lighttable': ('fotos y documentos sobre mesa de luz',
                           'photos and documents on a light table'),
    'caption-news': ('documental con subtítulos gigantes',
                     'documentary with giant captions'),
    'ink-wash': ('tinta china aguada, elegante',
                 'elegant ink-wash painting'),
    'ukiyoe': ('grabado japonés clásico', 'classic Japanese woodblock'),
    'crayon-world': ('mundo dibujado en crayola sobre papel',
                     'crayon-drawn world on paper'),
    'teardown': ('despiece explotado: cada pieza separada y etiquetada',
                 'exploded teardown: each part separated and labeled'),
    'hardcore-info': ('corte transversal con las piezas internas '
                      'etiquetadas',
                      'cutaway with the internal parts labeled'),
    'blueprint': ('plano técnico azul con piezas y medidas',
                  'blue technical blueprint with parts and measures'),
    'isometric-picture-book': ('escena isométrica tipo cuento',
                               'isometric picture-book scene'),
    'paper-popup': ('libro pop-up de papel en 3D',
                    '3D paper pop-up book'),
    'watercolor': ('acuarela suave y luminosa',
                   'soft, luminous watercolor'),
    'brick-toy': ('bloques de juguete en 3D, divertido y claro',
                  '3D toy bricks, fun and clear'),
    'whiteboard': ('pizarra blanca dibujada a mano',
                   'hand-drawn whiteboard'),
    'instruction-manual': ('manual de instrucciones con diagrama de '
                           'piezas',
                           'instruction manual with a parts diagram'),
    'risograph': ('impresión risográfica con textura',
                  'textured risograph print'),
}

_CATALOG_CACHE = None


def _style_registry():
    """(catalog, film status by slug) from the real templates, cached."""
    global _CATALOG_CACHE
    if _CATALOG_CACHE is None:
        templates = Path(__file__).resolve().parent.parent / 'templates'
        try:
            catalog = json.loads(
                (templates / 'lemo-catalog.json').read_text(
                    encoding='utf-8'))
            engines = json.loads(
                (templates / 'film-engines.json').read_text(
                    encoding='utf-8'))['styles']
            status = {entry['slug']: entry.get('status')
                      for entry in engines}
        except Exception:
            catalog, status = {}, {}
        _CATALOG_CACHE = (catalog, status)
    return _CATALOG_CACHE


def recommend_styles(topics, fmt, mode, lang='es', count=4,
                     needs_components=None):
    """At least ``count`` real styles fitting topic/format/mode.

    Long-form (and Film) prioritizes film-verified styles; Shorts are
    recommended as Fast because Film renders 16:9 only today. A
    technical-parts topic gets the component styles first, ordered by
    format (teardown leads in 16:9, cutaway in 9:16, dataviz last as
    data/labels only), each marked with its component capability.
    """
    catalog, status = _style_registry()
    haystack = ' '.join(topics).lower()
    if needs_components is None:
        needs_components, _terms = detect_component_need({}, topics)
    ordered = []
    if needs_components:
        ordered.extend(_component_styles_for(fmt))
    for keywords, pool in _STYLE_POOLS:
        if any(keyword in haystack for keyword in keywords):
            ordered.extend(pool)
    ordered.extend(_STYLE_FILLERS)
    seen, slugs = set(), []
    for slug in ordered:
        if slug in seen or (catalog and slug not in catalog):
            continue
        seen.add(slug)
        slugs.append(slug)
    if fmt == 'long-form' or mode == 'film':
        slugs.sort(key=lambda slug: status.get(slug) != 'verified')
    text = _TEXT[lang]
    recommendations = []
    for slug in slugs[:max(count, 4)]:
        verified = status.get(slug) == 'verified'
        if fmt == 'short-form':
            mode_label = text['fast_short'] if verified \
                else text['fast_only']
            mode_value = 'fast'
        elif verified:
            mode_label = text['film_verified']
            mode_value = 'film' if mode == 'film' else 'fast/film'
        else:
            mode_label = text['fast_only']
            mode_value = 'fast'
        look = _STYLE_LOOK.get(slug, ('', ''))
        capability, can_show = _component_capability(slug, fmt, mode)
        recommendations.append({
            'slug': slug,
            'name': (catalog.get(slug) or {}).get('label', slug),
            'reason': look[0] if lang == 'es' else look[1],
            'mode': mode_value,
            'modeLabel': mode_label,
            'filmVerified': verified,
            'componentCapability': capability,
            'canShowComponents': can_show,
            'componentLabel': _component_label(text, capability),
        })
    return recommendations


def _style_question(text, recommendations, needs_components=False):
    lines = [text['style_pick']]
    for index, rec in enumerate(recommendations, 1):
        mark = rec['modeLabel']
        if needs_components:
            mark += f"; {rec['componentLabel']}"
        lines.append(f"   {index}) {rec['name']} — {rec['reason']} "
                     f"[{mark}]")
    lines.append(f"   {len(recommendations) + 1}) {text['style_auto']}")
    if needs_components:
        # One line, always: Film 16:9 bespoke vs Fast authored components.
        lines.append(f"   {text['capability_line']}")
    return '\n'.join(lines)


def plan_intake(request):
    """Plan one chat request: complete?, grouped questions, normalized.

    Missing topic/format/style (or an invalid value / film conflict)
    produces questions; a missing style always asks with at least four
    recommended styles plus Auto. Everything else defaults.

    The result always carries ``semanticCapability``: whether the topic
    needs its technical parts shown, which component styles fit the
    format, whether the selected style/mode can actually show parts
    (``canShowComponents`` / ``promiseComponents`` -- never promise
    parts the chosen route cannot draw), the one-line Film-16:9 vs
    Fast-authored-components note, and the intake alternative offered
    before any project exists when the chosen route cannot show them.
    Illustrations are adapted automatically by the agent; intake asks
    the user only about a style/format change or real material.
    """
    if isinstance(request, str):
        request = {'topic': request}
    request = dict(request or {})
    topics = _topics_of(request)
    lang = _language(request, topics)
    text = _TEXT[lang]
    questions = []
    conflicts = []
    defaults = {}
    needs_components, component_terms = detect_component_need(request, topics)

    quantity_raw = request.get('quantity', request.get('count'))
    try:
        quantity = int(quantity_raw) if quantity_raw is not None else None
    except (TypeError, ValueError):
        quantity = None
    if not topics:
        questions.append(text['topic'])
    elif quantity is not None and quantity > len(topics):
        questions.append(text['topics_missing'].format(
            have=len(topics), want=quantity, missing=quantity - len(topics)))
    if quantity is None:
        quantity = len(topics)
        defaults['quantity'] = quantity
    elif topics:
        # The topic list is the ground truth; never silently drop a topic.
        quantity = max(quantity, len(topics)) if quantity > len(topics) \
            else len(topics)

    fmt_raw = request.get('format') or request.get('fmt')
    fmt = _FORMAT_ALIASES.get(str(fmt_raw).strip().lower()) if fmt_raw else None
    if fmt is None:
        questions.append(text['format'])

    style = str(request.get('style') or '').strip()
    style_missing = not style
    style_explicit_auto = style.lower() == 'auto'
    style_invalid = False
    if style_missing:
        style = 'auto'  # placeholder until the user picks / says Auto
    elif style.lower() != 'auto':
        try:
            from visual_styles import resolve_style
            style = resolve_style(style)
        except Exception:
            style_invalid = True

    captions_raw = request.get('captions')
    if captions_raw is None:
        captions = 'burned'
        defaults['captions'] = captions
    else:
        captions = _CAPTION_ALIASES.get(str(captions_raw).strip().lower())
        if captions is None:
            questions.append(text['captions'].format(captions=captions_raw))
            captions = 'burned'

    music = request.get('music_bed', request.get('musicBed',
                                                 request.get('music')))
    if music is None or str(music).strip() == '':
        music = 'auto'
        defaults['music_bed'] = music
    else:
        music = str(music).strip()

    mode_raw = request.get('mode')
    if mode_raw is None and request.get('film'):
        mode_raw = 'film'
    if mode_raw is None:
        mode = 'fast'
        defaults['mode'] = mode
    else:
        mode = _MODE_ALIASES.get(str(mode_raw).strip().lower())
        if mode is None:
            questions.append(text['mode'].format(mode=mode_raw))
            mode = 'fast'

    # Explicit Auto on a technical-parts topic resolves here, at intake,
    # to the component style that fits the format -- that is what makes
    # the parts promise honest. Illustrations are then adapted
    # automatically; the user is not asked about them.
    auto_resolved_style = None
    if needs_components and style_explicit_auto and fmt is not None \
            and not (mode == 'film' and fmt == 'short-form'):
        auto_resolved_style = _component_styles_for(fmt)[0]
        style = auto_resolved_style
        defaults['style_from_auto'] = style

    recommended_styles = []
    if style_missing or style_invalid:
        recommended_styles = recommend_styles(
            topics, fmt, mode, lang, needs_components=needs_components)
        question = _style_question(text, recommended_styles,
                                   needs_components=needs_components)
        if style_invalid:
            question = text['style'].format(
                style=request.get('style')) + '\n' + question
        questions.append(question)

    # A style+topic+mode component conflict (below) already offers
    # Film 16:9 vs a Fast style vs Fast schematic in one numbered
    # question, so it supersedes the generic film-short / film-ported
    # questions instead of asking the user twice.
    component_conflict_pending = needs_components \
        and not style_missing and not style_invalid \
        and not style_explicit_auto \
        and not _component_capability(_style_slug(style), fmt, mode)[1]
    if mode == 'film' and fmt == 'short-form' \
            and not component_conflict_pending:
        message = text['film_short']
        questions.append(message)
        conflicts.append({
            'type': 'film-short', 'message': message,
            'options': [
                {'id': 'long-film', 'format': 'long-form', 'mode': 'film',
                 'recommended': True},
                {'id': 'short-fast', 'format': 'short-form', 'mode': 'fast',
                 'recommended': False},
            ]})
    if mode == 'film' and _style_slug(style) in PORTED_FILM_STYLES \
            and not component_conflict_pending:
        message = text['film_ported'].format(style=style)
        questions.append(message)
        conflicts.append({
            'type': 'film-ported-style', 'style': style, 'message': message,
            'options': [
                {'id': 'same-style-fast', 'style': style, 'mode': 'fast',
                 'recommended': True},
                {'id': 'verified-style-film', 'mode': 'film',
                 'recommended': False},
            ]})

    # --- semantic component capability -------------------------------------
    component_styles = _component_styles_for(fmt)
    recommended_component = component_styles[0]
    slug = _style_slug(style)
    if not needs_components:
        selected_capability, can_show = 'not-applicable', False
    elif style_missing or style_invalid:
        selected_capability, can_show = 'pending-style-choice', False
    else:
        selected_capability, can_show = _component_capability(
            slug, fmt, mode)
    capability_line = text['capability_line'] if needs_components else ''
    fast_alternatives = _fast_component_alternatives(fmt, lang) \
        if needs_components else []
    alternative = None
    if component_conflict_pending:
        # Style+topic+mode conflict: the chosen style cannot show the
        # parts in Fast, but Film 16:9 bespoke can (same style, unless
        # it is ported/unverified). Say so simply, before any project
        # exists, and ask numbered: 1 Film same style, 2 a Fast style
        # that can show the parts, 3 Fast schematic accepting the
        # limitation. Never promise the parts on the Fast route.
        catalog, _status = _style_registry()
        ported = slug in PORTED_FILM_STYLES
        film_style = recommended_component if ported else style
        film_style_name = (catalog.get(_style_slug(film_style))
                           or {}).get('label', film_style)
        style_name = (catalog.get(slug) or {}).get('label', style)
        # Recommended: Film same style when it keeps the chosen
        # long-form format and style; a Fast component style when it
        # keeps the vertical Short (Film would change the format).
        film_recommended = fmt == 'long-form' and not ported
        fast_list = ', '.join(
            f"{alt['name']} ({alt['componentLabel'].split(': ', 1)[-1]})"
            for alt in fast_alternatives)
        intro = text['conflict_intro_ported' if ported
                     else 'conflict_intro'].format(style=style_name)
        film_line = text['conflict_film_component' if ported
                         else 'conflict_film_same'].format(
                             style=film_style_name if ported
                             else style_name)
        if film_recommended:
            film_line += text['recommended_keep_style']
        fast_line = text['conflict_fast_styles'].format(styles=fast_list)
        if not film_recommended:
            fast_line += text['recommended_keep_short'] \
                if fmt == 'short-form' else text['recommended_mark']
        message = '\n'.join([
            intro,
            f'   1. {film_line}',
            f'   2. {fast_line}',
            '   3. ' + text['conflict_keep_schematic'].format(
                style=style_name),
        ])
        alternative = {
            'type': 'semantic-component-capability',
            'style': style, 'mode': mode, 'format': fmt,
            'message': message,
            'capabilityLine': capability_line,
            'options': [
                {'id': 'film-same-style', 'number': 1,
                 'style': film_style, 'format': 'long-form',
                 'mode': 'film', 'canShowComponents': True,
                 'promiseComponents': True,
                 'sameStyle': not ported,
                 'note': '16:9, more agent time',
                 'recommended': film_recommended},
                {'id': 'switch-fast-component-style', 'number': 2,
                 'style': recommended_component,
                 'styles': fast_alternatives,
                 'format': fmt, 'mode': 'fast',
                 'canShowComponents': True,
                 'promiseComponents': True,
                 'recommended': not film_recommended},
                {'id': 'keep-fast-schematic', 'number': 3,
                 'style': style, 'format': fmt, 'mode': 'fast',
                 'canShowComponents': False,
                 'promiseComponents': False, 'schematicOnly': True,
                 'recommended': False},
            ]}
        questions.append(message)
        conflicts.append(alternative)
    semantic_capability = {
        'needsComponents': needs_components,
        'technicalTopic': needs_components,
        'semanticNeed': 'components' if needs_components else None,
        'detectedTerms': component_terms,
        'componentStyles': component_styles if needs_components else [],
        'recommendedComponentStyle':
            recommended_component if needs_components else None,
        'fastAlternatives': fast_alternatives,
        'selectedStyle': style,
        'selectedStyleCapability': selected_capability,
        'componentCapability': selected_capability,
        'canShowComponents': bool(can_show),
        # The same style in Film 16:9 can author the parts bespoke
        # (unless ported/unverified): that asymmetry is the conflict.
        'filmCanShowComponents': bool(
            needs_components and slug not in PORTED_FILM_STYLES
            and not style_missing and not style_invalid),
        # Parts are promised only when the selected route can draw them.
        'promiseComponents': bool(needs_components and can_show),
        'autoResolvedStyle': auto_resolved_style,
        'capabilityLine': capability_line,
        'filmVsFastLine': capability_line,
        'alternative': alternative,
        'illustrationAdaptation': 'automatic',
        'askUserAboutIllustrations': False,
        'askOnlyFor': ['style-or-format-change', 'real-material'],
    }

    # Multi-voice dialogue: story/cartoon topics or declared characters.
    import dialogue as _dialogue
    characters = request.get('characters') or []
    dialogue_detected = bool(characters) or any(
        _dialogue.detect_dialogue(topic, style) for topic in topics)
    if dialogue_detected and characters:
        unknown = [c.get('name') or c.get('id') for c in characters
                   if isinstance(c, dict) and not (
                       c.get('gender') or c.get('genero') or c.get('género'))]
        if unknown:
            questions.append(
                ('¿Qué género y edad aproximada tiene cada personaje '
                 f"({', '.join(map(str, unknown))})? Lo necesito para "
                 'escoger voces distintas de VoiceStudio.'
                 if lang == 'es' else
                 'What gender and approximate age is each character '
                 f"({', '.join(map(str, unknown))})? I need it to cast "
                 'distinct VoiceStudio voices.'))
    dialogue_info = {
        'detected': dialogue_detected,
        'characters': characters,
        'casting': ('auto: distinct VoiceStudio voice per character by '
                    'gender/age/language, announced in chat, manual '
                    'override in chat wins' if dialogue_detected else None),
        'askOnlyIfUnknown': ['character-gender', 'character-age'],
    }
    caption_font = str(request.get('caption_font')
                       or request.get('captionFont') or 'auto')
    normalized = {
        'topics': topics,
        'topic': topics[0] if topics else None,
        'format': fmt,
        'style': style,
        'captions': captions,
        'caption_font': caption_font,
        'music_bed': music,
        'music_volume': request.get('music_volume', 1),
        'sfx_volume': request.get('sfx_volume', 1),
        'mode': mode,
        'quantity': quantity,
        'language': lang,
        'recommendedStyles': recommended_styles,
        'semanticCapability': semantic_capability,
        'needsComponents': needs_components,
        'componentCapability': selected_capability,
        'canShowComponents': bool(can_show),
        'promiseComponents': semantic_capability['promiseComponents'],
        'capabilityLine': capability_line,
        'defaults': defaults,
        'dialogue': dialogue_info,
        'characters': characters,
        'requests': [{
            'topic': topic, 'format': fmt, 'style': style,
            'captions': captions, 'caption_font': caption_font,
            'music_bed': music,
            'music_volume': request.get('music_volume', 1),
            'sfx_volume': request.get('sfx_volume', 1),
            'mode': mode, 'language': lang,
            'needs_components': needs_components,
            'semantic_capability': selected_capability,
            'can_show_components': bool(can_show),
            'promise_components':
                semantic_capability['promiseComponents'],
            'dialogue': dialogue_info,
            'characters': characters,
        } for topic in topics],
    }
    summary = text['summary'].format(
        quantity=quantity, format=fmt or '?', style=style,
        captions=captions, music=music, mode=mode)
    if defaults:
        items = ', '.join(f'{key}={value}' for key, value in defaults.items())
        summary += ' ' + text['defaults'].format(items=items)
    else:
        summary += ' ' + text['no_defaults']
    if dialogue_detected:
        summary += (' Voces: una distinta por personaje, auto-seleccionada '
                    'de VoiceStudio por género/edad; te anuncio el casting '
                    'y puedes cambiarlo en el chat.'
                    if lang == 'es' else
                    ' Voices: a distinct VoiceStudio voice per character, '
                    'auto-cast by gender/age; casting announced in chat, '
                    'changeable there.')
    if capability_line:
        # The one-line Film-16:9 vs Fast-authored-components note rides
        # in the summary the user sees before production starts.
        summary += ' ' + capability_line
    normalized['summary'] = summary

    numbered = [f'{index}. {question}'
                for index, question in enumerate(questions, 1)]
    return {
        'complete': not questions,
        'questions': numbered,
        'recommendedStyles': recommended_styles,
        'conflicts': conflicts,
        'semanticCapability': semantic_capability,
        'needsComponents': needs_components,
        'capabilityLine': capability_line,
        'normalized': normalized,
        'summary': summary,
        'dialogue': dialogue_info,
    }


# --- batch manifest ---------------------------------------------------------

def _batches_dir(projects):
    return Path(projects) / '.ves-queue' / 'batches'


def _manifest_path(projects, batch_id):
    candidate = Path(batch_id)
    if candidate.suffix == '.json' and candidate.is_file():
        return candidate
    return _batches_dir(projects) / f'{batch_id}.json'


def _load_manifest(projects, batch_id):
    path = _manifest_path(projects, batch_id)
    if not path.is_file():
        raise SystemExit(f'Batch not found: {batch_id} '
                         f'(looked in {_batches_dir(projects)})')
    manifest = json.loads(path.read_text(encoding='utf-8'))
    manifest['_path'] = str(path)
    return manifest


def _write_manifest(projects, manifest):
    folder = _batches_dir(projects)
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{manifest['batch_id']}.json"
    payload = {key: value for key, value in manifest.items()
               if not key.startswith('_')}
    tmp = path.with_suffix('.json.tmp')
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2),
                   encoding='utf-8')
    tmp.replace(path)
    return path


def _expand_requests(requests):
    """Yield (request_dict, plan) per video; plans flag incomplete ones."""
    if isinstance(requests, dict):
        if isinstance(requests.get('requests'), list) and \
                not requests.get('topic') and not requests.get('topics'):
            requests = requests['requests']
        elif isinstance(requests.get('normalized'), dict):
            requests = requests['normalized'].get('requests') or []
        else:
            requests = [requests]
    expanded = []
    for entry in requests or []:
        plan = plan_intake(entry)
        if plan['complete']:
            expanded.extend((req, plan)
                            for req in plan['normalized']['requests'])
        else:
            expanded.append((dict(entry) if isinstance(entry, dict)
                             else {'topic': entry}, plan))
    return expanded


def create_batch(projects, requests):
    """Create one job per request via agent_authoring; write manifest.

    Incomplete/conflicting requests and per-job creation failures are
    recorded in the manifest as failed entries; the rest still create.
    """
    projects = Path(projects)
    batch_id = 'batch-{}-{}'.format(
        time.strftime('%Y%m%d-%H%M%S'), uuid4().hex[:8])
    jobs = []
    for request, plan in _expand_requests(requests):
        if not plan['complete']:
            jobs.append({
                'job_id': None, 'topic': request.get('topic'),
                'status': 'failed', 'brief': None,
                'error': 'Incomplete request; questions pending.',
                'questions': plan['questions'],
                'conflicts': plan['conflicts'],
                'next_step': 'Ask the grouped questions, then create a '
                             'new batch with the answers.',
            })
            continue
        try:
            job, waiting = agent_authoring.create_job(
                projects, request['topic'], request['format'],
                request.get('style') or 'auto',
                request.get('captions') or 'burned',
                request.get('caption_font') or 'auto',
                request.get('mode') or 'fast',
                request.get('music_bed') or 'auto',
                request.get('music_volume', 1),
                request.get('sfx_volume', 1))
        except (SystemExit, ValueError) as exc:
            jobs.append({
                'job_id': None, 'topic': request.get('topic'),
                'format': request.get('format'),
                'style': request.get('style'), 'mode': request.get('mode'),
                'status': 'failed', 'brief': None, 'error': str(exc),
                'next_step': 'Fix this request and create a new batch '
                             'for it; other jobs are unaffected.',
            })
            continue
        project = projects / job['project']
        brief = project / 'authoring' / 'AUTHORING.md'
        jobs.append({
            'job_id': job['id'], 'id': job['id'], 'topic': job['topic'],
            'format': job['format'], 'style': job['style'],
            'captions': job['captions'], 'mode': job.get('mode') or 'fast',
            'status': 'waiting-agent' if waiting else 'queued',
            'project': job['project'], 'project_path': str(project),
            'brief': str(brief) if waiting else None,
            'brief_json': str(project / 'authoring' / 'brief.json')
            if waiting else None,
        })
    manifest = {
        'batch_id': batch_id, 'id': batch_id, 'created': time.time(),
        'projects': str(projects), 'jobs': jobs,
        'events': str(_batches_dir(projects) / f'{batch_id}.events.jsonl'),
    }
    path = _write_manifest(projects, manifest)
    return {
        'batch_id': batch_id, 'manifest': str(path),
        'events': manifest['events'], 'jobs': jobs,
        'briefs': [job['brief'] for job in jobs if job.get('brief')],
        'counts': _counts(jobs),
    }


def _counts(jobs):
    counts = {}
    for job in jobs:
        status = job.get('status') or 'unknown'
        counts[status] = counts.get(status, 0) + 1
    return counts


# --- job DB access (old dashboard DBs may lack newer columns) --------------

def _read_jobs(projects):
    db_path = Path(projects) / '.ves-dashboard' / 'jobs.sqlite3'
    if not db_path.is_file():
        return {}
    try:
        db = sqlite3.connect(f'{db_path.resolve().as_uri()}?mode=ro',
                             uri=True, timeout=15)
        db.row_factory = sqlite3.Row
        rows = db.execute('SELECT * FROM jobs').fetchall()
        db.close()
    except sqlite3.Error:
        return {}
    return {row['id']: dict(row) for row in rows}


def _update_job(projects, job_id, status=None, stage=None,
                started='keep', finished='keep', only_status=None):
    """Update core columns only, so old-schema DBs keep working."""
    sets, values = [], []
    if status is not None:
        sets.append('status=?')
        values.append(status)
    if stage is not None:
        sets.append('stage=?')
        values.append(stage)
    if started != 'keep':
        sets.append('started=?')
        values.append(started)
    if finished != 'keep':
        sets.append('finished=?')
        values.append(finished)
    if not sets:
        return 0
    sql = f"UPDATE jobs SET {','.join(sets)} WHERE id=?"
    values.append(job_id)
    if only_status:
        sql += ' AND status IN ({})'.format(
            ','.join('?' * len(only_status)))
        values.extend(only_status)
    with agent_authoring.connect(projects) as db, db:
        return db.execute(sql, values).rowcount


def _output_info(project):
    folder = Path(project) / 'output'
    videos = sorted(folder.glob('*.mp4'),
                    key=lambda path: path.stat().st_mtime) \
        if folder.is_dir() else []
    if not videos:
        return None, None
    video = videos[-1]
    return str(video), video.stat().st_size


def _brief_path(projects, job):
    project = Path(projects) / (job.get('project') or '')
    brief = project / 'authoring' / 'AUTHORING.md'
    return str(brief) if brief.is_file() else str(brief)


def _next_step(status):
    return {
        'waiting-agent': 'Author script/storyboard from the brief, '
                         'validate + resume the job, then run the batch.',
        'authoring': 'Finish authoring from the brief, validate + resume '
                     'the job, then run the batch.',
        'queued': 'Run the batch.',
        'running': 'Wait for it, or resume the batch if it was interrupted.',
        'failed': 'Fix the cause, then resume the batch with --retry.',
        'blocked': 'Supply what the stage says is missing, then resume '
                   'the batch with --retry.',
        'interrupted': 'Resume the batch to requeue it.',
        'missing': 'Job row is gone from the DB; create a new batch.',
    }.get(status)


def _job_view(projects, entry, row):
    """Manifest entry (or bare DB row) joined with current DB state."""
    job = dict(entry or {})
    if row:
        job.update({key: row.get(key) for key in (
            'topic', 'format', 'style', 'captions', 'project', 'status',
            'stage', 'created', 'started', 'finished')})
        job['job_id'] = row['id']
        job['id'] = row['id']
        # Defaults for columns old dashboard DBs do not have.
        job['mode'] = row.get('mode') or job.get('mode') or 'fast'
        job['caption_font'] = row.get('caption_font') \
            or job.get('caption_font') or 'auto'
        job['music_bed'] = row.get('music_bed') \
            or job.get('music_bed') or 'auto'
    elif job.get('job_id'):
        job['status'] = 'missing'
        job.setdefault('stage', 'Job row not found in queue DB')
    job.setdefault('mode', 'fast')
    if job.get('project'):
        project = Path(projects) / job['project']
        job['project_path'] = str(project)
        if job.get('status') in ('waiting-agent', 'authoring'):
            job['brief'] = _brief_path(projects, job)
        if job.get('status') in ('done', 'review'):
            output, size = _output_info(project)
            if output:
                job['output'] = output
                job['size_bytes'] = size
    job['next_step'] = _next_step(job.get('status'))
    return job


# --- run --------------------------------------------------------------------

def _phase(stage):
    lowered = str(stage).lower()
    for phase, needles in (
            ('mix', ('mix', 'music', 'sound', 'audio', 'lufs', 'mezcla')),
            ('narration', ('narrat', 'voice', 'segment')),
            ('render', ('render', 'chunk', 'scene')),
            ('qa', ('export', 'qa', 'check', 'review', 'sampling',
                    'playback', 'quality')),
            ('validate', ('validat',))):
        if any(needle in lowered for needle in needles):
            return phase
    return 'stage'


def run_batch(projects, batch_id, emit=None, runner=None):
    """Run a batch sequentially; report every job, never silently.

    ``emit(event_dict)`` receives each event in addition to the JSONL
    file; pass ``emit=False`` to suppress stdout. ``runner`` defaults to
    ``dashboard_production.run_job`` (injectable for tests).
    """
    projects = Path(projects)
    manifest = _load_manifest(projects, batch_id)
    batch_id = manifest['batch_id']
    events_path = Path(manifest.get('events')
                       or _batches_dir(projects) / f'{batch_id}.events.jsonl')
    events_path.parent.mkdir(parents=True, exist_ok=True)
    if runner is None:
        runner = dashboard_production.run_job

    def send(event):
        event = {'ts': time.time(), 'batch_id': batch_id, **event}
        with events_path.open('a', encoding='utf-8') as handle:
            handle.write(json.dumps(event, ensure_ascii=False) + '\n')
        if emit is None:
            print(json.dumps(event, ensure_ascii=False), flush=True)
        elif emit:
            emit(event)
        return event

    results = []
    send({'event': 'batch_started', 'jobs': len(manifest['jobs'])})
    for entry in manifest['jobs']:
        job_id = entry.get('job_id') or entry.get('id')
        if not job_id:
            result = {'job_id': None, 'topic': entry.get('topic'),
                      'status': 'failed',
                      'error': entry.get('error') or 'Never created.',
                      'questions': entry.get('questions'),
                      'next_step': entry.get('next_step')}
            send({'event': 'job_failed', **result})
            results.append(result)
            continue
        row = _read_jobs(projects).get(job_id)
        view = _job_view(projects, entry, row)
        status = view.get('status')
        base = {'job_id': job_id, 'topic': view.get('topic')}
        if status in ('waiting-agent', 'authoring'):
            result = {**base, 'status': status,
                      'brief': view.get('brief'),
                      'next_step': _next_step(status),
                      'commands': {
                          'validate': agent_authoring.cli_command(
                              'validate', job_id),
                          'resume': agent_authoring.cli_command(
                              'resume', job_id)}}
            send({'event': 'needs-authoring', **result})
            results.append(result)
            continue
        if status in ('done', 'review'):
            result = {**base, 'status': status,
                      'output': view.get('output'),
                      'size_bytes': view.get('size_bytes')}
            send({'event': 'already-done', **result})
            results.append(result)
            continue
        if status != 'queued':
            event = 'job_blocked' if status == 'blocked' else \
                'job_failed' if status in ('failed', 'missing') else \
                'job_running'
            result = {**base, 'status': status,
                      'error': view.get('stage'),
                      'next_step': _next_step(status)}
            send({'event': event, **result})
            results.append(result)
            continue

        claimed = _update_job(projects, job_id, status='running',
                              stage='Starting', started=time.time(),
                              finished=None, only_status=('queued',))
        if not claimed:  # another runner took it; do not duplicate
            current = _read_jobs(projects).get(job_id) or {}
            result = {**base, 'status': current.get('status'),
                      'next_step': _next_step(current.get('status'))}
            send({'event': 'job_running', **result})
            results.append(result)
            continue
        project = projects / view['project']
        send({'event': 'job_started', **base, 'project': str(project)})

        def update(stage, _job_id=job_id, _base=base):
            _update_job(projects, _job_id, stage=stage)
            send({'event': 'stage', 'phase': _phase(stage),
                  'stage': stage, **_base})

        try:
            final_status, message = runner(dict(row), update, project)
        except dashboard_production.WaitingForAgent as exc:
            _update_job(projects, job_id, status='waiting-agent',
                        stage=str(exc), finished=None)
            result = {**base, 'status': 'waiting-agent',
                      'brief': _brief_path(projects, view),
                      'error': str(exc),
                      'next_step': _next_step('waiting-agent')}
            send({'event': 'needs-authoring', **result})
            results.append(result)
            continue
        except dashboard_production.NeedsPreparation as exc:
            _update_job(projects, job_id, status='blocked',
                        stage=str(exc), finished=time.time())
            result = {**base, 'status': 'blocked', 'error': str(exc),
                      'next_step': _next_step('blocked')}
            send({'event': 'job_blocked', **result})
            results.append(result)
            continue
        except Exception as exc:  # batch continues past any job error
            cause = f'{type(exc).__name__}: {exc}'
            _update_job(projects, job_id, status='failed', stage=cause,
                        finished=time.time())
            result = {**base, 'status': 'failed', 'error': cause,
                      'next_step': _next_step('failed')}
            send({'event': 'job_failed', **result})
            results.append(result)
            continue

        _update_job(projects, job_id, status=final_status, stage=message,
                    finished=time.time())
        output, size = _output_info(project)
        result = {**base, 'status': final_status, 'stage': message,
                  'output': output, 'size_bytes': size}
        if final_status in ('done', 'review'):
            send({'event': 'job_done', 'phase': 'done', **result})
        else:
            result['error'] = message
            result['next_step'] = _next_step(final_status)
            send({'event': 'job_failed', **result})
        results.append(result)

    counts = _counts(results)
    summary = {'batch_id': batch_id, 'results': results, 'counts': counts,
               'events': str(events_path)}
    send({'event': 'batch_done', 'counts': counts,
          'results': [{'job_id': r.get('job_id'), 'status': r.get('status'),
                       'output': r.get('output'),
                       'size_bytes': r.get('size_bytes')} for r in results]})
    manifest['last_run'] = {'finished': time.time(), 'counts': counts,
                            'results': results}
    _write_manifest(projects, manifest)
    return summary


# --- status / resume ----------------------------------------------------------

def get_status(projects, batch_id=None):
    """Status dict for one batch, or every job + batch list.

    Reads the DB read-only and tolerates old dashboard schemas missing
    mode/music/caption_font columns.
    """
    projects = Path(projects)
    rows = _read_jobs(projects)
    if batch_id:
        manifest = _load_manifest(projects, batch_id)
        jobs = [_job_view(projects, entry,
                          rows.get(entry.get('job_id') or entry.get('id')))
                for entry in manifest['jobs']]
        return {'batch_id': manifest['batch_id'],
                'manifest': manifest.get('_path'),
                'events': manifest.get('events'),
                'jobs': jobs, 'counts': _counts(jobs)}
    jobs = [_job_view(projects, {}, row)
            for row in sorted(rows.values(),
                              key=lambda row: (row.get('created') or 0,
                                               row['id']))]
    batches = []
    folder = _batches_dir(projects)
    if folder.is_dir():
        for path in sorted(folder.glob('batch-*.json'),
                           key=lambda p: p.stat().st_mtime):
            try:
                manifest = json.loads(path.read_text(encoding='utf-8'))
            except (OSError, ValueError):
                continue
            batches.append({'batch_id': manifest.get('batch_id'),
                            'manifest': str(path),
                            'jobs': len(manifest.get('jobs') or [])})
    return {'batch_id': None, 'batches': batches, 'jobs': jobs,
            'counts': _counts(jobs)}


status = get_status


def _human_size(size):
    if size is None:
        return '?'
    if size < 1024:
        return f'{size} B'
    if size < 1024 * 1024:
        return f'{size / 1024:.1f} KB'
    return f'{size / (1024 * 1024):.1f} MB'


def format_status_text(data):
    lines = []
    if data.get('batch_id'):
        lines.append(f"Batch {data['batch_id']} — {len(data['jobs'])} job(s)")
    else:
        lines.append(f"VES queue — {len(data['jobs'])} job(s), "
                     f"{len(data.get('batches') or [])} batch(es)")
        for batch in data.get('batches') or []:
            lines.append(f"  batch {batch['batch_id']} "
                         f"({batch['jobs']} job(s))")
    if data['counts']:
        lines.append('  ' + ', '.join(f'{key}: {value}' for key, value
                                      in sorted(data['counts'].items())))
    for job in data['jobs']:
        lines.append(
            f"- [{job.get('status')}] {job.get('topic')} "
            f"({job.get('format')}, {job.get('style')}, "
            f"{job.get('mode') or 'fast'})"
            + (f" — {job['stage']}" if job.get('stage') else ''))
        if job.get('brief'):
            lines.append(f"  brief: {job['brief']}")
        if job.get('output'):
            lines.append(f"  output: {job['output']} "
                         f"({_human_size(job.get('size_bytes'))})")
        if job.get('next_step'):
            lines.append(f"  next: {job['next_step']}")
    return '\n'.join(lines)


def resume_batch(projects, batch_id, retry_failed=False):
    """Requeue interrupted running jobs (and failed/blocked on retry).

    Queued, waiting, authoring and done jobs are untouched, so resuming
    never duplicates work.
    """
    projects = Path(projects)
    manifest = _load_manifest(projects, batch_id)
    rows = _read_jobs(projects)
    requeued, skipped = [], []
    for entry in manifest['jobs']:
        job_id = entry.get('job_id') or entry.get('id')
        row = rows.get(job_id) if job_id else None
        current = row.get('status') if row else \
            ('missing' if job_id else 'failed')
        retryable = current in ('running', 'interrupted') or \
            (retry_failed and current in ('failed', 'blocked'))
        if retryable and _update_job(
                projects, job_id, status='queued',
                stage='Waiting in queue to retry', started=None,
                finished=None, only_status=(current,)):
            requeued.append(job_id)
        else:
            skipped.append({'job_id': job_id, 'status': current,
                            'next_step': _next_step(current)})
    return {'batch_id': manifest['batch_id'], 'requeued': requeued,
            'skipped': skipped,
            'next_step': 'Run the batch.' if requeued else
            'Nothing requeued; see skipped jobs.'}


# --- CLI ----------------------------------------------------------------------

def _projects_from_args(args):
    if getattr(args, 'projects', None):
        return Path(args.projects).expanduser().resolve()
    return agent_authoring.projects_root(args.workspace)


def _stdin_json(args):
    if not getattr(args, 'stdin', False) and sys.stdin.isatty():
        return None
    raw = sys.stdin.read()
    if not raw.strip():
        return None
    return json.loads(raw)


def _request_from_args(args, payload):
    request = dict(payload) if isinstance(payload, dict) else {}
    if getattr(args, 'topic', None):
        request['topics'] = args.topic
    for key in ('format', 'style', 'captions', 'mode', 'language',
                'music_bed', 'caption_font'):
        value = getattr(args, key, None)
        if value is not None:
            request[key] = value
    if getattr(args, 'quantity', None) is not None:
        request['quantity'] = args.quantity
    return request


def _add_request_args(parser):
    parser.add_argument('--stdin', action='store_true',
                        help='Read the JSON request from stdin')
    parser.add_argument('--topic', action='append',
                        help='Video topic (repeat for several videos)')
    parser.add_argument('--format', choices=['short', 'long', 'short-form',
                                             'long-form'])
    parser.add_argument('--style')
    parser.add_argument('--captions')
    parser.add_argument('--mode', choices=['fast', 'film'])
    parser.add_argument('--music-bed', dest='music_bed')
    parser.add_argument('--caption-font', dest='caption_font')
    parser.add_argument('--quantity', type=int)
    parser.add_argument('--language', choices=['es', 'en'])


def _latest_batch(projects):
    folder = _batches_dir(projects)
    manifests = sorted(folder.glob('batch-*.json'),
                       key=lambda p: p.stat().st_mtime) \
        if folder.is_dir() else []
    if not manifests:
        raise SystemExit('No batches yet; create one with create-batch.')
    return manifests[-1].stem


def _run_exit_code(summary):
    counts = summary['counts']
    if counts.get('failed') or counts.get('blocked') or \
            counts.get('missing'):
        return 1
    if counts.get('waiting-agent') or counts.get('authoring'):
        return 3
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workspace', type=Path,
                        help='Workspace holding projects/')
    parser.add_argument('--projects', type=Path,
                        help='projects/ directory directly')
    sub = parser.add_subparsers(dest='command', required=True)
    _add_request_args(sub.add_parser(
        'intake', help='Plan a request; questions only if needed'))
    _add_request_args(sub.add_parser(
        'create-batch', help='Create jobs for a request or list of them'))
    run = sub.add_parser('run', help='Run a batch (JSONL events)')
    run.add_argument('batch_id', nargs='?', help='Default: latest batch')
    stat = sub.add_parser('status', help='Queue/batch status')
    stat.add_argument('batch_id', nargs='?')
    stat.add_argument('--json', action='store_true')
    resume = sub.add_parser('resume', help='Requeue interrupted jobs')
    resume.add_argument('batch_id')
    resume.add_argument('--retry', action='store_true',
                        help='Also requeue failed/blocked jobs')
    resume.add_argument('--run', action='store_true',
                        help='Run the batch right after resuming')
    args = parser.parse_args(argv)
    projects = _projects_from_args(args)

    try:
        if args.command == 'intake':
            plan = plan_intake(_request_from_args(args, _stdin_json(args)))
            print(json.dumps(plan, ensure_ascii=False, indent=2))
            return 0 if plan['complete'] else 2
        if args.command == 'create-batch':
            payload = _stdin_json(args)
            if getattr(args, 'topic', None) or isinstance(payload, dict) \
                    and payload.get('topic') is None \
                    and payload.get('topics') is None \
                    and not isinstance(payload.get('requests'), list) \
                    and not isinstance(payload.get('normalized'), dict):
                payload = _request_from_args(args, payload)
            elif isinstance(payload, dict) and not payload.get('requests'):
                payload = _request_from_args(args, payload)
            if payload is None:
                payload = _request_from_args(args, None)
            # A single incomplete intake is reported, not half-created.
            if isinstance(payload, dict) and not payload.get('requests') \
                    and not payload.get('normalized'):
                plan = plan_intake(payload)
                if not plan['complete']:
                    print(json.dumps(plan, ensure_ascii=False, indent=2))
                    return 2
            result = create_batch(projects, payload)
            print(json.dumps(result, ensure_ascii=False, indent=2))
            created = sum(1 for job in result['jobs'] if job.get('job_id'))
            return 0 if created else 1
        if args.command == 'run':
            summary = run_batch(projects,
                                args.batch_id or _latest_batch(projects))
            return _run_exit_code(summary)
        if args.command == 'status':
            data = get_status(projects, args.batch_id)
            if args.json:
                print(json.dumps(data, ensure_ascii=False, indent=2))
            else:
                print(format_status_text(data))
            return 0
        if args.command == 'resume':
            result = resume_batch(projects, args.batch_id,
                                  retry_failed=args.retry)
            if args.run:
                print(json.dumps({'event': 'resume', **result},
                                 ensure_ascii=False), flush=True)
                return _run_exit_code(run_batch(projects, args.batch_id))
            print(json.dumps(result, ensure_ascii=False, indent=2))
            return 0
    except (ValueError, json.JSONDecodeError) as exc:
        print(json.dumps({'error': str(exc)}, ensure_ascii=False))
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
