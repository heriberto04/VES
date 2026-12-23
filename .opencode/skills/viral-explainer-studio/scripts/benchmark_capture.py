#!/usr/bin/env python3
"""Capture-route benchmark for the VES render engine (front D: alternatives
to Chromium). Measures, at 1920x1080 on a synthetic but representative
scene (gradients, pattern hatch, ~140 shapes, shadows, text, caption bar),
the per-frame cost of every realistic local capture route:

  Canvas2D (Fast mode, 95/96 adapters):
    draw only / toDataURL in-page / toDataURL over CDP per frame (current
    production route) / toBlob in-page / JPEG binary POST to loopback
    (discard and -> ffmpeg mjpeg pipe) / getImageData in-page / raw RGBA
    POST (discard and -> ffmpeg rawvideo) / WebCodecs VideoEncoder (AVC) /
    CDP Page.captureScreenshot JPEG. POST routes also run 4-in-flight.
  WebGL2 (Film mode proxy: fullscreen NPR-ish hatch shader, SwiftShader
    when no GPU): draw only / toDataURL (current film route) /
    readPixels + raw POST / WebCodecs.
  Python PIL/numpy: same-ish scene drawn with ImageDraw + numpy gradient,
    JPEG encode and raw bytes (CPU ceiling reference only).
  ffmpeg encode-only ceiling (lavfi testsrc2 -> libx264).

No network beyond 127.0.0.1 loopback. No packages installed: Python stdlib
(+ optional PIL/numpy if present), Node >= 22 (global WebSocket/fetch) as
the CDP driver, a local Chromium (Playwright cache or system Chrome/Edge),
and ffmpeg. Prototypes and temp files live in /tmp.

Usage:
  python3 benchmark_capture.py [--frames 48] [--warmup 8]
      [--chrome /path/to/chrome] [--swiftshader] [--skip-pil]
      [--skip-ffmpeg-ceiling] [--json /tmp/out.json]

Results print as a table and (with --json) as JSON. ms/frame is wall time
for the whole route (draw + capture + transfer + ffmpeg flush where the
route includes ffmpeg) divided by frames; in-page sub-timings are reported
where the route can measure them. Compare routes, not absolutes: absolute
numbers move with machine load.
"""
import argparse, base64, io, json, os, shutil, subprocess, sys, tempfile
import threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs

W, H = 1920, 1080

