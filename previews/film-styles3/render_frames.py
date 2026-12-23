#!/usr/bin/env python3
"""Render verification frames for the three film engines.

Serves scene.html plus /shared/ (engine/shared-film) and /vendor/<slug>/
(engine/lemo/<slug>/vendor) exactly as the film runtime maps them, then
screenshots headless Chromium at full spec size (1920x1080 / 1080x1920).
Full-res PNGs land in frames/ (not committed); small JPEGs for the repo
land beside this script. Also measures frame-diff motion t vs t+0.5s.
"""
import http.server
import json
import subprocess
import threading
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SKILL = ROOT / '.opencode' / 'skills' / 'viral-explainer-studio'
STYLES = ('halftone-dossier', 'vintage-collage', 'colored-pencil')
CHROME = str(Path.home() / '.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell')


class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/scene.html':
            target = HERE / 'scene.html'
        elif path.startswith('/shared/'):
            target = SKILL / 'engine' / 'shared-film' / path[8:]
        elif path.startswith('/vendor/'):
            slug, _, rest = path[8:].partition('/')
            target = SKILL / 'engine' / 'lemo' / slug / 'vendor' / rest
        else:
            self.send_response(404); self.end_headers(); return
        if not target.is_file():
            self.send_response(404); self.end_headers(); return
        body = target.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type',
                         'text/html' if target.suffix == '.html'
                         else 'text/javascript')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def shot(port, style, w, h, t, out):
    url = (f'http://127.0.0.1:{port}/scene.html'
           f'?style={style}&w={w}&h={h}&t={t}')
    subprocess.run([CHROME, '--headless=new', '--no-sandbox',
                    '--disable-gpu', '--hide-scrollbars',
                    f'--window-size={w},{h}',
                    '--virtual-time-budget=4000',
                    f'--screenshot={out}', url],
                   check=True, capture_output=True, timeout=120)


def main():
    from PIL import Image, ImageChops
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    frames = HERE / 'frames'
    frames.mkdir(exist_ok=True)
    report = {}
    for style in STYLES:
        for name, (w, h), t in (('landscape', (1920, 1080), 2.6),
                                ('portrait', (1080, 1920), 3.4)):
            full = frames / f'{style}-{name}.png'
            later = frames / f'{style}-{name}-t05.png'
            shot(port, style, w, h, t, full)
            shot(port, style, w, h, t + 0.5, later)
            a = Image.open(full).convert('L').resize((160, 90))
            b = Image.open(later).convert('L').resize((160, 90))
            diff = ImageChops.difference(a, b)
            mean = sum(diff.getdata()) / (160 * 90) / 255
            small = Image.open(full).convert('RGB')
            small.thumbnail((720, 720))
            jpg = HERE / f'{style}-{name}.jpg'
            small.save(jpg, quality=72)
            report[f'{style}-{name}'] = {
                'size': [w, h], 't': t, 'motion_diff_0.5s': round(mean, 5),
                'jpg_kb': round(jpg.stat().st_size / 1024)}
            print(style, name, report[f'{style}-{name}'])
    (HERE / 'report.json').write_text(json.dumps(report, indent=1) + '\n')
    server.shutdown()


if __name__ == '__main__':
    main()
