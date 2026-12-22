import json
import subprocess
import sys
import tempfile
from pathlib import Path
import unittest

SCRIPTS=Path(__file__).resolve().parents[1]/'scripts'
sys.path.insert(0,str(SCRIPTS))
from produce import validate_documents
from scene_selection import select_plate
from storyboard_from_script import build


class ScriptSceneSelectionTests(unittest.TestCase):
    def test_supported_script_passes_production_preflight_without_artwork_inputs(self):
        samples=[('Order','A shop prepares an order. The receipt records what the customer paid.'),
                 ('GPS failure','If the receiver loses its fix, the truck can keep moving while the displayed position stops updating.'),
                 ('GPS return','When signals return, the receiver must acquire a new fix before the display can update.')]
        script={'title':'A delivery','format':'short-form','language':'English','targetAudience':'General',
                'estimatedDurationSec':31,'hook':samples[0][1],'narration':' '.join(text for _,text in samples),
                'sections':[{'id':str(i),'heading':heading,'objective':heading,'narration':text}
                            for i,(heading,text) in enumerate(samples)],'sources':[]}
        storyboard=build(script,'delivery','short-form',30,False)
        validate_documents(script,storyboard,'short-form')
        scenes=storyboard['scenes']
        self.assertEqual([s['illustration']['setting'] for s in scenes],['exchange','dispatch','bench'])
        self.assertEqual(scenes[1]['illustration']['objects'][0]['action'],'stale')
        self.assertEqual(scenes[1]['illustration']['objects'][1]['action'],'drive')
        for scene in scenes:
            self.assertTrue(all(obj['at']!=obj['portrait'] for obj in scene['illustration']['objects']))

    def test_unsupported_subject_does_not_get_unrelated_artwork(self):
        self.assertIsNone(select_plate('The deciduous leaves turn red in autumn.'))
        self.assertIsNone(select_plate('Update the sound card driver before playback.'))

    def test_solar_script_reuses_the_specialized_renderer(self):
        script={'narration':'A solar system can charge a battery for later.','format':'short-form'}
        scene=build(script,'solar','short-form',30,False)['scenes'][0]
        self.assertEqual((scene['graphic'],scene['energyStage']),('solar-energy','storage'))

    def test_unsupported_cli_leaves_no_production_storyboard(self):
        with tempfile.TemporaryDirectory() as temp:
            project=Path(temp)
            script=project/'source.json'
            script.write_text(json.dumps({'format':'short-form','narration':'An oak drops its leaves.'}))
            result=subprocess.run([sys.executable,str(SCRIPTS/'storyboard_from_script.py'),
                                   '--project',str(project),'--script',str(script),'--format','short-form',
                                   '--require-supported'],capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn('No matching automatic illustration',result.stderr)
            self.assertFalse((project/'direction/storyboard.short.json').exists())


if __name__=='__main__':
    unittest.main()
