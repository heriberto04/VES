import unittest, json, os, subprocess, sys, tempfile, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PY = sys.executable

class TimelineTests(unittest.TestCase):
    def test_build_timeline_infers_scene_types(self):
        tmp = Path(tempfile.mkdtemp(prefix='ves-test-'))
        try:
            proj = tmp/'proj'
            (proj/'direction').mkdir(parents=True)
            (proj/'writing').mkdir(parents=True)
            (proj/'production'/'narration').mkdir(parents=True)
            script = {'title':'T','sections':[{'id':'s1','narration':'hello world','purpose':'hook','visualDirection':'big title'},{'id':'s2','narration':'because this leads to that then result','purpose':'explain','visualDirection':'cause effect'}]}
            story = {'projectName':'p','format':'short-form','style':{'palette':['#111','#222','#333','#444','#eee']},'scenes':[
                {'id':'s1','sectionId':'s1','narration':'hello world','title':'T','visualElements':['A']},
                {'id':'s2','sectionId':'s2','narration':'because this leads to that then result','visualElements':['cause','effect','result']}
            ]}
            (proj/'writing'/'script.json').write_text(json.dumps(script), encoding='utf-8')
            (proj/'direction'/'storyboard.short.json').write_text(json.dumps(story), encoding='utf-8')
            cmd=[PY, str(ROOT/'scripts'/'build_timeline.py'),'--project',str(proj),'--format','short-form']
            r=subprocess.run(cmd,capture_output=True,text=True)
            self.assertEqual(r.returncode,0,r.stdout+r.stderr)
            tl=json.loads((proj/'production'/'timeline.short.json').read_text(encoding='utf-8'))
            self.assertEqual(len(tl['scenes']),2)
            self.assertIn('scenePlan', tl['scenes'][1])
            self.assertTrue(tl['scenes'][1]['camera']['type'])
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

if __name__=='__main__':
    unittest.main()
