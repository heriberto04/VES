"""Render reproducible production-size editorial samples; not production QA."""
import argparse
import json
import os
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from local_settings import browser_executable

parser = argparse.ArgumentParser()
parser.add_argument('--output', required=True, help='New directory; existing directories are never overwritten')
parser.add_argument('--browser-executable')
args = parser.parse_args()
out = Path(args.output).resolve()
out.mkdir(parents=True, exist_ok=False)
root = Path(__file__).resolve().parents[1]
renderer = root / 'engine' / 'src' / 'renderer'
template = (renderer / 'template.html').read_text(encoding='utf-8-sig')
parts = []
for path in sorted((root / 'engine' / 'src' / 'data').glob('*.js')):
    parts.append('<script>\n' + path.read_text(encoding='utf-8-sig') + '\n</script>')
for name in ['engine.js', 'vector-scene.js', 'layout.js', 'components.js', 'styles.js', 'scenes.js', 'illustrations.js', 'editorial.js', 'director.js']:
    parts.append('<script>\n' + (renderer / name).read_text(encoding='utf-8-sig') + '\n</script>')
template = template.replace('<!--VES_ENGINE-->', '\n'.join(parts))
examples = [
    {'id':'orbit', 'stylePreset':'cinematic-documentary', 'graphic':'orbit',
     'eyebrow':'THE ORBITAL ENVIRONMENT', 'title':'A changing orbit', 'subtitle':'A visual model of Earth and a spacecraft.'},
    {'id':'flow', 'stylePreset':'modern-infographic', 'graphic':'flow',
     'eyebrow':'A SIMPLE PROCESS', 'title':'From cause to consequence', 'subtitle':'Follow three connected stages.',
     'visualElements':['INPUT','CHANGE','OUTCOME']},
    {'id':'chart', 'stylePreset':'data-visualization', 'graphic':'chart',
     'eyebrow':'ILLUSTRATIVE DATA', 'title':'Compare the pattern', 'subtitle':'Example values, not research findings.',
     'data':[{'label':'A','value':2},{'label':'B','value':5},{'label':'C','value':3}]},
    {'id':'map', 'stylePreset':'geographic-storytelling', 'graphic':'map',
     'eyebrow':'A GLOBAL VIEW', 'title':'A route across the map', 'subtitle':'An illustrative geographic connection.',
     'highlightCountries':['USA','JPN'], 'points':[{'lon':-118.24,'lat':34.05},{'lon':139.69,'lat':35.68}]},
    {'id':'word', 'stylePreset':'kinetic-typography', 'graphic':'word',
     'eyebrow':'THE CENTRAL IDEA', 'title':'Make the idea memorable', 'subtitle':'A single word becomes the visual anchor.',
     'visualWord':'SIGNAL'},
    {'id':'character', 'stylePreset':'character-explanation', 'graphic':'character',
     'eyebrow':'A HUMAN PERSPECTIVE', 'title':'Put people in the story', 'subtitle':'An illustrative presenter guides the explanation.'},
]
# Three different scene treatments for each preset. All chart values and
# routes in this fixture are expressly illustrative, never production claims.
base = {item['id']:item for item in examples}
examples = [
    {**base['orbit'],'id':'cinematic-orbit'},
    {**base['word'],'id':'cinematic-title','stylePreset':'cinematic-documentary',
     'eyebrow':'CHAPTER 01','title':'The view from above','visualWord':'EARTH'},
    {**base['flow'],'id':'cinematic-process','stylePreset':'cinematic-documentary',
     'eyebrow':'THE CHANGING SKY','title':'A story in three movements','visualElements':['LAUNCH','ORBIT','RETURN']},
    {**base['flow'],'id':'infographic-flow'},
    {**base['chart'],'id':'infographic-chart','stylePreset':'modern-infographic',
     'eyebrow':'ILLUSTRATIVE COMPARISON','title':'Three options at a glance'},
    {**base['word'],'id':'infographic-key','stylePreset':'modern-infographic',
     'eyebrow':'A KEY PRINCIPLE','title':'One concept, clearly explained','visualWord':'CLARITY'},
    {**base['chart'],'id':'data-bars'},
    {**base['chart'],'id':'data-rank','title':'Compare four categories',
     'data':[{'label':'D','value':7},{'label':'C','value':5},{'label':'B','value':3},{'label':'A','value':1}]},
    {**base['flow'],'id':'data-process','stylePreset':'data-visualization',
     'eyebrow':'DATA PIPELINE','title':'From input to insight','visualElements':['INPUT','MODEL','RESULT']},
    {**base['map'],'id':'geo-europe','title':'A route across Europe',
     'highlightCountries':['FRA','DEU'],'points':[{'lon':2.35,'lat':48.86,'label':'PARIS'},{'lon':13.4,'lat':52.52,'label':'BERLIN'}]},
    {**base['map'],'id':'geo-americas','title':'Two points in the Americas',
     'highlightCountries':['CAN','USA'],'points':[{'lon':-123.12,'lat':49.28,'label':'VANCOUVER'},{'lon':-74.01,'lat':40.71,'label':'NEW YORK'}]},
    {**base['map'],'id':'geo-asia','title':'A view across East Asia',
     'highlightCountries':['JPN','KOR'],'points':[{'lon':126.98,'lat':37.57,'label':'SEOUL'},{'lon':139.69,'lat':35.68,'label':'TOKYO'}]},
    {**base['word'],'id':'kinetic-signal'},
    {**base['word'],'id':'kinetic-motion','title':'Make the next idea move','visualWord':'MOTION','variant':2},
    {**base['word'],'id':'kinetic-contrast','title':'One word can change the story','visualWord':'SHIFT','variant':3},
    {**base['character'],'id':'character-board','title':'Explain with a sketch','characterProp':'board'},
    {**base['character'],'id':'character-book','title':'Learn through a story','characterProp':'book','variant':2},
    {**base['character'],'id':'character-screen','title':'Explore an idea together','characterProp':'screen','variant':3},
]
executable = browser_executable(args.browser_executable)
results = []
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=executable, headless=True,
                                  args=['--force-color-profile=srgb','--font-render-hinting=none'])
    for orientation, width, height in [('landscape',1920,1080),('portrait',1080,1920)]:
        context = browser.new_context(viewport={'width':width,'height':height}, device_scale_factor=1)
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_content(template, wait_until='load')
        page.evaluate('(cfg) => window.__CFG__=cfg', {'width':width,'height':height,'fps':30,'burnSubtitles':True})
        for example in examples:
            scene = {**example, 'durationSec':6, 'composition':{'engine':'editorial-v1','variant':example.get('variant',1)}}
            page.evaluate('(scene) => window.__SCENE__=scene', scene)
            page.evaluate("() => window.__VES_CAPTION__='Illustrative caption for the safe-area sample.'")
            page.evaluate('() => window.__renderFrame(3)')
            filename=f'{orientation}-{example["id"]}.png'
            page.screenshot(path=str(out / filename), type='png')
            results.append({'file':filename,'scene':example['id'],'orientation':orientation,
                            'layout':page.evaluate('() => window.__VES_LAYOUT_REPORT__')})
        context.close()
    browser.close()
