#!/usr/bin/env bash
# Install as the SSH key forced command. Exposes only reviewed deployment operations.
set -euo pipefail
APP_DIR=${APP_DIR:-/opt/hrmsystem/staging}
case "${SSH_ORIGINAL_COMMAND:-}" in
  hrmsystem-public-config|'python3 /opt/hrmsystem/staging/data/current/configure.py --env-file /opt/hrmsystem/staging/.env --public-only')
    exec python3 "$APP_DIR/data/current/configure.py" --env-file "$APP_DIR/.env" --public-only ;;
  /opt/hrmsystem/staging/deploy-compose.sh)
    exec bash "$APP_DIR/deploy-compose.sh" ;;
  hrmsystem-setup-data|/opt/hrmsystem/staging/deploy-self-hosted.sh)
    exec bash "$APP_DIR/deploy-self-hosted.sh" ;;
  /opt/hrmsystem/staging/staging-clone.sh)
    exec bash "$APP_DIR/staging-clone.sh" ;;
  *) echo 'Unsupported staging deployment operation.' >&2; exit 2 ;;
esac
