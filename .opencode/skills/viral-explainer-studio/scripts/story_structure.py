"""Story structure for VES scripts: measured beat map + soft warnings.

Adapted from a story bible measured across five high-retention transcripts
(challenge/tour formats). Structure only: no source wording, names, topics,
titles, characters or imagery is reused. The map scales by percentage to
any Film duration from 10 seconds to 30 minutes, in either orientation:
short is 10-90 s, long is over 90 s to 1800 s, narration runs about
2.4 words/second, and beats land roughly one per 9 seconds. See
references/story-structure.md for the measurements and their limits.

This module is also the canonical duration scale shared by intake,
authoring briefs, validation and the produce preflight, so every stage
agrees on target words/beats for a given ``durationSeconds``.

Everything here is advisory. ``script_warnings`` never blocks a job; it
returns notes the authoring agent can act on in the same project.
"""
import math
import re
import unicodedata

# --- Film duration scale (shared spec) --------------------------------------
MIN_DURATION_SECONDS = 10
MAX_DURATION_SECONDS = 1800
SHORT_MAX_SECONDS = 90
DEFAULT_SHORT_SECONDS = 45
DEFAULT_LONG_SECONDS = 420
# Spanish words carry more syllables (~1.8-2.0 vs ~1.5); open CV
# syllables recover ~15%: 2.4*1.5/1.9*1.15 ~= 2.18 -> 2.2 words/s
# (132/min, band 2.1-2.3). Planning estimate; recalibrate with the
# first real Spanish VoiceStudio narration.
WORDS_PER_SECOND = {'en': 2.4, 'es': 2.2}
WORDS_PER_SECOND_BY_LANGUAGE = WORDS_PER_SECOND
WPM_RANGES = {'en': (137, 147), 'es': (126, 138)}
LANGUAGES = ('en', 'es')
_LANGUAGE_ALIASES = {'en': 'en', 'eng': 'en', 'english': 'en',
                     'ingles': 'en', 'es': 'es', 'spa': 'es',
                     'spanish': 'es', 'espanol': 'es',
                     'castellano': 'es'}
LANGUAGE_LABELS = {'en': 'English', 'es': 'Spanish (español)'}


def normalize_language(value, default='en'):
    if value is None or (isinstance(value, str) and not value.strip()):
        return default
    folded = unicodedata.normalize('NFKD', str(value).strip().lower())
    folded = ''.join(c for c in folded if not unicodedata.combining(c))
    code = _LANGUAGE_ALIASES.get(folded) or _LANGUAGE_ALIASES.get(
        folded.split('-')[0].split('_')[0])
    if code is None:
        raise ValueError(f'language must be "es" or "en", got {value!r}')
    return code


def language_label(language):
    return LANGUAGE_LABELS[normalize_language(language)]


def words_per_second(language='en'):
    return WORDS_PER_SECOND[normalize_language(language)]


def validate_duration(duration_sec):
    if duration_sec is None:
        raise ValueError('duration must be 10-1800 seconds, got None')
    return float(normalize_duration(duration_sec))


def estimated_duration_sec(word_count, language='en'):
    return word_count / words_per_second(language)
SECONDS_PER_BEAT = 9
WORD_TOLERANCE = 0.15


def normalize_duration(value):
    """Whole seconds for a numeric duration, or None when absent.

    Raises ValueError outside 10-1800 s: any duration in that range is
    valid in either orientation (vertical never implies a minimum
    length, short never implies vertical).
    """
    if value is None or value == '':
        return None
    try:
        seconds = float(value)
    except (TypeError, ValueError):
        raise ValueError(f'Invalid duration: {value!r}')
    seconds = int(round(seconds))
    if not MIN_DURATION_SECONDS <= seconds <= MAX_DURATION_SECONDS:
        raise ValueError(
            f'Duration must be between {MIN_DURATION_SECONDS} seconds '
            f'and {MAX_DURATION_SECONDS // 60} minutes; got {seconds} s.')
    return seconds


