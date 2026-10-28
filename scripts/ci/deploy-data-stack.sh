#!/usr/bin/env bash
set -euo pipefail
(cd data-release && sha256sum --check SHA256SUMS > /dev/null)
if [[ "${STAGING_DEPLOY_LOCAL:-false}" == true ]]; then
  tar -C data-release -cf - . | bash deploy/deploy-self-hosted.sh
else
  source scripts/ci/staging-ssh.sh
  trap staging_ssh_cleanup EXIT
  staging_ssh_init
  tar -C data-release -cf - . | staging_ssh /opt/hrmsystem/staging/deploy-self-hosted.sh
fi
