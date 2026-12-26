"""Film-only acceptance tests (SPEC for the final integration).

These tests are written against the film-only SPEC, not against today's
API details, so they are deliberately tolerant about where values live
in the dict returned by ``chat_queue.plan_intake``: questions, options,
``normalized`` (including per-request entries) and the summary are all
searched by reasonable key names (snake_case / camelCase, ES / EN).

SPEC under test:
  * mode is always ``film`` -- intake never asks about mode / Fast;
  * intake asks corto/largo (short/long) when that is missing;
  * a missing style offers 4+ recommended Film styles;
  * exact duration 10-1800 seconds (9 and 1801 rejected, simple
    message naming the limits);
  * vertical 45s, vertical 10min, horizontal 30s and horizontal 30min
    are all accepted (orientation and duration are independent);
  * narration word target scales at ~2.4 words/second;
  * a vertical Film job is 1080x1920;
  * the 3 formerly ported styles (halftone-dossier, vintage-collage,
    colored-pencil) are Film now or out of the catalog.

Pre-integration most of these FAIL on purpose; that failure list is
the integration checklist. Do not weaken them to match the old
Fast/Film behaviour.
"""
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import chat_queue  # noqa: E402

TOPIC = 'Por qué el cielo es azul'
FORMERLY_PORTED = ('halftone-dossier', 'vintage-collage', 'colored-pencil')


# --- tolerant accessors over the plan_intake result -------------------------

def _norm_key(key):
    return re.sub(r'[^a-z0-9]', '', str(key).lower())


def _walk(node):
    """Yield (normalized_key, value, parent_dict) for every dict entry."""
    if isinstance(node, dict):
        for key, value in node.items():
            yield _norm_key(key), value, node
            yield from _walk(value)
    elif isinstance(node, (list, tuple)):
        for item in node:
            yield from _walk(item)


def _values_for(plan, keys):
    wanted = {_norm_key(k) for k in keys}
    return [value for key, value, _parent in _walk(plan) if key in wanted]


def _strings_for(plan, keys):
    return [str(v) for v in _values_for(plan, keys)
            if isinstance(v, (str, int, float))]


def questions_of(plan):
    found = []
    for key in ('questions', 'preguntas'):
        for value in _values_for(plan, (key,)):
            if isinstance(value, (list, tuple)):
                found.extend(str(item) for item in value)
            elif isinstance(value, str):
                found.append(value)
    # Conflict / alternative messages are questions to the user too.
    for key in ('conflicts', 'alternative', 'alternatives'):
        for value in _values_for(plan, (key,)):
            for msg_key, msg, _parent in _walk(value):
                if msg_key in ('message', 'mensaje', 'question',
                               'pregunta') and isinstance(msg, str):
                    found.append(msg)
    return found


def errors_of(plan):
    found = []
    for value in _values_for(plan, ('errors', 'error', 'errores')):
        if isinstance(value, (list, tuple)):
            found.extend(str(item) for item in value)
        elif isinstance(value, str) and value:
            found.append(value)
    return found


def is_complete(plan):
    if isinstance(plan.get('complete'), bool):
        return plan['complete'] and not errors_of(plan)
    if isinstance(plan.get('completo'), bool):
        return plan['completo'] and not errors_of(plan)
    return not questions_of(plan) and not errors_of(plan)


def normalized_of(plan):
    for key in ('normalized', 'normalizado', 'request', 'job'):
        value = plan.get(key)
        if isinstance(value, dict):
            return value
    return plan


def mode_values(plan):
    return [str(v).strip().lower()
            for v in _values_for(plan, ('mode', 'modo'))
            if isinstance(v, str)]


def duration_seconds(plan):
    """Exact duration in seconds, wherever the final API stores it."""
    minute_keys = ('duration_min', 'durationMin', 'duration_minutes',
                   'durationMinutes', 'minutes', 'minutos')
    second_keys = ('duration_sec', 'durationSec', 'duration_seconds',
                   'durationSeconds', 'exact_duration_sec',
                   'target_duration_sec', 'targetDurationSec',
                   'duration', 'duracion', 'duración', 'length_sec',
                   'lengthSec', 'seconds', 'segundos')
    for value in _values_for(plan, second_keys):
        if isinstance(value, bool):
            continue
        if isinstance(value, (int, float)):
            return float(value)
        if isinstance(value, str):
            match = re.fullmatch(r'\s*(\d+(?:\.\d+)?)\s*(s|sec|seg|'
                                 r'seconds|segundos)?\s*', value.lower())
            if match:
                return float(match.group(1))
    for value in _values_for(plan, minute_keys):
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            return float(value) * 60
    return None


