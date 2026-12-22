import io
import os
from pathlib import Path
import unittest

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class VisualRenderingTests(unittest.TestCase):
    def test_grouped_objects_and_scene_crossfades(self):
        renderer=ROOT/'engine/src/renderer'
        template=(renderer/'template.html').read_text(encoding='utf-8-sig')
        scripts=list(sorted((ROOT/'engine/src/data').glob('*.js')))
        scripts += [renderer/name for name in
                    ('engine.js','vector-scene.js','layout.js','components.js','styles.js','scenes.js','illustrations.js','editorial.js','director.js')]
        template=template.replace('<!--VES_ENGINE-->','\n'.join(
            '<script>'+path.read_text(encoding='utf8')+'</script>' for path in scripts))
        exe=next((p for p in [r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
                              r'C:\Program Files\Microsoft\Edge\Application\msedge.exe'] if os.path.isfile(p)),None)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=exe,headless=True)
            try:
                for width,height in [(640,360),(360,640)]:
                    page=browser.new_page(viewport={'width':width,'height':height})
                    errors=[]
                    page.on('pageerror',lambda err:errors.append(str(err)))
                    page.set_content(template,wait_until='load')
                    page.evaluate('v=>window.__CFG__=v',{'width':width,'height':height,'fps':30,
                                  'transitionMode':'crossfade','transitionSeconds':.5,'suppressCaptions':True})
                    scene={'id':'group','title':'Cloud study','type':'editorial','graphic':'vector-scene','durationSec':5,
                           'composition':{'engine':'editorial-v1','visualMode':'full-bleed'},
                           'palette':['#000000','#000000','#ffffff','#ffffff','#ffffff'],
                           'artwork':{'version':'vector-v1','background':{'top':'#000000','bottom':'#000000'},
                             'groups':{'cloud':{'entrance':'reveal','motion':{'type':'float','axis':'x','amplitude':.03,'speed':1}}},
                             'layers':[
                               {'id':'a','semantic':'cloud part','role':'focal','group':'cloud','shape':'ellipse',
                                'frame':{'x':.15,'y':.25,'w':.45,'h':.45},'fill':'#ffffff'},
                               {'id':'b','semantic':'cloud part','role':'focal','group':'cloud','shape':'ellipse',
                                'frame':{'x':.35,'y':.25,'w':.45,'h':.45},'fill':'#ffffff'}]}}
                    page.evaluate('s=>window.__SCENE__=s',scene)
                    result=page.evaluate("""() => {
                      window.__renderFrame(.5);
                      const b=window.__VES_LAYOUT_REPORT__.regions.visual, c=document.querySelector('#c').getContext('2d');
                      const shift=.03*Math.sin(.5);
                      const color=x=>Array.from(c.getImageData(Math.round(b.x+b.w*(x+shift)),Math.round(b.y+b.h*.475),1,1).data);
                      return {single:color(.25),overlap:color(.48),layout:window.__VES_LAYOUT_REPORT__};
                    }""")
                    self.assertTrue(result['layout']['valid'],result['layout']['issues'])
                    self.assertLessEqual(abs(result['single'][0]-result['overlap'][0]),2,result)
                    self.assertGreater(result['single'][0],0)
                    previous={**scene,'id':'previous','title':'Previous title','artwork':{**scene['artwork'],
                              'background':{'top':'#173829','bottom':'#173829'}}}
                    page.evaluate('v=>{window.__PREV_SCENE__=null;window.__SCENE__=v;window.__renderFrame(5-1/30)}',previous)
                    old=page.screenshot(type='png')
                    page.evaluate('v=>{window.__PREV_SCENE__=v.old;window.__SCENE__=v.next;window.__renderFrame(0)}',
                                  {'old':previous,'next':scene})
                    boundary=page.screenshot(type='png')
                    with Image.open(io.BytesIO(old)) as a, Image.open(io.BytesIO(boundary)) as b:
                        diff=ImageChops.difference(a.convert('RGB'),b.convert('RGB'))
                        from PIL import ImageStat
                        self.assertLess(max(ImageStat.Stat(diff).mean),.5,ImageStat.Stat(diff).mean)
                    page.evaluate('window.__renderFrame(.25)')
                    middle=page.screenshot(type='png')
                    self.assertNotEqual(old,middle)
                    self.assertEqual(page.evaluate('window.__VES_LAYOUT_REPORT__.sceneId'),'group')
                    headline=page.evaluate("""() => {
                      const b=window.__VES_LAYOUT_REPORT__.regions.headline;
                      const c=document.querySelector('#c').getContext('2d');
                      const pixels=c.getImageData(Math.floor(b.x),Math.floor(b.y),
                                                  Math.floor(b.w),Math.floor(b.h)).data;
                      let bright=0;
                      for(let i=0;i<pixels.length;i+=4) if(pixels[i]>180&&pixels[i+1]>180&&pixels[i+2]>180)bright++;
                      return bright;
                    }""")
                    self.assertEqual(headline,0,'Outgoing and incoming titles should not overlap at midpoint')
                    page.evaluate('window.__renderFrame(.5)')
                    after=page.screenshot(type='png')
                    page.evaluate('window.__PREV_SCENE__=null;window.__renderFrame(.5)')
                    self.assertEqual(after,page.screenshot(type='png'))
                    self.assertNotEqual(middle,after)
                    warm={'id':'warm','title':'Warmth helps','type':'editorial','graphic':'seed-starting',
                          'seedStage':'warmth','durationSec':5,'camera':{'type':'locked'},
                          'palette':['#102e2b','#285d48','#f6d788','#a9d9a1','#f7fff4'],
                          'composition':{'engine':'editorial-v1','visualMode':'full-bleed'}}
                    page.evaluate('s=>{window.__PREV_SCENE__=null;window.__SCENE__=s;window.__renderFrame(1)}',warm)
                    first=page.screenshot(type='png')
                    page.evaluate('window.__renderFrame(2)')
                    self.assertNotEqual(first,page.screenshot(type='png'),'Warmth scene should animate even with a locked camera')
                    self.assertFalse(errors,errors)
                    page.close()
            finally:
                browser.close()

    def test_water_cycle_phases_render_in_both_orientations(self):
        renderer = ROOT/'engine'/'src'/'renderer'
        template = (renderer/'template.html').read_text(encoding='utf-8-sig')
        scripts = list(sorted((ROOT/'engine'/'src'/'data').glob('*.js')))
        scripts += [renderer/name for name in
                    ('engine.js','vector-scene.js','layout.js','components.js','styles.js','scenes.js','illustrations.js','editorial.js','director.js')]
        template = template.replace('<!--VES_ENGINE-->', '\n'.join(
            '<script>'+path.read_text(encoding='utf-8')+'</script>' for path in scripts))
        candidates = [r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
                      r'C:\Program Files\Microsoft\Edge\Application\msedge.exe']
        exe = next((p for p in candidates if os.path.isfile(p)), None)
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=exe, headless=True)
            try:
                for width, height in [(640, 360), (360, 640)]:
                    page = browser.new_page(viewport={'width':width,'height':height})
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    page.set_content(template, wait_until='load')
                    page.evaluate('cfg => window.__CFG__ = cfg',
                                  {'width':width,'height':height,'fps':30,'burnSubtitles':True})
                    images = []
                    for phase in ['glass','transpiration','ground','heat','evaporation','condensation','cloud','precipitation']:
                        scene = {'type':'editorial','graphic':'water-cycle','waterPhase':phase,
                                 'title':'Water cycle','stylePreset':'modern-infographic',
                                 'composition':{'engine':'editorial-v1'},'illustrationDetail':'layered','durationSec':5}
                        page.evaluate('s => window.__SCENE__ = s', scene)
                        page.evaluate('window.__renderFrame(2)')
                        images.append(page.screenshot(type='png'))
                        report = page.evaluate('window.__VES_LAYOUT_REPORT__')
                        self.assertFalse(any(i['code']=='unsupported-graphic' for i in report['issues']))
                    self.assertEqual(len(set(images)), len(images))
                    for phase in ['glass','transpiration','ground','heat','evaporation','condensation','cloud','precipitation']:
                        scene={'id':phase,'type':'editorial','graphic':'water-cycle','waterPhase':phase,
                               'title':'Water cycle','composition':{'engine':'editorial-v1','visualMode':'full-bleed'},
                               'palette':['#0d2b46','#164157','#ffd06b','#79c8d4','#ffffff'],'durationSec':5}
                        page.evaluate('s => window.__SCENE__ = s',scene)
                        page.evaluate('window.__renderFrame(2)')
                        report=page.evaluate('window.__VES_LAYOUT_REPORT__')
                        self.assertTrue(report['valid'],report['issues'])
                        self.assertEqual(report['visualScope'],'full-frame-backdrop; protected focal region')
                        self.assertFalse(errors,errors)
                    flow={'type':'editorial','graphic':'flow','visualElements':['Input','Change','Result'],
                          'title':'A process','stylePreset':'data-visualization','durationSec':5,
                          'composition':{'engine':'editorial-v1'}}
                    page.evaluate('s => window.__SCENE__=s',flow)
                    page.evaluate('window.__renderFrame(2)')
                    flat=page.screenshot(type='png')
                    page.evaluate("window.__SCENE__={...window.__SCENE__,illustrationDetail:'layered'};window.__renderFrame(2)")
                    self.assertNotEqual(flat,page.screenshot(type='png'))
                    for graphic,extra in [
                        ('flow',{'visualElements':['Input','Change','Result']}),
                        ('chart',{'data':[{'label':'A','value':3},{'label':'B','value':8}]}),
                        ('vector-scene',{'artwork':{'version':'vector-v1',
                            'background':{'top':'#102c40','bottom':'#174457'},
                            'layers':[
                                {'id':'one','semantic':'Specimen','role':'focal','shape':'ellipse',
                                 'frame':{'x':.2,'y':.2,'w':.3,'h':.3},'fill':'#c0e4d1',
                                 'motion':{'type':'float','axis':'x','amplitude':.05,'speed':1}},
                                {'id':'two','semantic':'Feature','role':'focal','shape':'rect',
                                 'frame':{'x':.3,'y':.3,'w':.2,'h':.2},'fill':'#ffffff'}]}})]:
                        full={'type':'editorial','graphic':graphic,'title':'Example','durationSec':5,
                              'palette':['#102c40','#174457','#ffd06b','#79c8d4','#ffffff'],
                              'composition':{'engine':'editorial-v1','visualMode':'full-bleed'},**extra}
                        page.evaluate('s => window.__SCENE__=s',full)
                        page.evaluate('window.__renderFrame(2)')
                        report=page.evaluate('window.__VES_LAYOUT_REPORT__')
                        self.assertTrue(report['valid'],(graphic,report['issues']))
                        self.assertEqual(report['visualScope'],'full-frame-backdrop; protected focal region')
                        self.assertFalse(errors,errors)
                    for stage in ('mix','depth'):
                        seed={'type':'editorial','graphic':'seed-starting','seedStage':stage,
                              'title':'Indoor seeds','durationSec':5,'camera':{'type':'locked'},
                              'palette':['#102e2b','#285d48','#f6d788','#a9d9a1','#f7fff4'],
                              'composition':{'engine':'editorial-v1','visualMode':'full-bleed'}}
                        page.evaluate('s=>{window.__SCENE__=s;window.__renderFrame(1)}',seed)
                        first=page.screenshot(type='png')
                        report=page.evaluate('window.__VES_LAYOUT_REPORT__')
                        self.assertTrue(report['valid'],(stage,report['issues']))
                        page.evaluate('window.__renderFrame(2)')
                        self.assertNotEqual(first,page.screenshot(type='png'),stage)
                        self.assertFalse(errors,errors)
                    page.evaluate("window.__SCENE__={...window.__SCENE__,graphic:'landscape'};window.__renderFrame(2)")
                    self.assertFalse(any(i['code']=='unsupported-graphic'
                                         for i in page.evaluate('window.__VES_LAYOUT_REPORT__')['issues']))
                    # A filled box would alter the left edge of the reserved
                    # subtitle area even though the short text is centered.
                    page.evaluate("window.__VES_CAPTION__=''; window.__renderFrame(2)")
                    clean=page.screenshot(type='png')
                    page.evaluate("window.__VES_CAPTION__='Short caption'; window.__renderFrame(2)")
                    captioned=page.screenshot(type='png')
                    with Image.open(io.BytesIO(clean)) as before, Image.open(io.BytesIO(captioned)) as after:
                        self.assertEqual(before.convert('RGB').getpixel((int(width*.1),int(height*(.775 if height>width else .875)))),
                                         after.convert('RGB').getpixel((int(width*.1),int(height*(.775 if height>width else .875)))))
                        self.assertIsNotNone(ImageChops.difference(before.convert('RGB'),after.convert('RGB')).getbbox())
                    page.evaluate('window.__CFG__.suppressCaptions=true; window.__renderFrame(2)')
                    self.assertEqual(clean,page.screenshot(type='png'))
                    page.evaluate('window.__CFG__.suppressCaptions=false')
                    page.evaluate("""() => {
                      window.__CFG__.suppressCaptions=true;
                      window.__CFG__.showSceneCaption=false;
                      window.__SCENE__={type:'scene',heading:'Test',visualElements:['Object'],
                                         caption:'Legacy caption',durationSec:5};
                      window.__VES_CAPTION__='Injected caption';
                      window.__renderFrame(2);
                    }""")
                    no_captions=page.screenshot(type='png')
                    page.evaluate("""() => {
                      delete window.__SCENE__.caption;window.__VES_CAPTION__='';
                      window.__renderFrame(2);
                    }""")
                    self.assertEqual(no_captions,page.screenshot(type='png'))
                    self.assertFalse(errors, errors)
                    page.close()
            finally:
                browser.close()

    def test_styles_render_deterministically_in_both_orientations(self):
        renderer = ROOT/'engine'/'src'/'renderer'
        template = (renderer/'template.html').read_text(encoding='utf-8-sig')
        scripts = list(sorted((ROOT/'engine'/'src'/'data').glob('*.js')))
        scripts += [renderer/name for name in ('engine.js','components.js','styles.js','scenes.js','director.js')]
        template = template.replace('<!--VES_ENGINE-->', '\n'.join(
            '<script>'+path.read_text(encoding='utf-8')+'</script>' for path in scripts))
        scenes = [
            {'type': 'scene', 'heading': 'Documentary', 'visualElements': ['Observation', 'Evidence']},
            {'type': 'diagram', 'heading': 'Infographic', 'visualElements': ['Cause', 'Effect']},
            {'type': 'chart', 'heading': 'Data', 'data': [{'label': 'A', 'value': 3}, {'label': 'B', 'value': 8}]},
            {'type': 'map', 'heading': 'Geography', 'highlightCountries': ['Brazil'],
             'points': [{'label': 'A', 'lon': -50, 'lat': -10}, {'label': 'B', 'lon': 20, 'lat': 40}],
             'routes': [{'from': 'A', 'to': 'B'}]},
            {'type': 'kinetic', 'heading': 'Typography', 'onScreenText': ['A moving idea']},
            {'type': 'character', 'heading': 'Character', 'visualElements': ['Hello', 'World']},
            {'type': 'title', 'heading': 'A story about economics'},
            {'type': 'title', 'heading': 'A story about space'},
            {'type': 'orbit', 'heading': 'Orbit and gravity'},
            {'type': 'drag', 'heading': 'Atmospheric drag'},
            {'type': 'solar-activity', 'heading': 'Solar activity'},
            {'type': 'reentry', 'heading': 'Reentry'},
            {'type': 'space', 'heading': 'Satellites'},
            {'type': 'tracking', 'heading': 'Tracking'},
            {'type': 'reboost', 'heading': 'Reboost'},
        ]
        candidates = [r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
                      r'C:\Program Files\Microsoft\Edge\Application\msedge.exe']
        exe = next((p for p in candidates if os.path.isfile(p)), None)
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=exe, headless=True)
            try:
                for width, height in [(640, 360), (360, 640)]:
                    page = browser.new_page(viewport={'width': width, 'height': height})
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    page.set_content(template, wait_until='load')
                    self.assertEqual(page.locator('#c').bounding_box()['y'], 0)
                    page.evaluate('cfg => window.__CFG__ = cfg', {'width': width, 'height': height, 'fps': 30})
                    self.assertGreater(page.evaluate('window.VES.world.length'), 100)
                    headline='Earth observation satellites may fly low for sharper images while accepting more drag'
                    drawn=page.evaluate("""headline => {
                      const context=document.getElementById('c').getContext('2d');
                      const proto=CanvasRenderingContext2D.prototype, original=proto.fillText, calls=[];
                      proto.fillText=function(text,...args){ calls.push(text); return original.call(this,text,...args); };
                      window.VES.render.kineticText(context,headline,100,80,200,
                        {fontSize:36,maxLines:2,shrinkToFit:true,p:1,mode:'fade-up'});
                      proto.fillText=original;
                      return calls;
                    }""",headline)
                    self.assertEqual(' '.join(drawn),headline)
                    if height > width:
                        labels=page.evaluate("""() => {
                          const original=CanvasRenderingContext2D.prototype.fillText;
                          const calls=[];
                          CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...rest){
                            const transform=this.getTransform();
                            calls.push({text, y:transform.b*x+transform.d*y+transform.f});
                            return original.call(this,text,x,y,...rest);
                          };
                          window.__CFG__.burnSubtitles=true;
                          window.__SCENE__={type:'orbit',durationSec:5};
                          window.__renderFrame(1);
                          CanvasRenderingContext2D.prototype.fillText=original;
                          window.__CFG__.burnSubtitles=false;
                          return calls;
                        }""")
                        orbit_labels=[x for x in labels if x['text'] in ('SIDEWAYS MOTION','GRAVITY PULLS INWARD')]
                        self.assertEqual(len(orbit_labels),2)
                        self.assertTrue(all(item['y'] < height*0.71 for item in orbit_labels))
                    for scene in scenes:
                        with self.subTest(format=(width, height), style=scene['type']):
                            page.evaluate('s => window.__SCENE__ = s', {**scene, 'durationSec': 5})
                            page.evaluate('window.__renderFrame(1)')
                            first = page.screenshot(type='png')
                            page.evaluate('window.__renderFrame(1)')
                            self.assertEqual(first, page.screenshot(type='png'))
                            if scene['type'] == 'orbit':
                                page.evaluate("window.__VES_CAPTION__='Safe subtitle'; window.__renderFrame(1)")
                                with Image.open(io.BytesIO(first)) as before, Image.open(io.BytesIO(page.screenshot(type='png'))) as after:
                                    bounds=ImageChops.difference(before.convert('RGB'),after.convert('RGB')).getbbox()
                                self.assertIsNotNone(bounds)
                                self.assertGreaterEqual(bounds[0], int(width*0.08)-1)
                                self.assertLessEqual(bounds[2], int(width*0.92)+1)
                                self.assertLessEqual(bounds[3], int(height*(0.81 if height>width else 0.91))+1)
                                page.evaluate("window.__VES_CAPTION__=''; window.__renderFrame(1)")
                                page.evaluate("window.__SCENE__.animation={motionRate:2}; window.__renderFrame(1)")
                                self.assertNotEqual(first,page.screenshot(type='png'))
                            page.evaluate('window.__renderFrame(2)')
                            self.assertNotEqual(first, page.screenshot(type='png'))
                            if scene['type'] == 'map':
                                route_frame=page.screenshot(type='png')
                                invalid={**scene, 'durationSec': 5, 'routes': [{'from': 'A', 'to': 'unknown'}]}
                                page.evaluate('s => window.__SCENE__ = s',invalid)
                                page.evaluate('window.__renderFrame(2)')
                                self.assertNotEqual(route_frame,page.screenshot(type='png'))
                            with Image.open(io.BytesIO(first)) as image:
                                self.assertGreater(len(image.convert('RGB').getcolors(width*height) or []), 20)
                            self.assertFalse(errors, errors)
                    page.close()
            finally:
                browser.close()


if __name__ == '__main__':
    unittest.main()