# ---------------------------------------------------------------- page ---
# Synthetic scene shared by every route. Deterministic (seeded RNG), frame
# index moves shapes so encoders see realistic inter-frame change.
PAGE = r"""<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}</style>
</head><body>
<canvas id="c" width="1920" height="1080"></canvas>
<canvas id="gl" width="1920" height="1080" style="display:none"></canvas>
<script>
const W=1920,H=1080;
const cv=document.getElementById('c'), ctx=cv.getContext('2d');
// pre-rendered hatch/grain tile (adapters do this: chalkboard, crayon...)
const tile=document.createElement('canvas'); tile.width=tile.height=160;
{ const g=tile.getContext('2d'); let s=4212;
  for(let i=0;i<2600;i++){ s=(Math.imul(s,1664525)+1013904223)>>>0;
    g.fillStyle=i%4?'rgba(255,255,255,.045)':'rgba(0,0,0,.09)';
    g.fillRect(s%160,(s>>>16)%160,1,1);} }
const hatch=document.createElement('canvas'); hatch.width=hatch.height=24;
{ const g=hatch.getContext('2d'); g.strokeStyle='rgba(20,16,8,.35)'; g.lineWidth=2;
  g.beginPath(); g.moveTo(-6,30); g.lineTo(30,-6); g.stroke(); }
function rng(seed){ let s=seed>>>0; return ()=>{ s=(Math.imul(s,1664525)+1013904223)>>>0; return s/4294967296; }; }
const COLORS=['#e4572e','#2e9e5b','#f2b705','#2456a6','#e9e9d6','#7a4fa3','#0e7c86'];
window.drawScene=function(f){
  const r=rng(1234), t=f/30;
  const bg=ctx.createLinearGradient(0,0,W,H);
  bg.addColorStop(0,'#1c312a'); bg.addColorStop(.55,'#2a453b'); bg.addColorStop(1,'#101d2e');
  ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);
  const rg=ctx.createRadialGradient(W*.7,H*.3,0,W*.7,H*.3,W*.45);
  rg.addColorStop(0,'rgba(242,183,5,.28)'); rg.addColorStop(1,'rgba(242,183,5,0)');
  ctx.fillStyle=rg; ctx.fillRect(0,0,W,H);
  ctx.fillStyle=ctx.createPattern(tile,'repeat'); ctx.fillRect(0,0,W,H);
  // hatch band
  ctx.save(); ctx.beginPath(); ctx.rect(0,H*.62,W,H*.2); ctx.clip();
  ctx.fillStyle=ctx.createPattern(hatch,'repeat'); ctx.fillRect(0,H*.62,W,H*.2); ctx.restore();
  // shapes: circles/ellipses/roundRects, some shadowed, moving with t
  for(let i=0;i<110;i++){
    const x=r()*W+Math.sin(t*1.7+i)*26, y=r()*H*.82+Math.cos(t*1.3+i*2)*18;
    const rad=14+r()*90; ctx.fillStyle=COLORS[i%COLORS.length];
    ctx.globalAlpha=.55+r()*.45;
    if(i%9===0){ ctx.shadowColor='rgba(0,0,0,.6)'; ctx.shadowBlur=18; ctx.shadowOffsetY=6; }
    ctx.beginPath();
    if(i%3===0) ctx.ellipse(x,y,rad,rad*.62,r()*3,0,7);
    else if(i%3===1) ctx.arc(x,y,rad*.7,0,7);
    else ctx.roundRect(x-rad,y-rad*.5,rad*2,rad,12);
    if(i%4===0){ ctx.lineWidth=3+r()*5; ctx.strokeStyle=COLORS[(i+2)%COLORS.length]; ctx.stroke(); }
    else ctx.fill();
    ctx.shadowBlur=0; ctx.shadowOffsetY=0;
  }
  ctx.globalAlpha=1;
  // scribble hatch strokes (crayon-ish)
  ctx.lineWidth=2.2;
  for(let i=0;i<260;i++){
    const x=r()*W, y=H*.55+r()*H*.3, a=r()*Math.PI, l=18+r()*46;
    ctx.strokeStyle=COLORS[i%COLORS.length]; ctx.globalAlpha=.35;
    ctx.beginPath(); ctx.moveTo(x,y);
    ctx.lineTo(x+Math.cos(a)*l+Math.sin(t*3+i)*4, y+Math.sin(a)*l); ctx.stroke();
  }
  ctx.globalAlpha=1;
  // text block with measureText wrapping
  ctx.fillStyle='#f4f1e4'; ctx.textAlign='left';
  ctx.font='800 64px sans-serif';
  ctx.fillText('Why the tides follow the Moon',90,130);
  ctx.font='600 34px Georgia, serif';
  const words='gravity pulls the ocean toward the Moon and the far side lags behind forming two bulges'.split(' ');
  let line='',ly=200;
  for(const w of words){ if(ctx.measureText(line+w).width>980){ ctx.fillText(line,90,ly); ly+=46; line=''; } line+=w+' '; }
  ctx.fillText(line,90,ly);
  ctx.font='700 30px monospace'; ctx.fillStyle='#f2b705';
  ctx.fillText('frame '+f+'  t='+t.toFixed(2)+'s',90,H*.6);
  // caption bar (burned captions live on this canvas in production)
  ctx.font='800 52px sans-serif'; ctx.textAlign='center';
  const cap='the far side lags behind, so the water bulges there too';
  const cw=ctx.measureText(cap).width;
  ctx.fillStyle='rgba(0,0,0,.55)'; ctx.beginPath();
  ctx.roundRect(W/2-cw/2-28,H-150,cw+56,84,16); ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,.95)'; ctx.lineWidth=7;
  ctx.shadowColor='rgba(0,0,0,.75)'; ctx.shadowBlur=10; ctx.shadowOffsetY=3;
  ctx.strokeText(cap,W/2,H-92);
  ctx.fillStyle='#ffffff'; ctx.fillText(cap,W/2,H-92);
  ctx.shadowBlur=0; ctx.shadowOffsetY=0;
};
// ---- WebGL2 proxy scene: fullscreen fragment shader with hatch + shapes --
const glc=document.getElementById('gl');
const gl=glc.getContext('webgl2',{preserveDrawingBuffer:true,premultipliedAlpha:false,antialias:false,alpha:false});
window.glOk=!!gl;
if(gl){
  const vs='#version 300 es\nlayout(location=0) in vec2 p; void main(){gl_Position=vec4(p,0.,1.);}';
  const fs=`#version 300 es
  precision highp float; uniform float uT; out vec4 o;
  float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  void main(){
    vec2 uv=gl_FragCoord.xy/vec2(1920.,1080.);
    vec3 col=mix(vec3(.11,.19,.16),vec3(.06,.11,.18),uv.y);
    col+=vec3(.35,.25,.02)*smoothstep(.7,.0,distance(uv,vec2(.7,.75)));
    for(int i=0;i<10;i++){
      float fi=float(i);
      vec2 c=vec2(hash(vec2(fi,1.)),hash(vec2(fi,2.))*.85);
      c+=vec2(sin(uT*1.7+fi)*.014,cos(uT*1.3+fi*2.)*.017);
      float d=distance(uv*vec2(1.78,1.),c*vec2(1.78,1.));
      float rad=.03+hash(vec2(fi,3.))*.09;
      vec3 sc=vec3(hash(vec2(fi,4.)),hash(vec2(fi,5.)),hash(vec2(fi,6.)));
      col=mix(col,sc,smoothstep(rad,rad-.004,d)*.85);
      col=mix(col,sc*.6,smoothstep(.006,.0,abs(d-rad))*.9);
    }
    float hatch=step(.5,fract((gl_FragCoord.x+gl_FragCoord.y)/9.));
    col*=1.-.16*hatch*smoothstep(.62,.66,uv.y)*smoothstep(.86,.82,uv.y);
    col+=(hash(gl_FragCoord.xy)-.5)*.07;              // paper grain
    o=vec4(col,1.);
  }`;
  const sh=(type,src)=>{ const s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s); return s; };
  const prog=gl.createProgram();
  gl.attachShader(prog,sh(gl.VERTEX_SHADER,vs));
  gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,fs));
  gl.linkProgram(prog); gl.useProgram(prog);
  const buf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.viewport(0,0,W,H);
  const uT=gl.getUniformLocation(prog,'uT');
  window.drawGL=function(f){ gl.uniform1f(uT,f/30); gl.drawArrays(gl.TRIANGLES,0,3); };
  window.glFinish=function(){ gl.finish(); };
  window.glRead=function(){ const px=new Uint8Array(W*H*4);
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px); return px; };
}
window.probe=async function(){
  const out={videoEncoder:typeof VideoEncoder!=='undefined',
             videoFrame:typeof VideoFrame!=='undefined',
             offscreenCanvas:typeof OffscreenCanvas!=='undefined',
             webgpu:!!navigator.gpu, glOk:window.glOk, configs:{}};
  if(out.videoEncoder){
    for(const codec of ['avc1.640028','avc1.4D4028','avc1.420028','vp09.00.10.08','av01.0.08M.08'])
      for(const hw of ['prefer-hardware','prefer-software','no-preference']){
        try{ const r=await VideoEncoder.isConfigSupported(
          {codec,width:W,height:H,bitrate:12_000_000,framerate:24,hardwareAcceleration:hw});
          out.configs[codec+'/'+hw]=!!r.supported;
        }catch(e){ out.configs[codec+'/'+hw]='error:'+e.name; }
      }
  }
  if(navigator.gpu){ try{ const a=await Promise.race([navigator.gpu.requestAdapter(),new Promise(r=>setTimeout(()=>r('timeout'),8000))]);
    out.webgpuAdapter=(a&&a!=='timeout')?{vendor:a.info?.vendor||'',architecture:a.info?.architecture||'',
      isFallbackAdapter:!!a.info?.isFallbackAdapter}:(a==='timeout'?'timeout':null);
  }catch(e){ out.webgpuAdapter='error:'+e.message; } }
  return out;
};
</script></body></html>"""

