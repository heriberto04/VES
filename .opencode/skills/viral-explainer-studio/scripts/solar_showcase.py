"""Build a narrated portrait test and equivalent landscape style showcase timelines."""
import argparse
import json
from pathlib import Path
import wave

from visual_styles import STYLES

BEATS = [
    ('light', 'Your roof can turn sunlight into electricity. What happens inside the panel?',
     'LIGHT IN', 'An array on its mounting frame collects light, shown as moving packets.'),
    ('cell', 'A solar cell is made from a semiconductor, often silicon.',
     'INSIDE THE CELL', 'A cutaway exposes the layers of a single silicon cell.'),
    ('cell', 'When the cell absorbs enough light, energy can free electrons to move.',
     'LIGHT FREES CHARGE', 'Incoming photons move toward the cell; the outgoing path traces the circuit.'),
    ('cell', 'The cell separates charges, and a connected circuit provides a path for current.',
     'A PATH FOR CURRENT', 'A highlight follows the external circuit back to the cell.'),
    ('array', 'Many cells working together supply direct current.',
     'CELLS WORK TOGETHER', 'Three modules feed a common line; synchronized pulses highlight the combined output.'),
    ('storage', 'With the right electronics, that energy can charge a battery for later.',
     'STORE IT FOR LATER', 'A pulse follows the cable before the battery’s charge segments rise.'),
    ('storage', 'That is the chain: sunlight, moving charge, and energy you can use.',
     'FROM LIGHT TO POWER', 'The array and battery remain connected, with motion tracing the transfer.'),
]


def build_scene(index, beat, style, seconds):
    stage, narration, title, action = beat
    shot = {'light': 'A solar array outdoors', 'cell': 'A schematic silicon cutaway',
            'array': 'Three photovoltaic modules connected to a shared output',
            'storage': 'An array connected to a battery'}[stage]
    return {
        'id': f'solar-{index+1:02}', 'type': 'editorial', 'durationSec': seconds,
        'narration': narration, 'title': title, 'graphic': 'solar-energy',
        'energyStage': stage, 'energyAction': {'INSIDE THE CELL':'structure','LIGHT FREES CHARGE':'charge',
                                              'FROM LIGHT TO POWER':'summary'}.get(title,'circuit'),
        'purpose': action, 'visualDescription': action,
        'visualElements': [shot], 'animation': {'entry': 'fade-up', 'emphasis': 'energy path'},
        'visualStyle': style, 'palette': STYLES[style]['palette'],
        'camera': {'type': STYLES[style]['camera']}, 'transition': STYLES[style]['transition'],
        'composition': {'engine': 'editorial-v1', 'visualMode': 'full-bleed'},
        'visualContext': {'scriptEvidence': narration, 'setting': shot, 'subject': shot,
                          'action': action, 'background': 'Layered solar installation or schematic grid.'},
        'visualBrief': {'beat': narration, 'setting': shot, 'foreground': 'Primary headline and labeled path.',
                        'midground': shot, 'background': 'Layered site or schematic grid supports the diagrams.',
                        'action': action, 'motion': 'Follow the moving highlight in the direction of energy transfer.',
                        'portrait': 'Stack array and battery vertically within the protected region.',
                        'landscape': 'Stage the array and battery side by side against a wide environment.',
                        'continuity': 'Retain the same array design and keep the energy path readable.',
                        'assumptions': 'Illustrative cutaway; geometry and time are schematic.'}
    }


def write(path, value, overwrite=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('w' if overwrite else 'x', encoding='utf8') as stream:
        stream.write(value if isinstance(value, str) else json.dumps(value, indent=2, ensure_ascii=False))


def gallery_audio(project, indexes):
    from sync_subtitles import from_pcm_segments
    from local_settings import voice_name
    manifest = json.loads((project/'production/narration/narration-manifest.json').read_text(encoding='utf8'))
    if manifest['voiceName']!=voice_name() or manifest['language']!='English':
        raise ValueError('Showcase source must use the required English VoiceStudio voice')
    from_pcm_segments(manifest,max_words=16)
    clips = []
    for index in indexes:
        segment = manifest['segments'][index]
        if segment['text'] != BEATS[index][1]:
            raise ValueError('Showcase beat differs from the recorded narration')
        with wave.open(segment['file'],'rb') as reader:
            params = reader.getparams()
            clips.append((reader.readframes(reader.getnframes()),reader.getnframes()/reader.getframerate()))
    return params,clips


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--root', type=Path, required=True)
    parser.add_argument('--mode', choices=['short','gallery'], required=True)
    parser.add_argument('--narration-project', type=Path, help='Use the verified solar Short narration for every example')
    parser.add_argument('--overwrite-gallery', action='store_true', help='Replace generated gallery timelines and narration explicitly')
    args = parser.parse_args()
    if args.mode == 'short':
        style = 'detailed-3d-inspired'
        scenes = [build_scene(i, beat, style, 5) for i, beat in enumerate(BEATS)]
        title = 'How Your Roof Turns Sunlight Into Electricity'
        source = {'claim': 'Photovoltaic cells convert light to electricity',
                  'sourceUrl': 'https://www.energy.gov/cmei/systems/solar-photovoltaic-cell-basics'}
        write(args.root / 'writing/script.json', {'title': title, 'format': 'short-form',
              'language': 'English', 'estimatedDurationSec': 35, 'hook': BEATS[0][1],
              'targetAudience': 'Curious general audience', 'narration': ' '.join(b[1] for b in BEATS),
              'sections': [{'id': s['id'], 'heading': s['title'], 'objective': s['purpose'],
                            'narration': s['narration']} for s in scenes],
              'sources': [source]})
        write(args.root / 'writing/narration.txt', '\n'.join(b[1] for b in BEATS) + '\n')
        write(args.root / 'direction/storyboard.short.json', {'projectName': args.root.name,
              'format': 'short-form', 'style': {}, 'scenes': scenes})
        write(args.root / 'direction/style-config.json', {'visualStyle': {'primary': style, 'styles': [style]}})
        write(args.root / 'research/sources.json', [source])
    else:
        beats=(0,3,5)
        audio=gallery_audio(args.narration_project,beats) if args.narration_project else None
        durations=[length for _,length in audio[1]] if audio else [3]*len(beats)
        for style in STYLES:
            scenes = [build_scene(i, BEATS[beat], style, durations[i]) for i, beat in enumerate(beats)]
            for index, scene in enumerate(scenes):
                scene['startSec'] = sum(durations[:index])
            timeline = args.root / style / 'production/timeline.long.json'
            if timeline.exists() and not args.overwrite_gallery:
                raise FileExistsError(timeline)
            if audio:
                output = args.root / style / 'production/narration/narration-master.wav'
                output.parent.mkdir(parents=True,exist_ok=True)
                with output.open('wb' if args.overwrite_gallery else 'xb') as stream:
                    with wave.open(stream,'wb') as writer:
                        writer.setparams(audio[0])
                        writer.writeframes(b''.join(pcm for pcm,_ in audio[1]))
            write(timeline,
                  {'format': 'long-form', 'width': 1920, 'height': 1080, 'fps': 30,
                   'durationSec': sum(durations), 'scenes': scenes},overwrite=args.overwrite_gallery)


if __name__ == '__main__':
    main()
