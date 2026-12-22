"""Optionally install the bundled English narrator voice into local VoiceStudio.

The reference recording ships with the skill under ``assets/voices/``. It is a
synthetic narrator voice created for this project, not a recording of a real
person. Nothing is uploaded anywhere except the loopback VoiceStudio backend
on this machine, and only after the user confirms (or passes ``--yes``).

If a profile with the same name and language already exists, the script does
nothing, so it is safe to run repeatedly.
"""
import argparse
import json
import sys
import uuid
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

from local_settings import DEFAULT_VOICE, SKILL_ROOT, voice_url

ASSETS = SKILL_ROOT / 'assets' / 'voices'
REFERENCE_AUDIO = ASSETS / 'el-narrador-ingles.wav'
REFERENCE_TEXT = ASSETS / 'el-narrador-ingles.txt'
LANGUAGE = 'English'


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def opener():
    return build_opener(ProxyHandler({}), NoRedirect())


def get_json(base, path, timeout=5):
    with opener().open(base + path, timeout=timeout) as response:
        return json.load(response)


def find_profile(profiles, name, language=LANGUAGE):
    return next(
        (p for p in profiles if p.get('name') == name and p.get('language') == language),
        None,
    )


def build_multipart(fields, file_field, file_path, content_type='audio/wav'):
    """Return (body, content_type_header) for a multipart/form-data POST."""
    boundary = 'ves-' + uuid.uuid4().hex
    chunks = []
    for key, value in fields.items():
        chunks.append(
            f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'
            .encode('utf-8')
        )
    chunks.append(
        f'--{boundary}\r\nContent-Disposition: form-data; name="{file_field}"; '
        f'filename="{file_path.name}"\r\nContent-Type: {content_type}\r\n\r\n'.encode('utf-8')
    )
    chunks.append(file_path.read_bytes())
    chunks.append(f'\r\n--{boundary}--\r\n'.encode('utf-8'))
    return b''.join(chunks), f'multipart/form-data; boundary={boundary}'


def create_profile(base, name, audio=REFERENCE_AUDIO, text_file=REFERENCE_TEXT):
    fields = {'name': name, 'language': LANGUAGE, 'kind': 'clone'}
    if text_file.is_file():
        transcript = text_file.read_text(encoding='utf-8').strip()
        if transcript:
            fields['ref_text'] = transcript
    body, content_type = build_multipart(fields, 'ref_audio', audio)
    request = Request(
        base + '/profiles',
        data=body,
        headers={'Content-Type': content_type},
        method='POST',
    )
    with opener().open(request, timeout=60) as response:
        payload = response.read().decode('utf-8', 'replace')
    try:
        return json.loads(payload) if payload.strip() else {}
    except json.JSONDecodeError:
        return {'raw': payload[:200]}


def main(argv=None):
    parser = argparse.ArgumentParser(
        description='Install the bundled English narrator voice into local VoiceStudio.'
    )
    parser.add_argument('--name', default=DEFAULT_VOICE,
                        help=f'Profile name to create (default: {DEFAULT_VOICE!r})')
    parser.add_argument('--yes', action='store_true',
                        help='Install without asking for confirmation')
    parser.add_argument('--check', action='store_true',
                        help='Only report whether the profile already exists')
    args = parser.parse_args(argv)

    if not REFERENCE_AUDIO.is_file():
        print(f'Bundled reference audio not found: {REFERENCE_AUDIO}', file=sys.stderr)
        return 1

    try:
        base = voice_url()
        health = get_json(base, '/health', timeout=3)
        if health.get('status') != 'ok':
            raise ValueError('VoiceStudio is not healthy')
        profiles = get_json(base, '/profiles', timeout=3)
    except (OSError, ValueError, URLError) as exc:
        print(f'Cannot reach local VoiceStudio: {exc}', file=sys.stderr)
        print('Start VoiceStudio first, then run this again.', file=sys.stderr)
        return 1

    existing = find_profile(profiles, args.name)
    if existing:
        print(f'VoiceStudio already has the English profile {args.name!r} '
              f'(id {existing.get("id")}); nothing to do.')
        return 0
    if args.check:
        print(f'English profile {args.name!r} is not installed yet. '
              'Run without --check to install the bundled narrator voice.')
        return 1

    if not args.yes:
        print(f'This creates the VoiceStudio profile {args.name!r} ({LANGUAGE}) from the '
              'bundled synthetic narrator recording:')
        print(f'  {REFERENCE_AUDIO}')
        print(f'It is sent only to your local VoiceStudio backend at {base}.')
        answer = input('Install it? [y/N] ').strip().lower()
        if answer not in ('y', 'yes'):
            print('Skipped. Use your own English profile by setting VES_VOICE_NAME.')
            return 0

    try:
        created = create_profile(base, args.name)
    except HTTPError as exc:
        detail = exc.read().decode('utf-8', 'replace')[:500] if exc.fp else ''
        print(f'VoiceStudio rejected the profile ({exc.code}): {detail}', file=sys.stderr)
        return 1
    except (OSError, URLError) as exc:
        print(f'Could not create the profile: {exc}', file=sys.stderr)
        return 1

    # Verify by listing again rather than trusting the POST response shape.
    try:
        profiles = get_json(base, '/profiles', timeout=3)
    except (OSError, URLError):
        profiles = []
    verified = find_profile(profiles, args.name)
    profile_id = (verified or created).get('id') if isinstance(created, dict) else None
    if verified:
        print(f'Installed English narrator profile {args.name!r} (id {profile_id}).')
        print('VES will use it by default; set VES_VOICE_NAME to use a different profile.')
        return 0
    print('VoiceStudio accepted the request but the profile is not listed yet; '
          'check the VoiceStudio app before generating narration.', file=sys.stderr)
    return 1


if __name__ == '__main__':
    raise SystemExit(main())
