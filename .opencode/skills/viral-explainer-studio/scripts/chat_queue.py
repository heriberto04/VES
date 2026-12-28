"""Chat-first queue: intake -> batch -> run, with no dashboard involved.

The AI agent in chat is the only creation surface. This module:

1. ``plan_intake(request)`` -- ONE question per message, little by
   little, never a grouped round. Film is the only mode and is never
   asked about. Steps in order, asking only what is missing (given
   data is skipped): 1 topic, 2 vertical-or-horizontal, 3 duration
   (short/long or exact 10 s-30 min), 4 style (at least four
   recommended, all Film, each with its photo, plus a link to the
   original VEZ v0.1.0 preview sheet; pick a number or write a style),
   5 language Spanish-or-English, 6 captions burned-or-track, 7
   music bed Auto-or-options, 8 characters/voices when it is a
   story. The result carries ``nextQuestion`` (the single question
   to send now, with options/photos) plus ``answers``/``state`` --
   feed that state back with the user's answer to continue the
   sequence. When nothing is missing, a brief summary precedes
   production. Technical topics get component styles first; in Film
   the parts are drawn bespoke in any style/orientation.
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
import re
import sqlite3
import sys
import time
from uuid import uuid4

import agent_authoring
import dashboard_production
import story_structure

# Film engines not yet verified (see film_mode.py /
# templates/film-engines.json): 97 verified and 3 illustrated
# 2026-12-23. Kept as the single gate if a style ever regresses.
PORTED_FILM_STYLES = ()

# Style photos: one rendered preview per style in the repo, plus
# the original VEZ v0.1.0 preview sheet. The style question shows
# each recommended style's photo and links the release sheet.
_GITHUB_RAW = 'https://raw.githubusercontent.com/heriberto04/VES/main'
_GITHUB_BLOB = 'https://github.com/heriberto04/VES/blob/main'
STYLE_PHOTO_DIR = ('.opencode/skills/viral-explainer-studio'
                   '/dashboard/previews')
STYLES_CONTACT_SHEET = {
    'path': 'docs/images/styles-v0.1.0.jpg',
    'url': _GITHUB_BLOB + '/docs/images/styles-v0.1.0.jpg',
    'rawUrl': _GITHUB_RAW + '/docs/images/styles-v0.1.0.jpg',
}


def style_photo(slug):
    """Photo (repo path + GitHub URLs) for one style slug."""
    path = f'{STYLE_PHOTO_DIR}/{slug}.jpg'
    return {'slug': slug, 'path': path,
            'url': f'{_GITHUB_BLOB}/{path}',
            'rawUrl': f'{_GITHUB_RAW}/{path}'}

# --- semantic component capability ------------------------------------------
# Semantic capability levels for a topic that needs its parts shown.
# Film is the only mode, so bespoke scene code authors the parts for
# that one movie in any style and either orientation:
# - authored-components: teardown/hardcore-info/blueprint draw
#   separated, labeled parts natively.
# - authored-diagram-components: whiteboard/instruction-manual draw
#   the parts schematically with labels.
# - film-bespoke-components: every other style (dataviz included, and
#   the formerly ported styles included) authors the parts bespoke.
# There is no style/mode conflict to ask about; intake only orders
# the component styles first for a technical-parts topic.
AUTHORED_COMPONENT_STYLES = ('teardown', 'hardcore-info', 'blueprint')
DIAGRAM_COMPONENT_STYLES = ('whiteboard', 'instruction-manual')
DATA_ONLY_STYLES = ('dataviz',)
# Recommended order for a technical-parts topic, by orientation: an
# exploded teardown needs width, so it leads horizontal; a cutaway
# stacks vertically, so it leads vertical. Dataviz is last in both:
# numbers/labels lead, parts are authored bespoke around them.
COMPONENT_STYLES_HORIZONTAL = ('teardown', 'hardcore-info', 'blueprint',
                               'dataviz')
COMPONENT_STYLES_VERTICAL = ('hardcore-info', 'teardown', 'blueprint',
                             'dataviz')
# Legacy names (old format bundled orientation with duration).
COMPONENT_STYLES_LONG = COMPONENT_STYLES_HORIZONTAL
COMPONENT_STYLES_SHORT = COMPONENT_STYLES_VERTICAL
# Component alternatives that can show parts, all in Film: authored
# components first, then an authored schematic diagram.
COMPONENT_ALTERNATIVES_HORIZONTAL = (
    'teardown', 'hardcore-info', 'blueprint', 'instruction-manual')
COMPONENT_ALTERNATIVES_VERTICAL = (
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

# Orientation and duration are independent Film axes. Legacy format
# words split across them: short/corto and long/largo name only the
# duration class; vertical/9:16 and horizontal/16:9 name only the
# orientation. Neither implies the other.
_ORIENTATION_ALIASES = {
    'vertical': 'vertical', '9:16': 'vertical', 'portrait': 'vertical',
    'horizontal': 'horizontal', '16:9': 'horizontal',
    'landscape': 'horizontal',
}
_LENGTH_ALIASES = {
    'short': 'short', 'short-form': 'short', 'shorts': 'short',
    'corto': 'short', 'corta': 'short',
    'long': 'long', 'long-form': 'long', 'largo': 'long',
    'larga': 'long',
}
# Legacy pipeline format derives from orientation alone (dimensions);
# duration travels separately as durationSeconds.
_FORMAT_BY_ORIENTATION = {'vertical': 'short-form',
                          'horizontal': 'long-form'}
_CAPTION_ALIASES = {
    'burned': 'burned', 'quemados': 'burned', 'quemado': 'burned',
    'none': 'none', 'sin': 'none', 'no': 'none', 'off': 'none',
    'selectable': 'selectable', 'seleccionables': 'selectable',
}
_SPANISH_MARKERS = {
    'el', 'la', 'los', 'las', 'de', 'del', 'por', 'que', 'qué', 'como',
    'cómo', 'porque', 'porqué', 'un', 'una', 'en', 'y', 'es', 'son',
    'video', 'videos', 'tema', 'corto', 'largo', 'quiero', 'hazme', 'crea',
    'segundos', 'minutos', 'vertical', 'horizontal',
}

_TEXT = {
    'es': {
        'topic': '¿De qué trata el video?',
        'topic_neutral': '¿De qué trata el video? / What is the '
                         'video about?',
        'topics_missing': 'Diste {have} tema(s) para {want} videos: '
                          '¿cuáles son los {missing} temas que faltan?',
        'duration': '¿Lo quieres corto (10–90 segundos) o largo (más de '
                    '90 segundos, hasta 30 minutos)? También puedes '
                    'darme una duración exacta, por ejemplo 45 '
                    'segundos, 3 minutos o 1:30.',
        'duration_range': 'La duración tiene que estar entre 10 '
                          'segundos y 30 minutos. ¿Cuánto quieres que '
                          'dure: corto (10–90 segundos), largo (más de '
                          '90 segundos, hasta 30 minutos) o una '
                          'duración exacta en ese rango?',
        'orientation': '¿Vertical 9:16 u horizontal 16:9?',
        'language': '¿El video y el audio en español o en inglés? '
                    'Por el tema te sugiero español; puedes '
                    'cambiarlo.',
        'language_neutral': '¿El video y el audio en español o en '
                            'inglés? / Video and audio in Spanish '
                            'or English?',
        'style': 'No reconozco el estilo "{style}". ¿Cuál estilo quieres?',
        'style_pick': '¿Qué estilo quieres? Estos son los '
                      'recomendados para este tema (escoge el '
                      'número o escribe el estilo que quieras):',
        'style_all': 'Vistas originales de VEZ v0.1.0: {url}',
        'style_auto': 'Auto — escoge tú el que mejor pegue',
        'film': 'Film',
        'captions': '¿Captions quemados en el video (recomendado), '
                    'pista seleccionable o sin captions?',
        'captions_invalid': 'No reconozco captions "{captions}". ',
        'music': '¿Cama musical Auto (recomendada, la escojo según '
                 'el tema y el estilo), otra cama de las opciones '
                 'o sin música?',
        'characters': 'Como es una historia: ¿quiénes son los '
                      'personajes? Dame cuántos son y, de cada uno, '
                      'nombre, género, edad aproximada y una '
                      'apariencia distintiva (ropa, pelo, '
                      'accesorio) para amarrar su voz a su '
                      'personaje en pantalla, o dime "una '
                      'sola voz".',
        'characters_unknown': '¿Qué género, edad aproximada y '
                              'apariencia distintiva (ropa, pelo, '
                              'accesorio) tiene cada personaje '
                              '({names})? Lo necesito para que '
                              'cada voz salga de su personaje.',
        'defaults': 'Defaults recomendados aplicados: {items}.',
        'no_defaults': 'Sin defaults: todo fue especificado.',
        'summary': '{quantity} video(s) {orientation}, {duration}, '
                   'idioma {language}, estilo {style}, captions '
                   '{captions}, música {music}, modo film.',
        'component_authored': 'piezas: componentes autorados',
        'component_diagram': 'piezas: diagrama autorado esquemático '
                             'con etiquetas',
        'component_data': 'piezas: a medida en Film, con datos y '
                          'etiquetas',
        'component_generic': 'piezas: a medida en Film',
        'component_film': 'piezas: a medida en Film',
        'capability_line': 'Piezas técnicas: las dibujo a medida en '
                           'Film para este video, en cualquier estilo '
                           'y orientación.',
    },
    'en': {
        'topic': 'What is the video about?',
        'topic_neutral': '¿De qué trata el video? / What is the '
                         'video about?',
        'topics_missing': 'You gave {have} topic(s) for {want} videos: '
                          'what are the {missing} missing topics?',
        'duration': 'Do you want it short (10–90 seconds) or long '
                    '(over 90 seconds, up to 30 minutes)? You can also '
                    'give an exact duration, for example 45 seconds, '
                    '3 minutes or 1:30.',
        'duration_range': 'Duration has to be between 10 seconds and '
                          '30 minutes. How long do you want it: short '
                          '(10–90 seconds), long (over 90 seconds, up '
                          'to 30 minutes), or an exact duration in '
                          'that range?',
        'orientation': 'Vertical 9:16 or horizontal 16:9?',
        'language': 'Video and audio in Spanish or English? From '
                    'the topic I suggest English; you can change '
                    'it.',
        'language_neutral': '¿El video y el audio en español o en '
                            'inglés? / Video and audio in Spanish '
                            'or English?',
        'style': 'I do not recognize the style "{style}". Which style do '
                 'you want?',
        'style_pick': 'Which style do you want? These are the '
                      'recommended ones for this topic (pick the '
                      'number or write the style you want):',
        'style_all': 'Original VEZ v0.1.0 previews: {url}',
        'style_auto': 'Auto — you pick the best fit',
        'film': 'Film',
        'captions': 'Captions burned into the video (recommended), '
                    'a selectable track, or no captions?',
        'captions_invalid': 'I do not recognize captions '
                            '"{captions}". ',
        'music': 'Music bed Auto (recommended, I pick it by topic '
                 'and style), another bed from the options, or '
                 'no music?',
        'characters': 'Since it is a story: who are the '
                      'characters? Tell me how many there are and, for '
                      'each one, name, gender, approximate age and '
                      'a distinctive appearance (clothing, hair, '
                      'accessory) so their voice stays tied to '
                      'their on-screen character, or say "one '
                      'voice".',
        'characters_unknown': 'What gender, approximate age and '
                              'distinctive appearance (clothing, '
                              'hair, accessory) is each character '
                              '({names})? I need it so each voice '
                              'comes from its own character.',
        'defaults': 'Recommended defaults applied: {items}.',
        'no_defaults': 'No defaults: everything was specified.',
        'summary': '{quantity} video(s) {orientation}, {duration}, '
                   'language {language}, style {style}, captions '
                   '{captions}, music {music}, mode film.',
        'component_authored': 'parts: authored components',
        'component_diagram': 'parts: authored schematic diagram with '
                             'labels',
        'component_data': 'parts: bespoke in Film, with data and labels',
        'component_generic': 'parts: bespoke in Film',
        'component_film': 'parts: bespoke in Film',
        'capability_line': 'Technical parts: I draw them bespoke in '
                           'Film for this video, in any style and '
                           'either orientation.',
    },
}


# --- duration parsing ---------------------------------------------------------
# Exact durations in Spanish or English: "45 segundos", "3 minutos",
# "1:30", "media hora" (= 1800 s), "90s", "2 min 30 s", plain seconds.
_DURATION_PHRASES = (
    (r'\bmedia\s+hora\b', 1800),
    (r'\bhalf\s+(?:an\s+)?hour\b', 1800),
    (r'\bmedio\s+minuto\b', 30),
    (r'\bhalf\s+(?:a\s+)?minute\b', 30),
    (r'\b(?:una|un|one|an)\s+(?:hora|hour)\b', 3600),
    (r'\b(?:un|una|one|a)\s+(?:minuto|minute)\b', 60),
)
_NUMBER_WORDS = {
    'uno': 1, 'una': 1, 'un': 1, 'dos': 2, 'tres': 3, 'cuatro': 4,
    'cinco': 5, 'seis': 6, 'siete': 7, 'ocho': 8, 'nueve': 9,
    'diez': 10, 'quince': 15, 'veinte': 20, 'treinta': 30,
    'cuarenta': 40, 'cincuenta': 50, 'sesenta': 60, 'noventa': 90,
    'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6,
    'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10, 'fifteen': 15,
    'twenty': 20, 'thirty': 30, 'forty': 40, 'fifty': 50, 'sixty': 60,
    'ninety': 90,
}
_UNIT_SECONDS = {
    's': 1, 'seg': 1, 'segs': 1, 'segundo': 1, 'segundos': 1,
    'sec': 1, 'secs': 1, 'second': 1, 'seconds': 1,
    'min': 60, 'mins': 60, 'minuto': 60, 'minutos': 60,
    'minute': 60, 'minutes': 60,
    'h': 3600, 'hora': 3600, 'horas': 3600, 'hour': 3600, 'hours': 3600,
}
_DURATION_UNIT_RE = re.compile(
    r'(\d+(?:[.,]\d+)?)\s*'
    r'(segundos?|segs?|seconds?|secs?|minutos?|minutes?|mins?|horas?|hours?|s|min|h)\b')
_DURATION_WORD_RE = re.compile(
    r'\b(' + '|'.join(sorted(_NUMBER_WORDS, key=len, reverse=True)) +
    r')\s+(segundos?|seconds?|minutos?|minutes?)\b')
_CLOCK_RE = re.compile(r'\b(?:(\d+):)?([0-5]?\d):([0-5]\d)\b')


def parse_duration(value):
    """Exact duration in whole seconds from a number or ES/EN text.

    Returns None when the value carries no exact duration. The result
    is not range-checked here; intake reports 10 s-30 min violations
    with one simple question.
    """
    if value is None or value == '':
        return None
    if isinstance(value, (int, float)):
        return int(round(value))
    text = str(value).strip().lower()
    if not text:
        return None
    if re.fullmatch(r'\d+(?:[.,]\d+)?', text):
        return int(round(float(text.replace(',', '.'))))
    for pattern, seconds in _DURATION_PHRASES:
        if re.search(pattern, text):
            return seconds
    clock = _CLOCK_RE.search(text)
    if clock:
        hours = int(clock.group(1) or 0)
        return hours * 3600 + int(clock.group(2)) * 60 \
            + int(clock.group(3))
    total, found = 0.0, False
    for amount, unit in _DURATION_UNIT_RE.findall(text):
        total += float(amount.replace(',', '.')) * _UNIT_SECONDS[unit]
        found = True
    if found:
        return int(round(total))
    word = _DURATION_WORD_RE.search(text)
    if word:
        return _NUMBER_WORDS[word.group(1)] * _UNIT_SECONDS[word.group(2)]
    return None


def _free_text(request, topics):
    """Chat text that may carry duration/orientation/class words."""
    parts = [str(request.get(key) or '') for key in
             ('request', 'prompt', 'message', 'text', 'duration_text')]
    parts.extend(topics)
    return ' '.join(parts).lower()


def _parse_orientation(request, free_text):
    for key in ('orientation', 'orientacion', 'orientación', 'aspect',
                'aspectRatio', 'aspect_ratio', 'format', 'fmt'):
        value = request.get(key)
        if value is not None:
            found = _ORIENTATION_ALIASES.get(str(value).strip().lower())
            if found:
                return found
    for word, orientation in _ORIENTATION_ALIASES.items():
        if re.search(r'(?<![\w:])' + re.escape(word) + r'(?![\w:])',
                     free_text):
            return orientation
    return None


def _parse_length_class(request, free_text):
    for key in ('lengthClass', 'length_class', 'durationClass',
                'duration_class', 'kind', 'format', 'fmt', 'duration',
                'duracion', 'duración'):
        value = request.get(key)
        if value is not None:
            found = _LENGTH_ALIASES.get(str(value).strip().lower())
            if found:
                return found
    if re.search(r'\b(corto|corta|short)\b', free_text):
        return 'short'
    if re.search(r'\b(largo|larga|long)\b', free_text):
        return 'long'
    return None


def _parse_duration(request, free_text):
    """Exact duration from structured fields, then free chat text."""
    for key in ('durationSeconds', 'duration_seconds', 'duration',
                'duracion', 'duración', 'length', 'seconds',
                'targetDurationSec'):
        if request.get(key) is not None:
            if str(request[key]).strip().lower() in _LENGTH_ALIASES:
                continue  # class word, not an exact duration
            parsed = parse_duration(request[key])
            if parsed is not None:
                return parsed
            # A structured duration that does not parse is still an
            # attempted duration: surface it as out-of-range input.
            return -1
    return parse_duration(free_text)


_LANGUAGE_ALIASES = {
    'es': 'es', 'español': 'es', 'espanol': 'es', 'spanish': 'es',
    'en': 'en', 'inglés': 'en', 'ingles': 'en', 'english': 'en',
}
_LANGUAGE_TEXT_PATTERNS = (
    (r'\b(?:en|idioma|audio|voz|narración|narracion|video)\s+'
     r'(?:en\s+)?(?:español|espanol)\b|\bin\s+spanish\b|'
     r'\bspanish\s+(?:audio|narration|voice|video)\b', 'es'),
    (r'\b(?:en|idioma|audio|voz|narración|narracion|video)\s+'
     r'(?:en\s+)?(?:inglés|ingles)\b|\bin\s+english\b|'
     r'\benglish\s+(?:audio|narration|voice|video)\b', 'en'),
)


def _explicit_language(request, free_text=''):
    """Language the user actually gave ('es'/'en'), or None.

    A structured language field counts (unless a previous intake
    marked it as only suggested), as does saying it in chat ("en
    español", "in English", "audio en inglés"). A topic merely
    written in Spanish does not count: it only suggests Spanish.
    """
    if request.get('languageExplicit') is not False:
        for key in ('language', 'lang', 'idioma'):
            value = request.get(key)
            if value is not None:
                found = _LANGUAGE_ALIASES.get(str(value).strip().lower())
                if found:
                    return found
    for pattern, language in _LANGUAGE_TEXT_PATTERNS:
        if re.search(pattern, free_text or ''):
            return language
    return None


def _language(request, topics):
    explicit = _explicit_language(request)
    if explicit:
        return explicit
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


def _component_styles_for(orientation):
    """Component-style recommendation order for an orientation.

    Accepts the legacy formats too: short-form was vertical,
    long-form was horizontal.
    """
    if orientation in ('vertical', 'short-form', 'short'):
        return list(COMPONENT_STYLES_VERTICAL)
    return list(COMPONENT_STYLES_HORIZONTAL)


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


def _component_capability(slug, orientation=None, mode='film'):
    """(capability, can_show_components) for one style in Film.

    Authored-component styles draw separated, labeled parts natively;
    authored diagram styles draw them schematically with labels; every
    other style -- dataviz and the formerly ported styles included, in
    either orientation -- authors the parts bespoke in Film scene
    code. Nothing here can conflict with the chosen style.
    """
    if slug in AUTHORED_COMPONENT_STYLES:
        return 'authored-components', True
    if slug in DIAGRAM_COMPONENT_STYLES:
        return 'authored-diagram-components', True
    if slug == 'auto':
        return 'auto-will-pick-component-style', False
    if slug in DATA_ONLY_STYLES:
        return 'film-bespoke-components', True
    return 'film-bespoke-components', True


def _component_label(text, capability):
    return {
        'authored-components': text['component_authored'],
        'authored-diagram-components': text['component_diagram'],
        'film-bespoke-components': text['component_film'],
        'data-labels-only': text['component_data'],
        'generic-only': text['component_generic'],
    }.get(capability, text['component_generic'])


def _component_alternatives(orientation, lang):
    """At least four Film styles that can show the parts.

    Authored components first (orientation order), then an authored
    schematic diagram.
    """
    catalog, _status = _style_registry()
    text = _TEXT[lang]
    slugs = COMPONENT_ALTERNATIVES_VERTICAL \
        if orientation in ('vertical', 'short-form', 'short') \
        else COMPONENT_ALTERNATIVES_HORIZONTAL
    alternatives = []
    for slug in slugs:
        if catalog and slug not in catalog:
            continue
        capability, can_show = _component_capability(slug, orientation)
        alternatives.append({
            'slug': slug,
            'name': (catalog.get(slug) or {}).get('label', slug),
            'mode': 'film',
            'componentCapability': capability,
            'canShowComponents': can_show,
            'componentLabel': _component_label(text, capability),
        })
    return alternatives


# --- style recommendations --------------------------------------------------
# Pools are slugs from the combined catalog (100 styles); status and
# labels are read from the real catalog/film-engines registry at runtime so
# a recommendation can never name a style that does not exist.
_STYLE_POOLS = [
    (('sitcom', 'comedia animada', 'comedia de barrio', 'family guy', 'caricatura para adultos'),
     ('barrio-sitcom', 'scifi-toon', 'rubber-hose', 'midcentury-toon')),
    (('manga', 'comic', 'cómic', 'ilustración', 'illustration', 'comfyui'),
     ('manga-panels', 'comic-history', 'text-flash-cuts', 'watercolor')),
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
# Fillers include the formerly ported styles: Film-only intake
# never excludes them from recommendations.
_STYLE_FILLERS = ('crayon-world', 'brick-toy', 'dataviz', 'risograph',
                  'whiteboard', 'swiss-motion', 'halftone-dossier',
                  'vintage-collage', 'colored-pencil')
_STYLE_LOOK = {
    'barrio-sitcom': ('Comedia animada con personajes originales', 'Animated sitcom with original characters'),
    'manga-panels': ('Viñetas ilustradas de manga', 'Illustrated manga panels'),
    'comic-history': ('Cómic histórico ilustrado', 'Illustrated historical comic'),
    'text-flash-cuts': ('Retratos y cortes tipográficos', 'Portraits and typographic cuts'),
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
                  'quick, colorful microgames'),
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
    'halftone-dossier': ('expediente impreso en semitono',
                         'halftone printed dossier'),
    'vintage-collage': ('collage vintage de recortes',
                        'vintage cut-out collage'),
    'colored-pencil': ('dibujo a lápiz de color',
                       'colored-pencil drawing'),
}

_CATALOG_CACHE = None


def _style_registry():
    """(catalog, film status by slug) from the real templates, cached."""
    global _CATALOG_CACHE
    if _CATALOG_CACHE is None:
        templates = Path(__file__).resolve().parent.parent / 'templates'
        try:
            from lemo_styles import catalog_entries
            catalog = catalog_entries()
            engines = json.loads(
                (templates / 'film-engines.json').read_text(
                    encoding='utf-8'))['styles']
            status = {entry['slug']: entry.get('status')
                      for entry in engines}
        except Exception:
            catalog, status = {}, {}
        _CATALOG_CACHE = (catalog, status)
    return _CATALOG_CACHE


def recommend_styles(topics, orientation=None, mode='film', lang='es',
                     count=4, needs_components=None):
    """At least ``count`` real styles fitting the topic, all Film.

    ``orientation`` accepts vertical/horizontal or a legacy format
    (short-form/long-form). No style is excluded for its old engine
    status -- the formerly ported styles recommend like any other --
    and every recommendation is Film in either orientation. A
    technical-parts topic gets the component styles first, ordered by
    orientation (teardown leads horizontal, cutaway vertical, dataviz
    last), each marked with its component capability.
    """
    catalog, status = _style_registry()
    haystack = ' '.join(topics).lower()
    if needs_components is None:
        needs_components, _terms = detect_component_need({}, topics)
    ordered = []
    if needs_components:
        ordered.extend(_component_styles_for(orientation))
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
    text = _TEXT[lang]
    recommendations = []
    for slug in slugs[:max(count, 4)]:
        look = _STYLE_LOOK.get(slug, ('', ''))
        capability, can_show = _component_capability(slug, orientation)
        recommendations.append({
            'slug': slug,
            'name': (catalog.get(slug) or {}).get('label', slug),
            'reason': look[0] if lang == 'es' else look[1],
            'mode': 'film',
            'modeLabel': text['film'],
            'filmVerified': status.get(slug) in ('verified', 'illustrated'),
            'componentCapability': capability,
            'canShowComponents': can_show,
            'componentLabel': _component_label(text, capability),
            'photo': style_photo(slug),
        })
    return recommendations


def _style_question(text, recommendations, needs_components=False):
    """The style step: 4+ recommended with photo each + sheet link."""
    lines = [text['style_pick']]
    for index, rec in enumerate(recommendations, 1):
        mark = rec['modeLabel']
        if needs_components:
            mark += f"; {rec['componentLabel']}"
        lines.append(f"{index}) {rec['name']} — {rec['reason']} [{mark}]")
        lines.append(f"   ![{rec['name']}]({rec['photo']['rawUrl']})")
    lines.append(f"{len(recommendations) + 1}) {text['style_auto']}")
    lines.append(text['style_all'].format(
        url=STYLES_CONTACT_SHEET['url']))
    if needs_components:
        lines.append(text['capability_line'])
    return '\n'.join(lines)


# Music beds offered at the music step (ids match sound_design.BEDS).
MUSIC_BEDS = (
    ('auto', 'Auto'), ('documentary', 'Documentary'),
    ('corporate', 'Corporate'), ('tech', 'Tech electronic'),
    ('playful', 'Playful'), ('cinematic', 'Cinematic epic'),
    ('lofi', 'Lo-fi'), ('jazz', 'Jazz swing'),
    ('synthwave', 'Retro synthwave'), ('nature', 'Nature ambient'),
    ('mystery', 'Mystery tension'), ('sports', 'Sports energy'),
    ('news', 'News urgent'), ('off', 'Off'),
)


def _next_question(step, step_number, question, options=None,
                   photos=None, contact_sheet=None, answers=None):
    """The single question to send now (EN keys + ES aliases)."""
    options = options or []
    photos = photos or []
    return {
        'step': step, 'paso': step,
        'stepNumber': step_number, 'numero': step_number,
        'question': question, 'pregunta': question,
        'options': options, 'opciones': options,
        'photos': photos, 'fotos': photos,
        'contactSheet': contact_sheet,
        'answers': answers or {}, 'state': answers or {},
    }


def plan_intake(request):
    """Plan one chat request: ONE question at a time, in order.

    Steps, asking only what is missing (given data is skipped):
    1 topic, 2 vertical/horizontal, 3 duration (short/long or exact
    10 s-30 min), 4 style (4+ recommended with photo each + link to
    the original VEZ v0.1.0 preview sheet; pick a number or write a style),
    5 language es/en (Spanish topic suggests Spanish, announced and
    changeable), 6 captions burned/track, 7 music bed Auto/options,
    8 characters/voices when it is a story. Never a grouped round:
    ``questions`` holds at most the single next question and
    ``nextQuestion`` carries {step, question, options, photos,
    contactSheet, answers/state}. Feed ``answers`` back (as the
    request or under 'answers'/'state') with the user's reply to
    continue. Film is the only mode, never asked. When complete, a
    brief summary precedes production.
    """
    if isinstance(request, str):
        request = {'topic': request}
    request = dict(request or {})
    for _key in ('answers', 'state'):
        _prev = request.pop(_key, None)
        if isinstance(_prev, dict):
            for _k, _v in _prev.items():
                request.setdefault(_k, _v)
    topics = _topics_of(request)
    free_text = _free_text(request, topics)
    explicit_language = _explicit_language(request, free_text)
    # Question language and the announced suggestion follow the topic
    # (Spanish topic -> suggest Spanish); a given language wins and
    # is never asked about.
    suggested_language = _language(request, topics)
    lang = explicit_language or suggested_language
    text = _TEXT[lang]
    pending = []  # (step, number, question, options, photos, sheet)
    conflicts = []
    defaults = {}
    needs_components, component_terms = detect_component_need(request, topics)
    mode = 'film'  # always; a requested mode is never asked or offered

    quantity_raw = request.get('quantity', request.get('count'))
    try:
        quantity = int(quantity_raw) if quantity_raw is not None else None
    except (TypeError, ValueError):
        quantity = None
    if not topics:
        pending.append(('topic', 1,
                        text['topic'] if explicit_language
                        else text['topic_neutral'], [], [], None))
    elif quantity is not None and quantity > len(topics):
        pending.append(('topic', 1, text['topics_missing'].format(
            have=len(topics), want=quantity,
            missing=quantity - len(topics)), [], [], None))
    if quantity is None:
        quantity = len(topics)
        defaults['quantity'] = quantity
    elif topics:
        # The topic list is the ground truth; never silently drop a topic.
        quantity = max(quantity, len(topics)) if quantity > len(topics) \
            else len(topics)

    # Duration first, orientation second, style third: one round.
    exact_duration = _parse_duration(request, free_text)
    length_class = _parse_length_class(request, free_text)
    duration_seconds = None
    if exact_duration is not None:
        if story_structure.MIN_DURATION_SECONDS <= exact_duration \
                <= story_structure.MAX_DURATION_SECONDS:
            duration_seconds = exact_duration
            length_class = story_structure.duration_class(duration_seconds)
        else:
            pending.append(('duration', 3, text['duration_range'],
                            [{'id': 'short', 'value': 'short'},
                             {'id': 'long', 'value': 'long'}], [], None))
            length_class = None
    elif length_class is not None:
        duration_seconds = story_structure.DEFAULT_SHORT_SECONDS \
            if length_class == 'short' \
            else story_structure.DEFAULT_LONG_SECONDS
        defaults['durationSeconds'] = duration_seconds
    else:
        pending.append(('duration', 3, text['duration'],
                        [{'id': 'short', 'value': 'short',
                          'label': '10-90s (45s)'},
                         {'id': 'long', 'value': 'long',
                          'label': '>90s-30min (7min)'}], [], None))
    plan = story_structure.duration_plan(duration_seconds, lang) \
        if duration_seconds is not None else None

    orientation = _parse_orientation(request, free_text)
    if orientation is None:
        pending.append(('orientation', 2, text['orientation'],
                        [{'id': 'vertical', 'value': 'vertical',
                          'label': 'Vertical 9:16'},
                         {'id': 'horizontal', 'value': 'horizontal',
                          'label': 'Horizontal 16:9'}], [], None))

    if explicit_language is None:
        pending.append(('language', 5,
                        text['language'] if topics
                        else text['language_neutral'],
                        [{'id': 'es', 'value': 'es', 'label': 'Español'},
                         {'id': 'en', 'value': 'en',
                          'label': 'English'}], [], None))
    # Legacy pipeline format carries dimensions only (vertical ->
    # short-form, horizontal -> long-form); duration is separate.
    fmt = _FORMAT_BY_ORIENTATION.get(orientation)

    style_raw = request.get('style')
    if style_raw is None:
        style_raw = request.get('styleChoice')
    style = str(style_raw or '').strip()
    # Picking a number from the style question resolves to that
    # recommended style (last number = Auto).
    if style.isdigit():
        slugs = request.get('_recommendedStyleSlugs') or [
            rec['slug'] for rec in recommend_styles(
                topics, orientation, lang=lang,
                needs_components=needs_components)]
        pick = int(style)
        style = slugs[pick - 1] if 1 <= pick <= len(slugs) else 'auto'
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
    captions_given = False
    if captions_raw is None:
        captions = 'burned'  # placeholder until answered
        pending.append(('captions', 6, text['captions'],
                        [{'id': 'burned', 'value': 'burned',
                          'recommended': True},
                         {'id': 'selectable', 'value': 'selectable'},
                         {'id': 'none', 'value': 'none'}], [], None))
    else:
        captions = _CAPTION_ALIASES.get(
            str(captions_raw).strip().lower())
        if captions is None:
            pending.append((
                'captions', 6,
                text['captions_invalid'].format(captions=captions_raw)
                + text['captions'],
                [{'id': 'burned', 'value': 'burned',
                  'recommended': True},
                 {'id': 'selectable', 'value': 'selectable'},
                 {'id': 'none', 'value': 'none'}], [], None))
            captions = 'burned'
        else:
            captions_given = True

    music_raw = request.get('music_bed', request.get('musicBed',
                                                     request.get('music')))
    music_given = False
    music = 'auto'  # placeholder until answered
    if music_raw is not None and str(music_raw).strip() != '':
        candidate = str(music_raw).strip().lower()
        if candidate in ('sin música', 'sin musica', 'no music',
                         'none', 'no'):
            candidate = 'off'
        if candidate in dict(MUSIC_BEDS):
            music = candidate
            music_given = True
    if not music_given:
        pending.append(('music', 7, text['music'],
                        [{'id': bed_id, 'value': bed_id, 'label': label,
                          'recommended': bed_id == 'auto'}
                         for bed_id, label in MUSIC_BEDS], [], None))

    # Explicit Auto on a technical-parts topic resolves here, at intake,
    # to the component style that fits the orientation. Illustrations
    # are then adapted automatically; the user is not asked about them.
    auto_resolved_style = None
    if needs_components and style_explicit_auto and orientation is not None:
        auto_resolved_style = _component_styles_for(orientation)[0]
        style = auto_resolved_style
        defaults['style_from_auto'] = style

    recommended_styles = []
    if style_missing or style_invalid:
        recommended_styles = recommend_styles(
            topics, orientation, lang=lang,
            needs_components=needs_components)
        question = _style_question(text, recommended_styles,
                                   needs_components=needs_components)
        if style_invalid:
            question = text['style'].format(
                style=request.get('style')) + '\n' + question
        options = [{'id': rec['slug'], 'number': index,
                    'value': rec['slug'], 'label': rec['name'],
                    'reason': rec['reason'], 'mode': 'film',
                    'photo': rec['photo']}
                   for index, rec in enumerate(recommended_styles, 1)]
        options.append({'id': 'auto',
                        'number': len(recommended_styles) + 1,
                        'value': 'auto', 'label': text['style_auto']})
        pending.append(('style', 4, question, options,
                        [rec['photo'] for rec in recommended_styles],
                        STYLES_CONTACT_SHEET))

    # --- semantic component capability -------------------------------------
    # Film bespoke scene code shows the parts in any style and either
    # orientation (formerly ported styles included), so a chosen style
    # never conflicts and intake never asks a mode question.
    component_styles = _component_styles_for(orientation)
    recommended_component = component_styles[0]
    slug = _style_slug(style)
    if not needs_components:
        selected_capability, can_show = 'not-applicable', False
    elif style_missing or style_invalid:
        selected_capability, can_show = 'pending-style-choice', False
    else:
        selected_capability, can_show = _component_capability(
            slug, orientation)
    capability_line = text['capability_line'] if needs_components else ''
    component_alternatives = _component_alternatives(orientation, lang) \
        if needs_components else []
    semantic_capability = {
        'needsComponents': needs_components,
        'technicalTopic': needs_components,
        'semanticNeed': 'components' if needs_components else None,
        'detectedTerms': component_terms,
        'componentStyles': component_styles if needs_components else [],
        'recommendedComponentStyle':
            recommended_component if needs_components else None,
        'componentAlternatives': component_alternatives,
        # Legacy key kept empty: there is no second mode to alternate to.
        'fastAlternatives': [],
        'selectedStyle': style,
        'selectedStyleCapability': selected_capability,
        'componentCapability': selected_capability,
        'canShowComponents': bool(can_show),
        'filmCanShowComponents': bool(
            needs_components and not style_missing and not style_invalid),
        # Parts are promised only when the selected style can draw them.
        'promiseComponents': bool(needs_components and can_show),
        'autoResolvedStyle': auto_resolved_style,
        'capabilityLine': capability_line,
        'alternative': None,
        'illustrationAdaptation': 'automatic',
        'askUserAboutIllustrations': False,
        'askOnlyFor': ['style-or-orientation-change', 'real-material'],
    }

    # Step 8, only for a story: characters/voices. Declared
    # characters with unknown gender/age ask that; a story with no
    # characters declared asks who they are (or one voice).
    import dialogue as _dialogue
    characters = request.get('characters') or []
    if isinstance(characters, str):
        characters = [] if characters.lower() in (
            'single', 'una sola voz', 'one voice') else [characters]
    single_voice = bool(request.get('singleVoice')
                        or request.get('single_voice')
                        or str(request.get('voices') or '').lower()
                        in ('single', 'una sola voz', 'one voice')
                        or str(request.get('characters') or '').lower()
                        in ('single', 'una sola voz', 'one voice'))
    dialogue_detected = bool(characters) or any(
        _dialogue.detect_dialogue(topic, style) for topic in topics)
    # Step 8 only when it is a story (story words in the topic or
    # declared characters) -- a cartoon style alone is not a story.
    story_detected = bool(characters) or any(
        _dialogue.STORY_WORDS.search(topic) for topic in topics)
    if story_detected and not single_voice:
        unknown = [c.get('name') or c.get('id') for c in characters
                   if isinstance(c, dict) and not (
                       (c.get('gender') or c.get('genero')
                        or c.get('género'))
                       and (c.get('age') or c.get('edad'))
                       and (c.get('appearance') or c.get('apariencia')
                            or c.get('clothing') or c.get('hair')))]
        if unknown:
            pending.append((
                'characters', 8,
                text['characters_unknown'].format(
                    names=', '.join(map(str, unknown))),
                [{'id': 'describe', 'value': 'describe'}], [], None))
        elif not characters:
            pending.append((
                'characters', 8, text['characters'],
                [{'id': 'describe', 'value': 'describe'},
                 {'id': 'single-voice', 'value': 'single'}], [], None))
    dialogue_info = {
        'detected': dialogue_detected,
        'characters': characters,
        'singleVoice': single_voice,
        'casting': ('auto: distinct VoiceStudio voice per character by '
                    'gender/age/language, announced in chat, manual '
                    'override in chat wins' if dialogue_detected else None),
        'askOnlyIfUnknown': ['character-gender', 'character-age'],
    }
    caption_font = str(request.get('caption_font')
                       or request.get('captionFont') or 'auto')
    _dims = {'vertical': (1080, 1920), 'horizontal': (1920, 1080)}.get(orientation)
    normalized = {
        'topics': topics,
        'topic': topics[0] if topics else None,
        'format': fmt,
        'orientation': orientation,
        'width': _dims[0] if _dims else None,
        'height': _dims[1] if _dims else None,
        'dimensions': f'{_dims[0]}x{_dims[1]}' if _dims else None,
        'durationSeconds': duration_seconds,
        'duration_seconds': duration_seconds,
        'lengthClass': length_class,
        'durationClass': length_class,
        'targetWords': plan['targetWords'] if plan else None,
        'wordRange': plan['wordRange'] if plan else None,
        'targetBeats': plan['targetBeats'] if plan else None,
        'beatRange': plan['beatRange'] if plan else None,
        'style': style,
        'captions': captions,
        'caption_font': caption_font,
        'music_bed': music,
        'music_volume': request.get('music_volume', 1),
        'sfx_volume': request.get('sfx_volume', 1),
        'mode': mode,
        'quantity': quantity,
        'language': lang,
        'languageExplicit': explicit_language is not None,
        'languageSuggested': explicit_language is None,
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
            'orientation': orientation,
            'width': _dims[0] if _dims else None,
            'height': _dims[1] if _dims else None,
            'dimensions': f'{_dims[0]}x{_dims[1]}' if _dims else None,
            'durationSeconds': duration_seconds,
            'duration_seconds': duration_seconds,
            'lengthClass': length_class,
            'targetWords': plan['targetWords'] if plan else None,
            'wordRange': plan['wordRange'] if plan else None,
            'targetBeats': plan['targetBeats'] if plan else None,
            'beatRange': plan['beatRange'] if plan else None,
            'captions': captions, 'caption_font': caption_font,
            'music_bed': music,
            'music_volume': request.get('music_volume', 1),
            'sfx_volume': request.get('sfx_volume', 1),
            'mode': mode, 'language': lang,
            'languageExplicit': explicit_language is not None,
            'needs_components': needs_components,
            'semantic_capability': selected_capability,
            'can_show_components': bool(can_show),
            'promise_components':
                semantic_capability['promiseComponents'],
            'dialogue': dialogue_info,
            'characters': characters,
        } for topic in topics],
    }
    if duration_seconds is None:
        duration_label = '?'
    elif duration_seconds < 60:
        duration_label = f'{duration_seconds}s'
    elif duration_seconds % 60 == 0:
        duration_label = f'{duration_seconds // 60}min'
    else:
        duration_label = (f'{duration_seconds // 60}:'
                          f'{duration_seconds % 60:02d}')
    summary = text['summary'].format(
        quantity=quantity, orientation=orientation or '?',
        duration=duration_label, language=lang, style=style,
        captions=captions, music=music)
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
        # The one-line bespoke-parts note rides in the summary the
        # user sees before production starts.
        summary += ' ' + capability_line
    # Answers so far: feed back with the user's reply to continue
    # the sequence without re-asking anything already given.
    answers = {}
    if topics:
        answers['topics'] = topics
    if quantity_raw is not None:
        answers['quantity'] = quantity
    if orientation:
        answers['orientation'] = orientation
    if duration_seconds is not None:
        answers['durationSeconds'] = duration_seconds
    if not style_missing and not style_invalid:
        answers['style'] = style
    pending.sort(key=lambda item: item[1])
    if recommended_styles and pending and pending[0][0] == 'style':
        answers['_recommendedStyleSlugs'] = [
            rec['slug'] for rec in recommended_styles]
    if explicit_language:
        answers['language'] = explicit_language
    if captions_given:
        answers['captions'] = captions
    if music_given:
        answers['music_bed'] = music
    if characters:
        answers['characters'] = characters
    if single_voice:
        answers['singleVoice'] = True
    normalized['answers'] = answers
    normalized['state'] = answers
    normalized['summary'] = summary

    next_question = None
    if pending:
        step, number, question, options, photos, sheet = pending[0]
        next_question = _next_question(
            step, number, question, options, photos, sheet, answers)
    normalized['nextQuestion'] = next_question
    return {
        'complete': not pending,
        # At most ONE question: the next step, never a grouped round.
        'questions': [next_question['question']] if next_question else [],
        'nextQuestion': next_question,
        'answers': answers,
        'state': answers,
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
                'next_step': 'Ask the single nextQuestion, then create a '
                             'new batch with the answers.',
            })
            continue
        try:
            job, waiting = agent_authoring.create_job(
                projects, request['topic'], request['format'],
                request.get('style') or 'auto',
                request.get('captions') or 'burned',
                request.get('caption_font') or 'auto',
                'film',
                request.get('music_bed') or 'auto',
                request.get('music_volume', 1),
                request.get('sfx_volume', 1),
                orientation=request.get('orientation'),
                duration_seconds=request.get('durationSeconds'),
                language=request.get('language'),
                **({'characters': request.get('characters')}
                   if request.get('characters') else {}))
        except (SystemExit, ValueError) as exc:
            jobs.append({
                'job_id': None, 'topic': request.get('topic'),
                'format': request.get('format'),
                'orientation': request.get('orientation'),
                'durationSeconds': request.get('durationSeconds'),
                'language': request.get('language'),
                'style': request.get('style'), 'mode': 'film',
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
            'orientation': job.get('orientation')
            or request.get('orientation'),
            'durationSeconds': job.get('durationSeconds')
            or request.get('durationSeconds'),
            'language': job.get('language') or request.get('language'),
            'captions': job['captions'], 'mode': job.get('mode') or 'film',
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
        # Defaults for columns old dashboard DBs do not have. An old
        # fast/short/long job keeps its stored mode/format as history;
        # orientation derives from the legacy format, duration and
        # language stay unknown (None) instead of being invented.
        job['mode'] = row.get('mode') or job.get('mode') or 'fast'
        job['caption_font'] = row.get('caption_font') \
            or job.get('caption_font') or 'auto'
        job['music_bed'] = row.get('music_bed') \
            or job.get('music_bed') or 'auto'
        job['orientation'] = row.get('orientation') \
            or job.get('orientation') or {
                'short-form': 'vertical',
                'long-form': 'horizontal'}.get(job.get('format'))
        job['durationSeconds'] = row.get('duration_seconds') \
            or row.get('durationSeconds') or job.get('durationSeconds')
        job['language'] = row.get('language') or job.get('language')
    elif job.get('job_id'):
        job['status'] = 'missing'
        job.setdefault('stage', 'Job row not found in queue DB')
    job.setdefault('mode', 'fast')
    job.setdefault('orientation', {
        'short-form': 'vertical',
        'long-form': 'horizontal'}.get(job.get('format')))
    job.setdefault('durationSeconds', None)
    job.setdefault('language', None)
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
    mode/music/caption_font/orientation/duration/language columns:
    old fast/short/long jobs report as stored, without breaking.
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
        detail = [str(job.get('orientation') or job.get('format')),
                  str(job.get('style')),
                  str(job.get('mode') or 'fast')]
        if job.get('durationSeconds'):
            detail.append(f"{job['durationSeconds']}s")
        if job.get('language'):
            detail.append(str(job['language']))
        lines.append(
            f"- [{job.get('status')}] {job.get('topic')} "
            f"({', '.join(detail)})"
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
    for key in ('format', 'style', 'captions', 'orientation',
                'duration', 'length_class', 'language',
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
                                             'long-form', 'vertical',
                                             'horizontal'],
                        help='Legacy: short/long = duration class, '
                             'vertical/horizontal = orientation')
    parser.add_argument('--orientation',
                        choices=['vertical', 'horizontal'])
    parser.add_argument('--duration',
                        help='Exact duration, e.g. "45 segundos", '
                             '"3 minutos", "1:30", "media hora"')
    parser.add_argument('--length-class', dest='length_class',
                        choices=['short', 'long', 'corto', 'largo'],
                        help='short = 10-90s (default 45s), '
                             'long = over 90s to 30min (default 7min)')
    parser.add_argument('--style')
    parser.add_argument('--captions')
    parser.add_argument('--mode', choices=['fast', 'film'],
                        help=argparse.SUPPRESS)  # compat; always film
    parser.add_argument('--music-bed', dest='music_bed')
    parser.add_argument('--caption-font', dest='caption_font')
    parser.add_argument('--quantity', type=int)
    parser.add_argument('--language', '--idioma', dest='language',
                        choices=['es', 'en', 'español', 'english',
                                 'inglés'],
                        help='Video/audio language: es or en')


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
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
    sys.exit(main())
