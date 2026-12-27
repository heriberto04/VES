// Film-mode frame renderer: serves the project scene module plus the
// vendored style engine on loopback, drives local Chromium over CDP,
// blocks every non-loopback request, and captures deterministic
// render(t) frames. No network at render time, ever.
//
// Orientation: --orientation vertical (1080x1920) | horizontal
// (1920x1080, default), or explicit --width/--height matching it.
// The canvas, window and device metrics all use those dimensions and
// scene code can read window.__VES_ORIENTATION / __VES_WIDTH /
// __VES_HEIGHT (or the #gl canvas size) to compose for the frame.
//
// Usage (style frames / legacy clip):
//   node film_render.mjs --project <dir> --vendor <dir> --out <dir>
//        --times 1.2,3.4 [--orientation vertical] [--timeout-ms 60000]
//   node film_render.mjs --project <dir> --vendor <dir> --out <dir>
//        --clip --duration 12 --fps 24
// Prints one JSON line: {dur, scenes, frames:[{t,file,sha256,ms}], blocked, gpu}
//
// Usage (turbo segment: silent MP4, keyframe first, constant params,
// concat -c copy ready):
//   node film_render.mjs --project <dir> --vendor <dir>
//        --segment <out.mp4> --start-sec S --duration-sec D
//        [--fps 24] [--unique-fps 24] [--clock path] [--encoder auto|webcodecs|jpeg]
//        [--ffmpeg-encoder auto|h264_nvenc|libx264|...] [--bitrate N]
//        [--jpeg-quality 0.92] [--ffmpeg <path>] [--timeout-ms 60000]
//   Renders only [S, S+D) at absolute t, unique drawings at unique-fps
//   duplicated onto the fps grid. Preferred route: in-page WebCodecs
//   VideoEncoder (avc annexb, prefer-hardware) streaming binary chunks
//   over loopback POST into ffmpeg stdin (-f h264, remux -c copy) --
//   no base64, no per-frame files. If WebCodecs is unavailable or its
//   probe encode fails, falls back to canvas.toBlob JPEG binary POST
//   into ffmpeg image2pipe (nvenc when a probe encode passes, else
//   libx264 veryfast crf20). Prints one JSON line:
//   {dur, scenes, segment:{file,route,encoder,uniqueFrames,
//    outputFrames,timingsMs:{render,captureEncode,ffmpegFinalize,total},
//    ...}, blocked, gpu}
//   On any scene/encode error: exact error on stderr, exit nonzero,
//   and no partial MP4 is left behind (written to a temp file first).
//
// GPU: ANGLE per platform (Windows d3d11, macOS metal, Linux default)
// so a real GPU is used when present; SwiftShader only when WebGL
// fails to initialise or VES_FORCE_SWIFTSHADER=1.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, readdir, unlink, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(`film_render.mjs - local film-mode frame/segment renderer
  --project <dir> --vendor <dir> --out <dir> --times 1.2,3.4   style frames
  --project <dir> --vendor <dir> --out <dir> --clip --duration S --fps 24
  --orientation vertical|horizontal   1080x1920 | 1920x1080 (default)
  --width N --height N                must match the orientation
  --project <dir> --vendor <dir> --segment <out.mp4> --start-sec S
      --duration-sec D [--fps 24] [--unique-fps 24] [--clock path]
      [--encoder auto|webcodecs|jpeg]
      [--ffmpeg-encoder auto|h264_nvenc|h264_qsv|h264_amf|libx264]
      [--bitrate N] [--jpeg-quality 0.92] [--timeout-ms 60000]