# ------------------------------------------------------------- node CDP --
NODE_DRIVER = r"""
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
const [port, framesN, warmupN, chromeArg, swift] = process.argv.slice(2);
const N = Number(framesN), WARM = Number(warmupN);
const BASE = `http://127.0.0.1:${port}`;
function findChrome(){
  if (chromeArg && chromeArg !== '-') return chromeArg;
  if (process.env.VES_BROWSER_EXECUTABLE) return process.env.VES_BROWSER_EXECUTABLE;
  try{ const cache = join(homedir(), '.cache/ms-playwright');
    for (const name of readdirSync(cache).sort().reverse())
      if (name.startsWith('chromium'))
        for (const rel of ['chrome-linux64/chrome','chrome-linux/chrome','chrome-win/chrome.exe'])
          { const p = join(cache, name, rel); if (existsSync(p)) return p; }
  }catch{}
  for (const p of ['/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'])
    if (existsSync(p)) return p;
  return null;
}
const chrome = findChrome();
if (!chrome) { console.error('no Chromium found'); process.exit(2); }
const flags = ['--headless=new','--no-sandbox','--disable-dev-shm-usage',
  '--force-color-profile=srgb','--font-render-hinting=none',
  '--enable-unsafe-swiftshader',  // software WebGL fallback when no GPU
  '--remote-debugging-port=0','--window-size=1920,1080'];
if (swift === '1') flags.push('--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader');
flags.push('about:blank');
const proc = spawn(chrome, flags, { stdio: ['ignore','pipe','pipe'] });
const wsUrl = await new Promise((res, rej) => { let buf='';
  proc.stderr.on('data', d => { buf += d;
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); });
  proc.on('exit', () => rej(new Error('chromium exited: ' + buf.slice(-400))));
  setTimeout(() => rej(new Error('chromium timeout')), 30000); });
const ws = new WebSocket(wsUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map();
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}, sessionId) => new Promise(res => {
  const i = ++id; pending.set(i, res);
  ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) })); });
const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
const S = (m, p) => send(m, p, sessionId);
await S('Page.enable'); await S('Runtime.enable');
await S('Emulation.setDeviceMetricsOverride',
  { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await S('Page.navigate', { url: BASE + '/' });
const evaluate = async expr => {
  const r = await S('Runtime.evaluate',
    { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails)
    throw new Error(r.result.exceptionDetails.exception?.description || 'evaluate failed');
  return r.result.result.value; };
for (let i = 0; i < 100; i++) {
  if (await evaluate('typeof window.drawScene === "function"')) break;
  await new Promise(r => setTimeout(r, 100)); }
const results = {};
results._chrome = chrome;
results._probe = await evaluate('window.probe()');
try { const info = await send('SystemInfo.getInfo');
  results._gpu = { devices: (info.result.gpu.devices||[]).map(d => d.deviceString),
    featureStatus: Object.fromEntries(Object.entries(info.result.gpu.featureStatus||{})
      .filter(([k]) => ['2d_canvas','gpu_compositing','webgl','webgpu'].includes(k))) };
} catch {}
// In-page route runner: `body(f)` runs per frame; returns timings.
async function inPage(name, bodySrc) {
  console.error('route', name);
  const r = await Promise.race([evaluate(`(async () => {
    const body = ${bodySrc};
    window.__warm = true;
    for (let f = 0; f < ${WARM}; f++) await body(f);
    window.__warm = false;
    let bytes = 0; const t0 = performance.now();
    for (let f = 0; f < ${N}; f++) bytes += (await body(f)) || 0;
    return { msPerFrame: (performance.now() - t0) / ${N}, bytesPerFrame: bytes / ${N} };
  })()`),
    new Promise((_, rej) => setTimeout(() => rej(new Error('route timeout: ' + name)), 180000))]);
  results[name] = r;
}
const post = (route, sink) => `
  await fetch('/begin?route=${route}&sink=${sink}', { method: 'POST' });`;
const postEnd = route => `
  await fetch('/end?route=${route}', { method: 'POST' });`;
// 1 draw only
await inPage('canvas_draw_only', `f => { drawScene(f); return 0; }`);
// 2 toDataURL in-page (encode cost, no transfer)
await inPage('canvas_toDataURL_inpage',
  `f => { drawScene(f); return document.getElementById('c').toDataURL('image/jpeg', .92).length; }`);
// 3 current production route: per-frame CDP evaluate returning base64
{
  for (let f = 0; f < WARM; f++)
    await evaluate(`drawScene(${f}); document.getElementById('c').toDataURL('image/jpeg', .92).split(',')[1]`);
  let bytes = 0; const t0 = Date.now();
  for (let f = 0; f < N; f++) {
    const b64 = await evaluate(
      `drawScene(${f}); document.getElementById('c').toDataURL('image/jpeg', .92).split(',')[1]`);
    bytes += Buffer.from(b64, 'base64').length;   // what render_video.py does
  }
  results.canvas_toDataURL_cdp_current =
    { msPerFrame: (Date.now() - t0) / N, bytesPerFrame: bytes / N };
}
// 4 toBlob in-page
await inPage('canvas_toBlob_inpage', `f => new Promise(res => {
  drawScene(f);
  document.getElementById('c').toBlob(b => res(b.size), 'image/jpeg', .92); })`);
// 5/6 JPEG binary POST (discard / ffmpeg), sequential and 4-in-flight
for (const [name, sink, conc] of [['canvas_jpeg_post_discard','discard',1],
    ['canvas_jpeg_post_ffmpeg_x264veryfast','mjpeg',1],
    ['canvas_jpeg_post_discard_x4','discard',4]]) {
  await inPage(name, `async f => {
    if (window.__warm) { drawScene(f); return 0; }
    if (f === 0) { ${post(name, sink)} window.__inflight = []; }
    drawScene(f);
    const blob = await new Promise(r =>
      document.getElementById('c').toBlob(r, 'image/jpeg', .92));
    const buf = await blob.arrayBuffer();
    const p = fetch('/frame?route=${name}', { method: 'POST', body: buf })
      .then(r => r.text());
    if (${conc} > 1) { window.__inflight.push(p);
      if (window.__inflight.length >= ${conc}) await window.__inflight.shift(); }
    else await p;
    if (f === ${N} - 1) { await Promise.all(window.__inflight || []); ${postEnd(name)} }
    return buf.byteLength; }`);
}
// 7 getImageData in-page
await inPage('canvas_getImageData_inpage',
  `f => { drawScene(f); return ctx.getImageData(0,0,1920,1080).data.byteLength; }`);
// 8/9 raw RGBA POST (discard / ffmpeg rawvideo), sequential and 4-in-flight
for (const [name, sink, conc] of [['canvas_raw_post_discard','discard',1],
    ['canvas_raw_post_ffmpeg_x264veryfast','raw',1],
    ['canvas_raw_post_discard_x4','discard',4]]) {
  await inPage(name, `async f => {
    if (window.__warm) { drawScene(f); return 0; }
    if (f === 0) { ${post(name, sink)} window.__inflight = []; }
    drawScene(f);
    const data = ctx.getImageData(0,0,1920,1080).data;
    const p = fetch('/frame?route=${name}', { method: 'POST', body: data })
      .then(r => r.text());
    if (${conc} > 1) { window.__inflight.push(p);
      if (window.__inflight.length >= ${conc}) await window.__inflight.shift(); }
    else await p;
    if (f === ${N} - 1) { await Promise.all(window.__inflight || []); ${postEnd(name)} }
    return data.byteLength; }`);
}
// 10 WebCodecs VideoEncoder from canvas (chunks counted, not muxed)
await inPage('canvas_webcodecs_avc', `async f => {
  if (window.__warm) { drawScene(f); return 0; }
  if (f === 0) {
    window.__encBytes = 0; window.__encErr = null;
    const cfg = { codec: 'avc1.640028', width: 1920, height: 1080,
      bitrate: 12_000_000, framerate: 24, latencyMode: 'realtime' };
    const sup = await VideoEncoder.isConfigSupported(cfg).catch(() => null);
    if (!sup?.supported) { window.__encErr = 'config unsupported'; }
    else window.__enc = new VideoEncoder({
      output: c => { window.__encBytes += c.byteLength; },
      error: e => { window.__encErr = String(e); } });
    if (window.__enc) window.__enc.configure(cfg);
  }
  if (!window.__enc) return 0;
  drawScene(f);
  const vf = new VideoFrame(document.getElementById('c'),
    { timestamp: f * 33333, duration: 33333 });
  window.__enc.encode(vf, { keyFrame: f % 60 === 0 }); vf.close();
  while (window.__enc.encodeQueueSize > 4)
    await new Promise(r => setTimeout(r, 1));
  if (f === ${N} - 1) { await window.__enc.flush(); window.__enc.close();
    const b = window.__encBytes; window.__enc = null; return b; }
  return 0; }`);
if (results.canvas_webcodecs_avc.bytesPerFrame === 0)
  results.canvas_webcodecs_avc.note = 'no chunks: encoder unsupported or error (see probe)';
// 11 CDP screenshot JPEG (draw via evaluate, capture via CDP)
{
  for (let f = 0; f < WARM; f++) {
    await evaluate(`drawScene(${f})`);
    await S('Page.captureScreenshot', { format: 'jpeg', quality: 92 }); }
  let bytes = 0; const t0 = Date.now();
  for (let f = 0; f < N; f++) {
    await evaluate(`drawScene(${f})`);
    const r = await S('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    bytes += Buffer.from(r.result.data, 'base64').length; }
  results.canvas_screenshot_cdp =
    { msPerFrame: (Date.now() - t0) / N, bytesPerFrame: bytes / N };
}
// ---- WebGL routes (Film proxy) ----
await evaluate(`document.getElementById('c').style.display='none';
                document.getElementById('gl').style.display='block';`);
await inPage('gl_draw_only', `f => { drawGL(f); glFinish(); return 0; }`);
await inPage('gl_toDataURL_inpage',
  `f => { drawGL(f); return document.getElementById('gl').toDataURL('image/jpeg', .88).length; }`);
{
  for (let f = 0; f < WARM; f++)
    await evaluate(`drawGL(${f}); document.getElementById('gl').toDataURL('image/jpeg', .88).split(',')[1]`);
  let bytes = 0; const t0 = Date.now();
  for (let f = 0; f < N; f++) {
    const b64 = await evaluate(
      `drawGL(${f}); document.getElementById('gl').toDataURL('image/jpeg', .88).split(',')[1]`);
    bytes += Buffer.from(b64, 'base64').length; }
  results.gl_toDataURL_cdp_current =
    { msPerFrame: (Date.now() - t0) / N, bytesPerFrame: bytes / N };
}
await inPage('gl_readPixels_post_discard', `async f => {
  if (window.__warm) { drawGL(f); return 0; }
  if (f === 0) { ${post('gl_readPixels_post_discard', 'discard')} }
  drawGL(f);
  const px = glRead();
  await fetch('/frame?route=gl_readPixels_post_discard',
    { method: 'POST', body: px }).then(r => r.text());
  if (f === ${N} - 1) { ${postEnd('gl_readPixels_post_discard')} }
  return px.byteLength; }`);
await inPage('gl_webcodecs_avc', `async f => {
  if (window.__warm) { drawGL(f); return 0; }
  if (f === 0) {
    window.__encBytes = 0;
    const cfg = { codec: 'avc1.640028', width: 1920, height: 1080,
      bitrate: 12_000_000, framerate: 24, latencyMode: 'realtime' };
    const sup = await VideoEncoder.isConfigSupported(cfg).catch(() => null);
    if (sup?.supported) { window.__enc = new VideoEncoder({
      output: c => { window.__encBytes += c.byteLength; }, error: () => {} });
      window.__enc.configure(cfg); }
  }
  if (!window.__enc) return 0;
  drawGL(f);
  const vf = new VideoFrame(document.getElementById('gl'),
    { timestamp: f * 33333, duration: 33333 });
  window.__enc.encode(vf, { keyFrame: f % 60 === 0 }); vf.close();
  while (window.__enc.encodeQueueSize > 4)
    await new Promise(r => setTimeout(r, 1));
  if (f === ${N} - 1) { await window.__enc.flush(); window.__enc.close();
    const b = window.__encBytes; window.__enc = null; return b; }
  return 0; }`);
console.log(JSON.stringify(results));
ws.close(); proc.kill(); process.exit(0);
"""

