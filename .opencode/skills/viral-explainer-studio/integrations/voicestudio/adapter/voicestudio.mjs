import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const DEFAULTS = {
  baseUrl: (process.env.VES_VOICESTUDIO_URL || 'http://127.0.0.1:3900').trim().replace(/\/+$/, ''),
  voiceName: process.env.VES_VOICE_NAME?.trim() || 'El Narrador - Ingles',
  language: 'English',
  instruct: 'elderly',
  maxCharsPerSegment: 900,
  pauseMsBetweenSegments: 220
};

function run(cmd, args, opts={}) {
  const r = spawnSync(cmd, args, { encoding:'utf8', ...opts });
  if (r.error) throw r.error;
  return r;
}
function ffprobeJson(file){
  const r = run('ffprobe', ['-v','error','-print_format','json','-show_format','-show_streams', file]);
  if (r.status !== 0) throw new Error(`ffprobe failed: ${r.stderr||r.stdout}`);
  return JSON.parse(r.stdout);
}
function ensureDir(p){ fs.mkdirSync(p,{recursive:true}); }
function assertLoopback(baseUrl){
  const url = new URL(baseUrl);
  if (!['http:', 'https:'].includes(url.protocol) || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
      || url.username || url.password || url.pathname !== '/' || url.search || url.hash)
    throw new Error('VoiceStudio endpoint must be loopback-only');
}

