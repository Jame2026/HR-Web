#!/usr/bin/env bash
# Load the tracked staging release version for jobs that build images.
set -euo pipefail
: "${GITHUB_ENV:?}"
version=$(cat deploy/STAGING_VERSION)
if [[ ! "$version" =~ ^v(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){0,2}$ ]]; then
  echo 'Invalid deploy/STAGING_VERSION. Use v1, v1.1, or v1.1.1 (without leading zeros).' >&2
  exit 2
fi
printf 'IMAGE_TAG=%s\n' "$version" >> "$GITHUB_ENV"
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  printf 'version=%s\n' "$version" >> "$GITHUB_OUTPUT"
fi
