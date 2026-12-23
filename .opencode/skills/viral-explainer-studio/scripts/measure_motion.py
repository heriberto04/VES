#!/usr/bin/env python3
"""Measure continuous motion of Fast (Lemo adapter) scenes by frame diff.

Renders representative authored scenes in headless Chromium at a fixed beat
duration, samples frames across the beat, and reports how much the picture
actually changes between consecutive samples:

  * mean absolute per-channel pixel difference (0-255)
  * % of pixels whose largest channel change exceeds 12/255
  * longest near-static run (consecutive intervals under both thresholds)

This is the objective check for "continuous motion": a scene that reveals
everything in the first second and then sits still shows near-zero diffs and
a long near-static run for the rest of the beat, whatever the code claims.

Scenes are fixed, deterministic, authored models embedded below (the same
scene objects are fed to every tree measured), including narration cue
fields (cueAt/cueWord) spread across the beat where the contract supports
them; older trees simply ignore fields they do not know. Each adapter is
called exactly as template.html calls it: draw(ctx, W, H, scene, t, p)
with t = seconds into the beat and p = t / duration.

Usage:
  # measure one tree (default: this skill's own tree)
  python3 measure_motion.py --label after --out previews/continuous-motion-measure/after

  # measure another checkout / extracted archive of the same skill
  python3 measure_motion.py --label before --root /tmp/ves-baseline/.opencode/skills/viral-explainer-studio \
      --tree-state "git archive 622d62e" --out previews/continuous-motion-measure/before

  # before/after table (writes comparison.json + COMPARISON.md into --out)
  python3 measure_motion.py --compare previews/continuous-motion-measure/before/metrics.json \
      previews/continuous-motion-measure/after/metrics.json \
      --out previews/continuous-motion-measure

Options: --duration 6 --step 0.5 --size 960x540 --scenes teardown-mouse,dataviz
         --chrome PATH (or VES_BROWSER_EXECUTABLE) --jobs 4

Local only: file:// pages, no network. Requires Pillow + numpy and a
Chromium/Chrome/Edge binary (Playwright's bundled Chromium is found too).
Renderer file hashes are recorded before and after the run so a tree that
changes mid-measurement (parallel editors) is detected, not silently mixed.
"""
import argparse
import hashlib
import json
import os
import shutil
import statistics
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

# Near-static interval: essentially nothing on screen moved.
STATIC_MEAN_MAX = 0.5     # mean abs channel diff (0-255)
STATIC_PCT_MAX = 0.5      # % pixels with max channel change > 12
PIXEL_CHANGE_MIN = 12

# Adapter files each scene needs, relative to the skill root. Shared kit
# files load first; every renderer registers itself as lemo:<slug>.
SHARED = [
    "engine/src/renderer/engine.js",
    "engine/lemo/shared/style-kit.js",
    "engine/lemo/shared/semantic-components.js",
    "engine/lemo/shared/webgl-stage.js",
]
SCENE_FILES = {
    "teardown-mouse": "engine/lemo/teardown/renderer.js",
    "hardcore-info-mouse": "engine/lemo/hardcore-info/renderer.js",
    "brick-toy": "engine/lemo/brick-toy/renderer.js",
    "dataviz": "engine/lemo/dataviz/renderer.js",
    "caption-news": "engine/lemo/caption-news/renderer.js",
    "watercolor": "engine/lemo/watercolor/renderer.js",
    "pixel-rpg": "engine/lemo/pixel-rpg/renderer.js",
    "blueprint": "engine/lemo/blueprint/renderer.js",
}

