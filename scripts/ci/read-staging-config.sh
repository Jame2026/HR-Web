#!/usr/bin/env bash
set -euo pipefail
if [[ "${STAGING_DEPLOY_LOCAL:-false}" == true ]]; then
  APP_DIR=${APP_DIR:-/opt/hrmsystem/staging}
  config_py="$APP_DIR/data/current/configure.py"
  if [[ ! -e "$config_py" ]]; then
    echo 'Staging data/current/configure.py is missing; finish the data-stack deployment first.' >&2
    exit 1
  fi
  [[ -r "$config_py" ]] || {
    echo 'Staging data/current/configure.py is not readable by the runner account.' >&2
    exit 1
  }
  [[ -r "$APP_DIR/.env" ]] || {
    echo 'Staging .env is missing or not readable by the runner account.' >&2
    exit 1
  }
  config=$(python3 "$config_py" \
    --env-file "$APP_DIR/.env" --public-only)
else
  source scripts/ci/staging-ssh.sh
  trap staging_ssh_cleanup EXIT
  staging_ssh_init
  config=$(staging_ssh 'python3 /opt/hrmsystem/staging/data/current/configure.py --env-file /opt/hrmsystem/staging/.env --public-only')
fi
# Public values only; reject incomplete/hosted configuration before building.
printf '%s' "$config" | python3 -c '
import json, os, sys
from urllib.parse import urlparse
c=json.load(sys.stdin)
for key in ("url","anon_key","frontend_url"):
    if not isinstance(c.get(key),str) or not c[key] or "\n" in c[key] or "\r" in c[key]: raise SystemExit("Invalid staging public configuration")
if (urlparse(c["url"]).hostname or "").endswith(".supabase.co"):raise SystemExit("Hosted Supabase is not allowed for staging")
with open(os.environ["GITHUB_ENV"],"a") as f:
    for name,key in [("STAGING_SUPABASE_URL","url"),("STAGING_SUPABASE_ANON_KEY","anon_key"),("STAGING_FRONTEND_URL","frontend_url")]:f.write(name+"="+c[key]+"\n")
if os.environ.get("GITHUB_OUTPUT"):
    with open(os.environ["GITHUB_OUTPUT"],"a") as f:f.write("frontend_url="+c["frontend_url"]+"\n")
'
