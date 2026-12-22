// Film-mode frame renderer: serves the project scene module plus the
// vendored style engine on loopback, drives local Chromium over CDP,
// blocks every non-loopback request, and captures deterministic
// render(t) frames. No network at render time, ever.
//
// Usage:
//   node film_render.mjs --project <dir> --vendor <dir> --out <dir>
//        --times 1.2,3.4 [--timeout-ms 60000]
//   node film_render.mjs --project <dir> --vendor <dir> --out <dir>
//        --clip --duration 12 --fps 24
// Prints one JSON line: {dur, scenes, frames:[{t,file,sha256,ms}], blocked}
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { extname, join, normalize, resolve } from 'node:path';
import { homedir } from 'node:os';

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) args[a.slice(2)] = process.argv[i + 1]?.startsWith('--') || i + 1 >= process.argv.length ? true : process.argv[++i];
}
const project = resolve(args.project || '.');
const vendor = resolve(args.vendor || '.');
const outDir = resolve(args.out || 'film-frames');
const timeoutMs = Number(args['timeout-ms'] || 60000);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

const HARNESS = `<!doctype html><html><head><meta charset="utf-8">
<script type="importmap">{"imports":{"three":"/vendor/three/three.module.js"}}</script>
<style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}</style>
</head><body><canvas id="gl" width="1920" height="1080"></canvas>
<script type="module">
try {
  const M = await import('/scenes/film.js');
  if (M.init) await M.init();
  window.DUR = M.DUR;
  window.SCENES = M.SCENES || null;
  const fn = M.frame || M.render;
  if (typeof fn !== 'function') throw new Error('scenes/film.js must export frame(t) or render(t)');
  window.render = t => fn(t);
  window.READY = true;
} catch (e) { window.ERROR = String(e && e.stack || e); }
</script></body></html>`;

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x').pathname;
  if (url === '/' || url === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html' }).end(HARNESS); return;
  }
  let root = null, rel = null;
  if (url.startsWith('/scenes/')) { root = join(project, 'scenes'); rel = url.slice(8); }
  else if (url.startsWith('/vendor/')) { root = vendor; rel = url.slice(8); }
  if (!root) { res.writeHead(404).end(); return; }
  const path = normalize(join(root, decodeURIComponent(rel)));
  if (!path.startsWith(normalize(root))) { res.writeHead(403).end(); return; }
  try {
    const data = await readFile(path);
    res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' }).end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

async function findChrome() {
  const candidates = [];
  if (process.env.VES_BROWSER_EXECUTABLE) candidates.push(process.env.VES_BROWSER_EXECUTABLE);
  try {
    const cache = join(homedir(), '.cache/ms-playwright');
    for (const name of (await readdir(cache)).sort().reverse())
      if (name.startsWith('chromium'))
        candidates.push(join(cache, name, 'chrome-linux64/chrome'),
                        join(cache, name, 'chrome-linux/chrome'),
                        join(cache, name, 'chrome-win/chrome.exe'));
  } catch {}
  candidates.push('/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe');
  return candidates.find(p => p && existsSync(p));
}
const chrome = await findChrome();
if (!chrome) { console.error('No local Chromium/Chrome/Edge found; set VES_BROWSER_EXECUTABLE.'); process.exit(2); }

const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--remote-debugging-port=0', '--window-size=1920,1080', 'about:blank'],
  { stdio: ['ignore', 'pipe', 'pipe'] });
const watchdog = setTimeout(() => {
  console.error(`film render timed out after ${timeoutMs} ms (frame timeout)`);
  proc.kill(); process.exit(3);
}, timeoutMs * 4 + 30000);
const wsUrl = await new Promise((resolveP, reject) => {
  let buf = '';
  proc.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) resolveP(m[1]); });
  proc.on('exit', () => reject(new Error('chromium exited: ' + buf.slice(-500))));
  setTimeout(() => reject(new Error('chromium timeout: ' + buf.slice(-500))), 30000);
});
const ws = new WebSocket(wsUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map(); const events = [];
ws.addEventListener('message', ev => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else events.push(msg);
});
const send = (method, params = {}, sessionId) => new Promise(resolveP => {
  const i = ++id; pending.set(i, resolveP);
  ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
});
const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
const S = (method, params) => send(method, params, sessionId);
await S('Page.enable'); await S('Runtime.enable'); await S('Network.enable');
await S('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
const blocked = [];
await S('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
const fetchLoop = (async () => {
  for (;;) {
    const i = events.findIndex(e => e.method === 'Fetch.requestPaused');
    if (i < 0) { await new Promise(r => setTimeout(r, 10)); continue; }
    const e = events.splice(i, 1)[0];
    const url = e.params.request.url;
    if (/^http:\/\/127\.0\.0\.1/.test(url) || url.startsWith('data:') || url.startsWith('blob:'))
      await S('Fetch.continueRequest', { requestId: e.params.requestId });
    else {
      blocked.push(url);
      await S('Fetch.failRequest', { requestId: e.params.requestId, errorReason: 'BlockedByClient' });
    }
  }
})();
fetchLoop.catch(() => {});

await S('Page.navigate', { url: `http://127.0.0.1:${port}/` });
const evaluate = async expr => {
  const r = await S('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails)
    throw new Error(r.result.exceptionDetails.exception?.description || JSON.stringify(r.result.exceptionDetails).slice(0, 800));
  return r.result.result.value;
};
let ready = false;
for (let i = 0; i < 150; i++) {
  const state = await evaluate('window.ERROR ? "error:" + window.ERROR : (window.READY === true ? "ready" : "waiting")');
  if (state === 'ready') { ready = true; break; }
  if (state.startsWith('error:')) throw new Error('scene module failed to load: ' + state.slice(6, 1200));
  await new Promise(r => setTimeout(r, 200));
}
if (!ready) throw new Error('scene module never became READY (init/render contract)');
const dur = await evaluate('window.DUR');
const scenes = await evaluate('window.SCENES');

await mkdir(outDir, { recursive: true });
const frames = [];
async function shot(t, name) {
  const t0 = Date.now();
  const frameWatch = setTimeout(() => {
    console.error(`frame at t=${t} exceeded ${timeoutMs} ms timeout`);
    proc.kill(); process.exit(3);
  }, timeoutMs);
  await evaluate(`window.render(${t})`);
  const data = await evaluate(`document.getElementById('gl').toDataURL('image/jpeg', 0.88).split(',')[1]`);
  clearTimeout(frameWatch);
  const buf = Buffer.from(data, 'base64');
  await writeFile(join(outDir, name), buf);
  frames.push({ t, file: name, sha256: createHash('sha256').update(buf).digest('hex'), ms: Date.now() - t0 });
}
if (args.clip) {
  const duration = Number(args.duration || dur), fps = Number(args.fps || 24);
  const count = Math.round(duration * fps);
  for (let f = 0; f < count; f++)
    await shot(Math.min(duration - 1 / fps, f / fps), 'f' + String(f).padStart(5, '0') + '.jpg');
} else {
  const times = String(args.times || '0').split(',').map(Number);
  for (let i = 0; i < times.length; i++)
    await shot(times[i], `frame-${String(i).padStart(3, '0')}.jpg`);
}
clearTimeout(watchdog);
console.log(JSON.stringify({ dur, scenes, frames, blocked }));
ws.close(); proc.kill(); server.close();
process.exit(blocked.length ? 4 : 0);
