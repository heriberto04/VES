"""Chat-first queue: intake questions, batches, run events, resume."""
import json
import sqlite3
from contextlib import closing
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import agent_authoring  # noqa: E402
import chat_queue  # noqa: E402
import dashboard_production  # noqa: E402


def fake_create_factory(projects, waiting_topics=(), fail_topics=()):
    """create_job stand-in: real DB row + project folder, no brief logic."""
    calls = []

    def fake_create(projects_arg, topic, fmt, style, captions,
                    caption_font='auto', mode='film', music_bed='auto',
                    music_volume=1, sfx_volume=1, orientation=None,
                    duration_seconds=None, language=None, characters=None,
                    style_lock=None):
        calls.append(topic)
        if topic in fail_topics:
            raise ValueError(f'cannot create {topic}')
        job_id = f'job-{len(calls)}'
        project_name = f'proj-{len(calls)}'
        waiting = topic in waiting_topics
        with closing(agent_authoring.connect(projects)) as db, db:
            db.execute(
                'INSERT INTO jobs (id,topic,format,style,captions,project,'
                'status,stage,created,caption_font,mode,music_bed,'
                'music_volume,sfx_volume) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                (job_id, topic, fmt, style, captions, project_name,
                 'waiting-agent' if waiting else 'queued',
                 agent_authoring.WAITING_STAGE if waiting
                 else 'Waiting in queue',
                 time.time(), caption_font, mode, music_bed,
                 music_volume, sfx_volume))
        project = Path(projects) / project_name
        project.mkdir(parents=True, exist_ok=True)
        if waiting:
            (project / 'authoring').mkdir(exist_ok=True)
            (project / 'authoring' / 'AUTHORING.md').write_text(
                '# brief', encoding='utf-8')
            (project / 'authoring' / 'brief.json').write_text(
                '{}', encoding='utf-8')
        job = {'id': job_id, 'topic': topic, 'format': fmt, 'style': style,
               'captions': captions, 'project': project_name,
               'caption_font': caption_font, 'mode': mode,
               'music_bed': music_bed, 'orientation': orientation,
               'durationSeconds': duration_seconds, 'language': language,
               'styleLock': style_lock}
        return job, waiting

    return fake_create, calls