# Fixed authored scenes. Mouse components mirror VESSemantic.mouseAssembly('es')
# at 622d62e, hardcoded so the scene cannot drift between trees, plus cueAt
# spread across the beat in narration order.
HARNESS_JS = r"""
const MOUSE = [
  {id:'shell', label:'Carcasa superior', kind:'mouse-shell', layer:0, scale:1.22, cueAt:.04, cueWord:'carcasa'},
  {id:'button-left', label:'Botones L / R', kind:'mouse-button', side:'left', layer:1, cueAt:.16, cueWord:'botones'},
  {id:'wheel', label:'Rueda + encoder', kind:'scroll-wheel', layer:1, highlight:true, scale:.95, cueAt:.28, cueWord:'rueda'},
  {id:'button-right', kind:'mouse-button', side:'right', layer:1, cueAt:.16, cueWord:'botones'},
  {id:'switch-left', label:'Microinterruptores', kind:'switch', layer:2, scale:.85, cueAt:.42, cueWord:'microinterruptores'},
  {id:'battery', label:'Batería', kind:'battery', layer:2, cueAt:.54, cueWord:'batería'},
  {id:'switch-right', kind:'switch', layer:2, scale:.85, cueAt:.42, cueWord:'microinterruptores'},
  {id:'pcb', label:'PCB + MCU', kind:'pcb', layer:3, scale:1.28, cueAt:.66, cueWord:'placa'},
  {id:'sensor', label:'Sensor óptico', kind:'optical-sensor', layer:4, scale:.9, cueAt:.78, cueWord:'sensor'},
  {id:'lens', label:'Lente', kind:'lens', layer:4, scale:.85, cueAt:.86, cueWord:'lente'},
  {id:'base', label:'Base inferior', kind:'mouse-base', layer:5, scale:1.22, cueAt:.93, cueWord:'base'},
  {id:'surface', label:'Superficie', kind:'surface', layer:6, scale:1.28, cueAt:.97, cueWord:'superficie'},
];
function evidenceCanvas() {
  /* Deterministic synthetic still standing in for credited evidence media:
     caption-news only needs __VES_EVIDENCE__.element with natural size. */
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#7fb2d9'); sky.addColorStop(.6, '#cfe3ee'); sky.addColorStop(1, '#e8e2d2');
  g.fillStyle = sky; g.fillRect(0, 0, 1280, 720);
  g.fillStyle = '#f4d35e'; g.beginPath(); g.arc(1050, 140, 70, 0, 7); g.fill();
  g.fillStyle = '#5b7a5e';
  g.beginPath(); g.moveTo(0, 720); g.lineTo(0, 480); g.lineTo(420, 330);
  g.lineTo(760, 500); g.lineTo(1280, 380); g.lineTo(1280, 720); g.closePath(); g.fill();
  g.fillStyle = '#3d5a44';
  for (let i = 0; i < 26; i++) {
    const x = 40 + (i * 173) % 1200, y = 520 + (i * 37) % 150, s = 26 + (i * 13) % 30;
    g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x - s / 2, y); g.lineTo(x + s / 2, y);
    g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(20,30,40,.75)'; g.font = '700 34px sans-serif';
  g.fillText('SYNTHETIC EVIDENCE STILL', 48, 70);
  Object.defineProperty(c, 'naturalWidth', {value: 1280});
  Object.defineProperty(c, 'naturalHeight', {value: 720});
  return c;
}
const SCENES = {
  'teardown-mouse': () => ({title:'Anatomía de un mouse', visualStyle:'lemo:teardown',
    lemo:{components:MOUSE, note:'Cada capa, en orden', dimensionLabel:'118', widthLabel:'62'}}),
  'hardcore-info-mouse': () => ({title:'Anatomía de un mouse', visualStyle:'lemo:hardcore-info',
    lemo:{components:MOUSE, note:'Cada capa, en orden', dimensionLabel:'118', widthLabel:'62'}}),
  'brick-toy': () => ({title:'Building the little house', visualStyle:'lemo:brick-toy',
    lemo:{shot:'orbit', pieces:[
      {at:[-2,0,-1], studs:[4,2], height:1.2, color:'red', delay:0},
      {at:[1,0,-1], studs:[2,2], height:1.2, color:'blue', delay:.08},
      {at:[-2,0,1], studs:[4,2], height:1.2, color:'yellow', delay:.16},
      {at:[1,0,1], studs:[2,2], height:1.2, color:'green', delay:.24},
      {at:[-2,1.2,-1], studs:[4,2], height:1.2, color:'white', delay:.32},
      {at:[1,1.2,-1], studs:[2,2], height:1.2, color:'red', delay:.4},
      {at:[-2,1.2,1], studs:[4,2], height:1.2, color:'blue', delay:.48},
      {at:[1,1.2,1], studs:[2,2], height:1.2, color:'yellow', delay:.54},
      {at:[-1,2.4,0], studs:[6,2], height:.4, color:'charcoal', delay:.6},
      {at:[-1,2.8,0], studs:[4,2], height:.4, color:'red', delay:.6},
      {at:[3.4,0,1.6], studs:[2,2], height:1.2, color:'green', delay:.36},
      {at:[3.4,1.2,1.6], studs:[2,2], height:.4, color:'yellow', delay:.56},
    ]}}),
  'dataviz': () => ({id:'scene-3', title:'The measured climb', visualStyle:'lemo:dataviz',
    lemo:{points:[[0,12],[1,18],[2,15],[3,24],[4,31],[5,29],[6,38],[7,44],[8,41],[9,52],[10,60],[11,71]],
      range:[0,80], from:0, through:11, chartType:'line',
      source:'Illustrative modeled series', xLabel:'Year', yLabel:'Adoption (%)'}}),
  'caption-news': () => {
    window.__VES_EVIDENCE__ = {element: evidenceCanvas(),
      credit:'Synthetic still (measurement fixture)', moving:false};
    return {title:'Evidence, captioned', visualStyle:'lemo:caption-news',
      lemo:{asset:'synthetic-still', caption:'The valley the survey team crossed at dawn',
        keyword:'valley'}};
  },
  'watercolor': () => ({title:'The old oak, in wash', visualStyle:'lemo:watercolor',
    lemo:{view:'oak', note:'Field study, first wash'}}),
  'pixel-rpg': () => ({title:'A new area opens', visualStyle:'lemo:pixel-rpg',
    lemo:{hero:'HERO', hp:82, dialog:'The road ahead is longer than the map promised.',
      note:'A new area opens', elements:[
        {kind:'person', at:[30,58], size:30, tone:'main', label:'Hero', cueAt:.08, cueWord:'road'},
        {kind:'house', at:[68,50], size:36, tone:'soft', label:'The village', cueAt:.45, cueWord:'map'},
        {kind:'tree', at:[86,56], size:26, tone:'accent', cueAt:.8, cueWord:'promised'},
      ]}}),
  'blueprint': () => ({title:'Bracket, front elevation', visualStyle:'lemo:blueprint',
    lemo:{figure:7, note:'All dimensions in millimetres', paths:[
      {layer:'outline', points:[[22,78],[22,30],[38,18],[62,18],[78,30],[78,78],[22,78]]},
      {layer:'outline', points:[[38,78],[38,44],[62,44],[62,78]]},
      {layer:'detail', points:[[44,34],[56,34],[56,40],[44,40],[44,34]]},
      {layer:'detail', points:[[50,24],[54,28],[50,32],[46,28],[50,24]]},
      {layer:'center', points:[[50,10],[50,86]]},
      {layer:'center', points:[[14,52],[86,52]]},
      {layer:'hatch', points:[[24,74],[34,64]]},
      {layer:'hatch', points:[[24,68],[34,58]]},
      {layer:'hatch', points:[[66,74],[76,64]]},
      {layer:'hatch', points:[[66,68],[76,58]]},
      {layer:'dimension', points:[[22,84],[78,84]]},
      {layer:'dimension', points:[[86,18],[86,78]]},
    ]}}),
};
const q = new URLSearchParams(location.search);
const name = q.get('scene');
const dur = parseFloat(q.get('dur') || '6');
const W = parseInt(q.get('w') || '960'), H = parseInt(q.get('h') || '540');
const times = (q.get('times') || '0').split(',').map(Number);
const canvas = document.getElementById('c');
canvas.width = W; canvas.height = H * times.length;
const ctx = canvas.getContext('2d');
try {
  times.forEach((t, i) => {
    const scene = SCENES[name]();
    scene.durationSec = dur;
    const adapter = VES.getStyle ? VES.getStyle(scene.visualStyle) : VES.styles[scene.visualStyle];
    if (!adapter || !adapter.draw) throw new Error('missing adapter ' + scene.visualStyle);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, i * H, W, H); ctx.clip();
    ctx.translate(0, i * H);
    try { adapter.draw(ctx, W, H, scene, t, Math.min(1, Math.max(0, t / dur))); }
    finally { ctx.restore(); }
  });
  document.title = 'done';
} catch (err) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#ff00ff'; ctx.fillRect(0, 0, W, H * times.length);
  ctx.fillStyle = '#000'; ctx.font = '24px monospace';
  ctx.fillText(String(err && err.stack || err).slice(0, 220), 20, 40);
  document.title = 'error';
}
"""


