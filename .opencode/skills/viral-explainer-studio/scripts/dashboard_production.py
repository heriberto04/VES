"""Prepare dashboard jobs and run the normal local VES production pipeline."""
import json
import os
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlsplit

import lemo_styles
from scene_briefs import request_local_json
from solar_showcase import BEATS, build_scene, write
from visual_styles import STYLES, recommend

SCRIPTS = Path(__file__).resolve().parent
PACKAGES = SCRIPTS.parent/'dashboard'/'ideas'
CLOUDS = 'Why Solar Panels Still Work on Cloudy Days'
CELLS = 'How Solar Panels Turn Sunlight Into Electricity'
ANGLE = 'Why Solar Panel Angle Matters'
GPS = 'Why the Location Dot on Your Phone Sometimes Freezes'
IDEAS = [
    {'topic':CLOUDS,'style':'lemo:urban-sketch','formats':['short-form','long-form']},
    {'topic':CELLS,'style':'detailed-3d-inspired','formats':['short-form']},
    {'topic':GPS,'style':'cinematic-documentary','formats':['short-form']},
    {'topic':ANGLE,'style':'lemo:dataviz','formats':['short-form']},
]
GPS_BEATS = (
    ('The dot that stays behind','The truck keeps moving down the road, but the position dot on the map has stopped. What happened?'),
    ('Signals carry timing','Satellites broadcast timing signals. A receiver uses several satellites to work out a new position.'),
    ('Buildings can hide the sky','A phone checking its position between tall buildings may receive fewer usable signals or signals reflected off walls.'),
    ('Old information can linger','The app might show the last known spot while it is missing a reliable new position.'),
    ('The receiver checks again','Once the signals return, the phone can acquire a new fix and the app can update the display.'),
    ('A better clue than the dot','If the position dot looks stale, check your surroundings and stop in a safe place before checking the route.'),
)


class NeedsPreparation(ValueError):
    """A job that requires a capability the dashboard cannot supply."""


def supported_style(topic, format):
    return next((idea['style'] for idea in IDEAS if idea['topic'].casefold()==topic.casefold()
                 and format in idea['formats']), None)


def author_config():
    return os.environ.get('VES_DASHBOARD_MODEL_URL'),os.environ.get('VES_DASHBOARD_MODEL')


def prepared_script(topic, fmt, style):
    if topic.casefold()==CLOUDS.casefold() and style=='lemo:urban-sketch':
        return lemo_styles.read_json(PACKAGES/f'clouds-{fmt}.json')
    if topic.casefold()==ANGLE.casefold() and fmt=='short-form' and style=='lemo:dataviz':
        return lemo_styles.read_json(PACKAGES/'angle-short-form.json')
    if topic.casefold()==GPS.casefold() and fmt=='short-form' and style in STYLES:
        beats=[{'id':f'beat-{i+1}','heading':heading,'narration':narration,'objective':heading}
               for i,(heading,narration) in enumerate(GPS_BEATS)]
        return package(topic,fmt,beats,[{'claim':'Signal blockage and reflections affect GPS accuracy.',
                                      'sourceUrl':'https://www.gps.gov/systems/gps/performance/accuracy/'}])
    if topic.casefold()==CELLS.casefold() and fmt=='short-form' and style in STYLES:
        beats=[{'id':f'beat-{i+1}','heading':title,'narration':narration,'objective':action}
               for i,(_,narration,title,action) in enumerate(BEATS)]
        return package(topic,fmt,beats,[{'claim':'Photovoltaic cells convert light to electrical energy.',
                       'sourceUrl':'https://www.energy.gov/cmei/systems/solar-photovoltaic-cell-basics'}])
    return None


def package(title, fmt, beats, sources):
    narration=' '.join(beat['narration'] for beat in beats)
    return {'title':title,'format':fmt,'language':'English','targetAudience':'Curious general audience',
            'hook':beats[0]['narration'],'narration':narration,'sections':beats,'sources':sources,
            'estimatedDurationSec':len(narration.split())/2.5}


def retention_notes(result, narration):
    """Check that editorial excerpts point to actual narration in story order."""
    notes=result.get('retention')
    keys=('promise','hook','firstValue','payoff')
    if not isinstance(notes,dict) or any(not isinstance(notes.get(key),str) or not notes[key].strip()
                                        for key in keys):
        raise NeedsPreparation('The local draft did not identify its viewer promise, hook, early value and payoff.')
    notes={key:' '.join(notes[key].split()) for key in keys}
    if not narration.startswith(notes['hook']+' '):
        raise NeedsPreparation('The hook must quote the opening of the local draft.')
    positions=[]
    cursor=len(notes['hook'])
    for key in ('firstValue','payoff'):
        start=narration.find(notes[key],cursor)
        if start<0:
            raise NeedsPreparation('The first useful beat and payoff must quote the local draft in order.')
        positions.append(len(narration[:start].split())+1)
        cursor=start+len(notes[key])
    notes.update(firstValueWord=positions[0],payoffWord=positions[1])
    return notes


