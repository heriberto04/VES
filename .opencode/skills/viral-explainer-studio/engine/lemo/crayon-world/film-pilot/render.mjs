// Local frame renderer for the pilot: serves this folder on loopback,
// drives the cached Chromium over CDP (swiftshader WebGL), blocks any
// non-loopback request, and captures window.render(t) frames.
// Usage: node render.mjs stills <outdir> | clip <outdir>
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { extname, join, normalize } from 'node:path';
import { homedir } from 'node:os';

const mode = process.argv[2] || 'stills';
const outDir = process.argv[3] || 'out';
const root = new URL('..', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css' };

const server = createServer(async (req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!path.startsWith(normalize(root))) { res.writeHead(403).end(); return; }
  try { const data = await readFile(path); console.log('serve', req.url, data.length); res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' }).end(data); }
  catch (e) { console.log('404', req.url, path, e.code); res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const chrome = join(homedir(), '.cache/ms-playwright/chromium-1260/chrome-linux64/chrome');
const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--remote-debugging-port=0', '--window-size=1920,1080', 'about:blank'],
  { stdio: ['ignore', 'pipe', 'pipe'] });
const wsUrl = await new Promise((resolve, reject) => {
  let buf = '';
  proc.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) resolve(m[1]); });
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
const send = (method, params = {}, sessionId) => new Promise(resolve => {
  const i = ++id; pending.set(i, resolve);
  ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
});
const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
const S = (method, params) => send(method, params, sessionId);
await S('Page.enable'); await S('Runtime.enable'); await S('Network.enable');
await S('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
// Block anything that is not loopback: render must be fully local.
await S('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
const fetchLoop = (async () => {
  for (;;) {
    const i = events.findIndex(e => e.method === 'Fetch.requestPaused');
    if (i < 0) { await new Promise(r => setTimeout(r, 20)); continue; }
    const e = events.splice(i, 1)[0];
    const url = e.params.request.url;
    if (/^http:\/\/127\.0\.0\.1/.test(url) || url.startsWith('data:') || url.startsWith('blob:'))
      await S('Fetch.continueRequest', { requestId: e.params.requestId });
    else { console.error('BLOCKED external request:', url); await S('Fetch.failRequest', { requestId: e.params.requestId, errorReason: 'BlockedByClient' }); }
  }
})();
fetchLoop.catch(() => {});

await S('Page.navigate', { url: `http://127.0.0.1:${port}/film-pilot/index.html` });
const evaluate = async expr => {
  const r = await S('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 800));
  return r.result.result.value;
};
for (let i = 0; i < 100; i++) { if (await evaluate('window.READY === true')) break; await new Promise(r => setTimeout(r, 200)); }
if (!(await evaluate('window.READY === true'))) {
  console.error('page events:', JSON.stringify(events.filter(e => /exception|console|Log/.test(e.method))).slice(0, 2000));
  throw new Error('page never became READY');
}
console.log('READY, DUR =', await evaluate('window.DUR'));

await mkdir(outDir, { recursive: true });
async function shot(t, name) {
  const t0 = Date.now();
  const tr = Date.now(); await evaluate(`window.render(${t})`); const renderMs = Date.now() - tr;
  const data = await evaluate(`document.getElementById('gl').toDataURL('image/jpeg', 0.88).split(',')[1]`);
  await writeFile(join(outDir, name.replace(/\.png$/, '.jpg')), Buffer.from(data, 'base64'));
  console.log(name, 't=' + t, (Date.now() - t0) + 'ms', 'render', renderMs + 'ms');
}
if (mode === 'stills') {
  const only = process.env.STILLS ? process.env.STILLS.split(',').map(x => { const [n, t] = x.split(':'); return [n, +t]; })
    : [['coast-a', 1.2], ['coast-b', 3.4], ['earthmoon-a', 5.2], ['earthmoon-b', 7.4], ['harbour-a', 9.2], ['harbour-b', 11.4]];
  for (const [name, t] of only)
    await shot(t, name + '.png');
} else {
  for (let f = 0; f < 288; f++) await shot(f / 24, 'f' + String(f).padStart(4, '0') + '.png');
}
ws.close(); proc.kill(); server.close();
process.exit(0);
