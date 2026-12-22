import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import unittest
import unittest.mock
from http.server import BaseHTTPRequestHandler, HTTPServer

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from encoder import select_encoder, should_retry_nvenc
from sync_subtitles import from_manifest, from_alignment, from_pcm_segments, try_whisperx, cues_from_whisperx_json
from diagnose_subtitle_sync import diagnostics as subtitle_diagnostics
from align_narration import align
from pacing import split_long_scenes, fallback_scene_type
from subtitle_cues import read_srt
from storyboard_from_script import build as build_storyboard
from compare_alignments import compare as compare_alignments
from narration_text import split_text, split_lines
from produce import validate_documents, validate_narration, validate_subtitles, validate_timeline, validate_existing_render
from scene_briefs import BRIEF_FIELDS, make_prompt, request_brief, validate_brief
import visual_director


class ReliabilityTests(unittest.TestCase):
    def test_preflight_rejects_stale_storyboard_visual_context(self):
        scene={'id':'one','startSec':0,'durationSec':1,'narration':'Hello.',
               'graphic':'vector-scene','artwork':{'version':'vector-v1'},
               'visualContext':{'setting':'office'}}
        timeline={'format':'short-form','width':1080,'height':1920,'fps':30,
                  'durationSec':1,'scenes':[scene]}
        storyboard={'scenes':[dict(scene)]}
        validate_timeline(timeline,'short-form',1,'Hello.',storyboard)
        storyboard['scenes'][0]['visualContext']={'setting':'operating room'}
        with self.assertRaisesRegex(ValueError,'visual plan differs'):
            validate_timeline(timeline,'short-form',1,'Hello.',storyboard)

    def test_document_preflight_checks_schema_and_story_words(self):
        script={'title':'Example','format':'short-form','language':'English','targetAudience':'General',
                'estimatedDurationSec':1,'hook':'Hello.','narration':'Hello.','sections':[],'sources':[]}
        story=build_storyboard(script,'example','short-form',30,False)
        with self.assertRaisesRegex(ValueError,'visualContext'):
            validate_documents(script,story,'short-form')
        story['scenes'][0]['visualContext']={'scriptEvidence':'Hello.','setting':'Office',
             'subject':'Secretary','action':'Greets viewer','background':'Office desk'}
        with self.assertRaisesRegex(ValueError,'visualBrief'):
            validate_documents(script,story,'short-form')
        story['scenes'][0]['visualBrief']={name:'An authored shot instruction.' for name in BRIEF_FIELDS}
        validate_documents(script,story,'short-form')
        story['scenes'][0]['visualContext']['scriptEvidence']='Invented.'
        with self.assertRaisesRegex(ValueError,'must quote'):
            validate_documents(script,story,'short-form')
        story['scenes'][0]['visualContext']['scriptEvidence']='Hello.'
        story['scenes'][0]['narration']='Changed.'
        with self.assertRaisesRegex(ValueError,'differs'):
            validate_documents(script,story,'short-form')
        story['scenes'][0]['narration']='Hello.'
        story['scenes'][0]['graphic']='vector-scene'
        with self.assertRaisesRegex(ValueError,'schema error'):
            validate_documents(script,story,'short-form')

    def test_scene_brief_prompt_and_loopback_request(self):
        scenes=[{'id':'one','narration':'A person works in an office.'},
                {'id':'two','narration':'They answer a call.'}]
        prompt=make_prompt({'narration':'A person works in an office. They answer a call.'},scenes,1)
        self.assertEqual(prompt['previousBeat']['id'],'one')
        self.assertEqual(prompt['currentScene']['id'],'two')
        self.assertIsNone(prompt['nextBeat'])
        with self.assertRaisesRegex(ValueError,'visualBrief'):
            validate_brief({'beat':'Office'})
        with self.assertRaisesRegex(ValueError,'loopback'):
            request_brief(prompt,'https://example.com/','model')
        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                body=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
                self.server.request_body=body
                brief={key:'A specific authored description.' for key in BRIEF_FIELDS}
                content=json.dumps({'choices':[{'message':{'content':json.dumps(brief)}}]}).encode()
                self.send_response(200);self.send_header('Content-Length',str(len(content)))
                self.end_headers();self.wfile.write(content)
            def log_message(self,*args): pass
        server=HTTPServer(('127.0.0.1',0),Handler)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            brief=request_brief(prompt,f'http://127.0.0.1:{server.server_port}/','test')
            self.assertEqual(set(brief),set(BRIEF_FIELDS))
            self.assertIn('completeScript',server.request_body['messages'][1]['content'])
            with tempfile.TemporaryDirectory(prefix='ves-brief-test-') as folder:
                project=Path(folder)
                (project/'writing').mkdir();(project/'direction').mkdir()
                (project/'writing/script.json').write_text(json.dumps({
                    'format':'short-form','narration':'A person works in an office. They answer a call.'}),encoding='utf8')
                board=project/'direction/storyboard.short.json'
                board.write_text(json.dumps({'format':'short-form','scenes':scenes}),encoding='utf8')
                original=board.read_bytes();output=project/'direction/proposals.json'
                env=os.environ.copy()
                env.update(VES_LOCAL_LLM_URL=f'http://127.0.0.1:{server.server_port}/',VES_LOCAL_LLM_MODEL='test')
                cmd=[sys.executable,str(ROOT/'scripts/propose_scene_briefs.py'),'--project',folder,
                     '--format','short-form','--output',str(output)]
                run=subprocess.run(cmd,env=env,capture_output=True,text=True,timeout=20)
                self.assertEqual(run.returncode,0,run.stderr)
                self.assertEqual(board.read_bytes(),original)
                result=json.loads(output.read_text(encoding='utf8'))
                self.assertEqual(result['status'],'needs-editorial-review')
                self.assertEqual(len(result['scenes']),2)
                saved=output.read_bytes()
                again=subprocess.run(cmd,env=env,capture_output=True,text=True,timeout=20)
                self.assertNotEqual(again.returncode,0)
                self.assertEqual(output.read_bytes(),saved)
        finally:
            server.shutdown();server.server_close();thread.join()
    def test_line_segmented_narration_preserves_phrases(self):
        self.assertEqual(split_lines('First line.\nSecond line.\n',100),['First line.','Second line.'])
        self.assertEqual(' '.join(split_lines('one two three\nfour five',8)),'one two three four five')

    def test_encoder_fallback(self):
        codec, _, reason = select_encoder('h264_nvenc', 'production', lambda: (False, 'unavailable'))
        self.assertEqual((codec, reason), ('libx264', 'unavailable'))
        self.assertEqual(select_encoder('auto', 'production')[0], 'libx264')
        self.assertEqual(select_encoder('h264_nvenc', 'production', lambda: (True, ''))[0], 'h264_nvenc')
        self.assertTrue(should_retry_nvenc(1, 'BrokenPipeError'))
        self.assertTrue(should_retry_nvenc(1, 'h264_nvenc failed'))
        self.assertFalse(should_retry_nvenc(1, 'invalid timeline'))
        self.assertFalse(should_retry_nvenc(0, 'nvenc'))

    def test_narration_split_never_drops_words_or_punctuation(self):
        text='Hello!World remains intact. Dr. Who is here.\n\nAnother complete sentence follows.'
        parts=split_text(text,24)
        self.assertEqual(' '.join(parts).split(),text.split())
        self.assertTrue(all(len(part)<=24 for part in parts))
        with self.assertRaises(ValueError):
            split_text('x'*25,24)
        with self.assertRaises(ValueError):
            split_text('text',0)

    def test_narration_generation_preserves_existing_files(self):
        with tempfile.TemporaryDirectory(prefix='ves-voice-protect-') as folder:
            narration=Path(folder)/'production'/'narration'
            narration.mkdir(parents=True)
            master=narration/'narration-master.wav'
            master.write_bytes(b'keep')
            result=subprocess.run([sys.executable,str(ROOT/'scripts'/'generate_narration.py'),
                                   '--project',folder,'--text','Hello.'],capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn('Refusing to overwrite',result.stderr)
            self.assertEqual(master.read_bytes(),b'keep')

    def test_produce_refuses_partial_existing_narration(self):
        with tempfile.TemporaryDirectory(prefix='ves-produce-') as folder:
            project=Path(folder)
            (project/'writing').mkdir()
            (project/'direction').mkdir()
            segments=project/'production'/'narration'/'segments'
            segments.mkdir(parents=True)
            (project/'writing'/'script.json').write_text(json.dumps({'format':'short-form','narration':'Hello.'}),encoding='utf-8')
            (project/'direction'/'storyboard.short.json').write_text('{}',encoding='utf-8')
            sentinel=segments/'narration-seg-01.wav'
            sentinel.write_bytes(b'keep')
            result=subprocess.run([sys.executable,str(ROOT/'scripts'/'produce.py'),'--project',folder,
                                   '--format','short-form'],capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn('refusing to overwrite',result.stderr.lower())
            self.assertEqual(sentinel.read_bytes(),b'keep')

    def test_subtitle_gap_from_measured_master(self):
        manifest = {'master': {'durationSec': 2.22}, 'segments': [
            {'status': 'ok', 'durationSec': 1, 'text': 'one'},
            {'status': 'ok', 'durationSec': 1, 'text': 'two'}]}
        cues = from_manifest(manifest)
        self.assertAlmostEqual(cues[1]['startSec'], 1.22)
        self.assertAlmostEqual(cues[1]['endSec'], 2.22)

    def test_srt_validation(self):
        with tempfile.TemporaryDirectory(prefix='ves-srt-') as folder:
            path=Path(folder)/'captions.srt'
            path.write_text('1\n00:00:00,000 --> 00:00:01,000\nHello\n\n2\n00:00:01,000 --> 00:00:02,000\nWorld\n',encoding='utf-8')
            self.assertEqual([x['text'] for x in read_srt(path)],['Hello','World'])
            path.write_text('1\n00:00:01,000 --> 00:00:00,000\nBad\n',encoding='utf-8')
            with self.assertRaises(ValueError):
                read_srt(path)

    def test_production_preflight_rejects_stale_subtitles_and_timeline(self):
        with tempfile.TemporaryDirectory(prefix='ves-preflight-') as folder:
            path=Path(folder)/'subtitles.srt'
            path.write_text('1\n00:00:00,000 --> 00:00:01,000\nHello world.\n',encoding='utf8')
            self.assertEqual(len(validate_subtitles(path,'Hello world.',1)),1)
            with self.assertRaisesRegex(ValueError,'wording'):
                validate_subtitles(path,'Different words.',1)
            with self.assertRaisesRegex(ValueError,'beyond'):
                validate_subtitles(path,'Hello world.',.5)
            timeline={'format':'short-form','width':1080,'height':1920,'fps':30,'durationSec':2,
                      'scenes':[{'id':'a','startSec':0,'durationSec':1,'narration':'Hello'},
                                {'id':'b','startSec':1,'durationSec':1,'narration':'world.'}]}
            validate_timeline(timeline,'short-form',2,'Hello world.')
            for changed in [dict(timeline, fps=24),dict(timeline, width=1920)]:
                with self.assertRaises(ValueError):
                    validate_timeline(changed,'short-form',2,'Hello world.')
            timeline['scenes'][1]['startSec']=1.2
            with self.assertRaisesRegex(ValueError,'gaps'):
                validate_timeline(timeline,'short-form',2,'Hello world.')

    def test_production_preflight_verifies_master_pcm_against_segments(self):
        import wave
        with tempfile.TemporaryDirectory(prefix='ves-narration-integrity-') as folder:
            root=Path(folder)
            def write(path,data):
                with wave.open(str(path),'wb') as wav:
                    wav.setnchannels(1);wav.setsampwidth(2);wav.setframerate(8000)
                    wav.writeframes(data)
            seg=root/'seg.wav';master=root/'master.wav'
            data=b'\x01\x00'*8000
            write(seg,data);write(master,data)
            manifest={'voiceName':'El Narrador - Ingles','language':'English','segmentGapSec':0,
                      'master':{'file':str(master),'durationSec':1},
                      'segments':[{'status':'ok','text':'Hello.','file':str(seg),'durationSec':1}]}
            self.assertEqual(validate_narration(manifest,master,'Hello.'),1)
            write(master,b'\x02\x00'*8000)
            with self.assertRaisesRegex(ValueError,'PCM'):
                validate_narration(manifest,master,'Hello.')

    def test_whisperx_refuses_uncached_alignment_model(self):
        with tempfile.TemporaryDirectory(prefix='ves-no-model-') as folder:
            with unittest.mock.patch.dict(os.environ,{'TORCH_HOME':folder}), \
                 unittest.mock.patch('sync_subtitles.shutil.which',return_value=sys.executable), \
                 unittest.mock.patch('sync_subtitles.subprocess.run') as run:
                result,error=try_whisperx('audio.wav',str(Path(folder)/'out.json'))
            self.assertIsNone(result)
            self.assertIn('not cached',error)
            run.assert_not_called()

    def test_alignment_preserves_script_and_marks_interpolated_words(self):
        script = 'one two three four five six seven eight nine ten'.split()
        recognized = [{'word': w, 'start': i, 'end': i+0.8}
                      for i,w in enumerate(script) if w != 'five']
        words, ratio = align(script, recognized, 10)
        self.assertEqual(ratio, 0.9)
        self.assertFalse(words[4]['matched'])
        manifest = {'master': {'durationSec': 10}, 'segments': [
            {'status': 'ok', 'text': ' '.join(script)}]}
        cues = from_alignment(manifest, {'words': words}, max_words=3)
        self.assertEqual(' '.join(c['text'] for c in cues), ' '.join(script))
        self.assertTrue(all(a['endSec'] <= b['startSec'] for a,b in zip(cues,cues[1:])))
        with self.assertRaises(ValueError):
            from_alignment(manifest, {'words': words[:-1]})

    def test_alignment_groups_at_sentence_and_audio_pauses(self):
        manifest={'master':{'durationSec':5},'segments':[{'status':'ok','text':'One sentence. Then pause here.'}]}
        words=[
            {'text':'One','startSec':0,'endSec':.3},
            {'text':'sentence.','startSec':.3,'endSec':.8},
            {'text':'Then','startSec':1.0,'endSec':1.2},
            {'text':'pause','startSec':1.8,'endSec':2.2},
            {'text':'here.','startSec':2.2,'endSec':2.8,'matched':False}]
        cues=from_alignment(manifest,{'words':words},max_words=8)
        self.assertEqual([c['text'] for c in cues],['One sentence.','Then','pause here.'])
        self.assertTrue(cues[-1]['interpolated'])
        invalid=[dict(w) for w in words]
        invalid[1]['endSec']=float('nan')
        with self.assertRaises(ValueError):
            from_alignment(manifest,{'words':invalid},max_words=8)

    def test_whisperx_rejects_missing_timestamps(self):
        with tempfile.TemporaryDirectory(prefix='ves-whisperx-invalid-') as folder:
            path=Path(folder)/'alignment.json'
            path.write_text(json.dumps({'segments':[{'words':[{'word':'hello','start':0}]}]}),encoding='utf-8')
            with self.assertRaisesRegex(ValueError,'missing timing'):
                cues_from_whisperx_json(path)

    def test_subtitle_diagnostics_flag_interior_word_disagreement(self):
        import wave
        with tempfile.TemporaryDirectory(prefix='ves-sync-diagnostics-') as folder:
            audio=Path(folder)/'audio.wav'
            with wave.open(str(audio),'wb') as wav:
                wav.setnchannels(1);wav.setsampwidth(2);wav.setframerate(8000)
                wav.writeframes((b'\x00\x10')*16000)
            srt=Path(folder)/'subtitles.srt'
            srt.write_text('1\n00:00:00,000 --> 00:00:02,000\nOne two three\n',encoding='utf-8')
            first={'method':'a','words':[{'text':'One','startSec':0,'endSec':.4},
                {'text':'two','startSec':.4,'endSec':1.2},{'text':'three','startSec':1.2,'endSec':2}]}
            second={'method':'b','words':[{'text':'One','startSec':0,'endSec':.4},
                {'text':'two','startSec':.8,'endSec':1.2},{'text':'three','startSec':1.2,'endSec':2}]}
            report=subtitle_diagnostics(audio,srt,[first,second])
            self.assertEqual(report['verificationStatus'],'needs-listening-review')
            self.assertEqual(report['cues'][0]['boundaryDisagreementSec'],0)
            self.assertIn('model-word-disagreement',report['cues'][0]['reviewFlags'])
            srt.write_text('1\n00:00:00,400 --> 00:00:01,600\nOne two three\n',encoding='utf-8')
            report=subtitle_diagnostics(audio,srt,[first])
            self.assertIn('cue-estimate-disagreement',report['cues'][0]['reviewFlags'])

    def test_segment_subtitles_verify_master_pcm_and_gaps(self):
        import wave
        with tempfile.TemporaryDirectory(prefix='ves-segment-cues-') as folder:
            root=Path(folder)
            def write_wav(path,pcm):
                with wave.open(str(path),'wb') as wav:
                    wav.setnchannels(1);wav.setsampwidth(2);wav.setframerate(100)
                    wav.writeframes(pcm)
            one=b'\x01\x00'*25;two=b'\x02\x00'*25;gap=b'\x00\x00'*10
            write_wav(root/'one.wav',one);write_wav(root/'two.wav',two)
            write_wav(root/'master.wav',one+gap+two)
            manifest={'master':{'file':str(root/'master.wav')},'segmentGapSec':.1,'segments':[
                {'status':'ok','file':str(root/'one.wav'),'text':'One phrase.'},
                {'status':'ok','file':str(root/'two.wav'),'text':'Next phrase.'}]}
            cues=from_pcm_segments(manifest)
            self.assertEqual([(c['startSec'],c['endSec']) for c in cues],[(0,.25),(.35,.6)])
            write_wav(root/'master.wav',one+b'\x01\x00'*10+two)
            with self.assertRaisesRegex(ValueError,'gap'):
                from_pcm_segments(manifest)

    def test_alignment_comparison_flags_disagreement(self):
        first={'words':[{'text':'Hello','startSec':0,'endSec':0.5,'matched':True}]}
        second={'words':[{'text':'Hello','startSec':0.4,'endSec':0.9,'matched':True}]}
        result=compare_alignments(first,second,0.25)
        self.assertEqual(len(result['flaggedWords']),1)
        with self.assertRaises(ValueError):
            compare_alignments(first,{'words':[{'text':'Different'}]})

    def test_long_scene_is_split_without_losing_words(self):
        tokens = ['One', 'idea.', 'Another', 'idea.', 'Last', 'idea.']
        words = [{'text': word, 'startSec': float(i), 'endSec': i+0.8}
                 for i,word in enumerate(tokens)]
        result = split_long_scenes([{'id':'s', 'narration':' '.join(tokens)}], words, 6, 2.5)
        self.assertEqual(len(result), 3)
        self.assertEqual(' '.join(s['narration'] for s in result), ' '.join(tokens))
        self.assertTrue(all(s['needsEditorialReview'] for s in result))

    def test_fallback_headline_keeps_complete_sentence(self):
        sentence='one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen.'
        tokens=(sentence+' Another sentence follows.').split()
        words=[{'text':w,'startSec':i*0.2,'endSec':i*0.2+0.1} for i,w in enumerate(tokens)]
        result=split_long_scenes([{'id':'s','narration':' '.join(tokens)}],words,4,3.5)
        self.assertEqual(result[0]['onScreenText'][0],sentence)

    def test_fallback_visuals_follow_narration(self):
        self.assertEqual(fallback_scene_type('Solar activity heats the atmosphere.'),'solar-activity')
        self.assertEqual(fallback_scene_type('Atmospheric drag slows a satellite.'),'drag')
        self.assertEqual(fallback_scene_type('Engineers plan reentry.'),'reentry')
        self.assertEqual(fallback_scene_type('An orbit balances gravity and sideways speed.'),'orbit')
        self.assertEqual(fallback_scene_type('Ground stations use radar for tracking.'),'tracking')
        self.assertEqual(fallback_scene_type('Thrusters boost the spacecraft.'),'reboost')
        self.assertEqual(fallback_scene_type('Satellites circle Earth.'),'space')
        self.assertEqual(fallback_scene_type('A quiet ending.'),'kinetic')

    def test_storyboard_preserves_text_and_requires_adapted_shorts(self):
        script={'format':'short-form','narration':'Gravity bends the path. A satellite moves sideways around Earth.'}
        board=build_storyboard(script,'example','short-form',5,False)
        self.assertEqual(' '.join(s['narration'] for s in board['scenes']).split(),script['narration'].split())
        self.assertTrue(all(s['needsEditorialReview'] and s['onScreenText'] for s in board['scenes']))
        self.assertEqual(board,build_storyboard(script,'example','short-form',5,False))
        with self.assertRaises(ValueError):
            build_storyboard({'format':'long-form','narration':'Text.'},'example','short-form',5,False)
        with self.assertRaises(ValueError):
            build_storyboard({'format':'short-form','narration':'One.',
                              'sections':[{'narration':'Different.'}]},'example','short-form',5,False)

    def test_storyboard_cli_does_not_overwrite(self):
        with tempfile.TemporaryDirectory(prefix='ves-board-') as folder:
            project=Path(folder)
            (project/'writing').mkdir()
            (project/'writing'/'script.json').write_text(json.dumps({
                'format':'short-form','narration':'Gravity makes satellites fall around Earth.'}),encoding='utf-8')
            command=[sys.executable,str(ROOT/'scripts'/'storyboard_from_script.py'),
                     '--project',str(project),'--format','short-form']
            result=subprocess.run(command,capture_output=True,text=True)
            self.assertEqual(result.returncode,0,result.stderr)
            path=project/'direction'/'storyboard.short.json'
            original=path.read_bytes()
            again=subprocess.run(command,capture_output=True,text=True)
            self.assertNotEqual(again.returncode,0)
            self.assertEqual(path.read_bytes(),original)

    def test_local_director_real_http_request(self):
        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                self.rfile.read(int(self.headers['Content-Length']))
                content = {'sceneType': 'kinetic', 'mood': 'hopeful', 'camera': {'type': 'locked'},
                           'transition': 'cut', 'stylePreset': 'kinetic-typography', 'visualMetaphor': 'words'}
                payload = json.dumps({'choices': [{'message': {'content': json.dumps(content)}}]}).encode()
                self.send_response(200)
                self.send_header('Content-Length', str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)
            def log_message(self, *args):
                pass
        server = HTTPServer(('127.0.0.1', 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with unittest.mock.patch.dict(os.environ, {'VES_LOCAL_LLM_URL': f'http://127.0.0.1:{server.server_port}/',
                                                       'VES_LOCAL_LLM_MODEL': 'test'}):
                self.assertEqual(visual_director.plan_scene({'narration': 'text'})['sceneType'], 'kinetic')
        finally:
            server.shutdown()
            server.server_close()
            thread.join()

    def test_remote_endpoint_refused_and_falls_back(self):
        with unittest.mock.patch.dict(os.environ, {'VES_LOCAL_LLM_URL': 'https://example.com/api', 'VES_LOCAL_LLM_MODEL': 'test'}):
            plan = visual_director.plan_scene({'narration': 'A map of the world'})
        self.assertEqual(plan['source'], 'deterministic')
        self.assertIn('loopback', plan['llmFallbackReason'])
        self.assertEqual(visual_director.deterministic_plan({'visualDescription': 'Diagram of velocity and gravity'})['sceneType'], 'diagram')
        self.assertEqual(visual_director.deterministic_plan({'narration': 'Gravity and sideways motion keep the satellite in orbit.'})['sceneType'], 'orbit')
        self.assertEqual(visual_director.deterministic_plan({'visualDescription': 'Map of a city on Earth'})['sceneType'], 'map')

    def test_director_plans_objects_and_motion_pacing(self):
        scene={'narration':'The satellite moves around Earth because gravity shapes its orbit.', 'durationSec':2}
        plan=visual_director.deterministic_plan(scene)
        self.assertIn('satellite',plan['importantObjects'])
        self.assertEqual(plan['pacing']['pace'],'fast')
        self.assertGreater(plan['animation']['motionRate'],1)
        action='Show a seed below the mix with a depth indicator.'
        planned=visual_director.deterministic_plan({'narration':'Plant seeds.',
                                                    'visualBrief':{'action':action}})
        self.assertEqual(planned['visualMetaphor'],action)

    def test_director_type_reaches_renderer_plan(self):
        with tempfile.TemporaryDirectory(prefix='ves-director-test-') as folder:
            project = Path(folder)
            (project/'direction').mkdir()
            (project/'production').mkdir()
            story = {'scenes': [{'id': 'one', 'narration': 'The scientist said hello.'},
                                {'id': 'two', 'type': 'map', 'narration': 'The scientist said hello.'}]}
            (project/'direction'/'storyboard.short.json').write_text(json.dumps(story), encoding='utf-8')
            result = subprocess.run([sys.executable, str(ROOT/'scripts'/'build_timeline.py'), '--project', str(project),
                                     '--format', 'short-form'], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            scenes = json.loads((project/'production'/'timeline.short.json').read_text(encoding='utf-8'))['scenes']
            self.assertEqual(scenes[0]['scenePlan']['renderer'], 'drawQuote')
            self.assertEqual(scenes[1]['scenePlan']['renderer'], 'drawMap')
            self.assertEqual(scenes[1]['directorPlan']['continuity']['previousSceneId'],'one')
            self.assertIn('motionRate',scenes[0]['animation'])

    def test_timeline_does_not_show_internal_purpose_and_is_preserved(self):
        with tempfile.TemporaryDirectory(prefix='ves-timeline-safe-') as folder:
            project=Path(folder)
            (project/'direction').mkdir()
            (project/'production').mkdir()
            story={'scenes':[{'id':'one','title':'Visible title','purpose':'INTERNAL DIRECTOR NOTE',
                              'narration':'A simple sentence.'}]}
            (project/'direction/storyboard.short.json').write_text(json.dumps(story),encoding='utf8')
            cmd=[sys.executable,str(ROOT/'scripts/build_timeline.py'),'--project',folder,'--format','short-form']
            result=subprocess.run(cmd,capture_output=True,text=True)
            self.assertEqual(result.returncode,0,result.stdout+result.stderr)
            path=project/'production/timeline.short.json'
            original=path.read_bytes()
            scene=json.loads(original)['scenes'][0]
            self.assertEqual(scene['onScreenText'],['Visible title'])
            result=subprocess.run(cmd,capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn('Refusing to overwrite',result.stderr)
            self.assertEqual(path.read_bytes(),original)

    def test_subtitle_sync_refuses_existing_sidecars(self):
        with tempfile.TemporaryDirectory(prefix='ves-subtitle-safe-') as folder:
            project=Path(folder)
            (project/'production/narration').mkdir(parents=True)
            (project/'production/subtitles').mkdir(parents=True)
            (project/'production/narration/narration-manifest.json').write_text(json.dumps({
                'master':{'durationSec':1},'segments':[{'status':'ok','durationSec':1,'text':'Hello.'}]}),encoding='utf8')
            path=project/'production/subtitles/subtitles.short-form.srt'
            path.write_bytes(b'preserve')
            result=subprocess.run([sys.executable,str(ROOT/'scripts/sync_subtitles.py'),'--project',folder,
                                   '--format','short-form'],capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn('Refusing to overwrite',result.stderr)
            self.assertEqual(path.read_bytes(),b'preserve')

    def test_timeline_uses_aligned_scene_boundaries(self):
        with tempfile.TemporaryDirectory(prefix='ves-align-test-') as folder:
            project=Path(folder)
            (project/'direction').mkdir()
            (project/'production'/'narration').mkdir(parents=True)
            (project/'direction'/'storyboard.short.json').write_text(json.dumps({'scenes': [
                {'id': 'a', 'narration': 'one two'}, {'id': 'b', 'narration': 'three four'}]}), encoding='utf-8')
            (project/'production'/'narration'/'narration-manifest.json').write_text(json.dumps({
                'master': {'durationSec': 5}, 'segments': [{'status': 'ok', 'durationSec': 5, 'text': 'one two three four'}]}), encoding='utf-8')
            audio=project/'production'/'narration'/'narration-master.wav'
            audio.write_bytes(b'audio')
            alignment={'audio':str(audio),'words': [{'text': w, 'startSec': t, 'endSec': t+0.2}
                                 for w,t in zip(['one','two','three','four'],[0.1,1,3,4])]}
            path=project/'production'/'alignment.json'
            path.write_text(json.dumps(alignment),encoding='utf-8')
            result=subprocess.run([sys.executable,str(ROOT/'scripts'/'build_timeline.py'),
                                   '--project',str(project),'--format','short-form','--alignment-json',str(path)],
                                  capture_output=True,text=True)
            self.assertEqual(result.returncode,0,result.stderr)
            timeline=json.loads((project/'production'/'timeline.short.json').read_text(encoding='utf-8'))
            self.assertEqual([s['durationSec'] for s in timeline['scenes']],[3,2])
            self.assertEqual(timeline['scenes'][1]['scenePlan']['timingSource'],'local-word-alignment-estimate')
            alignment['words'][2]['text']='wrong'
            path.write_text(json.dumps(alignment),encoding='utf-8')
            result=subprocess.run([sys.executable,str(ROOT/'scripts'/'build_timeline.py'),
                                   '--project',str(project),'--format','short-form','--alignment-json',str(path)],
                                  capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            alignment['words'][2]['text']='three'
            different=project/'production'/'different.wav'
            different.write_bytes(b'different')
            alignment['audio']=str(different)
            path.write_text(json.dumps(alignment),encoding='utf-8')
            result=subprocess.run([sys.executable,str(ROOT/'scripts'/'build_timeline.py'),
                                   '--project',str(project),'--format','short-form','--alignment-json',str(path)],
                                  capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn('Alignment audio differs',result.stderr)

    def test_failed_quality_check_returns_nonzero(self):
        with tempfile.TemporaryDirectory(prefix='ves-qa-test-') as folder:
            result = subprocess.run([sys.executable, str(ROOT/'scripts'/'quality_check.py'),
                                     '--project',folder,'--format','short-form'],capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            report=json.loads((Path(folder)/'reports'/'quality-report.json').read_text(encoding='utf-8'))
            self.assertFalse(report['passed'])

    def test_quality_rejects_wrong_subtitle_words(self):
        with tempfile.TemporaryDirectory(prefix='ves-qa-subtitle-') as folder:
            project=Path(folder)
            (project/'production'/'narration').mkdir(parents=True)
            (project/'production'/'subtitles').mkdir()
            (project/'production'/'narration'/'narration-manifest.json').write_text(json.dumps({
                'voiceName':'El Narrador - Ingles','language':'English',
                'segments':[{'status':'ok','text':'Hello world.'}]}),encoding='utf-8')
            (project/'production'/'subtitles'/'subtitles.short-form.srt').write_text(
                '1\n00:00:00,000 --> 00:00:01,000\nDifferent words.\n',encoding='utf-8')
            subprocess.run([sys.executable,str(ROOT/'scripts'/'quality_check.py'),'--project',folder,
                            '--format','short-form'],capture_output=True,text=True)
            report=json.loads((project/'reports'/'quality-report.json').read_text(encoding='utf-8'))
            check=next(c for c in report['checks'] if c['id']=='subtitles.text')
            self.assertEqual(check['status'],'fail')

    def test_real_renderer_pipe_png_and_preserves_frames(self):
        with tempfile.TemporaryDirectory(prefix='ves-render-test-') as folder:
            project = Path(folder)
            (project/'production'/'frames'/'short-form'/'_full').mkdir(parents=True)
            sentinel = project/'production'/'frames'/'short-form'/'_full'/'existing.png'
            sentinel.write_bytes(b'preserve')
            timeline = {'width': 128, 'height': 128, 'fps': 30, 'scenes': [
                {'id': 'one', 'durationSec': 0.1, 'type': 'map', 'points': [
                    {'label': 'A', 'lon': 0, 'lat': 0}, {'label': 'B', 'lon': 50, 'lat': 20}]}]}
            (project/'production'/'timeline.short.json').write_text(json.dumps(timeline), encoding='utf-8')
            (project/'production'/'narration').mkdir()
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440',
                            '-t', '0.2', str(project/'production'/'narration'/'narration-master.wav')], check=True)
            (project/'production'/'subtitles').mkdir()
            (project/'production'/'subtitles'/'subtitles.short-form.srt').write_text(
                '1\n00:00:00,000 --> 00:00:00,100\nHello\n', encoding='utf-8')
            for capture, encoder in (('pipe', 'libx264'), ('png', 'libx264'), ('pipe', 'h264_nvenc')):
                result = subprocess.run([sys.executable, str(ROOT/'scripts'/'render_video.py'),
                    '--project', str(project), '--format', 'short-form', '--quality', 'production',
                    '--capture', capture, '--encoder', encoder, '--burn-subtitles','--overwrite'], capture_output=True, text=True, timeout=120)
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                report = json.loads((project/'reports'/'render-short-form-production.json').read_text(encoding='utf-8'))
                self.assertEqual((report['capture'], report['frames']), (capture, 3))
                self.assertEqual(report['requestedEncoder'], encoder)
                self.assertTrue(report['subtitlesBurned'])
                if encoder == 'h264_nvenc' and report['encoder'] == 'libx264':
                    self.assertTrue(report['encoderFallbackReason'])
                self.assertTrue(Path(report['finalVideo']).is_file())
                probe = subprocess.run(['ffprobe','-v','error','-show_entries','stream=codec_type',
                                        '-of','json',report['finalVideo']],capture_output=True,text=True,check=True)
                self.assertEqual({s['codec_type'] for s in json.loads(probe.stdout)['streams']},
                                 {'video', 'audio', 'subtitle'})
                self.assertEqual(sentinel.read_bytes(), b'preserve')
            full_video=project/'output'/'final-short-form.mp4'
            original=full_video.read_bytes()
            render_report=project/'reports/render-short-form-production.json'
            timeline_path=project/'production/timeline.short.json'
            audio=project/'production/narration/narration-master.wav'
            srt=project/'production/subtitles/subtitles.short-form.srt'
            validate_existing_render(full_video,render_report,'burned','short-form','production',timeline_path,audio,srt)
            original_srt=srt.read_bytes()
            srt.write_bytes(original_srt+b'\n')
            with self.assertRaisesRegex(ValueError,'source files'):
                validate_existing_render(full_video,render_report,'burned','short-form','production',timeline_path,audio,srt)
            srt.write_bytes(original_srt)
            timeline['scenes'].append({'id':'two', 'startSec':0.1, 'durationSec':0.1, 'type':'kinetic'})
            (project/'production'/'timeline.short.json').write_text(json.dumps(timeline), encoding='utf-8')
            result=subprocess.run([sys.executable,str(ROOT/'scripts'/'render_video.py'),'--project',str(project),
                                   '--format','short-form','--quality','production','--encoder','libx264',
                                   '--scene','two'],capture_output=True,text=True,timeout=120)
            self.assertEqual(result.returncode,0,result.stdout+result.stderr)
            self.assertEqual(full_video.read_bytes(),original)
            scene_report=json.loads((project/'reports'/'render-short-form-production.scene-two.json').read_text(encoding='utf-8'))
            self.assertEqual(scene_report['frames'],3)
            self.assertTrue(Path(scene_report['finalVideo']).is_file())

    def test_caption_modes_control_video_subtitle_track(self):
        with tempfile.TemporaryDirectory(prefix='ves-caption-mode-') as folder:
            project=Path(folder)
            (project/'production/subtitles').mkdir(parents=True)
            (project/'production/timeline.short.json').write_text(json.dumps({
                'width':128,'height':128,'fps':30,'scenes':[{'id':'a','durationSec':.1,
                'type':'scene','caption':'legacy caption','visualElements':['Test']}]}),encoding='utf8')
            (project/'production/subtitles/subtitles.short-form.srt').write_text(
                '1\n00:00:00,000 --> 00:00:00,100\nHello\n',encoding='utf8')
            for mode in ('burned','selectable','none'):
                result=subprocess.run([sys.executable,str(ROOT/'scripts/render_video.py'),'--project',folder,
                    '--format','short-form','--quality','production','--encoder','libx264',
                    '--subtitle-mode',mode,'--overwrite'],capture_output=True,text=True,timeout=120)
                self.assertEqual(result.returncode,0,result.stdout+result.stderr)
                render=json.loads((project/'reports/render-short-form-production.json').read_text(encoding='utf8'))
                self.assertEqual(render['subtitleMode'],mode)
                self.assertEqual(render['subtitlesBurned'],mode=='burned')
                self.assertEqual(render['subtitlesEmbedded'],mode!='none')
                probe=subprocess.run(['ffprobe','-v','error','-show_entries','stream=codec_type','-of','json',
                                     render['finalVideo']],capture_output=True,text=True,check=True)
                streams=[s['codec_type'] for s in json.loads(probe.stdout)['streams']]
                self.assertEqual('subtitle' in streams,mode!='none')
                subprocess.run([sys.executable,str(ROOT/'scripts/quality_check.py'),'--project',folder,
                                '--format','short-form','--subtitle-mode',mode],capture_output=True,text=True,timeout=120)
                qa=json.loads((project/'reports/quality-report.json').read_text(encoding='utf8'))
                self.assertEqual(next(x for x in qa['checks'] if x['id']=='subtitles.mode')['status'],'pass')
                self.assertTrue((project/'production/subtitles/subtitles.short-form.srt').exists())

    def test_renderer_refuses_existing_output_without_overwrite(self):
        with tempfile.TemporaryDirectory(prefix='ves-render-protect-') as folder:
            project=Path(folder)
            (project/'output').mkdir()
            sentinel=project/'output/final-short-form.mp4'
            sentinel.write_bytes(b'preserve')
            result=subprocess.run([sys.executable,str(ROOT/'scripts/render_video.py'),'--project',folder,
                    '--format','short-form','--quality','production'],capture_output=True,text=True,timeout=20)
            self.assertNotEqual(result.returncode,0)
            self.assertIn('Refusing to overwrite',result.stderr)
            self.assertEqual(sentinel.read_bytes(),b'preserve')

    def test_renderer_refuses_invalid_vector_scene_before_encoding(self):
        with tempfile.TemporaryDirectory(prefix='ves-vector-preflight-') as folder:
            project=Path(folder)
            (project/'production').mkdir()
            timeline={'width':128,'height':128,'fps':30,'scenes':[{
                'id':'bad','type':'editorial','graphic':'vector-scene','durationSec':.1,
                'composition':{'engine':'editorial-v1','visualMode':'full-bleed'},
                'artwork':{'version':'vector-v1','background':{'top':'#000000','bottom':'#123456'},
                           'layers':[{'id':'bad','role':'focal','semantic':'bad','shape':'ellipse',
                                      'frame':{'x':.9,'y':.3,'w':.5,'h':.4},'fill':'#ffffff'},
                                     {'id':'ok','role':'focal','semantic':'ok','shape':'ellipse',
                                      'frame':{'x':.2,'y':.2,'w':.2,'h':.2},'fill':'#ffffff'}]}}]}
            (project/'production/timeline.short.json').write_text(json.dumps(timeline),encoding='utf8')
            result=subprocess.run([sys.executable,str(ROOT/'scripts/render_video.py'),'--project',folder,
                    '--format','short-form','--quality','production','--encoder','libx264'],
                    capture_output=True,text=True,timeout=40)
            self.assertNotEqual(result.returncode,0)
            self.assertIn('Invalid vector scene',result.stderr)
            self.assertFalse((project/'output/final-short-form.mp4').exists())

    def test_editorial_render_reports_and_qa_rejects_stale_evidence(self):
        with tempfile.TemporaryDirectory(prefix='ves-editorial-test-') as folder:
            project=Path(folder)
            (project/'production').mkdir()
            timeline={'width':640,'height':360,'fps':30,'scenes':[{
                'id':'editorial','durationSec':0.1,'title':'An idea','graphic':'word',
                'visualWord':'IDEA','composition':{'engine':'editorial-v1'}}]}
            (project/'production'/'timeline.long.json').write_text(json.dumps(timeline),encoding='utf-8')
            result=subprocess.run([sys.executable,str(ROOT/'scripts'/'render_video.py'),'--project',folder,
                '--format','long-form','--quality','production','--capture','pipe','--encoder','libx264'],
                capture_output=True,text=True,timeout=120)
            self.assertEqual(result.returncode,0,result.stdout+result.stderr)
            render=json.loads((project/'reports'/'render-long-form-production.json').read_text(encoding='utf-8'))
            self.assertEqual(render['scenes'][0]['layout']['engine'],'editorial-v1')
            self.assertTrue(render['scenes'][0]['layout']['valid'],render['scenes'][0]['layout'])
            qa=[sys.executable,str(ROOT/'scripts'/'quality_check.py'),'--project',folder,'--format','long-form']
            subprocess.run(qa,capture_output=True,text=True,timeout=120)
            report=json.loads((project/'reports'/'quality-report.json').read_text(encoding='utf-8'))
            self.assertEqual(next(x for x in report['checks'] if x['id']=='visual.layout')['status'],'pass')
            self.assertFalse(report['passed'])
            render['finalSha256']='stale'
            (project/'reports'/'render-long-form-production.json').write_text(json.dumps(render),encoding='utf-8')
            subprocess.run(qa,capture_output=True,text=True,timeout=120)
            report=json.loads((project/'reports'/'quality-report.json').read_text(encoding='utf-8'))
            self.assertEqual(next(x for x in report['checks'] if x['id']=='visual.layout')['status'],'warn')


if __name__ == '__main__':
    unittest.main()
