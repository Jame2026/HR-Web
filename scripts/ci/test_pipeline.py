#!/usr/bin/env python3
"""Offline release/rollback and scan-redaction checks; Docker and SSH are mocked."""
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
import unittest
import hashlib
import sys
import socket

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('scan_report', ROOT / 'scripts/ci/sanitize-scan-report.py')
scan_report = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scan_report)
secret_spec = importlib.util.spec_from_file_location('telegram_secrets', ROOT / 'scripts/ci/configure-telegram-secrets.py')
telegram_secrets = importlib.util.module_from_spec(secret_spec)
secret_spec.loader.exec_module(telegram_secrets)


class Reports(unittest.TestCase):
    def test_telegram_reference_mapping_and_validation(self):
        token = '123456789:' + 'x' * 32
        text = f'BOTTOKEN: {token}\nGROUPID: -123456\n'
        self.assertEqual(telegram_secrets.parse_reference(text),
                         {'TELEGRAM_BOT_TOKEN': token, 'TELEGRAM_CHAT_ID': '-123456'})
        for invalid in ['', 'BOTTOKEN: invalid\nGROUPID: -123', text + 'GROUPID: -999\n']:
            with self.assertRaises(ValueError):
                telegram_secrets.parse_reference(invalid)

    def test_secret_and_source_matches_are_removed(self):
        private = 'private-value-never-publish'
        semgrep = {'errors': [], 'results': [{'check_id': 'rule', 'path': 'app.ts', 'start': {'line': 1},
                               'extra': {'severity': 'ERROR', 'lines': private, 'metavars': {'value': private}}}]}
        trivy = {'SchemaVersion': 2, 'ArtifactType': 'container_image',
                 'ArtifactName': 'test-image', 'Results': [{'Target': 'app.ts', 'Secrets': [
            {'RuleID': 'token', 'StartLine': 1, 'Severity': 'HIGH', 'Match': private,
             'Code': {'Lines': [private]}}]}]}
        for kind, data in [('semgrep', semgrep), ('trivy', trivy)]:
            result = scan_report.summarize(kind, data)
            self.assertNotIn(private, json.dumps(result))
            self.assertEqual(len(result['findings']), 1)

    def test_malformed_scanner_outputs_are_rejected(self):
        for kind in ['semgrep', 'trivy']:
            with self.assertRaises(ValueError):
                scan_report.summarize(kind, {})

    def test_trivy_report_without_results_is_clean_only_with_valid_image_metadata(self):
        report = {'SchemaVersion': 2, 'ArtifactType': 'container_image',
                  'ArtifactName': 'scanned-image'}
        self.assertEqual(scan_report.summarize('trivy', report),
                         {'scanner': 'trivy', 'findings': []})
        for invalid in [{**report, 'Results': None},
                        {**report, 'ArtifactType': 'filesystem'},
                        {**report, 'SchemaVersion': '2'}]:
            with self.assertRaises(ValueError):
                scan_report.summarize('trivy', invalid)


