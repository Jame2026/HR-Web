#!/usr/bin/env bash
set -euo pipefail
source scripts/ci/staging-ssh.sh
trap staging_ssh_cleanup EXIT
staging_ssh_init
config=$(staging_ssh hrmsystem-public-config)
# Public values only; reject incomplete/hosted configuration before building.
printf '%s' "$config" | python3 -c '
import json, os, sys
from urllib.parse import urlparse
c=json.load(sys.stdin)
for key in ("url","anon_key","frontend_url"):
    if not isinstance(c.get(key),str) or not c[key] or "\n" in c[key]: raise SystemExit("Invalid staging public configuration")
if (urlparse(c["url"]).hostname or "").endswith(".supabase.co"):raise SystemExit("Hosted Supabase is not allowed for staging")
with open(os.environ["GITHUB_ENV"],"a") as f:
    for name,key in [("STAGING_SUPABASE_URL","url"),("STAGING_SUPABASE_ANON_KEY","anon_key"),("STAGING_FRONTEND_URL","frontend_url")]:f.write(name+"="+c[key]+"\n")
'
