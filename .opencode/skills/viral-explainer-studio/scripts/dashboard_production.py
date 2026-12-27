"""Prepare dashboard jobs and run the normal local VES production pipeline.

Authoring belongs to the AI agent running the skill: it writes the script
and storyboard into the project folder (see agent_authoring.py), this module
validates those files, and narration/render/QA continue locally. There is
no authoring service or endpoint.
"""
from copy import deepcopy
import json
import os
from pathlib import Path
import subprocess
import sys

import lemo_styles
import story_structure
from publish_metadata import normalize_publish
from solar_showcase import BEATS, build_scene, write
from visual_styles import STYLES, recommend

SCRIPTS = Path(__file__).resolve().parent
PACKAGES = SCRIPTS.parent/'dashboard'/'ideas'
CLOUDS = 'Why Solar Panels Still Work on Cloudy Days'
CELLS = 'How Solar Panels Turn Sunlight Into Electricity'
ANGLE = 'Why Solar Panel Angle Matters'
GPS = 'Why the Location Dot on Your Phone Sometimes Freezes'
TREES = 'How Trees Grow'
SHADE = 'Why One Shadow Can Beat a Sky Full of Clouds'
PACKAGED_BRIEFS = {
    (TREES.casefold(), 'short-form'): ('lemo:watercolor', 'trees-short-form.json'),
    ('explain how trees grow', 'short-form'): ('lemo:watercolor', 'trees-short-form.json'),
    (SHADE.casefold(), 'long-form'): ('lemo:urban-sketch', 'shade-long-form.json'),
    ('find the most viral idea for a long explainer video for youtube', 'long-form'):
        ('lemo:urban-sketch', 'shade-long-form.json'),
}
IDEAS = [
    {'topic':CLOUDS,'style':'lemo:urban-sketch','formats':['short-form','long-form']},
    {'topic':CELLS,'style':'detailed-3d-inspired','formats':['short-form']},
    {'topic':GPS,'style':'cinematic-documentary','formats':['short-form']},
    {'topic':ANGLE,'style':'lemo:dataviz','formats':['short-form']},
    {'topic':TREES,'style':'lemo:watercolor','formats':['short-form']},
    {'topic':SHADE,'style':'lemo:urban-sketch','formats':['long-form']},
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


class WaitingForAgent(NeedsPreparation):
    """Job is parked until the AI agent authors/fixes script + storyboard."""


def supported_style(topic, format):
    packaged = PACKAGED_BRIEFS.get((topic.casefold(), format))
    if packaged:
        return packaged[0]
    return next((idea['style'] for idea in IDEAS if idea['topic'].casefold()==topic.casefold()
                 and format in idea['formats']), None)


def production_style(topic, fmt, style):
    if style != 'auto':
        return style
    # Film-only: Auto always resolves to a Film-verified Lemo style,
    # never a legacy built-in adapter style.
    for candidate in (supported_style(topic, fmt),
                      recommend(topic)[0]['id']):
        if candidate and candidate.startswith('lemo:'):
            return candidate
    return 'lemo:crayon-world'


def prepared_script(topic, fmt, style):
    packaged = PACKAGED_BRIEFS.get((topic.casefold(), fmt))
    if packaged and packaged[0] == style:
        return lemo_styles.read_json(PACKAGES/packaged[1])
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
            'estimatedDurationSec':len(narration.split())/2.4}


def retention_notes(result, narration):
    """Check that editorial excerpts point to actual narration in story order."""
    notes=result.get('retention')
    keys=('promise','hook','firstValue','payoff')
    if not isinstance(notes,dict) or any(not isinstance(notes.get(key),str) or not notes[key].strip()
                                        for key in keys):
        raise NeedsPreparation('The authored script did not identify its viewer promise, hook, early value and payoff.')
    notes={key:' '.join(notes[key].split()) for key in keys}
    if not narration.startswith(notes['hook']+' '):
        raise NeedsPreparation('The hook must quote the opening of the authored narration.')
    positions=[]
    cursor=len(notes['hook'])
    for key in ('firstValue','payoff'):
        start=narration.find(notes[key],cursor)
        if start<0:
            raise NeedsPreparation('The first useful beat and payoff must quote the authored narration in order.')
        positions.append(len(narration[:start].split())+1)
        cursor=start+len(notes[key])
    notes.update(firstValueWord=positions[0],payoffWord=positions[1])
    return notes


