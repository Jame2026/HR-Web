#!/usr/bin/env python3
"""Generate staging-only credentials once; never send private values to CI logs."""
import argparse
import base64
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import time
from urllib.parse import urlparse


def jwt(secret, role):
    encode = lambda data: base64.urlsafe_b64encode(json.dumps(data, separators=(',', ':')).encode()).rstrip(b'=')
    now = int(time.time())
    payload = b'.'.join([encode({'alg': 'HS256', 'typ': 'JWT'}),
                         encode({'role': role, 'iss': 'supabase', 'iat': now, 'exp': now + 10 * 365 * 86400})])
    return (payload + b'.' + base64.urlsafe_b64encode(hmac.new(secret.encode(), payload, hashlib.sha256).digest()).rstrip(b'=')).decode()


def read_env(path):
    return dict(line.split('=', 1) for line in Path(path).read_text().splitlines()
                if '=' in line and not line.lstrip().startswith('#'))


def create_values(public_url, frontend_url):
    for value in (public_url, frontend_url):
        parsed = urlparse(value)
        if parsed.scheme not in ('http', 'https') or not parsed.hostname or parsed.username or parsed.query or parsed.fragment:
            raise ValueError('Supply valid public HTTP(S) origins')
        if parsed.hostname.endswith('.supabase.co'):
            raise ValueError('Self-hosted staging must not point to a hosted Supabase project')
    password, signing = secrets.token_hex(32), secrets.token_hex(32)
    anon, service = jwt(signing, 'anon'), jwt(signing, 'service_role')
    return {
        'POSTGRES_PASSWORD': password, 'JWT_SECRET': signing, 'ANON_KEY': anon,
        'SERVICE_ROLE_KEY': service, 'SUPABASE_ANON_KEY': anon, 'SUPABASE_SERVICE_ROLE_KEY': service,
        'SECRET_KEY_BASE': secrets.token_hex(64), 'REALTIME_DB_ENC_KEY': secrets.token_hex(8),
        'POSTGRES_HOST': 'db', 'POSTGRES_PORT': '5432', 'POSTGRES_DB': 'postgres',
        'DATABASE_URL': f'postgresql://postgres:{password}@db:5432/postgres',
        'DIRECT_URL': f'postgresql://postgres:{password}@db:5432/postgres',
        'JWT_EXPIRY': '3600', 'SUPABASE_PUBLIC_URL': public_url.rstrip('/'),
        'SUPABASE_URL': public_url.rstrip('/'), 'API_EXTERNAL_URL': public_url.rstrip('/') + '/auth/v1',
        'FRONTEND_URL': frontend_url.rstrip('/'), 'SITE_URL': frontend_url.rstrip('/'),
        'ADDITIONAL_REDIRECT_URLS': frontend_url.rstrip('/') + '/**',
        'DISABLE_SIGNUP': 'true', 'ENABLE_EMAIL_SIGNUP': 'true', 'ENABLE_EMAIL_AUTOCONFIRM': 'true',
        'ENABLE_ANONYMOUS_USERS': 'false', 'ENABLE_PHONE_SIGNUP': 'false', 'ENABLE_PHONE_AUTOCONFIRM': 'false',
        'SMTP_ADMIN_EMAIL': '', 'SMTP_HOST': '', 'SMTP_PORT': '587', 'SMTP_USER': '', 'SMTP_PASS': '',
        'SMTP_SENDER_NAME': 'HRMS Staging', 'MAILER_URLPATHS_INVITE': '/auth/v1/verify',
        'MAILER_URLPATHS_CONFIRMATION': '/auth/v1/verify', 'MAILER_URLPATHS_RECOVERY': '/auth/v1/verify',
        'MAILER_URLPATHS_EMAIL_CHANGE': '/auth/v1/verify', 'PGRST_DB_SCHEMAS': 'public',
        'STORAGE_TENANT_ID': 'staging', 'GLOBAL_S3_BUCKET': 'staging', 'REGION': 'local',
        'S3_PROTOCOL_ACCESS_KEY_ID': secrets.token_hex(16), 'S3_PROTOCOL_ACCESS_KEY_SECRET': secrets.token_hex(32),
        'IMGPROXY_AUTO_WEBP': 'true', 'FUNCTIONS_VERIFY_JWT': 'true',
        'HTTP_BIND_ADDRESS': '0.0.0.0', 'HTTP_PORT': '3002',
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--env-file', required=True)
    parser.add_argument('--public-url')
    parser.add_argument('--frontend-url')
    parser.add_argument('--public-only', action='store_true')
    args = parser.parse_args()
    path = Path(args.env_file)
    if not path.exists():
        if not args.public_url or not args.frontend_url:
            raise ValueError('Self-hosted environment is not initialized')
        values = create_values(args.public_url, args.frontend_url)
        path.parent.mkdir(parents=True, exist_ok=True)
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, 'w') as stream:
            stream.write('\n'.join(f'{key}={value}' for key, value in values.items()) + '\n')
    values = read_env(path)
    # Only browser-safe values may cross the SSH boundary back into Actions.
    if args.public_only:
        print(json.dumps({'url': values['SUPABASE_PUBLIC_URL'], 'anon_key': values['ANON_KEY'],
                          'frontend_url': values['FRONTEND_URL']}))


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, KeyError):
        raise SystemExit('Self-hosted configuration failed; check the URLs and private environment-file permissions')