def word_target(plan):
    """Narration word target (midpoint if the API gives a range)."""
    def numbers(keys):
        out = []
        for value in _values_for(plan, keys):
            if isinstance(value, bool):
                continue
            if isinstance(value, (int, float)):
                out.append(float(value))
            elif isinstance(value, (list, tuple)):
                nums = [float(v) for v in value
                        if isinstance(v, (int, float))
                        and not isinstance(v, bool)]
                if len(nums) >= 2:
                    out.append(sum(nums[:2]) / 2)
            elif isinstance(value, dict):
                nums = [float(v) for k, v in value.items()
                        if _norm_key(k) in ('min', 'max', 'minimum',
                                            'maximum', 'low', 'high')
                        and isinstance(v, (int, float))]
                if len(nums) >= 2:
                    out.append(sum(nums[:2]) / 2)
        return out

    direct = numbers(('target_words', 'targetWords', 'words', 'word_count',
                      'wordCount', 'estimated_words', 'estimatedWords',
                      'narration_words', 'narrationWords', 'script_words',
                      'scriptWords', 'palabras', 'word_target',
                      'wordTarget', 'words_target', 'word_range',
                      'wordRange', 'words_range', 'wordsRange'))
    if direct:
        return direct[0]
    mins = numbers(('min_words', 'minWords', 'words_min', 'palabras_min'))
    maxs = numbers(('max_words', 'maxWords', 'words_max', 'palabras_max'))
    if mins and maxs:
        return (mins[0] + maxs[0]) / 2
    if mins or maxs:
        return (mins or maxs)[0]
    summary = ' '.join(_strings_for(plan, ('summary', 'resumen')))
    match = re.search(r'(\d[\d.,]*)\s*(palabras|words)\b', summary.lower())
    if match:
        return float(match.group(1).replace(',', '').replace('.', ''))
    return None


def dimensions(plan):
    """(width, height) pairs found in normalized / job data."""
    pairs = []
    scope = normalized_of(plan)
    for _key, _value, parent in _walk(scope):
        width = height = None
        for k, v in parent.items():
            nk = _norm_key(k)
            if nk in ('width', 'ancho') and isinstance(v, (int, float)):
                width = int(v)
            if nk in ('height', 'alto') and isinstance(v, (int, float)):
                height = int(v)
        if width and height:
            pairs.append((width, height))
    for value in _values_for(scope, ('dimensions', 'dimension',
                                     'resolution', 'resolucion',
                                     'canvas', 'size', 'tamano', 'tamaño')):
        if isinstance(value, (list, tuple)) and len(value) >= 2:
            try:
                pairs.append((int(value[0]), int(value[1])))
            except (TypeError, ValueError):
                pass
        elif isinstance(value, str):
            match = re.search(r'(\d{3,5})\s*[x×]\s*(\d{3,5})', value)
            if match:
                pairs.append((int(match.group(1)), int(match.group(2))))
    for _key, value, _parent in _walk(scope):
        if isinstance(value, str):
            match = re.search(r'\b(1080)\s*[x×]\s*(1920)\b', value)
            if match:
                pairs.append((1080, 1920))
    return pairs


def orientation_tokens(plan):
    values = _strings_for(normalized_of(plan),
                          ('format', 'formato', 'orientation',
                           'orientacion', 'orientación', 'aspect',
                           'aspect_ratio', 'aspectRatio', 'layout',
                           'direction'))
    return ' '.join(values).lower()


def recommended_styles(plan):
    for key in ('recommendedStyles', 'recommended_styles',
                'recommended', 'style_options', 'styleOptions',
                'estilos_recomendados'):
        for value in _values_for(plan, (key,)):
            if isinstance(value, (list, tuple)) and value:
                return list(value)
    return []


def style_slug(entry):
    if isinstance(entry, dict):
        for key in ('slug', 'id', 'style', 'name', 'label'):
            if entry.get(key):
                return str(entry[key]).split(':')[-1].strip().lower()
    return str(entry).split(':')[-1].strip().lower()


