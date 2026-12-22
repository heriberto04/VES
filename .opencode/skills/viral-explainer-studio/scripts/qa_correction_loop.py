import json, os, argparse, subprocess, shutil, datetime, sys

# Controlled QA correction + rerender orchestrator.
# Fix classes: missing/invalid narration manifest (regenerate narration), missing timeline/subtitles (rebuild), render/qa mismatch (rerender).
# Bounded attempts. No silent critical failures.

def run(cmd):
    r=subprocess.run(cmd,capture_output=True,text=True,encoding='utf-8',errors='replace')
    return r.returncode, (r.stdout or '') + ('\n'+r.stderr if r.stderr else '')

def load_json(path):
    return json.load(open(path,'r',encoding='utf-8-sig'))

def write_json(path,obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    json.dump(obj, open(path,'w',encoding='utf-8'), indent=2, ensure_ascii=False)


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--project', required=True)
    ap.add_argument('--format', required=True, choices=['long-form','short-form'])
    ap.add_argument('--quality', default='preview', choices=['preview','production'])
    ap.add_argument('--max-passes', type=int, default=2)
    ap.add_argument('--script-text-file', default=None)
    ap.add_argument('--allow-narration-regen', action='store_true', help='Allow rerunning VoiceStudio narration (uses local VoiceStudio).')
    args=ap.parse_args()
    proj=os.path.abspath(args.project)
    py=sys.executable
    scripts=os.path.join(os.path.dirname(__file__))
    report={'project':os.path.basename(proj),'format':args.format,'quality':args.quality,'startedAt':datetime.datetime.now().isoformat(),'maxPasses':args.max_passes,'passes':[],'finalPassed':False}

    def qa(video=None):
        cmd=[py, os.path.join(scripts,'quality_check.py'),'--project',proj,'--format',args.format,'--quality',args.quality]
        if video: cmd+=['--video',video]
        code,out=run(cmd)
        qpath=os.path.join(proj,'reports','quality-report.json')
        q=load_json(qpath) if os.path.exists(qpath) else {'passed':False,'checks':[],'error':out[-1000:]}
        return code,out,q,qpath

    for attempt in range(1, args.max_passes+2): # initial + fixes
        pass_rec={'attempt':attempt,'actions':[]}
        # build timeline/subtitles first
        code,out=run([py, os.path.join(scripts,'build_timeline.py'),'--project',proj,'--format',args.format])
        pass_rec['actions'].append({'action':'build_timeline','exit':code,'ok':code==0,'tail':out[-800:]})
        if code!=0:
            pass_rec['result']='failed-build-timeline'; report['passes'].append(pass_rec); break
        code,out=run([py, os.path.join(scripts,'sync_subtitles.py'),'--project',proj,'--format',args.format,'--method','manifest-segment'])
        pass_rec['actions'].append({'action':'sync_subtitles','exit':code,'ok':code==0,'tail':out[-800:]})
        if code!=0:
            pass_rec['result']='failed-sync-subtitles'; report['passes'].append(pass_rec); break

        # render
        code,out=run([py, os.path.join(scripts,'render_video.py'),'--project',proj,'--format',args.format,'--quality',args.quality])
        pass_rec['actions'].append({'action':'render','exit':code,'ok':code==0,'tail':out[-1200:]})
        if code!=0:
            pass_rec['result']='failed-render'; report['passes'].append(pass_rec); break
        # QA
        _,qa_out,q,qpath = qa()
        pass_rec['qa']={'passed':q.get('passed'),'summary':q.get('summary'),'report':qpath}
        pass_rec['failures']=[c for c in q.get('checks',[]) if c.get('status')=='fail']
        report['passes'].append(pass_rec)
        if q.get('passed'):
            report['finalPassed']=True
            break
        # classify
        failures=pass_rec['failures']
        can_fix=False
        needs_narration=any(f['id'].startswith('narration.') or f['id']=='audio.stream' for f in failures)
        if needs_narration and args.allow_narration_regen:
            can_fix=True
            cmd=[py, os.path.join(scripts,'generate_narration.py'),'--project',proj]
            if args.script_text_file:
                cmd += ['--text-file', args.script_text_file]
            code,out=run(cmd)
            pass_rec['actions'].append({'action':'regenerate_narration','exit':code,'ok':code==0,'tail':out[-1200:]})
            if code!=0:
                pass_rec['result']='narration-fix-failed'; break
        # timeline/subtitle/render issues are fixed by loop rebuild/rerender; only continue if attempts remain
        render_related=any(f['category'] in ('video','story','audio') for f in failures)
        if not (can_fix or render_related):
            pass_rec['result']='unfixable-failures'; break
        if attempt >= args.max_passes+1:
            pass_rec['result']='max-passes-reached'; break
        # continue to next pass
    report['finishedAt']=datetime.datetime.now().isoformat()
    out_path=os.path.join(proj,'reports',f'correction-loop.{args.format}.{args.quality}.json')
    write_json(out_path, report)
    print(json.dumps({'ok':report['finalPassed'],'report':out_path,'passes':len(report['passes'])}, ensure_ascii=False))
    sys.exit(0 if report['finalPassed'] else 2)

if __name__=='__main__':
    main()