Segment mode renders [start-sec, start-sec+duration-sec) as one silent
MP4 (keyframe first, concat -c copy ready); run W segment processes in
parallel for W workers. Auto encoder: WebCodecs prefer-hardware when the
probe passes, else JPEG pipe into the ffmpeg encoder (NVENC when its
probe passes). Prints one JSON report line.`);
  process.exit(0);
}
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) args[a.slice(2)] = process.argv[i + 1]?.startsWith('--') || i + 1 >= process.argv.length ? true : process.argv[++i];
}
const project = resolve(args.project || '.');
const vendor = resolve(args.vendor || '.');
// Offline reference captures can substitute a staged set of upstream modules.
// Keep the actual scene, adapter, asset inventory and render settings fixed.
const referenceVendor = args['reference-vendor'] ? resolve(args['reference-vendor']) : null;
if (referenceVendor && (!args.times || args.segment || args.clip)) {
  throw new Error('Reference modules are available only for frame comparisons.');
}
const SHARED = resolve(args.shared || fileURLToPath(new URL('../engine/shared-film', import.meta.url)));
const engine = fileURLToPath(new URL('../engine', import.meta.url));
const adapterRoot = dirname(vendor);
const adapterManifest = join(adapterRoot, 'adapter.json');
const adapter = existsSync(adapterManifest) && dirname(adapterRoot) === join(engine, 'lemo')
  ? JSON.parse(await readFile(adapterManifest, 'utf8')) : null;
const adapterFiles = adapter ? [
  join(engine, 'src/renderer/engine.js'),
  ...(adapter.dependencies || []).map(name => name.startsWith('shared/')
    ? join(engine, 'lemo', name) : join(adapterRoot, name)),
  join(adapterRoot, 'renderer.js')
] : [];
const outDir = resolve(args.out || 'film-frames');
const timeoutMs = Number(args['timeout-ms'] || 60000);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const ORIENTATION_DIMS = { vertical: [1080, 1920], horizontal: [1920, 1080] };
const orientationArg = args.orientation === undefined ? null : String(args.orientation);
if (orientationArg !== null && !(orientationArg in ORIENTATION_DIMS)) {
  console.error('Error: --orientation must be vertical or horizontal');
  process.exit(2);
}
const widthArg = args.width === undefined ? null : Number(args.width);
const heightArg = args.height === undefined ? null : Number(args.height);
if ((widthArg !== null && !(widthArg > 0)) || (heightArg !== null && !(heightArg > 0))) {
  console.error('Error: --width/--height must be positive numbers');
  process.exit(2);
}
// Explicit dims can imply the orientation; when both are given they
// must agree, so a vertical job can never silently render landscape.
const implied = Object.entries(ORIENTATION_DIMS)
  .find(([, [w, h]]) => w === widthArg && h === heightArg)?.[0] || null;
if (orientationArg && widthArg !== null && heightArg !== null && implied !== orientationArg) {
  console.error(`Error: --width ${widthArg} --height ${heightArg} does not match --orientation ${orientationArg} `
    + `(${ORIENTATION_DIMS[orientationArg].join('x')})`);
  process.exit(2);
}
const ORIENTATION = orientationArg || implied || 'horizontal';
const [WIDTH, HEIGHT] = (widthArg !== null && heightArg !== null && !orientationArg)
  ? [widthArg, heightArg] : ORIENTATION_DIMS[ORIENTATION];

// ---- turbo segment options -------------------------------------------
if (args.segment === true) { console.error('Error: --segment needs an output .mp4 path'); process.exit(2); }
const segmentPath = typeof args.segment === 'string' ? resolve(args.segment) : null;
const seg = segmentPath ? {
  startSec: Number(args['start-sec'] ?? 0),
  durationSec: args['duration-sec'] === undefined ? null : Number(args['duration-sec']),
  fps: Number(args.fps ?? 24),
  uniqueFps: Number(args['unique-fps'] ?? args.fps ?? 24),
  clock: args.clock ? JSON.parse(await readFile(args.clock, 'utf8')) : null,
  encoder: String(args.encoder ?? 'auto'),
  ffmpegEncoder: String(args['ffmpeg-encoder'] ?? 'auto'),
  // Compact capped-VBR target (turbo.target_video_bitrate):
  // WIDTHxHEIGHTx24x0.030bpp = 1.49 Mbps in either orientation
  // (same pixel count). Was 16 Mbps fixed, which made
  // a 424.6 s film 855 MB. Production passes --bitrate explicitly.
  bitrate: Number(args.bitrate ?? Math.round(WIDTH * HEIGHT * 24 * 0.030)),
  jpegQuality: Number(args['jpeg-quality'] ?? 0.92),
  ffmpeg: String(args.ffmpeg || process.env.VES_FFMPEG || 'ffmpeg'),
} : null;
if (seg) {
  const bad = !Number.isFinite(seg.startSec) || seg.startSec < 0
    || (seg.durationSec !== null && (!Number.isFinite(seg.durationSec) || seg.durationSec <= 0))
    || !Number.isFinite(seg.fps) || seg.fps <= 0
    || !Number.isFinite(seg.uniqueFps) || seg.uniqueFps <= 0 || seg.uniqueFps > seg.fps
    || !['auto', 'webcodecs', 'jpeg'].includes(seg.encoder)
    || !(seg.bitrate > 0) || !(seg.jpegQuality > 0 && seg.jpegQuality <= 1);
  if (bad) {
    console.error('Error: invalid --segment options: need --start-sec >= 0, --duration-sec > 0, '
      + '--fps > 0, --unique-fps > 0, --encoder auto|webcodecs|jpeg, --bitrate > 0, --jpeg-quality in (0,1]');
    process.exit(2);
  }
}

// In-page turbo transport. Deterministic: frames arrive as an explicit
// list of absolute t values with exact microsecond timestamps; no rAF,
// no wall clock in the render path (performance.now only measures).
const TURBO = `
window.__vesTurbo = (() => {
  let enc = null, encError = null, postError = null;
  let postChain = Promise.resolve(), pendingBytes = 0, postBytes = 0, chunks = 0;
  const stats = { renderMs: 0, captureMs: 0, uniqueFrames: 0, outputFrames: 0 };
  const canvas = () => document.getElementById('gl');
  let postSeq = 0;
  function post(body) {
    const size = body.byteLength || body.size || 0;
    const seq = postSeq++;
    pendingBytes += size;
    const attempt = async n => {
      try {
        const r = await fetch('/__ves/stream?seq=' + seq, { method: 'POST', body });
        if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 300));
      } catch (e) {
        // Transient loopback failure (Windows: "Failed to fetch" under
        // parallel workers): retry the SAME seq; the server writes each
        // seq once, so recovery never duplicates bytes.
        if (n >= 4) throw new Error('stream POST seq=' + seq + ' bytes=' + size
          + ' failed after 4 attempts: ' + String(e && e.message || e));
        await new Promise(r => setTimeout(r, [100, 300, 900][n]));
        return attempt(n + 1);
      }
    };
    const p = postChain.then(() => attempt(0)).then(() => { postBytes += size; });
    postChain = p.catch(e => { postError = postError || e; });
    return p.finally(() => { pendingBytes -= size; });
  }
  async function probe(cfg) {
    if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined')
      return { ok: false, error: 'WebCodecs VideoEncoder/VideoFrame undefined in this Chromium', attempts: [] };
    const codecs = ['avc1.64002A', 'avc1.640028', 'avc1.4D402A', 'avc1.42002A'];
    const accels = ['prefer-hardware', 'no-preference', 'prefer-software'];
    const attempts = [];
    for (const hardwareAcceleration of accels) {
      for (const codec of codecs) {
        const config = { codec, width: cfg.width, height: cfg.height, framerate: cfg.framerate,
          bitrate: cfg.bitrate, bitrateMode: 'variable', latencyMode: 'quality',
          hardwareAcceleration, avc: { format: 'annexb' } };
        try {
          const support = await VideoEncoder.isConfigSupported(config);
          if (!support.supported) { attempts.push(codec + '/' + hardwareAcceleration + ': unsupported'); continue; }
          // Probe-encode one frame on a throwaway encoder so a configure/
          // first-encode failure is caught before any output exists.
          const probeCanvas = document.createElement('canvas');
          probeCanvas.width = cfg.width; probeCanvas.height = cfg.height;
          const g = probeCanvas.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cfg.width, cfg.height);
          let probeError = null, probeChunks = 0;
          const probeEnc = new VideoEncoder({ output: () => { probeChunks++; },
            error: e => { probeError = probeError || e; } });
          probeEnc.configure(support.config || config);
          const vf = new VideoFrame(probeCanvas, { timestamp: 0, duration: Math.round(1e6 / cfg.framerate) });
          probeEnc.encode(vf, { keyFrame: true }); vf.close();
          await Promise.race([probeEnc.flush(),
            new Promise((_, rej) => setTimeout(() => rej(new Error('probe encode timed out after 6s')), 6000))])
            .finally(() => { try { probeEnc.close(); } catch {} });
          if (probeError) throw probeError;
          if (!probeChunks) throw new Error('probe encode produced no chunk');
          return { ok: true, config: { ...config, hardwareAcceleration },
            hardwareAcceleration, attempts };
        } catch (e) {
          attempts.push(codec + '/' + hardwareAcceleration + ': ' + String(e && e.message || e));
        }
      }
    }
    return { ok: false, error: 'no WebCodecs avc config passed probe encode', attempts };
  }
  function start(config) {
    encError = null; postError = null; postBytes = 0; chunks = 0; pendingBytes = 0;
    stats.renderMs = 0; stats.captureMs = 0; stats.uniqueFrames = 0; stats.outputFrames = 0;
    enc = new VideoEncoder({
      output: chunk => {
        const buf = new ArrayBuffer(chunk.byteLength);
        chunk.copyTo(buf); chunks++;
        post(buf).catch(e => { postError = postError || e; });
      },
      error: e => { encError = encError || e; },
    });
    enc.configure(config);
  }
  function startJpeg() {
    encError = null; postError = null; postBytes = 0; chunks = 0; pendingBytes = 0;
    stats.renderMs = 0; stats.captureMs = 0; stats.uniqueFrames = 0; stats.outputFrames = 0;
  }
  const waitDequeue = () => new Promise(res => {
    const done = () => { enc.removeEventListener('dequeue', done); res(); };
    enc.addEventListener('dequeue', done);
    setTimeout(done, 5000);
  });
  const samples = [];
  function sample(f) {
    if (!f.inspect) return;
    const layout = window.__VES_LAYOUT_REPORT__;
    const webgl = window.__VES_WEBGL_FRAME__;
    samples.push({ frame: f.frame, scene: f.scene, beatId: webgl?.beatId,
      labels: layout?.illustrationLabels, valid: layout?.valid,
      subjects: layout?.subjects ?? webgl?.subjects });
  }
  async function batch(mode, jpegQuality, frames) {
    for (const f of frames) {
      if (encError) throw new Error('WebCodecs encoder error: ' + String(encError && encError.message || encError));
      if (postError) throw new Error('stream transport error: ' + String(postError && postError.message || postError));
      const r0 = performance.now();
      try { await window.render(f.t); }
      catch (e) {
        const err = new Error('scene render failed at t=' + f.t + ': ' + String(e && e.message || e));
        err.stack = err.message + '\\n' + String(e && e.stack || e);
        throw err;
      }
      stats.renderMs += performance.now() - r0;
      if (!f.copies.length) continue;
      sample(f);
      window.__vesFlush();
      const c0 = performance.now();
      if (mode === 'webcodecs') {
        for (const copy of f.copies) {
          const vf = new VideoFrame(canvas(), { timestamp: copy.ts, duration: copy.dur });
          enc.encode(vf, { keyFrame: stats.outputFrames === 0 });
          vf.close();
          stats.outputFrames++;
          // Backpressure: never let the encode queue or the POST pipe
          // grow without bound (each 1080p frame is ~8 MB raw).
          if (enc.encodeQueueSize > 4) await waitDequeue();
          if (pendingBytes > 8388608) await postChain;
        }
      } else {
        const blob = await new Promise((res, rej) =>
          canvas().toBlob(b => b ? res(b) : rej(new Error('canvas.toBlob returned null at t=' + f.t)),
            'image/jpeg', jpegQuality));
        chunks++;
        post(blob).catch(e => { postError = postError || e; });
        stats.outputFrames += f.copies.length;
        if (pendingBytes > 16777216) await postChain;
      }
      stats.uniqueFrames++;
      stats.captureMs += performance.now() - c0;
    }
    return { renderMs: stats.renderMs, captureMs: stats.captureMs,
      uniqueFrames: stats.uniqueFrames, outputFrames: stats.outputFrames };
  }
  async function finish(mode) {
    const c0 = performance.now();
    if (mode === 'webcodecs' && enc) { await enc.flush(); enc.close(); enc = null; }
    await postChain;
    stats.captureMs += performance.now() - c0;
    if (encError) throw new Error('WebCodecs encoder error: ' + String(encError && encError.message || encError));
    if (postError) throw new Error('stream transport error: ' + String(postError && postError.message || postError));
    return { renderMs: stats.renderMs, captureMs: stats.captureMs,
      uniqueFrames: stats.uniqueFrames, outputFrames: stats.outputFrames,
      chunks, postBytes, samples };
  }
  return { probe, start, startJpeg, batch, finish, sample, samples };
})();
`;

const HARNESS = `<!doctype html><html><head><meta charset="utf-8">
<script type="importmap">{"imports":{"three":"/shared/three/three.module.js","three/addons/":"/shared/three/addons/"}}</script>
<style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}</style>
</head><body><canvas id="gl" width="${WIDTH}" height="${HEIGHT}"></canvas>
<script>${TURBO}</script>
<script type="module">
window.__VES_ORIENTATION = '${ORIENTATION}';
window.__VES_WIDTH = ${WIDTH};
window.__VES_HEIGHT = ${HEIGHT};
window.__VES_BURNED_CAPTIONS = ${args['burned-captions'] === true};
window.__VES_STYLE = ${JSON.stringify(adapter ? 'lemo:' + adapterRoot.split(/[\\/]/).pop() : null)};
window.__VES_ADAPTER_FILES = ${adapterFiles.length};
try {
  const M = await import('/scenes/film.js');
  if (M.init) await M.init();
  await document.fonts.ready;
  const stage = document.getElementById('gl');
  if (stage.width !== ${WIDTH} || stage.height !== ${HEIGHT})
    throw new Error('Canvas must match the requested viewport, including portrait layouts.');
  window.DUR = M.DUR;
  window.SCENES = M.SCENES || null;
  const fn = M.frame || M.render;
  if (typeof fn !== 'function') throw new Error('scenes/film.js must export frame(t) or render(t)');
  window.render = async t => {
    window.__VES_LAYOUT_REPORT__ = null;
    window.__VES_WEBGL_FRAME__ = null;
    await fn(t);
    if (window.__vesLost) throw new Error('WebGL context lost: ' + window.__vesLost);
  };
  window.__vesPageCapture = M.capture === 'page' || Array.from(document.body.children)
    .some(el => el !== stage && el.getBoundingClientRect().width > 0);
  window.__vesTexts = M.texts || window.TEXTS;
  // Raster flush is the RENDERER's job, not scene code's: GPU raster is
  // async, and a WebGL drawing buffer without preserveDrawingBuffer is
  // cleared at compositing, so capturing in a later task than render()
  // intermittently hashed differently (determinism flake agents had to
  // work around inside film.js). flush() + capture run in the same task
  // as render() below.
  // Warmup: Chromium's raster path (GPU tiles / AA) can switch after
  // the first couple of frames, changing edge pixels between identical
  // t renders (measured: frames 1-2 hash A, 3+ hash B). Two discarded
  // renders before capture stabilise the path; scene code must not
  // need its own flush/warmup workaround.
  window.__vesWarmup = async t => {
    for (let i = 0; i < 2; i++) {
      await window.render(t);
      window.__vesFlush();
      document.getElementById('gl').toDataURL('image/jpeg', 0.5);
    }
  };
  window.__vesFlush = () => {
    const c = document.getElementById('gl');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) {
      if (gl.isContextLost()) throw new Error('WebGL context lost');
      gl.finish(); return 'webgl';
    }
    const ctx = c.getContext('2d');
    if (ctx) { ctx.getImageData(0, 0, 1, 1); return 'canvas2d'; }
    return 'none';
  };
  window.READY = true;
  window.__vesReady = true;
} catch (e) { window.ERROR = String(e && e.stack || e); }
</script></body></html>`;

// Binary sink for the turbo transport: page POSTs land here and are
// written straight into ffmpeg's stdin. The response is only sent
// after the write drains, so fetch() resolution is end-to-end
// backpressure. Loopback only; the CDP Fetch guard below still blocks
// every non-loopback request the scene might try.
let sink = null; // {stream, bytes, error, nextSeq, duplicates}
const vendorModules = new Set();
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x').pathname;
  if (url === '/__ves/stream') {
    if (req.method !== 'POST') { res.writeHead(405).end(); return; }
    if (!sink) { res.writeHead(503, { 'content-type': 'text/plain' }).end('no stream sink active'); return; }
    const seqRaw = new URL(req.url, 'http://x').searchParams.get('seq');
    const seq = seqRaw === null ? null : Number(seqRaw);
    if (seq !== null && seq < sink.nextSeq) {
      // Retry of a chunk already written: drain and ack, never rewrite.
      for await (const chunk of req) { /* discard duplicate */ }
      sink.duplicates++;
      res.writeHead(200).end('duplicate');
      return;
    }
    if (seq !== null && seq > sink.nextSeq) {
      for await (const chunk of req) { /* drain */ }
      res.writeHead(409, { 'content-type': 'text/plain' })
        .end('stream chunk gap: got seq ' + seq + ', expected ' + sink.nextSeq);
      return;
    }
    try {
      for await (const chunk of req) {
        if (sink.error) throw sink.error;
        sink.bytes += chunk.length;
        if (!sink.stream.write(chunk))
          await new Promise((res2, rej) => {
            const onDrain = () => { sink.stream.off('error', onError); res2(); };
            const onError = e => { sink.stream.off('drain', onDrain); rej(e); };
            sink.stream.once('drain', onDrain);
            sink.stream.once('error', onError);
          });
      }
      if (sink.error) throw sink.error;
      if (seq !== null) sink.nextSeq++;
      res.writeHead(200).end('ok');
    } catch (e) {
      res.writeHead(500, { 'content-type': 'text/plain' }).end(String(e && e.message || e));
    }
    return;
  }
  if (url === '/' || url === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html' }).end(HARNESS); return;
  }
  let root = null, rel = null;
  if (/^\/adapter\/\d+\.js$/.test(url)) {
    const file = adapterFiles[Number(url.slice(9, -3))];
    if (!file || !file.startsWith(engine + (process.platform === 'win32' ? '\\' : '/'))) {
      res.writeHead(404).end(); return;
    }
    try {
      const data = await readFile(file);
      res.writeHead(200, { 'content-type': 'text/javascript' }).end(data);
    } catch { res.writeHead(404).end(); }
    return;
  }
  if (url.startsWith('/artwork/')) {
    const key = url.slice(9);
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(key)) { res.writeHead(404).end(); return; }
    root = join(project, 'assets');
    try {
      const entries = JSON.parse(await readFile(join(root, 'artwork.json'), 'utf8'));
      const asset = entries[key];
      if (!asset || !/\.(png|jpe?g)$/i.test(asset.file)) throw new Error('Unknown asset');
      rel = asset.file;
      res.setHeader('Content-Type', /\.png$/i.test(rel) ? 'image/png' : 'image/jpeg');
      res.setHeader('X-VES-Chroma', asset.chromaKey ? '1' : '0');
    } catch { res.writeHead(404).end(); return; }
  }
  else if (url.startsWith('/scenes/')) { root = join(project, 'scenes'); rel = url.slice(8); }
  else if (url.startsWith('/vendor/')) {
    root = referenceVendor || vendor;
    rel = url.slice(8);
  }
  else if (url.startsWith('/shared/')) { root = SHARED; rel = url.slice(8); }
  else if (url === '/core/lib.js' || url === '/core/three/post.js') {
    root = SHARED;
    rel = url === '/core/lib.js' ? 'lib.js' : 'three-post.js';
  } else if (url.startsWith('/core/fonts/')) {
    root = join(SHARED, 'fonts');
    rel = url.slice(12);
  }
  if (!root) { res.writeHead(404).end(); return; }
  const path = normalize(join(root, decodeURIComponent(rel)));
  if (!path.startsWith(normalize(root) + (process.platform === 'win32' ? '\\' : '/'))) {
    res.writeHead(403).end(); return;
  }
  try {
    const data = await readFile(path);
    if (url.startsWith('/vendor/') && url.endsWith('.js')) vendorModules.add(rel);
    res.writeHead(200, { 'content-type': res.getHeader('Content-Type') || MIME[extname(path)] || 'application/octet-stream' }).end(data);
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

function angleMode() {
  if (process.env.VES_FORCE_SWIFTSHADER === '1') return 'swiftshader';
  if (process.platform === 'win32') return 'd3d11';
  if (process.platform === 'darwin') return 'metal';
  return 'default'; // Linux: ANGLE's own default backend (real GPU if present)
}

// CDP evaluates have no built-in timeout; a saturated GPU process can
// stall one indefinitely, so probe/ready evaluates get hard deadlines.
function withTimeout(promise, ms, onTimeout) {
  let timer;
  return Promise.race([promise,
    new Promise(res => { timer = setTimeout(() => res(onTimeout), ms); })])
    .finally(() => clearTimeout(timer));
}

async function launchBrowser(mode) {
  const flags = ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle',
    '--font-render-hinting=none', '--force-color-profile=srgb', '--ignore-gpu-blocklist',
    // Keep 2D rasterization on one backend throughout a render. Chromium
    // otherwise switches after repeated reads, changing antialiased edges.
    '--disable-accelerated-2d-canvas'];
  if (mode !== 'default') flags.push('--use-angle=' + mode);
  if (mode === 'swiftshader') flags.push('--enable-unsafe-swiftshader');
  else flags.push('--enable-gpu-rasterization');
  flags.push('--remote-debugging-port=0', `--window-size=${WIDTH},${HEIGHT}`, 'about:blank');
  const proc = spawn(chrome, flags, { stdio: ['ignore', 'pipe', 'pipe'] });
  const wsUrl = await new Promise((resolveP, reject) => {
    let buf = '';
    proc.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) resolveP(m[1]); });
    proc.on('exit', () => reject(new Error('chromium exited: ' + buf.slice(-500))));
    setTimeout(() => reject(new Error('chromium timeout: ' + buf.slice(-500))), 30000);
  });
  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pending = new Map(); const events = [];
  let notifyEvent = null;
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    else { events.push(msg); if (notifyEvent) { const n = notifyEvent; notifyEvent = null; n(); } }
  });
  const send = (method, params = {}, sessionId) => new Promise(resolveP => {
    const i = ++id; pending.set(i, resolveP);
    ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
  const S = (method, params) => send(method, params, sessionId);
  await S('Page.enable'); await S('Runtime.enable'); await S('Network.enable');
  await S('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  const blocked = [];
  await S('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  const fetchLoop = (async () => {
    for (;;) {
      const i = events.findIndex(e => e.method === 'Fetch.requestPaused');
      if (i < 0) { await new Promise(r => { notifyEvent = r; }); continue; }
      const e = events.splice(i, 1)[0];
      const url = e.params.request.url;
      if (url.startsWith('http://127.0.0.1:' + port + '/') || url.startsWith('data:') || url.startsWith('blob:'))
        await S('Fetch.continueRequest', { requestId: e.params.requestId });
      else {
        blocked.push(url);
        await S('Fetch.failRequest', { requestId: e.params.requestId, errorReason: 'BlockedByClient' });
      }
    }
  })();
  fetchLoop.catch(() => {});
  const evaluate = async expr => {
    const r = await S('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails)
      throw new Error(r.result.exceptionDetails.exception?.description || JSON.stringify(r.result.exceptionDetails).slice(0, 800));
    return r.result.result.value;
  };
  return { proc, ws, S, evaluate, blocked, mode,
    close() { try { ws.close(); } catch {} try { proc.kill(); } catch {} } };
}

let browser = await launchBrowser(angleMode());
// Probe WebGL before loading the scene: if the platform ANGLE backend
// cannot initialise WebGL at all, relaunch once on SwiftShader.
const glProbe = await withTimeout(browser.evaluate(`(() => {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return { ok: false, error: 'no webgl context' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return { ok: true,
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      version: gl.getParameter(gl.VERSION) };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
})()`), 30000, { ok: false, error: 'webgl probe timed out after 30s' });
let gpu = { angle: browser.mode, renderer: glProbe.renderer || null,
  webgl: glProbe.version || null, swiftshaderFallback: false };
if (!glProbe.ok && browser.mode !== 'swiftshader') {
  browser.close();
  browser = await launchBrowser('swiftshader');
  const retry = await withTimeout(browser.evaluate(`(() => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return { ok: false };
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return { ok: true, renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        version: gl.getParameter(gl.VERSION) };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  })()`), 30000, { ok: false, error: 'webgl probe timed out after 30s' });
  gpu = { angle: 'swiftshader', renderer: retry.renderer || null, webgl: retry.version || null,
    swiftshaderFallback: true, fallbackReason: glProbe.error || 'WebGL unavailable on ' + angleMode() };
}
const { proc, evaluate, blocked } = browser;
let pageCapture = false;

async function pageShot(t) {
  await evaluate(`(async () => { await window.render(${t}); window.__vesFlush(); })()`);
  const result = await browser.S('Page.captureScreenshot', {
    format: 'jpeg', quality: 92, fromSurface: true, captureBeyondViewport: false
  });
  if (!result.result?.data) throw new Error('Page capture failed at t=' + t);
  return Buffer.from(result.result.data, 'base64');
}

const watchdog = seg ? null : setTimeout(() => {
  console.error(`film render timed out after ${timeoutMs} ms (frame timeout)`);
  proc.kill(); process.exit(3);
}, timeoutMs * 4 + 30000);

let exitCode = 0;
let segmentTemp = null;
try {
  await browser.S('Page.addScriptToEvaluateOnNewDocument', { source: `
    addEventListener('webglcontextlost', e => {
  if (!e.target.dataset?.vesDisposed) window.__vesLost = e.target.id || 'canvas';
}, true);
    addEventListener('webglcontextrestored', () => { window.__vesLost = null; }, true);
  ` });
  await browser.S('Page.navigate', { url: `http://127.0.0.1:${port}/` });
  let ready = false;
  for (let i = 0; i < 150; i++) {
    const state = await withTimeout(
      evaluate('window.ERROR ? "error:" + window.ERROR : (window.__vesReady === true ? "ready" : "waiting")'),
      15000, 'waiting');
    if (state === 'ready') { ready = true; break; }
    if (state.startsWith('error:')) throw new Error('scene module failed to load: ' + state.slice(6, 1200));
    await new Promise(r => setTimeout(r, 200));
  }
  if (!ready) throw new Error('scene module never became READY (init/render contract)');
  const dur = await evaluate('window.DUR');
  const scenes = await evaluate('window.SCENES');
  const activeAdapter = await evaluate('window.__VES_ACTIVE_ADAPTER__ || null');
  pageCapture = await evaluate('window.__vesPageCapture');

  if (!seg) {
    await mkdir(outDir, { recursive: true });
    const frames = [];
    async function shot(t, name) {
      const t0 = Date.now();
      const frameWatch = setTimeout(() => {
        console.error(`frame at t=${t} exceeded ${timeoutMs} ms timeout`);
        proc.kill(); process.exit(3);
      }, timeoutMs);
      const buf = pageCapture ? await pageShot(t) : Buffer.from(await evaluate(
        `(async () => { await window.render(${t}); window.__vesFlush();`
        + ` return document.getElementById('gl').toDataURL('image/jpeg', 0.92).split(',')[1]; })()`), 'base64');
      clearTimeout(frameWatch);
      await writeFile(join(outDir, name), buf);
      const texts = await evaluate(`window.__vesTexts ? window.__vesTexts(${t}) : null`);
      const webgl = await evaluate('window.__VES_WEBGL_FRAME__ || null');
      frames.push({ t, file: name, sha256: createHash('sha256').update(buf).digest('hex'),
        ms: Date.now() - t0, ...(texts ? {texts} : {}),
        ...(webgl ? {webgl} : {}) });
    }
    const firstT = args.clip ? 0
      : Number(String(args.times || '0').split(',')[0]);
    await evaluate(`window.__vesWarmup(${firstT})`);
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
    console.log(JSON.stringify({ dur, scenes, frames, blocked, gpu, activeAdapter, vendorModules: [...vendorModules],
      orientation: ORIENTATION, width: WIDTH, height: HEIGHT }));
    exitCode = blocked.length ? 4 : 0;
  } else {
    exitCode = await runSegment(dur, scenes);
  }
} catch (e) {
  const msg = String(e && e.message || e);
  console.error(msg.startsWith('Error:') ? msg : 'Error: ' + msg);
  exitCode = e && e.exitCode ? e.exitCode : 1;
} finally {
  if (watchdog) clearTimeout(watchdog);
  if (segmentTemp) await unlink(segmentTemp).catch(() => {});
  browser.close();
  server.close();
}
process.exit(exitCode);