def duration_class(seconds):
    """'short' for 10-90 s, 'long' above that (to 1800 s)."""
    seconds = normalize_duration(seconds)
    return 'short' if seconds <= SHORT_MAX_SECONDS else 'long'


def legacy_duration(fmt):
    """Default seconds for a legacy format-only job (no duration given).

    Old short-form jobs were ~45 s Shorts and old long-form jobs now
    default to the long default of 7 minutes; orientation is read from
    the legacy format separately and never constrains duration.
    """
    return {'short-form': DEFAULT_SHORT_SECONDS,
            'short': DEFAULT_SHORT_SECONDS,
            'long-form': DEFAULT_LONG_SECONDS,
            'long': DEFAULT_LONG_SECONDS}.get(fmt)


def resolve_duration(duration_seconds=None, fmt=None, *sources):
    """Duration from an explicit value, job/script dicts, or legacy fmt."""
    if duration_seconds is not None:
        return normalize_duration(duration_seconds)
    for source in sources:
        if isinstance(source, dict):
            for key in ('durationSeconds', 'duration_seconds',
                        'targetDurationSec', 'duration'):
                if source.get(key) is not None:
                    return normalize_duration(source[key])
    return legacy_duration(fmt)


def target_words(seconds, language='en'):
    """Narration words for a duration at the language rhythm."""
    return int(round(normalize_duration(seconds)
                     * words_per_second(language)))


def word_range(seconds=None, language='en', duration_sec=None, fmt=None):
    """Accepted word count: target +/-15% (inclusive).

    Accepts word_range(seconds), word_range(fmt, language, duration)
    and word_range(duration_sec=..., language=...) call shapes.
    """
    if duration_sec is not None:
        seconds = duration_sec
    elif isinstance(seconds, str) or seconds is None:
        # Classic format ranges (no exact duration), scaled by rhythm.
        classic = {'short-form': (95, 130), 'short': (95, 130),
                   'long-form': (900, 1100), 'long': (900, 1100)}
        lo, hi = classic.get(fmt or seconds, (900, 1100))
        scale = words_per_second(language) / WORDS_PER_SECOND['en']
        return (round(lo * scale), round(hi * scale))
    target = target_words(seconds, language)
    return (int(round(target * (1 - WORD_TOLERANCE))),
            int(round(target * (1 + WORD_TOLERANCE))))


def target_beats(seconds):
    """Beats for a duration at roughly one beat per 9 seconds."""
    return max(1, int(round(normalize_duration(seconds)
                             / SECONDS_PER_BEAT)))


def beat_range(seconds=None, language='en', duration_sec=None, fmt=None):
    if duration_sec is not None:
        seconds = duration_sec
    elif isinstance(seconds, str) or seconds is None:
        seconds = legacy_duration(fmt or seconds) or DEFAULT_LONG_SECONDS
    """Accepted beat count around the ~1-per-9 s target.

    Beats are a pacing guide, not a hard format, so the band is wider
    than the word band: roughly 0.6x-1.8x the target. That keeps a
    45 s script at 3-9 beats and a 30-minute plan at 120-360.
    """
    target = target_beats(seconds)
    return (max(1, math.ceil(target * 0.6)),
            max(2, math.ceil(target * 1.8)))


def duration_plan(seconds, language='en'):
    """Full scaled plan for one duration (intake/brief/validation)."""
    seconds = normalize_duration(seconds)
    words_lo, words_hi = word_range(seconds, language)
    beats_lo, beats_hi = beat_range(seconds)
    return {
        'durationSeconds': seconds,
        'lengthClass': duration_class(seconds),
        'targetWords': target_words(seconds, language),
        'wordRange': [words_lo, words_hi],
        'targetBeats': target_beats(seconds),
        'beatRange': [beats_lo, beats_hi],
        'wordsPerSecond': words_per_second(language),
        'language': normalize_language(language),
        'secondsPerBeat': SECONDS_PER_BEAT,
    }

