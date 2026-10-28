#!/usr/bin/env python3
"""Import the local Telegram reference into Actions secrets without echoing it."""
import re
import subprocess
import sys
from pathlib import Path


def parse_reference(text):
    values = {}
    for line in text.splitlines():
        name, sep, value = line.partition(':')
        if sep and name.strip() in ('BOTTOKEN', 'GROUPID'):
            name = name.strip()
            if name in values:
                raise ValueError('Duplicate Telegram setting')
            values[name] = value.strip()
    if not re.fullmatch(r'[0-9]{6,}:[A-Za-z0-9_-]{20,}', values.get('BOTTOKEN', '')):
        raise ValueError('Telegram reference has no valid BOTTOKEN')
    if not re.fullmatch(r'-?[0-9]+', values.get('GROUPID', '')):
        raise ValueError('Telegram reference has no valid GROUPID')
    return {'TELEGRAM_BOT_TOKEN': values['BOTTOKEN'], 'TELEGRAM_CHAT_ID': values['GROUPID']}


def main():
    values = parse_reference(Path('Telegram').read_text())
    if '--check-only' in sys.argv:
        print('Telegram reference format is valid; no credentials displayed or uploaded.')
        return
    authenticated = subprocess.run(['gh', 'auth', 'status'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if authenticated.returncode:
        raise RuntimeError('Run gh auth login before importing Actions secrets')
    for name, value in values.items():
        result = subprocess.run(['gh', 'secret', 'set', name], input=value, text=True,
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if result.returncode:
            raise RuntimeError(f'Could not set {name}; check repository secret permissions')
    print('Telegram Actions secrets configured for this repository.')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, RuntimeError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