export class VoiceStudioAdapter {
  constructor(opts={}){
    this.cfg = { ...DEFAULTS, ...opts };
    assertLoopback(this.cfg.baseUrl);
    if(this.cfg.voiceName !== DEFAULTS.voiceName || this.cfg.language !== DEFAULTS.language)
      throw new Error('Required VoiceStudio voice and English language cannot be changed');
  }
  async detectInstallation(){
    const candidates = [process.env.VES_VOICESTUDIO_EXECUTABLE];
    if(process.env.LOCALAPPDATA) candidates.push(path.join(process.env.LOCALAPPDATA,'Programs','VoiceStudio','VoiceStudio.exe'));
    if(process.env.ProgramFiles) candidates.push(path.join(process.env.ProgramFiles,'VoiceStudio','VoiceStudio.exe'));
    const found = candidates.find(p=>p && fs.existsSync(p));
    return { installed: !!found, path: found || null, note: found? 'VoiceStudio desktop app found':'Not found at known path; backend may still be running' };
  }
  async detectRunningInstance(){
    if(process.platform !== 'win32'){
      try { return { running:(await this.checkHealth()).ok, process:null }; }
      catch { return { running:false, process:null }; }
    }
    const r = run('powershell', ['-NoProfile','-Command',"Get-Process VoiceStudio -ErrorAction SilentlyContinue | Select-Object -First 1 Id,ProcessName,Path | ConvertTo-Json -Compress"]);
    let proc=null; try{ proc = JSON.parse(r.stdout||'null'); } catch{}
    return { running: !!proc, process: proc };
  }
  async checkHealth(){
    assertLoopback(this.cfg.baseUrl);
    const res = await fetch(`${this.cfg.baseUrl}/health`, {redirect:'error'});
    if(!res.ok) throw new Error(`VoiceStudio health check failed: ${res.status}`);
    const data = await res.json();
    return { ok: data.status==='ok', ...data };
  }
  async listVoices(){
    assertLoopback(this.cfg.baseUrl);
    const res = await fetch(`${this.cfg.baseUrl}/profiles`, {redirect:'error'});
    if(!res.ok) throw new Error(`VoiceStudio profiles fetch failed: ${res.status}`);
    return await res.json();
  }
  async connect(){
    const health = await this.checkHealth();
    const voices = await this.listVoices();
    return { connected: health.ok, health, voicesCount: voices.length };
  }
  async launchIfNeeded(){
    const running = await this.detectRunningInstance();
    if (running.running) return { launched:false, ...running };
    if(process.platform !== 'win32') throw new Error('Start the local VoiceStudio backend before generating narration');
    const inst = await this.detectInstallation();
    if(!inst.installed) throw new Error('VoiceStudio not installed; cannot launch');
    const r = run('powershell', ['-NoProfile','-Command', `Start-Process -FilePath '${inst.path.replace(/'/g,"''")}'`]);
    if (r.status !== 0) throw new Error(`Failed to launch VoiceStudio: ${r.stderr||r.stdout}`);
    for(let i=0;i<20;i++){ try{ const h=await this.checkHealth(); if(h.ok) return {launched:true, health:h}; } catch{} await new Promise(res=>setTimeout(res,1000)); }
    return { launched:true, warning:'Launched but health not confirmed yet' };
  }
  async navigateToVoice(){ return { ok:true, note:'Backend integration uses /profiles; no UI navigation required' }; }
  async navigateToClone(){ return { ok:true, note:'Backend integration uses /profiles?kind=clone; no UI navigation required' }; }
  async selectVoice(voiceName=this.cfg.voiceName){
    if(voiceName !== DEFAULTS.voiceName) throw new Error('Required VoiceStudio voice cannot be changed');
    const voices = await this.listVoices();
    const v = voices.find(x=>x.name === voiceName && x.language === 'English');
    if(!v) throw new Error(`English voice profile not found: ${voiceName}. Set VES_VOICE_NAME to an installed English profile.`);
    this.cfg.voiceId = v.id; this.cfg.voiceName = v.name; this.cfg.languageDefault = v.language;
    return { ok:true, voice: {id:v.id,name:v.name,language:v.language,kind:v.kind,instruct:v.instruct||''} };
  }
  async setLanguage(language=this.cfg.language){ if(language !== DEFAULTS.language) throw new Error('Language must be English'); this.cfg.language = language; return { ok:true, language }; }
  async enterScript(text){ if(!text || !String(text).trim()) throw new Error('Script text is empty'); this._pendingText = String(text); return { ok:true, chars:this._pendingText.length }; }
  async verifyConfiguration(text){
    if(text) await this.enterScript(text);
    const voice = await this.selectVoice(this.cfg.voiceName);
    const lang = await this.setLanguage(this.cfg.language);
    const textOk = !!(this._pendingText && this._pendingText.trim());
    if(voice.voice.name !== this.cfg.voiceName) throw new Error('Voice verification failed');
    if(lang.language !== 'English') throw new Error('Language verification failed');
    if(!textOk) throw new Error('No script text entered');
    return { ok:true, voiceName: voice.voice.name, voiceId: voice.voice.id, language: lang.language, chars:this._pendingText.length };
  }
  splitScript(text, maxChars=this.cfg.maxCharsPerSegment){
    if(!Number.isInteger(maxChars) || maxChars<=0) throw new Error('maxChars must be positive');
    let remaining = String(text).replace(/\r\n/g,'\n').trim();
    const chunks=[];
    while(remaining.length>maxChars){
      const boundaries=[...remaining.matchAll(/\s+/g)].filter(m=>m.index<=maxChars);
      if(!boundaries.length) throw new Error('A narration word exceeds the maximum segment length');
      const sentences=boundaries.filter(m=>/[.!?]["']?$/.test(remaining.slice(0,m.index)));
      const cut=(sentences.length?sentences:boundaries).at(-1);
      const chunk=remaining.slice(0,cut.index).trim();
      if(!chunk) throw new Error('Unable to split narration safely');
      chunks.push(chunk);
      remaining=remaining.slice(cut.index+cut[0].length).trimStart();
    }
    if(remaining) chunks.push(remaining);
    return chunks;
  }
  async generate({text, outPath, segmentId='segment-01'}){
    assertLoopback(this.cfg.baseUrl);
    if(fs.existsSync(outPath)) throw new Error(`Refusing to overwrite existing narration: ${outPath}`);
    if(!text) text = this._pendingText;
    if(!text || !String(text).trim()) throw new Error('No text provided for generation');
    const voice = await this.selectVoice(this.cfg.voiceName);
    if(voice.voice.language !== 'English') throw new Error('Required voice profile must be English');
    if(this.cfg.language !== 'English') throw new Error('Language must be English before generation');
    const form = new FormData();
    for (const [k,v] of Object.entries({
      text: String(text), profile_id: this.cfg.voiceId, language: this.cfg.language,
      instruct: this.cfg.instruct || 'elderly', speed:'1.0', steps:'16', format:'wav',
      trim_engine_silence:'true', paragraph_gap_ms:'220'
    })) form.append(k, String(v));
    const res = await fetch(`${this.cfg.baseUrl}/generate`, { method:'POST', body: form, redirect:'error' });
    if(!res.ok){
      const t = await res.text().catch(()=> '');
      throw new Error(`VoiceStudio generation failed (${res.status}): ${t.slice(0,500)}`);
    }
    const bytes = Buffer.from(await res.arrayBuffer());
    if(bytes.length < 1000) throw new Error('Generated audio too small');
    ensureDir(path.dirname(outPath));
    fs.writeFileSync(outPath, bytes);
    const validation = this.validateAudio(outPath);
    return { ok:true, segmentId, voiceName:this.cfg.voiceName, voiceId:this.cfg.voiceId, language:this.cfg.language, file:outPath, format:'wav', ...validation };
  }
  async generateNarration({text, outDir, baseName='narration', maxChars}){
    ensureDir(outDir);
    const segments = this.splitScript(text, maxChars || this.cfg.maxCharsPerSegment);
    const targets=[path.join(outDir,'narration-manifest.json'),path.join(outDir,`${baseName}-master.wav`),
      ...segments.map((_,i)=>path.join(outDir,'segments',`${baseName}-seg-${String(i+1).padStart(2,'0')}.wav`))];
    const existing=targets.find(file=>fs.existsSync(file));
    if(existing) throw new Error(`Refusing to overwrite existing narration: ${existing}`);
    const manifest = { project: path.basename(path.dirname(path.dirname(outDir))), voiceName:this.cfg.voiceName, voiceId:this.cfg.voiceId, language:this.cfg.language, provider:'voicestudio-local-backend-http', generatedAt:new Date().toISOString(), segments:[], master:null };
    const segFiles=[];
    for(let i=0;i<segments.length;i++){
      const id = `seg-${String(i+1).padStart(2,'0')}`;
      const segPath = path.join(outDir,'segments',`${baseName}-${id}.wav`);
      ensureDir(path.dirname(segPath));
      try {
        const res = await this.generate({text:segments[i], outPath:segPath, segmentId:id});
        manifest.segments.push({ id, text:segments[i], status:'ok', file:segPath, durationSec:res.durationSec, format:res.format, sampleRate:res.sampleRate, channels:res.channels, voiceName:this.cfg.voiceName, voiceId:this.cfg.voiceId, language:this.cfg.language, error:null });
        segFiles.push(segPath);
      } catch(e){
        manifest.segments.push({ id, text:segments[i], status:'error', file:segPath, durationSec:0, format:'wav', sampleRate:null, channels:null, voiceName:this.cfg.voiceName, voiceId:this.cfg.voiceId, language:this.cfg.language, error:String(e.message||e) });
        fs.writeFileSync(path.join(outDir,'narration-manifest.json'), JSON.stringify(manifest,null,2));
        throw e;
      }
    }
    const master = path.join(outDir, `${baseName}-master.wav`);
    await this.concatAudio(segFiles, master, this.cfg.pauseMsBetweenSegments);
    const masterInfo = this.validateAudio(master);
    manifest.master = { file: master, durationSec: masterInfo.durationSec, format:'wav', sampleRate:masterInfo.sampleRate, channels:masterInfo.channels };
    fs.writeFileSync(path.join(outDir,'narration-manifest.json'), JSON.stringify(manifest,null,2));
    return manifest;
  }
  async concatAudio(files, outPath, pauseMs=200){
    ensureDir(path.dirname(outPath));
    if(fs.existsSync(outPath)) throw new Error(`Refusing to overwrite existing narration: ${outPath}`);
    if(files.length===1){ fs.copyFileSync(files[0], outPath); return outPath; }
    const dir = path.dirname(outPath);
    const temp = fs.mkdtempSync(path.join(dir,'ves-narration-'));
    const silence = path.join(temp,'silence.wav');
    const list = path.join(temp,'concat.txt');
    try {
      let r = run('ffmpeg',['-y','-f','lavfi','-i','anullsrc=r=24000:cl=mono','-t', String(Math.max(0,pauseMs)/1000), silence]);
      if(r.status!==0) throw new Error(`ffmpeg silence failed: ${r.stderr}`);
      const lines=[];
      files.forEach((f,i)=>{ lines.push(`file '${f.replace(/'/g,"'\\''")}'`); if(i<files.length-1 && pauseMs>0) lines.push(`file '${silence.replace(/'/g,"'\\''")}'`); });
      fs.writeFileSync(list, lines.join('\n'));
      r = run('ffmpeg',['-y','-f','concat','-safe','0','-i',list,'-c:a','pcm_s16le',outPath]);
      if(r.status!==0) throw new Error(`ffmpeg concat failed: ${r.stderr}`);
    } finally {
      for(const file of [list,silence]) if(fs.existsSync(file)) fs.unlinkSync(file);
      fs.rmdirSync(temp);
    }
    return outPath;
  }
  validateAudio(filePath){
    if(!fs.existsSync(filePath)) throw new Error(`Audio not found: ${filePath}`);
    const st = fs.statSync(filePath); if(st.size < 1000) throw new Error(`Audio file too small: ${filePath}`);
    const probe = ffprobeJson(filePath);
    const stream = (probe.streams||[]).find(s=>s.codec_type==='audio');
    if(!stream) throw new Error(`No audio stream: ${filePath}`);
    const durationSec = Number(probe.format?.duration || stream.duration || 0);
    if(!(durationSec>0)) throw new Error(`Invalid audio duration: ${filePath}`);
    return { durationSec, sampleRate: Number(stream.sample_rate||0), channels: Number(stream.channels||0), codec: stream.codec_name, size: st.size };
  }
}