# (start_pct, end_pct, name, function) — recommended map from the bible,
# compressing the multi-block escalation into three causal blocks.
BLOCKS = (
    (0, 5, 'Hook',
     'Concrete surprising situation, stakes or claimed result. State the '
     'premise immediately in the first sentence — the 5% is a '
     'ceiling for establishing stakes, not permission to delay. '
     'No greeting or preamble.'),
    (5, 15, 'Central question',
     'The central question plus the minimum context needed to follow it. '
     'End the section on an open loop: what happens next, will it work.'),
    (15, 35, 'Block 1 — first causal steps',
     'First causal steps, attempt or stage. Close on its result; that '
     'result opens the next block.'),
    (35, 55, 'Block 2 — escalation',
     'Complication, constraint, reversal or higher stakes, only if the '
     'facts support it. Close on its result.'),
    (55, 75, 'Block 3 — decisive step',
     'The decisive attempt or stage moving toward the payoff. Keep '
     'anticipation open to the end of the block.'),
    (75, 90, 'Payoff',
     'The result or verdict, reserved for this final stretch. Qualify it '
     'if the evidence is uncertain.'),
    (90, 100, 'Consequence',
     'Final consequence or implication in one or two short sentences. '
     'No unsupported twist; any call to action comes after this.'),
)

# Legacy format defaults on the duration scale (short 45 s, long 7 min).
# Kept for old format-only callers; new code scales by durationSeconds.
FORMATS = {
    'short-form': {'words': word_range(DEFAULT_SHORT_SECONDS),
                   'beats': beat_range(DEFAULT_SHORT_SECONDS),
                   'typical_beats': target_beats(DEFAULT_SHORT_SECONDS),
                   'durationSeconds': DEFAULT_SHORT_SECONDS},
    'long-form': {'words': word_range(DEFAULT_LONG_SECONDS),
                  'beats': beat_range(DEFAULT_LONG_SECONDS),
                  'typical_beats': target_beats(DEFAULT_LONG_SECONDS),
                  'durationSeconds': DEFAULT_LONG_SECONDS},
}

# Delivery reference rate: the shared planning pace, 2.4 words/second
# (144 words/min). Real VoiceStudio timing rules the final duration.
WPM_RANGE = (144, 144)

DELIVERY = [
    'Short sentences: aim for a mean near 9 words per sentence (fast '
    'passages 6-7), with an occasional longer explanatory sentence. '
    'Captions and retention both prefer it.',
    'Numbers only when they carry the story, and sourced: a handful per '
    'minute at most. Never invent a statistic to dramatize the hook.',
    'A few genuine questions, concentrated in the hook and close. A '
    'question at every beat is not required and reads as filler.',
    'One guiding narrator voice; direct second-person address ("you") '
    'concentrated at the hook and the close, not a copied persona.',
    'Premise in the opening seconds, payoff reserved for the final '
    'block, each block closing on a result that opens the next.',
    'Close on the consequence in one or two short sentences. No '
    'unsupported twist; any call to action comes after the payoff.',
    'Pacing reference ~2.4 words/second (144 words/min); calibrate to '
    'the actual VoiceStudio narration timing, which is what counts.',
]


def _span(total_range, start_pct, end_pct):
    lo, hi = total_range
    return (round(lo * start_pct / 100), round(hi * end_pct / 100))