// ---- turbo segment ----------------------------------------------------
async function runSegment(dur, scenes) {
  const total0 = Date.now();
  const durationSec = seg.durationSec ?? (Number(dur) - seg.startSec);
  if (!(durationSec > 0))
    throw new Error(`segment duration must be > 0 (start-sec ${seg.startSec}, scene DUR ${dur})`);
  const canvasSize = await evaluate(
    `(() => { const c = document.getElementById('gl'); return [c.width, c.height]; })()`);
  if (canvasSize[0] !== WIDTH || canvasSize[1] !== HEIGHT)
    throw new Error(`segment mode needs a ${WIDTH}x${HEIGHT} canvas, scene canvas is ${canvasSize[0]}x${canvasSize[1]}`);

  // Frame plan: unique drawings on the unique-fps grid, each duplicated
  // onto the output fps grid with exact microsecond timestamps.
  const outputCount = Math.max(1, Math.round(durationSec * seg.fps));
  const uniqueCount = Math.ceil(outputCount * seg.uniqueFps / seg.fps);
  const startFrame = Math.round(seg.startSec * seg.fps);
  const clock = seg.clock || [{start: 0, end: dur, audioStart: 0, audioEnd: dur}];
  let sceneIndex = 0;
  const plan = [];
  for (let i = 0; i < uniqueCount; i++) {
    const outStart = Math.round(i * seg.fps / seg.uniqueFps);
    const outEnd = Math.min(outputCount, Math.round((i + 1) * seg.fps / seg.uniqueFps));
    const copies = [];
    for (let k = outStart; k < outEnd; k++)
      copies.push({ ts: Math.round(k * 1e6 / seg.fps),
        dur: Math.round((k + 1) * 1e6 / seg.fps) - Math.round(k * 1e6 / seg.fps) });
    const seconds = (startFrame + outStart) / seg.fps;
    while (sceneIndex < clock.length - 1 && seconds >= clock[sceneIndex].audioEnd) sceneIndex++;
    const span = clock[sceneIndex];
    // Each worker uses the absolute output frame, including across chunk cuts.
    let left = { audioSec: span.audioStart, at: 0 };
    let right = { audioSec: span.audioEnd, at: 1 };
    for (const cue of span.motionCues || []) {
      if (seconds < cue.audioSec) {
        right = cue;
        break;
      }
      left = cue;
    }
    const fraction = (seconds - left.audioSec) / (right.audioSec - left.audioSec);
    const progress = left.at + (right.at - left.at) * fraction;
    const t = span.start + (span.end - span.start) * Math.max(0, Math.min(progress, 1 - 1e-10));
    const frame = startFrame + outStart;
    const inspect = frame % Math.max(1, Math.round(seg.fps / 4)) === 0 ||
      frame === Math.ceil(span.audioStart * seg.fps - 1e-8) ||
      (span.motionCues || []).some(cue => Math.round(cue.audioSec * seg.fps) === frame);
    plan.push({ t, copies, frame, scene: sceneIndex, inspect });
  }

  // Route selection: probe WebCodecs first (unless forced jpeg).
  let route = 'jpeg', webcodecs = null, webcodecsConfig = null, fallbackReason = null;
  if (seg.encoder !== 'jpeg' && !pageCapture) {
    const probe = await withTimeout(evaluate(
      `window.__vesTurbo.probe(${JSON.stringify({ width: WIDTH, height: HEIGHT, framerate: seg.fps, bitrate: seg.bitrate })})`),
      60000, { ok: false, error: 'WebCodecs probe timed out after 60s', attempts: [] });
    if (probe.ok && (seg.encoder === 'webcodecs' ||
        (probe.hardwareAcceleration || probe.config.hardwareAcceleration) === 'prefer-hardware')) {
      // Measured in VM: software WebCodecs duplicating unique frames was
      // slower than JPEG + ffmpeg encoder; hardware WebCodecs (NVENC on
      // the Windows PC) is the fast path. Auto picks accordingly.
      route = 'webcodecs';
      webcodecs = { codec: probe.config.codec, hardwareAcceleration: probe.config.hardwareAcceleration,
        bitrate: seg.bitrate, latencyMode: 'quality', format: 'annexb', probeAttempts: probe.attempts };
      webcodecsConfig = probe.config;
    } else if (probe.ok) {
      fallbackReason = 'WebCodecs software-only here; JPEG + ffmpeg encoder measured faster';
    } else if (seg.encoder === 'webcodecs') {
      throw new Error('WebCodecs route forced but unavailable: ' + probe.error
        + (probe.attempts?.length ? ' [' + probe.attempts.join('; ') + ']' : ''));
    } else {
      fallbackReason = probe.error + (probe.attempts?.length ? ' [' + probe.attempts.join('; ') + ']' : '');
    }
  }

  // ffmpeg encoder for the jpeg route (webcodecs route only remuxes).
  let ffmpegEncoder = null;
  if (route === 'jpeg') {
    if (seg.ffmpegEncoder === 'auto') {
      ffmpegEncoder = await probeNvenc() ? 'h264_nvenc' : 'libx264';
    } else ffmpegEncoder = seg.ffmpegEncoder;
  }

  await mkdir(dirname(segmentPath), { recursive: true });
  segmentTemp = segmentPath + '.partial-' + process.pid + '.mp4';
  const timescale = String(Math.round(seg.fps * 1000));
  const ffArgs = route === 'webcodecs'
    ? ['-y', '-hide_banner', '-loglevel', 'error', '-fflags', '+genpts',
       '-framerate', String(seg.fps), '-f', 'h264', '-i', 'pipe:0',
       '-map', '0:v:0', '-c:v', 'copy',
       // setts forces exact CFR timestamps: the raw-h264 parser's own
       // POC-derived pts collapse after ~50 frames (observed in VM).
       '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0'
         + `,setts=ts=N/(${seg.fps}*TB):duration=1/(${seg.fps}*TB)`, 
       '-video_track_timescale', timescale, segmentTemp]
    : ['-y', '-hide_banner', '-loglevel', 'error',
       '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(seg.uniqueFps), '-i', 'pipe:0',
       '-map', '0:v:0', '-vf', `fps=${seg.fps},format=yuv420p`, '-frames:v', String(outputCount), '-fps_mode', 'cfr',
       '-c:v', ffmpegEncoder, ...encoderParams(ffmpegEncoder, seg.bitrate),
       '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
       '-video_track_timescale', timescale, segmentTemp];
  const ff = spawn(seg.ffmpeg, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffStderr = '';
  ff.stderr.on('data', d => { ffStderr = (ffStderr + d).slice(-4000); });
  const ffDone = new Promise((res, rej) => {
    ff.on('error', e => rej(new Error(`ffmpeg failed to start (${seg.ffmpeg}): ${e.message}`)));
    ff.on('close', code => res(code));
  });
  sink = { stream: ff.stdin, bytes: 0, error: null, nextSeq: 0, duplicates: 0 };
  ff.stdin.on('error', e => { sink.error = sink.error || e; });

  let pageStats;
  try {
    if (route === 'webcodecs')
      await evaluate(`window.__vesTurbo.start(${JSON.stringify(webcodecsConfig)})`);
    else
      await evaluate('window.__vesTurbo.startJpeg()');
    await evaluate(`window.__vesWarmup(${plan[0].t})`);
    if (pageCapture) {
      const started = Date.now();
      for (const frame of plan) {
        const jpeg = await pageShot(frame.t);
        if (frame.inspect) await evaluate(`window.__vesTurbo.sample(${JSON.stringify(frame)})`);
        await new Promise((resolve, reject) => ff.stdin.write(jpeg, err => err ? reject(err) : resolve()));
      }
      pageStats = { renderMs: Date.now() - started, captureMs: 0, uniqueFrames: plan.length,
        outputFrames: outputCount, postBytes: ff.stdin.bytesWritten, chunks: plan.length,
        samples: await evaluate('window.__vesTurbo.samples') };
    } else {
      const batchSize = 12;
      for (let i = 0; i < plan.length; i += batchSize) {
        const batch = plan.slice(i, i + batchSize);
        const deadline = timeoutMs * batch.length + 60000;
        let timer;
        try {
          await Promise.race([
            evaluate(`window.__vesTurbo.batch(${JSON.stringify(route)}, ${seg.jpegQuality}, ${JSON.stringify(batch)})`),
            new Promise((_, rej) => { timer = setTimeout(() => {
              const e = new Error(`segment batch at t=${batch[0].t} exceeded ${deadline} ms `
                + `(${timeoutMs} ms/frame budget)`);
              e.exitCode = 3; rej(e);
            }, deadline); }),
          ]);
        } finally { clearTimeout(timer); }
      }
      pageStats = await evaluate(`window.__vesTurbo.finish(${JSON.stringify(route)})`);
    }
  } catch (e) {
    try { ff.kill('SIGKILL'); } catch {}
    await ffDone.catch(() => {});
    sink = null;
    throw e;
  }
  const finalize0 = Date.now();
  sink = null;
  ff.stdin.end();
  const ffCode = await ffDone;
  const ffmpegFinalizeMs = Date.now() - finalize0;
  if (ffCode !== 0)
    throw new Error(`ffmpeg (${route} route${ffmpegEncoder ? ', ' + ffmpegEncoder : ''}) exited ${ffCode}: `
      + ffStderr.trim().slice(-800));

  const totalMs = Date.now() - total0;
  const segment = {
    file: segmentPath, startSec: seg.startSec, durationSec,
    actualDurationSec: outputCount / seg.fps,
    fps: seg.fps, uniqueFps: seg.uniqueFps,
    uniqueFrames: pageStats.uniqueFrames, outputFrames: pageStats.outputFrames,
    width: WIDTH, height: HEIGHT, orientation: ORIENTATION, pixFmt: 'yuv420p',
    route,
    encoder: route === 'webcodecs'
      ? `webcodecs ${webcodecs.codec} (${webcodecs.hardwareAcceleration})`
      : ffmpegEncoder,
    ffmpegEncoder, webcodecs, fallbackReason,
    jpegQuality: route === 'jpeg' ? seg.jpegQuality : null,
    samples: pageStats.samples,
    streamBytes: pageStats.postBytes, streamChunks: pageStats.chunks,
    timingsMs: { render: Math.round(pageStats.renderMs),
      captureEncode: Math.round(pageStats.captureMs),
      ffmpegFinalize: ffmpegFinalizeMs, total: totalMs },
    realtimeFactor: Number((durationSec / (totalMs / 1000)).toFixed(2)),
  };
  if (blocked.length) {
    await unlink(segmentTemp).catch(() => {});
    segmentTemp = null;
    segment.file = null;
    console.log(JSON.stringify({ dur, scenes, segment, blocked, gpu,
      orientation: ORIENTATION, width: WIDTH, height: HEIGHT }));
    return 4;
  }
  await rename(segmentTemp, segmentPath);
  segmentTemp = null;
  console.log(JSON.stringify({ dur, scenes, segment, blocked, gpu }));
  return 0;
}

function encoderParams(name, bitrate = Math.round(WIDTH * HEIGHT * 24 * 0.030)) {
  // Keyframe only at segment start, no B-frames: concat -c copy safe.
  // Compact capped VBR: average = bitrate, maxrate 1.4x, bufsize 2.8x
  // (was uncapped cq/crf 20). Same target every segment, so concat
  // stream-copy keeps the budget; final captions re-encode reuses it.
  const capped = ['-b:v', String(bitrate), '-maxrate', String(Math.round(bitrate * 1.4)),
    '-bufsize', String(Math.round(bitrate * 2.8))];
  if (name.includes('nvenc'))
    return ['-preset', 'p6', '-tune', 'hq', '-rc', 'vbr', ...capped,
      '-multipass', 'fullres', '-rc-lookahead', '32',
      '-spatial-aq', '1', '-temporal-aq', '1',
      '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', '100000', '-bf', '0', '-no-scenecut', '1'];
  if (name === 'libx264')
    return ['-preset', 'medium', ...capped,
      '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', '100000', '-sc_threshold', '0', '-bf', '0'];
  if (name.includes('qsv'))
    return ['-preset', 'medium', ...capped, '-look_ahead', '1',
      '-pix_fmt', 'yuv420p', '-g', '100000', '-bf', '0'];
  if (name.includes('amf'))
    return ['-quality', 'balanced', '-rc', 'vbr_peak', ...capped,
      '-pix_fmt', 'yuv420p', '-g', '100000', '-bf', '0'];
  return [...capped, '-pix_fmt', 'yuv420p', '-g', '100000'];
}

async function probeNvenc() {
  return new Promise(res => {
    const p = spawn(seg.ffmpeg, ['-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', `testsrc2=size=${WIDTH}x${HEIGHT}:rate=24`,
      '-frames:v', '3', '-c:v', 'h264_nvenc', ...encoderParams('h264_nvenc'), '-f', 'null', '-'],
      { stdio: 'ignore' });
    const timer = setTimeout(() => { try { p.kill('SIGKILL'); } catch {} res(false); }, 15000);
    p.on('error', () => { clearTimeout(timer); res(false); });
    p.on('close', code => { clearTimeout(timer); res(code === 0); });
  });
}
