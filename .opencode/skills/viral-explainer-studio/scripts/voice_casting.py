#!/usr/bin/env python3
"""Multi-voice casting for VES from local VoiceStudio profiles.

The module is deliberately self-contained (standard library only) and does
not synthesize anything.  It reads the profile list exposed by VoiceStudio's
``GET /profiles`` endpoint -- or an injected equivalent, which is how tests
and other callers supply mock profiles -- infers what each profile actually
says about itself, and assigns one distinct profile per character.

Inference rules (never invent):

* Gender is ``hombre`` / ``mujer`` / ``neutro`` or ``None`` when the profile
  does not support a conclusion.  ``neutro`` is only returned for an explicit
  neutral / androgynous / non-binary signal; silence is ``None``, not neutral.
* Age group is ``child`` / ``young`` / ``adult`` / ``elderly`` or ``None``.
* Language is an ISO-ish code (``es``, ``en``, ...) or ``None``.  A Spanish
  *name* is not evidence of a Spanish *voice*; only language metadata, or an
  explicit language word in the name/description, counts.
* Every inferred attribute carries a confidence in ``[0, 1]`` and evidence
  strings naming the source field and the matched term.  Strong conflicting
  signals yield ``None`` instead of a guess.

Selection rules:

* Auto-selection is deterministic (same inputs, same cast, regardless of the
  order profiles arrive in) and globally optimal: profiles are distinct per
  character, gender must match exactly, language must match exactly when one
  is requested (a Spanish video never silently gets an English -- or
  unknown-language -- voice), and among matching profiles the closest age
  group wins.
* ``El Narrador - Ingles`` is reserved for the narrator character and is never
  auto-assigned to anyone else.  A Spanish narrator is cast from Spanish
  profiles instead (a Spanish default such as ``El Narrador - Espanol`` when
  it exists), never from the English narrator.
* When no profile fits, casting fails with a ``voice_creation`` proposal per
  uncast character: the exact options to select in VoiceStudio's voice
  creator / default voices (language, gender, age, description, name) and
  the choices to offer in chat.  The repo-verified local API only creates
  clone profiles (``POST /profiles`` multipart ``name`` + ``language`` +
  ``kind=clone`` + ``ref_audio``; see ``install_bundled_voice.py``) -- there
  is no documented designed-voice creation by gender/age/language options,
  so VES never guess-creates one; creation is a confirmed user step in
  VoiceStudio, verified afterwards by re-listing ``GET /profiles``.
* An explicit override (per character or via the ``overrides`` mapping) always
  wins, including over the narrator reservation and gender matching.  An
  override naming a profile that does not exist is an error, never a silent
  substitution.
* If no gender-correct profile is available for a character, casting fails
  with :class:`CastingError` listing the non-opposite options (neutral /
  unknown-gender profiles the user may explicitly override to).  The opposite
  gender is never assigned automatically.

CLI::

    python voice_casting.py cast --characters characters.json
    python voice_casting.py cast --characters characters.json \
        --profiles-file profiles.json --language en
    python voice_casting.py cast --characters-json '[{"name": "Maria", ...}]' \
        --base-url http://127.0.0.1:3900

Characters JSON is a list (or ``{"characters": [...]}``, or a mapping of
name -> spec).  Each character may carry ``id``/``name``, ``gender`` (or
``genero``/``sex``; ``hombre``/``mujer``/``neutro`` or English equivalents),
``age``/``age_group``/``edad`` (a group label or a number of years),
``language``/``idioma``, ``role`` (``"narrator"`` reserves the narrator
voice), a free-text ``description``, and an override under ``voice_override``
/ ``override`` / ``profile_id`` / ``profile_name`` / ``voice``.
"""
import argparse
import ipaddress
import inspect
import json
import os
import re
import sys
import unicodedata
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit

__all__ = [
    'AGE_GROUPS',
    'GENDERS',
    'LANGUAGE_LABELS',
    'NARRATOR_NAME',
    'NARRATOR_NAME_ES',
    'CastingError',
    'cast_voices',
    'classify_profile',
    'fetch_profiles',
    'load_profiles',
    'main',
    'normalize_age_group',
    'normalize_gender',
    'normalize_language',
    'propose_voice_creation',
    'tts_language_name',
]

NARRATOR_NAME = 'El Narrador - Ingles'
NARRATOR_NAME_ES = 'El Narrador - Espanol'
# VoiceStudio profile/TTS language labels for the supported pipeline
# languages (the ``language`` field value, e.g. on POST /generate).
LANGUAGE_LABELS = {'es': 'Spanish', 'en': 'English'}
DEFAULT_BASE_URL = 'http://127.0.0.1:3900'
GENDERS = ('hombre', 'mujer', 'neutro')
AGE_GROUPS = ('child', 'young', 'adult', 'elderly')
_AGE_INDEX = {name: i for i, name in enumerate(AGE_GROUPS)}


class CastingError(ValueError):
    """Casting cannot be completed honestly; ``details`` lists the options."""

    def __init__(self, message, details=None):
        super().__init__(message)
        self.details = details or {}


# --------------------------------------------------------------------------
# Text normalization helpers
# --------------------------------------------------------------------------

def _fold(text):
    """Lowercase, strip accents, and reduce to space-separated word tokens."""
    text = unicodedata.normalize('NFKD', str(text or ''))
    text = ''.join(ch for ch in text if not unicodedata.combining(ch))
    text = text.lower().replace('-', ' ').replace('_', ' ').replace('/', ' ')
    text = re.sub(r'[^a-z0-9 ]+', ' ', text)
    return re.sub(r'\s+', ' ', text).strip()


def _tokens(text):
    folded = _fold(text)
    return folded.split(' ') if folded else []


def _has_phrase(folded_text, phrase):
    return (' ' + phrase + ' ') in (' ' + folded_text + ' ')


def _first_phrase(folded_text, phrases):
    for phrase in phrases:
        if _has_phrase(folded_text, phrase):
            return phrase
    return None


# --------------------------------------------------------------------------
# Vocabularies
# --------------------------------------------------------------------------

_GENDER_VALUES = {
    'hombre': 'hombre', 'masculino': 'hombre', 'masculina': 'hombre',
    'male': 'hombre', 'man': 'hombre', 'masculine': 'hombre', 'm': 'hombre',
    'varon': 'hombre', 'caballero': 'hombre',
    'mujer': 'mujer', 'femenino': 'mujer', 'femenina': 'mujer',
    'female': 'mujer', 'woman': 'mujer', 'feminine': 'mujer', 'f': 'mujer',
    'dama': 'mujer',
    'neutro': 'neutro', 'neutra': 'neutro', 'neutral': 'neutro',
    'androgino': 'neutro', 'androgina': 'neutro', 'androgynous': 'neutro',
    'nonbinary': 'neutro', 'non binary': 'neutro', 'no binario': 'neutro',
    'no binaria': 'neutro', 'gender neutral': 'neutro',
    'genero neutro': 'neutro', 'n': 'neutro',
}

# Explicit gender terms usable inside a name or description.  Neutral terms
# require a voice/gender qualifier in free text ("neutral tone" describes a
# delivery, not a gender), so they are matched as phrases only.
_GENDER_TERMS = {
    'hombre': (
        'hombre', 'masculino', 'masculina', 'male', 'man', 'men', 'boy',
        'padre', 'father', 'abuelo', 'grandfather', 'grandpa', 'hijo', 'son',
        'hermano', 'brother', 'senor', 'don', 'mr', 'mister', 'narrador',
        'locutor', 'actor', 'caballero', 'varon', 'el narrador',
    ),
    'mujer': (
        'mujer', 'femenino', 'femenina', 'female', 'woman', 'women', 'girl',
        'madre', 'mother', 'abuela', 'grandmother', 'grandma', 'hija',
        'daughter', 'hermana', 'sister', 'senora', 'senorita', 'dona', 'mrs',
        'miss', 'ms', 'narradora', 'locutora', 'actriz', 'dama',
        'la narradora',
    ),
    'neutro': (
        'voz neutra', 'voz neutro', 'neutral voice', 'gender neutral',
        'genero neutro', 'androgino', 'androgina', 'androgynous',
        'nonbinary', 'non binary', 'no binario', 'no binaria',
    ),
}

