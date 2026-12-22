import fs from 'node:fs';
import path from 'node:path';

export function ensureDir(p){ fs.mkdirSync(p,{recursive:true}); return p; }
export function readJson(p){ return JSON.parse(fs.readFileSync(p,'utf8')); }
export function writeJson(p, obj){ ensureDir(path.dirname(p)); fs.writeFileSync(p, JSON.stringify(obj,null,2)); return p; }
export function exists(p){ try{ fs.accessSync(p); return true; } catch { return false; } }
export function slugify(s){ return String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80)||'project'; }
export function nowIso(){ return new Date().toISOString(); }
export function clamp(n,a,b){ return Math.max(a,Math.min(b,n)); }
export function lerp(a,b,t){ return a+(b-a)*t; }
export function easeInOut(t){ return t<.5 ? 2*t*t : 1 - Math.pow(-2*t+2,2)/2; }
export function pick(arr,i){ return arr[((i%arr.length)+arr.length)%arr.length]; }
export function secondsToFrames(sec,fps){ return Math.max(1, Math.round(sec*fps)); }
export function frameToTime(frame,fps){ return frame/fps; }
