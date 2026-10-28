#!/usr/bin/env bash
set -euo pipefail
command -v docker > /dev/null || { echo '::error::Docker CLI is missing on this runner.' >&2; exit 1; }
if ! diagnostic=$(timeout 15s docker info --format '{{.ServerVersion}}' 2>&1); then
  printf 'Runner account: %s\nRunner groups: %s\n' "$(id -un)" "$(id -nG)" >&2
  if [[ "$diagnostic" == *'permission denied'* ]]; then
    echo '::error::The runner process cannot access Docker. On the runner host, outside Actions, run: sudo bash deploy/setup-runner-docker.sh --restart . Then re-run this workflow.' >&2
    [[ ! -S /var/run/docker.sock ]] || stat -c 'Docker socket: %A %U %G (group ID %g)' /var/run/docker.sock >&2
  else
    echo '::error::Docker is unavailable or timed out. Check the daemon and Docker context on the runner host.' >&2
  fi
  exit 1
fi
docker compose version > /dev/null || { echo '::error::Install the Docker Compose v2 plugin on the runner.' >&2; exit 1; }
printf 'Docker access verified for runner account: %s\n' "$(id -un)"