def find_chrome(explicit=None):
    candidates = []
    if explicit:
        candidates.append(explicit)
    if os.environ.get("VES_BROWSER_EXECUTABLE"):
        candidates.append(os.environ["VES_BROWSER_EXECUTABLE"])
    for name in ("chromium", "chromium-browser", "google-chrome", "msedge"):
        found = shutil.which(name)
        if found:
            candidates.append(found)
    cache = Path.home() / ".cache" / "ms-playwright"
    candidates += [str(p) for p in sorted(cache.glob("chromium-*/chrome-linux64/chrome"), reverse=True)]
    candidates += [str(p) for p in sorted(cache.glob("chromium_headless_shell-*/chrome-linux/headless_shell"), reverse=True)]
    for cand in candidates:
        if cand and Path(cand).is_file():
            return cand
    raise SystemExit("No Chromium/Chrome found; pass --chrome or set VES_BROWSER_EXECUTABLE")


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def tree_state(root, override):
    state = {"root": str(root), "note": override}
    try:
        head = subprocess.run(["git", "-C", str(root), "rev-parse", "HEAD"],
                              capture_output=True, text=True, timeout=10)
        if head.returncode == 0:
            state["git_head"] = head.stdout.strip()
            dirty = subprocess.run(["git", "-C", str(root), "status", "--porcelain"],
                                   capture_output=True, text=True, timeout=10)
            state["git_dirty_files"] = [ln[3:] for ln in dirty.stdout.splitlines() if ln.strip()]
    except (OSError, subprocess.TimeoutExpired):
        pass
    return state


