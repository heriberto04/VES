"""Manage the user's local Lemo-Opuscar library copy (film-mode guides).

The guides (DIRECTOR.md, TECHNIQUE.md, STYLE.md) are CC BY-NC with an
extra permission to make your own films; they live only in this local
copy (default ~/lemo-opuscar, override VES_LEMO_LIBRARY) and are never
bundled into VES. Download happens only on explicit setup --yes.
"""
import argparse
import json
import sys

from film_mode import FilmModeError, library_status, setup_library


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)
    status = sub.add_parser('status', help='Is the local library ready?')
    status.add_argument('--style', default='lemo:crayon-world')
    setup = sub.add_parser('setup', help='Download the library (explicit)')
    setup.add_argument('--yes', action='store_true',
                       help='Confirm the download to your local library folder')
    args = parser.parse_args(argv)
    try:
        if args.command == 'status':
            print(json.dumps(library_status(args.style), indent=2))
        else:
            print(json.dumps(setup_library(allow_download=args.yes), indent=2))
    except FilmModeError as exc:
        print(str(exc), file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
