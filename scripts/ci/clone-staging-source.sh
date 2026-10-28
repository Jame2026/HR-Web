#!/usr/bin/env bash
set -euo pipefail
: "${GITHUB_SHA:?}"
: "${RUNNER_TEMP:?}"
[[ "$GITHUB_SHA" =~ ^[0-9a-f]{40}$ ]] || exit 2
[[ $(git rev-parse HEAD) == "$GITHUB_SHA" ]] || {
  echo 'Checked-out commit does not match the workflow commit.' >&2
  exit 1
}
source scripts/ci/staging-ssh.sh
trap staging_ssh_cleanup EXIT
staging_ssh_init
bundle_dir=$(mktemp -d "$RUNNER_TEMP/hrmsystem-source.XXXXXX")
trap 'rm -rf -- "$bundle_dir"; staging_ssh_cleanup' EXIT
git bundle create "$bundle_dir/source.bundle" HEAD
git bundle verify "$bundle_dir/source.bundle" > /dev/null
printf '%s\n' "$GITHUB_SHA" > "$bundle_dir/commit.txt"
tar -C "$bundle_dir" -cf - source.bundle commit.txt | \
  staging_ssh /opt/hrmsystem/staging/staging-clone.sh
