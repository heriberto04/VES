import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'scripts'))
from encoder import apply_profile, recommend_profile
from solar_showcase import BEATS, build_scene
from visual_director import deterministic_plan
from visual_styles import STYLES, apply_selection, load_selection, recommend
from visual_review import intersects


class ProductionUpgradeTests(unittest.TestCase):
    def test_topic_rankings_and_persistence(self):
        self.assertEqual(recommend('finance, markets and banking data')[0]['id'], 'premium-infographic')
        self.assertEqual(recommend('ancient history')[0]['id'], 'editorial-cutout')
        with tempfile.TemporaryDirectory() as temporary:
            project=Path(temporary)
            subprocess.run([sys.executable,str(ROOT/'scripts/visual_styles.py'),'--project',str(project),
                            '--topic','ancient history','--style','auto'],check=True,capture_output=True)
            selection=load_selection(project)
            scene={}
            apply_selection(scene,selection)
            self.assertEqual(scene['visualStyle'],'editorial-cutout')
            self.assertEqual(scene['palette'],STYLES['editorial-cutout']['palette'])
            with self.assertRaises(ValueError):
                apply_selection({'visualStyle':'modern-motion'},selection)

    def test_encoder_profiles_preserve_balanced_and_fast_quantizers(self):
        for encoder,flag,default in [('libx264','-crf','medium'),('h264_nvenc','-cq','p4')]:
            options=['-preset',default,flag,'20']
            self.assertEqual(apply_profile(encoder,options,'balanced'),options)
            self.assertEqual(apply_profile(encoder,options,'quality')[-1],'17')
            self.assertEqual(apply_profile(encoder,options,'fast')[-1],'20')
        self.assertEqual(recommend_profile('long-form',False,4),'fast')
        self.assertEqual(recommend_profile('long-form',True,4),'balanced')
        self.assertEqual(recommend_profile('short-form',False,4),'balanced')

    def test_caption_overlap_ignores_touching_regions(self):
        focus={'x':20,'y':30,'w':60,'h':30}
        self.assertFalse(intersects(focus,{'x':20,'y':60,'w':60,'h':14}))
        self.assertTrue(intersects(focus,{'x':20,'y':59,'w':60,'h':14}))

    def test_director_carries_a_script_specific_direction(self):
        scene=build_scene(0,BEATS[3],'premium-infographic',4.8)
        plan=deterministic_plan(scene)
        self.assertEqual(plan['sceneType'],'editorial')
        self.assertEqual(plan['direction']['action'],scene['visualBrief']['action'])
        self.assertEqual(plan['direction']['visualStyle'],'premium-infographic')
        self.assertEqual(plan['direction']['timing']['durationSec'],4.8)

    def test_all_showcase_styles_render_distinct_images_and_animate_in_both_formats(self):
        renderer=ROOT/'engine/src/renderer'
        order=('engine.js','vector-scene.js','layout.js','components.js','styles.js','scenes.js',
               'illustrations.js','energy-scenes.js','editorial.js','director.js')
        html=(renderer/'template.html').read_text(encoding='utf8').replace('<!--VES_ENGINE-->',
            '\n'.join('<script>'+ (renderer/name).read_text(encoding='utf8') +'</script>' for name in order))
        candidates=[r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
                    r'C:\Program Files\Microsoft\Edge\Application\msedge.exe']
        exe=next((path for path in candidates if os.path.isfile(path)),None)
        with sync_playwright() as playwright:
            browser=playwright.chromium.launch(executable_path=exe)
            page=browser.new_page()
            page.set_content(html)
            for w,h in [(640,360),(360,640)]:
                page.evaluate('cfg=>window.__CFG__=cfg',{'width':w,'height':h,'burnSubtitles':True,
                                                         'transitionMode':'crossfade'})
                images=set()
                for style in STYLES:
                    with self.subTest(style=style,width=w):
                        scenes=[build_scene(i,BEATS[j],style,3) for i,j in enumerate((0,3,5))]
                        frames=page.evaluate("""scenes=>{
                            const results=[]; const canvas=document.querySelector('canvas');
                            let previous=null;
                            for(const scene of scenes){
                              window.__PREV_SCENE__=previous;window.__SCENE__=scene;
                              window.__renderFrame(.12);
                              const entry=canvas.toDataURL();
                              window.__renderFrame(.8);
                              const before=canvas.toDataURL();
                              window.__renderFrame(2.4);
                              results.push({entry:entry!==before,moved:before!==canvas.toDataURL(),
                                            report:window.__VES_LAYOUT_REPORT__});
                              previous=scene;
                            }
                            return {results,image:canvas.toDataURL()};
                        }""",scenes)
                        self.assertTrue(all(item['entry'] and item['moved'] for item in frames['results']))
                        for item in frames['results']:
                            self.assertTrue(item['report']['valid'],item['report']['issues'])
                        images.add(frames['image'])
                self.assertEqual(len(images),len(STYLES))
            browser.close()


if __name__ == '__main__':
    unittest.main()