def authored_style_storyboard(script, project, fmt, selection, prepared=False):
    """Validate agent-authored styleScene direction and build the storyboard.

    The agent embeds one styleScene per script section (or writes a
    storyboard file instead); nothing is generated here. Semantic
    components are enforced per beat: parts named in the narration must
    be drawn and labelled in styleScene.components[] (prepared packages
    are exempt from that demand so they keep validating unchanged).
    """
    from agent_authoring import style_authoring_spec
    from lemo_direction import chart_model, validate_brick_assembly, validate_model
    from lemo_media import scene_artwork, scene_media
    from produce import validate_documents
    from storyboard_from_script import build, chunks

    script=deepcopy(script)
    section_key='scenes' if script.get('scenes') else 'sections'
    original_units=script.get(section_key)
    units=original_units
    if (not isinstance(units,list) or not units or any(
        not isinstance(unit,dict) or any(not isinstance(unit.get(key),str) or not unit[key].strip()
                                         for key in ('id','heading','narration')) for unit in units
    ) or len({unit['id'] for unit in units})!=len(units)):
        raise NeedsPreparation('Scene direction requires ordered script beats with unique IDs, headings and narration.')
    style=selection['primary']
    label=lemo_styles.get(style)['label']
    def needs_direction(unit):
        if 'styleScene' in unit:
            return False
        if style=='lemo:urban-sketch' and unit.get('sketch'):
            return False
        if style=='lemo:dataviz' and all(key in unit for key in ('from','through')):
            return False
        return True

    _seconds=story_structure.resolve_duration(None,fmt,script)
    word_limit=23 if _seconds and _seconds<=90 else 30
    units=[]
    used_ids={unit['id'] for unit in original_units}
    for unit in original_units:
        parts=list(chunks(unit['narration'],word_limit)) if needs_direction(unit) else [unit['narration']]
        if len(parts)>1 and len(parts[-1].split())<6:
            tail=parts.pop()
            parts[-1]+=' '+tail
        if len(parts)==1:
            units.append(unit)
            continue
        for index,text in enumerate(parts,1):
            key=f"{unit['id']}-shot-{index}"
            while key in used_ids:
                key+='-split'
            used_ids.add(key)
            units.append({**unit,'id':key,'narration':text})
    script[section_key]=units
    missing=[unit for unit in units if needs_direction(unit)]
    if missing:
        ids=', '.join(unit['id'] for unit in missing[:12])
        more=f' and {len(missing)-12} more' if len(missing)>12 else ''
        raise NeedsPreparation(
            f'{label} scenes are not authored yet for beats: {ids}{more}. '
            'Add a "styleScene" object to each of those script sections '
            '(see authoring/AUTHORING.md) or write the storyboard file, then resume.')
    spec=style_authoring_spec(style,fmt,script,project)
    context=spec['context']
    from lemo_contracts import (SEMANTIC_COMPONENT_EXEMPT_STYLES,
                                apply_motion_cues,
                                validate_semantic_components)
    plans={unit['id']:unit['styleScene'] for unit in units if 'styleScene' in unit}
    narration_by_id={unit['id']:unit['narration'] for unit in units}
    components_by_id={}
    pauses_by_id={}
    semantic_warnings=[]
    planned=[]
    for beat_id,plan in plans.items():
        if not isinstance(plan,dict) or not all(
                isinstance(plan.get(key),str) and plan[key].strip()
                for key in ('setting','subject','action','background')):
            raise NeedsPreparation(
                f'Beat {beat_id}: styleScene needs setting, subject, action and background.')
        model=plan.get('model')
        if not isinstance(model,dict):
            raise NeedsPreparation(f'Beat {beat_id}: styleScene needs a model object.')
        try:
            components,warnings=validate_semantic_components(
                plan.get('components'),narration=narration_by_id[beat_id],
                model=model,required=not prepared
                and style not in SEMANTIC_COMPONENT_EXEMPT_STYLES,
                style=style)
        except ValueError as exc:
            raise NeedsPreparation(f'Beat {beat_id}: {exc}') from exc
        if components is not None:
            plan['components']=components
            components_by_id[beat_id]=components
        semantic_warnings.extend(
            f'Beat {beat_id}: {warning}' for warning in warnings)
        # Continuous motion: normalize authored cueAt, derive missing
        # cues from the narration word that names each part/element,
        # and bounce front-loaded cues (all in the first 20%) back
        # with the exact fix. Prepared packages derive cues too but
        # are never bounced for concentration.
        try:
            pause,motion_warnings=apply_motion_cues(
                components,model,narration_by_id[beat_id],
                dramatic_pause=plan.get('dramaticPause'),
                enforce=not prepared)
        except ValueError as exc:
            raise NeedsPreparation(f'Beat {beat_id}: {exc}') from exc
        if pause is not None:
            plan['dramaticPause']=pause
            pauses_by_id[beat_id]=pause
        semantic_warnings.extend(
            f'Beat {beat_id}: {warning}' for warning in motion_warnings)
        if style=='lemo:pictogram-motion':
            model={**model,'index':context['cardNumbers'][beat_id],'total':context['totalCards']}
            plan['model']=model
        if style=='lemo:dataviz':
            try:
                model=chart_model(script['chart'],{'from':model['from'],'through':model['through']})
            except (KeyError,TypeError,ValueError) as exc:
                raise NeedsPreparation(f'Beat {beat_id}: invalid dataviz range: {exc}') from exc
        model={**model,'style':style}
        try:
            validate_model(style,model)
            if style=='lemo:brick-toy':
                validate_brick_assembly(model['pieces'])
        except (KeyError,TypeError,ValueError) as exc:
            raise NeedsPreparation(f'Beat {beat_id}: {label} scene model is invalid: {exc}') from exc
        planned.append({'lemo':model})
    try:
        scene_media(project,planned)
        scene_artwork(project,planned)
    except (KeyError,TypeError,ValueError,OSError) as exc:
        raise NeedsPreparation(f'{label} scene assets are invalid: {exc}') from exc
    # Deliberately authored scenes stay intact; unplanned narration was split above.
    import dialogue as dialogue_mod
    character_identity=None
    if dialogue_mod.is_dialogue(script):
        try:
            character_identity=dialogue_mod.validate_character_presence(
                script,units)
        except ValueError as exc:
            raise NeedsPreparation(str(exc)) from exc
    storyboard=build(script,project.name,fmt,max(len(unit['narration'].split()) for unit in units),selection)
    # Style-fidelity bounce for agent-authored scenes (prepared
    # packages exempt, same as semantic components above).
    validate_documents(script,storyboard,fmt,
                       style=None if prepared else selection.get('primary'))
    if character_identity is not None:
        storyboard['characterIdentity']=character_identity
        presence={row['beatId']:row for row in character_identity['scenes']}
        for scene in storyboard['scenes']:
            row=presence.get(scene.get('sectionId'))
            if row:
                scene['charactersPresent']=row['charactersPresent']
                scene['speakingCharacter']=row['speakingCharacter']
    # Carry the validated components into the storyboard so the renderer
    # draws and labels the real parts. Scene-level only: the lemo model
    # validator rejects unknown model fields at render time.
    for scene in storyboard['scenes']:
        components=components_by_id.get(scene.get('sectionId'))
        if components is not None:
            scene['components']=deepcopy(components)
        pause=pauses_by_id.get(scene.get('sectionId'))
        if pause is not None:
            scene['dramaticPause']=deepcopy(pause)
    if semantic_warnings:
        storyboard['semanticWarnings']=semantic_warnings
    scene_media(project,storyboard['scenes'])
    scene_artwork(project,storyboard['scenes'])
    return storyboard