def draft(topic, fmt, style):
    prepared=prepared_script(topic,fmt,style)
    if prepared is not None:
        return prepared
    url, model=author_config()
    if not url or not model:
        raise NeedsPreparation('This idea and style need a script. Choose a prepared suggestion or configure a local authoring model.')
    if urlsplit(url).scheme not in ('http','https'):
        raise NeedsPreparation('The authoring model URL must point to a local HTTP endpoint.')
    if style=='lemo:dataviz':
        raise NeedsPreparation('Data Storytelling requires a sourced dataset or explicit model. The prepared solar-angle Short includes one.')
    count='6–10' if fmt=='short-form' else '38–54'
    direction=('For every section include sketch: street, roof, cell, scatter, compare, circuit, night, or shade. '
               'Urban Sketch only supports rooftop photovoltaic settings.' if style=='lemo:urban-sketch' else
               'Keep every beat compatible with the existing renderer: solar arrays and cells, or satellite positioning, '
               'route delivery, clocks, surveying, tractors and matching settings. Do not force an unrelated subject into those settings.')
    pacing=('One question, one takeaway, an immediate concrete hook and one compact payoff.'
            if fmt=='short-form' else
            'Establish the title promise immediately, deliver useful evidence before extended setup, and give each chapter its own payoff.')
    playbook=(SCRIPTS.parent/'references'/'scriptwriting.md').read_text(encoding='utf-8')
    try:
        result=request_local_json({'task':'Write and edit a complete original English video narration from the user idea.',
            'idea':topic,'format':fmt,'style':style,
            'playbook':playbook,'formatPriority':pacing,
            'requirements':f'Write and revise privately, then return a title and {count} short spoken beats. '
                           f'Do not invent facts, statistics, citations, quotes, or sources. {direction}',
            'output':{'title':'string','sections':[{'heading':'string','narration':'spoken words only',
                                                    'sketch':'include only when required by the selected style'}],
                      'retention':{'promise':'what the viewer gets',
                                   'hook':'exact opening sentence from the narration',
                                   'firstValue':'exact useful fact or demonstration line after the hook',
                                   'payoff':'exact later answer or closing takeaway that fulfills the promise'}}},
            url,model,system='You are a local explainer scriptwriter and editor. Apply the supplied writing playbook.',
            timeout=240)
    except (OSError,ValueError,KeyError,TypeError) as exc:
        raise NeedsPreparation(f'Local authoring could not draft this idea: {exc}') from exc
    beats=result.get('sections')
    if not isinstance(beats,list) or not 1<=len(beats)<=80:
        raise NeedsPreparation('The local model did not return a usable section list.')
    sections=[]
    for index,beat in enumerate(beats,1):
        if not isinstance(beat,dict) or any(not isinstance(beat.get(k),str) or not beat[k].strip()
                                           for k in ('heading','narration')):
            raise NeedsPreparation('The local model returned an incomplete narration beat.')
        section={'id':f'beat-{index}', 'heading':beat['heading'].strip()[:70], 'narration':' '.join(beat['narration'].split()),
                 'objective':beat['heading'].strip()[:70]}
        if style=='lemo:urban-sketch' and beat.get('sketch'):
            section['sketch']=beat['sketch']
        sections.append(section)
    script=package(str(result.get('title') or topic)[:120],fmt,sections,[])
    words=len(script['narration'].split())
    lo,hi=(65,205) if fmt=='short-form' else (650,1350)
    if not lo<=words<=hi:
        raise NeedsPreparation(f'The local draft was {words} words; {fmt} requires a draft of {lo}–{hi} words.')
    script['retention']=retention_notes(result,script['narration'])
    script['hook']=script['retention']['hook']
    return script


def run_job(job, update, project):
    topic,fmt,style=job['topic'],job['format'],job['style']
    if style=='auto':
        style=supported_style(topic,fmt) or recommend(topic)[0]['id']
    if style.startswith('lemo:'):
        try:
            lemo_styles.adapter(style)
        except ValueError as exc:
            raise NeedsPreparation(str(exc)) from exc
    update('Writing script')
    script=draft(topic,fmt,style)
    write(project/'writing'/'script.json',script)
    write(project/'direction'/'style-config.json',{'visualStyle':{'primary':style,'styles':[style]}})
    if topic.casefold()==CELLS.casefold() and fmt=='short-form' and style in STYLES:
        scenes=[build_scene(i,beat,style,5) for i,beat in enumerate(BEATS)]
        for scene in scenes:
            scene['needsEditorialReview']=True
        write(project/'direction'/'storyboard.short.json',{'projectName':project.name,'format':fmt,'style':{},'scenes':scenes})
    update('Producing video')
    command=[sys.executable,'-u',str(SCRIPTS/'produce.py'),'--project',str(project),
             '--format',fmt,'--subtitle-mode',job['captions'],'--encoder','h264_nvenc']
    with (project/'dashboard.log').open('a',encoding='utf-8') as log, subprocess.Popen(
        command,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace',
        env={**os.environ,'PYTHONUNBUFFERED':'1','PYTHONIOENCODING':'utf-8'}
    ) as process:
        for line in process.stdout:
            log.write(line)
            log.flush()
            if line.startswith('OK seg-'):
                update(f"Narrating · {line.split()[1].replace('seg-','segment ')} recorded")
            elif line.strip().endswith(('timeline.short.json','timeline.long.json')):
                update('Rendering video')
            elif line.strip().startswith('"final"'):
                update('Checking export')
        returncode=process.wait()
    final=project/'output'/f'final-{fmt}.mp4'
    reports=sorted((project/'reports').glob(f'quality-report.{fmt}.production.*.json'))
    if final.is_file() and reports:
        checks=json.loads(reports[-1].read_text(encoding='utf-8'))['checks']
        hard_failure=any(check['status']=='fail' for check in checks)
        if not hard_failure:
            return ('done' if returncode==0 else 'review',
                    'Export completed.' if returncode==0 else 'Export completed; QA review is still open.')
    return 'failed','The production pipeline stopped or reported an export failure. Open the job log for details.'