_AGE_TERMS = {
    # Order matters when scanning: check the specific phrases first so that
    # "adulto mayor" is elderly (not adult) and "young adult" is young.
    'elderly': (
        'elderly', 'anciano', 'anciana', 'adulto mayor', 'adulta mayor',
        'persona mayor', 'tercera edad', 'abuelo', 'abuela', 'grandfather',
        'grandmother', 'grandpa', 'grandma', 'old man', 'old woman',
        'senior citizen', 'octogenario', 'octogenaria', 'octogenarian',
        'septuagenario', 'septuagenaria', 'septuagenarian', 'nonagenario',
        'nonagenaria', 'viejo', 'vieja',
    ),
    'child': (
        'child', 'kid', 'nino', 'nina', 'infantil', 'preteen',
        'preadolescente', 'little boy', 'little girl', 'children',
    ),
    'young': (
        'young adult', 'young', 'youth', 'teenager', 'teen', 'adolescent',
        'adolescente', 'joven', 'juvenil', 'veinteanero', 'veinteanera',
        'twenty something', 'in his 20s', 'in her 20s', 'in their 20s',
        'in his teens', 'in her teens', 'in their teens',
    ),
    'adult': (
        'adult', 'adulto', 'adulta', 'middle aged', 'mediana edad',
        'treintanero', 'treintanera', 'cuarentanero', 'cuarentanera',
        'cincuentanero', 'cincuentanera', 'thirty something',
        'forty something', 'fifty something', 'grown man', 'grown woman',
        'in his 30s', 'in her 30s', 'in their 30s', 'in his 40s',
        'in her 40s', 'in their 40s', 'in his 50s', 'in her 50s',
        'in their 50s',
    ),
}
_AGE_SCAN_ORDER = ('elderly', 'child', 'young', 'adult')

_LANGUAGE_VALUES = {
    'es': 'es', 'spa': 'es', 'espanol': 'es', 'spanish': 'es',
    'castellano': 'es', 'castilian': 'es',
    'en': 'en', 'eng': 'en', 'ingles': 'en', 'english': 'en',
    'pt': 'pt', 'por': 'pt', 'portugues': 'pt', 'portuguese': 'pt',
    'fr': 'fr', 'fra': 'fr', 'frances': 'fr', 'french': 'fr',
    'de': 'de', 'deu': 'de', 'aleman': 'de', 'german': 'de',
    'it': 'it', 'ita': 'it', 'italiano': 'it', 'italian': 'it',
    'ca': 'ca', 'cat': 'ca', 'catalan': 'ca',
    'gl': 'gl', 'gallego': 'gl', 'galician': 'gl',
    'nl': 'nl', 'holandes': 'nl', 'dutch': 'nl',
    'ja': 'ja', 'japones': 'ja', 'japanese': 'ja',
    'ko': 'ko', 'coreano': 'ko', 'korean': 'ko',
    'zh': 'zh', 'chino': 'zh', 'chinese': 'zh', 'mandarin': 'zh',
    'ar': 'ar', 'arabe': 'ar', 'arabic': 'ar',
    'hi': 'hi', 'hindi': 'hi',
    'ru': 'ru', 'ruso': 'ru', 'russian': 'ru',
}
# Language words strong enough to count inside a name/description.  Bare
# two-letter codes are excluded: "en" is a Spanish preposition, not English.
_LANGUAGE_TERMS = {
    term: code for term, code in _LANGUAGE_VALUES.items() if len(term) > 2
}

# Common Spanish/English first names.  Names used for more than one gender
# live in _AMBIGUOUS_NAMES and yield no conclusion on their own.
_MALE_NAMES = frozenset(_fold(name) for name in """
Alejandro Alfonso Alfredo Álvaro Andrés Antonio Armando Arturo Carlos César
Cristian Daniel David Diego Eduardo Emilio Enrique Ernesto Esteban Federico
Felipe Fernando Francisco Gabriel Gerardo Gonzalo Guillermo Gustavo Héctor
Heriberto Hugo Ignacio Iván Javier Jesús Joaquín Jorge José Juan Julio
Leonardo Lorenzo Lucas Luis Manuel Marcelo Marcos Mario Martín Mateo
Mauricio Miguel Nicolás Omar Óscar Pablo Pedro Rafael Ramiro Ramón Raúl
Ricardo Roberto Rodrigo Rogelio Rubén Salvador Samuel Santiago Sebastián
Sergio Tomás Vicente Víctor Aaron Adam Alan Albert Alexander Andrew Anthony
Arthur Benjamin Bernard Brian Bruce Carl Charles Christian Christopher
Clarence Dennis Donald Douglas Earl Edward Edwin Eric Ernest Eugene Frank
Frederick Gary George Gerald Gregory Harold Harry Henry Herbert Jack James
Jason Jeffrey Jeremy Jerome Jerry Jimmy John Johnny Jonathan Joseph Joshua
Justin Keith Kenneth Kevin Larry Lawrence Leonard Leroy Lester Louis Marcus
Mark Marshall Marvin Matthew Michael Nathan Nicholas Noah Oliver Patrick Paul
Peter Philip Randall Randy Raymond Richard Robert Roger Ronald Roy Russell
Ryan Scott Sean Seth Shane Shawn Stanley Stephen Steve Steven Terrence
Theodore Thomas Timothy Todd Tommy Tony Travis Vincent Walter Wayne William
Willie Zachary Elijah Isaiah Jonah Ezra Micah Jacob Brandon
""".split())