def validate_storyboard_components(storyboard, prepared=False, script=None):
    """Semantic-components + motion-cue check for a storyboard file.

    Same contracts as styleScene.components[]/cueAt, read from
    scene.components (or a nested styleScene) and scene.lemo.elements.
    Prepared packages are exempt from the named-part demand and from
    the front-loaded-cue bounce; malformed entries still fail.
    """
    from lemo_contracts import (SEMANTIC_COMPONENT_EXEMPT_STYLES,
                                apply_motion_cues,
                                validate_semantic_components)
    warnings=[]
    scenes=storyboard.get('scenes') if isinstance(storyboard,dict) else None
    if not isinstance(scenes,list):
        return warnings
    for scene in scenes:
        if not isinstance(scene,dict):
            continue
        components=scene.get('components')
        if components is None and isinstance(scene.get('styleScene'),dict):
            components=scene['styleScene'].get('components')
        try:
            normalized,scene_warnings=validate_semantic_components(
                components,narration=scene.get('narration') or '',
                model=scene.get('lemo'),required=not prepared
                and (scene.get('lemo') or {}).get('style')
                not in SEMANTIC_COMPONENT_EXEMPT_STYLES,
                style=(scene.get('lemo') or {}).get('style'))
        except ValueError as exc:
            raise NeedsPreparation(
                f"Scene {scene.get('id')}: {exc}") from exc
        if normalized is not None:
            scene['components']=normalized
        warnings.extend(
            f"Scene {scene.get('id')}: {warning}"
            for warning in scene_warnings)
        style_scene=scene.get('styleScene') if isinstance(
            scene.get('styleScene'),dict) else {}
        try:
            pause,motion_warnings=apply_motion_cues(
                normalized,scene.get('lemo'),
                scene.get('narration') or '',
                dramatic_pause=scene.get('dramaticPause',
                                         style_scene.get('dramaticPause')),
                enforce=not prepared)
        except ValueError as exc:
            raise NeedsPreparation(
                f"Scene {scene.get('id')}: {exc}") from exc
        if pause is not None:
            scene['dramaticPause']=pause
        warnings.extend(
            f"Scene {scene.get('id')}: {warning}"
            for warning in motion_warnings)
    if script is not None:
        import camera_direction
        style = ((storyboard.get('scenes') or [{}])[0].get('lemo') or {}).get('style') or script.get('style') or ''
        try:
            storyboard['camera']=camera_direction.validate_camera_direction(
                style, storyboard.get('scenes') or [], script)
        except ValueError as exc:
            raise NeedsPreparation(str(exc)) from exc
        import dialogue as dialogue_mod
        if dialogue_mod.is_dialogue(script):
            # Presence alone does not prove coverage: a storyboard that
            # omits (or merges away) the beat where the third character
            # speaks would pass while their voice plays over a scene
            # they are not drawn in. Every script beat needs at least
            # one scene, in beat order (split shots may repeat a beat).
            units=script.get('sections') or script.get('scenes') or []
            beat_ids=[unit.get('id') for unit in units
                      if isinstance(unit,dict)]
            covered=[]
            for scene in storyboard.get('scenes') or []:
                if not isinstance(scene,dict):
                    continue
                beat=(scene.get('beatId') or scene.get('sectionId')
                      or scene.get('id'))
                if beat not in covered:
                    covered.append(beat)
            if covered!=beat_ids:
                missing=[beat for beat in beat_ids if beat not in covered]
                raise NeedsPreparation(
                    'Storyboard scenes must cover every script beat in '
                    f'order; missing beat(s): {missing or "none"} '
                    f'(scene beats: {covered}, script beats: {beat_ids}). '
                    'Add a scene with that sectionId declaring '
                    'charactersPresent/speakingCharacter so every '
                    'speaking character is drawn in their own scene.')
            try:
                storyboard['characterIdentity']=(
                    dialogue_mod.validate_character_presence(
                        script, storyboard.get('scenes') or []))
            except ValueError as exc:
                raise NeedsPreparation(str(exc)) from exc
    if warnings:
        storyboard['semanticWarnings']=warnings
    return warnings


