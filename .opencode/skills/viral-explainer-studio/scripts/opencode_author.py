"""Use the signed-in OpenCode V2 service for text authoring, without agent tools.

Model changes must not break the dashboard workflow: different models wrap
JSON differently (Markdown fences, a sentence before the object, trailing
notes), and the session's stored model shape varies by provider. This module
therefore normalizes the model value, falls back to OpenCode's current
default model when the session lookup or the explicit model is rejected, and
extracts the JSON object tolerantly with one correction retry.
"""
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
            return str(max(desktop, key=lambda path: path.stat().st_mtime))
    return shutil.which('opencode-cli') or shutil.which('opencode')


def parse_json_object(text):
    """Extract the first JSON object from model text, however it is wrapped."""
    if not isinstance(text, str) or not text.strip():
        raise ValueError('The model returned no text.')
    cleaned = re.sub(r'```(?:json)?', '', text).strip()
    try:
        reply = json.loads(cleaned)
        if isinstance(reply, dict):
            return reply
    except json.JSONDecodeError:
        pass
    # Scan for balanced {...} candidates, respecting strings and escapes,
    # so prose before or after the object does not break parsing.
    for start, char in enumerate(cleaned):
        if char != '{':
            continue
        depth = 0
        in_string = False
        escaped = False
        for end in range(start, len(cleaned)):
            current = cleaned[end]
            if in_string:
                if escaped:
                    escaped = False
                elif current == '\\':
                    escaped = True
                elif current == '"':
                    in_string = False
                continue
            if current == '"':
                in_string = True
            elif current == '{':
                depth += 1
            elif current == '}':
                depth -= 1
                if depth == 0:
                    try:
                        reply = json.loads(cleaned[start:end + 1])
                    except json.JSONDecodeError:
                        break
                    if isinstance(reply, dict):
                        return reply
                    break
    raise ValueError('The model did not return a usable JSON object.')


def normalize_model(model):
    """Return a model value the generate endpoint accepts, or None.

    Sessions store the selection in provider-specific shapes: a
    ``provider/model`` string, or an object with providerID/modelID (or id).
    Anything unrecognized returns None so the caller can omit the field and
    let OpenCode use its currently selected default model instead of failing.
    """
    if isinstance(model, str):
        return model.strip() or None
    if isinstance(model, dict):
        provider = model.get('providerID') or model.get('providerId') or model.get('provider')
        model_id = model.get('modelID') or model.get('modelId') or model.get('id') or model.get('name')
        if provider and model_id:
            return {'providerID': str(provider), 'modelID': str(model_id)}
        if isinstance(model_id, str) and '/' in model_id:
            return model_id
    return None


def session_model(cli, cwd, session_id):
    """Best-effort current session model; never blocks authoring."""
    try:
        current = api(cli, 'get', f'/api/session/{session_id}', cwd)
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return None
    data = current.get('data') if isinstance(current, dict) else None
    if not isinstance(data, dict):
        data = current if isinstance(current, dict) else {}
    return normalize_model(data.get('model'))


def api(cli, method, path, cwd, payload=None, timeout=12):
    command = [cli, 'api', method, path, '--header', f'x-opencode-directory:{cwd}']
    if payload is not None:
        command += ['--data', json.dumps(payload, ensure_ascii=True)]
    result = subprocess.run(command, cwd=cwd, stdin=subprocess.DEVNULL, capture_output=True,
                            encoding='utf-8', errors='replace', timeout=timeout)
    if result.returncode:
        status = re.search(r'HTTP \d{3}[^\r\n]*', result.stderr or '')
        detail = (result.stderr or '').strip().splitlines()
        message = status.group() if status else (
            detail[-1][:300] if detail else f'OpenCode command exited with code {result.returncode}.')
        raise OSError(message)
    stdout = (result.stdout or '').strip()
    try:
        return json.loads(stdout)
    except json.JSONDecodeError:
        # Some CLI builds print a log line before the JSON body.
        return parse_json_object(stdout)


def response_text(result):
    if not isinstance(result, dict):
        return None
    candidates = [result.get('text'), result.get('content')]
    data = result.get('data')
    if isinstance(data, dict):
        candidates += [data.get('text'), data.get('content')]
    for candidate in candidates:
        if isinstance(candidate, str) and candidate.strip():
            return candidate
        if isinstance(candidate, list):  # content parts from some providers
            joined = ''.join(
                part.get('text', '') for part in candidate
                if isinstance(part, dict) and isinstance(part.get('text'), str))
            if joined.strip():
                return joined
    return None


def request_json(prompt, system, cwd, session_id=None):
    cli = executable()
    if not cli:
        raise OSError('OpenCode V2 could not be found on this machine.')
    model = session_model(cli, cwd, session_id) if session_id else None
    base_prompt = (system + '\nReturn exactly one JSON object, without Markdown.\n' +
                   json.dumps(prompt, ensure_ascii=False))
    last_error = None
    correction = None
    # Up to three calls: the first try, one fallback to OpenCode's current
    # default model if the explicit model is rejected, and one correction
    # retry if the reply is not usable JSON.
    for _attempt in range(3):
        payload = {'prompt': base_prompt}
        if correction:
            payload['prompt'] += (
                '\nYour previous reply could not be used '
                f'({correction}). Reply with only the JSON object, no prose, '
                'no Markdown fences.')
        if model is not None:
            payload['model'] = model
        try:
            result = api(cli, 'post', '/api/experimental/generate/text', cwd,
                         payload, timeout=480)
        except subprocess.TimeoutExpired:
            raise ValueError('The AI model took too long to answer (over 8 minutes). '
                             'Check the model in OpenCode, then retry the job.')
        except OSError as exc:
            # A model the endpoint rejects (renamed, removed, or a shape it
            # does not accept after switching models) must not kill the job:
            # retry with OpenCode's current default model.
            if model is not None:
                model = None
                last_error = exc
                continue
            raise
        try:
            return parse_json_object(response_text(result))
        except ValueError as exc:
            if correction:
                raise ValueError(
                    f'OpenCode authoring failed after a correction retry: {exc}') from exc
            correction = exc
            last_error = exc
    raise ValueError(f'OpenCode authoring failed: {last_error}')