def write_harness(root, out, scene_names):
    scripts = list(SHARED) + [SCENE_FILES[s] for s in scene_names]
    tags = []
    for rel in scripts:
        path = root / rel
        if not path.is_file():
            raise SystemExit(f"Missing renderer file under --root: {path}")
        tags.append(f'<script src="{path.resolve().as_uri()}"></script>')
    html = ("<!doctype html>\n<meta charset=\"utf-8\">\n<title>measure-motion</title>\n"
            "<style>html,body{margin:0;padding:0;background:#111}canvas{display:block}</style>\n"
            "<canvas id=\"c\"></canvas>\n" + "\n".join(tags) +
            "\n<script>" + HARNESS_JS + "</script>\n")
    harness = out / "_harness.html"
    harness.write_text(html, encoding="utf-8")
    return harness


def render_scene(chrome, harness, scene, times, dur, size, frames_dir, timeout=300):
    """One Chromium launch per scene: all sampled frames stacked in a grid
    canvas (same sequential-draw conditions as production), then cropped."""
    times_csv = ",".join(str(t) for t in times)
    url = (harness.resolve().as_uri()
           + f"?scene={scene}&dur={dur}&w={size[0]}&h={size[1]}&times={times_csv}")
    grid_png = frames_dir / f"{scene}-grid.png"
    cmd = [chrome, "--headless=new", "--no-sandbox", "--hide-scrollbars",
           "--force-color-profile=srgb", "--force-device-scale-factor=1",
           "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
           f"--window-size={size[0]},{size[1] * len(times)}",
           f"--screenshot={grid_png}", url]
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        # One retry: a loaded machine (parallel editors) can starve Chromium.
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    if not grid_png.is_file():
        raise RuntimeError(f"{scene}: no screenshot\n{proc.stderr[-800:]}")
    grid = Image.open(grid_png).convert("RGB")
    if grid.size != (size[0], size[1] * len(times)):
        raise RuntimeError(f"{scene}: grid is {grid.size}, expected "
                           f"{(size[0], size[1] * len(times))}")
    frames = []
    for i, t in enumerate(times):
        cell = grid.crop((0, i * size[1], size[0], (i + 1) * size[1]))
        cell.save(frames_dir / f"{scene}-t{t:04.1f}.png")
        arr = np.asarray(cell)
        magenta = float(((arr[:, :, 0] > 200) & (arr[:, :, 1] < 80)
                         & (arr[:, :, 2] > 200)).mean())
        if magenta > 0.5:
            raise RuntimeError(f"{scene} t={t}: adapter threw (see {grid_png})")
        frames.append(arr)
    return frames