def needs_authoring(topic, fmt, style, project):
    """True when no prepared package covers this job and no script exists yet."""
    if (Path(project)/'writing'/'script.json').is_file():
        return False
    return prepared_script(topic, fmt, style) is None


def validate_authored_job(project, job):
    """Validate agent-authored script/storyboard; return (script, storyboard).

    Prepared-topic packages are materialized as the script. Anything missing
    or invalid raises NeedsPreparation with the exact fix, so the job can
    bounce back to the agent instead of crashing the queue.
    """
    project=Path(project)
    topic,fmt=job['topic'],job['format']
    style=production_style(topic,fmt,job['style'])
    script_path=project/'writing'/'script.json'
    prepared=prepared_script(topic,fmt,style)
    if not script_path.is_file():
        if prepared is None:
            raise NeedsPreparation(
                'No script yet: the AI agent must author writing/script.json '
                'and the storyboard (see authoring/AUTHORING.md), then resume.')
        prepared['publish']=normalize_publish(prepared.get('publish'),topic,prepared)
        lemo_styles.store(script_path,json.dumps(prepared,ensure_ascii=False,indent=2).encode('utf-8'))
    try:
        script=lemo_styles.read_json(script_path)
    except (ValueError,OSError) as exc:
        raise NeedsPreparation(f'writing/script.json is not readable JSON: {exc}') from exc
    if not isinstance(script,dict):
        raise NeedsPreparation('writing/script.json must contain a JSON object.')
    # Duration scales everything: 10 s to 30 min in either
    # orientation. Job duration wins, then the script's own, then the
    # legacy format default (short-form 45 s, long-form 7 min).
    try:
        duration_seconds=story_structure.resolve_duration(None,fmt,job,script)
    except ValueError as exc:
        raise NeedsPreparation(str(exc))
    plan=story_structure.duration_plan(duration_seconds, (job or {}).get('language') or script.get('language') or 'en')
    units=script.get('sections') or script.get('scenes')
    max_beats=max(80,plan['beatRange'][1])
    if not isinstance(units,list) or not 1<=len(units)<=max_beats:
        raise NeedsPreparation(
            f'The script needs a "sections" list of '
            f"{plan['beatRange'][0]}-{plan['beatRange'][1]} beats "
            f'for a {duration_seconds}s video (about '
            f"{plan['targetBeats']}, one per ~9s).")
    for index,unit in enumerate(units,1):
        if not isinstance(unit,dict) or any(
                not isinstance(unit.get(key),str) or not unit[key].strip()
                for key in ('id','heading','narration')):
            raise NeedsPreparation(
                f'Script beat {index} needs nonempty id, heading and narration.')
    if len({unit['id'] for unit in units})!=len(units):
        raise NeedsPreparation('Script beat IDs must be unique.')
    import dialogue as dialogue_mod
    try:
        characters, dialogue_lines = dialogue_mod.validate_dialogue(script)
    except ValueError as exc:
        raise NeedsPreparation(str(exc)) from exc
    if dialogue_mod.is_dialogue(script):
        script['characters']=characters
        narration=' '.join(line['text'] for line in dialogue_lines)
    else:
        narration=' '.join(' '.join(unit['narration'].split()) for unit in units)
    if script.get('narration') and ' '.join(str(script['narration']).split())!=narration:
        raise NeedsPreparation('Top-level "narration" must equal the section narration joined in order.')
    script['narration']=narration
    script.setdefault('title',topic)
    script.setdefault('format',fmt)
    job_language=str(job.get('language') or '').lower()
    script.setdefault('language',
                      'Spanish' if job_language in ('es','español','spanish')
                      else 'English')
    if job_language in ('es','en'):
        script['languageCode']=job_language
    script['durationSeconds']=duration_seconds
    script['orientation']=job.get('orientation') or (
        'vertical' if fmt=='short-form' else 'horizontal')
    script.setdefault('sources',[])
    script['estimatedDurationSec']=len(narration.split())/2.4
    words=len(narration.split())
    # Authored word/beat counts scale with durationSeconds and match
    # the authoring brief: words = duration x 2.4 (+/-15%), beats
    # about one per 9 s. A 10 s script (~24 words, 1 beat) and a
    # 30-minute plan (~4320 words, ~200 beats) are both valid; there
    # is no fixed long-form word range or 5-minute floor.
    lo,hi=plan['wordRange']
    if prepared is None and not lo<=words<=hi:
        delta=(f'add at least {lo-words} more words' if words<lo
               else f'cut at least {words-hi} words')
        raise NeedsPreparation(
            f'The authored script is {words} words; a '
            f'{duration_seconds}s video requires {lo}-{hi} words '
            f"(about {plan['targetWords']} at 2.4 words/second), so "
            f'{delta} in writing/script.json of THIS job/project '
            'and resume the same job. Never create a -v2, a copy of the '
            'project, or a new job to fix length.')
    beats_lo,beats_hi=plan['beatRange']
    if prepared is None and not beats_lo<=len(units)<=beats_hi:
        raise NeedsPreparation(
            f'The authored script has {len(units)} beats; a '
            f'{duration_seconds}s video requires {beats_lo}-{beats_hi} '
            f"beats (about {plan['targetBeats']}, one per ~9s), so "
            'split or merge sections in writing/script.json of THIS '
            'job/project and resume the same job. Never create a -v2, '
            'a copy of the project, or a new job to fix length.')
    if prepared is None or script.get('retention'):
        script['retention']=retention_notes(script,narration)
        script['hook']=script['retention']['hook']
    # SEO publish block rides the authoring step; missing/malformed falls
    # back to a deterministic title instead of failing the job.
    script['publish']=normalize_publish(script.get('publish'),topic,script)
    if style=='lemo:dataviz':
        from lemo_direction import chart_model
        chart=script.get('chart')
        if chart is None:
            try:
                chart=lemo_styles.read_json(project/'research'/'chart.json')
            except (ValueError,OSError) as exc:
                raise NeedsPreparation(
                    'Data Storytelling needs a sourced dataset in research/chart.json '
                    f'(or script "chart"): {exc}') from exc
        try:
            chart_model(chart,{})
        except (ValueError,TypeError,AttributeError,KeyError) as exc:
            raise NeedsPreparation(f'research/chart.json is not a valid sourced series: {exc}') from exc
        script['chart']=chart
    from lemo_media import ART_STYLES, MEDIA_STYLES, load_media
    if style in MEDIA_STYLES|ART_STYLES:
        try:
            plan = project / 'authoring' / 'image-plan.json'
            if style in ART_STYLES and plan.is_file():
                from comfy_artwork import prepare
                prepare(project, json.loads(plan.read_text(encoding='utf-8-sig')))
            load_media(project,artwork=style in ART_STYLES)
        except (ValueError,OSError,subprocess.TimeoutExpired) as exc:
            raise NeedsPreparation(str(exc)) from exc
    # Story-structure warnings are advice, never blockers: persist them on
    # the script, in authoring/story-warnings.json, and in the brief so the
    # authoring agent can fix real weaknesses in this same project.
    script['storyWarnings']=story_structure.script_warnings(
        script,fmt,duration_seconds=duration_seconds)
    # Persist normalized script (publish block, joined narration) for produce.
    lemo_styles.store(script_path,json.dumps(script,ensure_ascii=False,indent=2).encode('utf-8'))
    try:
        warnings_path=project/'authoring'/'story-warnings.json'
        warnings_path.parent.mkdir(parents=True,exist_ok=True)
        warnings_path.write_text(json.dumps(
            {'warnings':script['storyWarnings']},ensure_ascii=False,indent=2),
            encoding='utf-8')
        if all(job.get(key) for key in ('id','topic','format','captions')):
            from agent_authoring import write_brief
            write_brief(project,{**job,'style':style},
                        warnings=script['storyWarnings'])
    except Exception:
        pass  # warnings must never break validation or production
    if job.get('mode')=='film':
        # Film mode: bespoke scene code instead of a storyboard. Validation
        # renders style frames + contact sheet and bounces exact errors.
        import film_mode
        try:
            # Spec orientation/durationSeconds win; legacy fmt maps
            # short-form->vertical, long-form->horizontal.
            orientation=film_mode.job_orientation(job)
            duration=film_mode.job_duration_seconds(job)
            film_mode.check_job('film',style,fmt,orientation=orientation,
                                duration_seconds=duration)
            validation=film_mode.validate_scenes(
                project,script,style,orientation=orientation,
                duration_seconds=duration)
        except film_mode.FilmModeError as exc:
            raise NeedsPreparation(str(exc)) from exc
        return script,{'film':validation}
    tag='short' if fmt=='short-form' else 'long'
    storyboard_path=project/'direction'/f'storyboard.{tag}.json'
    if not storyboard_path.is_file() and (project/'direction'/'storyboard.json').is_file():
        storyboard_path=project/'direction'/'storyboard.json'
    storyboard=None
    if storyboard_path.is_file():
        from lemo_media import scene_artwork, scene_media
        from produce import validate_documents
        try:
            storyboard=lemo_styles.read_json(storyboard_path)
            validate_documents(script,storyboard,fmt,
                               style=None if prepared is not None else style)
            validate_storyboard_components(
                storyboard,prepared=prepared is not None,script=script)
            scene_media(project,storyboard['scenes'])
            scene_artwork(project,storyboard['scenes'])
        except (NeedsPreparation,) :
            raise
        except (ValueError,TypeError,KeyError,OSError,AttributeError) as exc:
            raise NeedsPreparation(f'{storyboard_path.name} is invalid: {exc}') from exc
    elif style in lemo_styles.SCENE_AUTHORING_STYLES:
        storyboard=authored_style_storyboard(
            script,project,fmt,{'primary':style,'styles':[style]},
            prepared=prepared is not None)
    elif style in STYLES and prepared is None:
        missing=[unit['id'] for unit in units if 'artwork' not in unit or 'visualBrief' not in unit]
        if missing:
            raise NeedsPreparation(
                'Built-in style scenes are not authored yet for beats: '
                +', '.join(missing[:12])
                +'. Add "artwork" (vector-v1) and "visualBrief" to each section '
                '(see authoring/AUTHORING.md), then resume.')
        from produce import validate_documents
        from storyboard_from_script import build
        try:
            storyboard=build(script,project.name,fmt,45,{'primary':style,'styles':[style]})
            validate_documents(script,storyboard,fmt,
                               style=None if prepared is not None else style)
        except (ValueError,TypeError,KeyError) as exc:
            raise NeedsPreparation(f'Authored vector scenes are invalid: {exc}') from exc
        # Built-in vector scenes get the same presence gate as the
        # styleScene/storyboard paths: without it a dialogue script
        # renders with no charactersPresent at all, so a speaking
        # character can be missing from their scene unchecked.
        if dialogue_mod.is_dialogue(script):
            try:
                character_identity=dialogue_mod.validate_character_presence(
                    script,units)
            except ValueError as exc:
                raise NeedsPreparation(str(exc)) from exc
            storyboard['characterIdentity']=character_identity
            presence={row['beatId']:row
                      for row in character_identity['scenes']}
            for scene in storyboard['scenes']:
                row=presence.get(scene.get('sectionId'))
                if row:
                    scene['charactersPresent']=row['charactersPresent']
                    scene['speakingCharacter']=row['speakingCharacter']
    # Semantic warnings (generic central symbol, highlight misuse) ride
    # the story-warnings channel: advice the agent sees on validate,
    # never a blocker by themselves.
    if isinstance(storyboard,dict) and storyboard.get('semanticWarnings'):
        merged=list(script.get('storyWarnings') or [])
        for warning in storyboard['semanticWarnings']:
            if warning not in merged:
                merged.append(warning)
        script['storyWarnings']=merged
        try:
            lemo_styles.store(
                script_path,
                json.dumps(script,ensure_ascii=False,indent=2).encode('utf-8'))
            warnings_path=project/'authoring'/'story-warnings.json'
            warnings_path.parent.mkdir(parents=True,exist_ok=True)
            warnings_path.write_text(json.dumps(
                {'warnings':merged},ensure_ascii=False,indent=2),
                encoding='utf-8')
            if all(job.get(key) for key in ('id','topic','format','captions')):
                from agent_authoring import write_brief
                write_brief(project,{**job,'style':style},warnings=merged)
        except Exception:
            pass  # warnings must never break validation or production
    return script,storyboard



