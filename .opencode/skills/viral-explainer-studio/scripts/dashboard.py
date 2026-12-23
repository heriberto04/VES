"""Loopback dashboard and persistent, single-worker VES production queue."""
import argparse
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
from pathlib import Path
import re
import socket
import sqlite3
from threading import Event, Thread
import time
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4
import webbrowser

from agent_authoring import WAITING_STAGE, instruction_text, write_brief
from dashboard_production import (NeedsPreparation, WaitingForAgent, needs_authoring,
                                  production_style, run_job, supported_style,
                                  validate_authored_job)
from publish_metadata import final_video_path, read_publish
import caption_fonts
import film_mode
import lemo_styles
import sound_design
from trend_ideas import discover, evidence_from_form
from visual_styles import STYLES, recommend, resolve_style
from local_settings import workspace_root

ASSETS = Path(__file__).resolve().parents[1]/'dashboard'
PORT = 8768
FORMATS = ('short-form','long-form')
CAPTIONS = ('burned','none','selectable')
CLEARABLE = ('done','review','failed','interrupted')


def brief(data):
    if not isinstance(data,dict):
        raise ValueError('Fill in the new video form.')
    topic, style = data.get('topic'), data.get('style')
    fmt, captions = data.get('format'), data.get('captions')
    if not isinstance(topic,str) or not 1<=len(topic.strip())<=500:
        raise ValueError('Enter a video idea of 1–500 characters.')
    if not isinstance(style,str) or not style.strip() or len(style)>160:
        raise ValueError('Choose or type a visual style.')
    if fmt not in FORMATS or captions not in CAPTIONS:
        raise ValueError('Choose the format and caption mode.')
    mode=film_mode.validate_mode(data.get('mode'))
    music_bed=sound_design.validate_bed(data.get('musicBed',data.get('music_bed')))
    music_volume=sound_design.validate_volume(data.get('musicVolume',data.get('music_volume',1)))
    sfx_volume=sound_design.validate_volume(data.get('sfxVolume',data.get('sfx_volume',1)))
    resolved=resolve_style(style)
    # Film jobs never wait on a prepared package: the agent authors them.
    film_mode.check_job(mode, production_style(topic.strip(),fmt,resolved), fmt)
    return (topic.strip(),fmt,resolved,captions,caption_fonts.validate(data.get('captionFont')),mode,
            music_bed,music_volume,sfx_volume)


