#!/usr/bin/env python3
import base64
import hashlib
import hmac
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location('configure', Path(__file__).with_name('configure.py'))
configure = importlib.util.module_from_spec(spec)
spec.loader.exec_module(configure)


class Configuration(unittest.TestCase):
    def test_keys_are_distinct_valid_signed_roles_and_configuration_is_local(self):
        values = configure.create_values('https://data.staging.example.com', 'https://staging.example.com')
        self.assertNotEqual(values['ANON_KEY'], values['SERVICE_ROLE_KEY'])
        for key, role in [('ANON_KEY', 'anon'), ('SERVICE_ROLE_KEY', 'service_role')]:
            head, body, signature = values[key].split('.')
            self.assertEqual(json.loads(base64.urlsafe_b64decode(body + '==='))['role'], role)
            expected = hmac.new(values['JWT_SECRET'].encode(), (head + '.' + body).encode(), hashlib.sha256).digest()
            self.assertEqual(base64.urlsafe_b64decode(signature + '==='), expected)
        self.assertIn('@db:5432/', values['DATABASE_URL'])
        self.assertNotIn('supabase.co', values['SUPABASE_PUBLIC_URL'])

    def test_secret_file_is_private_persistent_and_public_output_excludes_private_keys(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'staging.env'
            cmd = [sys.executable, str(Path(__file__).with_name('configure.py')), '--env-file', str(path),
                   '--public-url', 'http://localhost:18000', '--frontend-url', 'http://localhost:13002', '--public-only']
            first = subprocess.check_output(cmd, text=True)
            original = path.read_text()
            second = subprocess.check_output(cmd, text=True)
            self.assertEqual(first, second)
            self.assertEqual(original, path.read_text())
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            output = json.loads(first)
            self.assertEqual(set(output), {'url', 'anon_key', 'frontend_url'})
            values = configure.read_env(path)
            self.assertNotIn(values['POSTGRES_PASSWORD'], first)
            self.assertNotIn(values['JWT_SECRET'], first)
            self.assertNotIn(values['SERVICE_ROLE_KEY'], first)

    def test_hosted_and_malformed_urls_are_rejected(self):
        for url in ['https://project.supabase.co', 'not-a-url', 'file:///tmp/test', 'https://user:password@example.com']:
            with self.assertRaises(ValueError):
                configure.create_values(url, 'https://staging.example.com')


if __name__ == '__main__':
    unittest.main()
