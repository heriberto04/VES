from datetime import datetime, timezone
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import sys
import tempfile
from threading import Event, Thread
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from dashboard import Dashboard, Handler, Queue
from dashboard_production import ANGLE, CLOUDS, CELLS, GPS, SHADE, TREES, NeedsPreparation, authored_style_storyboard, draft, prepared_script, run_job
from produce import validate_documents
from storyboard_from_script import build
from trend_ideas import EVERGREEN, TRENDS, discover, evidence_from_form, google_signals, suggestion, youtube_signals
from opencode_author import request_json as ask_opencode


def item(topic=CELLS, captions='burned'):
    return {'topic':topic,'format':'short-form','style':'Detailed 3D-Inspired Animation','captions':captions}


class DashboardTests(unittest.TestCase):
    def test_second_listener_cannot_bind_the_active_dashboard_port(self):
        with Dashboard(('127.0.0.1',0),Handler) as server:
            with self.assertRaises(OSError):
                with Dashboard(server.server_address,Handler):
                    pass

    def test_brick_toy_directs_a_saved_script_and_retries_an_invalid_model(self):
        with tempfile.TemporaryDirectory() as path:
            project=Path(path)/'projects'/'test-short'
            narration='A trophy stands beside a toy movie camera.'
            script={'title':'Film award','format':'short-form','language':'English','targetAudience':'General',
                    'estimatedDurationSec':4,'hook':narration,'narration':narration,'sources':[],
                    'sections':[{'id':'beat-1','heading':'Film award','objective':'Show the award',
                                 'narration':narration}]}
            file=project/'writing'/'script.json'
            file.parent.mkdir(parents=True)
            original=json.dumps(script)
            file.write_text(original,encoding='utf-8')
            piece={'at':[0,0,0],'studs':[2,2],'height':1.2,'color':'yellow','delay':0}
            plan={'setting':'Wood desk','subject':'Trophy','action':'The base snaps into place',
                  'background':'Muted notebook','model':{'shot':'low','pieces':[piece]}}
            valid={'scenes':[{'id':'beat-1','styleScene':plan}]}
            selection={'primary':'lemo:brick-toy','styles':['lemo:brick-toy']}
            with patch('dashboard_production.author_config',return_value=(None,None)), patch(
                'dashboard_production.request_opencode_json',side_effect=[{'scenes':[]},valid]
            ) as generate:
                board=authored_style_storyboard(script,project,'short-form',selection)
            self.assertEqual(file.read_text(encoding='utf-8'),original)
            self.assertEqual(board['scenes'][0]['narration'],narration)
            self.assertEqual(board['scenes'][0]['lemo']['pieces'],[piece])
            self.assertIn('correction',generate.call_args.args[0])

    def test_authoring_uses_the_model_selected_in_the_open_session(self):
        model={'providerID':'example','id':'selected','variant':'medium'}
        with patch('opencode_author.executable',return_value='opencode-v2'), patch(
            'opencode_author.api',side_effect=[{'data':{'model':model}},{'data':{'text':'{"ok":true}'}}]
        ) as call:
            self.assertEqual(ask_opencode({'format':'short-form'},'Write a Short.',Path.cwd(),'ses_example'),
                             {'ok':True})
        generation=call.call_args
        self.assertEqual(generation.args[2],'/api/experimental/generate/text')
        self.assertEqual(generation.args[4]['model'],model)
        self.assertIn('short-form',generation.args[4]['prompt'])

    def test_search_signals_are_fresh_ranked_and_saved_with_original_settings(self):
        feed=b'''<rss xmlns:ht="https://trends.google.com/trending/rss"><channel>
            <item><title>Silent aircraft</title><pubDate>Mon, 21 Dec 2026 19:00:00 GMT</pubDate><ht:approx_traffic>2,000+</ht:approx_traffic></item>
            <item><title>Old story</title><pubDate>Thu, 10 Dec 2026 19:00:00 GMT</pubDate><ht:approx_traffic>50,000+</ht:approx_traffic></item>
            <item><title>Evening stars</title><pubDate>Mon, 21 Dec 2026 18:00:00 GMT</pubDate><ht:approx_traffic>10,000+</ht:approx_traffic></item>
            </channel></rss>'''
        now=datetime(2026,12,21,20,tzinfo=timezone.utc)
        with patch('trend_ideas.fetch',return_value=feed):
            signals=google_signals('US',now)
        self.assertEqual([signal['title'] for signal in signals],['Evening stars','Silent aircraft'])
        proposal=suggestion(signals[0],'short-form')
        self.assertIn('single Short',proposal['topic'])
        with tempfile.TemporaryDirectory() as path:
            queue=Queue(Path(path))
            payload={**item(proposal['topic'],'selectable'),'trendEvidence':proposal['evidence']}
            queue.add(payload)
            claimed=queue.claim()
            self.assertEqual(claimed['trend_evidence'],signals[0])
            self.assertEqual(claimed['captions'],'selectable')
            self.assertEqual(claimed['style'],'detailed-3d-inspired')

    def test_youtube_uses_official_chart_and_labels_total_views(self):
        entry={'id':'a-b_cdefghi','snippet':{'title':'A clear title','publishedAt':'2026-12-20T18:00:00Z'},
               'statistics':{'viewCount':'298123'}}
        with patch('trend_ideas.fetch',return_value=json.dumps({'items':[entry]}).encode()) as fetch:
            rows=youtube_signals('GB',datetime(2026,12,21,20,tzinfo=timezone.utc),'test-key')
        url,headers=fetch.call_args.args
        self.assertIn('chart=mostPopular',url)
        self.assertIn('regionCode=GB',url)
        self.assertNotIn('test-key',url)
        self.assertEqual(headers,{'X-Goog-Api-Key':'test-key'})
        self.assertEqual(rows[0]['metric'],'298,123 total views')

    def test_discovery_balances_sports_heavy_feeds_and_deduplicates_reversed_matchups(self):
        def sports_feed(region, _now):
            return [{'source':TRENDS,'title':title,'category':'Sports','region':region}
                    for title in ('Bucks vs Spurs','Spurs vs Bucks','Suns vs Knicks','Celtics vs Heat')]

        with patch.dict('os.environ',{'VES_TRENDS_REGION':'US','VES_YOUTUBE_API_KEY':''}), patch(
            'trend_ideas.google_signals',side_effect=sports_feed
        ) as source:
            result=discover('long-form')
        self.assertEqual({call.args[0] for call in source.call_args_list},{'US','CA','GB','AU'})
        cards=result['ideas']
        self.assertEqual(sum(card['category']=='Sports' for card in cards),3)
        self.assertGreaterEqual(len({card['category'] for card in cards[:6]}),5)
        self.assertTrue(any(card['evidence']['source']==EVERGREEN for card in cards[:6]))

    def test_evergreen_fallback_keeps_the_public_reference_without_a_trend_claim(self):
        with patch.dict('os.environ',{'VES_TRENDS_REGION':'US','VES_YOUTUBE_API_KEY':''}), patch(
            'trend_ideas.google_signals',side_effect=OSError
        ):
            result=discover('short-form')
        self.assertTrue(result['unavailable'])
        self.assertGreater(len(result['ideas']),3)
        evidence=evidence_from_form(result['ideas'][0]['evidence'])
        self.assertEqual(evidence['source'],EVERGREEN)
        self.assertNotIn('date',evidence)
        self.assertEqual(evidence['metric'],'Sourced topic, not a trend')

    def test_queue_persists_and_recovers_pending_work(self):
        with tempfile.TemporaryDirectory() as path:
            queue=Queue(Path(path))
            first=queue.add(item())
            second=queue.add(item(CLOUDS,'selectable'))
            self.assertEqual(queue.claim()['id'],first)
            reopened=Queue(Path(path))
            self.assertEqual(reopened.get(first)['status'],'interrupted')
            self.assertEqual(reopened.claim()['id'],second)
            self.assertEqual(reopened.get(second)['captions'],'selectable')

    def test_worker_runs_fifo_when_first_job_blocks(self):
        with tempfile.TemporaryDirectory() as path:
            queue=Queue(Path(path))
            first=queue.add(item())
            entered=Event()
            release=Event()
            second_finished=Event()
            seen=[]

            def perform(job, update, folder):
                seen.append(job['id'])
                if job['id']==first:
                    entered.set()
                    release.wait(5)
                    raise NeedsPreparation('Missing model')
                return 'review','Exported'

            original_update=queue.update

            def update(*args, **kwargs):
                original_update(*args, **kwargs)
                if len(args)==3 and args[2]=='review':
                    second_finished.set()

            with patch('dashboard.run_job',side_effect=perform), patch.object(queue,'update',side_effect=update):
                worker=Thread(target=queue.work,daemon=True)
                worker.start()
                try:
                    self.assertTrue(entered.wait(5))
                    second=queue.add(item(CLOUDS))
                    self.assertEqual(queue.get(second)['status'],'queued')
                    release.set()
                    self.assertTrue(second_finished.wait(5))
                    self.assertEqual(seen,[first,second])
                    self.assertEqual(queue.get(first)['status'],'blocked')
                    self.assertEqual(queue.get(second)['status'],'review')
                finally:
                    release.set()
                    queue.stop.set()
                    queue.wake.set()
                    worker.join(timeout=5)

    def test_http_options_and_submission(self):
        with tempfile.TemporaryDirectory() as path, Dashboard(('127.0.0.1',0),Handler) as server:
            server.queue=Queue(Path(path))
            thread=Thread(target=server.serve_forever,daemon=True)
            thread.start()
            base=f'http://127.0.0.1:{server.server_port}'
            try:
                with urlopen(base+'/api/options',timeout=5) as response:
                    options=json.load(response)
                self.assertEqual(len(options['styles']),106)
                self.assertEqual(len(options['cards']),3)
                self.assertTrue(all(card['preview'].startswith('https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/')
                                    and card['demoUrl'].startswith('https://lemomo-ai.github.io/lemo-opuscar/styles/')
                                    for card in options['cards']))
                with urlopen(base+options['builtInCards'][0]['preview'],timeout=5) as response:
                    self.assertEqual(response.headers.get_content_type(),'image/jpeg')
                data=json.dumps(item()).encode()
                req=Request(base+'/api/jobs',data,headers={'Content-Type':'application/json'})
                with self.assertRaises(HTTPError) as error:
                    urlopen(req,timeout=5)
                self.assertEqual(error.exception.code,403)
                req.add_header('Origin',base)
                with urlopen(req,timeout=5) as response:
                    job=json.load(response)
                self.assertEqual(server.queue.get(job['id'])['status'],'queued')
                open_ended=Request(base+'/api/jobs',json.dumps(item('A new topic')).encode(),
                                 headers={'Content-Type':'application/json','Origin':base})
                with patch('dashboard_production.author_config',return_value=(None,None)):
                    with urlopen(open_ended,timeout=5) as response:
                        job=json.load(response)
                self.assertEqual(server.queue.get(job['id'])['status'],'queued')
            finally:
                server.shutdown()
                thread.join(timeout=5)

    def test_open_ended_job_prepares_reference_and_attempts_script(self):
        with tempfile.TemporaryDirectory() as path:
            project=Path(path)
            stages=[]
            job={**item('Why volcanoes erupt'),'style':'lemo:tilt-shift'}
            with patch('dashboard_production.lemo_styles.prepare') as spec, patch(
                'dashboard_production.author_config',return_value=(None,None)
            ), patch(
                'dashboard_production.request_opencode_json',side_effect=OSError('test service unavailable')
            ):
                with self.assertRaisesRegex(NeedsPreparation,'test service unavailable'):
                    run_job(job,stages.append,project)
            spec.assert_called_once_with(project,'lemo:tilt-shift','spec')
            self.assertEqual(stages,['Preparing Tilt-Shift Miniature references','Writing script with AI'])
            self.assertIn('Saved the pinned Tilt-Shift Miniature style specification',
                          (project/'dashboard.log').read_text(encoding='utf-8'))
            config=json.loads((project/'direction'/'style-config.json').read_text(encoding='utf-8'))
            self.assertEqual(config['visualStyle']['primary'],'lemo:tilt-shift')

    def test_prepared_job_resumes_in_its_original_project(self):
        with tempfile.TemporaryDirectory() as path:
            queue=Queue(Path(path))
            job_id=queue.add(item(TREES,'selectable'))
            first=queue.claim()
            queue.update(job_id,'Missing script','failed')
            with self.assertRaisesRegex(ValueError,'not saved'):
                queue.resume_prepared(job_id)
            script=Path(path)/first['project']/'writing'/'script.json'
            script.parent.mkdir(parents=True)
            script.write_text('{}',encoding='utf-8')
            queue.resume_prepared(job_id)
            second=queue.claim()
            self.assertEqual(second['project'],first['project'])
            self.assertEqual(second['captions'],'selectable')
            with self.assertRaisesRegex(ValueError,'already queued'):
                queue.resume_prepared(job_id)

    def test_blocked_job_can_retry_authoring_without_a_saved_script(self):
        with tempfile.TemporaryDirectory() as path:
            queue=Queue(Path(path))
            job_id=queue.add(item('A new brief','selectable'))
            first=queue.claim()
            queue.update(job_id,'Authoring unavailable','blocked')
            queue.resume_prepared(job_id)
            second=queue.claim()
            self.assertEqual((second['id'],second['project'],second['captions']),
                             (first['id'],first['project'],'selectable'))

    def test_clear_finished_preserves_pending_jobs_and_project_files(self):
        with tempfile.TemporaryDirectory() as path, Dashboard(('127.0.0.1',0),Handler) as server:
            server.queue=Queue(Path(path))
            queue=server.queue
            jobs={}
            for status in ('failed','done','review','blocked','interrupted','running','queued'):
                jobs[status]=queue.add(item())
                queue.update(jobs[status],status,status)
            output=queue.files(queue.get(jobs['done']))['video']
            output.parent.mkdir(parents=True)
            output.write_bytes(b'kept on disk')
            thread=Thread(target=server.serve_forever,daemon=True)
            thread.start()
            base=f'http://127.0.0.1:{server.server_port}'
            request=Request(base+'/api/jobs/clear-finished',method='POST')
            try:
                with self.assertRaises(HTTPError) as error:
                    urlopen(request,timeout=5)
                self.assertEqual(error.exception.code,403)
                request.add_header('Origin',base)
                with urlopen(request,timeout=5) as response:
                    self.assertEqual(json.load(response),{'removed':3})
                self.assertEqual({entry['status'] for entry in queue.listing()},
                                 {'blocked','interrupted','running','queued'})
                self.assertEqual(output.read_bytes(),b'kept on disk')
                self.assertEqual(queue.clear_finished(),0)
            finally:
                server.shutdown()
                thread.join(timeout=5)

    def test_prepared_short_and_long_are_distinct(self):
        short,long=(prepared_script(CLOUDS,fmt,'lemo:urban-sketch') for fmt in ('short-form','long-form'))
        self.assertEqual(short['format'],'short-form')
        self.assertEqual(long['format'],'long-form')
        self.assertGreater(len(long['sections']),len(short['sections']))

    def test_prepared_topic_plans_pass_production_preflight(self):
        for topic,fmt,style in ((CLOUDS,'long-form','lemo:urban-sketch'),
                                (SHADE,'long-form','lemo:urban-sketch'),
                                (TREES,'short-form','lemo:watercolor'),
                                (ANGLE,'short-form','lemo:dataviz'),(GPS,'short-form','cinematic-documentary')):
            with self.subTest(topic=topic):
                script=prepared_script(topic,fmt,style)
                board=build(script,'dashboard-test',fmt,23,False,{'primary':style,'styles':[style]})
                validate_documents(script,board,fmt)

    def test_local_model_drafts_spoken_hooks_and_payoffs_with_retention_notes(self):
        lines=[
            'Your location dot can freeze while your truck keeps moving.',
            'Satellites broadcast timing signals. A receiver compares signals from several satellites to calculate its position.',
            'Tall buildings can block a signal or reflect it before it reaches a phone trying to find its position.',
            'A map may keep showing your last known position until the receiver can acquire a new fix.',
            'The frozen dot is old information, not proof that the truck stopped.',
        ]
        result={'title':'Why the dot freezes','sections':[{'heading':'Position','narration':line} for line in lines],
                'retention':{'promise':'Explain the frozen position dot','hook':lines[0],
                             'firstValue':'Satellites broadcast timing signals.','payoff':lines[-1]}}
        requests=[]

        class Model(BaseHTTPRequestHandler):
            def do_POST(self):
                requests.append(json.loads(self.rfile.read(int(self.headers['Content-Length']))))
                body=json.dumps({'choices':[{'message':{'content':json.dumps(result)}}]}).encode()
                self.send_response(200)
                self.send_header('Content-Length',str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *args):
                pass

        with HTTPServer(('127.0.0.1',0),Model) as model:
            server=Thread(target=model.serve_forever,daemon=True)
            server.start()
            try:
                with patch('dashboard_production.author_config',
                           return_value=(f'http://127.0.0.1:{model.server_port}/v1/chat/completions','local')):
                    script=draft('Why does my vehicle position dot stop moving?','short-form','cinematic-documentary')
                    result['retention']['payoff']='A payoff that was never actually written.'
                    with self.assertRaisesRegex(NeedsPreparation,'must quote'):
                        draft('Why does my vehicle position dot stop moving?','short-form','cinematic-documentary')
            finally:
                model.shutdown()
                server.join(timeout=5)
        prompt=json.loads(requests[0]['messages'][1]['content'])
        self.assertIn('Compare three openings',prompt['playbook'])
        self.assertEqual(script['hook'],lines[0])
        self.assertEqual(script['narration'],' '.join(lines))
        self.assertLess(script['retention']['firstValueWord'],script['retention']['payoffWord'])


if __name__=='__main__':
    unittest.main()
