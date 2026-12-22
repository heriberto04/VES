"""Ground illustrated scene selection in explicit narration cues and available assets."""
import re

# Ordered from specific actions to supported subjects. A match is not a fact
# check, and unknown subjects must not inherit unrelated art.
RULES = (
    (r'stale|stops? updating|last known', 'dispatch', 'split', 'lost',
     [('monitor','stale','Last known position'),('truck','drive','Vehicle keeps moving')], [(1,0)], 'junction'),
    (r'reacquir|new fix|signals return|acquire a', 'bench', 'wide', 'flow',
     [('engineer','gesture','Verification'),('receiver','reacquire','Acquire a fix'),('monitor','track','Update display')], [(1,2)], None),
    (r'payment and delivery|order record|payment.*receipt', 'exchange', 'split', 'hold',
     [('bank','still','Payment'),('payment','still','Order record'),('truck','drive','Delivery')], [(0,1),(1,2)], 'street'),
    (r'receipt|shop prepares|customer paid', 'exchange', 'detail', 'hold',
     [('payment','still','Payment and receipt'),('person','gesture','Shop worker')], [], None),
    (r'backup clock|timing reference|precise time|clock correction', 'bench', 'profile', 'time',
     [('receiver','time','Received time'),('clock','tick','Timing reference')], [(0,1)], None),
    (r'positioning errors|ionosphere|space weather|signal lock', 'limb', 'split', 'weak',
     [('satellite','orbit','Satellite signal'),('globe','still','Earth and atmosphere'),('phone','uncertain','Position uncertainty')], [(0,2)], None),
    (r'downloaded|road atlas|street signs|offline map', 'paper', 'overhead', 'hold',
     [('notebook','still','Route reference'),('person','gesture','Check route'),('phone','local','Offline map')], [], 'junction'),
    (r'satellite.*position|satellites broadcast|constellations|several satellites', 'orbit', 'split', 'flow',
     [('satellite','orbit','Satellite input A'),('satellite-b','orbit','Satellite input B'),
      ('receiver','reacquire','Position fix'),('satellite','orbit','Other satellite inputs')], [(0,2),(1,2),(3,2)], None),
    (r'farm|tractor|cultivat|field paths', 'field', 'wide', 'flow',
     [('tractor','drive','Field pass'),('engineer','gesture','Equipment operator'),('receiver','track','Guidance display')], [(2,0)], None),
    (r'survey|construction', 'site', 'profile', 'hold',
     [('instrument','still','Measurement instrument'),('engineer','gesture','Site operator')], [], None),
    (r'\btruck\b|road route|delivery (?:route|looks|vehicle|driver)|driver checks', 'junction', 'wide', 'flow',
     [('truck','drive','Road delivery'),('person','gesture','Check route')], [], None),
    (r'position dot|dot on a map|phone.*position|navigation.*map', 'street', 'macro', 'flow',
     [('phone','track','Position on a map'),('person','still','Person using navigation')], [], None),
)

POSITIONS = {
    'split': [(.24,.55),(.76,.56),(.50,.78),(.50,.20)],
    'wide': [(.30,.66),(.69,.35),(.74,.77)],
    'macro': [(.56,.46),(.21,.72),(.76,.77)],
    'detail': [(.35,.39),(.73,.68),(.77,.24)],
    'overhead': [(.32,.62),(.70,.29),(.77,.71)],
    'profile': [(.30,.54),(.75,.55),(.52,.24)],
}
SCALES = {'split': (.54,.52,.38,.31), 'wide': (.55,.46,.35), 'macro': (.81,.33,.27),
          'detail': (.67,.47,.33), 'overhead': (.63,.40,.32), 'profile': (.60,.56,.35)}


