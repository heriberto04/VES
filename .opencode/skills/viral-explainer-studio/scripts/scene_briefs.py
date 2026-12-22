"""Structure and validate actionable scene briefs; meaning still needs review."""
import json
import urllib.request
import urllib.parse
import ipaddress
import time
import urllib.error

from opencode_author import is_transient, parse_json_object

BRIEF_FIELDS=('beat','setting','foreground','midground','background','action',
              'motion','portrait','landscape','continuity','assumptions')

def validate_brief(brief):
    if not isinstance(brief,dict):
        raise ValueError('visualBrief must be an authored object')
    missing=[name for name in BRIEF_FIELDS
             if not isinstance(brief.get(name),str) or not brief[name].strip()]
    if missing:
        raise ValueError('visualBrief needs nonempty fields: '+', '.join(missing))
    return brief

def make_prompt(script,scenes,index):
    scene=scenes[index]
    nearby=lambda i: ({'id':scenes[i].get('id'),'narration':scenes[i].get('narration')}
                      if 0<=i<len(scenes) else None)
    return {
      'task':'Write one actionable, subject-specific animated explainer shot brief. Return strict JSON only.',
      'rules':[
        'Read the complete script and adjacent beats before planning this beat.',
        'Use the narration as evidence; distinguish assumptions and do not invent factual details.',
        'Describe the actual depicted objects, setting, relationships and actions, not generic labels or decorative filler.',
        'Specify foreground, midground, background, visible motivated motion and how connected components move together.',
        'Provide portrait and landscape composition with protected headline/subtitle areas and safe motion bounds.',
        'If a requested depiction is not supported by the existing renderer, explicitly request new authored local vector layers; do not claim it exists.',
        'The returned description is a proposal requiring editorial and factual review, not executable artwork.'
      ],
      'requiredFields':list(BRIEF_FIELDS),
      'completeScript':{k:script[k] for k in ('title','format','narration','sections','sources','uncertainties') if k in script},
      'previousBeat':nearby(index-1),
      'currentScene':{k:scene[k] for k in ('id','narration','heading','title','purpose','visualDescription',
                                          'visualContext','visualBrief','visualElements','graphic') if k in scene},
      'nextBeat':nearby(index+1),
      'rendererCapabilities':'Local Canvas: editorial full-frame vector layers, water-cycle, seed-starting, flow and chart. Vector scenes require authored layers and grouped composite objects.'
    }

def request_brief(prompt,url,model,timeout=120):
    return validate_brief(request_local_json(
        prompt,url,model,system='You are a local explainer storyboard artist.',timeout=timeout))


def request_local_json(prompt,url,model,*,system,timeout=120,progress=None,sleep=time.sleep):
    parsed=urllib.parse.urlsplit(url)
    try:
        loopback=ipaddress.ip_address(parsed.hostname or '').is_loopback
    except ValueError:
        loopback=(parsed.hostname or '').lower()=='localhost'
    if parsed.scheme not in ('http','https') or not loopback or parsed.username or parsed.password:
        raise ValueError('Local LLM URL must use a loopback host')
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,req,fp,code,msg,headers,newurl): return None
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect)
    correction=None
    transient_tries=0
    # Different local models wrap JSON differently; parse tolerantly and give
    # the model one correction retry instead of failing the dashboard job.
    # Transient 5xx/connection failures retry with backoff first.
    for _attempt in range(5):
        user=json.dumps(prompt,ensure_ascii=False)
        if correction:
            user+=('\nYour previous reply could not be used ('+str(correction)+
                   '). Reply with only the JSON object, no prose, no Markdown fences.')
        body=json.dumps({'model':model,'temperature':.35,'messages':[
            {'role':'system','content':system+' Return a strict JSON object, without markdown.'},
            {'role':'user','content':user}]}).encode('utf8')
        req=urllib.request.Request(url,data=body,headers={'Content-Type':'application/json'})
        try:
            with opener.open(req,timeout=timeout) as response:
                data=json.loads(response.read().decode('utf8'))
        except (urllib.error.URLError,OSError) as exc:
            status=getattr(exc,'code',None)
            detail=f'HTTP {status} {getattr(exc,"reason","")}'.strip() if status else str(exc)
            if is_transient(detail) and transient_tries<2:
                delay=(5,15)[transient_tries]; transient_tries+=1
                if progress:
                    progress(f'Local AI model busy ({detail}); retrying in {delay} seconds')
                sleep(delay); continue
            raise ValueError(
                f'The local AI model at {url} (model {model}) is unavailable: {detail}. '
                'This is usually temporary overload or the local model server not '
                'running — start it, wait a minute, then press Retry job.') from exc
        try:
            content=data['choices'][0]['message']['content']
        except (KeyError,IndexError,TypeError) as exc:
            raise ValueError('Local model response had no message content') from exc
        if isinstance(content,list):  # content parts from some providers
            content=''.join(part.get('text','') for part in content
                            if isinstance(part,dict) and isinstance(part.get('text'),str))
        try:
            return parse_json_object(content)
        except ValueError as exc:
            if correction:
                raise ValueError('Local model did not return usable JSON after a correction retry') from exc
            correction=exc
