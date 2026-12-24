"""Structure and validate actionable scene briefs; meaning still needs review.

Briefs are authored by the AI agent running the skill. This module only
defines the shape, builds the authoring prompt, and validates the result.
"""
BRIEF_FIELDS=('beat','setting','foreground','midground','background','action',
              'motion','portrait','landscape','continuity','assumptions')

def validate_brief(brief,style=None,subject=None,palette=None,
                   transition=None,is_final=False,scene_id=None):
    if not isinstance(brief,dict):
        raise ValueError('visualBrief must be an authored object')
    missing=[name for name in BRIEF_FIELDS
             if not isinstance(brief.get(name),str) or not brief[name].strip()]
    if missing:
        raise ValueError('visualBrief needs nonempty fields: '+', '.join(missing))
    if style:
        # Style-fidelity bounce: mixing, saturation, missing
        # transition, absent subject (see style_fidelity.py and
        # docs/style-fidelity-matrix.md). Opt-in by style so legacy
        # briefs without a Film style validate exactly as before.
        from style_fidelity import assert_fidelity, validate_brief_fidelity
        assert_fidelity(validate_brief_fidelity(
            style,brief,subject=subject,palette=palette,
            transition=transition,is_final=is_final,scene_id=scene_id))
    return brief

def make_prompt(script,scenes,index,style=None):
    scene=scenes[index]
    fidelity=None
    if style:
        from style_fidelity import fidelity_row
        row=fidelity_row(style)
        fidelity={key:row[key] for key in
                  ('slug','material','composition','camera','motion',
                   'typography','color','avoid','components',
                   'transition','transitions','saturationCap')}
        fidelity['rules']=[
          'Author only in this style material; foreign signature '
          'material bounces as style-mixing.',
          'Declare subject, palette and transition with the brief; '
          'the subject must appear in foreground/action, palette mean '
          'saturation must stay under saturationCap, and every scene '
          'but the last declares a transition from transitions.']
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
      'rendererCapabilities':'Local Canvas: editorial full-frame vector layers, water-cycle, seed-starting, flow and chart. Vector scenes require authored layers and grouped composite objects.',
      **({'styleFidelity':fidelity} if fidelity else {})
    }