def voice_preflight(project):
    """Friendly blocker when local VoiceStudio or the narrator profile is missing."""
    if (project/'production'/'narration'/'narration-master.wav').is_file():
        return
    import urllib.request
    from local_settings import project_language, voice_name, voice_name_es, voice_url
    from voice_casting import normalize_language
    try:
        language = project_language(project)
        base = voice_url()
        name = voice_name_es() if language == 'es' else voice_name()
    except ValueError as exc:
        raise NeedsPreparation(f'Narration settings need fixing: {exc}')
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(base+'/health', timeout=5) as response:
            health = json.loads(response.read().decode('utf-8'))
        if health.get('status') != 'ok':
            raise ValueError('health check not ok')
        with opener.open(base+'/profiles', timeout=5) as response:
            profiles = json.loads(response.read().decode('utf-8'))
    except Exception:
        raise NeedsPreparation(
            f'VoiceStudio is not reachable at {base}. Start VoiceStudio, then retry this job. '
            'Narration runs locally; nothing was uploaded.')
    if not isinstance(profiles, list) or not any(
            isinstance(p, dict) and (not name or p.get('name') == name)
            and normalize_language(p.get('language')) == language for p in profiles):
        raise NeedsPreparation(
            f'VoiceStudio has no matching {language} narrator profile ({name or "automatic"}). '
            'Check the installed profiles and VES_VOICE_NAME or VES_VOICE_NAME_ES.')


