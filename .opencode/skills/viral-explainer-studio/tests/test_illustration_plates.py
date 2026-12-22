import copy
import os
from pathlib import Path
import sys
import unittest

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from illustration_similarity import (adjacent_repeat_run, construction_signature, distance,
                                      encoded_signature)
from visual_director import deterministic_plan
from visual_styles import STYLES

PLATE={'setting':'dispatch','secondary':'junction','view':'split','side':'left','signal':'lost',
       'objects':[{'id':'display','asset':'monitor','action':'stale','at':[.22,.52],'portrait':[.43,.26],
                   'size':.54,'label':'Stale display'},
                  {'id':'truck','asset':'truck','action':'drive','at':[.76,.56],'portrait':[.57,.74],
                   'size':.52,'label':'Truck still moving'}],
       'connections':[['truck','display']]}


class IllustrationTests(unittest.TestCase):
    def test_similarity_ignores_label_and_camera_but_detects_action(self):
        first={'illustration':PLATE,'visualStyle':'premium-25d'}
        second=copy.deepcopy(first)
        second['visualStyle']='hand-drawn'
        second['illustration']['objects'][0]['label']='Different label'
        self.assertEqual(construction_signature(first),construction_signature(second))
        second['illustration']['objects'][0]['action']='track'
        self.assertNotEqual(construction_signature(first),construction_signature(second))
        self.assertEqual(adjacent_repeat_run([False,True,True,False,True]),3)

    def test_pixel_similarity_ignores_outside_title_and_caption(self):
        first=Image.new('RGB',(300,150),'#223344')
        ImageDraw.Draw(first).rectangle((125,44,169,76),fill='orange')
        second=first.copy()
        ImageDraw.Draw(second).rectangle((0,0,90,35),fill='white')
        bounds={'x':100,'y':22,'w':160,'h':90}
        self.assertEqual(distance(encoded_signature(first,bounds,300,150),
                                  encoded_signature(second,bounds,300,150)),0)
        ImageDraw.Draw(second).ellipse((160,41,244,86),fill='white')
        self.assertGreater(distance(encoded_signature(first,bounds,300,150),
                                    encoded_signature(second,bounds,300,150)),.055)

    def test_director_records_illustrated_connections_and_both_placements(self):
        plan=deterministic_plan({'graphic':'illustration-plate','type':'editorial',
                                 'narration':'The truck moves but the position is stale.','illustration':PLATE})
        direction=plan['direction']['illustration']
        self.assertEqual(direction['connections'],[['truck','display']])
        self.assertEqual(direction['connectionState'],'lost')
        self.assertEqual(direction['actors'][1]['portrait'],[.57,.74])

    def test_layered_style_frames_validate_and_animate(self):
        folder=ROOT/'engine/src/renderer'
        names=('engine.js','vector-scene.js','layout.js','components.js','styles.js','scenes.js',
               'illustrations.js','energy-scenes.js','illustration-assets.js','illustration-plates.js',
               'editorial.js','director.js')
        template=(folder/'template.html').read_text(encoding='utf8').replace('<!--VES_ENGINE-->',
            '\n'.join('<script>'+ (folder/name).read_text(encoding='utf8') +'</script>' for name in names))
        edge=next((p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
                               r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.isfile(p)),None)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=edge)
            page=browser.new_page()
            page.set_content(template)
            for w,h in [(640,360),(360,640)]:
                page.evaluate('cfg=>window.__CFG__=cfg',{'width':w,'height':h,'burnSubtitles':True})
                hashes=set()
                for name,style in STYLES.items():
                    with self.subTest(style=name,width=w):
                        scene={'id':name,'title':'LAST KNOWN FIX','type':'editorial',
                               'graphic':'illustration-plate','illustration':PLATE,'visualStyle':name,
                               'composition':{'engine':'editorial-v1','visualMode':'full-bleed'},
                               'durationSec':4,'palette':style['palette']}
                        result=page.evaluate("""scene=>{
                            window.__SCENE__=scene;
                            window.__VES_CAPTION__='The truck keeps moving.';
                            window.__renderFrame(1);
                            const first=document.querySelector('canvas').toDataURL();
                            window.__renderFrame(3);
                            return {first, second:document.querySelector('canvas').toDataURL(),
                              layout:window.__VES_LAYOUT_REPORT__, cache:window.VES.illustrationPlates.stats()};
                        }""",scene)
                        self.assertNotEqual(result['first'],result['second'])
                        self.assertTrue(result['layout']['valid'],result['layout']['issues'])
                        self.assertGreater(result['cache']['assetHits'],0)
                        hashes.add(result['second'])
                self.assertEqual(len(hashes),len(STYLES))
            issue=page.evaluate('p=>VES.illustrationPlates.validate(p)',{**PLATE,'connections':[['truck','absent']]})
            self.assertIn('authored objects',issue)
            browser.close()

    def test_geometry_catches_mutations_and_preserves_ground_contact_through_motion(self):
        folder=ROOT/'engine/src/renderer'
        edge=next((p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
                               r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.isfile(p)),None)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=edge)
            page=browser.new_page()
            for name in ('engine.js','illustration-assets.js','illustration-plates.js'):
                page.add_script_tag(path=folder/name)
            result=page.evaluate("""() => {
              const {resolveVehicle,wheelTurn}=VES.illustrationAssets;
              const region={x:0,y:0,w:640,h:360};
              const truck={id:'a',asset:'truck',action:'drive',at:[.5,.5],size:.55};
              const states=[0,.25,.5,.75,1].map(p=>VES.illustrationPlates.staged(region,[truck],false,'wide',p).get('a'));
              return {
                shoulder:VES.illustrationAssets.shoulderAttached,
                truck:resolveVehicle('truck'),
                tractor:resolveVehicle('tractor'),
                unequal:resolveVehicle('truck',{wheels:[{x:-66,r:21},{x:79,r:24}]}).issues,
                detached:resolveVehicle('truck',{wheels:[{x:-110,r:21},{x:104,r:16}]}).issues,
                states:states.map(s=>({x:s.x,travel:s.travel,scale:s.size/240,angle:wheelTurn(s.travel,s.rig.wheels[0].r)}))
              };
            }""")
            browser.close()
        self.assertFalse(result['truck']['issues'])
        self.assertTrue(result['shoulder'])
        self.assertFalse(result['tractor']['issues'])
        self.assertTrue(result['tractor']['warnings'])
        for label in ('truck','tractor'):
            rig=result[label]
            self.assertTrue(all(w['y']+w['r']==rig['design']['ground'] for w in rig['wheels']))
        self.assertIn('Paired wheel sizes differ',result['unequal'])
        self.assertIn('Wheel axle is disconnected from the chassis',result['detached'])
        states=result['states']
        self.assertEqual(states[0]['angle'],0)
        for previous,current in zip(states,states[1:]):
            self.assertLess(previous['angle'],current['angle'])
            moved=current['x']-previous['x']
            self.assertAlmostEqual((current['angle']-previous['angle'])*21*current['scale'],moved)


if __name__=='__main__':
    unittest.main()
