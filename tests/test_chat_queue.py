"""Chat-first queue: intake questions, batches, run events, resume."""
import json
import sqlite3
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
                    caption_font='auto', mode='fast', music_bed='auto',
                    music_volume=1, sfx_volume=1):
        calls.append(topic)
        if topic in fail_topics:
            raise ValueError(f'cannot create {topic}')
        job_id = f'job-{len(calls)}'
        project_name = f'proj-{len(calls)}'
        waiting = topic in waiting_topics
        with agent_authoring.connect(projects) as db, db:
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
               'music_bed': music_bed}
        return job, waiting

    return fake_create, calls


class IntakeTests(unittest.TestCase):
    def test_missing_topic_and_format_grouped_numbered(self):
        plan = chat_queue.plan_intake({'language': 'es'})
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 3)
        self.assertTrue(plan['questions'][0].startswith('1. ¿Sobre qué tema'))
        self.assertTrue(plan['questions'][1].startswith('2. ¿Formato'))
        self.assertIn('¿Qué estilo quieres?', plan['questions'][2])
        self.assertGreaterEqual(len(plan['recommendedStyles']), 4)
        # Other defaults are summarized, not asked about.
        self.assertNotIn('style=auto', plan['summary'])
        self.assertIn('captions=burned', plan['summary'])
        self.assertIn('music_bed=auto', plan['summary'])
        self.assertIn('mode=fast', plan['summary'])

    def test_missing_format_and_style_grouped_english(self):
        plan = chat_queue.plan_intake(
            {'topic': 'Why the sky is blue', 'language': 'en'})
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 2)
        self.assertIn('Short vertical', plan['questions'][0])
        self.assertIn('Which style do you want?', plan['questions'][1])
        self.assertGreaterEqual(len(plan['recommendedStyles']), 4)
        self.assertEqual(plan['normalized']['quantity'], 1)

    def test_complete_request_zero_questions_no_defaults(self):
        plan = chat_queue.plan_intake({
            'topics': ['Tides', 'Moon phases'], 'format': 'long',
            'style': 'lemo:crayon-world', 'captions': 'selectable',
            'music': 'off', 'mode': 'film', 'quantity': 2,
            'language': 'en'})
        self.assertTrue(plan['complete'])
        self.assertEqual(plan['questions'], [])
        self.assertEqual(plan['normalized']['defaults'], {})
        self.assertEqual(plan['normalized']['format'], 'long-form')
        self.assertEqual(len(plan['normalized']['requests']), 2)

    def test_defaults_quantity_is_len_topics(self):
        plan = chat_queue.plan_intake({
            'topics': ['A', 'B', 'C'], 'format': 'short', 'style': 'auto',
            'language': 'es'})
        self.assertTrue(plan['complete'])
        normalized = plan['normalized']
        self.assertEqual(normalized['quantity'], 3)
        self.assertEqual(normalized['style'], 'auto')
        self.assertEqual(normalized['captions'], 'burned')
        self.assertEqual(normalized['music_bed'], 'auto')
        self.assertEqual(normalized['mode'], 'fast')

    def test_quantity_above_topics_asks_for_missing(self):
        plan = chat_queue.plan_intake({
            'topic': 'Tides', 'format': 'short', 'quantity': 3,
            'style': 'auto', 'language': 'en'})
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 1)
        self.assertIn('2 missing topics', plan['questions'][0])

    def test_film_short_conflict_with_recommended_option(self):
        plan = chat_queue.plan_intake({
            'topic': 'Tides', 'format': 'short', 'mode': 'film',
            'style': 'auto', 'language': 'es'})
        self.assertFalse(plan['complete'])
        self.assertEqual(plan['conflicts'][0]['type'], 'film-short')
        options = plan['conflicts'][0]['options']
        self.assertTrue(options[0]['recommended'])
        self.assertEqual(options[0]['format'], 'long-form')
        self.assertIn('recomendado', plan['questions'][0])

    def test_film_ported_style_conflict(self):
        for style in ('lemo:halftone-dossier', 'vintage-collage',
                      'lemo:colored-pencil'):
            plan = chat_queue.plan_intake({
                'topic': 'Tides', 'format': 'long', 'mode': 'film',
                'style': style, 'language': 'en'})
            self.assertFalse(plan['complete'], style)
            self.assertEqual(plan['conflicts'][0]['type'],
                             'film-ported-style')
            self.assertTrue(
                plan['conflicts'][0]['options'][0]['recommended'])
            self.assertEqual(
                plan['conflicts'][0]['options'][0]['mode'], 'fast')

    def test_missing_style_asks_with_four_recommended_plus_auto(self):
        plan = chat_queue.plan_intake({
            'topic': 'Por qué los puentes no se caen', 'format': 'short',
            'language': 'es'})
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 1)
        recs = plan['recommendedStyles']
        self.assertGreaterEqual(len(recs), 4)
        catalog = json.loads((SKILL / 'templates' / 'lemo-catalog.json')
                             .read_text(encoding='utf-8'))
        self.assertEqual(len(catalog), 96)
        for rec in recs:
            self.assertIn(rec['slug'], catalog)
            self.assertTrue(rec['name'] and rec['reason'] and rec['mode'])
            self.assertIn(rec['name'], plan['questions'][0])
        self.assertIn('Auto — escoge tú', plan['questions'][0])
        self.assertIn('brick-toy', [rec['slug'] for rec in recs])

    def test_style_given_or_auto_never_asks_style(self):
        for style in ('lemo:brick-toy', 'auto'):
            plan = chat_queue.plan_intake({
                'topic': 'Bridges', 'format': 'short', 'style': style,
                'language': 'en'})
            self.assertTrue(plan['complete'], style)
            self.assertEqual(plan['recommendedStyles'], [])
            self.assertNotIn('Which style', ' '.join(plan['questions']))

    def test_short_recommendations_are_fast_not_film_vertical(self):
        plan = chat_queue.plan_intake({
            'topic': 'Un juego de niveles', 'format': 'short',
            'language': 'es'})
        for rec in plan['recommendedStyles']:
            self.assertEqual(rec['mode'], 'fast')
            self.assertIn('Film es solo 16:9', rec['modeLabel'])
        self.assertIn('pixel-rpg',
                      [rec['slug'] for rec in plan['recommendedStyles']])

    def test_long_film_prioritizes_verified_styles(self):
        plan = chat_queue.plan_intake({
            'topic': 'La historia del dinero y los bancos',
            'format': 'long', 'mode': 'film', 'language': 'es'})
        recs = plan['recommendedStyles']
        self.assertGreaterEqual(len(recs), 4)
        self.assertTrue(all(rec['filmVerified'] for rec in recs))
        self.assertTrue(all(rec['mode'] == 'film' for rec in recs))
        self.assertIn('Film-verified', plan['questions'][0])

    def test_topic_without_format_asks_format_and_style_together(self):
        plan = chat_queue.plan_intake({
            'topic': 'El misterio del triángulo de las Bermudas',
            'language': 'es'})
        self.assertFalse(plan['complete'])
        self.assertEqual(len(plan['questions']), 2)
        self.assertIn('¿Formato', plan['questions'][0])
        self.assertIn('¿Qué estilo quieres?', plan['questions'][1])
        self.assertIn('dark-documentary',
                      [rec['slug'] for rec in plan['recommendedStyles']])

    def test_mouse_short_recommends_component_styles_by_format(self):
        plan = chat_queue.plan_intake({
            'topic': 'Cómo funciona un mouse por dentro',
            'format': 'short', 'language': 'es'})
        self.assertFalse(plan['complete'])  # style still to pick
        recs = plan['recommendedStyles']
        # Cutaway stacks vertically in 9:16; teardown needs width;
        # dataviz is last and honestly marked data/labels only.
        self.assertEqual([rec['slug'] for rec in recs],
                         ['hardcore-info', 'teardown', 'blueprint',
                          'dataviz'])
        self.assertEqual([rec['canShowComponents'] for rec in recs],
                         [True, True, True, False])
        self.assertEqual(recs[0]['componentCapability'],
                         'authored-components')
        self.assertEqual(recs[3]['componentCapability'],
                         'data-labels-only')
        self.assertIn('piezas: componentes autorados',
                      plan['questions'][0])
        self.assertIn('piezas: no, solo datos y etiquetas',
                      plan['questions'][0])
        cap = plan['semanticCapability']
        self.assertTrue(cap['needsComponents'])
        self.assertIn('mouse', cap['detectedTerms'])
        self.assertEqual(cap['componentStyles'],
                         ['hardcore-info', 'teardown', 'blueprint',
                          'dataviz'])
        self.assertEqual(cap['recommendedComponentStyle'], 'hardcore-info')
        self.assertFalse(cap['promiseComponents'])  # nothing picked yet
        # One line only: Film 16:9 bespoke vs Fast authored components.
        self.assertNotIn('\n', cap['capabilityLine'])
        self.assertIn('Film 16:9', cap['capabilityLine'])
        self.assertIn('Fast', cap['capabilityLine'])
        self.assertIn('componentes autorados', cap['capabilityLine'])
        self.assertIn(cap['capabilityLine'], plan['questions'][0])
        self.assertEqual(plan['normalized']['semanticCapability'], cap)
        # Illustrations adapt automatically; ask only about a
        # style/format change or real material.
        self.assertEqual(cap['illustrationAdaptation'], 'automatic')
        self.assertFalse(cap['askUserAboutIllustrations'])
        self.assertEqual(cap['askOnlyFor'],
                         ['style-or-format-change', 'real-material'])

    def test_mouse_long_film_teardown_leads(self):
        plan = chat_queue.plan_intake({
            'topic': 'Cómo funciona un mouse por dentro',
            'format': 'long', 'mode': 'film', 'language': 'es'})
        recs = plan['recommendedStyles']
        self.assertEqual([rec['slug'] for rec in recs],
                         ['teardown', 'hardcore-info', 'blueprint',
                          'dataviz'])
        self.assertTrue(all(rec['filmVerified'] for rec in recs))
        self.assertTrue(all(rec['canShowComponents'] for rec in recs))
        self.assertEqual(plan['semanticCapability']
                         ['recommendedComponentStyle'], 'teardown')

    def test_mouse_auto_resolves_to_component_style_and_promises(self):
        plan = chat_queue.plan_intake({
            'topic': 'Cómo funciona un mouse por dentro',
            'format': 'short', 'style': 'auto', 'language': 'es'})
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

    def test_mouse_generic_fast_style_conflict_before_project(self):
        # Heriberto's rule: say the style for this topic only works in
        # Film, not Fast, then ask numbered 1 Film same style /
        # 2 Fast style that can / 3 Fast schematic, recommended marked.
        plan = chat_queue.plan_intake({
            'topic': 'Cómo funciona un mouse por dentro',
            'format': 'short', 'style': 'lemo:crayon-world',
            'language': 'es'})
        self.assertFalse(plan['complete'])
        cap = plan['semanticCapability']
        self.assertEqual(cap['selectedStyleCapability'], 'generic-only')
        self.assertFalse(cap['canShowComponents'])
        self.assertFalse(cap['promiseComponents'])  # never promise parts
        self.assertTrue(cap['filmCanShowComponents'])
        conflict = plan['conflicts'][0]
        self.assertEqual(conflict['type'],
                         'semantic-component-capability')
        self.assertEqual(cap['alternative'], conflict)
        options = conflict['options']
        self.assertEqual([option['number'] for option in options],
                         [1, 2, 3])
        self.assertEqual([option['id'] for option in options],
                         ['film-same-style',
                          'switch-fast-component-style',
                          'keep-fast-schematic'])
        film, fast, keep = options
        self.assertEqual((film['style'], film['format'], film['mode']),
                         ('lemo:crayon-world', 'long-form', 'film'))
        self.assertTrue(film['sameStyle'])
        self.assertTrue(film['canShowComponents'])
        # Short: the Fast component style is recommended because Film
        # would change the vertical format.
        self.assertFalse(film['recommended'])
        self.assertTrue(fast['recommended'])
        self.assertEqual(fast['style'], 'hardcore-info')
        self.assertGreaterEqual(len(fast['styles']), 4)
        self.assertEqual([alt['slug'] for alt in fast['styles']],
                         ['hardcore-info', 'teardown', 'blueprint',
                          'whiteboard'])
        self.assertTrue(all(alt['canShowComponents']
                            for alt in fast['styles']))
        self.assertFalse(keep['promiseComponents'])
        self.assertTrue(keep['schematicOnly'])
        question = plan['questions'][0]
        self.assertIn('Ese estilo para este tema solo sale bien en '
                      'Film, no en Fast', question)
        self.assertIn('Antes de crear el proyecto, escoge:', question)
        self.assertIn('1. Cambiar a Film con el mismo estilo '
                      'Crayon World 3D (horizontal 16:9, más tiempo '
                      'de agente)', question)
        self.assertIn('2. Cambiar a un estilo Fast que sí puede '
                      'mostrar las piezas:', question)
        self.assertIn('Line-Art Cutaway', question)
        self.assertIn('Whiteboard Explainer', question)
        self.assertIn('— recomendado (mantiene el Short vertical)',
                      question)
        self.assertIn('3. Seguir en Fast con Crayon World 3D '
                      'esquemático, aceptando la limitación', question)

    def test_mouse_long_generic_fast_recommends_film_same_style(self):
        plan = chat_queue.plan_intake({
            'topic': 'Cómo funciona un mouse por dentro',
            'format': 'long', 'style': 'lemo:crayon-world',
            'language': 'es'})
        self.assertFalse(plan['complete'])
        film, fast, _keep = plan['conflicts'][0]['options']
        # Long-form: Film keeps both the format and the chosen style.
        self.assertTrue(film['recommended'])
        self.assertFalse(fast['recommended'])
        self.assertEqual([alt['slug'] for alt in fast['styles']],
                         ['teardown', 'hardcore-info', 'blueprint',
                          'instruction-manual'])
        self.assertTrue(all(alt['canShowComponents']
                            for alt in fast['styles']))
        self.assertIn('— recomendado (mantiene tu estilo)',
                      plan['questions'][0])

    def test_mouse_dataviz_fast_is_partial_not_parts(self):
        plan = chat_queue.plan_intake({
            'topic': 'How a computer mouse works inside',
            'format': 'long', 'style': 'lemo:dataviz', 'language': 'en'})
        self.assertFalse(plan['complete'])
        cap = plan['semanticCapability']
        self.assertEqual(cap['selectedStyleCapability'],
                         'data-labels-only')
        self.assertFalse(cap['promiseComponents'])
        self.assertIn('That style for this topic only works well in '
                      'Film, not in Fast', plan['questions'][0])
        self.assertIn('Before creating the project, pick:',
                      plan['questions'][0])
        film, fast, _keep = plan['conflicts'][0]['options']
        self.assertEqual(film['style'], 'lemo:dataviz')
        self.assertTrue(film['recommended'])
        self.assertEqual(fast['style'], 'teardown')
        self.assertGreaterEqual(len(fast['styles']), 4)

    def test_mouse_ported_style_conflict_is_single_and_honest(self):
        plan = chat_queue.plan_intake({
            'topic': 'Cómo funciona un mouse por dentro',
            'format': 'long', 'style': 'lemo:halftone-dossier',
            'mode': 'film', 'language': 'es'})
        self.assertFalse(plan['complete'])
        # One numbered question, not film-ported + component duplicates.
        self.assertEqual(len(plan['conflicts']), 1)
        self.assertEqual(len(plan['questions']), 1)
        cap = plan['semanticCapability']
        self.assertFalse(cap['filmCanShowComponents'])
        film, fast, _keep = plan['conflicts'][0]['options']
        self.assertFalse(film['sameStyle'])  # ported: not film-verified
        self.assertEqual(film['style'], 'teardown')
        self.assertTrue(fast['recommended'])
        self.assertIn('aún no está verificado en Film',
                      plan['questions'][0])

    def test_mouse_film_short_conflict_is_single_numbered_question(self):
        plan = chat_queue.plan_intake({
            'topic': 'Cómo funciona un mouse por dentro',
            'format': 'short', 'style': 'lemo:crayon-world',
            'mode': 'film', 'language': 'es'})
        self.assertFalse(plan['complete'])
        self.assertEqual([c['type'] for c in plan['conflicts']],
                         ['semantic-component-capability'])
        film, fast, keep = plan['conflicts'][0]['options']
        self.assertEqual((film['format'], film['mode']),
                         ('long-form', 'film'))
        self.assertEqual((fast['format'], fast['mode']),
                         ('short-form', 'fast'))
        self.assertEqual((keep['format'], keep['mode']),
                         ('short-form', 'fast'))

    def test_mouse_diagram_styles_can_show_parts_schematically(self):
        for style, fmt in (('lemo:whiteboard', 'short'),
                           ('lemo:instruction-manual', 'long')):
            plan = chat_queue.plan_intake({
                'topic': 'Cómo funciona un mouse por dentro',
                'format': fmt, 'style': style, 'language': 'es'})
            self.assertTrue(plan['complete'], style)
            cap = plan['semanticCapability']
            self.assertEqual(cap['selectedStyleCapability'],
                             'authored-diagram-components')
            self.assertTrue(cap['canShowComponents'])
            self.assertTrue(cap['promiseComponents'])

    def test_mouse_generic_style_film_long_can_author_parts(self):
        plan = chat_queue.plan_intake({
            'topic': 'Cómo funciona un mouse por dentro',
            'format': 'long', 'style': 'lemo:crayon-world',
            'mode': 'film', 'language': 'es'})
        self.assertTrue(plan['complete'])
        cap = plan['semanticCapability']
        self.assertEqual(cap['selectedStyleCapability'],
                         'film-bespoke-components')
        self.assertTrue(cap['canShowComponents'])
        self.assertTrue(cap['promiseComponents'])

    def test_non_technical_topic_has_no_component_requirement(self):
        plan = chat_queue.plan_intake({
            'topic': 'Por qué el cielo es azul', 'format': 'short',
            'language': 'es'})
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
            'topic': 'Un reloj mecánico', 'format': 'long',
            'style': 'auto', 'needs_components': True, 'language': 'es'})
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
            {'topics': ['One', 'Two', 'Three'], 'format': 'short', 'style': 'auto'},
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
            [{'topic': 'Good', 'format': 'short', 'style': 'auto'},
             {'topic': 'Bad', 'format': 'short', 'style': 'auto'},
             {'format': 'short', 'style': 'auto'}],
            failing=('Bad',))
        statuses = [job['status'] for job in result['jobs']]
        self.assertEqual(statuses, ['queued', 'failed', 'failed'])
        self.assertIn('cannot create Bad', result['jobs'][1]['error'])
        self.assertTrue(result['jobs'][2]['questions'])

    def test_component_conflict_creates_no_project(self):
        # Honest intake: a Fast style that cannot show the mouse parts
        # is stopped with alternatives before any job/project exists.
        result, calls = self.make_batch({
            'topic': 'Cómo funciona un mouse por dentro',
            'format': 'short', 'style': 'lemo:crayon-world',
            'language': 'es'})
        self.assertEqual(calls, [])
        self.assertEqual(result['jobs'][0]['status'], 'failed')
        self.assertEqual(result['jobs'][0]['conflicts'][0]['type'],
                         'semantic-component-capability')

    def test_run_batch_sequential_events_and_output(self):
        result, _ = self.make_batch(
            {'topics': ['One', 'Two'], 'format': 'long', 'style': 'auto'})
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
            {'topics': ['Wait', 'Go'], 'format': 'short', 'style': 'auto'},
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
            {'topics': ['Boom', 'Fine', 'AlsoBad'], 'format': 'short', 'style': 'auto'})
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
        result, _ = self.make_batch([{'topic': 'Park', 'format': 'short', 'style': 'auto'}])

        def runner(job, update, project):
            raise dashboard_production.WaitingForAgent('author it')

        events = []
        chat_queue.run_batch(self.projects, result['batch_id'],
                             emit=events.append, runner=runner)
        self.assertEqual(self.db_status('job-1'), 'waiting-agent')
        self.assertIn('needs-authoring', [e['event'] for e in events])

    def test_status_and_resume_no_duplicates(self):
        result, _ = self.make_batch(
            {'topics': ['Run', 'Fail', 'Done'], 'format': 'short', 'style': 'auto'})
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
        self.assertEqual(job['mode'], 'fast')       # column absent
        self.assertEqual(job['music_bed'], 'auto')  # column absent
        self.assertTrue(job['brief'].endswith('AUTHORING.md'))
        self.assertIn('Legacy job', chat_queue.format_status_text(data))
        # Read-only status did not migrate the old DB.
        columns = {row[1] for row in sqlite3.connect(db_path).execute(
            'PRAGMA table_info(jobs)')}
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
        incomplete = self.cli('intake', stdin='{"language": "es"}')
        self.assertEqual(incomplete.returncode, 2)
        plan = json.loads(incomplete.stdout)
        self.assertEqual(len(plan['questions']), 3)
        self.assertGreaterEqual(len(plan['recommendedStyles']), 4)

        complete = self.cli('intake', '--topic', 'Why tides happen',
                            '--format', 'short', '--style', 'auto')
        self.assertEqual(complete.returncode, 0, complete.stderr)
        self.assertTrue(json.loads(complete.stdout)['complete'])

    def test_cli_create_run_status_resume_waiting_job(self):
        created = self.cli('create-batch', stdin=json.dumps({
            'topic': 'Why the sky is blue', 'format': 'short',
            'style': 'lemo:crayon-world'}))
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
