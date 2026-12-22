import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1]/'scripts'
sys.path.insert(0, str(SCRIPTS))

import lemo_styles
from lemo_direction import chart_model, validate_model
from alignment_validation import audio_digest, verify_alignment_audio
from produce import validate_documents
from storyboard_from_script import build
from visual_styles import apply_selection, load_selection, recommend, write_gallery


class LemoStylesTest(unittest.TestCase):
    def test_catalog_is_complete_and_offline(self):
        with patch.object(lemo_styles, 'fetch', side_effect=AssertionError('network called')):
            rows = list(lemo_styles.records())
            self.assertEqual(len({row['id'] for row in rows}), 99)
            coverage=lemo_styles.coverage()
            self.assertEqual(sum(coverage['counts'].values()),99)
            self.assertEqual({entry['id']:entry['context'] for entry in coverage['styles']}['lemo:brick-toy'],
                             'webgl2')
            self.assertTrue(all(row['preview'].startswith('https://') for row in rows))
            for slug in ('text-flash-cuts','comic-history','manga-panels'):
                item=next(row for row in rows if row['id']==f'lemo:{slug}')
                self.assertIn('shared/local-artwork.js',item.get('dependencies',[]))
            self.assertEqual(lemo_styles.adapter('lemo:urban-sketch')[2],
                             lemo_styles.adapter('lemo:urban-sketch')[2])
            self.assertTrue(recommend('science education and solar'))
            with tempfile.TemporaryDirectory() as temp:
                gallery = write_gallery(Path(temp)/'gallery','Solar science',recommend('solar science'))
                self.assertEqual(gallery.read_text(encoding='utf-8').count('lemo:'),99)

    def test_treatment_gate_precedes_demo_fetch(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(lemo_styles,'fetch',return_value=b'upstream') as fetch:
            project = Path(temp)
            style = 'lemo:urban-sketch'
            lemo_styles.prepare(project,style,'spec')
            self.assertFalse(any('DEMO' in call.args[0] for call in fetch.call_args_list))
            with self.assertRaisesRegex(ValueError,'TREATMENT'):
                lemo_styles.prepare(project,style,'demo')
            (project/'TREATMENT.md').write_text('1. first\n2. second\n3. third\nUse first',encoding='utf8')
            lemo_styles.prepare(project,style,'demo',['engine.js'])
            count = fetch.call_count
            lemo_styles.prepare(project,style,'demo',['engine.js'])
            self.assertEqual(fetch.call_count,count)
            (project/'TREATMENT.md').write_text('1. revised\n2. second\n3. third\nUse first',encoding='utf8')
            with self.assertRaisesRegex(ValueError,'changed'):
                lemo_styles.prepare(project,style,'demo')

    def test_uninstalled_and_failed_compatibility_do_not_fall_back(self):
        for style in ('lemo:tilt-shift','lemo:crayon-world'):
            with self.assertRaises(ValueError):
                lemo_styles.adapter(style)
        entry = dict(lemo_styles.get('lemo:urban-sketch'),dependencies=['missing package'])
        with patch.object(lemo_styles,'get',return_value=entry):
            with self.assertRaisesRegex(ValueError,'missing package'):
                lemo_styles.adapter('lemo:urban-sketch')

    def test_brick_scene_and_shared_backend_are_validated(self):
        row, source, fingerprint=lemo_styles.adapter('lemo:brick-toy')
        self.assertEqual(row['context'],'webgl2')
        self.assertEqual(lemo_styles.local_dependencies(source.parent,row['dependencies']),
                         [lemo_styles.SHARED/'webgl-stage.js'])
        self.assertEqual(fingerprint,row['validatedModuleSha256'])
        scene={'style':'lemo:brick-toy','shot':'low','pieces':[
            {'at':[0,0,0],'studs':[2,1],'height':1.2,'color':'blue','delay':0}
        ]}
        validate_model('lemo:brick-toy',scene)
        scene['pieces'][0]['studs']=[100,100]
        with self.assertRaisesRegex(ValueError,'Invalid Brick Toy piece'):
            validate_model('lemo:brick-toy',scene)

    def test_selection_plans_a_portrait_and_landscape_cut(self):
        style = 'lemo:urban-sketch'
        selection = {'primary':style,'styles':[style]}
        with tempfile.TemporaryDirectory() as temp:
            project = Path(temp)
            direction = project/'direction'
            direction.mkdir()
            (direction/'style-config.json').write_text(json.dumps({'visualStyle':selection}),encoding='utf8')
            self.assertEqual(load_selection(project),selection)
        for fmt in ('short-form','long-form'):
            narration = 'Clouds scatter sunlight. A solar panel can still work.'
            script = dict(title='Solar',format=fmt,language='English',targetAudience='General',
                          estimatedDurationSec=5,hook=narration,narration=narration,sections=[],sources=[])
            result = build(script,'test',fmt,23,False,selection)
            scene = result['scenes'][0]
            apply_selection(scene,selection)
            validate_documents(script,result,fmt)
            self.assertEqual(scene['lemo']['view'],'scatter')
            self.assertEqual(scene['composition']['layout'],'vertical' if fmt=='short-form' else 'horizontal')
            self.assertEqual(scene['transition'],'cut')
            scene['lemo']['view']='unsupported'
            with self.assertRaisesRegex(ValueError,'known environment'):
                apply_selection(scene,selection)

    def test_chart_rejects_unsourced_or_invalid_data(self):
        with self.assertRaises(ValueError):
            chart_model({'points':[[0,1],[0,2]]},{})
        with self.assertRaisesRegex(ValueError,'source'):
            chart_model({'points':[[0,1],[1,2]],'range':[0,3]},{})
        chart = {'points':[[0,1],[1,2]],'range':[0,3],'source':'Test data','xLabel':'x','yLabel':'y'}
        self.assertEqual(chart_model(chart,{'through':1})['points'],chart['points'])
        with self.assertRaisesRegex(ValueError,'indices'):
            chart_model(chart,{'through':2})

    def test_caption_news_preflight_keeps_evidence_inside_the_project(self):
        from lemo_media import scene_media
        from lemo_direction import validate_model
        with tempfile.TemporaryDirectory() as temp:
            project = Path(temp)
            root = project/'assets'
            root.mkdir()
            (project/'outside.jpg').write_bytes(b'\xff\xd8\xff')
            entry = {'file':'../outside.jpg','credit':'Test archive','source':'https://example.org/item',
                     'rights':'Test fixture','description':'A test photo'}
            manifest = root/'evidence.json'
            manifest.write_text(json.dumps({'photo':entry}),encoding='utf-8')
            style='lemo:caption-news'
            model={'style':style,'asset':'photo','caption':'An archive photo','keyword':'archive'}
            validate_model(style,model)
            with self.assertRaisesRegex(ValueError,'inside assets'):
                scene_media(project,[{'lemo':model}])
            model['highlight']=[.75,.1,.5,.4]
            with self.assertRaisesRegex(ValueError,'in-bounds'):
                validate_model(style,model)

    def test_comic_history_requires_real_art_and_a_keyed_pose(self):
        from PIL import Image
        from lemo_media import scene_artwork
        style='lemo:comic-history'
        model={'style':style,'map':'atlas','puppets':['figure'],'date':'1400','line':'The line moves','tone':'quiet'}
        validate_model(style,model)
        with tempfile.TemporaryDirectory() as temp:
            project=Path(temp)
            with self.assertRaisesRegex(ValueError,'assets/artwork.json'):
                scene_artwork(project,[{'lemo':model}])
            assets=project/'assets'
            assets.mkdir()
            records={}
            for key in ('atlas','figure'):
                Image.new('RGB',(32,32),'#00ff00').save(assets/f'{key}.png')
                records[key]={'file':f'{key}.png','source':'Original fixture','credit':'VES test',
                              'description':key,'rights':'Test fixture'}
            manifest=assets/'artwork.json'
            manifest.write_text(json.dumps(records),encoding='utf-8')
            with self.assertRaisesRegex(ValueError,'transparent or green-screen'):
                scene_artwork(project,[{'lemo':model}])
            records['figure']['chromaKey']=True
            manifest.write_text(json.dumps(records),encoding='utf-8')
            self.assertEqual(set(scene_artwork(project,[{'lemo':model}])),{'atlas','figure'})

    def test_alignment_cannot_be_reused_after_audio_changes_at_same_path(self):
        with tempfile.TemporaryDirectory() as temp:
            project=Path(temp)
            audio=project/'production/narration/narration-master.wav'
            audio.parent.mkdir(parents=True)
            audio.write_bytes(b'original')
            alignment={'audio':str(audio),'audioSha256':audio_digest(audio)}
            verify_alignment_audio(alignment,project)
            audio.write_bytes(b'replaced')
            with self.assertRaisesRegex(ValueError,'differs'):
                verify_alignment_audio(alignment,project)

    def test_offline_adapter_renders_through_the_jpeg_capture_at_both_aspects(self):
        style = 'lemo:urban-sketch'
        selected = {'primary':style,'styles':[style]}
        for fmt, tag, size in (('short-form','short',(1080,1920)),('long-form','long',(1920,1080))):
            with self.subTest(format=fmt), tempfile.TemporaryDirectory() as temp:
                project = Path(temp)
                production = project/'production'
                production.mkdir()
                scenes = []
                for index, view in enumerate(('roof','street')):
                    scene = {'id':f'fixture-{index}', 'title':'Solar roof',
                             'durationSec':.20, 'lemo':{'style':style,'view':view,'detail':0}}
                    apply_selection(scene,selected)
                    scenes.append(scene)
                timeline={'width':size[0],'height':size[1],'fps':30,'scenes':scenes}
                (production/f'timeline.{tag}.json').write_text(json.dumps(timeline),encoding='utf8')
                command=[sys.executable,str(SCRIPTS/'render_video.py'),'--project',temp,'--format',fmt,
                         '--quality','preview','--encoder','libx264','--subtitle-mode','none']
                result=subprocess.run(command,capture_output=True,text=True,timeout=45)
                self.assertEqual(result.returncode,0,result.stderr+result.stdout)
                report=lemo_styles.read_json(project/'reports'/f'render-{fmt}-preview.json')
                self.assertEqual(report['frames'],12)
                self.assertEqual(report['capture'],'pipe')
                self.assertIn('offline',report['rendererNetwork'])
                self.assertEqual(report['styleAdapters'][style],scenes[0]['adapterSha256'])
                self.assertTrue(all(row['layout']['valid'] for row in report['scenes']))
                self.assertTrue((project/'output'/f'final-{fmt}-preview.mp4').is_file())
