#!/usr/bin/env bash
# Optional first-time bootstrap for a key permitted to execute remote shell commands.
set -euo pipefail
source scripts/ci/staging-ssh.sh
trap staging_ssh_cleanup EXIT
staging_ssh_init
tar -C deploy -cf - deploy-compose.sh deploy-self-hosted.sh staging-ssh-dispatch.sh staging-clone.sh | staging_ssh \
  'umask 077; mkdir -p /opt/hrmsystem/staging && tar --extract --file - --directory /opt/hrmsystem/staging --no-same-owner --no-same-permissions deploy-compose.sh deploy-self-hosted.sh staging-ssh-dispatch.sh staging-clone.sh && chmod 0750 /opt/hrmsystem/staging/deploy-compose.sh /opt/hrmsystem/staging/deploy-self-hosted.sh /opt/hrmsystem/staging/staging-ssh-dispatch.sh /opt/hrmsystem/staging/staging-clone.sh'
