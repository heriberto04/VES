"""Style recommendations (scoring/rotation) + single-style lock.

Regression target: recommend_styles used to be fixed pools + fillers,
so only ~30 of 96 styles ever appeared, duration/language did not
enter, reasons were generic, and SKILL.md allowed combinations.
"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
sys.path.insert(0, str(SKILL / 'scripts'))

import agent_authoring  # noqa: E402
import chat_queue  # noqa: E402
import visual_styles  # noqa: E402

CATALOG = json.loads(
    (SKILL / 'templates' / 'lemo-catalog.json').read_text(
        encoding='utf-8'))


def slugs(recs):
    return [rec['slug'] for rec in recs]


def recs(topic, orientation='vertical', duration=45, lang='es',
         seed='test-seed', **kwargs):
    return chat_queue.recommend_styles(
        [topic], orientation, lang=lang, duration_seconds=duration,
        language=lang, seed=seed, **kwargs)


class RecommendationScoringTests(unittest.TestCase):
    def test_different_topics_get_different_sets(self):
        topics = [
            'Cómo invertir dinero en la bolsa',
            'Un videojuego retro de niveles',
            'El misterio del triángulo de las Bermudas',
            'Historia del imperio romano',
            'Receta de café y pan casero',
            'Por qué hay mareas en el mar',
            'Un viaje en tren por ciudades y mapas',
            'Cómo funciona el cerebro humano',
        ]
        sets = [set(slugs(recs(topic))) for topic in topics]
        for index, first in enumerate(sets):
            for second in sets[index + 1:]:
                self.assertNotEqual(first, second)
        # Topic-relevant leaders, not the old fixed fillers.
        self.assertIn('dataviz', sets[0] | set(slugs(recs(
            topics[0], orientation='horizontal', duration=600))))
        self.assertTrue(sets[1] & {'pixel-rpg', 'microgame', 'hd-2d'})
        self.assertIn('dark-documentary', sets[2])
        self.assertTrue(sets[4] & {'iso-infographic', 'risograph',
                                   'pop-art', 'watercolor'})

    def test_reasons_name_the_topic_and_photo_exists(self):
        for topic, term in [('Cómo invertir dinero', 'dinero'),
                            ('El misterio de un alien', 'misterio'),
                            ('Receta de café', 'receta')]:
            for rec in recs(topic):
                self.assertIn(rec['slug'], CATALOG)
                photo = SKILL / rec['photo']['path'].split(
                    'viral-explainer-studio/', 1)[-1]
                self.assertTrue(photo.is_file(), rec['photo']['path'])
                self.assertIn(rec['photo']['rawUrl'],
                              chat_queue._style_question(
                                  chat_queue._TEXT['es'], [rec]))
            self.assertIn(term, recs(topic)[0]['reason'].lower())
            self.assertIn('scoreBreakdown', recs(topic)[0])
            breakdown = recs(topic)[0]['scoreBreakdown']
            self.assertEqual(
                set(breakdown),
                {'topic', 'orientation', 'duration', 'language',
                 'components', 'rotation'})

    def test_duration_orientation_language_enter_the_score(self):
        topic = 'Cómo funciona un puente'
        short = recs(topic, orientation='horizontal', duration=20)
        long = recs(topic, orientation='horizontal', duration=1200)
        self.assertNotEqual(set(slugs(short)), set(slugs(long)))
        self.assertTrue(any(
            rec['scoreBreakdown']['duration'] != 0
            for rec in short + long))
        vertical = recs('Un juego de niveles', 'vertical', 45)
        horizontal = recs('Un juego de niveles', 'horizontal', 45)
        self.assertTrue(any(
            a['scoreBreakdown']['orientation']
            != b['scoreBreakdown']['orientation']
            for a, b in zip(vertical, horizontal))
            or set(slugs(vertical)) != set(slugs(horizontal)))
        spanish = recs('Noticias de la bolsa y el mercado',
                       'vertical', 45, lang='es')
        english = recs('Noticias de la bolsa y el mercado',
                       'vertical', 45, lang='en')
        by_slug_es = {r['slug']: r for r in spanish}
        by_slug_en = {r['slug']: r for r in english}
        common = set(by_slug_es) & set(by_slug_en)
        self.assertTrue(common)
        self.assertTrue(any(
            by_slug_es[slug]['scoreBreakdown']['language']
            != by_slug_en[slug]['scoreBreakdown']['language']
            for slug in common))

    def test_session_seed_rotates_and_previous_set_is_excluded(self):
        topic = 'Por qué hay mareas'
        first = recs(topic, seed='session-a')
        again = recs(topic, seed='session-a')
        self.assertEqual(slugs(first), slugs(again))  # stable in session
        rotated = recs(topic, seed='session-b')
        excluded = recs(topic, seed='session-a:r1',
                        exclude=slugs(first))
        self.assertFalse(set(slugs(first)) & set(slugs(excluded)))
        # Rotation across sessions reaches beyond one fixed set.
        union = set()
        for index in range(40):
            union.update(slugs(recs('Un tema cualquiera',
                                    seed=f'seed-{index}')))
        self.assertGreater(len(union), 24)
        self.assertIsInstance(rotated, list)

    def test_coverage_reaches_most_of_the_catalog(self):
        topics = ['dinero y mercados', 'juegos retro',
                  'misterio alien', 'historia antigua',
                  'espacio y planetas', 'naturaleza y mar',
                  'comida y recetas', 'musica y ritmo', 'deportes',
                  'viajes y ciudades', 'arte y diseno', 'noticias',
                  'cuerpo humano', 'datos y estadisticas',
                  'cuento de personajes', 'ciencia y energia']
        union = set()
        for index in range(30):
            for topic in topics:
                union.update(slugs(recs(
                    topic,
                    orientation='vertical' if index % 2
                    else 'horizontal',
                    duration=45 if index % 3 else 600,
                    seed=f'coverage-{index}')))
        self.assertGreaterEqual(len(union), 72, sorted(
            set(CATALOG) - union))

    def test_component_order_and_cutaway_vs_teardown_rules(self):
        vertical = recs('Cómo funciona un mouse por dentro',
                        'vertical', 45)
        self.assertEqual(slugs(vertical),
                         ['hardcore-info', 'teardown', 'blueprint',
                          'dataviz'])
        horizontal = recs('Cómo funciona un mouse por dentro',
                          'horizontal', 420)
        self.assertEqual(slugs(horizontal),
                         ['teardown', 'hardcore-info', 'blueprint',
                          'dataviz'])
        self.assertIn('Line-Art Cutaway', vertical[0]['reason'])
        self.assertIn('eje A-A', vertical[0]['reason'])
        self.assertIn('no es un despiece', vertical[0]['reason'])
        self.assertIn('separadas', horizontal[0]['reason'])
        self.assertIn('no es el corte', horizontal[0]['reason'])
        # The alias is the same slug, never a third style to blend.
        self.assertEqual(visual_styles.resolve_style(
            'line-art-cutaway'), 'lemo:hardcore-info')
        self.assertEqual(visual_styles.resolve_style(
            'Line-Art Cutaway'), 'lemo:hardcore-info')


class StyleLockIntakeTests(unittest.TestCase):
    def base(self, **overrides):
        request = {'topic': 'Por qué hay mareas',
                   'orientation': 'vertical', 'duration': '45 segundos',
                   'language': 'es', 'captions': 'burned',
                   'music_bed': 'auto', 'sessionSeed': 'lock-test'}
        request.update(overrides)
        return request

    def test_auto_resolves_and_locks_one_slug(self):
        plan = chat_queue.plan_intake(self.base(style='auto'))
        self.assertTrue(plan['complete'])
        lock = plan['styleLock']
        self.assertTrue(lock['locked'])
        self.assertTrue(lock['singleStyle'])
        self.assertFalse(lock['allowMixing'])
        self.assertEqual(lock['slug'], plan['normalized']['style'])
        self.assertEqual(
            plan['normalized']['requests'][0]['styleLock'], lock)
        self.assertEqual(plan['answers']['styleLock'], lock)
        self.assertIn(lock['slug'], plan['summary'])

    def test_combination_is_rejected_and_reasked_as_single(self):
        for style in ('teardown + blueprint',
                      ['teardown', 'blueprint'],
                      'lemo:teardown,lemo:hardcore-info'):
            plan = chat_queue.plan_intake(self.base(style=style))
            self.assertFalse(plan['complete'], style)
            self.assertEqual(plan['nextQuestion']['step'], 'style')
            self.assertIn('Un solo estilo', plan['questions'][0])
            self.assertIsNone(plan['styleLock'])
        with self.assertRaises(ValueError):
            visual_styles.resolve_style('teardown + blueprint')
        with self.assertRaises(ValueError):
            visual_styles.resolve_style(['teardown', 'blueprint'])
        with self.assertRaises(ValueError):
            visual_styles.apply_selection(
                {'id': 's1', 'visualStyle': 'lemo:blueprint'},
                {'primary': 'lemo:teardown',
                 'styles': ['lemo:teardown', 'lemo:blueprint']})

    def test_reshuffle_excludes_previous_set(self):
        plan = chat_queue.plan_intake(self.base())
        first = slugs(plan['recommendedStyles'])
        self.assertEqual(plan['answers']['sessionSeed'], 'lock-test')
        self.assertEqual(plan['answers']['_recommendedStyleSlugs'],
                         first)
        state = {**plan['answers'], 'style': 'otras'}
        plan2 = chat_queue.plan_intake(state)
        second = slugs(plan2['recommendedStyles'])
        self.assertFalse(set(first) & set(second))
        self.assertEqual(plan2['answers']['recommendationRound'], 1)
        # Picking by number after reshuffle uses the new set.
        state2 = {**plan2['answers'], 'style': '1'}
        plan3 = chat_queue.plan_intake(state2)
        self.assertEqual(plan3['styleLock']['slug'], second[0])
        self.assertEqual(plan3['styleLock']['source'],
                         'recommended-pick')

    def test_correction_in_lock_invalidates_brief_and_scenes(self):
        plan = chat_queue.plan_intake(self.base(style='teardown'))
        state = {**plan['answers'], 'style': 'line-art-cutaway'}
        corrected = chat_queue.plan_intake(state)
        lock = corrected['styleLock']
        self.assertEqual(lock['slug'], 'hardcore-info')
        self.assertEqual(lock['previousSlug'], 'teardown')
        self.assertTrue(lock['correction'])
        self.assertTrue(lock['invalidatesBriefAndScenes'])
        self.assertIn('invalidados', corrected['summary'])


class StyleCorrectionProjectTests(unittest.TestCase):
    def test_correction_quarantines_old_brief_and_scenes(self):
        with tempfile.TemporaryDirectory() as tmp:
            projects = Path(tmp) / 'projects'
            job, waiting = agent_authoring.create_job(
                projects, 'Cómo funciona un mouse', 'short-form',
                'lemo:teardown', 'burned', orientation='vertical',
                duration_seconds=45, language='es')
            self.assertTrue(waiting)
            project = projects / job['project']
            brief = json.loads((project / 'authoring' / 'brief.json')
                               .read_text(encoding='utf-8'))
            self.assertEqual(brief['styleLock']['slug'], 'teardown')
            self.assertFalse(brief['styleLock']['allowMixing'])
            (project / 'authoring' / 'TREATMENT.md').write_text(
                'teardown treatment', encoding='utf-8')
            (project / 'scenes').mkdir(exist_ok=True)
            (project / 'scenes' / 'film.js').write_text(
                '// teardown scenes', encoding='utf-8')
            frames = project / 'authoring' / 'style-frames'
            frames.mkdir(exist_ok=True)
            (frames / 'frame.png').write_bytes(b'x')

            result = agent_authoring.apply_style_correction(
                projects, job['id'], 'line-art-cutaway')
            self.assertTrue(result['correction'])
            self.assertEqual(result['style'], 'lemo:hardcore-info')
            self.assertEqual(result['styleLock']['previousSlug'],
                             'teardown')
            self.assertTrue(result['styleLock']
                            ['invalidatesBriefAndScenes'])
            # Old scenes/treatment are gone from the live paths and
            # preserved in quarantine; the new brief locks the cutaway.
            self.assertFalse((project / 'scenes' / 'film.js').exists())
            self.assertFalse(
                (project / 'authoring' / 'TREATMENT.md').exists())
            quarantine = Path(result['quarantine'])
            self.assertTrue(
                (quarantine / 'scenes' / 'film.js').is_file())
            self.assertTrue(
                (quarantine / 'INVALIDATED.json').is_file())
            new_brief = json.loads(
                (project / 'authoring' / 'brief.json')
                .read_text(encoding='utf-8'))
            self.assertEqual(new_brief['styleLock']['slug'],
                             'hardcore-info')
            self.assertTrue(new_brief['styleLock']['correction'])
            rules = ' '.join(new_brief['film']['rules'])
            self.assertIn('Line-Art Cutaway = lemo:hardcore-info',
                          rules)
            self.assertIn('NOT an exploded teardown', rules)
            self.assertEqual(
                agent_authoring.get_job(projects, job['id'])['style'],
                'lemo:hardcore-info')
            # A combination correction changes nothing.
            with self.assertRaises(ValueError):
                agent_authoring.apply_style_correction(
                    projects, job['id'], 'teardown + blueprint')
            self.assertEqual(
                agent_authoring.get_job(projects, job['id'])['style'],
                'lemo:hardcore-info')

    def test_skill_and_references_have_no_combinations(self):
        for path in [SKILL / 'SKILL.md',
                     *sorted((SKILL / 'references').glob('*.md'))]:
            text = path.read_text(encoding='utf-8')
            self.assertNotIn('style combinations apply', text,
                             str(path))
            self.assertNotIn('repeat `--style` for a combination',
                             text, str(path))
            self.assertNotIn('built-in style combinations', text,
                             str(path))


if __name__ == '__main__':
    unittest.main()