_FEMALE_NAMES = frozenset(_fold(name) for name in """
Adriana Alejandra Alicia Alma Amalia Ana Andrea Ángela Antonia Araceli
Beatriz Belén Blanca Carla Carmen Carolina Catalina Cecilia Celia Claudia
Concepción Cristina Daniela Diana Dolores Elena Elisa Elvira Emilia
Esperanza Estela Eugenia Eva Fernanda Francisca Gabriela Guadalupe Inés
Irene Isabel Josefa Juana Julia Juliana Laura Leonor Leticia Lidia Liliana
Lourdes Lucía Luisa Magdalena Manuela Margarita María Mariana Maribel Marina
Marta Mercedes Micaela Milagros Miriam Mónica Natalia Noa Nuria Olga Paloma
Paola Patricia Paula Pilar Raquel Rebeca Regina Remedios Renata Rocío Rosa
Rosario Roxana Sandra Sara Silvia Sofía Soledad Sonia Susana Teresa
Valentina Valeria Vanessa Verónica Victoria Virginia Yolanda Abigail Alice
Amanda Amber Amy Anna Anne Annette Annie April Ashley Audrey Barbara
Beatrice Becky Belinda Bernice Bertha Bessie Betty Beverly Bonnie Brenda
Bridget Brittany Carol Caroline Carolyn Carrie Catherine Cathy Charlene
Charlotte Cheryl Christina Christine Cindy Clara Colleen Connie Crystal
Cynthia Daisy Danielle Daphne Darlene Dawn Debra Delores Denise Desiree
Diane Dianne Donna Dora Doris Dorothy Edith Edna Eileen Elaine Eleanor
Elizabeth Ella Ellen Elsa Emily Emma Erica Erika Erin Esther Ethel Eunice
Evelyn Faith Fannie Felicia Flora Florence Frances Gail Geneva Georgia
Geraldine Gina Ginger Gladys Glenda Gloria Grace Gwendolyn Hannah Harriet
Hattie Hazel Heather Helen Henrietta Hilda Holly Ida Inez Iris Irma
Jacqueline Jane Janet Janice Janis Jasmine Jean Jeanette Jennifer Jenny
Jessica Jill Joan Joanna Joanne Jodi Johanna Jolene Josephine Joyce Juanita
Judith Judy Julie June Kara Karen Karina Karla Kate Katherine Kathleen
Kathryn Kathy Katie Katrina Kay Keisha Kelli Kellie Kelsey Kim Kimberly
Kristen Kristin Kristina Kristine Krystal Lana Lara Latoya Lauren Laurie
Leah Leann Lela Lelia Lena Leona Leonora Lesa Lessie Leta Letha Lettie Lexie
Liana Libby Lida Lilla Lillian Lillie Lilly Lily Lina Linda Linnea Lisa
Lisabeth Lisbeth Lise Lisette Lisha Lisia Lisina Lisinda Mary Sarah Susan
Nancy Pamela Michelle Melissa Deborah Stephanie Rebecca Sharon Shirley Angela
Nicole Samantha Rachel Ruth Olivia Megan Martha Madison Theresa Rose Marilyn
Natalie Sophia Alexis Lori Kayla
""".split())

_AMBIGUOUS_NAMES = frozenset(_fold(name) for name in """
Alex Ángel Ariel Avery Blair Cameron Casey Charlie Chris Cris Dana Devon Drew
Ellis Emerson Finley Guadalupe Harper Jamie Jordan Jules Kai Kelly Kerry Lee
Leslie Logan Lou Marion Morgan Pat Peyton Quinn Reese Riley Robin Rowan Sam
Sandy Shannon Skyler Sydney Taylor Terry Tracy Val Vic Jesse Jody Lindsay
Lindsey
""".split())

# Generic profile-name words: a name built only from these is not a person
# name, so the -a/-o ending heuristic must not fire on it ("Estudio",
# "Voz Clara" is descriptive, not a woman named Clara unless Clara is known).
_GENERIC_NAME_WORDS = frozenset(_fold(name) for name in """
voz voice clone clon perfil profile estudio studio audio narrador narradora
narrator locutor locutora speaker ingles english espanol spanish castellano
principal main default bundled synthetic sintetico sintetica nuevo nueva new
test prueba demo sample ejemplo personaje character hombre mujer male female
joven young adulto adulta adult anciano anciana elderly nino nina child
neutro neutra neutral claro clara grave agudo aguda suave fuerte calido
calida warm deep soft bright
""".split())

# Person names whose ending would mislead the -a/-o heuristic.
_ENDING_EXCEPTIONS = frozenset(_fold(name) for name in """
Luca Joshua Elijah Isaiah Jonah Ezra Micah Rocío Consuelo Amparo Rosario
Socorro Milagro
""".split())


# --------------------------------------------------------------------------
# Normalizers for explicit values (metadata fields / character requests)
# --------------------------------------------------------------------------

def normalize_gender(value):
    """Canonical ``hombre``/``mujer``/``neutro`` for an explicit value, else None."""
    if value is None:
        return None
    folded = _fold(value)
    if folded in _GENDER_VALUES:
        return _GENDER_VALUES[folded]
    for gender in GENDERS:
        if _first_phrase(folded, _GENDER_TERMS[gender]):
            return gender
    return None


def _age_group_for_years(years):
    if years is None or years < 0 or years > 130:
        return None
    if years < 13:
        return 'child'
    if years < 30:
        return 'young'
    if years < 65:
        return 'adult'
    return 'elderly'


def normalize_age_group(value):
    """Canonical age group for a label or a number of years, else None."""
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return _age_group_for_years(float(value))
    folded = _fold(value)
    if folded in _AGE_INDEX:
        return folded
    # "72", "72 anos", "age 72", "60 70" (a range: use its midpoint).
    numbers = [float(n) for n in re.findall(r'\d+(?:\.\d+)?', folded)]
    if numbers and re.fullmatch(r'[\d\s.]+(anos|years|year|yo|y o|age|edad)?',
                                 folded):
        return _age_group_for_years(sum(numbers) / len(numbers))
    match = re.search(r'\b(\d{1,3})\s*(?:anos|years old|yo)\b', folded)
    if match:
        return _age_group_for_years(float(match.group(1)))
    for group in _AGE_SCAN_ORDER:
        if _first_phrase(folded, _AGE_TERMS[group]):
            return group
    return None


def normalize_language(value):
    """Canonical language code for an explicit value, else None."""
    if value is None:
        return None
    folded = _fold(value)
    if folded in _LANGUAGE_VALUES:
        return _LANGUAGE_VALUES[folded]
    # Locale forms: en US, es 419, pt BR (folded from en-US etc.).
    first = folded.split(' ')[0] if folded else ''
    if first in _LANGUAGE_VALUES and len(folded.split(' ')) <= 2:
        return _LANGUAGE_VALUES[first]
    for term, code in sorted(_LANGUAGE_TERMS.items()):
        if _has_phrase(folded, term):
            return code
    return None


def tts_language_name(value):
    """VoiceStudio language label (``Spanish``/``English``) for es|en input.

    Accepts codes and names (``es``, ``Español``, ``en-US``...).  Returns
    ``None`` for anything outside the supported pipeline languages.
    """
    return LANGUAGE_LABELS.get(normalize_language(value))


_GENDER_LABELS = {'hombre': 'hombre (male)', 'mujer': 'mujer (female)',
                  'neutro': 'neutro (neutral)'}
_AGE_LABELS = {'child': 'child (niño/niña)', 'young': 'young (joven)',
               'adult': 'adult (adulto/a)', 'elderly': 'elderly (mayor)'}
_LANGUAGE_NATIVE = {'es': 'español', 'en': 'English'}


