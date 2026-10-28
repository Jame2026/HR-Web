#!/usr/bin/env bash
set -euo pipefail
: "${GITHUB_SHA:?}"
: "${GITHUB_REF_NAME:?}"
[[ "$GITHUB_SHA" =~ ^[0-9a-f]{40}$ ]] || exit 2
[[ "$GITHUB_REF_NAME" == docker-compose ]] || {
  echo 'This staging workflow clones the docker-compose branch; run it from that branch.' >&2
  exit 2
}
[[ $(git rev-parse HEAD) == "$GITHUB_SHA" ]] || {
  echo 'Runner checkout does not match the workflow commit.' >&2
  exit 1
}
source scripts/ci/staging-ssh.sh
trap staging_ssh_cleanup EXIT
staging_ssh_init
staging_ssh "bash -s -- $GITHUB_SHA" <<'REMOTE'
set -euo pipefail
expected_commit=$1
repo_url=git@github.com:OPSSolution/hrmsystem.git
repo_dir=/opt/hrmsystem/staging/source/repo
export GIT_SSH_COMMAND='ssh -o BatchMode=yes -o StrictHostKeyChecking=yes'
install -d -m 0750 /opt/hrmsystem/staging/source
if [[ ! -e "$repo_dir" && ! -L "$repo_dir" ]]; then
  git clone --quiet --branch docker-compose --single-branch --depth 1 "$repo_url" "$repo_dir"
else
  [[ -d "$repo_dir/.git" && ! -L "$repo_dir" ]] || {
    echo 'Staging source path is not a Git checkout.' >&2
    exit 1
  }
  [[ $(git -C "$repo_dir" remote get-url origin) == "$repo_url" ]] || {
    echo 'Staging source checkout has a different origin.' >&2
    exit 1
  }
  [[ -z $(git -C "$repo_dir" status --porcelain) ]] || {
    echo 'Staging source checkout has local changes; refusing to overwrite them.' >&2
    exit 1
  }
  git -C "$repo_dir" fetch --quiet --depth 1 origin docker-compose
  git -C "$repo_dir" checkout --quiet --detach FETCH_HEAD
fi
[[ $(git -C "$repo_dir" rev-parse HEAD) == "$expected_commit" ]] || {
  echo 'Staging branch moved after this workflow started; source commit differs.' >&2
  exit 1
}
printf '{"event":"staging_source_cloned","commit":"%s"}\n' "$expected_commit"
REMOTE