def run_job(job, update, project):
    topic,fmt,style=job['topic'],job['format'],job['style']
    style=production_style(topic,fmt,style)
    evidence=job.get('trend_evidence')
    if evidence:
        ledger=project/'research'/'trend-signal.json'
        if not ledger.is_file():
            write(ledger,evidence)
    selection_path=project/'direction'/'style-config.json'
    if not selection_path.is_file():
        write(selection_path,{'visualStyle':{'primary':style,'styles':[style]}})
    log_path=project/'dashboard.log'
    from lemo_media import ART_STYLES
    if style.startswith('lemo:') and style not in ART_STYLES:
        try:
            lemo_styles.adapter(style)
        except ValueError as exc:
            # Never fetch upstream content during a job: only the AI model
            # is external. A missing adapter blocks with instructions.
            with log_path.open('a',encoding='utf-8') as log:
                log.write(str(exc)+'\n')
            raise NeedsPreparation(str(exc)) from exc
    # Authoring is the agent's job: park until script + storyboard exist and
    # validate. The brief on disk tells the agent exactly what to write.
    from agent_authoring import WAITING_STAGE, write_brief
    if job.get('mode')=='film' and not (project/'scenes'/'film.js').is_file():
        write_brief(project,{**job,'style':style})
        raise WaitingForAgent('Waiting for AI agent to author film-mode '
                              'treatment, script and scene code. Paste the '
                              'instruction on the job card to your AI agent.')
    if needs_authoring(topic,fmt,style,project):
        write_brief(project,{**job,'style':style})
        raise WaitingForAgent(WAITING_STAGE+'. Paste the instruction on the job card '
                              'to your AI agent, or author it from authoring/AUTHORING.md.')
    update('Validating authored script and storyboard')
    try:
        script,storyboard=validate_authored_job(project,job)
    except NeedsPreparation as exc:
        write_brief(project,{**job,'style':style},errors=[str(exc)])
        with log_path.open('a',encoding='utf-8') as log:
            log.write(str(exc)+'\n')
        raise WaitingForAgent(f'Authored files need fixes: {exc}') from exc
    if job.get('mode')=='film':
        from publish_metadata import ensure_publish
        ensure_publish(project,topic,fmt)
        import film_mode
        try:
            return film_mode.produce_film(project,{**job,'style':style},script,update)
        except NeedsPreparation:
            raise
        except film_mode.FilmModeError as exc:
            raise WaitingForAgent(f'Film scene code needs fixes: {exc}') from exc
    tag='short' if fmt=='short-form' else 'long'
    storyboard_path=project/'direction'/f'storyboard.{tag}.json'
    if storyboard is not None and not storyboard_path.exists() and not (project/'direction'/'storyboard.json').exists():
        lemo_styles.store(storyboard_path,json.dumps(storyboard,ensure_ascii=False,indent=2).encode('utf-8'))
    if topic.casefold()==CELLS.casefold() and fmt=='short-form' and style in STYLES and not storyboard_path.exists():
        scenes=[build_scene(i,beat,style,5) for i,beat in enumerate(BEATS)]
        for scene in scenes:
            scene['needsEditorialReview']=True
        write(storyboard_path,{'projectName':project.name,'format':fmt,'style':{},'scenes':scenes})
    # SEO publish title/description/tags, visible on the job card while the
    # video renders; after the export the single MP4 is renamed to the slug.
    from publish_metadata import ensure_publish
    ensure_publish(project,topic,fmt)
    update('Checking narration settings')
    voice_preflight(project)
    command=[sys.executable,'-u',str(SCRIPTS/'produce.py'),'--project',str(project),
             '--format',fmt,'--subtitle-mode',job['captions'],'--encoder','auto',
             '--caption-font',job.get('caption_font') or 'auto',
             '--music-bed',job.get('music_bed') or 'auto',
             '--music-volume',str(job['music_volume'] if job.get('music_volume') is not None else 1),
             '--sfx-volume',str(job['sfx_volume'] if job.get('sfx_volume') is not None else 1),
             '--style',style,'--topic',topic]
    _duration=story_structure.resolve_duration(None,fmt,job)
    if _duration:
        command+=['--duration-seconds',str(_duration)]
    if job.get('orientation') in ('vertical','horizontal'):
        command+=['--orientation',job['orientation']]
    if str(job.get('language') or '').lower() in ('es','en'):
        command+=['--language',str(job['language']).lower()]
    with log_path.open('a',encoding='utf-8') as log, subprocess.Popen(
        command,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace',
        env={**os.environ,'PYTHONUNBUFFERED':'1','PYTHONIOENCODING':'utf-8','VES_DASHBOARD_PROGRESS':'1'}
    ) as process:
        for line in process.stdout:
            log.write(line)
            log.flush()
            if line.startswith('OK seg-') and len(line.split())>1:
                update(f"Narrating: {line.split()[1].replace('seg-','segment ')} recorded")
            elif line.strip().endswith(('timeline.short.json','timeline.long.json')):
                update('Rendering video')
            elif line.startswith('VES_TURBO_PROGRESS '):
                try:
                    pr=json.loads(line.split(' ',1)[1])
                    eta=f", ETA {pr['eta_sec']:.0f}s" if pr.get('eta_sec') else ''
                    update(f"Rendering video: chunks {pr['done']}/{pr['total']} ({pr['percent']:.0f}%, {pr.get('workers','?')} workers{eta})")
                except Exception:
                    pass
            elif line.startswith('VES_RENDER_SCENE ') and len(line.split())>1:
                update(f"Rendering video: scene {line.split()[1]}")
            elif line.startswith('VES_QUALITY_CHECK'):
                update('Checking export')
        returncode=process.wait()
    from publish_metadata import final_video_path
    final=final_video_path(project,fmt)
    if final.is_file():
        ensure_publish(project,topic,fmt)  # rename the one MP4 to its SEO slug
        final=final_video_path(project,fmt)
    reports=sorted((project/'reports').glob(f'quality-report.{fmt}.production.*.json'))
    if final.is_file() and reports:
        try:
            checks=json.loads(reports[-1].read_text(encoding='utf-8')).get('checks',[])
        except (ValueError,OSError):
            checks=[{'status':'fail'}]
        if not any(isinstance(check,dict) and check.get('status')=='fail' for check in checks):
            # Use a fresh evidence directory so retrying never replaces an earlier review.
            review=reports[-1].with_name(reports[-1].stem+'-evidence')
            review.mkdir(exist_ok=True)
            review_steps=[
                ('Sampling encoded scenes','visual_review.py','--project',project,'--format',fmt,
                 '--out',review/'visual'),
                ('Sampling transitions','inspect_transitions.py','--project',project,'--format',fmt,
                 '--output',review/'transitions'),
                ('Verifying exported narration','verify_narration_export.py','--video',final,
                 '--master',project/'production'/'narration'/'narration-master.wav',
                 '--output',review/'narration.json'),
                ('Playing back the export','playback_check.py','--video',final,'--continuous',
                 '--output',review/'playback.json'),
            ]
            incomplete=returncode!=0
            with log_path.open('a',encoding='utf8') as log:
                for stage, script_name, *arguments in review_steps:
                    update(stage)
                    result=subprocess.run([sys.executable,str(SCRIPTS/script_name),*map(str,arguments)],
                                          stdout=log,stderr=subprocess.STDOUT)
                    incomplete |= result.returncode!=0
            if incomplete:
                return 'review','Export completed; some QA checks need attention. See the job log.'
            return 'review','Export completed; automated checks ran. Editorial and listening review are open.'
    return 'failed','The production pipeline stopped or reported an export failure. Open the job log for details.'
