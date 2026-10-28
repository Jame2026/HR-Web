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
        trivy = {'Results': [{'Target': 'app.ts', 'Secrets': [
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

    def test_deploy_and_rollback_keep_the_scanned_image_tags(self):
        first='1'*40+'-1-1'; second='2'*40+'-2-1'
        self.assertEqual(self.receive(first).returncode, 0)
        self.assertEqual((self.app/'current').resolve().name, first)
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
        self.assertNotEqual(self.receive('3'*40+'-3-1',tamper=True).returncode,0)
        self.assertFalse(self.log.exists())
        self.assertFalse((self.app/'current').exists())

    def test_duplicate_refs_and_invalid_tags_cannot_deploy(self):
        self.assertNotEqual(self.receive('4'*40+'-4-1',duplicate=True).returncode,0)
        self.assertNotEqual(self.receive('bad-tag').returncode,0)
        self.assertFalse((self.app/'current').exists())
        calls=[json.loads(line) for line in self.log.read_text().splitlines()]
        self.assertFalse(any('up' in c['args'] for c in calls))


if __name__=='__main__':
    unittest.main()