def propose_voice_creation(request):
    """Needs-confirmation proposal for creating the missing voice.

    ``request`` is a character dict (or an internal request with
    name/gender/age_group/language/is_narrator).  Nothing is created here:
    the local API verified in this repo only clones from reference audio,
    so a designed/default voice is created by the user in VoiceStudio with
    these exact selections, then verified by re-listing profiles.  The chat
    agent presents ``chat_options`` and waits for the user's choice.
    """
    name = str(request.get('name') or request.get('id') or 'Personaje')
    gender = normalize_gender(request.get('gender'))
    age_group = normalize_age_group(
        request.get('age_group') or request.get('age'))
    language = normalize_language(request.get('language')) or 'es'
    label = LANGUAGE_LABELS.get(language, language)
    native = _LANGUAGE_NATIVE.get(language, label)
    is_narrator = bool(request.get('is_narrator')
                       or _fold(request.get('role') or '') in _NARRATOR_ROLES
                       or 'narrador' in _tokens(name)
                       or 'narradora' in _tokens(name))
    if is_narrator and language == 'es':
        proposed_name = NARRATOR_NAME_ES
    elif is_narrator and language == 'en':
        proposed_name = NARRATOR_NAME
    else:
        proposed_name = '%s - %s' % (name, 'Espanol' if language == 'es'
                                     else 'English')
    description_bits = [b for b in (
        _GENDER_LABELS.get(gender), _AGE_LABELS.get(age_group),
        'voz en %s' % native if language == 'es'
        else '%s voice' % label) if b]
    description = ', '.join(description_bits)
    gender_step = ('género %s' % _GENDER_LABELS[gender]) if gender else \
        'el género que prefieras'
    age_step = ('edad %s' % _AGE_LABELS[age_group]) if age_group else \
        'la edad que prefieras'
    return {
        'character': name,
        'character_id': request.get('id', name),
        'needs_confirmation': True,
        'reason': ('no VoiceStudio profile matches %s (gender=%s, age=%s, '
                   'language=%s); another-language voice is never assigned '
                   'silently' % (name, gender, age_group, language)),
        'proposed_profile': {
            'name': proposed_name,
            'language': label,
            'language_code': language,
            'gender': gender,
            'age_group': age_group,
            'description': description,
        },
        'api': {
            'supported': False,
            'evidence': (
                'repo-verified local API creates clone profiles only: '
                'POST /profiles multipart name+language+kind=clone+'
                'ref_audio(+ref_text) (scripts/install_bundled_voice.py); '
                'no documented kind/gender/age/design options exist, so '
                'VES does not guess-create a designed profile'),
        },
        'voicestudio_steps': [
            'Abre VoiceStudio y entra al creador/diseñador de voces (o a '
            'las voces por defecto) para crear un perfil nuevo.',
            'Selecciona idioma %s (%s), %s y %s.'
            % (label, native, gender_step, age_step),
            'Si pide descripción/instruct, escribe: "%s".' % description,
            'Guarda el perfil con el nombre exacto "%s".' % proposed_name,
            'Dime "listo" en el chat: vuelvo a listar GET /profiles, '
            'verifico que el perfil existe en %s y reintento el casting '
            'sin cambiar ninguna otra voz.' % label,
        ],
        'chat_options': [
            'Crear la voz en VoiceStudio con estas opciones y decir '
            '"listo" para verificarla y seguir.',
            'Escoger explícitamente un perfil existente de la lista de '
            'opciones (override consciente, aunque su idioma/género no '
            'sea el pedido).',
            'Cambiar el idioma del video o las características del '
            'personaje y volver a castear.',
        ],
    }


# --------------------------------------------------------------------------
# Signal combination
# --------------------------------------------------------------------------

class _Signal:
    __slots__ = ('value', 'confidence', 'evidence')

    def __init__(self, value, confidence, evidence):
        self.value = value
        self.confidence = confidence
        self.evidence = evidence


def _combine(signals):
    """Merge signals for one attribute into (value, confidence, evidence).

    Agreeing signals raise confidence; two strong signals that disagree
    produce ``None`` -- the honest answer -- rather than a coin flip.
    """
    if not signals:
        return None, 0.0, []
    by_value = {}
    for signal in signals:
        by_value.setdefault(signal.value, []).append(signal)
    ranked = sorted(
        by_value.items(),
        key=lambda item: (-max(s.confidence for s in item[1]), str(item[0])),
    )
    evidence = []
    for _value, group in ranked:
        for signal in sorted(group, key=lambda s: -s.confidence):
            if signal.evidence not in evidence:
                evidence.append(signal.evidence)
    top_value, top_group = ranked[0]
    top_conf = max(s.confidence for s in top_group)
    if len(ranked) > 1:
        second_conf = max(s.confidence for s in ranked[1][1])
        if second_conf >= 0.75 and top_conf - second_conf <= 0.12:
            evidence.append(
                'conflicting signals for %s vs %s; left unknown'
                % (top_value, ranked[1][0]))
            return None, 0.0, evidence
    confidence = top_conf
    for _extra in range(len(top_group) - 1):
        confidence = 1.0 - (1.0 - confidence) * 0.7
    return top_value, round(min(confidence, 0.99), 3), evidence


def _term_signals(folded_text, terms_by_value, confidence, source):
    signals = []
    for value, terms in terms_by_value.items():
        term = _first_phrase(folded_text, terms)
        if term:
            signals.append(_Signal(
                value, confidence, "%s: '%s'" % (source, term)))
    return signals


def _name_gender_signals(name):
    """Gender signals from a profile/character name (terms, names, endings)."""
    folded = _fold(name)
    if not folded:
        return []
    signals = _term_signals(folded, _GENDER_TERMS, 0.85, 'name')
    tokens = [t for t in folded.split(' ') if t not in _GENERIC_NAME_WORDS]
    # Only the first known given name counts: later tokens are usually a
    # second given name or a surname ("María José" is a woman, "José María"
    # a man, "Mary James" is not evidence of a man).
    for position, token in enumerate(tokens):
        if token in _AMBIGUOUS_NAMES:
            continue
        if token in _MALE_NAMES:
            gender = 'hombre'
        elif token in _FEMALE_NAMES:
            gender = 'mujer'
        else:
            continue
        signals.append(_Signal(
            gender, 0.8 if position == 0 else 0.75,
            "name: known %s name '%s'" % (gender, token)))
        break
    if not signals and tokens:
        first = tokens[0]
        # Spanish-style ending heuristic, only for person-like names: a
        # single unknown token ending in -a/-o ("Ximena", "Rodrigo" is
        # known anyway).  Low confidence: it is a heuristic, not a fact.
        if (len(first) >= 3 and first.isalpha()
                and first not in _ENDING_EXCEPTIONS
                and first not in _AMBIGUOUS_NAMES):
            if first.endswith('a'):
                signals.append(_Signal(
                    'mujer', 0.55,
                    "name: '%s' ends in -a (weak heuristic)" % first))
            elif first.endswith('o'):
                signals.append(_Signal(
                    'hombre', 0.55,
                    "name: '%s' ends in -o (weak heuristic)" % first))
    return signals


def _age_signals_from_text(folded_text, confidence, source):
    signals = []
    match = re.search(r'\b(\d{1,3})\s*(?:anos|years old|yo)\b', folded_text)
    if match:
        group = _age_group_for_years(float(match.group(1)))
        if group:
            signals.append(_Signal(
                group, confidence,
                "%s: '%s anos/years'" % (source, match.group(1))))
    found = {}
    for group in _AGE_SCAN_ORDER:
        term = _first_phrase(folded_text, _AGE_TERMS[group])
        if term:
            found[group] = term
    # "adulto mayor" / "young adult" contain "adulto"/"adult" without
    # claiming the adult group; every other co-occurring age term is a real
    # signal, so contradictions surface as a conflict in _combine.
    if found.get('elderly') in ('adulto mayor', 'adulta mayor'):
        found.pop('adult', None)
    if found.get('young') == 'young adult':
        found.pop('adult', None)
    for group in _AGE_SCAN_ORDER:
        if group in found:
            signals.append(_Signal(
                group, confidence, "%s: '%s'" % (source, found[group])))
    return signals


def _language_signals_from_text(folded_text, confidence, source):
    signals = []
    for term, code in sorted(_LANGUAGE_TERMS.items()):
        if _has_phrase(folded_text, term):
            signals.append(_Signal(
                code, confidence, "%s: '%s'" % (source, term)))
    return signals


# --------------------------------------------------------------------------
# Profile classification
# --------------------------------------------------------------------------

_GENDER_KEYS = ('gender', 'sex', 'genero', 'voice_gender', 'voiceGender')
_AGE_KEYS = ('age', 'age_group', 'ageGroup', 'edad', 'voice_age', 'voiceAge')
_LANGUAGE_KEYS = ('language', 'lang', 'locale', 'idioma', 'voice_language',
                  'voiceLanguage')
_DESCRIPTION_KEYS = ('description', 'desc', 'instruct', 'instructions',
                     'notes', 'note', 'bio', 'about', 'tags', 'tag',
                     'characteristics', 'traits')
