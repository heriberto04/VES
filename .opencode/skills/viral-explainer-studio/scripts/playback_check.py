"""Play a local production MP4 at multiple points and record browser evidence."""
import argparse
import hashlib
import json
from pathlib import Path

from playwright.sync_api import sync_playwright
from local_settings import browser_executable


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--video',type=Path,required=True)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--continuous',action='store_true',help='Play the complete export at normal speed')
    args=parser.parse_args()
    video=args.video.resolve(strict=True)
    if args.output.exists():
        raise SystemExit('Refusing to overwrite an existing playback report')
    executable=browser_executable()
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(executable_path=executable,args=['--autoplay-policy=no-user-gesture-required'])
        page=browser.new_page()
        page.goto(video.as_uri(),wait_until='domcontentloaded')
        player=page.locator('video')
        player.wait_for()
        page.wait_for_function("document.querySelector('video').readyState >= 2")
        media=player.evaluate("""async (video,continuous)=>{
          video.pause();video.muted=false;video.volume=.3;
          if(continuous){
            const before=video.getVideoPlaybackQuality();
            const problems=[];
            for(const kind of ['waiting','stalled','error'])
              video.addEventListener(kind,()=>problems.push({kind,time:video.currentTime}));
            const started=performance.now();
            const finished=new Promise((resolve,reject)=>{
              const timer=setTimeout(()=>reject(new Error('Playback did not finish at normal speed')),
                (video.duration+20)*1000);
              video.addEventListener('ended',()=>{clearTimeout(timer);resolve();},{once:true});
            });
            await video.play();
            await finished;
            const now=video.getVideoPlaybackQuality();
            const audio=video.webkitAudioDecodedByteCount;
            return {width:video.videoWidth,height:video.videoHeight,durationSec:video.duration,
              wallSeconds:(performance.now()-started)/1000,problems,
              samples:[{startSec:0,lastSec:video.currentTime,decodedFrames:now.totalVideoFrames-before.totalVideoFrames,
                droppedFrames:now.droppedVideoFrames-before.droppedVideoFrames,
                decodedAudioBytes:Number.isFinite(audio)?audio:null,error:video.error?.message||null}]};
          }
          const samples=[];
          for(const fraction of [.04,.30,.56,.82,.94]){
            const start=Math.max(0,Math.min(video.duration-1.3,video.duration*fraction));
            video.currentTime=start;
            if(video.seeking) await new Promise(resolve=>video.addEventListener('seeked',resolve,{once:true}));
            const before=video.getVideoPlaybackQuality();
            const audioBefore=video.webkitAudioDecodedByteCount;
            await video.play();
            await new Promise((resolve,reject)=>{
              const timer=setTimeout(()=>reject(new Error('Playback stopped advancing')),7000);
              const watcher=()=>{
                if(video.currentTime>=start+.85||video.ended){
                  clearTimeout(timer);resolve();
                }else video.requestVideoFrameCallback(watcher);
              };
              video.requestVideoFrameCallback(watcher);
            });
            video.pause();
            const now=video.getVideoPlaybackQuality();
            samples.push({startSec:start,lastSec:video.currentTime,
              decodedFrames:now.totalVideoFrames-before.totalVideoFrames,
              droppedFrames:now.droppedVideoFrames-before.droppedVideoFrames,
              decodedAudioBytes:Number.isFinite(audioBefore)?video.webkitAudioDecodedByteCount-audioBefore:null,
              error:video.error?.message||null});
          }
          return {width:video.videoWidth,height:video.videoHeight,durationSec:video.duration,samples};
        }""",args.continuous)
        browser.close()
    digest=hashlib.sha256()
    with video.open('rb') as stream:
        for chunk in iter(lambda:stream.read(1024*1024),b''):
            digest.update(chunk)
    passed=all(s['decodedFrames']>0 and s['lastSec']>s['startSec'] and not s['error']
               and (s['decodedAudioBytes'] is None or s['decodedAudioBytes']>0) for s in media['samples'])
    if args.continuous:
        passed=passed and media['samples'][0]['lastSec'] >= media['durationSec']-.05 and not media['problems']
    scope=('Full-speed browser playback to media end' if args.continuous else 'Sampled browser playback and decoding')
    report={'status':'pass' if passed else 'fail','video':str(video),'sha256':digest.hexdigest(),**media,
            'scope':scope+'; no judgment of audio listening, motion, or caption timing.'}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    with args.output.open('x',encoding='utf8') as stream:
        json.dump(report,stream,indent=2)
    print(json.dumps(report))
    return 0 if passed else 1


if __name__=='__main__':
    raise SystemExit(main())
