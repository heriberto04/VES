"""Write the scene-brief authoring package for the AI agent to fill in.

There is no model endpoint: the agent running the skill reads each prompt,
authors the visualBrief itself, and saves the reviewed result. This script
only assembles the per-scene prompts and required fields.
"""
import argparse
import json
from pathlib import Path
from scene_briefs import BRIEF_FIELDS, make_prompt


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--project', required=True)
    ap.add_argument('--format', required=True, choices=['short-form', 'long-form'])
    ap.add_argument('--output', required=True, help='New authoring package JSON file')
    args = ap.parse_args()
    output = Path(args.output)
    if output.exists():
        raise SystemExit('Refusing to overwrite an existing package')
    project = Path(args.project).resolve()
    script = json.loads((project / 'writing/script.json').read_text(encoding='utf-8-sig'))
    path = project / 'direction' / ('storyboard.short.json' if args.format == 'short-form'
                                     else 'storyboard.long.json')
    if not path.exists():
        path = project / 'direction/storyboard.json'
    storyboard = json.loads(path.read_text(encoding='utf-8-sig'))
    scenes = storyboard.get('scenes') or []
    if script.get('format') != args.format or storyboard.get('format') != args.format:
        raise SystemExit('Script and storyboard must match the requested format')
    if not scenes or not script.get('narration'):
        raise SystemExit('Script narration and storyboard scenes are required')
    if ' '.join(str(s.get('narration') or '') for s in scenes).split() != str(script['narration']).split():
        raise SystemExit('Storyboard narration must match the full script')
    rows = [{'sceneId': scene.get('id'), 'narration': scene.get('narration'),
             'prompt': make_prompt(script, scenes, i),
             'requiredFields': list(BRIEF_FIELDS),
             'visualBrief': None, 'reviewStatus': 'needs-agent-authoring'}
            for i, scene in enumerate(scenes)]
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open('x', encoding='utf8') as stream:
        json.dump({'project': project.name, 'format': args.format,
                   'source': 'agent-authoring-package',
                   'status': 'needs-agent-authoring', 'scenes': rows},
                  stream, indent=2, ensure_ascii=False)
    print(json.dumps({'output': str(output), 'scenes': len(rows),
                      'status': 'needs-agent-authoring'}))


if __name__ == '__main__':
    main()
