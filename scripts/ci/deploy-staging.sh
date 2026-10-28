#!/usr/bin/env bash
set -euo pipefail
source scripts/ci/staging-ssh.sh
trap staging_ssh_cleanup EXIT
staging_ssh_init
RELEASE_DIR=${RELEASE_DIR:-release}
(cd "$RELEASE_DIR" && sha256sum --check SHA256SUMS)
# The server-side forced command receives the scanned release on stdin.
tar -C "$RELEASE_DIR" -cf - compose.yaml compose.staging.yaml image-tag.txt image-ids.txt SHA256SUMS \
  web.tar.gz api.tar.gz redis.tar.gz | \
  staging_ssh /opt/hrmsystem/staging/deploy-compose.sh