# ------------------------------------------------------------ sinks ------
class Sink:
    """One route's frame sink: discard, or an ffmpeg process stdin."""
    def __init__(self, kind, tmpdir):
        self.kind, self.bytes, self.frames = kind, 0, 0
        self.proc = None
        self.out = None
        if kind in ("mjpeg", "raw"):
            self.out = Path(tmpdir) / f"sink-{id(self)}.mp4"
            if kind == "mjpeg":
                cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe",
                       "-framerate", "24", "-c:v", "mjpeg", "-i", "-"]
            else:
                cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo",
                       "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-framerate", "24",
                       "-i", "-"]
            cmd += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
                    "-pix_fmt", "yuv420p", str(self.out)]
            self.proc = subprocess.Popen(cmd, stdin=subprocess.PIPE,
                                         stderr=subprocess.PIPE)
        self.t0 = time.perf_counter()
        self.wall = None
        self.ffmpeg_rc = None

    def write(self, data):
        self.bytes += len(data); self.frames += 1
        if self.proc:
            self.proc.stdin.write(data)   # blocks = honest backpressure

    def close(self):
        if self.proc:
            self.proc.stdin.close()
            self.ffmpeg_rc = self.proc.wait()
        self.wall = time.perf_counter() - self.t0


SINKS = {}
TMPDIR = tempfile.mkdtemp(prefix="ves-capture-bench-")


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):  # quiet
        pass

    def do_GET(self):
        if urlparse(self.path).path == "/":
            body = PAGE.encode()
            self.send_response(200)
            self.send_header("content-type", "text/html")
            self.send_header("content-length", str(len(body)))
            self.end_headers(); self.wfile.write(body)
        else:
            self.send_response(404); self.end_headers()

    def do_POST(self):
        u = urlparse(self.path); q = parse_qs(u.query)
        route = q.get("route", ["?"])[0]
        length = int(self.headers.get("content-length") or 0)
        data = self.rfile.read(length) if length else b""
        if u.path == "/begin":
            SINKS[route] = Sink(q.get("sink", ["discard"])[0], TMPDIR)
        elif u.path == "/frame":
            SINKS[route].write(data)
        elif u.path == "/end":
            SINKS[route].close()
        self.send_response(200)
        self.send_header("content-length", "2"); self.end_headers()
        self.wfile.write(b"ok")