class LocalStagingConfiguration(unittest.TestCase):
    def test_staging_version_loader_accepts_release_versions_and_rejects_invalid_tags(self):
        script = ROOT / 'scripts/ci/load-staging-version.sh'
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'deploy').mkdir()
            github_env = root / 'github.env'
            github_output = root / 'github.output'
            env = {**os.environ, 'GITHUB_ENV': str(github_env),
                   'GITHUB_OUTPUT': str(github_output)}
            for version in ['v1', 'v1.1', 'v1.1.1']:
                (root / 'deploy/STAGING_VERSION').write_text(version + '\n')
                result = subprocess.run(['bash', str(script)], cwd=root, env=env,
                                        capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(github_env.read_text(),
                             'IMAGE_TAG=v1\nIMAGE_TAG=v1.1\nIMAGE_TAG=v1.1.1\n')
            self.assertEqual(github_output.read_text(),
                             'version=v1\nversion=v1.1\nversion=v1.1.1\n')
            for version in ['v01', 'v1.01', 'v1.1.1.1', 'bad-tag', 'v1\nEVIL=1']:
                (root / 'deploy/STAGING_VERSION').write_text(version + '\n')
                result = subprocess.run(['bash', str(script)], cwd=root, env=env,
                                        capture_output=True, text=True)
                self.assertEqual(result.returncode, 2)
            self.assertEqual(github_env.read_text().count('IMAGE_TAG='), 3)

    def test_release_handoff_is_scoped_to_run_attempt(self):
        with tempfile.TemporaryDirectory() as directory:
            base = Path(directory) / 'handoff'
            env = {**os.environ, 'STAGING_HANDOFF_ROOT': str(base),
                   'GITHUB_RUN_ID': '123', 'GITHUB_RUN_ATTEMPT': '2'}
            command = ['bash', str(ROOT / 'scripts/ci/staging-handoff.sh')]
            created = subprocess.run(command + ['create'], env=env, capture_output=True, text=True)
            self.assertEqual(created.returncode, 0, created.stderr)
            release = Path(created.stdout.strip())
            self.assertEqual(release, base / '123-2')
            self.assertNotEqual(subprocess.run(command + ['create'], env=env,
                                               capture_output=True).returncode, 0)
            (release / 'SHA256SUMS').write_text('')
            self.assertEqual(subprocess.run(command + ['check'], env=env,
                                            capture_output=True).returncode, 0)
            self.assertNotEqual(subprocess.run(command + ['cleanup'],
                                               env={**env, 'GITHUB_RUN_ID': '../123'},
                                               capture_output=True).returncode, 0)
            self.assertTrue(release.exists())
            self.assertEqual(subprocess.run(command + ['cleanup'], env=env,
                                            capture_output=True).returncode, 0)
            self.assertFalse(release.exists())

    def test_reads_public_values_with_expected_build_names(self):
        with tempfile.TemporaryDirectory() as directory:
            app = Path(directory)
            config_dir = app / 'data' / 'current'
            config_dir.mkdir(parents=True)
            (config_dir / 'configure.py').symlink_to(ROOT / 'deploy/self-hosted/configure.py')
            env_file = app / '.env'
            env_file.write_text('SUPABASE_PUBLIC_URL=https://staging.example.test\n'
                                'ANON_KEY=public-test-key\n'
                                'FRONTEND_URL=https://app.example.test\n')
            github_env = app / 'github-env'
            github_output = app / 'github-output'
            env = {**os.environ, 'STAGING_DEPLOY_LOCAL': 'true',
                   'APP_DIR': str(app), 'GITHUB_ENV': str(github_env),
                   'GITHUB_OUTPUT': str(github_output)}
            command = ['bash', str(ROOT / 'scripts/ci/read-staging-config.sh')]
            result = subprocess.run(command, cwd=ROOT, env=env, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(github_env.read_text(),
                             'STAGING_SUPABASE_URL=https://staging.example.test\n'
                             'STAGING_SUPABASE_ANON_KEY=public-test-key\n'
                             'STAGING_FRONTEND_URL=https://app.example.test\n')
            self.assertEqual(github_output.read_text(), 'frontend_url=https://app.example.test\n')
            env_file.write_text(env_file.read_text().replace('staging.example.test', 'hosted.supabase.co'))
            result = subprocess.run(command, cwd=ROOT, env=env, capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(github_env.read_text().count('STAGING_SUPABASE_URL='), 1)

    def test_local_deploy_passes_verified_release_to_receiver(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            release = root / 'release'
            release.mkdir()
            names = ['compose.yaml', 'compose.staging.yaml', 'image-tag.txt',
                     'image-ids.txt', 'web.tar.gz', 'api.tar.gz', 'redis.tar.gz']
            for name in names:
                (release / name).write_bytes(name.encode())
            (release / 'SHA256SUMS').write_text(''.join(
                f'{hashlib.sha256((release / name).read_bytes()).hexdigest()}  {name}\n'
                for name in names))
            receiver = root / 'deploy-compose.sh'
            receiver.write_text('#!/usr/bin/env bash\ncat > "$APP_DIR/received.tar"\n')
            env = {**os.environ, 'STAGING_DEPLOY_LOCAL': 'true',
                   'APP_DIR': str(root), 'RELEASE_DIR': str(release)}
            result = subprocess.run(['bash', str(ROOT / 'scripts/ci/deploy-staging.sh')],
                                    cwd=ROOT, env=env, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            with tarfile.open(root / 'received.tar') as archive:
                self.assertEqual(set(archive.getnames()), set(names + ['SHA256SUMS']))
            (release / 'web.tar.gz').write_bytes(b'tampered')
            (root / 'received.tar').unlink()
            result = subprocess.run(['bash', str(ROOT / 'scripts/ci/deploy-staging.sh')],
                                    cwd=ROOT, env=env, capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse((root / 'received.tar').exists())


class StagingSshConfiguration(unittest.TestCase):
    def test_clone_rejects_other_branches_before_ssh(self):
        result = subprocess.run(['bash', str(ROOT / 'scripts/ci/clone-staging-source.sh')],
                                cwd=ROOT,
                                env={**os.environ, 'GITHUB_SHA': 'a' * 40,
                                     'GITHUB_REF_NAME': 'staging'},
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 2)
        self.assertIn('docker-compose branch', result.stderr)

    def test_pins_verified_remote_host_key_with_deploy_secret_names(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            key = root / 'deploy_key'
            subprocess.run(['ssh-keygen', '-q', '-t', 'ed25519', '-N', '', '-f', str(key)],
                           check=True, capture_output=True)
            public_fields = (root / 'deploy_key.pub').read_text().split()
            env = {**os.environ, 'RUNNER_TEMP': str(root),
                   'STAGING_DEPLOY_HOST': 'staging.example.test',
                   'STAGING_DEPLOY_USER': 'ubuntu',
                   'STAGING_DEPLOY_SSH_KEY': key.read_text(),
                   'STAGING_DEPLOY_HOST_KEY': (root / 'deploy_key.pub').read_text().strip()}
            command = ['bash', '-c',
                       'set -euo pipefail; source scripts/ci/staging-ssh.sh; '
                       'trap staging_ssh_cleanup EXIT; staging_ssh_init; cat "$SSH_DIR/known_hosts"']
            result = subprocess.run(command, cwd=ROOT, env=env,
                                    capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stdout.strip(),
                             f'staging.example.test {public_fields[0]} {public_fields[1]}')
            self.assertFalse(list(root.glob('hrmsystem-staging.*')))
            result = subprocess.run(command, cwd=ROOT,
                                    env={**env, 'STAGING_DEPLOY_SSH_KEY': 'bad-key'},
                                    capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            result = subprocess.run(command, cwd=ROOT,
                                    env={**env, 'STAGING_DEPLOY_HOST_KEY':
                                         env['STAGING_DEPLOY_HOST_KEY'] + '\nssh-ed25519 injected'},
                                    capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)

    def test_dispatcher_accepts_executable_remote_operations(self):
        with tempfile.TemporaryDirectory() as directory:
            app = Path(directory)
            (app / 'data/current').mkdir(parents=True)
            (app / 'data/current/configure.py').write_text('print("public-config")\n')
            (app / 'deploy-self-hosted.sh').write_text('printf "data-ready\\n"\n')
            command = ['bash', str(ROOT / 'deploy/staging-ssh-dispatch.sh')]
            operations = [
                ('python3 /opt/hrmsystem/staging/data/current/configure.py '
                 '--env-file /opt/hrmsystem/staging/.env --public-only', 'public-config'),
                ('/opt/hrmsystem/staging/deploy-self-hosted.sh', 'data-ready'),
            ]
            for operation, expected in operations:
                result = subprocess.run(command, env={**os.environ, 'APP_DIR': str(app),
                                                  'SSH_ORIGINAL_COMMAND': operation},
                                        capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(result.stdout.strip(), expected)
            result = subprocess.run(command, env={**os.environ, 'APP_DIR': str(app),
                                              'SSH_ORIGINAL_COMMAND': 'id'},
                                    capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)


class RunnerDockerAccess(unittest.TestCase):
    def test_preflight_reports_permissions_and_missing_compose(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            docker=root/'docker'
            docker.write_text('''#!/bin/bash
if [[ "$1" == info && "${MOCK_FAILURE:-}" == permission ]]; then
  echo 'permission denied while trying to connect to the docker API' >&2; exit 1
fi
if [[ "$1" == compose && "${MOCK_FAILURE:-}" == compose ]]; then exit 1; fi
''')
            docker.chmod(0o700)
            for failure,expected in [('',None),('permission','setup-runner-docker.sh --restart'),('compose','Compose v2')]:
                result=subprocess.run(['bash',str(ROOT/'scripts/ci/check-docker-access.sh')],
                                      env={**os.environ,'PATH':str(root)+':'+os.environ['PATH'],'MOCK_FAILURE':failure},
                                      capture_output=True,text=True)
                self.assertEqual(result.returncode,0 if not failure else 1)
                if expected:self.assertIn(expected,result.stderr)

    def test_host_setup_targets_the_service_user_and_refuses_wrong_socket_groups(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory); bin_dir=root/'bin'; bin_dir.mkdir()
            unix_socket=socket.socket(socket.AF_UNIX)
            self.addCleanup(unix_socket.close)
            unix_socket.bind(str(root/'docker.sock'))
            log=root/'commands.jsonl'
            mock='''#!/usr/bin/env python3
import json,os,sys
from pathlib import Path
name=Path(sys.argv[0]).name
args=sys.argv[1:]
with open(os.environ['MOCK_COMMAND_LOG'],'a') as f:f.write(json.dumps([name,*args])+'\\n')
if name=='id' and args==['-u']:print('0')
elif name=='systemctl' and args[0]=='list-unit-files':print('actions.runner.example.staging.service enabled')
elif name=='systemctl' and args[0]=='show':print('ci-runner')
elif name=='getent':print('docker:x:999:')
elif name=='stat':print(os.environ.get('MOCK_SOCKET_GID','999'))
'''
            for name in ['id','systemctl','getent','stat','usermod','runuser']:
                path=bin_dir/name;path.write_text(mock);path.chmod(0o700)
            env={**os.environ,'PATH':str(bin_dir)+':'+os.environ['PATH'],
                 'DOCKER_SOCKET':str(root/'docker.sock'),'MOCK_COMMAND_LOG':str(log)}
            result=subprocess.run(['bash',str(ROOT/'deploy/setup-runner-docker.sh'),'--restart'],env=env,capture_output=True,text=True)
            self.assertEqual(result.returncode,0,result.stderr)
            calls=[json.loads(line) for line in log.read_text().splitlines()]
            self.assertIn(['usermod','--append','--groups','docker','ci-runner'],calls)
            self.assertIn(['systemctl','restart','actions.runner.example.staging.service'],calls)
            log.write_text('')
            result=subprocess.run(['bash',str(ROOT/'deploy/setup-runner-docker.sh'),'--restart'],
                                  env={**env,'MOCK_SOCKET_GID':'0'},capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            calls=[json.loads(line) for line in log.read_text().splitlines()]
            self.assertFalse(any(call[0] in ['usermod','runuser'] for call in calls))


class Receiver(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        bin_dir = self.root / 'bin'
        bin_dir.mkdir()
        docker = bin_dir / 'docker'
        docker.write_text('''#!/usr/bin/env python3
import json,os,sys
from pathlib import Path
with open(os.environ['MOCK_DOCKER_LOG'],'a') as f:
 f.write(json.dumps({'args':sys.argv[1:],'tag':os.environ.get('IMAGE_TAG'),'redis':os.environ.get('REDIS_IMAGE')})+'\\n')
if sys.argv[1:3]==['image','inspect']: print('sha256:'+'a'*64)
if 'up' in sys.argv and os.environ.get('IMAGE_TAG')==os.environ.get('MOCK_FAIL_TAG'): sys.exit(1)
''')
        docker.chmod(0o700)
        self.app = self.root / 'app'
        settings = self.root / 'settings.env'
        settings.write_text('SUPABASE_URL=https://example.invalid\n')
        self.log = self.root / 'docker.log'
        self.env = {**os.environ, 'PATH': str(bin_dir) + ':' + os.environ['PATH'],
                    'APP_DIR': str(self.app), 'ENV_FILE': str(settings), 'MOCK_DOCKER_LOG': str(self.log)}

    def archive(self, tag, tamper=False, duplicate=False):
        refs = ['web', 'api', 'redis'] if not duplicate else ['web', 'web', 'redis']
        files = {'compose.yaml': b'services: {}\n', 'compose.staging.yaml': b'services: {}\n', 'image-tag.txt': (tag+'\n').encode(),
                 'image-ids.txt': ''.join('sha256:'+'a'*64+' hrmsystem-'+n+':'+tag+'\n' for n in refs).encode(),
                 **{n+'.tar.gz': b'image-archive' for n in ['web','api','redis']}}
        files['SHA256SUMS'] = ''.join(hashlib.sha256(data).hexdigest()+'  '+name+'\n' for name,data in files.items()).encode()
        if tamper:
            files['web.tar.gz'] = b'changed-after-scan'
        stream = io.BytesIO()
        with tarfile.open(fileobj=stream, mode='w') as tar:
            for name,data in files.items():
                info=tarfile.TarInfo(name); info.size=len(data)
                tar.addfile(info,io.BytesIO(data))
        return stream.getvalue()

    def receive(self, tag, **kwargs):
        return subprocess.run(['bash', str(ROOT / 'deploy/deploy-compose.sh')],
                              input=self.archive(tag, **kwargs), env=self.env, capture_output=True)

    def test_deploy_and_rollback_keep_the_release_image_tags(self):
        first='v1'; second='v1.1'
        self.assertEqual(self.receive(first).returncode, 0)
        self.assertEqual((self.app/'current').resolve().name, first)
        self.assertNotEqual(self.receive(first).returncode, 0)
        self.env['MOCK_FAIL_TAG']=second
        self.assertNotEqual(self.receive(second).returncode,0)
        self.assertEqual((self.app/'current').resolve().name,first)
        calls=[json.loads(line) for line in self.log.read_text().splitlines()]
        updates=[c for c in calls if 'up' in c['args']]
        self.assertEqual([c['tag'] for c in updates],[first,second,first])
        self.assertTrue(all('--no-build' in c['args'] and '--wait' in c['args'] for c in updates))
        self.assertTrue(all(c['redis']=='hrmsystem-redis:'+c['tag'] for c in updates))
        self.assertEqual(list((self.app/'releases').glob('incoming.*')),[])

    def test_tampered_archive_is_rejected_before_loading_images(self):
        self.assertNotEqual(self.receive('v1.1.1',tamper=True).returncode,0)
        self.assertFalse(self.log.exists())
        self.assertFalse((self.app/'current').exists())

    def test_duplicate_refs_and_invalid_tags_cannot_deploy(self):
        self.assertNotEqual(self.receive('v2',duplicate=True).returncode,0)
        self.assertNotEqual(self.receive('bad-tag').returncode,0)
        self.assertFalse((self.app/'current').exists())
        calls=[json.loads(line) for line in self.log.read_text().splitlines()]
        self.assertFalse(any('up' in c['args'] for c in calls))


if __name__=='__main__':
    unittest.main()
