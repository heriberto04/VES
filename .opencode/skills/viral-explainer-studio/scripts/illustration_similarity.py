"""Structural and pixel-based diversity measurements; neither scores story quality."""
import hashlib
import json

from PIL import Image, ImageChops, ImageFilter, ImageOps, ImageStat


def plate_signature(plate):
    # Exclude labels, style, camera and palette. A meaningful action or changed
    # arrangement counts; merely rewording the title or moving the camera does not.
    objects=plate['objects']
    indexes={obj['id']:index for index,obj in enumerate(objects)}
    return {
        'setting':plate['setting'],
        'secondary':plate.get('secondary'),
        'actors':[(obj['asset'],obj['action'],tuple(round(value*5) for value in obj['at']))
                  for obj in objects],
        'links':sorted(tuple(indexes[key] for key in edge) for edge in plate.get('connections',[])),
        'signal':plate.get('signal') if plate.get('connections') else None,
    }


def construction_signature(scene):
    if scene.get('illustration'):
        value=plate_signature(scene['illustration'])
    elif scene.get('lemo'):
        model=scene['lemo']
        fields=('style','view') if 'view' in model else ('style','points','range','from','through')
        value={key:model[key] for key in fields if key in model}
    else:
        value=scene.get('artwork') or {key:scene.get(key) for key in ('graphic','energyStage','energyAction','data')}
    return hashlib.sha256(json.dumps(value,sort_keys=True).encode()).hexdigest()


def encoded_signature(image, region=None, width=None, height=None):
    if region and width and height:
        # Avoid using separate title/caption pixels as diversity evidence.
        x,y,w,h=(region[k] for k in ('x','y','w','h'))
        image=image.crop((int(x*image.width/width),int(y*image.height/height),
                          int((x+w)*image.width/width),int((y+h)*image.height/height)))
    else:
        image=image.crop((image.width//10,image.height//6,image.width*9//10,image.height*3//4))
    luma=ImageOps.autocontrast(image.convert('L').resize((64,48),Image.Resampling.LANCZOS),cutoff=1)
    edges=ImageOps.autocontrast(luma.filter(ImageFilter.FIND_EDGES)).crop((1,1,63,47))
    return luma,edges


def distance(first, second):
    values=[ImageStat.Stat(ImageChops.difference(x,y)).mean[0] for x,y in zip(first,second)]
    return (values[0]*.66+values[1]*.34)/255


def adjacent_repeat_run(matches):
    longest=0
    span=1
    for matches_previous in matches:
        span=span+1 if matches_previous else 1
        longest=max(longest,span)
    return longest