def catalog_and_engines():
    templates = SKILL / 'templates'
    catalog, status = {}, {}
    try:
        raw = json.loads((templates / 'lemo-catalog.json')
                         .read_text(encoding='utf-8'))
        if isinstance(raw, dict):
            catalog = {str(k).split(':')[-1].lower(): v
                       for k, v in raw.items()}
        elif isinstance(raw, list):
            catalog = {style_slug(row): row for row in raw}
    except Exception:
        catalog = {}
    try:
        raw = json.loads((templates / 'film-engines.json')
                         .read_text(encoding='utf-8'))
        rows = raw.get('styles', []) if isinstance(raw, dict) else raw
        status = {style_slug(row): str(row.get('status', '')).lower()
                  for row in rows if isinstance(row, dict)}
    except Exception:
        status = {}
    return catalog, status


def request(orientation='vertical', seconds=45, style='auto', **extra):
    """One request, spelled with every reasonable alias at once.

    Orientation and duration are independent in the SPEC, so the
    request carries format/orientation/aspect plus an exact duration
    under its common key names; whichever the final API reads, the
    values agree with each other.
    """
    req = {
        'topic': TOPIC,
        'language': 'es',
        'style': style,
        'format': orientation,
        'orientation': orientation,
        'aspect_ratio': '9:16' if orientation == 'vertical' else '16:9',
        'aspectRatio': '9:16' if orientation == 'vertical' else '16:9',
        'length': 'short' if seconds <= 90 else 'long',
        'duration_sec': seconds,
        'durationSec': seconds,
        'duration_seconds': seconds,
        'duration': seconds,
        'captions': 'burned',
        'musicBed': 'auto',
        'music_bed': 'auto',
    }
    req.update(extra)
    return req


def plan_or_error(req):
    """(plan, error_message): a raised rejection is a valid rejection."""
    try:
        return chat_queue.plan_intake(req), None
    except Exception as exc:  # rejection may be raised, not returned
        return None, str(exc)