for orientation in ['landscape','portrait']:
    rows = [r for r in results if r['orientation']==orientation]
    thumb=(480,270) if orientation=='landscape' else (270,480)
    sheet=Image.new('RGB',(thumb[0]*3, (thumb[1]+32)*((len(rows)+2)//3)),'#111827')
    draw=ImageDraw.Draw(sheet)
    for i,row in enumerate(rows):
        image=Image.open(out / row['file']).convert('RGB')
        image.thumbnail(thumb,Image.Resampling.LANCZOS)
        x=(i%3)*thumb[0]; y=(i//3)*(thumb[1]+32)
        sheet.paste(image,(x,y))
        draw.text((x+8,y+thumb[1]+8),row['scene'],fill='white')
    sheet.save(out / f'{orientation}-contact.jpg',quality=92)
    for start in range(0,len(rows),3):
        subset=rows[start:start+3]
        style_sheet=Image.new('RGB',(thumb[0]*3,thumb[1]+32),'#111827')
        style_draw=ImageDraw.Draw(style_sheet)
        for i,row in enumerate(subset):
            image=Image.open(out/row['file']).convert('RGB')
            image.thumbnail(thumb,Image.Resampling.LANCZOS)
            style_sheet.paste(image,(i*thumb[0],0))
            style_draw.text((i*thumb[0]+8,thumb[1]+8),row['scene'],fill='white')
        style_sheet.save(out/f'{orientation}-{subset[0]["scene"].split("-")[0]}-contact.jpg',quality=92)
report={'note':'Still samples only. No claim of motion, subtitle timing, factual, or editorial QA.',
        'pageErrors':errors,'samples':results}
(out / 'showcase-report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({'output':str(out),'samples':len(results),'pageErrors':errors,
                  'invalid':sum(not (r['layout'] or {}).get('valid') for r in results)},indent=2))