# ------------------------------------------------------------- PIL -------
def pil_routes(frames):
    """CPU ceiling reference: numpy gradient + PIL shapes/text/hatch."""
    try:
        import numpy as np
        from PIL import Image, ImageDraw, ImageFont
    except ImportError as e:
        return {"pil": {"note": f"PIL/numpy unavailable: {e}"}}
    font_paths = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
                  "C:/Windows/Fonts/arialbd.ttf"]
    font_path = next((p for p in font_paths if os.path.exists(p)), None)
    big = ImageFont.truetype(font_path, 64) if font_path else ImageFont.load_default()
    cap = ImageFont.truetype(font_path, 52) if font_path else ImageFont.load_default()
    # vertical gradient base via numpy (computed once, like a cached plate)
    grad = np.zeros((H, W, 3), dtype=np.uint8)
    top = np.array([28, 49, 42]); bot = np.array([16, 29, 46])
    for y in range(H):
        grad[y, :, :] = top + (bot - top) * (y / H)
    base = Image.fromarray(grad)
    colors = [(228, 87, 46), (46, 158, 91), (242, 183, 5), (36, 86, 166),
              (233, 233, 214), (122, 79, 163), (14, 124, 134)]
    import random
    def draw(f):
        img = base.copy(); d = ImageDraw.Draw(img, "RGBA")
        r = random.Random(1234)
        for i in range(140):
            x, y = r.random() * W, r.random() * H * .82
            rad = 14 + r.random() * 90
            d.ellipse([x - rad, y - rad * .62, x + rad, y + rad * .62],
                      fill=colors[i % len(colors)] + (200,))
        for i in range(420):  # hatch strokes
            x, y = r.random() * W, H * .55 + r.random() * H * .3
            d.line([x, y, x + 30, y + 14], fill=colors[i % len(colors)] + (90,), width=2)
        d.text((90, 90), "Why the tides follow the Moon", font=big, fill=(244, 241, 228))
        d.text((W // 2, H - 120), "the far side lags behind, so the water bulges there too",
               font=cap, fill=(255, 255, 255), anchor="mm",
               stroke_width=3, stroke_fill=(0, 0, 0))
        return img
    out = {}
    for name, encode in [
            ("pil_draw_only", lambda img: 0),
            ("pil_draw_jpeg_q92", lambda img: len(_jpeg(img))),
            ("pil_draw_raw_rgba", lambda img: len(img.convert("RGBA").tobytes()))]:
        for f in range(3):
            encode(draw(f))
        t0 = time.perf_counter(); total = 0
        for f in range(frames):
            total += encode(draw(f))
        out[name] = {"msPerFrame": (time.perf_counter() - t0) * 1000 / frames,
                     "bytesPerFrame": total / frames}
    return out


def _jpeg(img):
    buf = io.BytesIO(); img.save(buf, "JPEG", quality=92); return buf.getvalue()


# ------------------------------------------------------ ffmpeg ceiling ---
def ffmpeg_ceiling(frames):
    out = {}
    for preset in ("veryfast", "medium"):
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi",
               "-i", f"testsrc2=size={W}x{H}:rate=30", "-frames:v", str(frames),
               "-c:v", "libx264", "-preset", preset, "-crf", "20",
               "-pix_fmt", "yuv420p", "-f", "null", "-"]
        t0 = time.perf_counter()
        rc = subprocess.run(cmd, capture_output=True).returncode
        out[f"ffmpeg_x264_{preset}_ceiling"] = {
            "msPerFrame": (time.perf_counter() - t0) * 1000 / frames,
            "note": "lavfi testsrc2 source included; rc=%d" % rc}
    return out


