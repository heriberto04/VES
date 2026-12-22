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
        if (not isinstance(model.get('view'),str) or model['view'] not in URBAN or type(model.get('detail')) is not int
                or not 0<=model['detail']<=9):
            raise ValueError('Urban Sketch requires a known environment and detail index from 0 to 9')
    elif style=='lemo:dataviz':
        if 'from' not in model or 'through' not in model:
            raise ValueError('Data Storytelling requires explicit reveal bounds')
        chart_model(model,model)


def compose(scene, unit, script, style):
    adapter(style)
    text = scene['narration']
    title = str(unit.get('heading') or scene['heading'])
    if len(title) > 70:
        title = ' '.join(title.split()[:7])
    if style == 'lemo:urban-sketch':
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
    scene.update(title=title, graphic='lemo', lemo={**data, 'style':style},
                 purpose=subject, visualDescription=action, visualElements=[subject], onScreenText=[title],
                 visualContext={'scriptEvidence':text, 'setting':setting, 'subject':subject,
                                'action':action, 'background':background},
                 visualBrief={'beat':subject,'action':action,'assumptions':'Illustrative framing; not a scale drawing.',
                              'setting':setting,'foreground':subject,'midground':setting,'background':background,
                              'motion':action,'continuity':'Use the same medium and caption baseline throughout.',
                              'portrait':'Place the subject below the heading and above the caption margin.',
                              'landscape':'Compose the subject across the wide page with open margins.'})