def diff_stats(a, b):
    d = np.abs(a.astype(np.int16) - b.astype(np.int16))
    return {
        "mean_abs_diff": round(float(d.mean()), 4),
        "pct_pixels_changed": round(float((d.max(axis=2) > PIXEL_CHANGE_MIN).mean() * 100), 3),
    }


def summarize(times, diffs, step):
    static = [d["mean_abs_diff"] <= STATIC_MEAN_MAX and d["pct_pixels_changed"] <= STATIC_PCT_MAX
              for d in diffs]
    longest, run, best_end = 0, 0, None
    for i, is_static in enumerate(static):
        run = run + 1 if is_static else 0
        if run > longest:
            longest, best_end = run, i
    means = [d["mean_abs_diff"] for d in diffs]
    pcts = [d["pct_pixels_changed"] for d in diffs]
    summary = {
        "mean_abs_diff_avg": round(statistics.fmean(means), 4),
        "mean_abs_diff_median": round(statistics.median(means), 4),
        "mean_abs_diff_min": round(min(means), 4),
        "pct_changed_avg": round(statistics.fmean(pcts), 3),
        "pct_changed_median": round(statistics.median(pcts), 3),
        "pct_changed_min": round(min(pcts), 3),
        "near_static_intervals": sum(static),
        "intervals": len(diffs),
        "longest_near_static_run_sec": round(longest * step, 3),
    }
    if longest:
        summary["longest_near_static_span_sec"] = [
            round(times[best_end - longest + 1], 3), round(times[best_end + 1], 3)]
    return summary