class FilmOnlyAcceptanceTests(unittest.TestCase):
    def assert_mode_always_film(self, plan):
        modes = mode_values(plan)
        if modes:
            self.assertEqual(
                set(modes), {'film'},
                f'every mode value in the plan must be film, got {modes}')
        else:
            summary = ' '.join(
                _strings_for(plan, ('summary', 'resumen'))).lower()
            self.assertIn('film', summary,
                          'no mode field and summary never says film')

    def assert_no_mode_or_fast_question(self, plan):
        text = '\n'.join(questions_of(plan))
        self.assertNotRegex(
            text, r'(?i)\bfast\b',
            f'intake must never offer/ask Fast, questions were:\n{text}')
        self.assertNotRegex(
            text, r'(?i)(¿[^?\n]*\bmodo\b|which mode|what mode)',
            f'intake must never ask about mode, questions were:\n{text}')

    def assert_accepted(self, req, seconds, orientation):
        plan, error = plan_or_error(req)
        self.assertIsNone(error, f'request rejected with: {error}')
        self.assertTrue(
            is_complete(plan),
            f'expected complete intake, questions: {questions_of(plan)} '
            f'errors: {errors_of(plan)}')
        self.assertEqual(questions_of(plan), [])
        self.assert_mode_always_film(plan)
        found = duration_seconds(plan)
        self.assertIsNotNone(
            found, 'normalized plan carries no exact duration '
                   f'(keys seen: {sorted(normalized_of(plan))})')
        self.assertEqual(found, float(seconds),
                         'duration must be exact, not bucketed')
        tokens = orientation_tokens(plan)
        wanted = (('vertical', '9:16', 'portrait', 'short-form')
                  if orientation == 'vertical'
                  else ('horizontal', '16:9', 'landscape', 'long-form'))
        self.assertTrue(
            any(token in tokens for token in wanted),
            f'normalized plan does not record {orientation} '
            f'orientation (format/orientation values: {tokens!r})')
        return plan

    # -- mode is always film -------------------------------------------------

    def test_mode_is_always_film(self):
        variants = [{}, {'mode': 'film'}, {'mode': 'fast'},
                    {'mode': 'rápido'}, {'mode': 'turbo'}, {'mode': None}]
        for extra in variants:
            with self.subTest(extra=extra):
                plan, error = plan_or_error(request(**extra))
                self.assertIsNone(error, f'rejected with: {error}')
                self.assertTrue(
                    is_complete(plan),
                    f'questions: {questions_of(plan)}')
                self.assert_mode_always_film(plan)
                self.assert_no_mode_or_fast_question(plan)

    def test_intake_never_asks_mode_or_fast(self):
        scenarios = {
            'nothing given': {'language': 'es'},
            'missing style vertical': {
                'topic': TOPIC, 'language': 'es', 'format': 'vertical',
                'orientation': 'vertical', 'duration_sec': 45,
                'duration': 45},
            'missing style horizontal': {
                'topic': TOPIC, 'language': 'es',
                'format': 'horizontal', 'orientation': 'horizontal',
                'duration_sec': 600, 'duration': 600},
            'formerly ported style': request(
                'horizontal', 60, style='halftone-dossier'),
            'invalid mode': request(mode='turbo'),
            'duration too short': request('vertical', 9),
        }
        for name, req in scenarios.items():
            with self.subTest(scenario=name):
                plan, error = plan_or_error(req)
                if plan is None:
                    self.assertNotRegex(error, r'(?i)\bfast\b')
                    continue
                self.assert_no_mode_or_fast_question(plan)
                # No conflict/alternative option may route to Fast either.
                option_modes = []
                for key in ('conflicts', 'alternative', 'alternatives',
                            'options', 'opciones'):
                    for value in _values_for(plan, (key,)):
                        option_modes.extend(
                            str(v).lower() for k, v, _p in _walk(value)
                            if k in ('mode', 'modo')
                            and isinstance(v, str))
                self.assertTrue(
                    all(m == 'film' for m in option_modes),
                    f'options route to non-film modes: {option_modes}')

    # -- corto/largo question --------------------------------------------------

    def test_asks_corto_largo_when_missing(self):
        plan, error = plan_or_error(
            {'topic': TOPIC, 'language': 'es', 'style': 'auto'})
        self.assertIsNone(error)
        self.assertFalse(is_complete(plan),
                         'intake completed without corto/largo')
        text = '\n'.join(questions_of(plan)).lower()
        self.assertRegex(
            text, r'(corto|largo|short|long|vertical|horizontal)',
            f'no corto/largo question in: {text}')

    def test_asks_duration_when_orientation_given_but_no_duration(self):
        req = request('vertical', 45)
        for key in ('duration_sec', 'durationSec', 'duration_seconds',
                    'duration', 'length'):
            req.pop(key, None)
        plan, error = plan_or_error(req)
        self.assertIsNone(error)
        self.assertFalse(
            is_complete(plan),
            'intake completed without an exact duration / corto-largo')
        text = '\n'.join(questions_of(plan)).lower()
        self.assertRegex(
            text,
            r'(corto|largo|short|long|duraci|duration|segundo|second|'
            r'minuto|minute|cuánto|cuanto|how long)',
            f'no duration/corto-largo question in: {text}')

    # -- style recommendations -------------------------------------------------

    def test_missing_style_offers_four_plus_film_styles(self):
        _catalog, status = catalog_and_engines()
        for orientation, seconds in (('vertical', 45),
                                     ('horizontal', 600)):
            with self.subTest(orientation=orientation):
                req = request(orientation, seconds)
                req.pop('style')
                plan, error = plan_or_error(req)
                self.assertIsNone(error)
                self.assertFalse(is_complete(plan))
                recs = recommended_styles(plan)
                self.assertGreaterEqual(
                    len(recs), 4,
                    f'expected 4+ recommended styles, got {recs}')
                slugs = [style_slug(rec) for rec in recs]
                self.assertGreaterEqual(
                    len(set(slugs)), 4,
                    f'recommendations must be distinct: {slugs}')
                for rec, slug in zip(recs, slugs):
                    label = json.dumps(rec, ensure_ascii=False).lower() \
                        if isinstance(rec, dict) else str(rec).lower()
                    self.assertNotRegex(
                        label, r'\bfast\b',
                        f'recommended style {slug} is marked Fast: {rec}')
                    if slug in status:
                        self.assertIn(
                            status[slug],
                            ('verified', 'film', 'film-verified', 'ready', 'illustrated'),
                            f'recommended style {slug} is not Film '
                            f'(engine status: {status[slug]!r})')

    # -- exact duration ---------------------------------------------------------

    def test_duration_boundaries_10_and_1800_accepted(self):
        self.assert_accepted(request('vertical', 10), 10, 'vertical')
        self.assert_accepted(request('horizontal', 1800), 1800,
                             'horizontal')

    def test_duration_9_and_1801_rejected_with_simple_message(self):
        for seconds in (9, 1801):
            with self.subTest(seconds=seconds):
                plan, error = plan_or_error(request('vertical', seconds))
                if plan is not None:
                    self.assertFalse(
                        is_complete(plan),
                        f'{seconds}s must be rejected, plan completed')
                    messages = questions_of(plan) + errors_of(plan)
                else:
                    messages = [error]
                self.assertTrue(messages,
                                f'{seconds}s rejected silently')
                self.assertLessEqual(
                    len(messages), 2,
                    f'rejection must be one simple message: {messages}')
                simple = [m for m in messages
                          if '10' in m and ('1800' in m or '30' in m)]
                self.assertTrue(
                    simple,
                    f'rejection must name the 10-1800s limits: {messages}')
                for message in simple:
                    self.assertLessEqual(
                        len(message), 300,
                        f'rejection message is not simple: {message!r}')
                    self.assertNotRegex(message, r'(?i)\bfast\b')

    def test_orientation_duration_combinations_accepted(self):
        combos = [('vertical', 45), ('vertical', 600),
                  ('horizontal', 30), ('horizontal', 1800)]
        for orientation, seconds in combos:
            with self.subTest(orientation=orientation, seconds=seconds):
                self.assert_accepted(request(orientation, seconds),
                                     seconds, orientation)

    # -- word target scaling ------------------------------------------------------

    def test_word_target_scales_at_about_2_4_per_second(self):
        targets = {}
        for orientation, seconds in (('vertical', 45),
                                     ('vertical', 600),
                                     ('horizontal', 1800)):
            with self.subTest(seconds=seconds):
                plan, error = plan_or_error(request(orientation, seconds))
                self.assertIsNone(error)
                self.assertTrue(is_complete(plan),
                                f'questions: {questions_of(plan)}')
                words = word_target(plan)
                self.assertIsNotNone(
                    words, 'normalized plan carries no word target '
                           f'(keys seen: {sorted(normalized_of(plan))})')
                expected = 2.4 * seconds
                self.assertAlmostEqual(
                    words, expected, delta=max(15, expected * 0.25),
                    msg=f'{seconds}s should target ~{expected:.0f} words '
                        f'at 2.4/s, got {words}')
                targets[seconds] = words
        self.assertEqual(
            sorted(targets), [45, 600, 1800],
            f'word target missing for some durations: {targets}')
        ratio = targets[600] / targets[45]
        self.assertTrue(
            8 <= ratio <= 20,
            f'words must scale with duration: 600s/45s ratio {ratio:.1f}, '
            f'expected ~13.3')

    # -- vertical Film job size -----------------------------------------------------

    def test_vertical_film_job_is_1080x1920(self):
        plan = self.assert_accepted(request('vertical', 45), 45,
                                    'vertical')
        self.assertIn(
            (1080, 1920), dimensions(plan),
            'vertical Film job must be 1080x1920; dimensions found: '
            f'{dimensions(plan)} in {normalized_of(plan)}')

    # -- formerly ported styles -------------------------------------------------------

    def test_formerly_ported_styles_are_film_or_out_of_catalog(self):
        catalog, status = catalog_and_engines()
        for slug in FORMERLY_PORTED:
            with self.subTest(style=slug):
                if slug in catalog and slug in status:
                    self.assertIn(
                        status[slug],
                        ('verified', 'film', 'film-verified', 'ready', 'illustrated'),
                        f'{slug} is still in the catalog but not Film '
                        f'(engine status: {status[slug]!r}); it must be '
                        'Film or out of the catalog')
                plan, error = plan_or_error(
                    request('horizontal', 60, style=slug))
                if slug in catalog:
                    # Still offered => it must work as Film, complete,
                    # with no Fast detour.
                    self.assertIsNone(error)
                    self.assertTrue(
                        is_complete(plan),
                        f'{slug} in catalog but intake asks: '
                        f'{questions_of(plan)}')
                    self.assert_mode_always_film(plan)
                if plan is not None:
                    self.assert_no_mode_or_fast_question(plan)


if __name__ == '__main__':
    unittest.main()
