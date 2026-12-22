"""Render independently staged dashboard style studies in the VES engine."""
import argparse
import base64
import io
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

from visual_styles import STYLES
from local_settings import browser_executable

ROOT=Path(__file__).resolve().parents[1]
RENDERER=ROOT/'engine'/'src'/'renderer'
MODULES=('engine.js','vector-scene.js','layout.js','components.js','styles.js','scenes.js','illustrations.js',
         'energy-scenes.js','illustration-assets.js','illustration-plates.js','editorial.js','director.js')


def prop(asset, label, x, y, size, action='still'):
    return {'id':asset,'asset':asset,'label':label,'action':action,'at':[x,y],'portrait':[x,y],'size':size}


def seed_sketch():
    layers=[]
    def stroke(name, commands, color='#584233', fill=None, width=.007):
        layer={'id':name,'semantic':name,'role':'focal','shape':'path','commands':commands,
               'frame':{'x':.04,'y':.04,'w':.92,'h':.92},'stroke':color,'strokeWidth':width}
        if fill:
            layer['fill']=fill
        layers.append(layer)
    stroke('stem',[['M',.47,.59],['C',.45,.40,.49,.21,.65,.09]])
    stroke('left leaf',[['M',.49,.39],['C',.35,.33,.17,.37,.12,.16],['C',.32,.17,.45,.20,.49,.39],['Z']],
           fill='#c6c891')
    stroke('right leaf',[['M',.55,.26],['C',.74,.27,.89,.19,.91,.06],['C',.72,.06,.57,.14,.55,.26],['Z']],
           fill='#9ba66e')
    stroke('left leaf veins',[['M',.17,.19],['Q',.33,.25,.46,.36],['M',.23,.30],['L',.31,.27],
                              ['M',.34,.22],['L',.38,.30]],width=.003)
    stroke('right leaf veins',[['M',.87,.09],['Q',.72,.15,.57,.24],['M',.73,.10],['L',.71,.17],
                               ['M',.80,.18],['L',.77,.13]],width=.003)
    stroke('ground line',[['M',.03,.59],['Q',.43,.56,.96,.61]],width=.004)
    stroke('root system',[['M',.47,.59],['C',.47,.69,.64,.80,.61,.98],['M',.49,.69],['Q',.35,.71,.26,.81],
                          ['M',.37,.73],['L',.32,.91],['M',.56,.79],['Q',.75,.76,.83,.83],
                          ['M',.64,.79],['L',.77,.95]],width=.005)
    for index in range(36):
        x=.06+((index*37)%86)/100
        y=.62+((index*19)%31)/100
        stroke(f'pencil hatch {index}',[['M',x,y],['L',x+.021,y+.012]],'#a3856d',width=.0025)
    return {'version':'vector-v1','background':{'top':'#f1e7d4','bottom':'#e2cfac'},'layers':layers}


STUDIES={
    'cinematic-documentary': {
        'graphic':'orbit','title':'Above the blue limb','eyebrow':'ORBITAL DOCUMENTARY',
        'subtitle':'A view from low Earth orbit'},
    'modern-motion': {
        'graphic':'flow','title':'From signal to decision','eyebrow':'A THREE-STEP PROCESS',
        'visualElements':['SENSE','COMPARE','ACT']},
    'detailed-3d-inspired': {
        'graphic':'solar-energy','energyStage':'storage','energyAction':'circuit','title':'Inside a storage system',
        'eyebrow':'PERSPECTIVE MODEL'},
    'premium-25d': {
        'graphic':'water-cycle','waterPhase':'cycle','title':'A river returns to the sky','eyebrow':'WATER CYCLE'},
    'editorial-cutout': {
        'graphic':'illustration-plate','title':'A sales receipt leaves a trail','eyebrow':'THE PAPER TRAIL',
        'illustration':{'setting':'exchange','view':'split','side':'left','signal':'hold',
                        'objects':[prop('bank','Bank',.27,.52,.54),prop('payment','Receipt',.69,.54,.57)],
                        'connections':[['bank','payment']]}},
    'hand-drawn': {
        'graphic':'vector-scene','title':'The first root','eyebrow':'BOTANICAL FIELD SKETCH',
        'artwork':seed_sketch()},
    'premium-infographic': {
        'graphic':'chart','title':'Four readings, one comparison','eyebrow':'ILLUSTRATIVE DATA',
        'data':[{'label':'A','value':26},{'label':'B','value':51},
                {'label':'C','value':34},{'label':'D','value':72}]},
}


def render(output):
    if set(STUDIES)!=set(STYLES):
        raise ValueError('Provide a distinct study for every built-in visual style.')
    template=(RENDERER/'template.html').read_text(encoding='utf-8-sig')
    scripts=[*(sorted((RENDERER.parent/'data').glob('*.js'))),*(RENDERER/name for name in MODULES)]
    template=template.replace('<!--VES_ENGINE-->', '\n'.join(
        '<script>'+path.read_text(encoding='utf-8-sig')+'</script>' for path in scripts))
    frames={}
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(executable_path=browser_executable(),args=['--force-color-profile=srgb'])
        page=browser.new_page(offline=True)
        page.set_content(template,wait_until='load')
        page.evaluate('window.__CFG__={width:1024,height:576,fps:30,showSceneCaption:false,suppressCaptions:true}')
        for style,study in STUDIES.items():
            mode='full-bleed' if study['graphic'] in ('solar-energy','water-cycle','illustration-plate','vector-scene') else 'contained'
            scene={'id':style,'visualStyle':style,'stylePreset':style,'palette':STYLES[style]['palette'],
                   'type':'editorial','durationSec':5,'composition':{'engine':'editorial-v1','visualMode':mode},
                   **study}
            result=page.evaluate("""scene=>{
                window.__SCENE__=scene;
                if(scene.illustration) {
                    const issue=VES.illustrationPlates.validate(scene.illustration);
                    if(issue) throw new Error(issue);
                }
                if(scene.artwork) {
                    const issues=VES.vectorScene.validate(scene.artwork);
                    if(issues.length) throw new Error(issues[0].message);
                }
                window.__renderFrame(3.6);
                return {image:document.querySelector('canvas').toDataURL('image/jpeg',.94),
                        layout:window.__VES_LAYOUT_REPORT__};
            }""",scene)
            if not result['layout'] or not result['layout']['valid']:
                raise ValueError(f"{style}: {result['layout']}")
            image=Image.open(io.BytesIO(base64.b64decode(result['image'].split(',',1)[1]))).convert('RGB')
            image.thumbnail((640,360),Image.Resampling.LANCZOS)
            frames[style]=image
        browser.close()
    output.mkdir(parents=True,exist_ok=True)
    for style,image in frames.items():
        image.save(output/f'{style}.jpg',quality=93)
    print(f'Rendered {len(frames)} dashboard studies in {output}')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=ROOT/'dashboard'/'previews')
    render(parser.parse_args().output)
