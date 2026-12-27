"""Copy the complete VES skill into a local Agent Skills client."""
import argparse
import os
from pathlib import Path
import shutil


NAME = 'viral-explainer-studio'
SOURCE = Path(__file__).resolve().parent/'.opencode'/'skills'/NAME
PROJECT_ROOTS = {'opencode':'.opencode', 'claude':'.claude', 'codex':'.agents', 'hermes':'.hermes'}

INSTALL_IGNORE = shutil.ignore_patterns(
    '__pycache__', '*.pyc', '*.pyo', '.venv', 'node_modules', 'projects',
    '.ves-dashboard', 'dashboard.log', '.env', '.env.*', '*.sqlite3', '*.sqlite3-*',
    'tests', 'requirements-benchmark.txt', 'EDITORIAL_COMPOSITION.md',
    'benchmark_*.py', 'audit_film_engines.py', 'measure_motion.py',
    'render_dashboard_previews.py', 'render_editorial_showcase.py',
    'verify_opuscar.py', 'compare_opuscar_engines.py',
)


def destination(client, workspace=None, skills_dir=None):
    if client=='other':
        if skills_dir is None:
            raise ValueError('Use --skills-dir to specify your client’s skill directory.')
        return skills_dir.expanduser().resolve()/NAME
    if skills_dir is not None:
        raise ValueError('--skills-dir is only used with the other client.')
    if client=='hermes' and workspace is None:
        home = Path(os.environ.get('HERMES_HOME') or Path.home()/'.hermes').expanduser()
        return home.resolve()/'skills'/NAME
    return (workspace or Path.cwd()).expanduser().resolve()/PROJECT_ROOTS[client]/'skills'/NAME


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('client',choices=(*PROJECT_ROOTS,'other'))
    location = parser.add_mutually_exclusive_group()
    location.add_argument('--workspace',type=Path,help='Project receiving the skill')
    location.add_argument('--skills-dir',type=Path,help='Skills directory for another agent client')
    args = parser.parse_args()
    try:
        target = destination(args.client,args.workspace,args.skills_dir)
        if target.resolve()==SOURCE.resolve():
            print(f'Already available: {SOURCE}')
            return
        if target.exists() or target.is_symlink():
            raise FileExistsError(f'Skill already exists at {target}; keep or move it before reinstalling.')
        shutil.copytree(SOURCE, target, ignore=INSTALL_IGNORE)
    except (ValueError,OSError) as exc:
        parser.error(str(exc))
    print(f'Installed: {target}')
    print(f'Dependencies: python -m pip install -r "{target / "requirements.txt"}"')
    print(f'Dashboard: python "{target / "scripts" / "dashboard.py"}"')


if __name__=='__main__':
    main()