class IntakeTests(unittest.TestCase):
    def complete_request(self, **overrides):
        request = {'topic': 'Why tides happen', 'orientation': 'horizontal',
                   'duration': '3 minutos', 'style': 'auto',
                   'language': 'en', 'captions': 'burned',
                   'music_bed': 'auto'}
        request.update(overrides)
        return request

    def test_first_question_is_topic_only(self):
        plan = chat_queue.plan_intake({})
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 1)
        next_q = plan['nextQuestion']
        self.assertEqual(next_q['step'], 'topic')
        self.assertEqual(next_q['paso'], 'topic')
        self.assertEqual(next_q['stepNumber'], 1)
        self.assertIn('¿De qué trata el video?', next_q['pregunta'])
        self.assertEqual(plan['questions'], [next_q['question']])
        self.assertNotIn('Fast', next_q['question'])
        self.assertEqual(plan['normalized']['mode'], 'film')
        self.assertEqual(plan['conflicts'], [])
        self.assertEqual(plan['answers'], {})

    def test_exact_sequence_one_question_at_a_time(self):
        # 1 tema, 2 vertical/horizontal, 3 duración, 4 estilo con
        # fotos + link a todos, 5 idioma, 6 captions, 7 cama.
        # Típico total: 7 preguntas, una por mensaje.
        state = {}
        script = [
            ('topic', {'topics': ['Por qué hay mareas']}),
            ('orientation', {'orientation': 'vertical'}),
            ('duration', {'duration': '45 segundos'}),
            ('style', {'style': '2'}),  # escoge por número
            ('language', {'language': 'es'}),
            ('captions', {'captions': 'burned'}),
            ('music', {'music_bed': 'auto'}),
        ]
        for number, (step, answer) in enumerate(script, 1):
            plan = chat_queue.plan_intake(state)
            self.assertFalse(plan['complete'], step)
            self.assertEqual(len(plan['questions']), 1, step)
            next_q = plan['nextQuestion']
            self.assertEqual(next_q['step'], step)
            self.assertEqual(next_q['stepNumber'], number)
            self.assertEqual(next_q['answers'], plan['answers'])
            if step == 'style':
                self.assertGreaterEqual(len(next_q['opciones']), 5)
                self.assertGreaterEqual(len(next_q['fotos']), 4)
                for foto in next_q['fotos']:
                    self.assertTrue(foto['path'].endswith('.jpg'))
                    self.assertIn('raw.githubusercontent.com',
                                  foto['rawUrl'])
                    self.assertIn(foto['rawUrl'], next_q['pregunta'])
                self.assertEqual(
                    next_q['contactSheet']['path'],
                    'docs/images/styles-contact-sheet.jpg')
                self.assertIn(next_q['contactSheet']['url'],
                              next_q['pregunta'])
                self.assertIn('github.com/heriberto04/VES',
                              next_q['contactSheet']['url'])
            state = {**plan['answers'], **answer}
        plan = chat_queue.plan_intake(state)
        self.assertTrue(plan['complete'])
        self.assertEqual(plan['questions'], [])
        self.assertIsNone(plan['nextQuestion'])
        self.assertEqual(plan['normalized']['orientation'], 'vertical')
        self.assertEqual(plan['normalized']['durationSeconds'], 45)
        self.assertEqual(plan['normalized']['language'], 'es')
        self.assertIn('vertical, 45s, idioma es', plan['summary'])

    def test_story_adds_eighth_characters_question(self):
        base = {'topics': ['Un cuento de dos personajes que hablan'],
                'orientation': 'horizontal', 'duration': 'largo',
                'style': 'auto', 'language': 'es',
                'captions': 'burned', 'music_bed': 'auto'}
        plan = chat_queue.plan_intake(base)
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 1)
        self.assertEqual(plan['nextQuestion']['step'], 'characters')
        self.assertEqual(plan['nextQuestion']['stepNumber'], 8)
        self.assertIn('personajes', plan['nextQuestion']['pregunta'])
        # Una sola voz salta el paso; personajes con género/edad/apariencia también.
        plan = chat_queue.plan_intake({**base, 'singleVoice': True})
        self.assertTrue(plan['complete'])
        plan = chat_queue.plan_intake({**base, 'characters': [
            {'name': 'Luna', 'gender': 'mujer', 'age': 30,
             'appearance': 'vestido morado, pelo largo negro'},
            {'name': 'Sol', 'gender': 'hombre', 'age': 40,
             'appearance': 'chaqueta roja, gafas redondas'}]})
        self.assertTrue(plan['complete'])
        # Personajes sin género: misma pregunta 8, específica.
        plan = chat_queue.plan_intake({**base, 'characters': [
            {'name': 'Luna'}]})
        self.assertEqual(plan['nextQuestion']['step'], 'characters')
        self.assertIn('Luna', plan['nextQuestion']['pregunta'])

    def test_given_data_skips_its_question(self):
        # Todo dado menos la cama: solo pregunta la cama (paso 7).
        plan = chat_queue.plan_intake({
            'topic': 'Mareas', 'orientation': 'vertical',
            'duration': '45 segundos', 'style': 'auto',
            'language': 'es', 'captions': 'burned'})
        self.assertEqual(len(plan['questions']), 1)
        self.assertEqual(plan['nextQuestion']['step'], 'music')
        self.assertEqual(plan['nextQuestion']['stepNumber'], 7)
        opciones = [o['id'] for o in plan['nextQuestion']['opciones']]
        self.assertEqual(opciones[0], 'auto')
        self.assertIn('documentary', opciones)
        self.assertIn('off', opciones)
        # Tema + orientación dados: sigue duración (paso 3).
        plan = chat_queue.plan_intake({
            'topic': 'Mareas', 'orientation': 'horizontal'})
        self.assertEqual(plan['nextQuestion']['step'], 'duration')
        self.assertEqual(plan['nextQuestion']['stepNumber'], 3)
        # Estado previo + respuesta nueva continúa sin repetir.
        plan = chat_queue.plan_intake({
            'answers': {'topics': ['Mareas'], 'orientation': 'vertical'},
            'duration': '45 segundos'})
        self.assertEqual(plan['nextQuestion']['step'], 'style')
        self.assertEqual(plan['answers']['orientation'], 'vertical')
        self.assertEqual(plan['answers']['durationSeconds'], 45)

    def test_complete_request_zero_questions_no_defaults(self):
        plan = chat_queue.plan_intake({
            'topics': ['Tides', 'Moon phases'], 'orientation': 'horizontal',
            'duration': '3 minutos', 'style': 'lemo:crayon-world',
            'captions': 'selectable', 'music': 'off', 'quantity': 2,
            'language': 'en', 'captions': 'burned',
            'music_bed': 'auto'})
        self.assertTrue(plan['complete'])
        self.assertEqual(plan['questions'], [])
        self.assertEqual(plan['normalized']['defaults'], {})
        self.assertEqual(plan['normalized']['format'], 'long-form')
        self.assertEqual(plan['normalized']['orientation'], 'horizontal')
        self.assertEqual(plan['normalized']['durationSeconds'], 180)
        self.assertEqual(plan['normalized']['lengthClass'], 'long')
        self.assertEqual(plan['normalized']['targetWords'], 432)
        self.assertEqual(plan['normalized']['mode'], 'film')
        self.assertEqual(len(plan['normalized']['requests']), 2)
        self.assertEqual(plan['normalized']['requests'][0]['language'], 'en')

    def test_defaults_quantity_and_short_class_duration(self):
        plan = chat_queue.plan_intake({
            'topics': ['A', 'B', 'C'], 'lengthClass': 'short',
            'orientation': 'vertical', 'style': 'auto', 'language': 'es',
            'captions': 'burned', 'music_bed': 'auto'})
        self.assertTrue(plan['complete'])
        normalized = plan['normalized']
        self.assertEqual(normalized['quantity'], 3)
        # Auto resolves at intake to one locked slug (never 'auto'
        # downstream, never a combination).
        self.assertNotEqual(normalized['style'], 'auto')
        self.assertEqual(normalized['styleLock']['slug'],
                         normalized['style'])
        self.assertFalse(normalized['styleLock']['allowMixing'])
        self.assertEqual(normalized['captions'], 'burned')
        self.assertEqual(normalized['music_bed'], 'auto')
        self.assertEqual(normalized['mode'], 'film')
        self.assertEqual(normalized['durationSeconds'], 45)
        self.assertEqual(normalized['defaults']['durationSeconds'], 45)

    def test_quantity_above_topics_asks_for_missing(self):
        plan = chat_queue.plan_intake(self.complete_request(quantity=3))
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 1)
        self.assertIn('2 missing topics', plan['questions'][0])

    def test_film_vertical_short_is_not_a_conflict(self):
        plan = chat_queue.plan_intake(self.complete_request(
            orientation='vertical', duration='45 segundos',
            language='es'))
        self.assertTrue(plan['complete'])
        self.assertEqual(plan['conflicts'], [])
        self.assertEqual(plan['normalized']['format'], 'short-form')
        self.assertEqual(plan['normalized']['lengthClass'], 'short')

    def test_formerly_ported_styles_accepted_in_film(self):
        for style in ('lemo:halftone-dossier', 'vintage-collage',
                      'lemo:colored-pencil'):
            plan = chat_queue.plan_intake(self.complete_request(
                style=style, duration='largo'))
            self.assertTrue(plan['complete'], style)
            self.assertEqual(plan['conflicts'], [])
            self.assertEqual(plan['normalized']['mode'], 'film')

    def test_missing_style_asks_with_four_recommended_plus_auto(self):
        plan = chat_queue.plan_intake({
            'topic': 'Por qué los puentes no se caen',
            'orientation': 'vertical', 'duration': '45 segundos',
            'language': 'es', 'captions': 'burned',
            'music_bed': 'auto'})
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 1)
        recs = plan['recommendedStyles']
        self.assertGreaterEqual(len(recs), 4)
        catalog = json.loads((SKILL / 'templates' / 'lemo-catalog.json')
                             .read_text(encoding='utf-8'))
        self.assertEqual(len(catalog), 99)
        for rec in recs:
            self.assertIn(rec['slug'], catalog)
            self.assertTrue(rec['name'] and rec['reason'])
            self.assertEqual(rec['mode'], 'film')
            self.assertEqual(rec['modeLabel'], 'Film')
            self.assertIn(rec['name'], plan['questions'][0])
        self.assertIn('Auto — escoge tú', plan['questions'][0])
        self.assertIn('brick-toy', [rec['slug'] for rec in recs])

    def test_recommendations_never_exclude_formerly_ported_styles(self):
        recs = chat_queue.recommend_styles(['Tides'], 'horizontal',
                                           lang='en', count=14)
        slugs = [rec['slug'] for rec in recs]
        for slug in chat_queue.PORTED_FILM_STYLES:
            self.assertIn(slug, slugs)
        self.assertTrue(all(rec['mode'] == 'film' for rec in recs))

    def test_style_given_or_auto_never_asks_style(self):
        for style in ('lemo:brick-toy', 'auto'):
            plan = chat_queue.plan_intake(self.complete_request(style=style))
            self.assertTrue(plan['complete'], style)
            self.assertEqual(plan['recommendedStyles'], [])
            self.assertNotIn('Which style', ' '.join(plan['questions']))

    def test_vertical_recommendations_are_all_film(self):
        plan = chat_queue.plan_intake({
            'sessionSeed': 'game-levels',
            'topic': 'Un juego de niveles', 'orientation': 'vertical',
            'duration': '45 segundos', 'language': 'es', 'captions': 'burned',
            'music_bed': 'auto'})
        for rec in plan['recommendedStyles']:
            self.assertEqual(rec['mode'], 'film')
            self.assertEqual(rec['modeLabel'], 'Film')
        self.assertIn('pixel-rpg',
                      [rec['slug'] for rec in plan['recommendedStyles']])
        self.assertNotIn('Fast', plan['questions'][0])

    def test_topic_without_answers_asks_orientation_next(self):
        plan = chat_queue.plan_intake({
            'topic': 'El misterio del triángulo de las Bermudas'})
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 1)
        self.assertEqual(plan['nextQuestion']['step'], 'orientation')
        self.assertIn('¿Vertical 9:16 u horizontal 16:9?',
                      plan['questions'][0])
        self.assertEqual(plan['normalized']['language'], 'es')
        self.assertTrue(plan['normalized']['languageSuggested'])
        self.assertFalse(plan['normalized']['languageExplicit'])

    def test_exact_durations_es_en(self):
        cases = [('45 segundos', 45, 'short'), ('3 minutos', 180, 'long'),
                 ('1:30', 90, 'short'), ('media hora', 1800, 'long'),
                 ('90 seconds', 90, 'short'), ('2 min 30 s', 150, 'long'),
                 ('tres minutos', 180, 'long'), ('10s', 10, 'short'),
                 (600, 600, 'long')]
        for value, seconds, length_class in cases:
            plan = chat_queue.plan_intake(self.complete_request(
                duration=value))
            self.assertTrue(plan['complete'], value)
            self.assertEqual(plan['normalized']['durationSeconds'],
                             seconds, value)
            self.assertEqual(plan['normalized']['lengthClass'],
                             length_class, value)

    def test_duration_limits_10_and_1800(self):
        for value in ('10 segundos', '30 minutos', 'media hora'):
            plan = chat_queue.plan_intake(self.complete_request(
                duration=value))
            self.assertTrue(plan['complete'], value)
        for value in ('9 segundos', '31 minutos', 'una hora', 5, 1801):
            plan = chat_queue.plan_intake(self.complete_request(
                duration=value, language='es'))
            self.assertFalse(plan['complete'], value)
            self.assertEqual(len(plan['questions']), 1, value)
            self.assertIn('entre 10 segundos y 30 minutos',
                          plan['questions'][0])
            self.assertNotIn('Fast', plan['questions'][0])
            self.assertIsNone(plan['normalized']['durationSeconds'])

    def test_short_long_defaults_and_orientation_independence(self):
        # Short does not imply vertical: orientation is still asked.
        plan = chat_queue.plan_intake({
            'topic': 'Tides', 'format': 'short', 'style': 'auto',
            'language': 'en', 'captions': 'burned',
            'music_bed': 'auto'})
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 1)
        self.assertIn('Vertical 9:16 or horizontal', plan['questions'][0])
        self.assertEqual(plan['normalized']['durationSeconds'], 45)
        self.assertIsNone(plan['normalized']['orientation'])
        # Vertical does not imply long (or short): duration is asked.
        plan = chat_queue.plan_intake({
            'topic': 'Tides', 'format': 'vertical', 'style': 'auto',
            'language': 'en', 'captions': 'burned',
            'music_bed': 'auto'})
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 1)
        self.assertIn('short (10–90 seconds) or long',
                      plan['questions'][0])
        self.assertEqual(plan['normalized']['orientation'], 'vertical')
        self.assertIsNone(plan['normalized']['durationSeconds'])
        # Vertical 10 minutes and horizontal 30 seconds both complete.
        plan = chat_queue.plan_intake(self.complete_request(
            orientation='vertical', duration='10 minutos',
            language='es'))
        self.assertTrue(plan['complete'])
        self.assertEqual(plan['normalized']['lengthClass'], 'long')
        self.assertEqual(plan['normalized']['durationSeconds'], 600)
        plan = chat_queue.plan_intake(self.complete_request(
            orientation='horizontal', duration='30 seconds'))
        self.assertTrue(plan['complete'])
        self.assertEqual(plan['normalized']['lengthClass'], 'short')
        self.assertEqual(plan['normalized']['format'], 'long-form')
        # Long without a number defaults to 7 minutes.
        plan = chat_queue.plan_intake(self.complete_request(
            duration=None, lengthClass='largo'))
        self.assertTrue(plan['complete'])
        self.assertEqual(plan['normalized']['durationSeconds'], 420)

    def test_duration_word_beat_table(self):
        table = {10: (24, [20, 28], 1), 45: (108, [92, 124], 5),
                 180: (432, [367, 497], 20),
                 1800: (4320, [3672, 4968], 200)}
        for seconds, (words, word_range, beats) in table.items():
            plan = chat_queue.plan_intake(self.complete_request(
                duration=seconds))
            normalized = plan['normalized']
            self.assertEqual(normalized['targetWords'], words, seconds)
            self.assertEqual(normalized['wordRange'], word_range, seconds)
            self.assertEqual(normalized['targetBeats'], beats, seconds)

    def test_language_asked_with_suggestion_when_not_given(self):
        plan = chat_queue.plan_intake({
            'topic': 'Por qué el cielo es azul',
            'orientation': 'vertical', 'duration': '45 segundos',
            'style': 'auto', 'captions': 'burned',
            'music_bed': 'auto'})
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 1)
        self.assertEqual(plan['nextQuestion']['step'], 'language')
        self.assertEqual(plan['nextQuestion']['stepNumber'], 5)
        self.assertIn('español o en inglés', plan['questions'][0])
        self.assertIn('te sugiero español', plan['questions'][0])
        self.assertIn('puedes cambiarlo', plan['questions'][0])
        self.assertEqual(plan['normalized']['language'], 'es')
        self.assertTrue(plan['normalized']['languageSuggested'])

    def test_language_given_is_no_friction(self):
        for language in ('es', 'en', 'español', 'english'):
            plan = chat_queue.plan_intake({
                'topic': 'Por qué el cielo es azul',
                'orientation': 'vertical', 'duration': '45 segundos',
                'style': 'auto', 'language': language,
                'captions': 'burned', 'music_bed': 'auto'})
            self.assertTrue(plan['complete'], language)
            self.assertEqual(plan['questions'], [])
            self.assertTrue(plan['normalized']['languageExplicit'])
        # Spanish topic, English chosen: normalized carries en.
        plan = chat_queue.plan_intake({
            'topic': 'Por qué el cielo es azul',
            'orientation': 'vertical', 'duration': '45 segundos',
            'style': 'auto', 'language': 'en', 'captions': 'burned',
            'music_bed': 'auto'})
        self.assertEqual(plan['normalized']['language'], 'en')
        self.assertEqual(plan['normalized']['requests'][0]['language'],
                         'en')

    def test_language_said_in_chat_is_given(self):
        for topic, language in (
                ('Por qué el cielo es azul, en español', 'es'),
                ('Why the sky is blue, in English', 'en'),
                ('Mareas con audio en inglés', 'en')):
            plan = chat_queue.plan_intake({
                'topic': topic, 'orientation': 'vertical',
                'duration': '45 segundos', 'style': 'auto',
                'captions': 'burned', 'music_bed': 'auto'})
            self.assertTrue(plan['complete'], topic)
            self.assertEqual(plan['normalized']['language'], language)

    def test_mouse_vertical_recommends_component_styles(self):
        plan = chat_queue.plan_intake({
            'topic': 'Cómo funciona un mouse por dentro',
            'orientation': 'vertical', 'duration': '45 segundos',
            'language': 'es', 'captions': 'burned',
            'music_bed': 'auto'})
        self.assertFalse(plan['complete'])  # style still to pick
        recs = plan['recommendedStyles']
        # Cutaway stacks vertically in 9:16; teardown needs width;
        # dataviz is last. All Film, all can show the parts.
        self.assertEqual([rec['slug'] for rec in recs],
                         ['hardcore-info', 'teardown', 'blueprint',
                          'dataviz'])
        self.assertEqual([rec['canShowComponents'] for rec in recs],
                         [True, True, True, True])
        self.assertTrue(all(rec['mode'] == 'film' for rec in recs))
        self.assertEqual(recs[0]['componentCapability'],
                         'authored-components')
        self.assertEqual(recs[3]['componentCapability'],
                         'film-bespoke-components')
        self.assertIn('piezas: componentes autorados',
                      plan['questions'][0])
        cap = plan['semanticCapability']
        self.assertTrue(cap['needsComponents'])
        self.assertIn('mouse', cap['detectedTerms'])
        self.assertEqual(cap['componentStyles'],
                         ['hardcore-info', 'teardown', 'blueprint',
                          'dataviz'])
        self.assertEqual(cap['recommendedComponentStyle'], 'hardcore-info')
        self.assertFalse(cap['promiseComponents'])  # nothing picked yet
        self.assertNotIn('\n', cap['capabilityLine'])
        self.assertIn('a medida en Film', cap['capabilityLine'])
        self.assertNotIn('Fast', cap['capabilityLine'])
        self.assertIn(cap['capabilityLine'], plan['questions'][0])
        self.assertEqual(plan['normalized']['semanticCapability'], cap)
        self.assertEqual(cap['illustrationAdaptation'], 'automatic')
        self.assertFalse(cap['askUserAboutIllustrations'])
        self.assertEqual(cap['askOnlyFor'],
                         ['style-or-orientation-change', 'real-material'])
        self.assertEqual(cap['fastAlternatives'], [])
        self.assertTrue(all(alt['mode'] == 'film'
                            for alt in cap['componentAlternatives']))

    def test_mouse_horizontal_teardown_leads(self):
        plan = chat_queue.plan_intake({
            'topic': 'Cómo funciona un mouse por dentro',
            'orientation': 'horizontal', 'duration': 'largo',
            'language': 'es', 'captions': 'burned',
            'music_bed': 'auto'})
        recs = plan['recommendedStyles']
        self.assertEqual([rec['slug'] for rec in recs],
                         ['teardown', 'hardcore-info', 'blueprint',
                          'dataviz'])
        self.assertTrue(all(rec['mode'] == 'film' for rec in recs))
        self.assertTrue(all(rec['canShowComponents'] for rec in recs))
        self.assertEqual(plan['semanticCapability']
                         ['recommendedComponentStyle'], 'teardown')

    def test_mouse_auto_resolves_to_component_style_and_promises(self):
        plan = chat_queue.plan_intake({
            'topic': 'Cómo funciona un mouse por dentro',
            'orientation': 'vertical', 'duration': '45 segundos',
            'style': 'auto', 'language': 'es', 'captions': 'burned',
            'music_bed': 'auto'})
        self.assertTrue(plan['complete'])
        self.assertEqual(plan['questions'], [])
        self.assertEqual(plan['normalized']['style'], 'hardcore-info')
        cap = plan['semanticCapability']
        self.assertEqual(cap['autoResolvedStyle'], 'hardcore-info')
        self.assertTrue(cap['canShowComponents'])
        self.assertTrue(cap['promiseComponents'])
        self.assertIn(cap['capabilityLine'], plan['summary'])
        request = plan['normalized']['requests'][0]
        self.assertTrue(request['needs_components'])
        self.assertTrue(request['promise_components'])

    def test_mouse_generic_style_completes_film_bespoke_no_conflict(self):
        # Film bespoke scene code shows the parts in any style and
        # orientation: no conflict question, no second mode offered.
        for orientation, duration in (('vertical', '45 segundos'),
                                      ('horizontal', 'largo')):
            plan = chat_queue.plan_intake({
                'topic': 'Cómo funciona un mouse por dentro',
                'orientation': orientation, 'duration': duration,
                'style': 'lemo:crayon-world', 'language': 'es', 'captions': 'burned',
            'music_bed': 'auto'})
            self.assertTrue(plan['complete'], orientation)
            self.assertEqual(plan['questions'], [])
            self.assertEqual(plan['conflicts'], [])
            cap = plan['semanticCapability']
            self.assertEqual(cap['selectedStyleCapability'],
                             'film-bespoke-components')
            self.assertTrue(cap['canShowComponents'])
            self.assertTrue(cap['promiseComponents'])
            self.assertTrue(cap['filmCanShowComponents'])
            self.assertIsNone(cap['alternative'])
            self.assertNotIn('Fast', plan['summary'])

    def test_mouse_dataviz_and_ported_complete_film_bespoke(self):
        for style in ('lemo:dataviz', 'lemo:halftone-dossier'):
            plan = chat_queue.plan_intake({
                'topic': 'How a computer mouse works inside',
                'orientation': 'horizontal', 'duration': 'long',
                'style': style, 'language': 'en', 'captions': 'burned',
            'music_bed': 'auto'})
            self.assertTrue(plan['complete'], style)
            self.assertEqual(plan['conflicts'], [])
            cap = plan['semanticCapability']
            self.assertEqual(cap['selectedStyleCapability'],
                             'film-bespoke-components')
            self.assertTrue(cap['promiseComponents'])
            self.assertTrue(cap['filmCanShowComponents'])

    def test_mouse_diagram_styles_can_show_parts_schematically(self):
        for style, orientation in (('lemo:whiteboard', 'vertical'),
                                   ('lemo:instruction-manual',
                                    'horizontal')):
            plan = chat_queue.plan_intake({
                'topic': 'Cómo funciona un mouse por dentro',
                'orientation': orientation, 'duration': '45 segundos',
                'style': style, 'language': 'es', 'captions': 'burned',
            'music_bed': 'auto'})
            self.assertTrue(plan['complete'], style)
            cap = plan['semanticCapability']
            self.assertEqual(cap['selectedStyleCapability'],
                             'authored-diagram-components')
            self.assertTrue(cap['canShowComponents'])
            self.assertTrue(cap['promiseComponents'])

    def test_non_technical_topic_has_no_component_requirement(self):
        plan = chat_queue.plan_intake({
            'topic': 'Por qué el cielo es azul',
            'orientation': 'vertical', 'duration': '45 segundos',
            'language': 'es', 'captions': 'burned',
            'music_bed': 'auto'})
        cap = plan['semanticCapability']
        self.assertFalse(cap['needsComponents'])
        self.assertEqual(cap['componentStyles'], [])
        self.assertEqual(cap['capabilityLine'], '')
        self.assertFalse(cap['promiseComponents'])
        self.assertNotIn('piezas:', plan['questions'][0])
        self.assertNotIn('teardown',
                         [rec['slug'] for rec in plan['recommendedStyles']])

    def test_explicit_component_flag_triggers_capability(self):
        plan = chat_queue.plan_intake({
            'topic': 'Un reloj mecánico', 'orientation': 'horizontal',
            'duration': 'largo', 'style': 'auto',
            'needs_components': True, 'language': 'es', 'captions': 'burned',
            'music_bed': 'auto'})
        self.assertTrue(plan['complete'])
        self.assertEqual(plan['normalized']['style'], 'teardown')
        self.assertTrue(plan['semanticCapability']['promiseComponents'])

class BatchTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.projects = Path(self.tmp.name) / 'projects'
        self.projects.mkdir(parents=True)

    def tearDown(self):
        self.tmp.cleanup()

    def make_batch(self, requests, waiting=(), failing=()):
        fake, calls = fake_create_factory(self.projects, waiting, failing)
        with mock.patch.object(chat_queue.agent_authoring, 'create_job',
                               fake):
            result = chat_queue.create_batch(self.projects, requests)
        return result, calls

    def db_status(self, job_id):
        return chat_queue._read_jobs(self.projects)[job_id]['status']

    def test_create_batch_of_three_manifest_and_briefs(self):
        result, calls = self.make_batch(
            {'topics': ['One', 'Two', 'Three'], 'orientation': 'vertical',
             'duration': '45 segundos', 'style': 'auto', 'language': 'es',
             'captions': 'burned', 'music_bed': 'auto'},
            waiting=('Two',))
        self.assertEqual(calls, ['One', 'Two', 'Three'])
        self.assertEqual(len(result['jobs']), 3)
        self.assertEqual([job['status'] for job in result['jobs']],
                         ['queued', 'waiting-agent', 'queued'])
        self.assertEqual(len(result['briefs']), 1)
        self.assertTrue(result['briefs'][0].endswith('AUTHORING.md'))
        manifest = json.loads(Path(result['manifest']).read_text())
        self.assertEqual(manifest['batch_id'], result['batch_id'])
        self.assertEqual(len(manifest['jobs']), 3)
        self.assertIn('.ves-queue', result['manifest'])

    def test_create_batch_records_failures_and_continues(self):
        result, _calls = self.make_batch(
            [{'topic': 'Good', 'orientation': 'vertical',
              'duration': 45, 'style': 'auto', 'language': 'en',
              'captions': 'burned', 'music_bed': 'auto'},
             {'topic': 'Bad', 'orientation': 'vertical',
              'duration': 45, 'style': 'auto', 'language': 'en',
              'captions': 'burned', 'music_bed': 'auto'},
             {'orientation': 'vertical', 'duration': 45,
              'style': 'auto', 'language': 'en'}],
            failing=('Bad',))
        statuses = [job['status'] for job in result['jobs']]
        self.assertEqual(statuses, ['queued', 'failed', 'failed'])
        self.assertIn('cannot create Bad', result['jobs'][1]['error'])
        self.assertTrue(result['jobs'][2]['questions'])

    def test_mouse_generic_style_creates_film_job_no_conflict(self):
        # Film bespoke shows the mouse parts in any style: the job
        # creates directly, vertical 45 s, Spanish, mode film.
        result, calls = self.make_batch({
            'topic': 'Cómo funciona un mouse por dentro',
            'orientation': 'vertical', 'duration': '45 segundos',
            'style': 'lemo:crayon-world', 'language': 'es', 'captions': 'burned',
            'music_bed': 'auto'})
        self.assertEqual(calls, ['Cómo funciona un mouse por dentro'])
        job = result['jobs'][0]
        self.assertEqual(job['status'], 'queued')
        self.assertEqual(job['mode'], 'film')
        self.assertEqual(job['orientation'], 'vertical')
        self.assertEqual(job['durationSeconds'], 45)
        self.assertEqual(job['language'], 'es')

    def test_run_batch_sequential_events_and_output(self):
        result, _ = self.make_batch(
            {'topics': ['One', 'Two'], 'orientation': 'horizontal',
             'duration': 'largo', 'style': 'auto', 'language': 'es', 'captions': 'burned',
            'music_bed': 'auto'})
        order, events = [], []

        def runner(job, update, project):
            order.append(job['topic'])
            update('Narrating: segment 1 recorded')
            update('Rendering video: scene 2')
            update('Mixing music bed under narration')
            output = Path(project) / 'output'
            output.mkdir(parents=True, exist_ok=True)
            (output / 'final.mp4').write_bytes(b'x' * 2048)
            return 'review', 'Export completed'

        summary = chat_queue.run_batch(
            self.projects, result['batch_id'], emit=events.append,
            runner=runner)
        self.assertEqual(order, ['One', 'Two'])  # sequential, in order
        self.assertEqual(summary['counts'], {'review': 2})
        phases = [event.get('phase') for event in events
                  if event['event'] == 'stage']
        self.assertEqual(phases[:3], ['narration', 'render', 'mix'])
        done = [event for event in events if event['event'] == 'job_done']
        self.assertEqual(len(done), 2)
        self.assertTrue(done[0]['output'].endswith('final.mp4'))
        self.assertEqual(done[0]['size_bytes'], 2048)
        # Stage persisted to DB; events also written as JSONL file.
        row = chat_queue._read_jobs(self.projects)['job-1']
        self.assertEqual(row['status'], 'review')
        self.assertEqual(row['stage'], 'Export completed')
        lines = Path(summary['events']).read_text().strip().splitlines()
        self.assertEqual(json.loads(lines[-1])['event'], 'batch_done')
        # Re-running does not duplicate finished work.
        again = chat_queue.run_batch(
            self.projects, result['batch_id'], emit=False, runner=runner)
        self.assertEqual(order, ['One', 'Two'])
        self.assertEqual(again['counts'], {'review': 2})

    def test_run_batch_reports_waiting_needs_authoring(self):
        result, _ = self.make_batch(
            {'topics': ['Wait', 'Go'], 'orientation': 'vertical',
             'duration': 45, 'style': 'auto', 'language': 'en',
              'captions': 'burned', 'music_bed': 'auto'},
            waiting=('Wait',))
        events, ran = [], []

        def runner(job, update, project):
            ran.append(job['topic'])
            return 'review', 'Export completed'

        summary = chat_queue.run_batch(
            self.projects, result['batch_id'], emit=events.append,
            runner=runner)
        self.assertEqual(ran, ['Go'])  # waiting job never processed
        needs = [e for e in events if e['event'] == 'needs-authoring']
        self.assertEqual(len(needs), 1)
        self.assertEqual(needs[0]['topic'], 'Wait')
        self.assertTrue(needs[0]['brief'].endswith('AUTHORING.md'))
        self.assertIn('validate', needs[0]['commands'])
        self.assertEqual(self.db_status('job-1'), 'waiting-agent')
        self.assertEqual(summary['counts'],
                         {'waiting-agent': 1, 'review': 1})

    def test_run_batch_error_marks_failed_and_continues(self):
        result, _ = self.make_batch(
            {'topics': ['Boom', 'Fine', 'AlsoBad'], 'orientation': 'vertical',
             'duration': 45, 'style': 'auto', 'language': 'en', 'captions': 'burned',
            'music_bed': 'auto'})
        events = []

        def runner(job, update, project):
            if job['topic'] == 'Boom':
                raise RuntimeError('encoder exploded')
            if job['topic'] == 'AlsoBad':
                return 'failed', 'pipeline stopped'
            return 'review', 'Export completed'

        summary = chat_queue.run_batch(
            self.projects, result['batch_id'], emit=events.append,
            runner=runner)
        self.assertEqual(summary['counts'], {'failed': 2, 'review': 1})
        self.assertEqual(self.db_status('job-1'), 'failed')
        self.assertEqual(self.db_status('job-2'), 'review')
        failed = [e for e in events if e['event'] == 'job_failed']
        self.assertIn('encoder exploded', failed[0]['error'])
        self.assertIn('--retry', failed[0]['next_step'])

    def test_run_batch_waiting_exception_parks_job(self):
        result, _ = self.make_batch([{'topic': 'Park', 'orientation': 'vertical', 'duration': 45,
              'style': 'auto', 'language': 'en',
              'captions': 'burned', 'music_bed': 'auto'}])

        def runner(job, update, project):
            raise dashboard_production.WaitingForAgent('author it')

        events = []
        chat_queue.run_batch(self.projects, result['batch_id'],
                             emit=events.append, runner=runner)
        self.assertEqual(self.db_status('job-1'), 'waiting-agent')
        self.assertIn('needs-authoring', [e['event'] for e in events])

    def test_status_and_resume_no_duplicates(self):
        result, _ = self.make_batch(
            {'topics': ['Run', 'Fail', 'Done'], 'orientation': 'vertical',
             'duration': 45, 'style': 'auto', 'language': 'en', 'captions': 'burned',
            'music_bed': 'auto'})
        chat_queue._update_job(self.projects, 'job-1', status='running',
                               stage='Rendering video')
        chat_queue._update_job(self.projects, 'job-2', status='failed',
                               stage='boom')
        chat_queue._update_job(self.projects, 'job-3', status='review',
                               stage='Export completed')

        data = chat_queue.get_status(self.projects, result['batch_id'])
        self.assertEqual(data['counts'],
                         {'running': 1, 'failed': 1, 'review': 1})
        text = chat_queue.format_status_text(data)
        self.assertIn('[running] Run', text)
        self.assertIn('next:', text)

        resumed = chat_queue.resume_batch(self.projects, result['batch_id'])
        self.assertEqual(resumed['requeued'], ['job-1'])
        self.assertEqual(self.db_status('job-1'), 'queued')
        self.assertEqual(self.db_status('job-2'), 'failed')
        # Second resume requeues nothing (no duplicates).
        self.assertEqual(
            chat_queue.resume_batch(self.projects,
                                    result['batch_id'])['requeued'], [])
        retried = chat_queue.resume_batch(
            self.projects, result['batch_id'], retry_failed=True)
        self.assertEqual(retried['requeued'], ['job-2'])
        self.assertEqual(self.db_status('job-3'), 'review')

    def test_status_old_dashboard_db_without_new_columns(self):
        db_path = self.projects / '.ves-dashboard' / 'jobs.sqlite3'
        db_path.parent.mkdir(parents=True)
        db = sqlite3.connect(db_path)
        db.execute('''CREATE TABLE jobs (
            id TEXT PRIMARY KEY, topic TEXT, format TEXT, style TEXT,
            captions TEXT, project TEXT, status TEXT, stage TEXT,
            created REAL, started REAL, finished REAL)''')
        db.execute('INSERT INTO jobs VALUES (?,?,?,?,?,?,?,?,?,?,?)',
                   ('old-1', 'Legacy job', 'short-form', 'lemo:watercolor',
                    'burned', 'legacy-proj', 'waiting-agent',
                    'Waiting for AI agent', time.time(), None, None))
        db.commit()
        db.close()
        (self.projects / 'legacy-proj' / 'authoring').mkdir(parents=True)
        (self.projects / 'legacy-proj' / 'authoring'
         / 'AUTHORING.md').write_text('# brief')

        data = chat_queue.get_status(self.projects)
        self.assertEqual(len(data['jobs']), 1)
        job = data['jobs'][0]
        self.assertEqual(job['mode'], 'fast')       # old job, as stored
        self.assertEqual(job['music_bed'], 'auto')  # column absent
        self.assertEqual(job['orientation'], 'vertical')  # legacy format
        self.assertIsNone(job['durationSeconds'])   # not invented
        self.assertIsNone(job['language'])
        self.assertTrue(job['brief'].endswith('AUTHORING.md'))
        self.assertIn('Legacy job', chat_queue.format_status_text(data))
        # Read-only status did not migrate the old DB.
        with closing(sqlite3.connect(db_path)) as db:
            columns = {row[1] for row in db.execute('PRAGMA table_info(jobs)')}
        self.assertNotIn('mode', columns)


class CliTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.projects = Path(self.tmp.name) / 'projects'
        self.script = SKILL / 'scripts' / 'chat_queue.py'

    def tearDown(self):
        self.tmp.cleanup()

    def cli(self, *args, stdin=''):
        return subprocess.run(
            [sys.executable, str(self.script), '--projects',
             str(self.projects), *args],
            input=stdin, capture_output=True, text=True, timeout=60)

    def test_cli_intake_incomplete_and_complete(self):
        incomplete = self.cli('intake', stdin='{}')
        self.assertEqual(incomplete.returncode, 2)
        plan = json.loads(incomplete.stdout)
        self.assertEqual(len(plan['questions']), 1)
        self.assertEqual(plan['nextQuestion']['step'], 'topic')
        self.assertIn('¿De qué trata el video?',
                      plan['nextQuestion']['pregunta'])
        self.assertNotIn('Fast', ' '.join(plan['questions']))

        # No language given: asked in the same grouped round.
        no_language = self.cli(
            'intake', '--topic', 'Por qué hay mareas',
            '--orientation', 'vertical', '--duration', '45 segundos',
            '--style', 'auto')
        self.assertEqual(no_language.returncode, 2)
        plan = json.loads(no_language.stdout)
        self.assertEqual(len(plan['questions']), 1)
        self.assertIn('te sugiero español', plan['questions'][0])
        self.assertEqual(plan['normalized']['language'], 'es')

        complete = self.cli('intake', '--topic', 'Why tides happen',
                            '--orientation', 'vertical',
                            '--duration', '45 segundos',
                            '--style', 'auto', '--language', 'es',
                            '--captions', 'burned',
                            '--music-bed', 'auto')
        self.assertEqual(complete.returncode, 0, complete.stderr)
        plan = json.loads(complete.stdout)
        self.assertTrue(plan['complete'])
        self.assertEqual(plan['normalized']['mode'], 'film')
        self.assertEqual(plan['normalized']['durationSeconds'], 45)
        self.assertEqual(plan['normalized']['language'], 'es')

    def test_cli_create_run_status_resume_waiting_job(self):
        created = self.cli('create-batch', stdin=json.dumps({
            'topic': 'Why the sky is blue', 'orientation': 'horizontal',
            'duration': 'largo', 'style': 'lemo:crayon-world',
            'language': 'en', 'captions': 'burned',
            'music_bed': 'auto'}))
        self.assertEqual(created.returncode, 0, created.stderr)
        batch = json.loads(created.stdout)
        self.assertEqual(batch['jobs'][0]['status'], 'waiting-agent')
        self.assertTrue(batch['briefs'])

        run = self.cli('run', batch['batch_id'])
        self.assertEqual(run.returncode, 3, run.stdout + run.stderr)
        events = [json.loads(line) for line in run.stdout.splitlines()]
        self.assertIn('needs-authoring', [e['event'] for e in events])

        status = self.cli('status', batch['batch_id'], '--json')
        self.assertEqual(status.returncode, 0)
        self.assertEqual(json.loads(status.stdout)['counts'],
                         {'waiting-agent': 1})
        text = self.cli('status', batch['batch_id'])
        self.assertIn('Why the sky is blue', text.stdout)

        resume = self.cli('resume', batch['batch_id'])
        self.assertEqual(resume.returncode, 0)
        self.assertEqual(json.loads(resume.stdout)['requeued'], [])


if __name__ == '__main__':
    unittest.main()
