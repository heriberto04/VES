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
BLUEPRINT_LAYERS = ('center', 'outline', 'detail', 'hatch', 'dimension')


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
        view,note=model.get('view'),model.get('note')
        if (not isinstance(view,str) or view not in WATERCOLOR_PLATES|{'painted'}
                or not isinstance(note,str) or not 1<=len(note.strip())<=75):
            raise ValueError('Watercolor Brush needs a known plate and a short field note')
        if view=='painted':
            strokes=model.get('strokes')
            if not isinstance(strokes,list) or not 5<=len(strokes)<=48:
                raise ValueError('An authored Watercolor plate needs 5–48 brushstrokes')
            for stroke in strokes:
                points=stroke.get('points') if isinstance(stroke,dict) else None
                if (not isinstance(points,list) or len(points)!=3
                        or any(not isinstance(p,list) or len(p)!=2
                               or any(type(n) not in (int,float) or not 0<=n<=100 for n in p) for p in points)
                        or not any(a!=b for a,b in zip(points,points[1:]))
                        or type(stroke.get('width')) not in (int,float) or not 1<=stroke['width']<=36
                        or not isinstance(stroke.get('pigment'),str)
                        or not re.fullmatch(r'#[0-9a-fA-F]{6}',stroke['pigment'])):
                    raise ValueError('Watercolor strokes need three normalized points, width 1–36 and a hex pigment')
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
    elif style=='lemo:blueprint':
        paths=model.get('paths')
        figure,note=model.get('figure'),model.get('note')
        if (type(figure) is not int or not 1<=figure<=99 or not isinstance(note,str)
                or not 1<=len(note.strip())<=80 or not isinstance(paths,list) or not 3<=len(paths)<=64):
            raise ValueError('Blueprint requires a figure number, short note and 3–64 drafting paths')
        if any(not isinstance(path,dict) or path.get('layer') not in BLUEPRINT_LAYERS for path in paths):
            raise ValueError('Blueprint paths require a recognized drafting layer')
        for path in paths:
            points=path.get('points')
            if (not isinstance(points,list) or not 2<=len(points)<=48
                    or any(not isinstance(point,list) or len(point)!=2
                           or any(type(n) not in (int,float) or not 0<=n<=100 for n in point)
                           for point in points)
                    or not any(a!=b for a,b in zip(points,points[1:]))):
                raise ValueError('Blueprint needs visible paths with [x, y] points in the 0–100 drawing area')
        if not any(path['layer']=='outline' for path in paths):
            raise ValueError('Blueprint needs at least one outline')
    elif style=='lemo:caption-news':
        from lemo_media import ASSET_ID
        key=model.get('asset')
        words=model.get('caption')
        keyword=model.get('keyword')
        if (not isinstance(key,str) or not ASSET_ID.fullmatch(key) or not isinstance(words,str)
                or not 1<=len(words.strip())<=105 or not isinstance(keyword,str)
                or not 1<=len(keyword.strip())<=24 or keyword not in words.split()):
            raise ValueError('Caption News needs an evidence ID, a short caption and one exact keyword from the caption')
        start,end=model.get('inSec'),model.get('outSec')
        if (start is not None or end is not None) and (
            type(start) not in (int,float) or type(end) not in (int,float) or
            not math.isfinite(start) or not math.isfinite(end) or not 0<=start or end-start<.04
        ):
            raise ValueError('Caption News footage needs finite inSec and outSec trim bounds')
        box=model.get('highlight')
        if box is not None and (not isinstance(box,list) or len(box)!=4
                or any(type(n) not in (int,float) or not 0<=n<=1 for n in box)
                or not (0<box[2]<=1-box[0] and 0<box[3]<=1-box[1])):
            raise ValueError('Caption News highlight must be an in-bounds normalized [x, y, width, height] box')
    elif style in ('lemo:text-flash-cuts','lemo:manga-panels','lemo:comic-history'):
        validate_artwork_model(style,model)
    elif style in ('lemo:whiteboard','lemo:chalkboard','lemo:one-line'):
        strokes=model.get('strokes')
        if (not isinstance(strokes,list) or not (len(strokes)==1 if style=='lemo:one-line' else 3<=len(strokes)<=100)
                or type(model.get('wipe',False)) is not bool):
            raise ValueError('Use one connected stroke for One-line Drawing or 3–100 strokes for board scenes')
        if style!='lemo:chalkboard' and model.get('wipe'):
            raise ValueError('Wipe is only available on Chalkboard')
        for stroke in strokes:
            if (not isinstance(stroke,dict) or stroke.get('ink') not in ('main','process','accent')
                    or type(stroke.get('weight')) not in (int,float) or not .18<=stroke['weight']<=2.6):
                raise ValueError('Board strokes require a known ink role and a width between 0.18 and 2.6')
            points=stroke.get('points')
            if (not isinstance(points,list) or not 2<=len(points)<=64
                    or any(not isinstance(p,list) or len(p)!=2
                           or any(type(v) not in (int,float) or not 0<=v<=100 for v in p) for p in points)
                    or not any(a!=b for a,b in zip(points,points[1:]))):
                raise ValueError('Board writing must use visible paths in normalized 0–100 board coordinates')
        if style=='lemo:one-line':
            stroke=strokes[0]
            if (stroke['ink']!='main' or stroke['weight']!=.7
                    or stroke['points'][0]!=[4,50] or stroke['points'][-1]!=[96,50]):
                raise ValueError('One-line Drawing needs one 0.7-unit ink path from [4,50] to [96,50]')
    elif style in ('lemo:swiss-motion','lemo:bauhaus-shapes','lemo:pictogram-motion'):
        validate_graphic_model(style,model)
    else:
        raise ValueError(f'No scene model validator is installed for {style}')


