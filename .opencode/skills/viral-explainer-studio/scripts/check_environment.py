"""Check the current user's local production environment without installing anything."""
import json
import shutil
import sys
from urllib.request import HTTPRedirectHandler, ProxyHandler, build_opener

from local_settings import browser_executable, voice_name, voice_url, workspace_root


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def main():
    print(f'Workspace: {workspace_root()}')
    print(f'Python: {sys.version.split()[0]} ({sys.executable})')
    if sys.version_info < (3,10):
        print('Python 3.10+ is required. Install it from python.org or: winget install Python.Python.3.12')
        return 1
    ok=True
    for tool in ('ffmpeg','ffprobe'):
        found=shutil.which(tool)
        print(f'{tool}: {found or "not found on PATH — install FFmpeg (winget install Gyan.FFmpeg), then reopen the terminal"}')
        ok=ok and bool(found)
    try:
        from playwright.sync_api import sync_playwright
        executable=browser_executable()
        with sync_playwright() as playwright:
            browser=playwright.chromium.launch(executable_path=executable)
            print(f'Chromium: {browser.version} ({executable or "Playwright browser"})')
            browser.close()
    except (ImportError,ValueError,RuntimeError) as exc:
        print(f'Browser check failed: {exc}')
        print('Fix: pip install -r requirements.txt, then: playwright install chromium (or install Chrome/Edge).')
        ok=False
    except Exception as exc:
        print(f'Chromium could not launch: {exc}')
        ok=False
    try:
        base=voice_url()
        opener=build_opener(ProxyHandler({}),NoRedirect())
        with opener.open(base+'/health',timeout=3) as response:
            if json.load(response).get('status')!='ok':
                raise ValueError('VoiceStudio is not healthy')
        with opener.open(base+'/profiles',timeout=3) as response:
            profiles=json.load(response)
        name=voice_name()
        if not isinstance(profiles,list) or not any(isinstance(profile,dict) and profile.get('name')==name and profile.get('language')=='English' for profile in profiles):
            raise ValueError(f'English profile {name!r} not found; set VES_VOICE_NAME to a local English profile, or run scripts/install_bundled_voice.py to install the bundled narrator voice')
        print(f'VoiceStudio: {base} · English profile {name!r}')
    except (OSError,ValueError) as exc:
        print(f'VoiceStudio check failed: {exc}')
        print('Fix: start VoiceStudio, then run scripts/install_bundled_voice.py if the profile is missing.')
        ok=False
    print('All checks passed — ready to create a video.' if ok else 'Some checks failed — fix the items above, then run this again.')
    return 0 if ok else 1


if __name__=='__main__':
    raise SystemExit(main())
