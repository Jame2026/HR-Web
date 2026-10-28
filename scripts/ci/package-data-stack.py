#!/usr/bin/env python3
"""Package the pinned self-hosted services; no runtime credentials enter artifacts."""
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess


def main():
    tag = os.environ['IMAGE_TAG']
    if not re.fullmatch(r'[0-9a-f]{40}-[0-9]+-[0-9]+', tag):
        raise ValueError('Invalid release tag')
    release = Path('data-release')
    release.mkdir(exist_ok=False)
    shutil.copytree('deploy/self-hosted', release / 'data',
                    ignore=shutil.ignore_patterns('__pycache__', '*.pyc', '.env*', 'app-functions'))
    shutil.copytree('supabase/functions', release / 'data/app-functions',
                    ignore=shutil.ignore_patterns('node_modules', '.env*', '.cache'))
    shutil.copytree('server/prisma/migrations', release / 'data/migrations')
    shutil.copyfile('deploy/deploy-compose.sh', release / 'app-receiver.sh')
    shutil.copyfile('deploy/staging-ssh-dispatch.sh', release / 'ssh-dispatch.sh')
    shutil.copyfile('deploy/staging-clone.sh', release / 'source-receiver.sh')
    ip = os.environ['STAGING_SVR_IP']
    public_url = os.environ.get('STAGING_DATA_PUBLIC_URL') or f'http://{ip}:8000'
    frontend_url = os.environ.get('STAGING_FRONTEND_URL') or f'http://{ip}:3002'
    (release / 'public-config.json').write_text(json.dumps({'url': public_url, 'frontend_url': frontend_url}))
    model = json.loads(subprocess.check_output(['docker', 'compose', '--file', 'deploy/self-hosted/compose.yaml',
                                               'config', '--no-interpolate', '--no-normalize', '--format', 'json']))
    overrides, ids = {}, []
    for name, service in sorted(model['services'].items()):
        image = service['image']
        ref = f'hrmsystem-data-{name}:{tag}'
        if service.get('build'):
            subprocess.run(['docker', 'build', '--file', 'deploy/self-hosted/Dockerfile',
                            '--target', name, '--tag', ref, 'deploy/self-hosted'], check=True)
        elif '@sha256:' not in image:
            raise ValueError('Every service image must be pinned')
        else:
            subprocess.run(['docker', 'pull', image], check=True)
            subprocess.run(['docker', 'image', 'tag', image, ref], check=True)
        image_id = subprocess.check_output(['docker', 'image', 'inspect', '--format', '{{.Id}}', ref], text=True).strip()
        ids.append(f'{image_id} {ref}')
        with gzip.open(release / f'{name}.tar.gz', 'wb', compresslevel=1) as output:
            process = subprocess.Popen(['docker', 'image', 'save', ref], stdout=subprocess.PIPE)
            shutil.copyfileobj(process.stdout, output)
            if process.wait():
                raise RuntimeError('Image export failed')
        overrides[name] = {'image': ref}
    # JSON is a YAML subset understood by Compose; no YAML dependency is needed.
    (release / 'data/images.yaml').write_text(json.dumps({'services': overrides}, indent=2))
    (release / 'image-ids.txt').write_text('\n'.join(ids) + '\n')
    (release / 'image-tag.txt').write_text(tag + '\n')
    with (release / 'SHA256SUMS').open('w') as manifest:
        for path in sorted(release.rglob('*')):
            if path.is_file() and path.name != 'SHA256SUMS':
                with path.open('rb') as source:
                    digest = hashlib.sha256()
                    for block in iter(lambda: source.read(1024 * 1024), b''):
                        digest.update(block)
                    checksum = digest.hexdigest()
                manifest.write(f'{checksum}  {path.relative_to(release)}\n')


if __name__ == '__main__':
    main()
