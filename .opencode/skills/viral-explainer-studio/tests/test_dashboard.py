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
from dashboard_production import ANGLE, CLOUDS, CELLS, GPS, NeedsPreparation, draft, prepared_script
from produce import validate_documents
from storyboard_from_script import build


def item(topic=CELLS, captions='burned'):
    return {'topic':topic,'format':'short-form','style':'Detailed 3D-Inspired Animation','captions':captions}


class DashboardTests(unittest.TestCase):
    def test_second_listener_cannot_bind_the_active_dashboard_port(self):
        with Dashboard(('127.0.0.1',0),Handler) as server:
            with self.assertRaises(OSError):
                with Dashboard(server.server_address,Handler):
                    pass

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