_METADATA_KEYS = ('metadata', 'meta', 'attributes', 'attrs', 'properties')


def _profile_fields(profile):
    """Split a raw profile dict into explicit fields and descriptive text."""
    explicit = {'gender': [], 'age_group': [], 'language': []}
    descriptions = []

    def visit(mapping, prefix):
        if not isinstance(mapping, dict):
            return
        for key, value in mapping.items():
            label = '%s.%s' % (prefix, key) if prefix else str(key)
            if key in _GENDER_KEYS and value not in (None, ''):
                gender = normalize_gender(value)
                if gender:
                    explicit['gender'].append(_Signal(
                        gender, 0.98, "%s=%r" % (label, value)))
            elif key in _AGE_KEYS and value not in (None, ''):
                group = normalize_age_group(value)
                if group:
                    explicit['age_group'].append(_Signal(
                        group, 0.98, "%s=%r" % (label, value)))
            elif key in _LANGUAGE_KEYS and value not in (None, ''):
                code = normalize_language(value)
                if code:
                    explicit['language'].append(_Signal(
                        code, 0.98, "%s=%r" % (label, value)))
            elif key in _DESCRIPTION_KEYS and value not in (None, ''):
                if isinstance(value, (list, tuple)):
                    text = ' '.join(str(item) for item in value)
                else:
                    text = str(value)
                if text.strip():
                    descriptions.append((label, text))
            elif key in _METADATA_KEYS and isinstance(value, dict):
                visit(value, label)

    visit(profile, '')
    return explicit, descriptions


def classify_profile(profile):
    """Infer gender / age group / language for one VoiceStudio profile.

    ``profile`` is a dict as returned by ``GET /profiles`` (``id``, ``name``,
    ``language``, optionally ``description``/``instruct``/``metadata``...).
    Unknown attributes are ``None`` with confidence ``0.0``; nothing is
    invented.  The result is JSON-serializable.
    """
    if not isinstance(profile, dict):
        raise CastingError('profile must be an object, got %r' % (profile,))
    profile_id = profile.get('id', profile.get('profile_id'))
    name = profile.get('name', profile.get('voiceName', ''))
    name = str(name or '')
    explicit, descriptions = _profile_fields(profile)

    gender_signals = list(explicit['gender'])
    age_signals = list(explicit['age_group'])
    language_signals = list(explicit['language'])

    folded_name = _fold(name)
    gender_signals += _name_gender_signals(name)
    age_signals += _age_signals_from_text(folded_name, 0.85, 'name')
    language_signals += _language_signals_from_text(folded_name, 0.85, 'name')

    for label, text in descriptions:
        folded = _fold(text)
        gender_signals += _term_signals(folded, _GENDER_TERMS, 0.9, label)
        age_signals += _age_signals_from_text(folded, 0.9, label)
        language_signals += _language_signals_from_text(folded, 0.85, label)

    gender, gender_conf, gender_ev = _combine(gender_signals)
    age_group, age_conf, age_ev = _combine(age_signals)
    language, language_conf, language_ev = _combine(language_signals)

    known = [c for c in (gender_conf, age_conf, language_conf) if c > 0]
    confidence = round(sum(known) / len(known), 3) if known else 0.0
    return {
        'id': profile_id,
        'name': name,
        'gender': gender,
        'gender_confidence': gender_conf,
        'age_group': age_group,
        'age_confidence': age_conf,
        'language': language,
        'language_confidence': language_conf,
        'confidence': confidence,
        'evidence': {
            'gender': gender_ev,
            'age_group': age_ev,
            'language': language_ev,
        },
    }


# --------------------------------------------------------------------------
# Reading profiles (injectable)
# --------------------------------------------------------------------------

def _validate_base_url(base_url):
    base = str(base_url or '').strip().rstrip('/')
    url = urlsplit(base)
    hostname = url.hostname or ''
    try:
        local = ipaddress.ip_address(hostname).is_loopback
    except ValueError:
        local = hostname.lower() == 'localhost'
    if (not local or url.scheme not in ('http', 'https')
            or url.username is not None or url.password is not None
            or url.path or url.query or url.fragment):
        raise CastingError(
            'VoiceStudio base URL must be a loopback HTTP origin, '
            'such as http://127.0.0.1:3900 (got %r)' % (base_url,))
    return base


def _extract_profile_list(payload):
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        for key in ('profiles', 'voices', 'data', 'items'):
            if isinstance(payload.get(key), list):
                return payload[key]
    raise CastingError(
        'profiles payload must be a list or an object with a '
        '"profiles" list, got %r' % (type(payload).__name__,))


def fetch_profiles(base_url=None, *, opener=None, timeout=10):
    """GET ``/profiles`` from the local VoiceStudio backend.

    ``opener`` is injectable for tests: a callable taking
    ``(request, timeout=...)`` and returning a response with ``read()``
    (the :mod:`urllib.request` shape), or an object with an ``open`` method.
    """
    base = _validate_base_url(
        base_url or os.environ.get('VES_VOICESTUDIO_URL') or DEFAULT_BASE_URL)
    request = urllib.request.Request(
        base + '/profiles', headers={'Accept': 'application/json'})
    try:
        if opener is None:
            class _NoRedirect(urllib.request.HTTPRedirectHandler):
                def redirect_request(self, *args, **kwargs):
                    return None
            opener = urllib.request.build_opener(
                urllib.request.ProxyHandler({}), _NoRedirect)
        open_fn = getattr(opener, 'open', opener)
        with open_fn(request, timeout=timeout) as response:
            payload = json.loads(response.read().decode('utf-8'))
    except CastingError:
        raise
    except Exception as exc:
        raise CastingError(
            'could not read VoiceStudio profiles from %s/profiles: %s. '
            'Is VoiceStudio running locally?' % (base, exc)) from exc
    return _extract_profile_list(payload)


def _call_injected(fn, *preferred_args):
    """Call an injected callable with as many preferred args as it accepts."""
    try:
        params = [
            p for p in inspect.signature(fn).parameters.values()
            if p.kind in (p.POSITIONAL_ONLY, p.POSITIONAL_OR_KEYWORD,
                          p.VAR_POSITIONAL)
        ]
    except (TypeError, ValueError):
        return fn()
    if any(p.kind == p.VAR_POSITIONAL for p in params):
        return fn(*preferred_args)
    return fn(*preferred_args[:len(params)])


def load_profiles(source=None, *, base_url=None, opener=None, timeout=10):
    """Resolve profiles from an injected source or the local backend.

    ``source`` may be a list/dict payload, a callable returning one, a path
    to a JSON file, or ``None`` to fetch ``GET /profiles``.
    """
    if source is None:
        return fetch_profiles(base_url, opener=opener, timeout=timeout)
    if callable(source):
        return _extract_profile_list(_call_injected(source, base_url))
    if isinstance(source, (str, Path)):
        path = Path(source).expanduser()
        if path.is_file():
            return _extract_profile_list(
                json.loads(path.read_text(encoding='utf-8-sig')))
        raise CastingError('profiles file not found: %s' % (source,))
    return _extract_profile_list(source)


# --------------------------------------------------------------------------
# Character requests
# --------------------------------------------------------------------------

_NARRATOR_ROLES = frozenset({
    'narrator', 'narrador', 'narradora', 'narration', 'narracion',
    'voiceover', 'voice over', 'voz en off',
})