def beat_map(fmt=None, duration_seconds=None, language='en'):
    """Beat map scaled by percentage to one duration (10 s-30 min).

    ``fmt`` is the legacy format ('short-form'/'long-form') used only
    to default the duration when none is given; a numeric ``fmt`` is
    read as durationSeconds. Words, seconds and beats all scale from
    the same duration, so a 10 s vertical and a 30-minute horizontal
    share the percentage map at very different sizes.
    """
    if isinstance(fmt, (int, float)) and duration_seconds is None:
        duration_seconds, fmt = fmt, None
    seconds_total = resolve_duration(duration_seconds, fmt) \
        or DEFAULT_LONG_SECONDS
    plan = duration_plan(seconds_total, language)
    words = tuple(plan['wordRange'])
    typical = plan['targetBeats']
    beats_allowed = tuple(plan['beatRange'])
    rows = []
    for start, end, name, function in BLOCKS:
        w_lo, w_hi = _span(words, start, end)
        s_lo, s_hi = _span((seconds_total, seconds_total), start, end)
        b_lo = max(round(typical * start / 100), 1)
        b_hi = max(round(typical * end / 100), b_lo)
        es_names = {'Hook': 'Gancho', 'Central question': 'Pregunta central',
                    'Block 1 — first causal steps': 'Bloque 1',
                    'Block 2 — escalation': 'Bloque 2',
                    'Block 3 — decisive step': 'Bloque 3',
                    'Payoff': 'Payoff', 'Consequence': 'Consecuencia'}
        rows.append({
            'block': es_names.get(name, name)
                     if normalize_language(language) == 'es' else name,
            'percent': f'{start}-{end}%',
            'words': f'{w_lo}-{w_hi}' if w_lo != w_hi else f'~{w_hi}',
            'seconds': f'~{s_lo}-{s_hi}s' if s_lo != s_hi else f'~{s_hi}s',
            'beats': (f'beats ~{b_lo}-{b_hi} of ~{typical} '
                      f'({beats_allowed[0]}-{beats_allowed[1]} allowed)'),
            'function': function,
        })
    return rows


def structure_requirements(fmt=None, duration_seconds=None, language='en'):
    """Brief-ready story structure block scaled to one duration."""
    if isinstance(fmt, (int, float)) and duration_seconds is None:
        duration_seconds, fmt = fmt, None
    seconds_total = resolve_duration(duration_seconds, fmt) \
        or DEFAULT_LONG_SECONDS
    plan = duration_plan(seconds_total, language)
    return {
        'reference': 'references/story-structure.md',
        'durationSeconds': seconds_total,
        'lengthClass': plan['lengthClass'],
        'targetWords': plan['targetWords'],
        'wordRange': plan['wordRange'],
        'targetBeats': plan['targetBeats'],
        'beatRange': plan['beatRange'],
        'note': ('Measured structure adapted to narrated explainers. '
                 'Percentages are cumulative positions in the narration '
                 f'and scale to the {seconds_total} s target '
                 f'(~{plan["targetWords"]} words at {plan["wordsPerSecond"]} words/second, '
                 f'~{plan["targetBeats"]} beats at one per ~9 s); real '
                 'VoiceStudio timing rules the final duration.'),
        'language': normalize_language(language),
        'beatMap': beat_map(duration_seconds=seconds_total, language=language),
        'delivery': ([f'Ritmo de referencia {words_per_second(language)} palabras/s; '
                      'frases cortas (~9 palabras), números con fuente, '
                      'pocas preguntas genuinas, premisa en los primeros '
                      'segundos y payoff al 75-90%.']
                     if normalize_language(language) == 'es'
                     else list(DELIVERY)),
    }


_NUMBER_WORDS = {
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven',
    'eight', 'nine', 'ten', 'eleven', 'twelve', 'twenty', 'thirty',
    'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred',
    'thousand', 'million', 'billion', 'half', 'double', 'twice',
}
_PREAMBLE = re.compile(
    r'^[¡¿]?(welcome|in this video|today we|hello|hi everyone|let\'s talk about|bienvenidos|bienvenidas|en este video|hoy vamos|hola)\b',
    re.IGNORECASE)
_CTA = re.compile(r'\b(subscribe|like and|follow for|comment below|suscr[ií]bete|dale like|s[ií]gueme|comenta abajo)\b',
                  re.IGNORECASE)


def _sentences(text):
    return [s.strip() for s in re.split(r'[.!?]+', text) if s.strip()]


def _words(text):
    return text.split()


