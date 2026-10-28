#!/usr/bin/env bash
set -euo pipefail
source scripts/ci/staging-ssh.sh
trap staging_ssh_cleanup EXIT
staging_ssh_init
(cd data-release && sha256sum --check SHA256SUMS > /dev/null)
tar -C data-release -cf - . | staging_ssh hrmsystem-setup-data
