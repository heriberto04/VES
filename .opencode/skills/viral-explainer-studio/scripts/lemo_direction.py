"""Translate script beats into the selected adapter's scene contract."""
import math
import re

from lemo_styles import adapter

URBAN = {
    'street': ('street outside a solar house', 'roof above foreground homes', 'ink draws the town in depth'),
    'roof': ('pitched rooftop', 'photovoltaic array', 'glazes move across the tilted modules'),
    'cell': ('technician’s notebook', 'layers inside one solar cell', 'a charge trace follows the layered cutaway'),
    'scatter': ('overcast sky above a roof', 'scattered light', 'broken light strokes arrive across the sky'),
    'compare': ('two sketches of the same roof', 'direct and diffuse daylight', 'a dense cloud wash changes the light paths'),
    'circuit': ('outside wall of a solar house', 'electrical path', 'the connected conduit is traced by ink'),
    'night': ('neighborhood at dusk', 'roof after sunset', 'indigo wash settles in and the light marks stop'),
    'shade': ('street edge beside a tree', 'local shadow on one roof', 'moving branches shade one part of the array'),
}
WATERCOLOR_PLATES = {'oak', 'roots', 'leaf', 'buds', 'rings', 'recap'}
BRICK_COLORS = {'red','blue','yellow','green','white','charcoal'}


def validate_field(marks):
    if not isinstance(marks,list) or not 4 <= len(marks) <= 32:
        raise ValueError('Urban Sketch field plates require 4–32 ink or wash marks')
    for mark in marks:
        points=mark.get('points') if isinstance(mark,dict) else None
        if (not isinstance(points,list) or not 2 <= len(points) <= 24
                or any(not isinstance(point,list) or len(point)!=2
                       or any(type(n) not in (int,float) or not 0 <= n <= 100 for n in point)
                       for point in points)):
            raise ValueError('Urban Sketch field coordinates must be point pairs between 0 and 100')
        wash=mark.get('wash')
        if wash is not None and (not isinstance(wash,str) or not re.fullmatch(r'#[0-9a-fA-F]{6}',wash)):
            raise ValueError('Urban Sketch pigments must use six-digit hex colors')


def solar_shot(text, unit):
    requested = unit.get('sketch')
    if requested:
        if not isinstance(requested,str) or requested not in URBAN:
            raise ValueError(f'Unknown sketch view: {requested}')
        return requested
    for mode, pattern in (
        ('night', r'\b(night|sunset|dusk)\b'), ('shade', r'\b(shadow|shading|tree)\b'),
        ('compare', r'\b(less|thick|thin|compare)\b.*\b(light|power|output|cloud)'),
        ('scatter', r'\b(diffuse|scatter\w*)\b'), ('cell', r'\b(cell|cells|silicon|electrons)\b'),
        ('circuit', r'\b(inverter|wiring|grid|battery|conduit)\b'),
        ('roof', r'\b(solar|panels?|roofs?|photovoltaic)\b'),
    ):
        if re.search(pattern, text, re.IGNORECASE):
            return mode
    raise ValueError('No Urban Sketch environment matches this beat; supply a supported sketch view')


def chart_model(chart, unit):
    if not isinstance(chart,dict):
        raise ValueError('Data Storytelling chart must be an object')
    points = chart.get('points')
    if (not isinstance(points, list) or not 2 <= len(points) <= 100
            or any(not isinstance(p, list) or len(p) != 2 or
                   any(type(n) not in (int, float) or not math.isfinite(n) for n in p) for p in points)
            or any(a[0] >= b[0] for a, b in zip(points, points[1:]))):
        raise ValueError('Data Storytelling requires 2–100 finite, strictly ordered [x, y] points')
    span = chart.get('range')
    if not isinstance(span,list) or len(span)!=2:
        raise ValueError('Data Storytelling requires an explicit y-range pair')
    lo, hi = span
    if (type(lo) not in (int, float) or type(hi) not in (int, float) or not math.isfinite(lo)
            or not math.isfinite(hi) or lo >= hi or any(not lo <= p[1] <= hi for p in points)):
        raise ValueError('Data Storytelling requires an explicit y range covering the data')
    if any(not isinstance(chart.get(key), str) or not chart[key].strip() for key in ('source','xLabel','yLabel')):
        raise ValueError('Data Storytelling requires a source and meaningful axis labels')
    last = unit.get('through', len(points)-1)
    start = unit.get('from', 0)
    if type(last) is not int or type(start) is not int or not 0 <= start <= last < len(points):
        raise ValueError('Data Storytelling reveal indices are out of range')
    return {'points': points, 'range': [lo, hi], 'from': start, 'through': last,
            **{key: chart[key] for key in ('source','xLabel','yLabel')}}