def script_warnings(script, fmt=None, duration_seconds=None, language=None):
    """Soft story-structure warnings for an authored script. Never raises.

    Returns a list of plain-language notes. An empty list means the script
    sits inside the measured ranges; warnings are advice for the authoring
    agent, not validation errors. Percentage checks scale to any
    duration; the hook/closing word ceilings shrink for very short
    targets so a valid 10 s script is not warned for being 10 s.
    """
    seconds_total = resolve_duration(duration_seconds, fmt, script)
    warnings = []
    units = [u for u in (script.get('sections') or script.get('scenes') or [])
             if isinstance(u, dict) and isinstance(u.get('narration'), str)]
    narration = ' '.join(' '.join(u['narration'].split()) for u in units)
    total = len(_words(narration))
    if not total:
        return warnings
    lang = normalize_language(language or (script or {}).get('language') or 'en')
    minutes = total / (words_per_second(lang) * 60)

    # Hook / premise in the first beat.
    first = units[0]['narration'].strip() if units else ''
    if _PREAMBLE.search(first):
        warnings.append(
            'Estructura: la apertura empieza con preámbulo; di la premisa '
            'en la primera frase.' if lang == 'es' else
            'Story structure: the opening starts with preamble; state the '
            'premise in the first sentence instead.')
    hook = (script.get('retention') or {}).get('hook') or ''
    first_sentence = _sentences(first)[0] if _sentences(first) else first
    hook_limit = 25
    if seconds_total and seconds_total < SHORT_MAX_SECONDS:
        hook_limit = max(10, round(target_words(seconds_total, lang) * 0.15))
    if len(_words(hook or first_sentence)) > hook_limit:
        warnings.append(
            'Story structure: the hook runs long; the premise should land '
            'in the first seconds (first ~5% of the narration).')

    # Sentence length.
    sentences = _sentences(narration)
    if sentences:
        mean = total / len(sentences)
        if mean > 14:
            warnings.append(
                f'Story structure: sentences average {mean:.1f} words; '
                'measured scripts cluster near 9 (fast passages 6-7). '
                'Split long sentences where the meaning allows.')
        long_share = sum(1 for s in sentences if len(_words(s)) > 25)
        if long_share / len(sentences) > 0.25:
            warnings.append(
                'Story structure: over a quarter of sentences exceed 25 '
                'words; captions and retention prefer shorter lines.')

    # Number density.
    tokens = re.findall(r"[A-Za-z']+|\d[\d,.]*", narration.lower())
    numbers = sum(1 for t in tokens
                  if t[0].isdigit() or t in _NUMBER_WORDS)
    if minutes and numbers / minutes > 6:
        warnings.append(
            f'Story structure: ~{numbers / minutes:.1f} numbers per '
            'minute; keep only sourced numbers that carry the story '
            '(a handful per minute at most).')

    # Question density.
    questions = narration.count('?')
    if minutes and questions / minutes > 3.5:
        warnings.append(
            f'Story structure: ~{questions / minutes:.1f} questions per '
            'minute; a few genuine questions, mainly in the hook, read '
            'better than one at every beat.')

    # Payoff position: reserved for the final stretch (75-90%).
    payoff = (script.get('retention') or {}).get('payoff') or ''
    if payoff:
        start = narration.find(' '.join(payoff.split()))
        if start >= 0:
            pct = len(_words(narration[:start])) / total * 100
            if pct < 55:
                warnings.append(
                    f'Story structure: the payoff lands at ~{pct:.0f}% of '
                    'the narration; reserve the verdict for the final '
                    'block (75-90%) and let earlier blocks close on '
                    'results that open the next.')

    # Closing consequence.
    last = units[-1]['narration'].strip() if units else ''
    closing_floor = 8
    if seconds_total and seconds_total < SHORT_MAX_SECONDS:
        closing_floor = min(8, max(3, target_words(seconds_total) // 4))
    if last and len(_words(last)) < closing_floor and len(units) > 1:
        warnings.append(
            'Story structure: the closing beat is very short; end on the '
            'consequence in one or two short sentences.')
    elif last and _CTA.search(last) and len(_sentences(last)) <= 1:
        warnings.append(
            'Estructura: el guion termina en un llamado a la acción; pon '
            'la consecuencia primero.' if lang == 'es' else
            'Story structure: the script ends on a call to action; put '
            'the consequence first and any CTA after the payoff.')
    return warnings
