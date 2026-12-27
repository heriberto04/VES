"""Resolve machine-local runtime settings without editing the installed skill."""
import ipaddress
import os
from pathlib import Path
import shutil
from urllib.parse import urlsplit


SKILL_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_VOICE = 'El Narrador - Ingles'
DEFAULT_VOICE_ES = 'El Narrador - Espanol'


def workspace_root():
    if override := os.environ.get('VES_WORKSPACE'):
        return Path(override).expanduser().resolve()
    current = Path.cwd().resolve()
    if not current.is_relative_to(SKILL_ROOT):
        return current
    if SKILL_ROOT.parent.name == 'skills' and SKILL_ROOT.parent.parent.name in ('.opencode','.claude','.agents','.hermes'):
        return SKILL_ROOT.parents[2]
    return SKILL_ROOT


def project_language(project):
    import json
    from voice_casting import normalize_language
    path = Path(project) / 'writing' / 'script.json'
    if not path.is_file():
        return 'en'
    script = json.loads(path.read_text(encoding='utf-8-sig'))
    language = normalize_language(script.get('language') or script.get('idioma') or 'en')
    if language not in ('en', 'es'):
        raise ValueError('Unsupported project narration language')
    return language


def voice_name():
    return os.environ.get('VES_VOICE_NAME', DEFAULT_VOICE).strip() or DEFAULT_VOICE


def voice_name_es():
    """Configured Spanish narrator profile name, or None if not set.

    Unlike the English default there is no bundled Spanish voice, so an
    unset value means "cast a Spanish narrator from installed profiles"
    rather than assuming a profile exists.
    """
    return os.environ.get('VES_VOICE_NAME_ES', '').strip() or None


def voice_url():
    base = os.environ.get('VES_VOICESTUDIO_URL', 'http://127.0.0.1:3900').strip().rstrip('/')
    url = urlsplit(base)
    hostname = url.hostname or ''
    try:
        local = ipaddress.ip_address(hostname).is_loopback
    except ValueError:
        local = hostname.lower() == 'localhost'
    if (not local or url.scheme not in ('http','https') or url.username is not None
            or url.password is not None or url.path or url.query or url.fragment):
        raise ValueError('VES_VOICESTUDIO_URL must be a loopback HTTP origin, such as http://127.0.0.1:3900')
    return base


def browser_executable(explicit=None):
    override = explicit or os.environ.get('VES_BROWSER_EXECUTABLE')
    if override:
        candidate = Path(override).expanduser()
        found = candidate.resolve() if candidate.is_file() else shutil.which(override)
        if not found:
            raise ValueError(f'Configured browser executable was not found: {override}')
        return str(found)
    for name in ('chromium','chromium-browser','google-chrome','msedge'):
        if found := shutil.which(name):
            return found
    if os.name == 'nt':
        for key in ('PROGRAMFILES(X86)','PROGRAMFILES','LOCALAPPDATA'):
            if root := os.environ.get(key):
                for relative in ('Microsoft/Edge/Application/msedge.exe','Google/Chrome/Application/chrome.exe'):
                    candidate = Path(root)/relative
                    if candidate.is_file():
                        return str(candidate)
    # Playwright's bundled headless shell lacks WebCodecs/VideoEncoder;
    # prefer a full Chromium build from its cache when present.
    cache = Path.home() / '.cache' / 'ms-playwright'
    if cache.is_dir():
        for folder in sorted(cache.glob('chromium-*'), reverse=True):
            for relative in ('chrome-linux64/chrome', 'chrome-linux/chrome',
                             'chrome-win/chrome.exe',
                             'chrome-mac/Chromium.app/Contents/MacOS/Chromium'):
                candidate = folder / relative
                if candidate.is_file():
                    return str(candidate)
    # No override or system browser: let Playwright use its own bundled browser.
    return None
