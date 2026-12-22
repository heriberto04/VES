"""Structure and validate actionable scene briefs; meaning still needs review.

Briefs are authored by the AI agent running the skill. This module only
defines the shape, builds the authoring prompt, and validates the result.
"""
BRIEF_FIELDS=('beat','setting','foreground','midground','background','action',
              'motion','portrait','landscape','continuity','assumptions')

def validate_brief(brief):
    if not isinstance(brief,dict):
        raise ValueError('visualBrief must be an authored object')
    missing=[name for name in BRIEF_FIELDS
             if not isinstance(brief.get(name),str) or not brief[name].strip()]
    if missing:
        raise ValueError('visualBrief needs nonempty fields: '+', '.join(missing))
    return brief

def make_prompt(script,scenes,index):
    scene=scenes[index]
    nearby=lambda i: ({'id':scenes[i].get('id'),'narration':scenes[i].get('narration')}
                      if 0<=i<len(scenes) else None)
    return {
      'task':'Write one actionable, subject-specific animated explainer shot brief. Return strict JSON only.',
      'rules':[
        'Read the complete script and adjacent beats before planning this beat.',
        'Use the narration as evidence; distinguish assumptions and do not invent factual details.',
        'Describe the actual depicted objects, setting, relationships and actions, not generic labels or decorative filler.',
        'Specify foreground, midground, background, visible motivated motion and how connected components move together.',
        'Provide portrait and landscape composition with protected headline/subtitle areas and safe motion bounds.',
        'If a requested depiction is not supported by the existing renderer, explicitly request new authored local vector layers; do not claim it exists.',
        'The returned description is a proposal requiring editorial and factual review, not executable artwork.'
      ],
      'requiredFields':list(BRIEF_FIELDS),
      'completeScript':{k:script[k] for k in ('title','format','narration','sections','sources','uncertainties') if k in script},
      'previousBeat':nearby(index-1),
      'currentScene':{k:scene[k] for k in ('id','narration','heading','title','purpose','visualDescription',
                                          'visualContext','visualBrief','visualElements','graphic') if k in scene},
      'nextBeat':nearby(index+1),
      'rendererCapabilities':'Local Canvas: editorial full-frame vector layers, water-cycle, seed-starting, flow and chart. Vector scenes require authored layers and grouped composite objects.'
    }