def _character_list(characters):
    if isinstance(characters, dict):
        if isinstance(characters.get('characters'), list):
            characters = characters['characters']
        else:
            characters = [
                dict(spec, name=spec.get('name', name))
                if isinstance(spec, dict) else {'name': name}
                for name, spec in characters.items()
            ]
    if not isinstance(characters, list) or not characters:
        raise CastingError('characters must be a non-empty list')
    result = []
    for item in characters:
        if isinstance(item, str):
            item = {'name': item}
        if not isinstance(item, dict):
            raise CastingError('each character must be an object, got %r'
                               % (item,))
        result.append(item)
    return result


def _requested(character, default_language):
    """What a character asks for: explicit fields, then description, then name."""
    name = str(character.get('name') or character.get('character') or '')
    char_id = character.get('id', character.get('character_id')) or name
    if not str(char_id).strip():
        raise CastingError('each character needs an id or a name: %r'
                           % (character,))

    gender = gender_conf = None
    for key in _GENDER_KEYS:
        if character.get(key) not in (None, ''):
            gender = normalize_gender(character[key])
            if gender:
                gender_conf = 0.98
            break
    age_group = age_conf = None
    for key in _AGE_KEYS:
        if character.get(key) not in (None, ''):
            age_group = normalize_age_group(character[key])
            if age_group:
                age_conf = 0.98
            break
    language = language_conf = None
    for key in _LANGUAGE_KEYS:
        if character.get(key) not in (None, ''):
            language = normalize_language(character[key])
            if language:
                language_conf = 0.98
            break

    description = ' '.join(
        str(character[key]) for key in _DESCRIPTION_KEYS
        if character.get(key) not in (None, ''))
    if description:
        folded = _fold(description)
        if gender is None:
            gender, gender_conf, _ = _combine(
                _term_signals(folded, _GENDER_TERMS, 0.9, 'description'))
        if age_group is None:
            age_group, age_conf, _ = _combine(
                _age_signals_from_text(folded, 0.9, 'description'))
        if language is None:
            language, language_conf, _ = _combine(
                _language_signals_from_text(folded, 0.85, 'description'))

    if gender is None and name:
        gender, gender_conf, _ = _combine(_name_gender_signals(name))
        if gender is not None and gender_conf < 0.6:
            # A weak -a/-o guess about a character must not hard-block
            # casting; only a known name or explicit term constrains gender.
            gender, gender_conf = None, None
    if age_group is None and name:
        age_group, age_conf, _ = _combine(
            _age_signals_from_text(_fold(name), 0.85, 'name'))

    if language is None and default_language:
        language = normalize_language(default_language)
        language_conf = 0.98 if language else None

    role = _fold(character.get('role') or character.get('type') or '')
    folded_name = _fold(name)
    is_narrator = bool(
        character.get('is_narrator') or character.get('narrator')
        or role in _NARRATOR_ROLES
        or folded_name in _NARRATOR_ROLES
        or 'narrador' in folded_name.split(' ')
        or 'narradora' in folded_name.split(' ')
        or 'narrator' in folded_name.split(' '))
    return {
        'id': char_id,
        'name': name or str(char_id),
        'gender': gender,
        'gender_confidence': gender_conf,
        'age_group': age_group,
        'age_confidence': age_conf,
        'language': language,
        'language_confidence': language_conf,
        'is_narrator': is_narrator,
        'raw': character,
    }


def _override_value(character, overrides):
    if overrides:
        for key in (character['id'], character['name'],
                    str(character['id'])):
            if key in overrides and overrides[key] not in (None, ''):
                return overrides[key]
    raw = character['raw']
    for key in ('voice_override', 'override', 'profile_id', 'voice_id',
                'profile_name', 'voice_name'):
        if raw.get(key) not in (None, ''):
            return raw[key]
    for key in ('voice', 'profile'):
        value = raw.get(key)
        if isinstance(value, str) and value.strip():
            return value
        if isinstance(value, dict) and (value.get('id') or value.get('name')):
            return value
    return None


# --------------------------------------------------------------------------
# Scoring and optimal distinct assignment (min-cost max-flow)
# --------------------------------------------------------------------------

def _score(request, profile):
    """Integer score for an allowed pairing; higher is a better fit."""
    score = 0
    if request['gender'] is not None:
        score += 50  # exact gender is required to reach scoring at all
    elif profile['gender'] == 'neutro':
        score += 5  # unspecified character: a neutral voice is the safe fit
    if request['language'] is not None:
        if profile['language'] == request['language']:
            score += 40
        elif profile['language'] is not None:
            score -= 40
    if request['age_group'] is not None:
        if profile['age_group'] is not None:
            distance = abs(_AGE_INDEX[request['age_group']]
                           - _AGE_INDEX[profile['age_group']])
            score += (30, 18, 6, -6)[distance]
        else:
            score += 2  # unknown age beats a known far-off age, loses to near
    # Confidence is a tiebreaker-grade nudge, never enough to outweigh a
    # closer age group or a matching language.
    score += round(4 * profile['gender_confidence'])
    score += round(3 * profile['age_confidence'])
    score += round(3 * profile['language_confidence'])
    # A profile that literally carries the character's first name is very
    # likely that character's clone.
    char_tokens = [t for t in _tokens(request['name'])
                   if t not in _GENERIC_NAME_WORDS]
    profile_tokens = set(_tokens(profile['name']))
    if char_tokens and char_tokens[0] in profile_tokens:
        score += 12
    # A narrator character prefers a profile that presents itself as the
    # narrator in the requested language (e.g. a Spanish default narrator),
    # over an equally matching character voice.
    if request.get('is_narrator') and profile_tokens & {
            'narrador', 'narradora', 'narrator'}:
        score += 25
    return score


class _MinCostFlow:
    """Successive shortest paths (Bellman-Ford); deterministic edge order."""

    def __init__(self, node_count):
        self.graph = [[] for _ in range(node_count)]

    def add_edge(self, src, dst, capacity, cost):
        forward = [dst, capacity, cost, None]  # to, cap, cost, reverse edge
        backward = [src, 0, -cost, forward]
        forward[3] = backward
        self.graph[src].append(forward)
        self.graph[dst].append(backward)
        return forward

    def flow(self, source, sink, wanted):
        total = 0
        node_count = len(self.graph)
        while total < wanted:
            dist = [None] * node_count
            prev = [None] * node_count
            dist[source] = 0
            for _ in range(node_count):
                updated = False
                for node in range(node_count):
                    if dist[node] is None:
                        continue
                    for edge in self.graph[node]:
                        if edge[1] > 0:
                            candidate = dist[node] + edge[2]
                            if dist[edge[0]] is None or candidate < dist[edge[0]]:
                                dist[edge[0]] = candidate
                                prev[edge[0]] = (node, edge)
                                updated = True
                if not updated:
                    break
            if dist[sink] is None:
                break
            node = sink
            while node != source:
                prev_node, edge = prev[node]
                edge[1] -= 1
                edge[3][1] += 1
                node = prev_node
            total += 1
        return total


