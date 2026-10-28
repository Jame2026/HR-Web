#!/usr/bin/env bash
# Tell the Build job whether first-time staging data setup is needed.
set -euo pipefail
: "${GITHUB_OUTPUT:?}"
source scripts/ci/staging-ssh.sh
trap staging_ssh_cleanup EXIT
staging_ssh_init

state=$(staging_ssh 'bash -s' <<'REMOTE'
set -euo pipefail
app_dir=/opt/hrmsystem/staging
current="$app_dir/data/current"
if [[ -f "$current/configure.py" && -r "$app_dir/.env" ]]; then
  printf 'ready\n'
elif [[ -e "$current" || -L "$current" ]]; then
  echo 'Staging data release exists but its configuration or .env is missing; inspect the data deployment before continuing.' >&2
  exit 1
else
  printf 'missing\n'
fi
REMOTE
)

case "$state" in
  ready) printf 'missing=false\n' >> "$GITHUB_OUTPUT" ;;
  missing) printf 'missing=true\n' >> "$GITHUB_OUTPUT" ;;
  *) echo 'Unexpected staging data state.' >&2; exit 1 ;;
esac