def select_plate(narration):
    for pattern, setting, view, signal, cast, links, secondary in RULES:
        if not re.search(pattern,narration,re.IGNORECASE):
            continue
        portrait = ([(.45,.29),(.59,.74)] if signal=='lost' else
                    [(.23,.37),(.77,.37),(.50,.76),(.50,.15)] if setting=='orbit' else
                    [(.32,.39),(.69,.67),(.35,.77)])
        objects=[{'id':str(i),'asset':asset,'action':cue,'label':label,'at':list(POSITIONS[view][i]),
                  'portrait':list(portrait[i]),'size':SCALES[view][i]} for i,(asset,cue,label) in enumerate(cast)]
        if setting in ('street','junction','field') and not secondary:
            for obj in objects:
                if obj['action']=='drive':
                    obj['at'][1]=.76
                    obj['portrait'][1]=.78
                elif obj['action']=='gesture':
                    obj['portrait']=[.72,.45]
        plate={'setting':setting,'view':view,'side':'left' if view in ('split','detail') else 'right',
               'objects':objects,'connections':[[str(a),str(b)] for a,b in links],'signal':signal}
        if secondary:
            plate['secondary']=secondary
        return plate
    return None


def apply_plate(scene,plate,headline):
    names=[o['label'] for o in plate['objects']]
    cues='; '.join(f"{o['label']}: {o['action']}" for o in plate['objects'])
    narration=scene['narration']
    setting=plate['setting']+(' / '+plate['secondary'] if 'secondary' in plate else '')
    scene.update(type='editorial',graphic='illustration-plate',illustration=plate,title=headline,
                 onScreenText=[headline], purpose=narration,visualElements=names,visualDescription=cues,
                 composition={'engine':'editorial-v1','visualMode':'full-bleed'},
                 visualContext={'scriptEvidence':narration,'subject':names[0],'setting':setting,
                                'action':cues,'background':setting},
                 visualBrief={'beat':narration,'setting':setting,'foreground':names[0],
                              'midground':', '.join(names[1:]) or names[0],'background':setting,
                              'action':cues,'motion':cues,
                              'portrait':'Stage the cast at its independent portrait anchors.',
                              'landscape':f"{plate['view']} framing with action on the {plate['side']}.",
                              'continuity':'Retain recurring subjects when the named action changes.',
                              'assumptions':'Illustrated schematic; no actual route, interface or institution is implied.'})


def apply_supported_energy(scene,headline):
    """Use the existing solar renderer when the narrated subject and action match."""
    text=scene['narration'].lower()
    if not re.search(r'\b(solar|sunlight|photovoltaic|silicon cell)\b',text):
        return False
    if re.search(r'\b(stor\w*|charg\w*)\b.*\bbatter(?:y|ies)\b|\bbatter(?:y|ies)\b',text):
        stage,action,labels='storage','circuit',['Solar array','Charge controller','Battery']
    elif re.search(r'\b(absorb\w*|silicon|semiconductor|electrons?|circuit)\b',text):
        stage='cell'
        action='circuit' if 'circuit' in text else 'charge' if 'electron' in text else 'structure'
        labels=['Silicon cell','Incoming light' if action=='charge' else 'Cell layers']
    elif re.search(r'direct current|cells working together',text):
        stage,action,labels='array','circuit',['Solar modules','Combined direct current']
    elif re.search(r'light|sunshine|convert',text):
        stage,action,labels='light','circuit',['Sunlight','Solar panel']
    else:
        return False
    narration=scene['narration']
    setting='Schematic photovoltaic system'
    motion={'storage':'Trace the connection and fill the battery indicator.',
            'cell':'Reveal the silicon cutaway, with only the action named in the narration.',
            'array':'Follow the modules feeding a shared output.',
            'light':'Trace incoming light toward the array.'}[stage]
    scene.update(type='editorial',graphic='solar-energy',energyStage=stage,energyAction=action,
                 title=headline,onScreenText=[headline],purpose=narration,visualDescription=motion,
                 visualElements=labels,composition={'engine':'editorial-v1','visualMode':'full-bleed'},
                 visualContext={'scriptEvidence':narration,'subject':labels[0],'setting':setting,
                                'action':motion,'background':setting},
                 visualBrief={'beat':narration,'setting':setting,'foreground':labels[0],
                              'midground':', '.join(labels[1:]),'background':setting,'action':motion,
                              'motion':motion,'portrait':'Stack equipment and signals in the protected region.',
                              'landscape':'Stage the illustrated equipment side by side.',
                              'continuity':'Match array and cell appearance between adjacent stages.',
                              'assumptions':'Illustrative cutaway; no quantitative result is depicted.'})
    return True