class Queue:
    def __init__(self, projects):
        self.projects=projects.resolve()
        self.db=self.projects/'.ves-dashboard'/'jobs.sqlite3'
        self.db.parent.mkdir(parents=True,exist_ok=True)
        self.wake=Event()
        self.stop=Event()
        with closing(self.connect()) as db, db:
            db.execute('''CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY, topic TEXT NOT NULL, format TEXT NOT NULL, style TEXT NOT NULL,
                captions TEXT NOT NULL, project TEXT NOT NULL, status TEXT NOT NULL,
                stage TEXT NOT NULL, created REAL NOT NULL, started REAL, finished REAL,
                caption_font TEXT NOT NULL DEFAULT 'auto',
                mode TEXT NOT NULL DEFAULT 'fast',
                music_bed TEXT DEFAULT 'auto',
                music_volume REAL DEFAULT 1,
                sfx_volume REAL DEFAULT 1
            )''')
            # Queues created before caption fonts keep their jobs; they read
            # back as 'auto' (font matched to the style at render time).
            columns={row[1] for row in db.execute('PRAGMA table_info(jobs)')}
            if 'caption_font' not in columns:
                db.execute("ALTER TABLE jobs ADD COLUMN caption_font TEXT NOT NULL DEFAULT 'auto'")
            if 'mode' not in columns:
                db.execute("ALTER TABLE jobs ADD COLUMN mode TEXT NOT NULL DEFAULT 'fast'")
            for column,ddl in (('music_bed',"ALTER TABLE jobs ADD COLUMN music_bed TEXT DEFAULT 'auto'"),
                               ('music_volume',"ALTER TABLE jobs ADD COLUMN music_volume REAL DEFAULT 1"),
                               ('sfx_volume',"ALTER TABLE jobs ADD COLUMN sfx_volume REAL DEFAULT 1")):
                if column not in columns:
                    db.execute(ddl)
            db.execute('''CREATE TABLE IF NOT EXISTS job_research (
                job_id TEXT PRIMARY KEY, evidence TEXT NOT NULL,
                FOREIGN KEY(job_id) REFERENCES jobs(id)
            )''')
            db.execute("""UPDATE jobs SET status='interrupted',stage='Dashboard stopped during production.',
                        finished=? WHERE status='running'""",(time.time(),))

    def connect(self):
        db=sqlite3.connect(self.db,timeout=15)
        db.row_factory=sqlite3.Row
        return db

    def add(self, data):
        topic,fmt,style,captions,caption_font,mode,music_bed,music_volume,sfx_volume=brief(data)
        evidence=evidence_from_form(data.get('trendEvidence'))
        job_id=uuid4().hex
        slug=re.sub(r'[^a-z0-9]+','-',topic.lower()).strip('-')[:48].strip('-') or 'video'
        project=f'{slug}-{job_id[:10]}'
        resolved=production_style(topic,fmt,style)
        waiting=mode=='film' or needs_authoring(topic,fmt,resolved,self.projects/project)
        with closing(self.connect()) as db, db:
            db.execute("""INSERT INTO jobs (id,topic,format,style,captions,project,status,stage,
                          created,started,finished,caption_font,mode,music_bed,music_volume,sfx_volume)
                          VALUES(?,?,?,?,?,?,?,?,?,NULL,NULL,?,?,?,?,?)""",
                       (job_id,topic,fmt,style,captions,project,
                        'waiting-agent' if waiting else 'queued',
                        WAITING_STAGE if waiting else 'Waiting in queue',
                        time.time(),caption_font,mode,music_bed,music_volume,sfx_volume))
            if evidence:
                db.execute('INSERT INTO job_research VALUES(?,?)',(job_id,json.dumps(evidence,ensure_ascii=False)))
        if waiting:
            folder=self.projects/project
            folder.mkdir(parents=True,exist_ok=True)
            write_brief(folder,{'id':job_id,'topic':topic,'format':fmt,'style':resolved,
                                'captions':captions,'caption_font':caption_font,'mode':mode,
                                'music_bed':music_bed,'music_volume':music_volume,
                                'sfx_volume':sfx_volume})
        self.wake.set()
        return job_id

    def claim(self):
        with closing(self.connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            job=db.execute("SELECT * FROM jobs WHERE status='queued' ORDER BY created,id LIMIT 1").fetchone()
            if job is None:
                return None
            db.execute("UPDATE jobs SET status='running',stage='Starting',started=? WHERE id=?",
                       (time.time(),job['id']))
            research=db.execute('SELECT evidence FROM job_research WHERE job_id=?',(job['id'],)).fetchone()
            return dict(job,trend_evidence=json.loads(research['evidence']) if research else None)

    def update(self, job_id, stage, status=None):
        with closing(self.connect()) as db, db:
            if status:
                db.execute('UPDATE jobs SET stage=?,status=?,finished=? WHERE id=?',
                           (stage,status,time.time(),job_id))
            else:
                db.execute('UPDATE jobs SET stage=? WHERE id=?',(stage,job_id))

    def files(self, job):
        project=self.projects/job['project']
        return {'video':final_video_path(project,job['format']),
                'subtitles':project/'production'/'subtitles'/f"subtitles.{job['format']}.srt",
                'log':project/'dashboard.log'}

    def get(self, job_id):
        with closing(self.connect()) as db:
            return db.execute('SELECT * FROM jobs WHERE id=?',(job_id,)).fetchone()

    def resume_prepared(self, job_id):
        job = self.get(job_id)
        if job is None:
            raise ValueError('Job not found.')
        job=dict(job)
        if job['status'] in ('queued','running','done','review'):
            raise ValueError('This job is already queued, running, or exported.')
        project=self.projects/job['project']
        try:
            validate_authored_job(project,job)
        except NeedsPreparation as exc:
            write_brief(project,{**job,'style':production_style(job['topic'],job['format'],job['style'])},
                        errors=[str(exc)])
            self.update(job_id,f'Authored files need fixes: {exc}','waiting-agent')
            raise ValueError(f'Authored files need fixes: {exc}') from exc
        with closing(self.connect()) as db, db:
            resumed = db.execute("""UPDATE jobs SET status='queued',stage='Waiting in queue to retry',
                                    started=NULL,finished=NULL WHERE id=? AND status IN
                                    ('waiting-agent','authoring','blocked','failed','interrupted')""",
                                 (job_id,)).rowcount
        if not resumed:
            raise ValueError('This job is already queued, running, or exported.')
        self.wake.set()

    def clear_finished(self):
        with closing(self.connect()) as db, db:
            eligible = 'SELECT id FROM jobs WHERE status IN (%s)' % ','.join('?'*len(CLEARABLE))
            db.execute(f'DELETE FROM job_research WHERE job_id IN ({eligible})',CLEARABLE)
            return db.execute(f'DELETE FROM jobs WHERE id IN ({eligible})',CLEARABLE).rowcount

    def story_warnings(self, job):
        path=self.projects/job['project']/'authoring'/'story-warnings.json'
        try:
            data=json.loads(path.read_text(encoding='utf-8'))
            warnings=data.get('warnings')
            return [str(w) for w in warnings] if isinstance(warnings,list) else []
        except (OSError,ValueError,AttributeError):
            return []

    def listing(self):
        with closing(self.connect()) as db:
            jobs=db.execute("""SELECT * FROM jobs ORDER BY (status!='running'), (status!='queued'),
                            CASE WHEN status='queued' THEN created ELSE -created END""").fetchall()
        return [dict(job, clearable=job['status'] in CLEARABLE,
                     authoring=({'instruction':instruction_text(
                         {**job,'style':production_style(job['topic'],job['format'],job['style'])},
                         self.projects/job['project']),
                         'brief':str(self.projects/job['project']/'authoring'/'AUTHORING.md')}
                        if job['status'] in ('waiting-agent','authoring') else None),
                     publish=read_publish(self.projects/job['project'],job['topic'],job['format']),
                     storyWarnings=self.story_warnings(job),
                     videoSizeBytes=(lambda vp: vp.stat().st_size if vp.is_file() else None)(
                         final_video_path(self.projects/job['project'],job['format'])),
                     film=({'phase':film_mode.phase(self.projects/job['project'],job),
                            'frames':[f"/job/{job['id']}/style-frame/{name}"
                                      for name in film_mode.style_frames(self.projects/job['project'])],
                            'cost':film_mode.COSTS['film']}
                           if job['mode']=='film' else None),
                     files={key:f"/job/{job['id']}/{key}" for key,path in self.files(job).items()
                                if path.is_file() and (key=='log' or job['status'] in ('done','review')) and
                                (key!='subtitles' or job['captions']!='none')}) for job in jobs]

    def work(self):
        while not self.stop.is_set():
            self.wake.clear()
            try:
                job=self.claim()
            except Exception:
                # A corrupt row or locked DB must not kill the only worker;
                # back off briefly and keep the queue alive.
                self.wake.wait(2)
                continue
            if job is None:
                if not self.stop.is_set():
                    self.wake.wait()
                continue
            project=self.projects/job['project']
            try:
                project.mkdir(exist_ok=True)
                status,message=run_job(job,lambda stage:self.update(job['id'],stage),project)
            except WaitingForAgent as exc:
                status,message='waiting-agent',str(exc)
            except NeedsPreparation as exc:
                status,message='blocked',str(exc)
            except Exception as exc:
                status,message='failed',str(exc)
            try:
                self.update(job['id'],message,status)
            except Exception:
                self.wake.wait(2)


class Dashboard(ThreadingHTTPServer):
    daemon_threads = True

    def server_bind(self):
        # Windows address reuse can let two listeners bind the same port.
        if hasattr(socket,'SO_EXCLUSIVEADDRUSE'):
            self.allow_reuse_address=False
            self.socket.setsockopt(socket.SOL_SOCKET,socket.SO_EXCLUSIVEADDRUSE,1)
        super().server_bind()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def respond(self, status, content, media='application/json', attachment=None):
        self.send_response(status)
        self.send_header('Content-Type',media)
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'")
        self.send_header('Cache-Control','no-store')
        if isinstance(content,Path):
            remaining=content.stat().st_size
            self.send_header('Content-Length',str(remaining))
            if attachment:
                name=attachment if isinstance(attachment,str) else content.name
                self.send_header('Content-Disposition',f'attachment; filename="{name}"')
            self.end_headers()
            with content.open('rb') as stream:
                while remaining and (chunk:=stream.read(min(remaining,256*1024))):
                    self.wfile.write(chunk)
                    remaining-=len(chunk)
        else:
            encoded=json.dumps(content,ensure_ascii=False).encode()
            self.send_header('Content-Length',str(len(encoded)))
            self.end_headers()
            self.wfile.write(encoded)

    def allowed(self, post=False):
        hosts={f'127.0.0.1:{self.server.server_port}',f'localhost:{self.server.server_port}'}
        host=self.headers.get('Host')
        return host in hosts and (not post or self.headers.get('Origin')==f'http://{host}')

    def do_GET(self):
        if not self.allowed():
            self.respond(403,{'error':'Open this dashboard on localhost.'})
            return
        url=urlsplit(self.path)
        path=url.path
        if path in ('/','/dashboard.css','/dashboard.js'):
            asset=ASSETS/('index.html' if path=='/' else path[1:])
            self.respond(200,asset,mimetypes.guess_type(asset)[0]+'; charset=utf-8')
        elif path=='/api/jobs':
            self.respond(200,self.server.queue.listing())
        elif path=='/api/workspace':
            self.respond(200,{'projects':str(self.server.queue.projects)})
        elif path=='/api/options':
            self.options(parse_qs(url.query))
        elif path=='/api/trend-ideas':
            fmt=parse_qs(url.query).get('format',['short-form'])[0]
            if fmt not in FORMATS:
                self.respond(400,{'error':'Choose a supported video format.'})
            else:
                try:
                    self.respond(200,discover(fmt))
                except ValueError as exc:
                    self.respond(503,{'error':str(exc)})
        elif path.startswith('/preview/'):
            image=self.preview(path.removeprefix('/preview/'))
            if image:
                self.respond(200,image,'image/jpeg')
            else:
                self.respond(404,{'error':'Preview unavailable'})
        elif match:=re.fullmatch(r'/job/([a-f0-9]{32})/style-frame/([A-Za-z0-9._-]+\.jpg)',path):
            self.style_frame(*match.groups())
        elif match:=re.fullmatch(r'/job/([a-f0-9]{32})/(video|subtitles|log)',path):
            self.job_file(*match.groups())
        else:
            self.respond(404,{'error':'Not found'})

    def preview(self, style):
        slug=style.split(':')[-1]
        if re.fullmatch(r'[a-z0-9-]+',slug):
            image=ASSETS/'previews'/f'{slug}.jpg'
            if image.is_file():
                return image

    def options(self, query):
        topic=query.get('topic',[''])[0][:500].strip()
        fmt=query.get('format',['short-form'])[0]
        if fmt not in FORMATS:
            return self.respond(400,{'error':'Choose the format.'})
        catalog=list(lemo_styles.records())
        items={row['id']:row for row in catalog}
        picks=recommend(topic)
        suggested=supported_style(topic,fmt)
        if suggested in STYLES:
            picks=[{'id':suggested,'label':STYLES[suggested]['label'],'reason':STYLES[suggested]['reason']}]+[
                row for row in picks if row['id']!=suggested]
        builtin=[]
        for row in picks:
            style=row['id']
            if style in STYLES and self.preview(style):
                builtin.append({'id':style,'label':row['label'],'reason':row['reason'],'preview':f'/preview/{style}'})
        official={}
        for row in catalog:
            style=row['id']
            slug=style.split(':',1)[1]
            official[style]={
                'id':style,'label':row['label'],'status':row['status'],'category':row['category'],
                'reason':row['description'],'demo':row.get('demo'),'demoUrl':row['preview'],
                'limitation':row.get('limitation'),
                'authoring':lemo_styles.DASHBOARD_AUTHORING.get(style),
                'filmMode': bool(film_mode.film_style(style)),
                'filmNote': film_mode.film_note(style),
                'preview':(f'/preview/{style}' if self.preview(style) else None),
            }
        ranked=[row['id'] for row in picks if row['id'] in items and items[row['id']]['status'] in ('Ready','Limited')]
        if suggested in items:
            ranked.insert(0,suggested)
        # Give the empty form a useful spread of visual mediums.
        starters=('lemo:urban-sketch','lemo:brick-toy','lemo:dataviz')
        if not topic:
            ranked=list(starters)
        recommended=list(dict.fromkeys([*ranked,*starters]))[:3]
        self.respond(200,{'cards':[official[key] for key in recommended],
                          'builtInCards':builtin[:3],
                          'styles':[{'id':key,'label':value['label']} for key,value in STYLES.items()]+list(official.values()),
                          'modes':[{'id':'fast','label':'Fast','cost':film_mode.COSTS['fast']},
                                   {'id':'film','label':'Film','cost':film_mode.COSTS['film']}],
                          'captionFonts':[{'id':'auto','label':'Auto — match the visual style'}]+
                              [{'id':row['id'],'label':row['label']} for row in caption_fonts.fonts()],
                          'musicBeds':sound_design.bed_choices(),
                          })

    def style_frame(self, job_id, name):
        queue=self.server.queue
        job=queue.get(job_id)
        if job:
            folder=queue.projects/job['project']/'authoring'/'style-frames'
            image=folder/name
            if image.is_file() and image.resolve().is_relative_to(folder.resolve()):
                self.respond(200,image,'image/jpeg')
                return
        self.respond(404,{'error':'Style frame unavailable'})

    def job_file(self, job_id, key):
        queue=self.server.queue
        job=queue.get(job_id)
        if job and (key=='log' or job['status'] in ('done','review')) and (key!='subtitles' or job['captions']!='none'):
            file=queue.files(job)[key]
            if file.is_file() and file.resolve().is_relative_to(queue.projects/job['project']):
                attachment=key!='log'
                if key=='video':
                    # Download carries the SEO title as its filename.
                    publish=read_publish(queue.projects/job['project'],job['topic'],job['format'])
                    if publish:
                        attachment=publish['filename']
                self.respond(200,file,'text/plain; charset=utf-8' if key=='log' else 'application/octet-stream',
                             attachment=attachment)
                return
        self.respond(404,{'error':'File unavailable'})

    def do_POST(self):
        if not self.allowed(post=True):
            self.respond(403,{'error':'Requests must come from this dashboard.'})
            return
        if self.path=='/api/jobs/clear-finished':
            self.respond(200,{'removed':self.server.queue.clear_finished()})
            return
        if match := re.fullmatch(r'/api/jobs/([a-f0-9]{32})/resume',self.path):
            try:
                self.server.queue.resume_prepared(match[1])
            except ValueError as exc:
                self.respond(409,{'error':str(exc)})
            else:
                self.respond(200,{'id':match[1]})
            return
        if self.path!='/api/jobs':
            self.respond(404,{'error':'Not found'})
            return
        try:
            size=int(self.headers.get('Content-Length','0'))
            if self.headers.get_content_type()!='application/json' or not 0<size<=8192:
                raise ValueError('Invalid video request.')
            job_id=self.server.queue.add(json.loads(self.rfile.read(size)))
        except (ValueError,UnicodeError) as exc:
            self.respond(400,{'error':str(exc)})
        else:
            self.respond(201,{'id':job_id})


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--no-open',action='store_true')
    parser.add_argument('--workspace',type=Path,help='Workspace in which to store projects and the queue')
    parser.add_argument('--port',type=int,default=PORT,help='Loopback port for this dashboard')
    args=parser.parse_args()
    if not 1<=args.port<=65535:
        parser.error('--port must be between 1 and 65535')
    projects=((args.workspace or workspace_root())/'projects').resolve()
    url=f'http://127.0.0.1:{args.port}/'
    try:
        server=Dashboard(('127.0.0.1',args.port),Handler)
    except OSError:
        from urllib.request import ProxyHandler, build_opener
        try:
            with build_opener(ProxyHandler({})).open(url+'api/workspace',timeout=2) as response:
                if json.load(response) != {'projects':str(projects)}:
                    raise ValueError('Unexpected response')
        except (ValueError,OSError):
            parser.error(f'Port {args.port} is in use by another workspace or service. Choose --port.')
        if not args.no_open:
            webbrowser.open(url)
        print(url,flush=True)
        return
    with server:
        server.queue=Queue(projects)
        worker=Thread(target=server.queue.work,name='ves-production',daemon=True)
        worker.start()
        print(url,flush=True)
        print(f'Projects: {projects}',flush=True)
        print('Keep this window open while jobs run. Ctrl+C stops the dashboard.',flush=True)
        if not args.no_open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            server.queue.stop.set()
            server.queue.wake.set()
            worker.join()


if __name__=='__main__':
    main()