def node_native_probe():
    mods = ["@napi-rs/canvas", "skia-canvas", "canvas", "headless-gl", "gl",
            "webgpu", "@webgpu/dawn", "three", "playwright"]
    code = ("for(const m of %s){try{console.log(m+'='+require.resolve(m))}"
            "catch(e){console.log(m+'=NOT INSTALLED')}}" % json.dumps(mods))
    try:
        r = subprocess.run(["node", "-e", code], capture_output=True,
                           text=True, timeout=30)
        return dict(line.split("=", 1) for line in r.stdout.strip().splitlines())
    except Exception as e:
        return {"error": str(e)}


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--frames", type=int, default=48)
    ap.add_argument("--warmup", type=int, default=8)
    ap.add_argument("--chrome", default=None)
    ap.add_argument("--swiftshader", action="store_true",
                    help="force ANGLE SwiftShader like film_render.mjs does "
                         "(default off: Fast production via Playwright does "
                         "not pass these flags, and forcing them puts "
                         "Canvas2D raster on the software GPU process)")
    ap.add_argument("--skip-pil", action="store_true")
    ap.add_argument("--skip-ffmpeg-ceiling", action="store_true")
    ap.add_argument("--json", default=None)
    args = ap.parse_args()

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()

    driver = Path(TMPDIR) / "driver.mjs"
    driver.write_text(NODE_DRIVER, encoding="utf-8")
    cmd = ["node", str(driver), str(port), str(args.frames), str(args.warmup),
           args.chrome or "-", "1" if args.swiftshader else "0"]
    print(f"# {' '.join(cmd)}", file=sys.stderr)
    r = subprocess.run(cmd, stdout=subprocess.PIPE, text=True, timeout=900)
    if r.returncode != 0:
        raise SystemExit(f"node driver failed rc={r.returncode}")
    results = json.loads(r.stdout.strip().splitlines()[-1])

    # Attach sink-side truth (bytes actually received, ffmpeg wall/rc).
    for route, sink in SINKS.items():
        if route in results:
            results[route]["sinkBytesPerFrame"] = sink.bytes / max(1, sink.frames)
            results[route]["sinkFrames"] = sink.frames
            if sink.ffmpeg_rc is not None:
                results[route]["ffmpegRc"] = sink.ffmpeg_rc
                results[route]["sinkWallMsPerFrame"] = sink.wall * 1000 / max(1, sink.frames)
    if not args.skip_pil:
        results.update(pil_routes(args.frames))
    if not args.skip_ffmpeg_ceiling:
        results.update(ffmpeg_ceiling(args.frames))
    results["_nodeNative"] = node_native_probe()
    results["_env"] = {"frames": args.frames, "warmup": args.warmup,
                       "size": f"{W}x{H}", "cores": os.cpu_count(), "loadavg": os.getloadavg(),
                       "python": sys.version.split()[0],
                       "node": subprocess.run(["node", "-v"], capture_output=True,
                                              text=True).stdout.strip(),
                       "ffmpeg": subprocess.run(["ffmpeg", "-version"],
                                                capture_output=True, text=True
                                                ).stdout.splitlines()[0]}
    server.shutdown()
    shutil.rmtree(TMPDIR, ignore_errors=True)

    print(f"\n{'route':42} {'ms/frame':>9} {'fps':>7} {'KB/frame':>9}")
    for name, v in results.items():
        if name.startswith("_") or not isinstance(v, dict) or "msPerFrame" not in v:
            continue
        ms = v["msPerFrame"]
        print(f"{name:42} {ms:9.2f} {(1000/ms if ms else 0):7.1f} "
              f"{v.get('bytesPerFrame', 0)/1024:9.1f}"
              + (f"   [{v['note']}]" if v.get("note") else ""))
    print("\nprobe:", json.dumps(results.get("_probe"), indent=1))
    print("gpu:", json.dumps(results.get("_gpu")))
    print("node native:", json.dumps(results.get("_nodeNative")))
    if args.json:
        Path(args.json).write_text(json.dumps(results, indent=1), encoding="utf-8")
        print("json:", args.json)


if __name__ == "__main__":
    main()