def validate_artwork_model(style, model):
    from lemo_media import ASSET_ID, artwork_ids
    def text(key, limit):
        value=model.get(key)
        return isinstance(value,str) and 1<=len(value.strip())<=limit

    if style=='lemo:text-flash-cuts':
        hold=model.get('line')
        if ('character' not in model or not text('line',72) or not text('flash',20)
                or model['flash'].casefold() not in hold.casefold()
                or type(model.get('flashFrames')) is not int or not 2<=model['flashFrames']<=9
                or model.get('shot') not in ('corridor','stairs','fragment')):
            raise ValueError('Text Flash Cuts requires character art, a held line, a repeated flash fragment, 2–9 frames and a supported shot')
    elif style=='lemo:manga-panels':
        panels=model.get('panels')
        if (not isinstance(panels,list) or not 1<=len(panels)<=3 or not text('line',75)
                or ('impact' in model and not text('impact',14))):
            raise ValueError('Manga Panels requires 1–3 artwork IDs, a narration box and optional short impact lettering')
    else:
        puppets=model.get('puppets')
        if ('map' not in model or not isinstance(puppets,list) or not 1<=len(puppets)<=2 or not text('date',24)
                or not text('line',80) or model.get('tone') not in ('quiet','playful')):
            raise ValueError('Comic History needs a map, 1–2 puppet poses, a date label, a caption and a tone')
        patch=model.get('patch')
        if patch is not None and (not isinstance(patch,list) or not 3<=len(patch)<=24
                or any(not isinstance(p,list) or len(p)!=2 or
                       any(type(v) not in (int,float) or not 0<=v<=1 for v in p) for p in patch)):
            raise ValueError('Comic History paper patches require 3–24 normalized map coordinates')
    if any(not isinstance(key,str) or not ASSET_ID.fullmatch(key) for key in artwork_ids(model)):
        raise ValueError(f'{style} requires valid local artwork IDs')


def validate_graphic_model(style, model):
    def text(field, limit):
        return isinstance(field,str) and 1<=len(field.strip())<=limit

    def point(value):
        return (isinstance(value,list) and len(value)==2
                and all(type(n) in (int,float) and 0<=n<=100 for n in value))

    if style=='lemo:swiss-motion':
        blocks=model.get('modules')
        if not text(model.get('marker'),7) or not text(model.get('note'),70) or not isinstance(blocks,list) or not 2<=len(blocks)<=12:
            raise ValueError('Swiss Motion needs a short marker, a note and 2–12 grid modules')
        for block in blocks:
            cells=block.get('cells') if isinstance(block,dict) else None
            if (not isinstance(cells,list) or len(cells)!=4 or any(type(v) is not int for v in cells)
                    or not (0<=cells[0]<cells[0]+cells[2]<=12 and 0<=cells[1]<cells[1]+cells[3]<=8)
                    or block.get('tone') not in ('ink','secondary','signal')):
                raise ValueError('Swiss Motion modules must fit the 12-column, 8-row grid')
        if sum(block['tone']=='signal' for block in blocks)!=1:
            raise ValueError('Swiss Motion needs exactly one signal-color module')
    elif style=='lemo:bauhaus-shapes':
        items=model.get('shapes')
        if not text(model.get('label'),68) or not isinstance(items,list) or not 1<=len(items)<=8:
            raise ValueError('Bauhaus Shapes needs a short label and 1–8 geometric amounts')
        for item in items:
            if (not isinstance(item,dict) or item.get('kind') not in ('circle','square','triangle')
                    or item.get('role') not in ('protagonist','field','pivot','secondary')
                    or type(item.get('amount')) not in (int,float) or not 0<item['amount']<=1e12
                    or not point(item.get('at')) or not text(item.get('label'),30)):
                raise ValueError('Bauhaus shapes need geometry, positive quantities, roles, positions and labels')
        if sum(item['role']=='field' for item in items)>1:
            raise ValueError('Bauhaus Shapes allows at most one field shape per composition')
    else:
        glyph,index,total=model.get('glyph'),model.get('index'),model.get('total')
        if (not isinstance(glyph,list) or not 2<=len(glyph)<=24 or type(index) is not int or type(total) is not int
                or not 1<=index<=total<=80 or model.get('hue') not in ('coast','orchard','ember')
                or not text(model.get('label'),64)):
            raise ValueError('Pictogram Motion requires 2–24 glyph pieces, card numbering, a hue, and a short label')
        for item in glyph:
            if (not isinstance(item,dict) or item.get('kind') not in ('disc','bar') or not point(item.get('from'))
                    or type(item.get('size')) not in (int,float) or not 1<=item['size']<=55
                    or (item['kind']=='bar' and (not point(item.get('to')) or item['from']==item['to']))):
                raise ValueError('Pictograms take discs and round-capped bars with normalized coordinates')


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