def contact_strip(frames, times, scene, label, path):
    picks = [0, len(frames) // 4, len(frames) // 2, 3 * len(frames) // 4, len(frames) - 1]
    thumb_w, thumb_h, bar = 384, 216, 22
    strip = Image.new("RGB", (thumb_w * len(picks), thumb_h + bar), (18, 18, 20))
    draw = ImageDraw.Draw(strip)
    for col, idx in enumerate(picks):
        img = Image.fromarray(frames[idx]).resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
        strip.paste(img, (col * thumb_w, bar))
        draw.text((col * thumb_w + 6, 5), f"{scene} [{label}] t={times[idx]:.1f}s", fill=(235, 235, 235))
    strip.save(path)
    return strip


def measure(args):
    root = Path(args.root).resolve()
    out = Path(args.out).resolve()
    (out / "frames").mkdir(parents=True, exist_ok=True)
    scene_names = [s.strip() for s in args.scenes.split(",") if s.strip()]
    unknown = [s for s in scene_names if s not in SCENE_FILES]
    if unknown:
        raise SystemExit(f"Unknown scenes {unknown}; known: {sorted(SCENE_FILES)}")
    size = tuple(int(v) for v in args.size.lower().split("x"))
    steps = round(args.duration / args.step)
    times = [round(i * args.step, 6) for i in range(steps + 1)]
    chrome = find_chrome(args.chrome)
    harness = write_harness(root, out, scene_names)
    files = list(SHARED) + [SCENE_FILES[s] for s in scene_names]
    hashes_before = {rel: sha256(root / rel) for rel in files}

    def one(scene):
        try:
            return scene, render_scene(chrome, harness, scene, times,
                                       args.duration, size, out / "frames",
                                       timeout=args.timeout), None
        except Exception as exc:  # keep other scenes; failure is reported
            return scene, None, f"{type(exc).__name__}: {exc}"

    frames, failures = {}, {}
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        for scene, ordered, error in pool.map(one, scene_names):
            if error:
                failures[scene] = error
                print(f"{scene:22s} FAILED {error}", file=sys.stderr)
            else:
                frames[scene] = ordered

    hashes_after = {rel: sha256(root / rel) for rel in files}
    changed_mid_run = [rel for rel in files if hashes_before[rel] != hashes_after[rel]]

    scenes = {}
    strips = []
    for scene in [s for s in scene_names if s in frames]:
        ordered = frames[scene]
        diffs = []
        for i in range(len(times) - 1):
            d = diff_stats(ordered[i], ordered[i + 1])
            d.update({"from_sec": times[i], "to_sec": times[i + 1]})
            diffs.append(d)
        scenes[scene] = {
            "renderer": SCENE_FILES[scene],
            "renderer_sha256": hashes_before[SCENE_FILES[scene]],
            "unique_colors_per_frame": [int(len(np.unique(f.reshape(-1, 3), axis=0))) for f in ordered],
            "diffs": diffs,
            "summary": summarize(times, diffs, args.step),
        }
        strips.append(contact_strip(ordered, times, scene, args.label,
                                    out / f"strip-{scene}.png"))
        s = scenes[scene]["summary"]
        print(f"{scene:22s} meanDiff avg {s['mean_abs_diff_avg']:7.3f} med {s['mean_abs_diff_median']:7.3f} "
              f"min {s['mean_abs_diff_min']:7.3f} | pctChanged avg {s['pct_changed_avg']:6.2f}% "
              f"med {s['pct_changed_median']:6.2f}% | near-static {s['near_static_intervals']}/{s['intervals']} "
              f"longest {s['longest_near_static_run_sec']:.1f}s")

    if strips:
        sheet = Image.new("RGB", (strips[0].width, sum(s.height for s in strips)), (18, 18, 20))
        y = 0
        for strip in strips:
            sheet.paste(strip, (0, y))
            y += strip.height
        sheet.save(out / "contact-sheet.png")

    report = {
        "label": args.label,
        "tree": tree_state(root, args.tree_state),
        "chrome": chrome,
        "beat_duration_sec": args.duration,
        "sample_step_sec": args.step,
        "sample_times_sec": times,
        "frame_size": list(size),
        "thresholds": {"pixel_change_min_channel": PIXEL_CHANGE_MIN,
                       "near_static_mean_abs_max": STATIC_MEAN_MAX,
                       "near_static_pct_changed_max": STATIC_PCT_MAX},
        "file_sha256": hashes_before,
        "files_changed_mid_run": changed_mid_run,
        "failures": failures,
        "scenes": scenes,
    }
    (out / "metrics.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {out / 'metrics.json'}")
    if failures:
        raise SystemExit(f"scenes failed: {sorted(failures)} (metrics still written)")
    if changed_mid_run:
        print(f"WARNING: files changed mid-run: {changed_mid_run}", file=sys.stderr)
    return report


def compare(args):
    before = json.loads(Path(args.compare[0]).read_text(encoding="utf-8"))
    after = json.loads(Path(args.compare[1]).read_text(encoding="utf-8"))
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    rows = []
    for scene in before["scenes"]:
        if scene not in after["scenes"]:
            continue
        b, a = before["scenes"][scene]["summary"], after["scenes"][scene]["summary"]
        rows.append({"scene": scene, "before": b, "after": a,
                     "renderer_changed": before["scenes"][scene]["renderer_sha256"]
                     != after["scenes"][scene]["renderer_sha256"]})
    lines = [
        f"# Continuous-motion frame-diff: {before['label']} vs {after['label']}",
        "",
        f"- before: `{before['tree'].get('note') or before['tree']['root']}`"
        + (f" HEAD {before['tree']['git_head'][:7]}" if before['tree'].get('git_head') else ""),
        f"- after: `{after['tree'].get('note') or after['tree']['root']}`"
        + (f" HEAD {after['tree']['git_head'][:7]}" if after['tree'].get('git_head') else "")
        + (f", {len(after['tree']['git_dirty_files'])} dirty files "
           "(full list in metrics.json)"
           if after['tree'].get('git_dirty_files') else ""),
        f"- beat {after['beat_duration_sec']}s, sample every {after['sample_step_sec']}s, "
        f"{after['frame_size'][0]}x{after['frame_size'][1]}; near-static = meanAbsDiff "
        f"<= {after['thresholds']['near_static_mean_abs_max']} and pctChanged "
        f"<= {after['thresholds']['near_static_pct_changed_max']}%",
        "",
        "| scene | renderer changed | meanAbsDiff avg b→a | median b→a | min b→a | "
        "pctChanged avg b→a | near-static intervals b→a | longest static run b→a |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for r in rows:
        b, a = r["before"], r["after"]
        lines.append(
            f"| {r['scene']} | {'yes' if r['renderer_changed'] else 'no'} "
            f"| {b['mean_abs_diff_avg']:.3f} → {a['mean_abs_diff_avg']:.3f} "
            f"| {b['mean_abs_diff_median']:.3f} → {a['mean_abs_diff_median']:.3f} "
            f"| {b['mean_abs_diff_min']:.3f} → {a['mean_abs_diff_min']:.3f} "
            f"| {b['pct_changed_avg']:.2f}% → {a['pct_changed_avg']:.2f}% "
            f"| {b['near_static_intervals']}/{b['intervals']} → {a['near_static_intervals']}/{a['intervals']} "
            f"| {b['longest_near_static_run_sec']:.1f}s → {a['longest_near_static_run_sec']:.1f}s |")
    text = "\n".join(lines) + "\n"
    (out / "COMPARISON.md").write_text(text, encoding="utf-8")
    (out / "comparison.json").write_text(json.dumps(
        {"before_label": before["label"], "after_label": after["label"],
         "before_tree": before["tree"], "after_tree": after["tree"], "rows": rows},
        indent=2) + "\n", encoding="utf-8")
    print(text)
    print(f"wrote {out / 'COMPARISON.md'} and {out / 'comparison.json'}")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--label", default="current", help="name for this tree in outputs")
    parser.add_argument("--root", default=str(Path(__file__).resolve().parents[1]),
                        help="skill root to measure (default: this script's skill)")
    parser.add_argument("--tree-state", default=None,
                        help="free-text tree description recorded in metrics.json")
    parser.add_argument("--out", default="previews/continuous-motion-measure/current")
    parser.add_argument("--duration", type=float, default=6.0, help="beat duration, seconds")
    parser.add_argument("--step", type=float, default=0.5, help="sample interval, seconds")
    parser.add_argument("--size", default="960x540")
    parser.add_argument("--scenes", default=",".join(SCENE_FILES))
    parser.add_argument("--chrome", default=None)
    parser.add_argument("--jobs", type=int, default=4)
    parser.add_argument("--timeout", type=int, default=300,
                        help="per-scene Chromium timeout, seconds (one retry)")
    parser.add_argument("--compare", nargs=2, metavar=("BEFORE_JSON", "AFTER_JSON"),
                        help="print/write before-after table instead of measuring")
    args = parser.parse_args()
    if args.compare:
        compare(args)
    else:
        measure(args)


if __name__ == "__main__":
    main()
