"""Use the signed-in OpenCode V2 service for text authoring, without agent tools."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess


def executable():
    explicit = os.environ.get('VES_OPENCODE_EXECUTABLE')
    if explicit:
        return shutil.which(explicit)
    if os.name == 'nt' and os.environ.get('APPDATA'):
        # OpenCode Desktop ships V2 separately from older npm CLI installs.
        app = Path(os.environ['APPDATA'])
        desktop = list(app.glob('rune-opencode*/cli/*/opencode-cli.exe'))
        if desktop:
            return str(max(desktop,key=lambda path:path.stat().st_mtime))
    return shutil.which('opencode-cli') or shutil.which('opencode')


def api(cli, method, path, cwd, payload=None, timeout=12):
    command=[cli,'api',method,path,'--header',f'x-opencode-directory:{cwd}']
    if payload is not None:
        command+=['--data',json.dumps(payload,ensure_ascii=True)]
    result=subprocess.run(command,cwd=cwd,stdin=subprocess.DEVNULL,capture_output=True,
                          encoding='utf-8',errors='replace',timeout=timeout)
    if result.returncode:
        status=re.search(r'HTTP \d{3}[^\r\n]*',result.stderr)
        raise OSError(status.group() if status else f'OpenCode command exited with code {result.returncode}.')
    return json.loads(result.stdout)


def request_json(prompt, system, cwd, session_id=None):
    cli=executable()
    if not cli:
        raise OSError('OpenCode V2 could not be found on this machine.')
    payload={'prompt':system+'\nReturn exactly one JSON object, without Markdown.\n'+
                      json.dumps(prompt,ensure_ascii=False)}
    if session_id:
        current=api(cli,'get',f'/api/session/{session_id}',cwd)
        model=current['data'].get('model')
        if not model:
            raise OSError('The OpenCode session has no selected model.')
        payload['model']=model
    result=api(cli,'post','/api/experimental/generate/text',cwd,payload,timeout=480)
    text=result.get('text') or (result.get('data') or {}).get('text')
    if not isinstance(text,str):
        raise ValueError('OpenCode did not return authored text.')
    text=text.strip()
    if text.startswith('```'):
        text=re.sub(r'^```(?:json)?\s*|\s*```$', '', text)
    reply=json.loads(text)
    if not isinstance(reply,dict):
        raise ValueError('OpenCode did not return a JSON object.')
    return reply