def _assign_auto(requests, profiles, narrator_folded):
    """Optimal distinct assignment for auto-cast characters.

    Returns ``{request_index: profile}`` or ``None`` when no assignment can
    give every character a gender-correct distinct profile.
    """
    if not requests:
        return {}
    ranked = sorted(profiles,
                    key=lambda p: (_fold(p['name']), str(p['id'])))
    rank = {id(p): i for i, p in enumerate(ranked)}
    base = len(ranked) + 1
    scale = base ** len(requests)
    # Node layout: source, characters, profiles, sink.
    source = 0
    char0 = 1
    prof0 = 1 + len(requests)
    sink = prof0 + len(ranked)
    flow = _MinCostFlow(sink + 1)
    edges = {}
    for i, request in enumerate(requests):
        flow.add_edge(source, char0 + i, 1, 0)
        for j, profile in enumerate(ranked):
            if (_fold(profile['name']) == narrator_folded
                    and (not request['is_narrator']
                         or request.get('exclude_narrator'))):
                continue  # the narrator voice is reserved
            if (request['gender'] is not None
                    and profile['gender'] != request['gender']):
                continue  # never auto-assign the wrong/unknown gender
            if (request['language'] is not None
                    and profile['language'] != request['language']):
                continue  # never auto-assign another/unknown language
            # Primary: maximize score.  Secondary (the rank term): among
            # equal scores prefer the lexicographically smallest profile
            # tuple in character order, so results are input-order stable.
            tie = rank[id(profile)] * base ** (len(requests) - 1 - i)
            cost = -_score(request, profile) * scale + tie
            edges[(i, j)] = flow.add_edge(char0 + i, prof0 + j, 1, cost)
    for j in range(len(ranked)):
        flow.add_edge(prof0 + j, sink, 1, 0)
    if flow.flow(source, sink, len(requests)) < len(requests):
        return None
    chosen = {}
    for (i, j), edge in edges.items():
        if edge[1] == 0:  # capacity consumed => this pairing carries flow
            chosen[i] = ranked[j]
    return chosen


# --------------------------------------------------------------------------
# Casting
# --------------------------------------------------------------------------

def _profile_option(profile, note):
    return {
        'profile_id': profile['id'],
        'profile_name': profile['name'],
        'gender': profile['gender'],
        'age_group': profile['age_group'],
        'language': profile['language'],
        'note': note,
    }


def _resolve_override(value, profiles, character):
    wanted_id = wanted_name = None
    if isinstance(value, dict):
        wanted_id = value.get('id', value.get('profile_id'))
        wanted_name = value.get('name', value.get('profile_name'))
    else:
        wanted_id = value
        wanted_name = value
    if wanted_id is not None:
        for profile in profiles:
            if str(profile['id']) == str(wanted_id):
                return profile
    if wanted_name is not None:
        folded = _fold(wanted_name)
        matches = [p for p in profiles if _fold(p['name']) == folded]
        if len(matches) == 1:
            return matches[0]
        if len(matches) > 1:
            raise CastingError(
                'override for %r matches %d profiles named %r; '
                'override by profile id instead'
                % (character['name'], len(matches), wanted_name),
                {'character': character['name'],
                 'options': [_profile_option(p, 'same name; pick by id')
                             for p in matches]})
    raise CastingError(
        'override for %r names profile %r, which does not exist in '
        'VoiceStudio; refusing to substitute another voice'
        % (character['name'], value),
        {'character': character['name'],
         'options': [_profile_option(p, 'available profile')
                     for p in profiles]})


def cast_voices(characters, profiles=None, *, profiles_fetcher=None,
                base_url=None, overrides=None, narrator_name=NARRATOR_NAME,
                default_language=None):
    """Assign a distinct VoiceStudio profile to every character.

    ``profiles`` is injectable: a list/dict payload as returned by
    ``GET /profiles``, a callable returning one, or a JSON file path.  When
    omitted, ``profiles_fetcher`` (callable) is used, else the local backend
    at ``base_url`` / ``VES_VOICESTUDIO_URL`` / ``http://127.0.0.1:3900``.

    Returns a JSON-serializable dict with ``assignments`` in character order.
    Raises :class:`CastingError` (with ``details['options']``) when a
    character has no gender-correct profile, an override names a missing
    profile, or the narrator voice is absent -- never a silent substitution.
    """
    requests = [_requested(c, default_language)
                for c in _character_list(characters)]
    seen_ids = set()
    for request in requests:
        if request['id'] in seen_ids:
            raise CastingError('duplicate character id %r' % (request['id'],))
        seen_ids.add(request['id'])

    if profiles is None and profiles_fetcher is not None:
        profiles = profiles_fetcher
    raw_profiles = load_profiles(profiles, base_url=base_url)

    classified = []
    warnings = []
    seen_profile_ids = set()
    for raw in raw_profiles:
        if not isinstance(raw, dict):
            warnings.append('ignored non-object profile %r' % (raw,))
            continue
        profile = classify_profile(raw)
        if profile['id'] is None or not profile['name']:
            warnings.append(
                'ignored profile without id/name: %r' % (raw,))
            continue
        if str(profile['id']) in seen_profile_ids:
            warnings.append(
                'ignored duplicate profile id %r (%s)'
                % (profile['id'], profile['name']))
            continue
        seen_profile_ids.add(str(profile['id']))
        classified.append(profile)
    if not classified:
        raise CastingError(
            'no usable VoiceStudio profiles were returned by /profiles',
            {'options': [], 'needs_confirmation': True,
             'voice_creation': [propose_voice_creation(r)
                                for r in requests]})

    narrator_folded = _fold(narrator_name)
    assignments = {}
    used_ids = set()

    # 1. Explicit overrides win over everything, including the narrator
    #    reservation and gender matching.  Two characters may share a
    #    profile only when both explicitly override to it.
    pending = []
    for index, request in enumerate(requests):
        value = _override_value(request, overrides)
        if value is None:
            pending.append(index)
            continue
        profile = _resolve_override(value, classified, request)
        assignments[index] = (profile, 'override')
        used_ids.add(str(profile['id']))
        # An explicit override may cross gender/language, but never
        # silently: surface the mismatch for the chat announcement.
        for attribute in ('gender', 'language'):
            if (request[attribute] is not None
                    and profile[attribute] != request[attribute]):
                warnings.append(
                    'override for %s: profile %r has %s=%s, requested %s; '
                    'kept only because it was explicitly chosen'
                    % (request['name'], profile['name'], attribute,
                       profile[attribute] or 'unknown',
                       request[attribute]))

    # 2. The narrator character gets the reserved narrator voice, unless the
    #    request explicitly conflicts with it (e.g. a female narrator), in
    #    which case it is auto-cast like anyone else -- and the reserved
    #    voice stays reserved.
    auto = []
    for index in pending:
        request = requests[index]
        if not request['is_narrator']:
            auto.append(index)
            continue
        narrator_profiles = [
            p for p in classified
            if _fold(p['name']) == narrator_folded
            and str(p['id']) not in used_ids]
        if not narrator_profiles and (
                request['gender'] in ('mujer', 'neutro')
                or request['language'] not in (None, 'en')):
            # A narrator who explicitly is not the reserved English male
            # narrator does not need that profile to exist.
            request['exclude_narrator'] = True
            auto.append(index)
            continue
        if not narrator_profiles:
            proposal = propose_voice_creation(request)
            raise CastingError(
                'narrator profile %r not found in VoiceStudio; install it, '
                'create it with the proposed options, or override the '
                'narrator character explicitly' % (narrator_name,),
                {'character': request['name'],
                 'needs_confirmation': True,
                 'voice_creation': [proposal],
                 'options': [_profile_option(p, 'available profile')
                             for p in classified]})
        narrator_profiles.sort(key=lambda p: (
            0 if request['language'] and p['language'] == request['language']
            else 1,
            _fold(p['name']), str(p['id'])))
        profile = narrator_profiles[0]
        gender_conflict = (
            request['gender'] is not None
            and profile['gender'] is not None
            and profile['gender'] != request['gender'])
        # Language is strict for the narrator too: a Spanish narrator is
        # never the English (or unknown-language) reserved profile.
        language_conflict = (
            request['language'] is not None
            and profile['language'] != request['language'])
        if gender_conflict or language_conflict:
            request['exclude_narrator'] = True
            auto.append(index)
        else:
            assignments[index] = (profile, 'narrator')
            used_ids.add(str(profile['id']))

    # 3. Everyone else: optimal distinct auto-selection from what remains.
    if auto:
        available = [p for p in classified
                     if str(p['id']) not in used_ids]
        chosen = _assign_auto([requests[i] for i in auto], available,
                              narrator_folded)
        if chosen is None:
            problems = []
            for index in auto:
                request = requests[index]

                def eligible(p, request=request):
                    return not (
                        _fold(p['name']) == narrator_folded
                        and (not request['is_narrator']
                             or request.get('exclude_narrator')))

                def gender_ok(p, request=request):
                    return (request['gender'] is None
                            or p['gender'] == request['gender'])

                def language_ok(p, request=request):
                    return (request['language'] is None
                            or p['language'] == request['language'])

                correct = [p for p in available
                           if eligible(p) and gender_ok(p) and language_ok(p)]
                if correct:
                    options = [_profile_option(
                        p, 'matching gender/language but there are not '
                           'enough distinct profiles for every character')
                        for p in correct]
                    reason = ('not enough distinct profiles matching '
                              'gender %r and language %r'
                              % (request['gender'], request['language']))
                else:
                    # Offer only non-opposite options for a manual override;
                    # the opposite gender is never presented as a fix, and
                    # a wrong/unknown-language profile is offered only as
                    # an explicit conscious override, never auto-assigned.
                    opposite = {'hombre': 'mujer', 'mujer': 'hombre'}.get(
                        request['gender'])
                    options = []
                    for p in available:
                        if not eligible(p) or p['gender'] == opposite:
                            continue
                        notes = []
                        if not gender_ok(p):
                            notes.append('gender is %s, not %s'
                                         % (p['gender'] or 'unknown',
                                            request['gender']))
                        if not language_ok(p):
                            notes.append('language is %s, not %s'
                                         % (p['language'] or 'unknown',
                                            request['language']))
                        options.append(_profile_option(
                            p, 'not auto-assigned: %s; explicit override '
                               'required' % '; '.join(notes)))
                    if any(gender_ok(p) and eligible(p) for p in available):
                        reason = ('no profile with language %r and gender '
                                  '%r is available'
                                  % (request['language'],
                                     request['gender']))
                    elif any(language_ok(p) and eligible(p)
                             for p in available):
                        reason = ('no profile with gender %r and language '
                                  '%r is available'
                                  % (request['gender'],
                                     request['language']))
                    else:
                        reason = ('no profile with gender %r and language '
                                  '%r is available'
                                  % (request['gender'],
                                     request['language']))
                problems.append({
                    'character': request['name'],
                    'character_id': request['id'],
                    'requested_gender': request['gender'],
                    'requested_age_group': request['age_group'],
                    'requested_language': request['language'],
                    'reason': reason,
                    'options': options,
                    'voice_creation': propose_voice_creation(request),
                })
            summary = '; '.join(
                '%s: %s' % (p['character'], p['reason']) for p in problems)
            raise CastingError(
                'cannot cast every character without assigning the wrong '
                'gender or language (%s). Create the proposed VoiceStudio '
                'voice (needs confirmation in chat), add a matching '
                'profile, or set an explicit override.' % summary,
                {'problems': problems,
                 'needs_confirmation': True,
                 'voice_creation': [p['voice_creation'] for p in problems],
                 'options': [option for p in problems
                             for option in p['options']]})
        for position, index in enumerate(auto):
            assignments[index] = (chosen[position], 'auto')

    result_assignments = []
    for index, request in enumerate(requests):
        profile, source = assignments[index]
        evidence = []
        for attribute in ('gender', 'age_group', 'language'):
            for item in profile['evidence'][attribute]:
                if item not in evidence:
                    evidence.append(item)
        result_assignments.append({
            'character_id': request['id'],
            'character_name': request['name'],
            'profile_id': profile['id'],
            'profile_name': profile['name'],
            'source': source,
            'score': _score(request, profile),
            'requested': {
                'gender': request['gender'],
                'age_group': request['age_group'],
                'language': request['language'],
                'is_narrator': request['is_narrator'],
            },
            'profile': {
                'gender': profile['gender'],
                'gender_confidence': profile['gender_confidence'],
                'age_group': profile['age_group'],
                'age_confidence': profile['age_confidence'],
                'language': profile['language'],
                'language_confidence': profile['language_confidence'],
                'confidence': profile['confidence'],
            },
            'evidence': evidence,
        })
    return {
        'assignments': result_assignments,
        'warnings': warnings,
        'profile_count': len(classified),
    }


