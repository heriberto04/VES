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
import time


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
        stderr = (result.stderr or '').strip()
        status = re.search(r'HTTP \d{3}[^\r\n]*', stderr)
        if status:
            # Keep the provider's own explanation after the status line;
            # a bare "HTTP 503" tells the user nothing about what to do.
            rest = ' '.join(stderr[status.end():].split())[:300]
            message = status.group() + (f' — {rest}' if rest else '')
        else:
            detail = stderr.splitlines()
            message = detail[-1][:300] if detail else \
                f'OpenCode command exited with code {result.returncode}.'
        raise OSError(message)
    stdout = (result.stdout or '').strip()
    try:
        return json.loads(stdout)
    except json.JSONDecodeError:
        # Some CLI builds print a log line before the JSON body.
        return parse_json_object(stdout)


TRANSIENT_STATUSES = {429, 502, 503, 504}
TRANSIENT_TEXT = ('service unavailable', 'temporarily unavailable', 'overloaded',
                  'rate limit', 'too many requests', 'connection refused',
                  'connection reset', 'econnrefused', 'econnreset',
                  'fetch failed', 'network error', 'socket hang up',
                  'bad gateway', 'gateway timeout')
# Bounded patience: three tries per model choice, short backoff between.
RETRY_DELAYS = (5, 15)


def http_status(message):
    match = re.search(r'HTTP (\d{3})', str(message))
    return int(match.group(1)) if match else None


def is_transient(exc):
    """True for failures that commonly clear on their own within a minute."""
    if http_status(exc) in TRANSIENT_STATUSES:
        return True
    text = str(exc).lower()
    return any(marker in text for marker in TRANSIENT_TEXT)


def model_label(model):
    if model is None:
        return "OpenCode's current default model"
    if isinstance(model, dict):
        return f"{model.get('providerID')}/{model.get('modelID')}"
    return str(model)


def unavailable_message(exc, model, attempts):
    """Plain-language failure: what happened, likely cause, exact next step."""
    status = http_status(exc)
    tried = f' (tried {attempts} times)' if attempts > 1 else ''
    where = (f'OpenCode authoring endpoint /api/experimental/generate/text '
             f'using {model_label(model)}')
    if status in TRANSIENT_STATUSES or is_transient(exc):
        return (f'The AI model service is temporarily unavailable{tried}: {exc}. '
                f'Endpoint: {where}. This is usually provider overload and '
                'clears on its own — wait a minute and press Retry job. If it '
                'keeps failing, open OpenCode, switch to a different model, '
                'send it one short message to confirm it answers, then retry.')
    if status in (401, 403):
        return (f'The AI model service refused the request{tried}: {exc}. '
                f'Endpoint: {where}. Open OpenCode and check that the model '
                'provider is signed in and has quota, then retry the job.')
    if status in (400, 404, 422):
        return (f'The AI model service rejected the request{tried}: {exc}. '
                f'Endpoint: {where}. The selected model may have been renamed '
                'or removed — pick a current model in OpenCode, confirm it '
                'answers a short message, then retry the job.')
    return (f'AI authoring could not reach the model service{tried}: {exc}. '
            f'Endpoint: {where}. Make sure OpenCode is open and its model '
            'answers a short message, then retry the job.')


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


def request_json(prompt, system, cwd, session_id=None, progress=None, sleep=time.sleep):
    cli = executable()
    if not cli:
        raise OSError('OpenCode V2 could not be found on this machine. '
                      'Install or open OpenCode, then retry the job.')
    # Explicit override wins: the dashboard launched standalone has no session,
    # so changing the model in the OpenCode UI may not change the service
    # default this endpoint uses. VES_OPENCODE_MODEL=provider/model pins it.
    model = normalize_model(os.environ.get('VES_OPENCODE_MODEL'))
    if model is None and session_id:
        model = session_model(cli, cwd, session_id)
    base_prompt = (system + '\nReturn exactly one JSON object, without Markdown.\n' +
                   json.dumps(prompt, ensure_ascii=False))
    correction = None
    attempts = 0
    transient_tries = 0
    # Bounded loop: transient 5xx/connection failures retry with backoff,
    # an explicit session model that errors falls back to OpenCode's current
    # default model, and an unusable reply gets one correction retry.
    for _round in range(8):
        payload = {'prompt': base_prompt}
        if correction:
            payload['prompt'] += (
                '\nYour previous reply could not be used '
                f'({correction}). Reply with only the JSON object, no prose, '
                'no Markdown fences.')
        if model is not None:
            payload['model'] = model
        attempts += 1
        try:
            result = api(cli, 'post', '/api/experimental/generate/text', cwd,
                         payload, timeout=480)
        except subprocess.TimeoutExpired:
            raise ValueError('The AI model took too long to answer (over 8 minutes). '
                             'Check the model in OpenCode, then retry the job.')
        except OSError as exc:
            if is_transient(exc) and transient_tries < len(RETRY_DELAYS):
                delay = RETRY_DELAYS[transient_tries]
                transient_tries += 1
                if progress:
                    progress(f'AI model service busy ({exc}); '
                             f'retrying in {delay} seconds '
                             f'(attempt {transient_tries + 1} of '
                             f'{len(RETRY_DELAYS) + 1})')
                sleep(delay)
                continue
            if model is not None:
                # Explicit/session model keeps failing (rejected, renamed,
                # or its provider is down): fall back to OpenCode's current
                # default model with a fresh set of transient retries.
                if progress:
                    progress(f'{model_label(model)} is not answering; '
                             "trying OpenCode's current default model")
                model = None
                transient_tries = 0
                continue
            raise OSError(unavailable_message(exc, model, attempts)) from exc
        try:
            return parse_json_object(response_text(result))
        except ValueError as exc:
            if correction:
                raise ValueError(
                    f'OpenCode authoring failed after a correction retry: {exc}') from exc
            correction = exc
    raise ValueError('OpenCode authoring failed after repeated retries. '
                     'Wait a minute, confirm the model answers in OpenCode, '
                     'then retry the job.')