def validate_model(style, model):
    if not isinstance(model,dict) or model.get('style')!=style:
        raise ValueError(f'Missing model for {style}')
    if style=='lemo:urban-sketch':
        if model.get('view')=='field':
            validate_field(model.get('marks'))
            return
        if (not isinstance(model.get('view'),str) or model['view'] not in URBAN or type(model.get('detail')) is not int
                or not 0<=model['detail']<=9):
            raise ValueError('Urban Sketch requires a known environment and detail index from 0 to 9')
    elif style=='lemo:dataviz':
        if 'from' not in model or 'through' not in model:
            raise ValueError('Data Storytelling requires explicit reveal bounds')
        chart_model(model,model)
    elif style=='lemo:watercolor':
        if (not isinstance(model.get('view'), str) or model['view'] not in WATERCOLOR_PLATES
                or not isinstance(model.get('note'), str) or not 1 <= len(model['note'].strip()) <= 75):
            raise ValueError('Watercolor Brush needs an authored oak plate and a short field note')
    elif style=='lemo:brick-toy':
        pieces=model.get('pieces')
        if (model.get('shot') not in ('low','overhead','orbit') or not isinstance(pieces,list)
                or not 1<=len(pieces)<=32):
            raise ValueError('Brick Toy needs a low, overhead, or orbit shot with 1–32 authored bricks')
        for piece in pieces:
            if not isinstance(piece,dict):
                raise ValueError('Each Brick Toy piece must be an object')
            at,studs=piece.get('at'),piece.get('studs')
            height,delay,color=piece.get('height'),piece.get('delay'),piece.get('color')
            if (not isinstance(at,list) or len(at)!=3
                    or not all(type(n) in (int,float) and math.isfinite(n) for n in at)
                    or not (-5<=at[0]<=5 and 0<=at[1]<=5 and -4<=at[2]<=4)
                    or not isinstance(studs,list) or len(studs)!=2
                    or not all(type(n) is int and 1<=n<=8 for n in studs)
                    or height not in (.4,1.2) or not isinstance(color,str) or color not in BRICK_COLORS
                    or type(delay) not in (int,float) or not 0<=delay<=.6):
                raise ValueError('Invalid Brick Toy piece position, studs, height, color, or placement delay')


def compose(scene, unit, script, style):
    adapter(style)
    text = scene['narration']
    title = str(unit.get('heading') or scene['heading'])
    if len(title) > 70:
        title = ' '.join(title.split()[:7])
    if style == 'lemo:urban-sketch' and 'styleScene' not in unit:
        mode = solar_shot(text, unit)
        setting, subject, action = URBAN[mode]
        data = {'view': mode, 'detail': unit.get('detail', 0)}
        if type(data['detail']) is not int or not 0 <= data['detail'] <= 9:
            raise ValueError('Sketch detail must be an integer from 0 to 9')
        background = 'Cold-press paper, layered sepia contours and transparent pigment.'
    elif style == 'lemo:dataviz':
        data = chart_model(script.get('chart') or {}, unit)
        setting, subject, action = 'graph paper', data['yLabel'], 'the pencil draws the measured or modeled relationship'
        background = 'Cream graph paper, stable axes and red-blue annotation.'
    else:
        plan = unit.get('styleScene')
        fields = ('setting','subject','action','background')
        if (not isinstance(plan, dict) or not isinstance(plan.get('model'),dict)
                or not all(isinstance(plan.get(key),str) and plan[key].strip() for key in fields)):
            raise ValueError(f'{style} requires an authored styleScene with a model and visual direction')
        data = plan['model']
        setting,subject,action,background = (plan[key] for key in fields)
    model = {**data, 'style':style}
    validate_model(style, model)
    scene.update(title=title, graphic='lemo', lemo=model,
                 purpose=subject, visualDescription=action, visualElements=[subject], onScreenText=[title],
                 visualContext={'scriptEvidence':text, 'setting':setting, 'subject':subject,
                                'action':action, 'background':background},
                 visualBrief={'beat':subject,'action':action,'assumptions':'Illustrative framing; not a scale drawing.',
                              'setting':setting,'foreground':subject,'midground':setting,'background':background,
                              'motion':action,'continuity':'Use the same medium and caption baseline throughout.',
                               'portrait':'Place the subject below the heading and above the caption margin.',
                               'landscape':'Compose the subject across the wide page with open margins.'})
    if isinstance(unit.get('visualBrief'), dict):
        from scene_briefs import validate_brief
        scene['visualBrief'] = validate_brief(unit['visualBrief'])
