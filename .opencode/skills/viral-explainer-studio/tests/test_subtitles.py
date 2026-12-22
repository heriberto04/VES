import unittest, json, tempfile, shutil, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
PY=sys.executable

class SubtitleTests(unittest.TestCase):
    def test_sync_subtitles_manifest_segment(self):
        tmp=Path(tempfile.mkdtemp(prefix='ves-sub-'))
        try:
            proj=tmp/'p'
            (proj/'production'/'narration').mkdir(parents=True)
            man={'project':'p','voiceName':'El Narrador - Ingles','language':'English','master':{'durationSec':3.0,'file':str(proj/'production'/'narration'/'narration-master.wav')},
                 'segments':[{'id':'s1','index':1,'status':'ok','durationSec':1.5,'text':'Hello world this is a test.'},{'id':'s2','index':2,'status':'ok','durationSec':1.5,'text':'Second line here.'}]}
            (proj/'production'/'narration'/'narration-manifest.json').write_text(json.dumps(man), encoding='utf-8')
            cmd=[PY,str(ROOT/'scripts'/'sync_subtitles.py'),'--project',str(proj),'--format','short-form','--method','manifest-segment']
            r=subprocess.run(cmd,capture_output=True,text=True)
            self.assertEqual(r.returncode,0,r.stdout+r.stderr)
            srt=(proj/'production'/'subtitles'/'subtitles.short-form.srt').read_text(encoding='utf-8')
            self.assertIn('Hello world', srt)
            meta=json.loads((proj/'production'/'subtitles'/'subtitles.short-form.meta.json').read_text(encoding='utf-8'))
            self.assertEqual(meta['method'],'manifest-segment-weighted')
            self.assertGreater(meta['cueCount'],0)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

if __name__=='__main__':
    unittest.main()
