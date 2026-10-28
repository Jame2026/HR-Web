#!/usr/bin/env bash
set -euo pipefail
RELEASE_DIR=${RELEASE_DIR:-release}
(cd "$RELEASE_DIR" && sha256sum --check SHA256SUMS)
if [[ "${STAGING_DEPLOY_LOCAL:-false}" == true ]]; then
  APP_DIR=${APP_DIR:-/opt/hrmsystem/staging}
  [[ -r "$APP_DIR/deploy-compose.sh" ]] || {
    echo 'Staging application receiver is missing; deploy the data stack first.' >&2
    exit 1
  }
  tar -C "$RELEASE_DIR" -cf - compose.yaml compose.staging.yaml image-tag.txt image-ids.txt SHA256SUMS \
    web.tar.gz api.tar.gz redis.tar.gz | bash "$APP_DIR/deploy-compose.sh"
else
  source scripts/ci/staging-ssh.sh
  trap staging_ssh_cleanup EXIT
  staging_ssh_init
  tar -C "$RELEASE_DIR" -cf - compose.yaml compose.staging.yaml image-tag.txt image-ids.txt SHA256SUMS \
    web.tar.gz api.tar.gz redis.tar.gz | staging_ssh /opt/hrmsystem/staging/deploy-compose.sh
fi