# Friendly aliases for callers integrating casting into a larger pipeline.
infer_profile = classify_profile
cast = cast_voices


# --------------------------------------------------------------------------
# CLI
# --------------------------------------------------------------------------

def _read_json_arg(text, path, label):
    if text is not None:
        return json.loads(text)
    if path == '-':
        return json.loads(sys.stdin.read())
    if path:
        return json.loads(Path(path).expanduser().read_text(
            encoding='utf-8-sig'))
    raise CastingError('%s is required' % label)


def main(argv=None):
    parser = argparse.ArgumentParser(
        description='Cast distinct local VoiceStudio profiles per character.')
    sub = parser.add_subparsers(dest='command', required=True)
    cast = sub.add_parser(
        'cast', help='assign one distinct voice profile per character')
    cast.add_argument('--characters', metavar='FILE',
                      help='characters JSON file ("-" for stdin)')
    cast.add_argument('--characters-json', metavar='JSON',
                      help='characters as inline JSON')
    cast.add_argument('--profiles-file', metavar='FILE',
                      help='profiles JSON file instead of GET /profiles')
    cast.add_argument('--profiles-json', metavar='JSON',
                      help='profiles as inline JSON instead of GET /profiles')
    cast.add_argument('--base-url', metavar='URL',
                      help='VoiceStudio loopback origin '
                           '(default: VES_VOICESTUDIO_URL or '
                           'http://127.0.0.1:3900)')
    cast.add_argument('--overrides', metavar='FILE',
                      help='JSON file mapping character id/name to a '
                           'profile id or name')
    cast.add_argument('--overrides-json', metavar='JSON',
                      help='overrides as inline JSON')
    cast.add_argument('--language', metavar='LANG',
                      help='default language for characters that do not '
                           'specify one (e.g. en, es)')
    cast.add_argument('--narrator-name', default=NARRATOR_NAME,
                      help='reserved narrator profile name '
                           '(default: %(default)r)')
    cast.add_argument('--output', metavar='FILE',
                      help='write the cast JSON here instead of stdout')
    args = parser.parse_args(argv)

    try:
        characters = _read_json_arg(
            args.characters_json, args.characters, '--characters')
        profiles = None
        if args.profiles_json is not None:
            profiles = json.loads(args.profiles_json)
        elif args.profiles_file:
            profiles = load_profiles(args.profiles_file)
        overrides = None
        if args.overrides_json is not None:
            overrides = json.loads(args.overrides_json)
        elif args.overrides:
            overrides = _read_json_arg(None, args.overrides, '--overrides')
        result = cast_voices(
            characters, profiles, base_url=args.base_url,
            overrides=overrides, narrator_name=args.narrator_name,
            default_language=args.language)
    except (CastingError, ValueError, OSError) as exc:
        payload = {'error': str(exc)}
        if isinstance(exc, CastingError) and exc.details:
            payload['details'] = exc.details
        print(json.dumps(payload, ensure_ascii=False, indent=2),
              file=sys.stderr)
        return 2

    text = json.dumps(result, ensure_ascii=False, indent=2)
    if args.output:
        Path(args.output).expanduser().write_text(text + '\n',
                                                  encoding='utf-8')
    else:
        print(text)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
